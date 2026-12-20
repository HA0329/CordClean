# Windows OS 级隔离可行性 spike（v0.20.0）

> **v0.28.0 更新 / v0.29.0 DSH 加固**：本 spike 的写/删边界 + Job 回收已在生产运行时 `os-sandbox` 中接入（仅 Windows 外部 v2 cleaner/widget/active；默认 auto；读/网络/Node 子进程仍未隔离；不是完整 OS 沙箱）。**v0.29.0 参照 DeepSeek Harness 补上生产版 `FILE_DELETE_CHILD` 仅目录继承拒绝与先挂起创建后入 Job**；本文历史 spike 的“未实现”记录仍对应 v0.20.0 原型，不代表当前生产状态。生产实现见 [os-isolation-runtime.md](os-isolation-runtime.md)。

> 结论先行：**局部可行，但不是完整 OS 沙箱，也未接入生产。** v0.20.0 在 `spike/os-isolation/` 验证了“独立子进程 + Job Object + `WRITE_RESTRICTED` 受限令牌 + Low IL + 能力 SID ACL 写边界”的可行性，并用自动化探针记录了写/删、读、网络、子进程、工具兼容性与 Job 回收的实际结果。生产插件运行时仍是 v0.19.0 的 **worker_threads + RPC façade**（非 OS 沙箱）。
>
> 实现与运行见 [spike/os-isolation/README.md](../spike/os-isolation/README.md)；验收测试 `tests/os-isolation-spike.test.ts`。

## 1. 目标与范围

目标（Phase 3 spike）：以独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界为范围，参考 DSH Windows ACL 实现，回答：

1. 在 Windows 上能否把外部代码放入**独立子进程**并施加可验证的写/删边界？
2. 能否用 Job Object 做 kill-on-close 与内存上限？
3. 写、读、网络、子进程、工具兼容性、ACL 生命周期等**残余边界**是什么？
4. 是否已经具备直接替换生产 worker_threads 的条件？

明确不做：接入 `PluginManager`/`NativeWorkerProxy`、替换现有 worker 运行时、完整 OS 沙箱/AppContainer/网络隔离/读隔离、签名/市场、跨平台适配。

## 2. 参考 DSH Windows ACL 的实现要点

DSH `@deepseek-ai/dsh-sandbox-windows-acl`（0.3.0-rc.2，本机只读调研）采用：

- `CreateRestrictedToken(..., DISABLE_MAX_PRIVILEGE | WRITE_RESTRICTED, ...)`；restricting SIDs = logon SID + Everyone + 能力 SID（workspace/temp）；
- 能力 SID 由规范路径 SHA-256 派生：`S-1-4-<digest0 % (2^30-1)+1>-<digest1 % (2^30-1)+1>`；workspace 与私有 temp 使用不同 SID；
- 目标目录合并：能力 SID Allow ACE + Everyone `FILE_DELETE_CHILD` Deny + Low 强制标签，一次 `SetNamedSecurityInfoW` 应用；
- 令牌降为 Low 完整性（`S-1-16-4096`，`SetTokenInformation(TokenIntegrityLevel)`）；
- 令牌默认 DACL 合并能力 SID 完全访问 ACE（否则受限令牌新建匿名管道/事件在 pass-2 写检查失败，子进程 0xC0000142 / spawn EPERM）；
- `CreateProcessAsUserW` + Job Object `KILL_ON_JOB_CLOSE`，全部 Win32 失败 fail-closed，不回退不受限 spawn；
- 文档明确残余：读侧/网络需另配机制；Everyone 授权对象与硬链接是边界；Authenticated Users/INTERACTIVE/LOCAL 不进入 restricting list；部分工具（`whoami`/token cmdlet）在受限令牌下可能失败。

本 spike 复用其**核心写边界机制**，但用 PowerShell `Add-Type` 编译 C# P/Invoke 实现，避免给 CordClean 引入 `koffi` 等新运行时依赖；未复刻全部强化（见 §6）。

## 3. Spike 架构

