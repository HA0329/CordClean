# CordClean v0.36.0 发布说明

> 发布日期：2026-12-22 · 主题：**概览排版收口 + 大文件扫描 2.0（可信 worker cleaner 的声明式 UI 摘要）**。同时全面同步文档（尤其 AI 插件提示词/知识/工坊上下文）并新增 [AI 工坊微型 Agent 演进设想](ai-workshop-micro-agent.md)（仅设计、未实现）。无新 RPC（仍 84）、无新权限边界、无新增内置插件（仍 **13 = 12 worker + 1 in-process**）、默认启用 **9**、任务 **38**、规则 **395**。

## 一、概览排版

- **4 张统计卡宽屏一行**：`OverviewView.vue` 增加 `overview-stats`（>1200px 4 列、≤1200px 2 列、≤820px 1 列）。在 1304×841 桌面窗口，累计释放/已注册任务/磁盘可用/内存占用回到一行，电脑信息仪表盘从首屏约 310px 处开始，首屏可见运行时长、3 个 KPI、磁盘容量条与部分档案。
- **移除重复的独立「磁盘使用情况」卡**：`overview.system` 仪表盘已包含全部固定磁盘容量条、系统盘标记、已用/可用/总量与阈值着色；概览顶部统计卡与 ≥90% alert 仍保留磁盘总量/最紧磁盘告警，`system-info` 禁用也不丢失该告警。`HealthWorkflowCenter` 去掉额外 margin，页面节奏统一。
- 页面顺序：告警 / `overview.banners` → 4 统计卡 → 通栏电脑信息仪表盘 → 系统体检维护 → 插件卡片（含大文件摘要）→ 最近清理。
- 同步更新 `scripts/check-ui-layout.mjs` 门禁、`e2e-ui.mjs`（真实断言 4 张统计卡一行、无重复磁盘卡）与截图 `ui-overview*.png`；新增实机截图 `ui-overview-large-files.png`。
- **按秒实时性修正**：用户反馈“电脑已运行时间不应看起来 2 秒才检测”。实际 uptime 一直由本地时钟每秒推演，但旧布局把“每 2 秒自动采样”紧贴在运行时长旁容易误解。现在：`system-info` 的 `refreshMs` 从 `2000` 改为 `1000`；`OverviewView` 的宿主内存/磁盘轻量采样同步从 2 秒改为 1 秒；hero 右上角改为“实时走时 · 每秒更新”，CPU/内存/磁盘的采样与数据更新时间移到 KPI 上方独立的 `.sys-sampling` 行（“CPU / 内存 / 磁盘 · 每秒自动采样”“数据更新于 HH:MM:SS”）；`UiInfoDashboard` 对 1 秒间隔显示“每秒自动采样”。E2E 改为 1.15 秒内检查 uptime 前进 ≥1 秒、并验证采样元信息刷新。

## 二、`large-files` 2.0.0：更强的大文件分析 + 新架构适配

### 为什么是它

审计 13 个内置插件后，`large-files` 是最值得补强的一个：它仍停留在 1.0.0，只有“Top-N 文件列表”，没有扫描结果摘要/占用洞察，也没有接入 v0.32+ 的声明式 slots 与插件页卡片入口；其他 12 个内置插件要么已有专门的交互/配置/安全 broker（rule-pack/scheduler/AI/recycle/startup/registry/leftovers），要么近期已补测（shortcuts/duplicates/empty-dirs/system-info）。`large-files` 默认启用但扫描完就“消失”在结果页，用户看不到目录/类型/陈旧程度等下一步判断依据，同时它也是可信 worker cleaner 接入声明式 UI 的最合适试点。

### 1. 扫描完成后的只读洞察（`src/insights.ts`）

- 在既有 Top-N 最小堆之外，对**所有达到阈值且未被排除的候选**聚合：候选总数/总字节、最大目录（按扫描根相对末两级）、扩展名分布（小写，最多 3 个）、最大文件、`>1 年` 与 `≤30 天` 年龄桶；扫描结束记录耗时、遍历条目数、错误数、是否达到条目上限。
- **未改变扫描与安全边界**：扫描根、排除规则、运行库/程序目录排除、阈值、Top-N、风险等级、默认不勾选、受保护目录判定、删除仍走内核补偿链/回收站或隔离区；摘要不参与清理授权。
- 摘要只保存在当前 worker 内存中：**本次运行有效，重载/重启/禁用后回到“尚未扫描”**；不写盘、不联网。

### 2. 声明式概览卡片（worker + 进程内回退一致）

- `large-files` 在 `overview.cards` 贡献两张卡片：
  - `large-files-insight-count`（**metric**）：「大文件候选」→ `3 个 · 3.6 MB`；未扫描时返回 `尚未扫描`。
  - `large-files-insight-focus`（**list**）：「大文件占用焦点」→ 目录 Top 2、主要扩展名、最大文件、较早文件、扫描时间/遍历数/完整性、范围与阈值（最多 6 行，≤宿主 8 行上限）；未扫描/零候选均有可读回退。
- resolver 通过 `ctx.effect(() => ctx.ui.resolve(...))` 注册，禁用/重载自动撤回；`refreshMs: 5000`，遵循 `UiSlotOutlet` 的可见性/并发/失败保留旧值调度。
- 插件版本 2.0.0、`package.json`/manifest 说明与任务 tips 同步；`inject` 与 `workerServices` 增加 `ui`；不改任务数量（仍 1 个）。

### 3. 新架构适配：cleaner 也可声明受控 UI

