# CordClean v0.20.0 发布说明

> 发布日期：2026-12-15<br>
> 主题：**Windows OS 级隔离可行性 spike（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界）**<br>
> 定位：Phase 3 可行性验证，**未接入生产**。生产插件运行时仍是 v0.19.0 的 worker_threads + RPC façade；**worker 线程不是 OS 沙箱**，本 spike 也不是完整 OS 沙箱。

## 一、交付内容

- 新增 `spike/os-isolation/` 可行性原型：
  - `SandboxLauncher.cs`：C# P/Invoke 启动器（PowerShell `Add-Type` 编译，无新 npm 依赖）——`CreateRestrictedToken(DISABLE_MAX_PRIVILEGE | WRITE_RESTRICTED)`、logon SID + Everyone + 能力 SID 的 restricting list、Low 完整性（`S-1-16-4096`）、令牌默认 DACL 能力 SID 合并、Job Object `KILL_ON_JOB_CLOSE` + `JOB_OBJECT_LIMIT_PROCESS_MEMORY`（192 MB）、`CreateProcessAsUserW`（失败尝试 `CreateProcessWithTokenW`；均失败抛错，不回落不受限）；
  - `run-spike.ps1`：准备 `allowed/outside/lowonly`，`allowed` 通过 `.NET Set-Acl` 授能力 SID `Modify(OI)(CI)` + `icacls` 设 Low 标签；`lowonly` 只设 Low 标签（不授能力 SID，用于证明能力 ACL 是写边界一部分）；以受限令牌运行探针与 Job kill-on-close 探针；
  - `probe.mjs`：在受限令牌下测试允许/拒绝写删、外部读、Low-only 写、回环网络、Node 子进程、`cmd.exe` 子进程；
  - `run.mjs`：Node 编排器（回环 TCP 服务器、能力 SID `S-1-4-a-b` 派生、PowerShell 自动选择/PSModulePath 清理、JSON 汇总、临时目录清理）；
  - `README.md`：用法、实测结果、与 DSH 的差异、残余边界；