```text
Node 编排器 run.mjs
  ├─ 创建临时根 root/{allowed,outside,lowonly} 与回环 TCP 服务器
  ├─ 计算能力 SID（allowed 路径 SHA-256 → S-1-4-a-b）
  ├─ 启动 PowerShell run-spike.ps1
  │    ├─ allowed：Set-Acl 授能力 SID Modify(OI)(CI) + icacls 设 Low 标签
  │    ├─ lowonly：仅设 Low 标签（不授能力 SID，用于证明 ACL 能力是写边界的一部分）
  │    ├─ Add-Type SandboxLauncher.cs
  │    ├─ boundary 探针：CreateProcessAsUserW + WRITE_RESTRICTED 令牌 + Low IL + Job（192MB）
  │    ├─ kill 探针：关闭 Job 句柄触发 kill-on-close（400ms 后；子进程 1.5s 后写 marker）
  │    └─ 汇总 JSON（stdout 单行）
  └─ 解析 JSON、读取结果文件、校验 checks、清理临时目录
```

`SandboxLauncher.cs` 关键步骤：

1. `OpenProcessToken`（`TOKEN_ASSIGN_PRIMARY|DUPLICATE|QUERY|ADJUST_DEFAULT`）；
2. `ConvertStringSidToSid` 构造 restricting SIDs（`S-1-1-0` + logon SID + 能力 SID）；
3. `CreateRestrictedToken(flags=DISABLE_MAX_PRIVILEGE|WRITE_RESTRICTED)`；
4. Low 完整性：`SetTokenInformation(TokenIntegrityLevel=25)` 写入 `S-1-16-4096`；
5. 默认 DACL：`SetEntriesInAclW` 将能力 SID 完全访问 ACE 合并进 `TokenDefaultDacl`；
6. Job Object：`KILL_ON_JOB_CLOSE` + `JOB_OBJECT_LIMIT_PROCESS_MEMORY`（192 MB）；
7. `CreateProcessAsUserW`（失败时尝试 `CreateProcessWithTokenW`；均失败抛错，不回落不受限），`AssignProcessToJobObject`；
8. `closeJobAfterMs > 0` 时关闭 Job 句柄触发 kill-on-close；等待退出、取 exit code；清理句柄。

**为什么必须包含 logon SID 与默认 DACL 合并**：本机首次实验（仅 Everyone + 能力 SID、未合并默认 DACL）子进程在 DLL 初始化阶段返回 `0xC0000142`；补上 TokenGroups 中的 logon SID（`S-1-5-5-0-457436`，`whoami`/`.NET Groups` 不展示、`TokenGroups` 属性 `0xC0000007` 可见）与默认 DACL 能力 SID 后稳定运行。这与 DSH README 记录的 keep-alive 组/CNG 现象一致。

## 4. 本机实测结果

环境：Windows 11 IoT 企业版 LTSC，版本 10.0.26100，Node v24.24.0；PowerShell 7.6.6（主）与 Windows PowerShell 5.1.26100.8115 均实测通过。标准用户（非提权）运行；`CreateProcessAsUserW` 在本环境可用。

| 观察项 | 实测结果 | 含义 |
| --- | --- | --- |
| allowed 目录写/读/删 | 允许 | Low 标签 + 能力 SID Modify ACE + restricting SID |
| outside 写 | 拒绝（`EPERM`） | Medium 完整性 + 无能力 ACE，写检查 pass-2 拒绝 |
| outside 删除（含 sentinel） | 拒绝（`EPERM`）；sentinel 仍在 | 删除属于写类权限，被同一写边界拦截 |
| lowonly（Low 标签、无能力 ACE）写 | 拒绝（`EPERM`） | 证明能力 SID ACL 是写边界的一部分，不只是 Low 完整性 |
| outside 读 | **允许** | 读侧未隔离；Low IL 默认可读 Medium 对象 |
| 本机回环 TCP 连接 | **允许**（1 次连接，pong 收到） | 网络未限制 |
| Node 子进程（`process.execPath -e`） | **允许**，写出文件成功 | 进程创建未被禁止；子进程在 Job 中 |
| `cmd.exe /c` 子进程 | **失败**（exit 1） | 受限令牌/Low IL 下控制台工具兼容性风险 |
| Job kill-on-close | **生效**：关闭 Job 400ms 后，1.5s 后写 marker 的子进程未写出 marker | Job 终止根进程；子进程默认继承 Job |
| Job 进程内存上限 | 已配置 192 MB（`JOB_OBJECT_LIMIT_PROCESS_MEMORY`） | 未单独做超限压力验证，见残余边界 |
| 临时目录清理 | 成功 | 无 ACL/句柄残留（本机实测） |

