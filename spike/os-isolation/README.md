# Windows OS 级隔离可行性 spike（v0.20.0）

> **这不是生产插件运行时，也不是完整 OS 沙箱。** 本目录是 Phase 3 的可行性原型：验证“独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界”在 Windows 上是否可落地，并如实记录残余边界。
> 完整报告与 DSH 对比见 [docs/os-isolation-spike.md](../../docs/os-isolation-spike.md)；v0.20.0 发布说明见 [docs/release-notes-v0.20.0.md](../../docs/release-notes-v0.20.0.md)。

## 目录

| 文件 | 作用 |
| --- | --- |
| `SandboxLauncher.cs` | Win32 启动器（PowerShell `Add-Type` 编译，无额外 npm 依赖）：`CreateRestrictedToken(WRITE_RESTRICTED)`、Low IL、令牌默认 DACL 能力 SID、Job Object（kill-on-close + 进程内存上限）、`CreateProcessAsUserW`（失败时尝试 `CreateProcessWithTokenW`，不回落不受限）。 |
| `run-spike.ps1` | 编排器：准备 `allowed/outside/lowonly`、给 `allowed` 加能力 SID ACL 与 Low 标签、`lowonly` 仅加 Low 标签；以受限令牌启动探针；运行 Job kill-on-close 探针；输出 JSON。 |
| `probe.mjs` | 受限令牌下的 Node 探针：验证 allowed 写/读/删、outside 写/删拒绝、outside 读允许、lowonly 写拒绝、回环网络、Node/cmd 子进程，结果写 `allowed/probe-result.json`。 |
| `run.mjs` | Node 入口：创建临时根目录、回环 TCP 服务器、计算能力 SID、调用 PowerShell、汇总结果与清理；`--json` 输出机器可读结果。 |

## 运行

要求：Windows 10/11、Node.js、PowerShell 7（`pwsh`，推荐；自动检测）或 Windows PowerShell 5.1（`powershell.exe`；会清理继承的 PS7 `PSModulePath`，本机从 Node 启动时偶发 AMSI AccessViolation，测试默认用 `pwsh`）。

```powershell
node spike/os-isolation/run.mjs            # 人类可读摘要；退出码 0/1
node spike/os-isolation/run.mjs --json     # 机器可读结果
pnpm exec vitest run tests/os-isolation-spike.test.ts
```

可用 `CORDCLEAN_SPIKE_POWERSHELL=powershell.exe` 强制走 Windows PowerShell 5.1。

## 本机实测结果（2026-12-15，Windows 11 IoT 企业版 LTSC 10.0.26100，Node v24.24.0）

| 观察项 | 结果 | 说明 |
| --- | --- | --- |
| allowed 目录写/读/删 | ✅ 允许 | `allowed` 有 Low 标签 + 能力 SID `Modify` ACE；令牌 restricting SID 含能力 SID |
| outside 写/删 | ✅ 拒绝（`EPERM`） | outside 为 Medium 完整性且无能力 SID ACE；受限令牌 + Low IL 双重作用 |
| lowonly（Low 标签、无能力 SID ACE）写 | ✅ 拒绝（`EPERM`） | 证明 ACL 能力 SID 是写边界的一部分，而非仅靠 Low 完整性 |
| outside 读 | ⚠️ 允许 | 读侧未隔离（Low IL 默认可读 Medium 对象） |
| 本机回环网络 | ⚠️ 允许（1 次连接） | 网络未限制 |
| Node 子进程 | ⚠️ 允许 | 进程创建没有被令牌禁止；子进程继承 Job |
| `cmd.exe` 子进程 | ⚠️ 失败（exit 1） | 受限令牌/Low IL 下控制台工具兼容性风险（DSH 也记录 `whoami`/token cmdlet 等失败） |
| Job Object kill-on-close | ✅ 生效 | 400ms 关闭 Job 句柄后，1.5s 后写 marker 的子进程未写出 marker |
| Job Object 进程内存上限 | 已配置 192 MB | 未单独做压力验证；见残余边界 |
| PowerShell | 7.6.6 与 5.1.26100.8115 均实测通过 | 5.1 需处理 PSModulePath/AMSI 偶发问题 |

## 与 DSH Windows ACL 的关系

参考了 DSH `dsh-sandbox-windows-acl` 的核心设计：
- `WRITE_RESTRICTED` 受限令牌 + restricting SIDs（logon SID + Everyone + 能力 SID）；
- 能力 SID 由规范路径 SHA-256 派生（`S-1-4-<a>-<b>`），写权限通过目录 ACL 授予；
- 令牌降为 Low 完整性，写授权目录加 Low 标签；
- 令牌默认 DACL 合并能力 SID（避免受限令牌新建管道/事件在 pass-2 写检查失败，导致子进程 `0xC0000142`）；
- Job Object `KILL_ON_JOB_CLOSE`（DSH 由 `dsh-win32-process` 实现）。

本 spike **没有**复刻 DSH 的全部强化：
- 没有 per-session 私有 temp 能力 SID、撤销缓存、工作区 ACL 复用/修复/锁；
- 没有 `Deny FILE_DELETE_CHILD`（Everyone）与完整目录树传播/精确 ACE 校验；
- 没有 `read-only` 模式、ACL 持久化/撤销/诊断工具、`verified` 的 AppContainer/读侧/网络限制；
- 没有跨进程 IPC/RPC façade 接入、服务生命周期、CI/部署打包；仍用 `Add-Type` 运行时编译 C#，不是生产形态；
- 没有系统级资源配额（CPU/IO/句柄/网络），Job 内存上限未压力验证。

## 明确残余边界

- worker/子进程仍可读任意可读文件；可发起网络连接；Node 子进程可创建（继承 Job）；`cmd.exe` 等工具可能因受限令牌/Low IL 失败；
- 仅写/删边界受能力 SID + Low IL 约束；Everyone 等广泛授权对象、硬链接、可写对象、ACL 可写路径等仍是已知/未验证残余（DSH 亦记录 Everyone/hard-link 边界）；
- 本 spike 只验证“允许目录可写、非允许目录写/删被拒、Job kill-on-close”；**不构成完整 OS 沙箱或生产安全认证**；
- 生产接入需要：独立子进程替换 worker_threads、RPC/IPC 与任务/UI/取消/超时迁移、ACL 授权/撤销/修复/诊断、权限与策略配置、部署/签名/CI、安全验收与回滚开关；本版本未做。

## 结论

**可行性：局部可行。** 在 Windows 11 上，用独立子进程 + Job Object + `WRITE_RESTRICTED` 受限令牌 + Low IL + 能力 SID ACL，可以形成“写/删边界 + 崩溃/资源回收”的可验证原型；但读、网络、子进程、控制台工具兼容性、Everyone/硬链接等残余以及 ACL 生命周期工程复杂度决定了它**不是完整 OS 沙箱**，也不足以直接替换当前 worker_threads 运行时。下一阶段应先做“生产化设计与威胁/兼容性评审”，再决定是否接入。
