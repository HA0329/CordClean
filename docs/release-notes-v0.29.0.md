# CordClean v0.29.0 发布说明

> 发布日期：2026-12-20 · 主题：**参照 DeepSeek Harness 加固 Windows ACL 沙箱**——在 v0.28.0 os-sandbox 基础上移植 DSH 的 `FILE_DELETE_CHILD` 环境性删除拒绝、挂起创建后入 Job 的创建顺序与幂等 ACL 生命周期。**仍只强制写/删 + Job 边界：读、网络、Node 子进程未隔离，不是完整 OS 沙箱**；不替代签名/来源信任。无新 RPC（仍 83）。

## 一、为什么改回 DSH 模型

v0.29.0 开发中曾试做 AppContainer 读/网络隔离，但在 Windows 上遇到 Node 子进程 stdio（NAMED pipe 访问）与 AppContainer 组合的平台限制，也不符合用户“参照 DSH 的合适”的最终决定。本版不发布 AppContainer 方案，改为贴近 DeepSeek Harness 已验证的 Windows ACL 受限令牌后端（`dsh-sandbox-windows-acl`）及其 Win32 进程原语（`dsh-win32-process`），把其**适用于 CordClean 插件沙箱**的加固点移植进现有 helper。DSH 文档明确该后端是**部分强制**（读/网络不在范围内），CordClean 同样如实标注“不是完整 OS 沙箱”。

## 二、这一版做了什么

- **DSH 式 `FILE_DELETE_CHILD` 环境性删除拒绝**（`scripts/os-sandbox/OsSandboxLauncher.cs` `--acl-grant` / `--acl-revoke`）：
  - 授权时在同一个 `SetAccessControl` 中写入：该插件能力 SID 的 `Modify` Allow（`ContainerInherit | ObjectInherit`）+ **world（Everyone / `S-1-1-0`）对 `FILE_DELETE_CHILD`（`0x40` / icacls `DC`）的 Deny（仅 `ContainerInherit`）**；
  - 删除文件既可能用文件自身 `DELETE`，也可能靠父目录 `FILE_DELETE_CHILD` 获准，而后者不需要 restricting SID 副署。加入 world 拒绝后，**能力 ACE 的 `DELETE` 位成为 `work` 内删除授权的唯一来源**；
  - 由于仅容器继承，拒绝只落在 `work` 及其子目录（不落到文件，避免破坏 `FullControl` 打开）；撤销时同时移除能力 SID ACE 与该 world 拒绝，再恢复 Medium 标签；
  - 幂等：重复授权不产生重复 SID/deny 规则；重复撤销不报错。宿主 `createOsSandboxTransport` 现在把授权也纳入 try/catch，Low 标签等后置步骤失败时会撤销已写入的 ACE/拒绝。
- **先挂起创建、入 Job 后再恢复**（DSH `spawnInheritedJobProcess` 的顺序）：
  - `CreateProcessAsUserW` / `CreateProcessWithTokenW` 改用 `CREATE_NO_WINDOW | CREATE_SUSPENDED`；
  - `AssignProcessToJobObject` 成功后才 `ResumeThread`（失败时终止 Job 并 fail-closed），关闭“创建后、入 Job 前子进程已开始执行”的竞态窗口。
- **保持 v0.28.0 既有运行时**：`WRITE_RESTRICTED` 受限令牌（Everyone + logon SID + 每插件能力 SID）、Low IL、能力 SID + Low 标签仅授予 `dataDir/os-sandbox/<plugin>/work`、Job `KILL_ON_JOB_CLOSE` + 256MB 进程内存上限、父进程句柄监视（父死终止 Job）、stdio v8 行协议复用 NativeWorker 运行时、最小 env、策略 `auto|required|off`、宿主唯一删除入口均不变；无新 RPC/插件 API 变更。
- **测试**（`tests/os-isolation-runtime.test.ts`，7 用例）：
  - ACL 授予/撤销幂等：能力 SID ACE、world `(CI)(DENY)(DC)`、目录继承/文件不继承、撤销后全部消失；
  - **构造无文件级 DELETE 授权的文件**（保护其 DACL 去掉能力 SID ACE）后，沙箱内 `unlink` 失败、文件保留；正常 work 文件仍可删除；
  - 原有写/删边界 + env 最小化 + IPC 协议 + 非授权读仍允许（已知残余）；
  - Job 回收；派生 `detached:true, stdio:'ignore'` 子进程在禁用后也被 Job 回收（验证挂起后入 Job / 后代继承）；
  - required helper 缺失 fail-closed / auto 缺失回退 worker；
  - 外部 cleaner scan + 宿主唯一删除入口。
