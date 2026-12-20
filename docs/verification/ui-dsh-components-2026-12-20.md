# 验证记录：v0.31.0 组件包装器 / 逐页布局验收 / bundle 展示元信息

> 日期：2026-12-20 · 版本：0.31.0（布局审计窗口/模拟说明见 §5.3，v0.31.1 修正）· 范围：Phase 3 Vue 包装器与逐页亮暗/窄屏验收；Phase 4 bundle icon/locale/detail、声明式 bundle 清单与只读 RPC；slots/bundle patch 评估。
> 关联：[发布说明](../release-notes-v0.31.0.md)、[界面设计系统](../ui-design-system.md)、[bundle 展示元信息](../bundle-manifest.md)、[插件组织评估](../plugin-organization-evaluation.md)。

## 1. 范围与环境

- Windows 本机、Electron 38、Node 24.24.0；E2E/布局审计均使用独立临时 `CORDCLEAN_DATA`，不触碰用户正式数据。
- 新增 1 个只读 RPC `plugins/bundle`：RPC 83 → **84**；权限/清理/沙箱行为不变。
- 内置插件 12、任务 38、规则 395 不变；官方 bundle 声明成员 12 个并与内置清单完全一致。

## 2. 类型/静态门禁

| 命令 | 结果 |
|---|---|
| `pnpm typecheck` | 通过 |
| `pnpm typecheck:ui` | 通过 |
| `pnpm verify:checks` | 通过 |
| `pnpm facts:check` | 通过：12 插件 / 38 任务 / 84 RPC / 153 文件 / 1255 用例 / 395 规则 |
| `pnpm docs:check` | 通过（23 个文件） |
| `pnpm docs:sync:check` | 通过（113 标记 / 16 当前口径文档，version=0.31.0） |
| `pnpm sdk:check` + `pnpm test:sdk` | 通过（45 知识分块 / 45 公开类型 / 84 RPC；SDK 24/24） |
| `pnpm plugins:check` | 通过（12 个内置插件/worker 与源码一致；生成器校验 bundle 成员/icon/locale/detail；无漂移） |
| `pnpm product:baseline:check` / `pnpm ui:layout:check` | 通过（9 页响应式规则与 style 结构） |

## 3. 专项单测

| 测试文件 | 结果 | 本轮新增/覆盖 |
|---|---|---|
| `tests/ui-components.test.ts` | 5/5 | 六类包装器契约；无业务直连 el-button/input/select/dialog/tooltip/dropdown；Cc* 显式导入；R20/R28/0.5px；DetailMarkdown 无 v-html/innerHTML |
| `tests/ui-icons.test.ts` | 6/6 | 图标系统回归（含新增 refresh 图标；Artwork 唯一来源） |
| `tests/ui-theme.test.ts` | 6/6 | token/圆角/发丝线/字体/无渐变/无字面量色值 |
| `tests/ui-template-integrity.test.ts` | 16/16 | AppIcon/AppIcon 名称 |
| `tests/plugin-display.test.ts` | 9/9 | 新增：语言标签/回退链、locale meta、声明式 bundle 清单校验、readPluginDisplayMeta 正常/回退/损坏/越界、BUILTIN_BUNDLE zh/en |
| `tests/plugin-manifest.test.ts` | 27/27 | 新增 locale/detail 合法与非法字段 2 例（并保留 icon 2 例） |
| `tests/plugin-package.test.ts` | 11/11 | 品牌图标扫描（前版） |
| `tests/plugin-package-manager.test.ts` | 6/6 | 更新：icon + locale/detail 启动扫描后进入 `display`；缺失图标不阻塞 |
| `tests/plugin-package-api.test.ts` | 10/10 | 新增：`plugins/bundle` zh-CN/en-US 只读 RPC |
| `tests/builtin-manifest.test.ts` | 4/4 | 更新：生成 BUILTIN_BUNDLE、成员=内置插件、icon/locale/detail、稳定内容；--check 漂移检测 |
| `tests/shortcuts.test.ts` / `builtin-a-workers.test.ts` | 25/25 / 7/7 | 前版内置任务 `link` 图标期望回归 |

新增用例合计 17（5 + 9 + 2 + 1）：facts 由 151 文件/1238 用例 → **153 文件/1255 用例**。

## 4. 全量测试与构建

