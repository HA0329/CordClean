# CordClean v0.25.0 发布说明

> 发布日期：2026-12-19 · 主题：**C 类离开宿主进程（阶段 1：rule-pack 可信内置 worker + 显式 C 服务桥与宿主审计）**

## 一、决策变更

- 用户明确要求：**让 C 类离开宿主进程，完善 C 类接口与审计**；此前“C 类保持进程内是架构决策”的口径被推翻。
- 分阶段实施：**本版本先迁 `rule-pack`**；`scheduler` / `ai` / `ai-workshop` 仍暂留宿主进程内，等待 cleaner/plugins/settings 写/事件/aiContext/egress/Service 代理与审计完善后迁出。暂留是迁移前暂态，不是永久架构决策。
- 版本号 **0.25.0**；无新增 RPC（仍 83）；AI 顾问契约 v5 / 工坊上下文 schema 6 不变。

## 二、rule-pack：首个 C 类 worker

- `rule-pack` 信任清单：`runtime: "worker"`、`workerEntry: "builtin-workers/rule-pack.mjs"`、`workerKind: "cleaner"`、`workerServices: ["cleaner","pathPolicy","system","settings","rules","evaluator"]`、`workerCBridge: true`；生成 `builtin-workers/rule-pack.mjs`（约 246 KB）；内置 worker 产物共 **9** 个（A4+B4+rule-pack）。
- 新增 `packages/plugins/rule-pack/src/worker-entry.ts`（复用原插件定义）；`rule-pack/src/index.ts` 的 `setup` 改为 async 并 `await ctx.rules.importRules(...)` 以适配跨线程 RPC；`manifest.ts` 共 9 个 `runtime: worker`、3 个 `runtime: in-process`、3 个 `trustTier: trusted-core`、1 个 `workerCBridge: true`。
- **显式 C 服务桥**：
  - `NativeWorkerProxyOptions.allowCBridge` → workerData `allowCBridge`；仅该授权下 worker 获得 `ctx.rules`（`importRules`/`list`）与 `ctx.evaluator`（当前 `evaluate`）代理，`supportedServices` 仅对 rule-pack 扩展 rules/evaluator；外部与未授权 worker 无此代理。
  - 宿主 `systemCallForWorker` 新增 `c.rules.importRules` / `c.rules.list` / `c.evaluator.evaluate`，全部要求 `allowCBridge`；`rules.importRules` 使用宿主自建 scope 调 `RulesService.importRules`（`scope.effect` 清理器登记到 `record.workerCleanups`、`scope.emit` 转发宿主事件），worker 停用/失败时自动回收规则与任务（实测 306 rules/38 tasks → disable 后 0 rules/7 tasks → re-enable 恢复）。
  - **审计**：`auditWorkerCall()` 对 `c.*`、`broker.*`、`executor.deleteInternal` 记录 `[worker-audit] <plugin> <method>` + 计数/脚本字符数（不记录规则正文/密钥）；宿主 `PluginManagerService` 注入 rules/evaluator。
- 边界：worker_threads 仍不是 OS 沙箱；C 服务桥只开放 rule-pack 所需的 rules/evaluator 子集，不是把全部宿主服务交给 C；未迁出的 3 个 C 类仍为 `runtime: in-process` + `trustTier: trusted-core`。

## 三、全面文件更新

- 提示词源：`packages/shared/src/ai-workshop.ts`、`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai-workshop/src/contract.ts` 全部从“8 个 worker + C trusted-core 进程内是架构决策”更新为“9 个可信内置 worker（A4+B4+rule-pack 经显式 C 服务桥）+ scheduler/ai/ai-workshop 待迁出”；修正 `focus` 等旧口径。
- 全局文档：README、current-baseline（新增 §17、能力矩阵/边界/提示词口径）、native-worker-runtime（覆盖表/边界/新增 §9）、plugin-package-v2（运行时范围、7.4）、builtin-plugin-upgrade-assessment（阶段 3 标为迁出中）、runtime-capability-guard、ai-prompts（新增 v0.25.0 条目、当前规则更新）、proposal-alignment（当前版本 + D26）；新增本发布说明与验证记录；CHANGELOG 顶部新增 v0.25.0；v0.23.0–v0.24.1 的“C 进程内”文字仅作为历史快照。
- 生成物：manifest/worker 产物/facts/SDK 重新生成；facts **147 测试文件 / 1208 用例 / 83 RPC / 395 规则**。

## 四、验证

- `tests/builtin-c-workers.test.ts`（新增）：**2/2 通过**（9 worker/1 workerCBridge/3 in-process/3 trusted-core 与产物；rule-pack 默认 active+worker、31 任务、306 规则；disable 回收规则/任务；re-enable 恢复）
- `plugin-rule-pack-contract` + `rules`：**21/21 通过**；A/B worker 测试更新为 9 worker 计数
- `pnpm typecheck`、`pnpm verify:checks`、`pnpm docs:check`：通过
- 全量 vitest：**146 文件全部通过；1199 passed / 5 skipped（1204 执行）**；`pnpm typecheck` / `typecheck:ui` / `build` 通过（desktop 复制 9 个 builtin-workers）；Electron E2E 通过（7 页面、扫描全链路、维护计划预览、0 JS 异常）；facts 147 文件 / 1208 用例 / 83 RPC
- 未推送远端；标签/源码包见最终交付

## 五、已知限制 / 下一步

- **只完成阶段 1**：`scheduler` / `ai` / `ai-workshop` 尚未迁出；仍需实现并审计：cleaner.scan/clean/list/has、plugins.list、rules.list、settings.set、宿主事件桥（含 scheduler authorize/revoke 回调）、aiContext/egress/UI/window，以及 `AiService`/`AiWorkshopService` 的宿主服务代理（当前依赖 `Service` 构造与宿主 API `ctx.ai`/`ctx.aiWorkshop`）。未完成前不能宣称“C 类已全部离开宿主进程”。
- C 服务桥目前只覆盖 rules/evaluator；审计为宿主 logger `[worker-audit]` 事件日志，未落独立审计文件/查询 API；属于初始审计，不是 OS 沙箱或不可抵赖审计。
- 全量测试需重新执行；v0.25.0 仅完成阶段 1 代码/文档；OS 隔离生产化仍暂缓。
