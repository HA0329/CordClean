# v0.29.0 验证记录：参照 DeepSeek Harness 加固 Windows ACL 沙箱

> 日期：2026-12-20（Asia/Shanghai） · 环境：Windows 11 NT 10.0.26100，Node 24.24.0 / pnpm workspace，Electron 38 开发运行时；非提权用户（Administrator 过滤令牌）。
> 范围：Windows 外部 v2 `cleaner/widget/active` 的**写/删边界 + Job** 加固。**不是完整 OS 沙箱：读、网络、Node 子进程未隔离**；无新 RPC（仍 83）。本轮曾试做 AppContainer 读/网络隔离并验证其与 Node 子进程 stdio 的平台限制，按用户决定不发布、改回 DSH 模型。

## 1. 参考的 DSH 实现（本机安装版，只读查阅）

- `@deepseek-ai/dsh-sandbox-windows-acl@0.3.0-rc.4`：
  - `README.zh.md`：WRITE_RESTRICTED 受限令牌、restricting SID 写白名单、Low IL、world `FILE_DELETE_CHILD` Deny、能力 ACE 的 DELETE 位作为唯一删除授权来源、`FILE_DELETE_CHILD` 只做 `ContainerInherit`、令牌默认 DACL 能力 SID、已知残余（读/网络未隔离、硬链接、受限孙进程 NAMED pipe stdio EPERM、父进程死亡/清理等）。
  - `src/grant.ts`、`src/acl.ts`、`src/token.ts`、`src/runner.ts`：写授权与拒绝 ACE 的合并、撤销、受限令牌/Job 生命周期。
