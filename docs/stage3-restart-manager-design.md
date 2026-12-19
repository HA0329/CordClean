# Stage 3 设计备忘：Restart Manager 与智能部分清理

状态：技术方案已核对，尚未接入运行时代码。当前阶段先完成 AI 上下文预算与插件质量强化；在具备 Windows 11 实机验证条件后再接入 native provider。

## 1. Restart Manager 能做什么 / 不能做什么

Windows Restart Manager 通过 `RmStartSession` 创建会话、`RmRegisterResources` 注册资源、`RmGetList` 返回正在使用这些资源的应用程序/服务，最后必须 `RmEndSession`。资源可注册为文件名、服务短名称或进程身份。官方文档特别说明 `RmRegisterResources` 每次调用成本较高，应批量注册相关资源，而不是逐文件单独调用。

重要限制：

- `RmGetList` 注册目录路径时可能返回 `ERROR_ACCESS_DENIED`；不能把目录直接当作文件资源注册。
- Restart Manager 返回的是与已注册资源相关的应用程序/服务，不应包装成“所有句柄的绝对真值”。
- `ERROR_MORE_DATA` 要按 API 约定扩容并重试读取结果；超时、访问拒绝、API 不可用、权限不足或解析失败一律返回 `unknown`。
- CordClean 只调用查询路径：不调用 `RmShutdown`、`RmRestart`，不结束进程，不提示自动关闭程序。

官方依据：
- `RmRegisterResources` 的资源类型、批量注册建议及 Windows 要求：Microsoft Learn，https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmregisterresources
- `RmGetList` 的缓冲区重试语义及目录 `ERROR_ACCESS_DENIED`：Microsoft Learn，https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmgetlist
- API 函数总览：Microsoft Learn，https://learn.microsoft.com/en-us/windows/win32/rstmgr/functions

## 2. 建议实现形态

增加平台服务 `FileUsageProvider`，返回统一三态：

- `busy`: Restart Manager 找到关联进程/服务；附带 PID、进程名、应用类型等最小必要信息。
- `clear`: 查询成功且没有关联进程。
- `unknown`: 非 Windows、API 调用失败、访问拒绝、超时、路径无效或返回结构异常。

Windows provider 应封装在独立 native helper / 原生绑定中，避免在业务层散落 PowerShell 临时 C#。每批最多注册受限数量的**文件路径**，同批复用一个 Restart Manager session，并在 `finally` 中结束会话。对目录候选先做受限枚举，再批量注册其中的文件；不注册目录本身。

现有进程路径/命令行预检保留为低成本前置过滤。Restart Manager 作为第二层文件资源关联查询；两个来源冲突或任何一个关键检查为 unknown 时，按保守策略处理。

## 3. 智能部分清理语义

针对“目录里有部分文件被占用”的情况，不给整个目录签发一个递归删除票据。改为：

1. 扫描阶段对目录做受限枚举，逐个子项执行路径策略与链接/重解析点检查。
2. 将子项分成 `clear / busy / unknown / protected / inaccessible`，每项保留原因。
3. 仅对 `clear` 且仍满足原规则条件的子项生成独立候选；`busy/unknown/protected/inaccessible` 不进入删除队列。
4. 每个子项仍经过现有 CleanTicket、签发后元数据复核、执行前复核和统一删除执行器；绝不直接 `unlink` 绕过内核。
5. 部分成功时分别记录 deleted / skipped-busy / skipped-unknown / failed；不把“部分清理”伪装成整项成功。
6. 最后仅在目录确实为空、路径策略允许且重新检查通过时，才单独处理空目录。

## 4. 安全与测试门槛

- 默认不终止、不关闭任何应用或服务。
- `unknown` 不能降级为 `clear`，也不能由 AI 覆盖。
- 目录扫描必须有最大深度、最大条目数、超时与取消。
- 符号链接 / junction / mount point 不得递归越界。
- Windows 11 实测覆盖：普通文件锁定、共享读写句柄、多个进程占用、服务占用、权限不足、网络/离线卷、长路径、并发变化、Restart Manager 超时。
- 竞态测试：扫描后锁定、查询后重新占用、执行前文件替换、父目录变成 reparse point。
- 非 Windows 环境只验证 provider 的 `unknown` 回退与统一接口，不模拟为 `clear`。

## 5. 进入实施的时机

在 AI 质量强化与插件回归稳定后实施 provider 和独立候选粒度改造。必须先具备 Windows 11 测试机/CI runner 和 native helper 构建链；否则只做接口与模拟测试，不宣称文件句柄级检测已可用。
