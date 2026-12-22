# 验证记录：v0.36.0 概览排版收口与 large-files 2.0

> 日期：2026-12-22 · 版本：0.36.0 · 范围：概览排版（4 统计卡一行、移除重复磁盘卡）、`large-files` 2.0.0 只读扫描洞察与声明式概览摘要、`defineCleanerPlugin` contributes 与进程内回退统一登记、插件页卡片入口、AI 提示词/知识/全面文档、AI 工坊微型 Agent 设计（仅文档，未实现）；无新 RPC/权限/内置插件数变化。

## 1. 变更核对

- **概览** `packages/ui/src/views/OverviewView.vue`：实际统计网格使用 `overview-stats`（>1200px 4 列、≤1200px 2 列、≤820px 1 列；骨架屏不误加）；删除独立「磁盘使用情况」卡与 `.overview-main-grid/.disk-*/.link` 残留；`HealthWorkflowCenter.vue` margin 归零。`scripts/check-ui-layout.mjs` 更新 Overview 门禁。
- **按秒实时性修正（用户反馈）**：`system-info` `REFRESH_MS` 2000→1000；`OverviewView` `liveTimer` 2000→1000；`UiInfoDashboard` hero 右上角改为“实时走时 · 每秒更新”，新增独立 `.sys-sampling` 行显示“CPU / 内存 / 磁盘 · 每秒自动采样”与“数据更新于 HH:MM:SS”，不再把 2 秒采样文案紧贴运行时长；1 秒间隔显示“每秒自动采样”；note/description/comment 与 docs 同步为每秒。`tests/system-info-plugin.test.ts` 断言 `refreshMs=1000`；`scripts/e2e-ui.mjs` 1.15 秒内检查 uptime 变化与采样元信息刷新。
- **共享/内核**：`packages/shared/src/services.ts` 的 `CleanerPluginModule/Options` 增加可选 `contributes?: PluginUiContributions`，`defineCleanerPlugin` 转发；`packages/core/src/domains/kernel/plugins.ts` 的 `finishEnable` 对进程内模块 `contributes` 统一登记（已自行 register 跳过），`uiDispose` 清理沿用既有路径。
- **large-files 2.0.0**：新增 `src/insights.ts`（纯函数聚合/格式化）；`src/index.ts` 集成扫描洞察、`ctx.effect` resolver、`contributes` 两张 `overview.cards` 卡片（metric `large-files-insight-count`、list `large-files-insight-focus`，refresh 5s）、版本/说明/tips/`inject` 加 `ui`；`src/worker-entry.ts` 导出同一 contributes、版本 2.0.0；`package.json`、`scripts/plugins/builtin-plugins.json`（描述/workerServices+ui）、生成的 core manifest 与 builtin-workers/large-files.mjs 同步。
- **插件页** `packages/ui/src/views/PluginsView.vue`：`cardsFor` 统计旧 `overviewCards` + `overview.*` slots。
- **AI**：`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai-workshop/src/contract.ts`、`packages/shared/src/ai-workshop.ts`、`packages/plugins/ai/src/service-context.ts` 补充 cleaner 只读摘要 slots 指引、v0.36 概览/大文件事实与微型 Agent 未实现说明；无新工具/RPC/权限。
- **文档**：README、architecture §15.3/15.5/15.6、current-baseline §0/§1/§31、known-issues、plugin-authoring §10.3、generic-plugin-framework、plugin-organization-evaluation、plugin-package-v2、ui-navigation、ui-design-system、test-plan、plugin-usage、ai-plugins-overview、ai-prompts、release-notes-v0.36.0、CHANGELOG、本记录；新增 `docs/ai-workshop-micro-agent.md`（仅设计）。截图 `ui-overview*.png` 与新增 `ui-overview-large-files.png`。

## 2. 自动化测试

| 测试/命令 | 结果 | 覆盖 |
|---|---|---|
| `tests/large-files-insights.test.ts` | **5/5** | 纯函数：目录/扩展名/最大文件/年龄桶/卡片格式化、未扫描/零候选回退、`defineCleanerPlugin` 转发 contributes；真实 worker：扫描 3 项后 resolver 返回 3 个/3.6 MB、目录/类型/最大文件/较早/完整，禁用撤回、重启用回到尚未扫描；`CORDCLEAN_BUILTIN_WORKER=0` 进程内回退登记 contributes 并扫描/解析 |
| `tests/builtin-a-workers.test.ts` | 5/5 | A 类 4 worker 产物、shortcuts 生命周期/夹具、large-files 原有 settings 热更新夹具、empty-dirs、duplicates 回归 |
| `tests/ui-components.test.ts` | 8/8 | 新增 overview-stats 4/2 列规则、无重复磁盘卡、无 overview-main-grid、`cardsFor` 统计 overview.* slots；原有包装器/info dashboard 断言 |
| `tests/ai-hardening.test.ts` / `ai-workshop-profile.test.ts` / `ai-workshop-contract.test.ts` | 通过 | 新 cleaner 摘要提示词（PLUGIN_SYSTEM_PROMPT、profile/cleaner、brief）断言；既有 AI 契约/重试/上下文（5 文件 78 用例专项运行通过） |
| **全量 Vitest** | **158 文件通过；1288 passed / 5 skipped（1293 executed）** | 首次全量曾因 ai-hardening 仍断言旧 slots 标题失败；恢复标题文案（保留 cleaner 补充）并重生成 SDK/worker 后专项与全量通过。日志 `.run/v036-full-test.log` |
| facts | **159 文件 / 1297 用例**；13 插件/9 默认启用/38 任务/84 RPC/395 规则 | `docs/project-facts.*`、`project-baseline.generated.json`、`plugins:generate` 产物一致；另计 `sdk-generator` 1 文件 4 用例 |
| `pnpm verify:checks` | 通过 | facts/docs/docs:sync/sdk（45 知识分块/84 RPC）/`test:sdk` **4 文件 24 用例**/plugins（13）/product baseline（13）/ui:layout（10 页） |