- 新增报告 [docs/os-isolation-spike.md](os-isolation-spike.md)：目标、DSH 参考要点、架构、实测结果、残余边界、与 DSH 对比、可行性结论与生产化建议；
- 新增测试 `tests/os-isolation-spike.test.ts`（1 用例；非 Windows 跳过）：spike 退出码/清理/写删边界/读允许/lowonly 拒绝/sentinel 保留/Job kill-on-close/残余项记录；
- 提示词/文档同步：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` knownLimits、工程规划 prompt、`docs/ai-prompts.md` 补充“OS 级隔离仅完成可行性 spike、未接入生产”；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6，AI 顾问契约仍 v5；`docs/current-baseline.md`、`docs/threat-model.md`、`docs/proposal-alignment.md`（D19）、README、导师简报、thesis-outline、benchmark、CHANGELOG 同步。

## 二、实测结果（Win11 10.0.26100，Node 24.24.0，标准用户）

> 环境：Windows 11 IoT 企业版 LTSC，版本 10.0.26100；Node v24.24.0；`pwsh` 7.6.6 与 Windows PowerShell 5.1.26100.8115 均实测通过（测试默认优先 `pwsh`，5.1 会清理继承的 PS7 `PSModulePath`）。

| 测试项 | 实测 | 结论 |
| --- | --- | --- |
| `allowed` 写/读/删 | ✅ 允许 | Low 标签 + 能力 SID Modify ACE + restricting SID 放行 |
| `outside` 写 | ✅ 拒绝（`EPERM`） | Medium + 无能力 ACE；pass-2 写检查拒绝 |
| `outside` 删除（sentinel） | ✅ 拒绝（`EPERM`）；sentinel 保留 | 删除属于写类权限，被同一写边界拦截 |
| `lowonly`（Low 标签、无能力 ACE）写 | ✅ 拒绝（`EPERM`） | 证明 ACL 能力 SID 是写边界一部分，不只是 Low 完整性 |
| `outside` 读 | ⚠️ 允许 | 读侧未隔离 |
| 本机回环 TCP | ⚠️ 允许（1 次连接，pong） | 网络未限制 |
| Node 子进程 | ⚠️ 允许 | 进程创建未禁止；子进程在 Job 中 |
| `cmd.exe` 子进程 | ⚠️ 失败（exit 1） | 受限令牌/Low IL 下控制台工具兼容性风险 |
| Job kill-on-close | ✅ 生效 | 关闭 Job 句柄 400ms 后，1.5s 后写 marker 的子进程未写出 marker |
| Job 进程内存上限 | 已配置 192 MB | 未单独做超限压力验证 |
| 临时目录清理 | ✅ 成功 | 本机无 ACL/句柄残留 |

关键实现发现：仅用 Everyone + 能力 SID、未合并默认 DACL 时，子进程在 DLL 初始化阶段返回 `0xC0000142`；从 TokenGroups 取 logon SID（`S-1-5-5-0-457436`，`whoami`/`.NET Groups` 不展示，属性 `0xC0000007`）并合并默认 DACL 能力 SID 后稳定运行——与 DSH README 的 keep-alive 组/CNG 说明一致。

## 三、明确边界与残余风险

- **不是完整 OS 沙箱**：仅验证写/删边界 + Job kill-on-close；读、网络、Node 子进程开放；`cmd.exe` 等工具可能失败；无 CPU/IO/句柄/Job 总内存配额；Job 内存上限未压力验证；
- **写边界残余**：Everyone 广泛授权对象、硬链接、ACL 可写路径、链接祖先等未验证或已知风险；未实现 `FILE_DELETE_CHILD` Deny、per-session temp SID/撤销缓存、read-only 模式、ACL 持久化/修复/诊断、精确 ACE 校验、并发锁；
- **未接入生产**：未替换 `PluginManager`/`NativeWorkerProxy` 的 worker_threads；未实现子进程 IPC/RPC、任务/扫描/UI/取消/超时/配置更新/崩溃回收、ACL 生命周期、部署/CI、Job breakaway/IPC 注入/资源耗尽攻击测试；`CORDCLEAN_NATIVE_WORKER` 仍控制 v0.19.0 worker 运行时；
- **权限/兼容性**：`CreateProcessAsUserW` 依赖调用者权限（本机标准用户成功）；`Add-Type` 运行时编译 C# 仅为 spike 形态，生产需原生辅助器/受控构建；Windows PowerShell 5.1 从 Node 启动时本机偶发 AMSI AccessViolation，默认优先 `pwsh`；
- 签名包、发布者信任、插件市场仍不做。

## 四、兼容性与升级

- 生产运行时、插件 API、RPC 方法数（82）、规则（395）、清理任务（38）、数据格式、安装闸门与 worker-first 语义**不变**；无需迁移插件；
- `WORKSHOP_CONTEXT_SCHEMA_VERSION` 保持 6；AI 顾问提示词契约保持 v5；提示词仅补充 OS spike 定位，不改变生成契约；
- 新增 `spike/os-isolation/` 与 `docs/os-isolation-spike.md`；`tests/os-isolation-spike.test.ts` 仅在 Windows 运行；`pnpm facts` 计数更新（143 文件 / 1174 用例）；
- `CORDCLEAN_SPIKE_POWERSHELL` 可强制指定 `powershell.exe`/`pwsh`；spike 仅手动/测试触发，不随应用启动。

## 五、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / 82 RPC / **143 测试文件 / 1174 用例** / 395 规则；通过 |
| `pnpm docs:check` | 通过（22 个检查文件）；版本/提示词/能力标记与文档一致 |
| `pnpm verify:checks` | 通过（facts:check / docs:check / sdk:check / test:sdk 24 / plugins:check / product:baseline:check / ui:layout:check） |
| `pnpm typecheck` / `typecheck:ui` / `build` | 通过（UI + Electron 主进程） |
| 新增 `tests/os-isolation-spike.test.ts` | 1 用例通过（非 Windows 跳过） |
| 全量 vitest | **142 文件：1165 通过 / 5 平台跳过（1170 执行用例）**；facts 另含生成器配置 4 用例 = **143 文件 / 1174 用例**；无失败 |
| Electron E2E | 通过：7 页面、扫描全链路（312 项 / 7 任务 / 613.1 MB）、侧边栏交互、worker-first widget 插件（`runtime=worker/status=active`→侧边栏→iframe→禁用移除）、工程上下文检查（项目 0.20.0）；0 JS 异常 |

## 六、下一步

OS 级隔离**生产化**尚未开始，需另行评审确认：独立子进程替换 worker_threads + RPC/IPC、ACL 授权/撤销/修复/诊断、策略/部署/CI、安全验收（写逃逸/Job breakaway/ACL 篡改/IPC 注入/资源耗尽）与回滚开关；签名包/市场仍不做。详见 [os-isolation-spike.md](os-isolation-spike.md) 与 [current-baseline.md](current-baseline.md) §5。