- 共享 `CleanerPluginModule/Options` 新增可选 `contributes?: PluginUiContributions`，`defineCleanerPlugin()` 原样转发，其他清理插件可直接采用。
- `PluginManager.finishEnable()` 对进程内插件模块的 `contributes` 统一登记（外部 native/package 与 `CORDCLEAN_BUILTIN_WORKER=0` 回退同一路径；已在 apply 自行 `ctx.ui.register` 的插件跳过，不重复登记）；`stopNativeWorker`/disable 清理保持一致。
- `PluginsView.cardsFor()` 同时统计旧 `overviewCards` 与 `overview.*` slots，`system-info`、`large-files` 等可在插件卡点「查看概览卡片」直接回概览；`large-files` 实机显示「查看概览卡片（2）」。

## 三、AI 提示词/知识、文档与“微型 Agent”设想

- **AI 契约同步（无新工具/权限/RPC）**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`buildWorkshopContextSnapshot().projectBaseline.completed`、`WORKSHOP_KNOWLEDGE.plugin-ui-slots`、`buildWorkshopProfilePrompt()` 与 `buildPluginProjectBrief()` 补充：cleaner 可贡献只读摘要 slots（参考 large-files 2.0）、resolver 必须经 `ctx.effect` 登记/清理、不能借 UI 绕过内核删除；概览排版/v0.36 事实进入工坊上下文。AI 清理顾问分析契约仍 v5、工坊上下文 schema 常量仍 6；本轮未重新在线调用真实模型。
- **全面文档同步**：README、architecture §15.3/§15.5/§15.6、current-baseline §0/§1/§31、plugin-authoring §10.3、generic-plugin-framework、plugin-organization-evaluation、plugin-package-v2、ui-navigation、ui-design-system、known-issues、test-plan、plugin-usage、ai-plugins-overview、ai-prompts 与版本/facts/SDK/worker/文档标记全部同步。
- **新增 [AI 工坊微型 Agent 演进设想](ai-workshop-micro-agent.md)（仅设计，未实现）**：评估现有有界生成流水线与缺口；给出阶段 1 工坊内受限工具循环（knowledge/example/draft.write/validate/runtime_test/repair/finish，步数/token/时间预算与取消）、阶段 2 只读维护助手（仓库只读 broker、隔离 worktree、固定测试白名单、diff 审阅）与阶段 3 受控补丁应用的红线、审批/审计/安全边界。明确不给工坊直接 fs/shell/网络、不自动安装/提交/发布；本轮无相关代码落地。

## 四、验证结果

- **全量 Vitest**：**158 个测试文件通过；1288 passed / 5 skipped（1293 executed）**；facts 另计被全量套件排除的 `tests/sdk-generator.test.ts` 1 文件 4 用例 → **159 文件 / 1297 用例**；13 插件 / 9 默认启用 / 38 任务 / 84 RPC / 395 规则。
- **新增/扩展测试**：`tests/large-files-insights.test.ts`（5：洞察纯函数×2、`defineCleanerPlugin` 转发×1、worker 扫描→概览解析器/禁用撤回/重启用归零×1、`CORDCLEAN_BUILTIN_WORKER=0` 进程内登记×1）；`tests/ui-components.test.ts` 同步概览排版/插件卡入口断言；`tests/ai-hardening.test.ts`、`tests/ai-workshop-profile.test.ts` 增加 cleaner 摘要提示词断言；`scripts/e2e-ui.mjs` 增加真实布局/插件入口断言。专项 5 文件 78 用例通过。
- **静态/专项**：`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`（facts/docs/docs:sync/sdk/4 文件 24 SDK 用例/plugins/product baseline/ui:layout）全部通过；`pnpm build` 通过（UI 1780 modules，desktop main 2.5 MB）。
- **Electron E2E**：`node scripts/e2e-ui.mjs` 通过——概览显示 4 张统计卡/行且无重复磁盘卡，系统信息 2.0 走时/更新继续通过，插件页 14 张卡、large-files「查看概览卡片（2）」、工程上下文 0.36.0、7 页/扫描/主题/侧栏无 JS 异常。
- **大文件卡片实机**：用可见 Electron + 临时夹具（3 个大文件）经 `settings/patch` → `scan/start ['large-files']` → 概览，确认卡片显示 `大文件候选 3 个 · 3.6 MB` 与占用焦点（目录 Videos/archives、类型 .iso、最大 movie.iso、较早 1 个/1 MB、扫描完整、范围/阈值），并保存截图 `docs/screenshots/ui-overview-large-files.png`。完整证据见 [验证记录](verification/v036-overview-large-files-2026-12-22.md)。
- **布局审计**：隐藏 Electron `e2e-layout-audit.mjs` 通过 35 页面状态（7 页 × 亮/暗 × 1304/960/600）+ 宽/窄弹窗；无横向溢出、卡片 R20、弹窗 R28；截图见 `.run/layout-audit-v036`。

## 五、兼容性与边界

- 无新 RPC/权限/插件/任务/渲染类型；保留 `overview.system`、`info dashboard`、旧 rows、旧 `overviewCards` 兼容。`defineCleanerPlugin({ contributes })` 是新增可选字段。
- 概览移除独立磁盘卡为有意设计：磁盘明细由默认启用的 `system-info` 统一承载，顶部统计卡与 alert 保留核心告警；禁用 `system-info` 时概览仅少详细磁盘条，不影响清理/扫描流程。
- 大文件摘要为本次运行内存态，不是历史记录；不扫描目录总占用、磁盘介质健康等。未重新在线调用真实模型；微型 Agent 仅设计未实现，未新增任何自主工具/写入/测试执行能力。
