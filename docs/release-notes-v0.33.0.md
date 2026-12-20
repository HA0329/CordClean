# CordClean v0.33.0 发布说明

> 发布日期：2026-12-20 · 主题：**全面文档同步，重点 AI 插件提示词/知识/工坊上下文**。把 v0.30–v0.32 的界面基础层、Vue 组件包装器、bundle 展示元信息、声明式 list slots 与 JSON bundle patch 同步进 AI 两个插件（提示词、知识分块、工坊工程上下文、草稿归一化）及全部当前口径文档；不改清理/沙箱行为、不加 RPC（仍 84）。顾问分析契约 v5 与工坊上下文 schema 常量 6 保持不变（后者仅内容更新）。

## 一、为什么需要这次同步

v0.30–v0.32 连续落地了 DSH 风格界面基础、六类组件包装器、bundle icon/locale/detail 展示元信息、只读 `plugins/bundle`、声明式 list slots 与 JSON bundle patch；但 AI 两个插件的提示词/知识仍停在 v0.29 的事实口径（只会旧 `overviewCards`、不知道 slots 与展示元数据、不知道 bundle patch 边界），`docs/current-baseline.md` 也只记到 v0.28，`README.md` 还残留 82 RPC/22 文件/缺失 `ai-workshop` 行/无效 systemPrompt 文案等旧说法。本版把这些内容一次补齐，避免“代码已前进、模型知识和文档还停在过去”。

## 二、AI 插件提示词/知识/上下文（核心变更）

### 2.1 提示词与生成契约

| 文件 | 变更 |
|---|---|
| `packages/plugins/ai/src/draft.ts` `PLUGIN_SYSTEM_PROMPT`（AI 顾问插件生成与工坊共用） | 新增「具名 slots（v0.32.0）」：`contributes.slots` 三宿主锚点、字段、order -1000..1000、resolve/fallback、未知/重复/非法字段启用失败、旧 `overviewCards` 兼容、不是任意组件/HTML；新增「展示元数据（v0.31.0，可选）」：`icon/locale/detail`、`locale/<lang>.json`（≤16×64KiB）、详情 Markdown ≤256KiB、回退与诊断不阻塞、非签名/信任 |
| `packages/plugins/ai-workshop/src/contract.ts` `WORKSHOP_PACKAGE_CONTRACT` | 新增 **2.1 展示元数据**（manifest.icon/locale/detail、locale 文件、大小/数量上限、回退与 diagnostics、非签名）；新增 **8.6 声明式 list slots**（slot/id/type/title/description?/resolve?/fallback?/refreshMs?/unit?/max?/order?、合法 slot 与 type、统一校验失败、resolve/fallback 语义、旧 overviewCards 兼容、不是任意组件入口）；**8.5** 丰富度要求纳入 slots |
| `packages/shared/src/ai-workshop.ts` `buildWorkshopProfilePrompt` | widget 蓝图改为优先 `contributes.slots`（三锚点/order/校验）或旧 overviewCards，含 resolve/fallback 说明；通用提示词加入展示元数据可选契约（仅展示、读取失败只诊断） |
| `packages/plugins/ai-workshop/src/index.ts` 工程规划 prompt / 架构约束 | 计划阶段明确 declarative 可用 slots/overviewCards/statusItems/commands，不要为声明式卡片生成页面；加入 slots/展示元数据说明；架构约束更新为 `contributes.slots` 优先并列出三锚点 |
| `packages/plugins/ai/src/service-context.ts` `buildPluginProjectBrief` | UI 模板加入 `slots` 三锚点、order、fallback；加入可选展示元数据（icon/locale/detail/locale 文件/详情）说明 |

### 2.2 工坊知识、上下文与归一化

- `WORKSHOP_KNOWLEDGE` 共 10 个共享契约片段：
  - 更新 `manifest-v2`（可选 icon/locale/detail；大小/类型约束）与 `plugin-ui-api`（slots、旧 overviewCards 兼容）；
  - 新增 **`plugin-ui-slots`**（三宿主锚点、字段、order、resolve/fallback、校验失败、兼容）；
  - 新增 **`plugin-display-metadata`**（icon/locale/detail、locale 文件、回退链、diagnostics、仅展示）；
  - 新增 **`bundle-patch`**（只作用于受信内置行、官方+用户层 JSON、无 YAML/`!!js`/HMR/delete、外部 v2 包不能进 patch）。