## 3. 类型检查与构建

- `pnpm typecheck`：通过（首次因 `record.entry.kind` 新代码类型错误失败；改为 `(record as any).module?.kind || 'cleaner'` 后通过）。
- `pnpm typecheck:ui`：通过（含 `OverviewView`/`PluginsView`）。
- `pnpm build`：通过——Vite 转换 1780 modules；desktop main 2.5 MB、preload、workshop-runtime-child；12 个 builtin worker 打包（large-files.mjs 由 1.x 升级并包含 contributes/insights，82,005 bytes）。

## 4. Electron 实机

- `node scripts/e2e-ui.mjs` 最终通过：
  - `✓ 概览电脑信息插件 2.0：实时走时 0天07:24:29 → 0天07:24:30 · CPU / 内存 / 磁盘 · 每秒自动采样数据更新于 00:38:32`：1.15 秒窗口内运行时长只前进 1 秒，证明按秒走时；hero 同时显示“实时走时 · 每秒更新”；`✓ 概览排版：4 张统计卡 4 张/行 · 无重复磁盘卡`；6 核 12 线程/RTX 3060。
  - 7 个核心页面、14 张插件卡（13 内置 + 1 外部演示）、`✓ large-files 2.0 声明式卡片入口：查看概览卡片（2）`、外部 widget/插件详情/关闭、工程上下文 0.36.0、扫描全链路、主题切换、侧栏折叠/搜索/快捷键均通过，无 JS 异常。
  - 运行过程曾出现 Element Plus 退出确认取消/详情弹窗关闭等待超时（重跑通过，未改弹窗实现）；一次因模板误把 `overview-stats` 加在骨架屏导致脚本找不到统计网格，修正真实统计网格后通过；1 秒采样修正后的最终重跑通过，日志 `.run/v036-e2e-ui.log`。
- **大文件卡片专用实机**（`.run/e2e-large-files-cards.mjs`，临时数据目录 + 夹具 3 个大文件，通过真实 Electron CDP、settings/patch、scan/start ['large-files']、真实 worker）：概览实际 DOM 文本为「大文件候选 … 3 个 · 3.6 MB」「目录：Videos · 2.6 MB（2 个）」「目录：archives · 1 MB（1 个）」「类型：.iso · 2.6 MB（2 个）」「最大：movie.iso · 1.4 MB（Videos）」「较早：超过 1 年 · 1 个 / 1 MB」「扫描：2026-12-22 00:32 · 遍历 5 项 · 完整」「范围：fixture · 阈值 1 MB」；截图 `docs/screenshots/ui-overview-large-files.png`。
  - 说明：该专用脚本最初在 `CORDCLEAN_E2E_HIDDEN=1` 的隐藏窗口中运行，因 `UiSlotOutlet` 按设计在隐藏文档暂停轮询，卡片停留在初始“尚未扫描”；切为可见窗口并重新进入概览后正常刷新。这同时验证了“隐藏暂停、可见重新取数”的设计而非缺陷。
- `CORDCLEAN_E2E_HIDDEN=1 node scripts/e2e-layout-audit.mjs --shots .run/layout-audit-v036`：**35 个页面状态 + 宽/窄弹窗全部通过**，无横向溢出、卡片 R20、弹窗 R28；截图确认 1304 宽屏 4 统计卡一行、通栏仪表盘，600 窄屏统计卡单列无溢出；日志 `.run/v036-layout.log`。

## 5. 边界/未做

- 未重新在线调用真实模型；本轮只改 AI 提示词/知识/上下文与 mocked/契约测试；微型 Agent 仅为设计文档，没有新的工具循环、任意文件/shell/网络、隔离测试运行器或自动提交/发版能力。
- large-files 摘要只保留当前 worker 生命周期内最近一次成功扫描，不持久化、不包含历史趋势；不改变清理授权/风险/默认勾选。目录按扫描根相对末两级聚合，同名目录可能合并显示；年龄只细分近期（≤30 天）与较早（>1 年）。
- `overview.system` 禁用后概览不再有逐盘容量条（独立重复磁盘卡已按设计移除），顶部磁盘总量/低空间 alert 仍在；`large-files` 禁用后插件页与概览卡片随贡献自动移除。
- 960/600 仍为 CDP viewport 模拟，不是 Electron 原生窗口（原生 minWidth 1080）；未做像素基线/高对比度测试。