- `@deepseek-ai/dsh-win32-process@0.3.0-rc.4`：`src/process.ts`（`spawnInheritedJobProcess` / `spawnJobProcess`：先 `CREATE_SUSPENDED` 创建，`AssignProcessToJobObject` 后再 `ResumeThread`；Job `KILL_ON_JOB_CLOSE` 等）。
- 本机 DSH 安装路径：`C:\Users\Administrator.DESKTOP-B166QN2\AppData\Local\npm-cache\_npx\b86ed90107c62dab\node_modules\@deepseek-ai\`。
- 说明：DSH 的 Windows ACL 后端本身是**部分强制**（README §已知限制明确“写入与删除受限；读取、网络与进程可见性不受限”）。CordClean 只移植与外部 v2 插件写/删边界相符的加固，不照搬其“workspace 常驻授权缓存/多模式”等与本项目不同的生命周期。

## 2. 本轮代码改动

- `scripts/os-sandbox/OsSandboxLauncher.cs`
  - `--acl-grant <workDir> <capabilitySid>`：读取 `work` 根上的**显式**规则，幂等移除旧能力 SID ACE 与我们的 world deny；同一 `DirectorySecurity.SetAccessControl` 写入：
    - 能力 SID `FileSystemRights.Modify` Allow，`ContainerInherit | ObjectInherit`；
    - world（`S-1-1-0` / Everyone）`(FileSystemRights)0x40`（`FILE_DELETE_CHILD`，icacls `DC`）Deny，**仅 `ContainerInherit`**。
  - `--acl-revoke <workDir> <capabilitySid>`：只处理显式规则，移除能力 SID ACE 与上述 world deny（继承 ACE 随父规则清除，文件不受 deny 继承）。
  - `RunSupervised`：`CreateProcessAsUserW` / `CreateProcessWithTokenW` 的创建 flags 加 `CREATE_SUSPENDED`；`AssignProcessToJobObject` 成功后才 `ResumeThread`；Resume 失败时终止 Job 并 fail-closed。其余 Job/父进程监视/stdio/IPC 策略不变。
  - 说明：v0.28.0 的旧 helper 仍保留原 `Run` 方法（CLI 未暴露、不在生产路径）；DSH 模型只在新版 `RunSupervised` 生效。
- `packages/core/src/domains/kernel/os-sandbox.ts`
  - 注释更新为 v0.29.0 DSH 式边界/加固；
  - `createOsSandboxTransport` 将 `grantOsSandboxAcl` 纳入 try/catch：Low 标签等后置步骤失败时尝试撤销已写入的 ACE/deny，避免半授权残留。
- `packages/shared/src/project-baseline.ts` + `scripts/collect-facts.ts` + `scripts/check-docs.mjs`
  - `nativeWorker.osSandbox.enforced` 增加 `file-delete-child-deny`、`suspended-create-before-job-assign`（仍保留 write-delete-acl / low-integrity / job-object / kill-on-close / process-memory-limit）；
  - `notEnforced` 仍为 `read, network, node-child-process`；
  - `formatRuntimeBoundarySummary()` 摘要加入 DSH 加固，并保留“不是完整 OS 沙箱”；
  - `check-docs` 校验新 enforced 项。
- `tests/os-isolation-runtime.test.ts`：5 → **7 用例**（见 §3）。
- 文档：`docs/os-isolation-runtime.md`（重构，新增 DSH 关系/边界/验证链接）、新 release notes、CHANGELOG、current-baseline/threat-model/native-worker-runtime/architecture/known-issues/README/plugin-package-v2/runtime-capability-guard 等同步。

## 3. 新增/调整的自动化验收（7 用例）

命令：`pnpm exec vitest run tests/os-isolation-runtime.test.ts --reporter=verbose` → **7/7 通过**（约 13.2s）。

1. **helper ACL（DSH）**：`icacls` 验证授权两次后能力 SID 仅 1 次、world `(CI)(DENY)(DC)` 仅 1 次；`work/sub` 继承 SID 与 deny；已有文件 `work/sub/existing.txt` 有 SID 但**没有** deny；撤销后根/子目录均无 SID 与 deny。
2. **DSH `FILE_DELETE_CHILD` 拒绝**：
   - 插件运行中 `work/protected.txt`（继承能力 SID + Low 标签）；
   - 宿主机用 .NET `FileSecurity` 设置 protected DACL，仅给当前用户显式 FullControl，去除能力 SID ACE（`icacls` 断言不含 SID）；
   - 沙箱内 `fs.unlinkSync(protected.txt)` 返回 `deleted:false` 且错误 `EPERM/EACCES`，文件保留。
   - 对照：原 boundary 用例中的普通 `work` 文件（继承能力 SID）可在沙箱内成功写入/删除。
3. **写/删边界 + env + IPC**：outside 写/删 `EPERM/EACCES`、sentinel 保留；outside 读允许（**已知残余**）；`console.log` 噪音不破坏协议；`DEEPSEEK_API_KEY` 在子进程 env 为 null；TEMP 为 `work/temp`；ACL 撤销后 `icacls` 不含 SID；`required` 启用成功且 `runtime=os-sandbox`。
4. **Job 回收**：插件设 1500ms 延迟写 marker，禁用后等待 1900ms，marker 不存在。
5. **DSH 先挂起后入 Job**：插件以 `cp.spawn(process.execPath, ['-e', '...setTimeout(writeFileSync marker...)'], { detached: true, stdio: 'ignore' })` 派生分离后代（`child.unref()` 后立即返回）；确认 pid 为 number、无 thrown；等 250ms → 禁用插件 → 等 1700ms → marker 不存在（后代随 Job 回收）。
6. **required fail-closed / auto fallback**：不存在的 helper 路径下 `required` → 插件 status=error 且 error 含 OS 沙箱；`auto` → active + runtime=worker + UI resolver 正常；`off` policy useSandbox=false；`required` mode=required；`%TEMP%` 展开辅助断言仍可用。
7. **cleaner scan + 宿主删除**：外部 cleaner 在 os-sandbox 中 `statSync` 扫描目标并 emit；宿主清理 1 项成功（cleaned=1/failed=0），target 被删除。

## 4. 全量/静态/端到端验证

| 检查 | 结果 |
| --- | --- |
| `tests/os-isolation-runtime.test.ts` | **7/7 通过**（13.16s） |
| 全量 `pnpm exec vitest run` | **148 文件通过；1211 passed / 5 skipped（1216 executed）**；最终重跑 114.66s |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm verify:checks` | 通过：facts:check（149 文件 / 1220 用例 / 12 插件 / 38 任务 / 83 RPC / 395 规则）、docs:check（23 文件）、docs:sync:check（113 标记 / 16 当前口径文档）、sdk:check、test:sdk 24 用例、plugins:check 12 worker、product:baseline:check、ui:layout:check |
| `pnpm build` | 通过：build:ui + helper 编译（os-sandbox-launcher.exe 20,480 bytes）+ 12 builtin workers + desktop main/preload/workshop-runtime-child 到 `apps/desktop/dist/` |
| `node scripts/e2e-ui.mjs` | 通过：7 页面渲染、侧边栏交互（折叠/搜索/快捷键）、扫描全链路、0 JS 异常；临时外部 widget **`runtime=os-sandbox status=active`**，侧边栏插件页面正常，禁用后入口移除 |
| `node scripts/e2e-full-audit.mjs` | **首轮 45/46**：设置页“定时任务新建/删除/模式切换”在关闭消息框时超时（`等待超时：消息框关闭(Esc)`）；**重跑 46/46 通过**、0 JS 异常/console.error。判定为既有 UI 时序偶发（本轮未改设置页/调度代码），未定位新缺陷；保留首轮失败记录 |

