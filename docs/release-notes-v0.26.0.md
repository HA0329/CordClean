# CordClean v0.26.0 发布说明

> 发布日期：2026-12-19 · 主题：**C 类全部离开宿主进程**——`scheduler`、`ai`、`ai-workshop` 迁为可信内置 worker；显式 C 服务桥、async 事件桥、Service 代理与宿主审计；至此 **12 个内置插件全部为 worker、0 个 in-process**。worker_threads 仍不是 OS 沙箱。

## 一、C 类完成（v0.25.0 rule-pack + v0.26.0 其余 3 个）

| C 类插件 | 运行 | 宿主接口/代理 | 产物 |
| --- | --- | --- | --- |
| `scheduler` | 可信内置 worker | cleaner.list/has/lastScan/scan/clean、plugins.list、rules.list、settings.set、async 事件桥 `on/off/emit` | `builtin-workers/scheduler.mjs`（80,273 B） |
| `ai` | 可信内置 worker | aiContext.list/collect、egress.check、evaluator.register/unregister/use + `run-evaluator` 回调桥、cleaner/system/settings；Service 代理 `ctx.ai` | `builtin-workers/ai.mjs`（270,283 B） |
| `ai-workshop` | 可信内置 worker | cleaner.list、plugins.list、settings、事件 emit；Service 代理 `ctx.aiWorkshop` | `builtin-workers/ai-workshop.mjs`（650,710 B） |
| `rule-pack`（v0.25.0 已迁） | 可信内置 worker | rules.importRules/list、evaluator.evaluate；规则/任务随 worker 停用回收 | `builtin-workers/rule-pack.mjs`（246,275 B） |

- 信任清单：4 个 C 类全部 `runtime: "worker"`、`workerCBridge: true`、`workerKind: "cleaner"`；无 `trustTier: trusted-core`、无 in-process 残留；**12 个内置 worker**（A4+B4+C4）、**4 个 workerCBridge 白名单**。
- **显式 C 服务桥**：仅 `allowCBridge` 的 worker 可用；宿主 `systemCallForWorker` 增加 cleaner/plugins/settings/egress/aiContext/evaluator 的 c.* 方法，全部要求授权；worker `ctx.reflect.provide` 登记 Service 方法表 → 宿主 `ctx.reflect.provide` 建立 async Service 代理（`ctx.ai` / `ctx.aiWorkshop`），方法调用走 `run-service` RPC；evaluator 注册用宿主→worker `run-evaluator` 回调；清理器/代理/规则在 worker 停用/失败时自动回收。
- **scheduler**：`rulesHash` 兼容同步 in-process 与 Promise worker 返回值；授权/撤销处理器返回配置并兼容 callback；宿主 API `scheduler/authorize|revoke|run` 改走 async `dispatchWorkerEvent`；worker 事件经 async 事件桥转发宿主（`scheduler/scan` 仍到 UI）。worker 内 `ctx.cleaner.list/has/scan/clean/lastScan` 与 `settings.set` 经宿主代理；`workerSettings` 对 C 增加 `scheduler` 快照。
- **ai**：`AiService` 的 cleaner.list/lastScan、egress.check 改 await；`status()` 用缓存的 aiContext 列表保持同步 API；setup async + `await evaluator.use('ai')`；worker 内 `AiService extends Service` 经 fake `ctx.reflect.provide` 工作。
- **ai-workshop**：`projectBrief` 改 async 并 await cleaner/plugins list；进度事件由 worker 转发宿主；宿主 API `ai/status`、`ai/last`、`ai/workshop/status`、`ai/workshop/cancel` 等 await Service 代理。
- **审计**：`auditWorkerCall` 对 c.*、broker.*、executor.deleteInternal 记录 `[worker-audit] <plugin> <method>` 与计数/脚本字符数（不记录规则/密钥正文）。仍是 logger 审计，不是独立不可抵赖存储，也不是 OS 沙箱。
- **修复**：worker logger 支持 `%s/%d/%i/%f/%o/%j` 占位符（此前 AI/调度日志出现 undefined/NaN 拼接）。

## 二、验证

- `tests/builtin-c-workers.test.ts`（4 用例）：12 worker/4 workerCBridge/0 in-process 与产物；rule-pack 生命周期/规则任务回收恢复；scheduler worker async 授权 + run 经宿主 cleaner.scan/clean 自动清理 safe 项；ai/ai-workshop worker 的 `ctx.ai`/`ctx.aiWorkshop` 状态、contextCheck、models fallback、evaluator 注册与禁用回收。
- 定向：AI 相关 8 测试文件 **70 用例**；scheduler 3 文件 **43 用例**；rule-pack contract + rules **21 用例**；A/B worker 测试更新为 12 worker/0 in-process。
- 全量 vitest：**146 文件全部通过；1200 passed / 5 skipped（1205 执行）**；verify:checks / typecheck / typecheck:ui / build 通过（desktop 复制 12 个 builtin-workers）；Electron E2E 通过（7 页面、扫描全链路、维护计划预览、0 JS 异常）
- facts：**147 测试文件 / 1209 用例 / 83 RPC / 395 规则**（校验通过）
- 版本 **0.26.0**；提交/标签/源码包见最终交付；未推送远端。

## 三、边界与后续

- worker_threads 共享宿主进程与 Node，不是 OS 沙箱；OS 隔离生产化仍暂缓。
- Service 代理与事件桥是跨线程 async；宿主 API 已适配，但直接同步 `ctx.emit('scheduler/authorize',…)`/callback 的非公开用法不再支持（应使用 `plugins.dispatchWorkerEvent` 或宿主 API）。in-process 仍兼容旧 callback。
- 审计仅 logger `[worker-audit]`；缺独立审计文件、查询 API/保留策略与不可抵赖性。
- 无新 RPC（83）；AI 顾问契约 v5 / 工坊上下文 schema 6 不变；默认启用插件现在启动 11 个 worker（ai/ai-workshop 默认禁用），启动/内存/性能未重跑 benchmark。