- 全量：`pnpm exec vitest run` → **152 个测试文件通过；1246 passed / 5 skipped（1251 executed）**（facts 另含 `vitest.sdk.config.ts` 的 1 文件 4 用例，所以 facts 为 153/1255）。
- 构建：`pnpm build` 通过（UI Vite 1774 modules，CSS 496.57 kB / gzip 69.36 kB，JS 1,494.88 kB / gzip 485.86 kB；helper、12 worker、Electron 主进程 2.5 MB、preload、workshop runtime child 1.5 MB）。
- 无新依赖；未修改清理/路径/沙箱代码。

## 5. 逐页布局审计（`scripts/e2e-layout-audit.mjs`）

命令：`node scripts/e2e-layout-audit.mjs --shots .run/layout-audit`（独立数据目录；仅导航/渲染/打开导入弹窗，不扫描、不保存、不清理）。

**口径**：1304 宽对应当前桌面窗口默认内容宽度；960 / 600 是 CDP viewport 模拟，用来验证 Web 视图/极窄视口响应式，**不是 Electron 原生窗口尺寸**（`apps/desktop/src/main.ts` 的 `minWidth:1080`）。v0.31.1 起审计窗口以 `CORDCLEAN_E2E_HIDDEN=1` 启动在屏幕外并 `opacity=0`，用户桌面不显示测试窗口；每次结束清空 `Emulation.clearDeviceMetricsOverride`。

结果：**35 个页面状态（7 页 × 5 模式）+ 2 个弹窗状态全部通过，0 违规、0 页面 JS 错误**。

| 模式 | 视口 | 页面数 | 可见卡片 | 卡片圆角 | 设置网格列 | 侧栏宽 | 文档溢出 |
|---|---|---:|---:|---|---|---|---|
| light-wide | 1304×841 | 7 | 37 | 全 R20 | 2 | 232px | 0 |
| dark-wide | 1304×841 | 7 | 37 | 全 R20 | 2 | 232px | 0 |
| light-mid | 960×800 | 7 | 37 | 全 R20 | 1 | 232px | 0 |
| light-narrow | 600×900 | 7 | 37 | 全 R20 | 1 | 68px | 0 |
| dark-narrow | 600×900 | 7 | 37 | 全 R20 | 1 | 68px | 0 |

说明：卡片 CSS border 规范为 `0.5px solid var(--cc-border)`（见 styles/test）；Chromium 在 1x deviceScaleFactor 下 `getComputedStyle(...).borderTopWidth` 返回吸附后的 `1px`，审计接受 0.5/1px 并记录该事实；elevation 中 0.5px 发丝线在弹窗计算样式中直接可见。

### 5.1 模式弹窗（设置 → 导入）

| 视口 | 矩形 | 圆角 | borderTopWidth | boxShadow 首层 | maxWidth | fits |
|---|---|---|---|---|---|---|
| 1304 | x=342, y=181, 620×480 | 28px | 0px | `rgba(15,17,21,0.16) 0 0 0 0.5px` | 1272px | true |
| 600 | x=16, y=210, 568×480 | 28px | 0px | 同 0.5px 发丝线 | 568px | true |

弹窗在窄屏自动收为 568px（左右各 16px），保持 R28；打开/关闭通过 `CcModal` 的 v-model 透传；关闭后隐藏元素存在属 Element 正常缓存（审计等待“不可见”而非从 DOM 移除）；详情弹窗显式 `destroy-on-close`。

### 5.2 逐页目视复核结论（亮/暗/窄屏 viewport 模拟）

代表截图：[设置-窄屏](../screenshots/ui-settings-narrow.png) · [设置-窄屏-暗色](../screenshots/ui-settings-narrow-dark.png) · [导入弹窗-宽](../screenshots/ui-settings-import-wide.png) · [导入弹窗-窄](../screenshots/ui-settings-import-narrow.png) · [插件-窄屏](../screenshots/ui-plugins-narrow.png) · [插件详情弹窗](../screenshots/ui-plugin-detail.png)；完整 35 状态由 `node scripts/e2e-layout-audit.mjs --shots .run/layout-audit` 重生成到 `.run/layout-audit/`（`audit.json` 含每页几何/问题列表）。

