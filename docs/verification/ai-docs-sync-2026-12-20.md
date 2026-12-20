# 验证记录：v0.33.0 全面文档同步（AI 提示词/知识/上下文重点）

> 日期：2026-12-20 · 版本：0.33.0 · 范围：AI 两插件提示词/知识/工坊上下文/草稿归一化；README/current-baseline/architecture/known-issues/plugin docs/AI docs 同步；未改产品 UI/清理/沙箱/RPC。

## 1. 变更范围核对

- 提示词/契约文件：`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai/src/service-context.ts`、`packages/plugins/ai-workshop/src/contract.ts`、`packages/plugins/ai-workshop/src/index.ts`、`packages/shared/src/ai-workshop.ts`、`packages/shared/src/plugin-manifest.ts`。
- 文档：新增 `ai-plugins-overview.md`、`release-notes-v0.33.0.md`、本文件；更新 `README.md`、`docs/ai-prompts.md`、`docs/current-baseline.md`、`docs/architecture.md`、`docs/known-issues.md`、`docs/plugin-package-v2.md`、`docs/generic-plugin-framework.md`、`docs/ui-navigation.md`、`docs/test-plan.md`、`docs/ai-workshop-project-context-round47.md`；自动派生 docs 标记（114 处/16 文件）。
- 未改：清理/沙箱/路径策略/RPC 集合（仍 84）、产品 UI 模板与样式、`WORKSHOP_CONTEXT_SCHEMA_VERSION`（仍 6）、`AI_ADVISOR_PROMPT_CONTRACT_VERSION`（仍是 5）。

## 2. AI 提示词/知识验证

| 测试 | 结果 | 覆盖 |
|---|---|---|
| `tests/ai-workshop-contract.test.ts` | 26/26 | WORKSHOP_PACKAGE_CONTRACT 含 2.1 展示元数据/8.6 slots/8.5 丰富度；上下文 lifecycle/completed/knownLimits；知识检索 `plugin-ui-slots`/`plugin-display-metadata`/`bundle-patch`；`prepareWorkshopDraft` 保留 `contributes.slots` 预览与 icon/locale/detail |
| `tests/ai-hardening.test.ts` | 33/33 | PLUGIN_SYSTEM_PROMPT 包含 slots（三锚点/order/fallback/非任意组件）与展示元数据（icon/locale/detail/locale 文件/非签名）；原有 JSON/示例/安全边界断言保持 |
| `tests/ai-workshop-profile.test.ts` | 4/4 | widget 蓝图与通用提示词包含 contributes.slots、三锚点、fallback、manifest.icon、locale/<lang>.json |
| `tests/plugin-manifest.test.ts` | 28/28 | contributes.slots 合法 id 接受、非法 id 报 invalid-contribute-id-slots；既有 contributes 行为保持 |
| `tests/plugin-ai-contract.test.ts` / `plugin-ai-workshop-contract.test.ts` / `plugin-workshop-contract.test.ts` | 3/3 / 3/3 / 10/10 | 两个 AI 内置插件及工坊契约回归 |

## 3. 静态门禁与全量

- `pnpm typecheck`、`pnpm typecheck:ui`：通过。
- `pnpm verify:checks`：通过。
  - facts：12 插件 / 38 任务 / 84 RPC / **155 文件 / 1270 用例** / 395 规则；
  - docs:check、docs:sync:check（114 标记 / 16 文件，version=0.33.0）通过；
  - sdk:check / SDK 测试：45 知识分块 / 45 公开类型 / 84 RPC；24/24；
  - plugins:check：12 worker 与源码一致（ai-workshop 670,309 bytes、ai 273,664 bytes；其余同前）；
  - product baseline / ui:layout 通过。
- 全量 `pnpm exec vitest run`：**154 个测试文件通过；1261 passed / 5 skipped（1266 executed）**（facts 额外含 SDK 1 文件 4 用例 → 155 文件/1270 用例）。
- 定向测试失败排查：`prepareWorkshopDraft` 最初丢弃 icon/locale/detail（测试失败），已在 `buildManifest()` 增加合法字段保留与非法移除/repair；SDK 基线最初因 shared 契约源变化标记 stale，`pnpm sdk:generate` 后通过（正常派生流程）。

## 4. 构建与实机

- `pnpm build`：通过（UI 1775 modules；desktop main/preload/workshop runtime child；os-sandbox helper；12 worker）。
- `node scripts/e2e-ui.mjs`：通过——7 页、外部 os-sandbox widget 安装/运行、`plugins.header` slot 贡献/禁用移除、本地化标题/简介/详情 R28、iframe、工程上下文 `complete`（项目 0.33.0）、真实扫描/维护计划、主题/侧栏/快捷键；无 JS 异常。
- `node scripts/e2e-layout-audit.mjs`（隐藏窗口，`CORDCLEAN_E2E_HIDDEN=1`）：35 页面状态 + 宽/窄弹窗通过；无溢出/卡片 R20/弹窗 R28；审计窗口不显示在桌面（v0.31.1 修正保持）。
- 未执行真实模型在线调用（DeepSeek API）；本轮仅验证提示词/知识/归一化与静态契约；真实模型遵循度需要在下一轮 `scripts/ai-deep-test.ts` / `ai-live-verify.ts` 实测，不应据本记录宣称线上模型已稳定生成 slots/本地化字段。

## 5. 已知残余

- 工坊知识从 7 个片段增至 10 个，按 query 取最多 8 个；复杂需求可能需要在测试/后续调优中检查检索命中（当前新增查询均有单测）。
- `WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6（内容更新）；若需机器区分 v0.33.0 内容，可后续评估升至 7。
- 展示元数据 icon/locale/detail 只读展示，不签名；locale 语言切换 UI 尚未实现。
- 真实模型对 slots/本地化生成的非确定性尚未以线上结果复验。