- **基线/文档**：`PROJECT_BASELINE.capabilities.nativeWorker.osSandbox.enforced` 新增 `file-delete-child-deny`、`suspended-create-before-job-assign`；`formatRuntimeBoundarySummary()` 与 `docs/check-docs.mjs` 同步校验强制/残余标记；更新 `docs/os-isolation-runtime.md`、current-baseline、threat-model、native-worker-runtime、architecture、known-issues、README、AI 提示词口径与验证记录。

## 三、强制边界与未强制

**本轮新增可验证的强制点**：

- `FILE_DELETE_CHILD` Deny 存在、幂等、仅容器继承；无文件级 `DELETE` 授权时不能借父目录权限删除 work 内文件；
- 撤销后 SID ACE 与 deny 规则均移除，Low 标签恢复 Medium；
- 子进程挂起创建 → 入 Job → 恢复；派生的分离后代在禁用后无法继续延迟写入；
- 其余 v0.28.0 已测边界保持不变：outside 写/删 `EPERM/EACCES`、API Key 不进子进程 env、`required` fail-closed、`auto` 回退、cleaner scan + 宿主清理。

**仍未强制（如实保留，不宣称完整 OS 沙箱）**：

- **读未隔离**（当前用户可读文件可读）；**网络未限制**；**Node 子进程可创建**（后代继承 Job；管道 stdio 孙进程受 Windows NAMED pipe 限制可能 `EPERM`，DSH 文档也记录）；
- `cmd.exe` 等工具在受限令牌/Low IL 下可能失败；
- 硬链接是文件对象别名，授权 ACE 会传播到同一文件对象，外部别名可写；Everyone 可写对象/ACL 可写路径/ACL 篡改等未穷尽验收；
- 无 CPU/IO/句柄/Job 总内存/磁盘写配额；内存上限已配置但未超限压力验收；Job breakaway/句柄继承攻击未穷尽；
- **父进程死亡 watch 已实现，但本轮未单独自动化/手工验收**；
- helper 未签名、无更新机制；`desktop/integration`/旧式 native/可信内置 worker 不在 os-sandbox；非 Windows/helper 缺失/off 回退 worker_threads（非 OS 沙箱）。

详见 [docs/os-isolation-runtime.md](os-isolation-runtime.md) 与 [os-isolation-dsh-hardening-2026-12-20.md](verification/os-isolation-dsh-hardening-2026-12-20.md)。

## 四、兼容性

- 外部 v2 插件清单/代码无需修改；`runtime` 仍为 `os-sandbox` / `worker`；策略、IPC、服务 façade 与 v0.28.0 相同。
- 若 work 内文件自身没有给能力 SID 的 `DELETE` 权限（例如被外部工具改了 DACL），删除现在会被拒绝而非借父目录权限成功；这是有意的 DSH 式收紧。
- 旧 v0.28.0 workDir 上的既有能力 SID ACE 会被新 helper 幂等替换；旧版没有 deny ACE，本轮授权后补齐；撤销会同时移除。
- 仍由 `pnpm os-sandbox:build` / `pnpm build` 编译 helper；若 helper 未更新（旧 exe 无 deny 逻辑），v0.29.0 的加固不会自动生效——发布包/构建流程需重新编译。

## 五、验证（最终结果见验证记录）

- `tests/os-isolation-runtime.test.ts`：**7/7 通过**；
- 全量 vitest：**148 files passed；1211 passed / 5 skipped（1216 executed）**；
- facts：**149 文件 / 1220 用例 / 12 插件 / 38 任务 / 83 RPC / 395 规则**（facts 含 SDK 测试，口径高于 vitest executed）；
- `pnpm verify:checks`、`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm build` 通过（最终以验证记录回填为准）；
- Electron E2E（`node scripts/e2e-ui.mjs`）与全量 UI 审计是否本轮重跑、结果如何，见验证记录；不把未跑项写成通过。

## 六、下一步

若要继续逼近读/网络隔离，需在 DSH 之外另配读侧/网络机制（AppContainer 能力令牌/代理/WFP 等），并处理 Node 孙进程 NAMED pipe stdio 兼容边界；公开插件市场前仍必须补签名/发布者信任、helper 签名与更新、ACL 诊断/修复与更完整攻击验收。本版定位是：**沿用 DSH 成熟模型，把写/删边界做扎实；不把“部分强制”包装成“完整 OS 沙箱”**。