- **概览**：4 统计卡/2/1 列按断点折叠，工作流卡与统计卡均 R20；亮/暗无溢出；暗色图标/进度条自动换色。
- **扫描与清理**：600px 下任务卡单列、选择/扫描按钮换行；推荐/受保护/详情按钮统一 CcButton 几何；无横向滚动。
- **插件**：官方 bundle 概览卡（44px 图标/zh-CN/12 个声明插件/详情按钮）与插件卡在 600px 下单列换行；品牌图标/locale 标签/详情 R28 弹窗可见（e2e-ui + 截图）。
- **AI 插件工坊**：步骤条在 600px 下自动换行，未启用引导/空态/审阅卡无溢出；CcButton/CcInput/CcModal 正常。
- **AI 清理顾问**：告警与外发/试运行/推荐弹窗在宽/窄屏内；CcModal R28。
- **历史与隔离区**：表格/筛选条/卡片在 600px 下无横向溢出；撤销/清空/恢复按钮 Tooltip 包装器可用（e2e-ui 退出确认/历史按钮）。
- **设置**：搜索/标题/操作区在 600px 下换行；设置卡片 R20 与 0.5px 发丝线；网格 2→1 列；数字输入/单选/开关/保存按钮对齐无异常；导入弹窗宽窄均 fits。
- **全局**：暗色背景 `#151517`、表面 `#1b1b1c/#232324`、发丝边、按钮/弹窗/标签/图标全部跟随 `html.dark`；遮罩无模糊；无渐变/光晕回流。

### 5.3 测试窗口黑块假象与 v0.31.1 修正（用户反馈）

用户指出收尾检测期间多次看到 CordClean 窗口右侧/底部出现形状不一的黑色区域，并给出窗口截图（1306×873，内容只占左侧 600px，右侧为 `#0b0f16` 深色底）。复核后确认：

- **根因（测试工具，不是产品 UI）**：`scripts/e2e-layout-audit.mjs` v0.31.0 在可见 Electron 窗口（原生约 1320×880、内容宽约 1304）中调用 `Emulation.setDeviceMetricsOverride({width:960/600,height:900})` 模拟窄视口。CDP 的 device metrics 只改变渲染页面的布局视口，不改变原生窗口表面；Chromium 只绘制模拟的 600×900 区域，其余原生表面未绘制，露出 `BrowserWindow.backgroundColor`（`#0b0f16`）。用户截图中的黑块宽 706px、内容宽正好 600px，锁定为 `light-narrow/clean` 状态（主题亮、页面为扫描与清理）。
- **形状各异的原因**：脚本按 5 种模式循环宽度 1304/960/600 与高度 841/800/900，黑块宽度/高度随模式变化；之前多次运行（包括收尾重复审计）用户看到多次。
- **为何我当时没察觉**：我复核的是 `Page.captureScreenshot` 返回的模拟 viewport 图像（600×900，本身没有黑块），没有检查真实原生窗口的桌面呈现，也未意识到 CDP Emulation 在可见窗口上的副作用。这是我的验收方法缺陷，不是应用界面自身在正常窗口下缺背景。正常 `e2e-ui` 不调用 Emulation；`verify-clean-ui` 使用隐藏的 headless Edge，不会显示该假象。
- **修正（v0.31.1，仅测试窗口控制逻辑）**：
  - `apps/desktop/src/main.ts`：仅当 `CORDCLEAN_E2E_HIDDEN=1` 时把窗口放到屏外（x/y=-32000）、`opacity=0`、`skipTaskbar`，`ready-to-show` 后 `showInactive()` 仍渲染表面供 CDP 截图；正常启动（env 未设）行为不变。
  - `scripts/e2e-layout-audit.mjs`：启动 Electron 时传 `CORDCLEAN_E2E_HIDDEN=1`；结束后 `Emulation.clearDeviceMetricsOverride`；隐藏窗口下等侧栏宽度落定再测量（避免 CSS 过渡未完成导致偶发 232px）；脚本头注释与文档明确“960/600 是 viewport 模拟、原生 minWidth 1080”。
  - 修正后重跑：35 页面状态 + 宽/窄弹窗仍全部通过（0 违规）；审计期间对真实桌面截屏确认没有 CordClean 测试窗口出现在桌面；`Page.captureScreenshot` 仍能正常截取屏外/透明渲染的显示表面。正常启动（未设置 `CORDCLEAN_E2E_HIDDEN`）仍显示窗口、保持原有 e2e-ui 行为。

## 6. Electron E2E（`scripts/e2e-ui.mjs`）

通过项：