- `buildWorkshopContextSnapshot()`：`sdkContract.lifecycle` 增加 slots 说明；`projectBaseline.focus/completed` 增加 v0.30–v0.32 已落地事实；`knownLimits` 增加 slots 非任意组件、bundle patch 受信内置限制；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍为 **6**（内容更新，不改 JSON 形状）。
- `PluginContributions` 新增 `slots?: string[]`（manifest 预览 id）；`validatePluginManifest` 的 `CONTRIBUTION_KEYS` 增加 `slots`（id 规则/≤64/重复警告同其它桶）；工坊 `sanitizeContributions` 保留 slots 预览 id。
- `prepareWorkshopDraft()` / `buildManifest()`：保留合法的 `icon`（图片存在/受支持格式）、`locale`（归一化 BCP 47）、`detail`（Markdown 文件存在）；缺失/非法路径或语言记录 repair 并移除，不让模型臆造路径进入安装前校验。展示字段只用于展示，不是签名/信任。
- 顾问分析 `DEFAULT_SYSTEM_PROMPT` 未改（`AI_ADVISOR_PROMPT_CONTRACT_VERSION=5`），只通过 `PROJECT_BASELINE` 派生版本/规则 schema；本版更新的是共享插件生成提示词与工坊契约。

## 三、文档与当前口径全面更新

- **新增** [AI 双插件现状总览](ai-plugins-overview.md)：两插件职责/独立配置/RPC/提示词知识/v0.30–v0.33 同步内容/边界/验证入口/历史快照说明；**新增** 本发布说明与 [验证记录](verification/ai-docs-sync-2026-12-20.md)。
- **README.md**：特性表加 UI 基础/组件包装器、bundle 元信息/slots/patch 行；补 `ai-workshop` 行；更新 AI 两行（slots/展示元数据/工坊上下文）；技术栈 RPC 82→自动标记 84；架构图补 `ai-workshop`、slots/PluginManager/数据 bundles；修正 `systemPrompt` 为“追加补充、不覆盖基线”、移除重复 `timeoutMs/retries` 行；文档索引加 AI 总览、v0.33/v0.32/v0.31.1/v0.31 发布说明与更新 current-baseline 描述。
- **docs/ai-prompts.md**：新增 v0.30.0、v0.31.0（含 v0.31.1 修正）、v0.32.0 产品变化条目与 v0.33.0 同步明细；1.3 实现位置加 `UiSlotOutlet`/`Cc*`/`DetailMarkdown`/bundle/总览；设计提示词禁区新增 slots/展示元数据/bundle patch 边界；适用版本自动标记 0.33.0。
- **docs/current-baseline.md**：头部/§0 当前版本摘要加入 v0.30–v0.33；§1 能力矩阵新增 AI 提示词/知识同步、UI 基础/包装器、bundle 元信息、slots/bundle patch 行；§3 提示词口径重写；§4 文档地图加 AI 总览/界面组织；**补齐 §23–§27：v0.29.0、v0.30.0、v0.31.0/v0.31.1、v0.32.0、v0.33.0**（此前只记到 v0.28.0）；修正 docs:check 文件数硬编码。
- **docs/ai-model-compatibility.md** 验证仍准确（模型/接口/字节上限/预算未变），无改写。
- **docs/known-issues.md**：能力边界从 v0.29.0 更新到 v0.33.0；新增 slots 仅受控 list、bundle patch JSON 子集、展示元数据非签名/无语言切换 UI、UI 包装器覆盖范围/960-600 viewport 模拟、AI 真实模型遵循度未重测等边界。
- **docs/architecture.md**：新增 §15（15.1 组件包装器/布局几何与审计窗口修正、15.2 bundle 展示元数据/RPC、15.3 slots/JSON bundle patch、15.4 AI 提示词/知识同步）。
- **docs/plugin-package-v2.md**：`contributes` 加 `slots`，示例加 slots id；模块契约补充 slots、展示元数据、bundle patch 三条；修正历史表格 7.5 的损坏行。
- **docs/plugin-authoring.md / docs/bundle-manifest.md / docs/plugin-organization-evaluation.md**：与 v0.32 已验证的契约保持；作者指南含 slots/展示/JSON patch；bundle 文档含 §2.3；评估文档记录“基于 Cordis 确实可行”的复盘。
- **docs/generic-plugin-framework.md**：UI 贡献接口加 slots，示例加 slots；清单完成项/渲染改 `UiSlotOutlet`、说明旧 overviewCards 兼容/fallback/展示元数据。
- **docs/ui-navigation.md**：修正新增页面步骤（core-pages/core-shell 而非 `App.vue views` 静态表）；补充 v0.31–v0.32 插件页 bundle 概览/卡片本地化/详情；新增 §10 slots 渲染出口与边界说明。
- **docs/test-plan.md**：AI 行补 ai-hardening/ai-workshop-profile；新增“AI 提示词/知识与上下文（v0.33.0）”行；README/测试脚本入口保持。
- **docs/ai-workshop-project-context-round47.md**：顶部加“历史快照”提示，指向当前 AI 总览/ai-prompts/current-baseline/contract.ts；其它 round 文档在总览中明确标注为历史证据（不逐个改写快照）。
- 自动派生：`pnpm version:bump 0.33.0` → facts **155 文件 / 1270 用例 / 12 插件 / 38 任务 / 84 RPC / 395 规则**；SDK 5 内容产物/45 知识分块/84 RPC；12 worker 重生成（ai-workshop 670,309 / ai 273,664 bytes 增大来自新提示词与知识）；114 处文档标记/16 文件。

