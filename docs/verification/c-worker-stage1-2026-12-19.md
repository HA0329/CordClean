# C 类离开宿主进程阶段 1 验证记录（2026-12-19 / v0.25.0）

> 范围：`rule-pack` 迁为可信内置 worker + 显式 C 服务桥（rules/evaluator）+ 宿主 `[worker-audit]`；`scheduler/ai/ai-workshop` 仍待迁出。worker_threads 不是 OS 沙箱。

## 1. 实现

- **信任清单/产物**：`scripts/plugins/builtin-plugins.json` rule-pack → `runtime: "worker"`、`workerEntry: "builtin-workers/rule-pack.mjs"`、`workerKind: "cleaner"`、`workerServices: ["cleaner","pathPolicy","system","settings","rules","evaluator"]`、`workerCBridge: true`；新增 `packages/plugins/rule-pack/src/worker-entry.ts`；`rule-pack/src/index.ts` setup 改 async + `await ctx.rules.importRules(...)`；生成 `builtin-workers/rule-pack.mjs`（246,275 bytes）；共 9 个 worker 产物；manifest 计数 9 worker / 3 in-process / 3 trusted-core / 1 workerCBridge。
- **worker 侧**：`NativeWorkerProxyOptions.allowCBridge` → workerData；`makeCBridge()` 提供 `ctx.rules.importRules(scope, rules, resolveRoots)`（先计算 roots 映射再发宿主）、`ctx.rules.list()`、`ctx.evaluator.evaluate(inputs)`；`makeCtx` 仅 `allowCBridge=true` 时挂载并跳过对应 unsupported getter；`supportedServices` 仅此时加入 rules/evaluator。
- **宿主侧**：`PluginManagerService` 注入 `rules`/`evaluator`；`systemCallForWorker` 新增 `c.rules.importRules`/`c.rules.list`/`c.evaluator.evaluate`，要求 `allowCBridge`；`c.rules.importRules` 用自建 scope（`fiber.name=pluginId`、`effect` 把清理器登记到 `record.workerCleanups`、`emit` 转发宿主 `ctx.emit`）调用 `RulesService.importRules`；`stopNativeWorker`/启动失败时执行并清空 `workerCleanups`；`auditWorkerCall()` 记录 `[worker-audit] <id> <method> [计数/字符数]`（c.*、broker.*、executor.deleteInternal）。
- **C 类其余 3 个**：`scheduler/ai/ai-workshop` 仍 `runtime: in-process` + `trustTier: trusted-core`（迁移前暂态，不再是永久架构决策）；待接口/审计扩展后迁出。

## 2. 测试

- 新增 `tests/builtin-c-workers.test.ts`：
  1. 清单/产物：9 worker、1 workerCBridge、3 in-process、3 trusted-core；rule-pack.mjs 存在；scheduler/ai/ai-workshop 无 workerEntry/产物；
  2. rule-pack 默认 active+worker、tasks > 20（实测 31）、rules > 200（实测 306）、cleaner tasks 38；defaults `{maxItemsPerCategory:400, maxEntriesPerDir:200000}`；disable 后 0 rules、tasks=[]、status stopped；re-enable 恢复。
  - 运行：**2/2 通过**。
- `tests/plugin-rule-pack-contract.test.ts` + `tests/rules.test.ts`：**21/21 通过**（含默认 app 38 任务、规则扫描/清理等）。
- `tests/builtin-a-workers.test.ts` / `tests/builtin-b-workers.test.ts`：清单计数更新为 9 worker / 3 in-process / 3 trusted-core；在全量中通过。
- 手工探针（`.run/probe-rule-pack.ts` / `probe-rule-pack2.ts`，未入库）：active/worker/tasks 31/config；before `{rules:306,tasks:38,status:active}` → disable → `{rules:0,tasks:7,status:stopped}`。

## 3. 验证与构建

| 项目 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `pnpm verify:checks` / `docs:check` | 通过（含 facts/docs/sdk/plugins:check 9 worker drift/product baseline/ui layout） |
| 全量 vitest | **146 文件全部通过；1199 passed / 5 skipped（1204 执行）** |
| `pnpm build` / Electron E2E | 通过；desktop 复制 **9** 个 builtin-workers；E2E 7 页面/扫描全链路/维护计划预览/0 JS 异常 |
| facts | 147 测试文件 / 1208 用例 / 83 RPC / 395 规则（校验通过） |
| 版本/标签/源码包 | 版本 **0.25.0**；标签/源码包见最终交付（未推送远端） |

## 4. 边界与未完成

- **仅阶段 1**：`scheduler`/`ai`/`ai-workshop` 尚未离开宿主进程；文档/提示词已改为“C 类正在迁出（rule-pack 已迁出，3 个待迁出）”，不宣称全部完成。
- C 服务桥只开放 rules/evaluator 子集；宿主审计是 logger `[worker-audit]` 记录（方法/计数/字符数，不含规则正文/密钥），非独立审计存储、非不可抵赖审计、非 OS 沙箱。
- 后续阶段需补：cleaner.list/has/scan/clean、plugins.list、rules.list、settings.set、宿主事件桥（含 scheduler authorize/revoke 回调）、aiContext/egress/UI/window、AiService/AiWorkshopService 的宿主服务代理（当前依赖 `Service` 构造与 `ctx.ai`/`ctx.aiWorkshop` 宿主 API）。
- OS 隔离生产化仍暂缓；worker_threads 非 OS 沙箱。

## 5. 关联

[release-notes-v0.25.0.md](../release-notes-v0.25.0.md) · [current-baseline.md](../current-baseline.md) §17 · [native-worker-runtime.md](../native-worker-runtime.md) §9 · [proposal-alignment.md](../proposal-alignment.md) D26