- 7 页面渲染与退出确认 420px；临时 v2 插件安装后 os-sandbox 运行（active）；
- **新增**：插件包携带 `icon.svg` + `locale/zh-CN.json` + `docs/DETAIL.md` + `locale` 清单字段 → 插件卡显示“侧边栏演示插件（本地化）”“本地化简介…”“zh-CN”与品牌 `<img>`；点击“详情”→ R28 弹窗展示 `DetailMarkdown` 正文“详情正文来自 demo bundle 的 docs/DETAIL.md”；关闭后继续插件页面 iframe 流程；截图 `ui-plugin-detail.png`；
- 宿主侧栏插件页面入口出现/禁用移除、iframe `sandbox=allow-scripts`；工程上下文 `complete`；真实扫描/维护计划预览/视图恢复；主题 light→dark→light；折叠轨道 68px/7 图标、展开 232px/7 标签、Ctrl+K、Alt+2；无 JS 异常；
- 首次运行（版本 bump 前）在工程上下文检查等待超时，定位为源码变更后 SDK 基线 stale（非 UI 回归）；`pnpm version:bump 0.31.0` 重新生成 SDK 后通过。

## 7. bundle / RPC / 生成器验证

- `plugins/bundle`（zh-CN）：`id=official`、`locale=zh-CN`、title=`CordClean 官方清理套件`、`pluginIds.length=12`、icon data:image/svg+xml、detail.source=`docs/DETAIL.zh-CN.md` 且正文含“声明式”。
- `plugins/bundle`（en-US）：`locale=en-US`、title=`CordClean official cleanup bundle`、detail 正文含 “Membership is declared”、`availableLocales=['en-US','zh-CN']`。
- 生成器：`bundles/official/bundle.json` 校验通过；12 个成员与 `BUILTIN_MANIFEST` 顺序一致；`BUILTIN_BUNDLE` 内嵌 icon/locale/detail；重复生成内容稳定；缺成员/引用未知插件/非法 icon/detail 会让 `plugins:check` 失败（单测覆盖 validators）；`--check` 不写回且能检测漂移。
- 外部插件展示读取：合法包 `readPluginDisplayMeta` 命中请求语言/前缀/默认/en/首项；损坏 JSON/越界 detail/缺失文件只产生诊断并回退，`PluginManager.list()[...].display` 已返回本地化字段与 detail；`iconDataUrl` 顶层兼容保留。
- 声明式清单只读：bundle 成员变更不会自动安装/启用/授权；无 patch/YAML 解析，无 `!!js` 表达式，无 HMR。

## 8. 评估结论（slots / bundle patch）

见 [插件组织评估](../plugin-organization-evaluation.md)。本版决定：

- 采纳：bundle icon/locale/detail 只读展示、声明式 `bundle.json` 成员清单、生成期校验、只读 `plugins/bundle` RPC；
- 暂缓：DSH slots 组件贡献运行时（当前 `ctx.ui` 固定声明式贡献 + iframe 已够用，任意组件注入安全/架构成本高）；DSH bundle patch/HMR 组合（与 PluginManager/受信清单重叠，需 YAML/表达式/回滚体系）；
- 不照搬：DSH 整套 monorepo / React 客户端栈；后续按触发条件渐进引入。

## 9. 残余限制与未跑项

- 未运行 `pnpm bench` / `bench:logging` / 真实 AI 模型在线调用（与本轮 UI/插件展示无关）。
- 黑块假象的教训：涉及 CDP `Emulation`/窗口尺寸的测试必须在与用户隔离的隐藏窗口运行，并同时检查原生窗口呈现（不能只看 viewport 截图）。v0.31.1 已按此修正；Web 视口 600/960 的结果只代表响应式 CSS，不代表 Electron 原生窗口可达尺寸。
- 布局审计不生成像素基线；高对比度/系统强制颜色未验收；插件 iframe 内页仍不受宿主主题控制。
- UI 固定请求 `zh-CN` 展示；`availableLocales` 已返回，语言切换 UI/第三方 locale 市场未实现。
- 官方 bundle 目前仅一个 `official`，生成器对它显式读取；多 bundle 目录/索引/安装未实现。
- 详情 Markdown 只支持基础语法（标题/段落/列表/引用/代码/粗体/行内代码/分隔线），不含图片/链接；HTML 永远按纯文本显示。