补充说明：
- 本轮 `pnpm facts` 生成的 facts 为 **149 文件 / 1220 用例**；全量 vitest executed 为 148 文件 / 1216（差 1 文件 / 4 用例）。该差异来自事实表既有的 SDK 测试口径（`pnpm verify:checks` 内另有 `test:sdk` 4 文件 / 24 用例，facts 只按既定规则纳入其中一部分），v0.28.0 时同样为 149/1218 对 148/1214；本轮没有改动计数脚本，不据此虚构测试数。
- 发现并修复的一个测试侧问题：Windows PowerShell 在 vitest 子进程环境里无法自动加载 `Microsoft.PowerShell.Security` 模块（`Get-Acl` 不可用），且 `Set-Acl` 对带 Low 标签文件可能报 `SeSecurityPrivilege`；测试改用 .NET `FileSecurity` 构造 protected DACL，不依赖该模块。
- 本轮**未重跑真实模型 AI 深度测试**（需 API Key；v0.26.1 的 28/28 + 16/16 仍是历史证据）。未跑项不写成通过。

## 5. 必须保留的残余边界

- **读未隔离**（当前用户可读文件可读）；**网络未限制**；**Node 子进程仍可创建**（后代继承 Job；受限孙进程默认 NAMED pipe stdio 可能 `EPERM`——DSH README 也记录）。
- `cmd.exe` 等控制台工具在受限令牌/Low IL 下可能失败。
- 硬链接是文件对象别名，授权 ACE 传播到同一文件对象后，外部别名仍可写；Everyone 可写对象、ACL 可写路径、ACL 篡改、被其他 AppContainer 包 SID 标记对象等未穷尽验收。
- 无 CPU/IO/句柄/Job 总内存/磁盘写配额；Job 进程内存上限 256MB 已配置但未做超限压力验收；Job breakaway/句柄继承攻击未穷尽。
- **父进程死亡 watch 已实现但本轮未单独自动化/手工验收**。
- helper 未代码签名、无更新机制；非 Windows / helper 缺失 / `off` → worker_threads（非 OS 沙箱）；desktop/integration、旧式 native 与 12 个可信内置 worker 不在 os-sandbox。
- **本轮未实现/未发布 AppContainer 读/网络隔离**；不把 os-sandbox 写成“完整 OS 沙箱”，不替代签名/来源信任。
