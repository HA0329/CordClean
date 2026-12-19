# C 类全部离开宿主进程验证记录（2026-12-19 / v0.26.0）

> 范围：scheduler / ai / ai-workshop 迁为可信内置 worker（rule-pack 已在 v0.25.0）；显式 C 服务桥、async 事件桥、Service 代理、审计；12 个内置 worker、0 个 in-process。worker_threads 非 OS 沙箱。

## 1. 实现摘要

- **信任清单/产物**：C 类 4 个 `runtime: worker`、`workerCBridge: true`；manifest 12 worker、4 workerCBridge、0 in-process、0 trusted-core；新增 `builtin-workers/{scheduler,ai,ai-workshop}.mjs`（80,273 / 270,283 / 650,710 bytes）；总产物 12 个。
- **worker/宿主接口**：worker `makeCBridge` 增加 rules/evaluator/cleaner/plugins/settings/egress/aiContext 子集、事件桥、`ctx.reflect.provide`；`NativeWorkerProxy` 增加 `runEvent` / `callService` / `callEvaluator` / `run-service` / `run-evaluator`；宿主 `PluginManagerService` 注入 egress/aiContext，新增 c.cleaner.*、c.plugins.list、c.settings.set、c.egress.check、c.aiContext.list/collect、c.evaluator.register/unregister/use、c.event.on/off/emit、c.service.provide/unprovide 与 `dispatchWorkerEvent`；全部要求 `allowCBridge`。
- **scheduler**：`rulesHash` 改为 `string | Promise<string>`（同步 in-process + worker Promise）；setup/授权/run 链路 await；宿主 API scheduler/* 改 async `dispatchWorkerEvent`；`workerSettings` 对 C 增加 `scheduler` 快照。
- **ai**：`AiService` 的 cleaner/egress/aiContext 调用 await/缓存；`setup` async；evaluator 注册→宿主 `run-evaluator` 回调；`ctx.ai` async Service 代理；`ai/status`、`ai/last` 等 API await。
- **ai-workshop**：`ctx.aiWorkshop` Service 代理；`projectBrief` async；宿主 API status/cancel 等 await；进度事件转发。
- **审计/日志**：`auditWorkerCall` 记录 `[worker-audit] <id> <method> [计数/字符数]`；worker logger 支持 printf 占位符。

## 2. 测试

- 新增/更新 `tests/builtin-c-workers.test.ts` — **4/4 通过**：清单/产物；rule-pack 生命周期与规则/任务回收恢复；scheduler worker async 事件桥授权 + run 经宿主 cleaner.scan/clean 自动清理 safe 项（history.cleaned=1）；ai/ai-workshop worker 启用、`ctx.ai`/`ctx.aiWorkshop` 状态、`workshop.models(false)` fallback、`contextCheck` canGenerate、evaluator 注册与禁用回收。
- AI 相关 8 文件（plugin-ai-contract、plugin-ai-workshop-contract、ai-workshop-plugin、ai-workshop-context-check、ai-workshop-view-model、ai-workshop-contract、ai-plugin-workshop、ai.test）：**70/70 通过**。
- scheduler 3 文件（plugin-scheduler-contract、scheduler、scheduler-catchup）：**43/43 通过**。
- rule-pack contract + rules：**21/21 通过**；A/B worker 测试更新为 12 worker/0 in-process/0 trusted-core。
- `pnpm verify:checks`、`docs:check`、`typecheck`、`typecheck:ui`：通过；全量 vitest：**146 文件全部通过；1200 passed / 5 skipped（1205 执行）**；facts：**147 文件 / 1209 用例 / 83 RPC / 395 规则**。
- build：通过（desktop 复制 **12** 个 builtin-workers）；Electron E2E：通过（7 页面、扫描全链路、维护计划预览、0 JS 异常）。

## 3. 发布与边界

| 项目 | 结果 |
| --- | --- |
| `pnpm verify:checks` / typecheck / typecheck:ui | 通过 |
| `pnpm build` / Electron E2E | 通过；12 个 builtin-workers 复制到 dist；E2E 通过 |
| 全量 vitest | **146 文件全部通过；1200 passed / 5 skipped（1205 执行）** |
| 版本/标签/源码包 | 版本 **0.26.0**；标签/源码包见最终交付（未推送远端） |

- 边界：worker_threads 非 OS 沙箱；Service 代理与事件桥跨线程 async（公开 API 已适配；旧同步 ctx.emit callback 仅 in-process 兼容）；审计为 logger `[worker-audit]`，非独立不可抵赖审计；无新 RPC（83）；AI 契约仍 v5、工坊 schema 6；未重跑真实模型深度测试；默认启用插件启动 11 个 worker，性能待基准。

## 4. 关联

[release-notes-v0.26.0.md](../release-notes-v0.26.0.md) · [current-baseline.md](../current-baseline.md) §18 · [native-worker-runtime.md](../native-worker-runtime.md) §10 · [proposal-alignment.md](../proposal-alignment.md) D27