自动化测试 `tests/os-isolation-spike.test.ts` 断言：spike 退出码 0、`ok`/`cleanupOk`、写边界/读允许/lowonly 拒绝/sentinel 仍在/Job kill-on-close，以及残余项（网络允许、Node 子进程允许、cmd 结果记录为布尔）；非 Windows 平台跳过。

## 5. 残余边界（必须如实记录）

### 5.1 写边界本身

- **只约束写类访问**：读不受限；`outside` 读成功。
- **Everyone/广泛授权对象**：restricting list 含 Everyone；若某目录/对象给 Everyone 写权限（如部分 Public/临时目录或应用自设 ACL），可能被写。本 spike 的 `outside` 是普通 Medium 目录，未覆盖该情况；DSH 也把 Everyone/hard-link 列为边界。
- **硬链接/符号链接/junction**：未在本 spike 中测试；DSH 记录 hard-link 边界；生产化需要链接检查与路径策略配合。
- **ACL 可写路径**：如果受限进程能在别处修改 ACL/取得所有权，可能扩大写范围；`WRITE_DAC` 等未在 token 中显式移除，需生产化评估。
- **许可范围**：本 spike 由运行器在临时 `allowed` 目录上直接加 ACE + Low 标签；没有 DSH 的 workspace/temp 独立 SID、撤销缓存、精确 ACE 校验、`FILE_DELETE_CHILD` Deny、read-only 模式、ACL 修复/诊断、并发锁。
- **ACL 持久副作用**：ACE/Low 标签写在目录上；本 spike 使用临时目录并在结束时删除；生产化应优先授予真实插件数据目录并明确撤销/修复策略。

### 5.2 读、网络、进程与资源

- **读**：可读任意当前用户可读文件（严格说受限令牌 + Low IL 对读的 normal/restricting 检查仍可能受 token SID 影响；本机实测可读 outside）；没有读侧隔离。
- **网络**：无网络限制；回环连接成功；无法阻止外联。
- **子进程**：Node 子进程可创建；`cmd.exe` 失败说明工具兼容性不稳定；Job 会包含后代，但未单独验证“脱离 Job 的进程”（例如显式 breakaway 未限制）与句柄继承细节。
- **资源**：Job 配置了 kill-on-close + 192MB 进程内存上限；未验证内存上限生效、CPU 时间、Job 总内存、活跃进程数、句柄/IO 限制、磁盘写配额；无 cgroup 等价物。
- **UI/控制台**：`CREATE_NO_WINDOW`；未提供 stdio 管道/控制台；`cmd.exe`、`whoami`/token cmdlet 等可能失败（DSH 亦有记录）。
- **权限**：`CreateProcessAsUserW` 依赖调用者权限；本机标准用户可行；不同加固环境/服务账户/域策略下可能失败（`CreateProcessWithTokenW` 作为第二尝试）；生产化需明确 fail-closed 与降级策略。

### 5.3 与生产运行时的差距

- 当前生产是 worker_threads + RPC façade（v0.19.0），**尚未**使用本 spike 的独立子进程；
- 未实现子进程 ↔ 宿主 IPC/RPC、任务注册/扫描事件/UI 解析器/命令/取消/超时/配置更新/崩溃回收；
- 未实现 ACL 授权/撤销/修复/诊断、策略配置、安装/卸载生命周期、卸载清理、升级迁移；
- 未做 IPC 消息认证/防注入、子进程逃逸、Job breakaway、ACL 篡改等攻击测试；
- 未评估 Electron 打包后 C# 辅助器/PowerShell 的部署与签名、无 PowerShell 环境的替代（原生 exe/addon）、CI 稳定性；
- 签名包、发布者信任、插件市场仍不做。