## 10. v0.32.0 增补验证：声明式 slots 与 JSON bundle patch（2026-12-20）

> 补充说明：v0.31.0 原文 §1–§9 的 152 文件/1246 passed 为上一版口径；v0.32.0 全量与 facts 如下。布局审计在 v0.31.1 修正为隐藏窗口后，本版再次回归通过。

### 10.1 新增/变更用例

- `tests/ui-slots.test.ts`：5/5——`UI_SLOT_NAMES`/`UI_SLOT_DEFINITIONS`、合法 slot 归一化、未知 slot/重复 id/非法 type/order/title 拒绝、`UiContributionService` 注册与旧 overviewCards/statusItems 共存、dispose 清理、非法注册不写入注册表。
- `tests/bundle-patch.test.ts`：5/5——官方 `bundle.json` 的 `patch` 引用与 `cordis.patch.json` 合法、行成员=内置清单、4 个默认禁用；后层 disabled/config 整块覆盖（未提 config 保留前层）；未知受信 id/不存在行/重复 insert/未知字段/`!!js` 拒绝；运行期 `dataDir/bundle.patch.json` 可禁用 `recycle`、覆盖 `large-files` config（thresholdMb=7,limit=12）且不写 settings；坏 overlay 不阻塞启动。
- `tests/ui-components.test.ts`：6/6（新增 `UiSlotOutlet` 静态契约：data-ui-slot、读取 contributions.slots + 旧 overviewCards、order 排序、旧 PluginOverviewCards 已移除、3 个宿主锚点）。
- `tests/builtin-manifest.test.ts`：4/4——新增 `build.bundlePatch` 行/disabled 断言与 `renderBuiltinManifest(plugins,bundle,bundlePatch)` 稳定输出。

### 10.2 全量与构建

- `pnpm exec vitest run`：**154 个测试文件通过；1257 passed / 5 skipped（1262 executed）**（facts 另含 SDK 1 文件 4 用例 → **155 文件 / 1266 用例**）。
- facts：12 插件 / 38 任务 / 84 RPC / 155 文件 / 1266 用例 / 395 规则（RPC 仍 84，无新增权限）。
- `pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks` 通过；`pnpm build` 通过（首轮与全量测试并行时 os-sandbox-launcher.exe 被测试占用导致 csc 写锁，等待测试结束后重跑成功；属并发构建资源冲突，非代码失败）。
- `pnpm plugins:generate` 生成含 `BUILTIN_BUNDLE_PATCH` 的 manifest；`plugins:check` 通过（12 worker 与源码一致：rule-pack 246,992 / scheduler 81,759 / shortcuts 82,846 / recycle 127,503 / large-files 74,006 / duplicates 79,491 / empty-dirs 70,906 / leftovers 100,212 / startup 94,003 / registry 89,989 / ai-workshop 655,435 / ai 271,025 bytes）。

### 10.3 Electron E2E 与布局

- `node scripts/e2e-ui.mjs` 通过：7 页渲染、外部 v2 widget（os-sandbox）安装/运行、**声明式 slot：`plugins.header` 内容“插件页插槽演示 e2e-sidebar …”由 `contributes.slots` 渲染**、禁用插件后 slot 移除、本地化详情 R28、iframe、工程上下文 `complete`（0.32.0）、真实扫描/维护计划/视图切换、主题切换、折叠轨道/搜索/快捷键；无 JS 异常。新增截图 `docs/screenshots/ui-plugin-slot.png`。
- 布局审计隐藏窗口 `node scripts/e2e-layout-audit.mjs`：35 页面状态 + 亮/暗弹窗全部通过（v0.32.0 新增 slot 出口默认无内容，不改变现有页面）；v0.31.1 的 `CORDCLEAN_E2E_HIDDEN=1` 屏外透明窗口修正保持。

### 10.4 已知边界

- slots 为受控声明式 list slot（3 个宿主锚点 + 4 种渲染器），不含任意 Vue/React 组件注入、DSH chain/hoc/single/keyed、Component Factory、store 席位；无客户端模块动态加载。
- bundle patch 为 JSON 子集（insert/update + disabled/config 整块替换），无 YAML/`!!js`/delete/多 profile/HMR/回滚/UI 编辑器；用户层只能更新受信任内置行。
- 已保存 settings 的 enabled/config 优先于 patch 默认；patch 不自动安装外部 v2 插件。
