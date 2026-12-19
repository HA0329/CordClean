# AI 提示词与全局文档同步验证记录（2026-12-19 / v0.24.1）

> 对应版本：v0.24.1 · 范围：提示词源文件、README/全局文档、生成物与版本号；不改运行时/UI 逻辑。

## 1. 修改文件

- 提示词源：`packages/shared/src/ai-workshop.ts`、`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai-workshop/src/contract.ts`（B 类 broker、C 类 trusted-core 不迁 worker 决策、8 worker/4 in-process 口径；契约仍顾问 v5/工坊 schema 6）；
- 全局文档：`README.md`、`docs/current-baseline.md`、`docs/native-worker-runtime.md`、`docs/plugin-package-v2.md`、`docs/builtin-plugin-upgrade-assessment.md`、`docs/runtime-capability-guard.md`、`docs/ai-prompts.md`、`docs/release-notes-v0.24.1.md`（新增）、本记录（新增）、`CHANGELOG.md`；
- 生成物/版本：`packages/shared/src/{project-baseline.generated.json,sdk-generated.ts}`、`sdk/generated/*`、`docs/project-facts.*`、版本号（root/apps/packages/kernel/测试 VERSION）。

## 2. 事实口径（同步后）

- 8 个可信内置 worker：A 类纯扫描 `shortcuts/large-files/duplicates/empty-dirs` + B 类 privileged `recycle/startup/registry/leftovers`；
- B 类 custom clean 经宿主受控桥；`deleteInternal` 宿主执行器代理；注册表读取/导出备份/删除与备份目录创建经宿主受控 broker（`broker.reg`/`broker.powershell`/`broker.backup.ensureDir`，仅 startup/registry/leftovers 的 `workerRegistryBroker: true` 授权）；
- C 类 `rule-pack/scheduler/ai/ai-workshop` 为 `runtime: in-process` + `trustTier: trusted-core`，无 workerEntry/产物；不迁 worker 是架构决策（避免暴露 rules/evaluator/plugins/settings 写/AI/窗口等高权限服务）；
- worker_threads 不是 OS 沙箱；broker 是可信代码的受控宿主代理，不是不可信脚本沙箱；
- 无新增 RPC（83）；facts 146 文件 / 1206 用例 / 395 规则。

## 3. 验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm docs:check` | 通过（23 文件；facts snapshot 146 文件/1206 用例/83 RPC/395 规则） |
| `pnpm verify:checks` | 通过（含 facts/docs/sdk/plugins:check 8 worker drift/product baseline/ui layout） |
| `pnpm typecheck` | 通过 |
| 定向测试 `ai-workshop-plugin` / `ai-workshop-context-check` / `ai-workshop-view-model` / `builtin-b-workers` | **4 文件 / 41 用例通过** |
| 旧口径残留扫描 | 已扫描提示词源与当前文档；旧“内置插件保持进程内 / 其余内置插件 / B 类…custom clean 经宿主受控桥）”等残留 0 命中（历史 v0.19/发布说明快照除外） |
| 全量 vitest | **145 文件全部通过；1197 passed / 5 skipped（1202 执行）** |
| build / E2E | 本版本无运行时/UI 逻辑变更，未重跑 build/E2E；引用 v0.24.0 同代码的 build/E2E 通过记录（维护计划预览 E2E）与本次 `verify:checks` 的 ui layout 检查 |
| 版本/标签/源码包 | 版本 **0.24.1**；源码包与标签见最终交付（未推送远端） |

## 4. 说明

本版本是文本/文档事实同步，不改变运行时、协议、UI 或安全边界；全量验证如未重新执行，将在最终交付中明确区分 v0.24.0 同代码的验证与本版本定向验证，避免夸大。