## 6. 与 DSH Windows ACL 的差异

| 能力 | DSH `dsh-sandbox-windows-acl` | 本 spike |
| --- | --- | --- |
| WRITE_RESTRICTED + restricting SIDs（logon/Everyone/能力） | ✅（koffi FFI） | ✅（C# P/Invoke，Add-Type 编译） |
| 能力 SID 派生 + 目录 ACL 授权 | ✅ workspace/temp 独立 SID + 复用/撤销/精确 ACE | 简化：allowed 单一能力 SID，临时目录直接加 ACE，无撤销缓存 |
| Low IL + 默认 DACL 合并 | ✅ | ✅（本机验证是子进程可运行的关键） |
| `FILE_DELETE_CHILD` Deny / 完整传播 | ✅ | ❌ 未实现；由 Low IL/受限 SID 写检查保证基础边界 |
| 读/网络限制 | ❌ 明确不覆盖 | ❌ 实测允许，明确残余 |
| Job Object | ✅ 由 `dsh-win32-process` 提供 | ✅ 自行实现 kill-on-close + 内存上限 |
| 失败策略 | fail-closed、不回落 | fail-closed、不回落 |
| 生产接入 | DSH subprocess seam / 工具执行 | ❌ 未接入；仍为 spike |

## 7. 可行性结论与建议

**结论：局部可行，不能直接等同于完整 OS 沙箱，也不足以立即替换 worker_threads。**

- ✅ 证明：Windows 11 上独立子进程 + Job Object + `WRITE_RESTRICTED` + Low IL + 能力 SID ACL 可以稳定实现“允许目录可写/删、非允许目录写/删拒绝”，且 Job kill-on-close 可回收；核心 Win32 机制可无新 npm 依赖地用 C#/P/Invoke 原型验证。
- ⚠️ 残余：读/网络/Node 子进程开放、`cmd.exe` 等工具兼容性风险、Everyone/硬链接/ACL 可写路径、内存/CPU/IO 配额未验证；ACL 生命周期与权限/部署工程复杂。
- ❌ 未接入：生产运行时仍是 worker_threads + RPC façade；本 spike 不是“已完成 OS 级隔离”的声明。

**若进入生产化，建议的最小路径**（需另行确认，不在 v0.20.0 范围）：

1. 先做威胁模型与兼容性评审：明确只保写/删边界 + Job 回收，还是要求读/网络隔离（后者需 AppContainer/代理/网络策略等，成本显著更高）；
2. 把 `SandboxLauncher` 从 Add-Type 原型转为可部署辅助器（原生 exe 或受控构建的自带 addon），统一 IPC 协议与 RPC façade（复用 v0.19.0 的 worker 协议语义）；
3. 设计 ACL 生命周期：每插件/工作区能力 SID、授权/撤销/修复/诊断、并发锁、失败回滚、卸载清理；`FILE_DELETE_CHILD` Deny 与 Low 标签传播；
4. 处理工具兼容性（stdio/控制台、`cmd.exe`、PowerShell/token cmdlet）与进程/Job 边界（breakaway、后代、句柄白名单）；
5. 安全验收：写逃逸（Everyone/硬链接/ACL/链接祖先）、Job breakaway、ACL 篡改、IPC 注入、资源耗尽、崩溃恢复、回滚开关；全量回归、build/E2E、文档与能力标记同步；
6. 未完成前，提示词/文档/UI 继续明确“worker 线程不是 OS 沙箱；OS 级隔离仅完成可行性 spike”。

## 8. 复现与证据

```powershell
node spike/os-isolation/run.mjs
node spike/os-isolation/run.mjs --json
pnpm exec vitest run tests/os-isolation-spike.test.ts
```

- 代码：`spike/os-isolation/{SandboxLauncher.cs,run-spike.ps1,probe.mjs,run.mjs}`
- 说明：`spike/os-isolation/README.md`
- 验收：`tests/os-isolation-spike.test.ts`（1 用例；非 Windows 跳过）
- 发布说明：`docs/release-notes-v0.20.0.md`