## 四、验证（最终结果）

- `pnpm typecheck` / `pnpm typecheck:ui` 通过；
- `pnpm verify:checks` 通过：facts（155/1270/84/395）、docs:check、docs:sync:check（114 标记/16 文档）、sdk:check、SDK 24/24、plugins:check（12 worker 与源码一致；`ai-workshop.mjs` 670,309 bytes、`ai.mjs` 273,664 bytes）、product baseline、ui:layout；
- 定向 AI/清单测试：`ai-workshop-contract` **26/26**（新增 slots/展示/知识检索/字段保留断言）、`ai-hardening` **33/33**（PLUGIN_SYSTEM_PROMPT 新契约断言）、`ai-workshop-profile` **4/4**、`plugin-manifest` **28/28**（contributes.slots 合法/非法）、`plugin-ai-contract`/`plugin-ai-workshop-contract`/`plugin-workshop-contract` 通过；
- 全量 Vitest：**154 个测试文件通过；1261 passed / 5 skipped（1266 executed）**（facts 另含 SDK 1 文件 4 用例 → 155 文件/1270 用例）；
- `pnpm build` 通过（UI 1775 modules；desktop main/preload/workshop child + helper + 12 worker）；`node scripts/e2e-ui.mjs` 通过（工程上下文 0.33.0、slots 贡献/移除、本地化详情 R28、扫描/主题/侧栏）；隐藏窗口布局审计 35 页面状态 + 宽/窄弹窗通过；
- 未执行真实模型在线生成/分析（本轮是提示词/知识/文档同步，不是线上模型遵循度验证）；真实模型深度验证仍可手工运行 `scripts/ai-deep-test.ts` / `ai-live-verify.ts`。

## 五、兼容性与影响

- 无新 RPC（仍 84）、无新权限、无清理/沙箱行为变更；产品 UI 无变更。
- 顾问分析契约 v5、工坊上下文 schema 常量 6 不变；新增 `PluginContributions.slots?: string[]` 为可选预览字段，旧清单继续通过；`prepareWorkshopDraft` 仅额外保留合法 `icon/locale/detail`（此前会被丢弃），非法路径会被 repair 移除。
- 旧 `overviewCards`/`pages`/`statusItems`/`commands` 贡献与 README/文档中的历史发布说明继续有效；当前口径以 `current-baseline.md`、`ai-plugins-overview.md` 与 `project-facts.md` 为准。
- 模型生成本身仍不可信：slots/展示字段/bundle patch 的边界已在提示词与审批闸门中说明，但不会扩大权限、不会绕过安装审阅/静态检查/宿主清理链。

## 六、已知边界与后续

- 尚未用真实模型重新跑 slots/icon-locale-detail 生成的质量与遵循度测试（建议下一轮真实深度测试补齐）；不要声称“AI 已稳定生成 slot/本地化插件”。
- 工坊上下文 schema 常量仍 6（内容更新）；若后续工具需要区分 v0.33.0 内容版本，可评估 bump 到 7。
- 历史 round 文档保留当时事实；引用请优先当前总览/ai-prompts/current-baseline。
- slots 仍仅受控声明式 list；bundle patch 仍 JSON 子集；无任意组件注入、YAML/`!!js`/HMR/多 profile、无插件市场/签名。
