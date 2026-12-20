# OS 级隔离生产运行时验证记录（2026-12-20 / v0.28.0）

> 范围：Windows 外部 v2 `cleaner/widget/active` 的 os-sandbox 生产接入（写/删 + Job 边界；**读/网络/Node 子进程未隔离，不是完整 OS 沙箱**）。可信内置 12 worker 仍 worker_threads；desktop/integration/旧式 native 仍在宿主进程内。

## 1. 实现清单

- `scripts/os-sandbox/OsSandboxLauncher.cs`：生产 helper（Console exe）；支持 `--acl-grant` / `--acl-revoke` 与守护运行；受限令牌（WRITE_RESTRICTED，restricting SIDs = Everyone + logon SID + 能力 SID）、Low IL、令牌默认 DACL 能力 SID、Job Object（KILL_ON_JOB_CLOSE + PROCESS_MEMORY）、stdio 继承、父进程句柄监视（父死 TerminateJobObject）、fail-closed。
- `scripts/build-os-sandbox.mjs` + `package.json`：`os-sandbox:build`；`build:desktop` 自动编译 helper 到 `apps/desktop/dist/os-sandbox-launcher.exe`。
- `packages/core/src/domains/kernel/os-sandbox.ts`：策略解析、沙箱布局、能力 SID、ACL 授权/撤销、最小环境、子进程 bootstrap + v8 行协议、`SandboxProcessTransport`（EventEmitter: message/error/exit、terminate、unref、stderr 环形缓冲、ACL 清理）。
- `packages/core/src/domains/kernel/native-worker-proxy.ts`：`NATIVE_WORKER_RUNTIME_SCRIPT` 导出、bootstrap 兼容、`buildNativeWorkerData`、`NativeWorkerTransport`、`createOnTransport`。
- `packages/core/src/domains/kernel/plugins.ts`：外部 v2 cleaner/widget/active 选择 os-sandbox（Windows 默认 auto；required fail-closed；off/helper 缺失回退 worker）；`record.workerSandbox`；`list().runtime` 返回 `os-sandbox`。
- `packages/shared/src/services.ts` / `rpc.ts` / `project-baseline.ts`：runtime 类型新增 `os-sandbox`；`formatRuntimeBoundarySummary()`；能力基线 `nativeRuntime=os-sandbox-external`、`nativeWorker.transport=os-sandbox`、`builtinInProcess=false`、`osSandbox` 强制/未强制清单；`scripts/collect-facts.ts` / `scripts/check-docs.mjs` 同步校验。
- `packages/ui/src/views/PluginsView.vue`：插件卡片运行时透明标签（OS 沙箱（写/删边界）/worker_threads）+ 残余边界 tooltip。
- `packages/host/src/workshop-runtime-child.ts` / `packages/shared/src/workshop-runtime.ts`：运行时测试器接受 `os-sandbox`/`worker` 并报告实际 runtime；limits 说明写/删+Job 边界、非完整沙箱。
- 提示词：`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、`.../index.ts` 通过 `formatRuntimeBoundarySummary()` 更新；`docs/ai-prompts.md` 新增 v0.28.0 条；`docs:check` 关键词仍通过。
- 文档：新增 `docs/os-isolation-runtime.md`、`docs/release-notes-v0.28.0.md`、本记录；更新 `current-baseline.md`（顶部/能力矩阵/信任表/§5/§22）、`native-worker-runtime.md`（§5/§11）、`threat-model.md`（§3.1/3.2/3.3）、`plugin-package-v2.md`、`runtime-capability-guard.md`、`plugin-usage.md`、`plugin-testkit.md`、`architecture.md` §10.12、`os-isolation-spike.md`（v0.28.0 更新注记）、`README.md`、`thesis-outline.md`、`ai-prompts.md`、`known-issues.md`、`builtin-plugin-upgrade-assessment.md`、`mentor-brief` 03/04 关键段落。

## 2. 实机/自动化验收

| 检查 | 结果 |
| --- | --- |
| `tests/os-isolation-runtime.test.ts` (5 用例) | **5/5 通过** |
| ACL：helper `--acl-grant`/`--acl-revoke` 幂等；SID 出现 1 次后撤销 | 通过（icacls 输出断言） |
| 边界：widget os-sandbox 中 inside 写成功；outside 写/删 EPERM/EACCES；sentinel 保留；outside 读允许（如实记录残余） | 通过 |
| env 最小化：子进程 `process.env.DEEPSEEK_API_KEY` 为 null；TEMP 指向 sandbox work/temp；cwd=work | 通过 |
| 协议：插件 `console.log` 噪音不破坏 v8 行协议；UI command 正常返回 | 通过 |
| Job 回收：插件遗留 1500ms 延迟写；disable 后 1900ms marker 不存在 | 通过 |
| required + helper 不存在 → 插件 status=error（含 “OS 沙箱”），不回退 worker | 通过 |
| auto + helper 不存在 → active、runtime=worker、UI resolve 正常 | 通过 |
| 外部 cleaner 在 os-sandbox 中 scan 候选；宿主 clean/quarantine 唯一删除入口；coverage scannedRoots=1 | 通过 |
| Electron E2E（`scripts/e2e-ui.mjs`）临时外部 v2 widget | `runtime=os-sandbox` active；侧边栏插件页面正常；7 页面/扫描全链路/0 JS 异常 |
| `tests/os-isolation-spike.test.ts` 历史 spike | 保留并继续通过 |
| 既有 worker 相关测试（native-worker-runtime / workshop-runtime-test / prompt tests） | 适配 os-sandbox/worker 双运行时后通过 |
| 全量 vitest | **148 文件全部通过；1209 passed / 5 skipped（1214 执行）**（facts 149 文件/1218 用例含 SDK 测试） |
| `pnpm verify:checks` / typecheck / typecheck:ui | 全部通过 |
| `pnpm build` / E2E | 通过；helper 编译到 `apps/desktop/dist/os-sandbox-launcher.exe`；12 个 builtin-workers 复制；Electron E2E 7 页面/扫描全链路/0 JS 异常；临时外部 widget 实测 **runtime=os-sandbox** |
| facts | **12 插件 / 38 任务 / 83 RPC / 149 文件 / 1218 用例 / 395 规则**（校验通过） |
| 版本/标签/源码包 | 版本 **0.28.0**；标签/源码包见最终交付（未推送远端） |

## 3. 不夸大边界（与 release-notes / 代码一致）

- **强制**：Windows 外部 v2 写/删仅限 own sandbox work 目录；Low IL/受限令牌/能力 SID ACL；Job kill-on-close/256MB 上限；父进程死亡终止 Job；ACL 授权撤销幂等；最小 env；required fail-closed/auto 回退。
- **未强制**：读（允许当前用户可读文件）；网络（允许）；Node 子进程（可创建，继承 Job）；`cmd.exe` 工具兼容性残差；无 CPU/IO/句柄/Job 总内存配额的完整验收；Everyone/硬链接/ACL 可写路径/ACL 篡改/Job breakaway 未穷尽；helper 未签名；无独立审计存储；非完整 OS 沙箱；不替代签名/来源信任。
- **范围**：仅 Windows 外部 v2 cleaner/widget/active。12 个可信内置 worker 仍 worker_threads；desktop/integration/旧式 native 进程内；legacy worker JS 守卫不变。
- 真实模型测试（AI 工坊）本轮未重跑（需要 API Key）；既往深度测试仍是历史证据；os-sandbox 下 AI 工坊运行时测试器通过结构/命令测试，不能推断真实模型生成质量。

## 4. 关联

- [os-isolation-runtime.md](../os-isolation-runtime.md) · [release-notes-v0.28.0.md](../release-notes-v0.28.0.md) · [current-baseline.md](../current-baseline.md) §5/§22 · [os-isolation-spike.md](../os-isolation-spike.md)
- 源码：`scripts/os-sandbox/OsSandboxLauncher.cs`、`scripts/build-os-sandbox.mjs`、`packages/core/src/domains/kernel/{os-sandbox,native-worker-proxy,plugins}.ts`、`tests/os-isolation-runtime.test.ts`
