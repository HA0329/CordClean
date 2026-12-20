# CordClean v0.31.0 发布说明

> **更正（v0.31.1，2026-12-20）**：本说明中布局审计的 960/600px 属于 CDP Web viewport 模拟，不是 Electron 原生窗口尺寸（桌面壳 `minWidth:1080`）。v0.31.0 初版审计在可见窗口中做该模拟，曾让用户看到测试窗口右侧/底部的未绘制黑块（`#0b0f16`）；该黑块是 **测试工具假象，不是产品 UI 缺陷**。v0.31.1 已将审计窗口改为屏外全透明渲染并清理 Emulation override；详见 [v0.31.1 修正说明](release-notes-v0.31.1.md) 与 [验证记录 §5.3](verification/ui-dsh-components-2026-12-20.md)。其余 UI/插件功能与验证结果不受影响。

> 发布日期：2026-12-20 · 主题：**组件与布局收口 + bundle 展示元信息与声明式插件清单**。本版落地 Phase 3（Vue 版 Button/Input/Select/Menu/Modal/Tooltip 包装器、设置卡片 R20、模式弹窗 R28、0.5px 发丝线、7 页 × 亮暗 × 宽中窄逐页验收）与 Phase 4 的选择性插件组织（bundle icon/locale/detail、声明式 `bundle.json`、只读 `plugins/bundle` RPC）；DSH 式 slots / bundle patch 另行评估并暂缓，不照搬整套 monorepo。新增 1 个只读 RPC（83 → 84）。

## 一、Phase 3：Vue 组件包装器

新增 `packages/ui/src/components/ui/`，业务模板统一从 Element Plus 原语迁移到 `Cc*` 包装器（原语只留在包装器内部）：

| 包装器 | 包装对象 | 能力与约定 |
|---|---|---|
| `CcButton` | `el-button` | `type/size/plain/text/link/round/circle/loading/disabled/icon`、默认/icon 插槽；H36/R12（small 28/R8、large 44/R16） |
| `CcInput` | `el-input` | `v-model` 透传；textarea/attrs 与 prefix/suffix/prepend/append 插槽透传 |
| `CcSelect` | `el-select` | `defineModel` 透明代理；默认/empty/tag 等全部插槽透传；`el-option` 继续由 Element 提供 |
| `CcMenu` | `el-dropdown` + 下拉菜单 | `items: CcMenuItem[]` 声明式条目（图标/禁用/分隔/危险色/提示），`@command` 统一事件；替代两个散装 dropdown 使用点 |
| `CcModal` | `el-dialog` | `v-model:boolean`、`title/width/alignCenter(默认 true)/appendToBody(默认 true)`、全部插槽与事件透传；R28 + 0 边框 + elevation |
| `CcTooltip` | `el-tooltip` | `content/disabled/placement` 透传；统一由 `.el-popper.is-dark` 材质呈现 |

- 全部业务 `.vue` 已无直接 `<el-button>` / `<el-input>`（不含 `el-input-number`）/ `<el-select>` / `<el-dialog>` / `<el-tooltip>` / `<el-dropdown>`；`el-option`、`el-form`、`el-input-number`、`el-switch`、`el-checkbox`、`el-radio-group`、`el-table`、`el-alert`、`el-drawer` 仍直接使用 Element（已由 token 层统一外观）。
- 包装器全部 `inheritAttrs:false` + `v-bind="$attrs"`，保留 Element 的焦点、加载、禁用、portal、键盘与无障碍行为；带 `data-cc-control` 供验收脚本定位。
- `ElMessage` / `ElMessageBox` 仍是 Element 服务；其外观继续由全局 `.el-message-box` 覆盖。
- 新增 `tests/ui-components.test.ts`（5 例）守住包装器契约、v-model/插槽透传、无业务直连 Element、R20/R28/0.5px 与安全 Markdown。

## 二、Phase 3：布局、几何与逐页验收

- **设置卡片 R20**：`.settings-grid > .cc-card` 在所有断点保持 `border-radius: var(--cc-radius-xl)`（20px）；≤1200px 时 2 列 → 1 列（16px gap）。修复了此前 ≤560px 把 `.cc-card` 降为 R16 的不一致。
- **模式弹窗 R28**：`.el-dialog` / `CcModal` 固定 28px 圆角，`border:0`，由 `--cc-elevation-prominent` 承载 **0.5px 发丝线** + 两层柔和投影；默认 `align-center`；≤820px 最大宽度 `calc(100vw - 32px)`，实测 600px 视口宽 568px、左右各 16px、不越界。
- **0.5px 中性发丝线**：卡片、输入/按钮、分割线、表格、折叠面板等由语义层统一；状态色边框保持 1px，虚线保持 1px。Windows 100% 缩放下 Chromium 可将 0.5px 吸附渲染为 1 个设备像素，CSS 规范值与 elevation 中的 0.5px 仍由测试/计算样式验证。
- **对齐与间距**：页面根 `clamp(14px,1.35vw,22px)` 纵向间距；卡片内边距 16–22px（≤820px 14px）；页面标题左信息右操作、≤820px 换行；操作组 gap 10px/8px；设置网格 gap 16px；模式弹窗内边距 24px（窄屏 16px）。
- **窄屏**：≤900px 侧栏 68px 图标轨（≤560px 58px）；≤820px 4/3/2 列网格转 1 列；顶栏 ≤1100px 可换行；600px 下 7 页均无横向溢出。
- **新布局审计 `scripts/e2e-layout-audit.mjs`**：真实 Electron 逐页跑 **7 页 × 5 状态（亮宽 1304、暗宽 1304、亮中 960、亮窄 600、暗窄 600）= 35 个页面状态**，断言 37 张可见卡片均为 R20、设置网格 2↔1 列、侧栏 232↔68、无文档/网格/卡片横向溢出；另开设置“导入”弹窗验证宽/窄两种状态下 R28、border 0、box-shadow 含 0.5px、窄屏 fits；结果 **0 违规 / 0 页面 JS 错误**。
- **e2e-ui 增强**：插件本地化标题/描述/图标/详情弹窗 R28 断言；详情截图前等待 350ms 过入场动画；截图再次刷新。

## 三、Phase 3：设置/模式弹窗证据

- 宽 1304：弹窗 x=342, w=620, R28, borderTopWidth=0px, boxShadow 首项 `rgba(15,17,21,.16) 0 0 0 .5px`，fits=true。
- 窄 600：弹窗 x=16, w=568, R28, borderTopWidth=0px, 同一 0.5px elevation，fits=true。
- 卡片圆角在 5 种模式下全为 20px；设置网格列数 1304→2、960→1、600→1；侧栏 1304/960→232px、600→68px。

## 四、Phase 4：bundle 展示元信息（icon / locale / detail）

- **v2 清单新字段**：`locale`（默认展示语言，BCP 47 风格归一如 `zh-CN`）与 `detail`（语言无关的 Markdown 备用路径，包内相对路径 `.md/.markdown`）；继续兼容已有 `icon`。
- **locale 文件**：包内可选 `locale/<lang>.json`，`meta.title`（1..120）、`meta.description`（1..512）、`meta.detail`（相对包内 `.md/.markdown`）。最多 16 个文件、每个 ≤64 KiB；detail ≤256 KiB。读取经 realpath 约束，全部不激活/不执行插件代码。
- **回退链**：请求语言逐级前缀（`zh-Hans-CN → zh-Hans → zh`）→ 清单默认 `locale` → `en-US`/`en` → 任意可用 locale；缺字段回退 `manifest.name` / `manifest.description` / `manifest.detail`。
- **诊断降级**：损坏 JSON、非法字段、越界/缺失/过大 detail 只写入 `display.diagnostics[]`（`plugin-locale-*` / `plugin-detail-*`），有效字段仍展示且不阻止插件扫描、安装或启用。
- **`PluginInfo.display?: PluginDisplayInfo`**：`{ locale, availableLocales[], title?, description?, iconDataUrl?, detail?: { language, source, content }, diagnostics[] }`；`PluginManager.list()` / `plugins/list` 返回；顶层 `iconDataUrl` 保留兼容。
- **插件页展示**：插件卡使用本地化标题/描述/图标，标题行显示解析出的 locale；有详情时显示“详情”按钮；有诊断时显示“展示元数据 N 项提示”徽标（title 内列消息）。详情在 R28 `CcModal` 中展示。
- **安全 Markdown**：新增 `DetailMarkdown.vue`，只解析标题、段落、列表、引用、代码围栏、行内代码、加粗与分隔线；原始 HTML 以文本显示，不使用 `v-html`/`innerHTML`。
- **内置官方 bundle**：`bundles/official/{bundle.json,icon.svg,locale/{zh-CN,en-US}.json,docs/DETAIL.{zh-CN,en-US}.md}`；`pnpm plugins:generate` 校验声明成员均为 `scripts/plugins/builtin-plugins.json` 已登记插件（官方 bundle 必须覆盖全部 12 个），读取图标/本地化/详情并生成类型化 `BUILTIN_BUNDLE`。

## 五、Phase 4：声明式插件清单与只读 RPC

- **`bundles/official/bundle.json`**：`schemaVersion/id/name/description/icon/locale/detail/plugins`；成员是声明式插件 id 列表，只做分组与展示，不安装、不启动、不授予权限、不改变 `defaultEnabled` 或运行隔离。
- **新增只读 RPC `plugins/bundle`**（参数 `{ language?: string }`，返回 `PluginBundleInfo`）：解析内置 bundle 的 locale 回退（实测 zh-CN / en-US）、icon data URL、详情正文与 12 个插件 id。RPC 总数 83 → **84**，无权限/写操作。
- **插件页 bundle 概览**：本地化标题/描述、44px 品牌图标、locale/“12 个声明插件”标签、“查看详情”按钮；详情使用同一安全 Markdown 弹窗。
- **生成器更新**：`buildBuiltinManifest` 现在返回 `bundle`；`renderBuiltinManifest(plugins, bundle?)` 输出 `BUILTIN_BUNDLE`；`plugins:check` 同时校验清单/捆绑成员/图标/locale/detail 与生成物漂移。

## 六、插件组织评估（slots / bundle patch）

新增 [插件组织评估](plugin-organization-evaluation.md)：

- **不引入 DSH slots 运行时**：CordClean 已有 Cordis Service/inject/`ctx.ui` 固定声明式贡献 + iframe，安全边界明确；DSH 式可注入组件/多所有者 slot 的收益不足以抵消契约、协议与安全成本。保留触发条件与渐进路径。
- **不引入 DSH bundle patch / HMR 组合**：与现有 PluginManager、受信内置清单/设置持久化重叠，且需要 YAML/`!!js` 表达式/合并回滚体系。本版只采纳声明式清单、稳定 id、生成时校验与只读发现。
- **不照搬 monorepo 整套模式**；bundle 元数据只读、可降级、非签名/非可信证明。

## 七、文档与自动派生

- 新增 [bundle 展示元信息](bundle-manifest.md)、[插件组织评估](plugin-organization-evaluation.md)；更新 [界面设计系统](ui-design-system.md)（§10 包装器 / §11 布局验收）、[插件开发规范](plugin-authoring.md)（§10.2/10.3）、[v2 插件包规范](plugin-package-v2.md)、[测试设计](test-plan.md)、README 索引与自动派生 facts/SDK/文档标记。
- `pnpm version:bump 0.31.0` 更新版本、facts、SDK（84 RPC）、12 个内置 worker 与 113 处文档标记（16 个当前口径文档）。

## 八、验证（最终结果）

- `pnpm typecheck` / `pnpm typecheck:ui`：通过；
- `pnpm verify:checks`：通过（facts 153 文件 / 1255 用例；12 插件 / 38 任务 / 84 RPC / 395 规则；docs 23 文件；113 标记/16 文档；SDK 45 知识分块 / 45 公开类型 / 84 RPC；workers 与源码一致；ui:layout 9 页）；
- 全量 Vitest：**152 个测试文件通过；1246 passed / 5 skipped（1251 executed）**（facts 含单独 SDK 1 文件 4 用例，故为 153/1255）；
- `pnpm build`：通过（UI Vite / helper / 12 worker / Electron 主进程、preload、工坊 runtime child）；
- Electron E2E `node scripts/e2e-ui.mjs`：通过——7 页渲染、外部 v2 插件 os-sandbox、本地化插件卡与 icon/locale/detail 详情弹窗 R28、iframe 页面入口、工程上下文 `complete`、真实扫描/维护计划/视图恢复、主题切换、侧栏折叠/搜索/快捷键；无 JS 异常；
- 布局审计 `node scripts/e2e-layout-audit.mjs --shots .run/layout-audit`：**35 页面状态 + 宽/窄弹窗全部通过**；
- 专项测试：`ui-components` 5、`ui-icons` 6、`ui-theme` 6、`ui-template-integrity` 16、`plugin-display` 9、`plugin-manifest` 27、`plugin-package` 11、`plugin-package-manager` 6、`plugin-package-api` 10、`builtin-manifest` 4 等相关用例通过（详见验证记录）。

## 九、兼容性与升级

- **无新增权限、无清理/沙箱行为变更**；新增只读 RPC（84），`plugins/list` 仅新增可选 `display` 字段。
- **旧 v2 插件包无需修改**：`locale`/`detail` 可选；无 locale 文件时全部回退 manifest；旧 `iconDataUrl` 顶层继续保留。
- **Task/规则/调度 API 不变**；内置 bundle 成员变化需重跑 `pnpm plugins:generate`（生成物与清单不一致会被 `pnpm plugins:check` 拒绝）。
- **UI 内部组件**：新增 `Cc*` 包装器；业务模板已迁移；如果外部脚本依赖直接 `.el-button` 等内部 DOM class 仍可用（Element 根节点还在），但模板级直接使用 Element 原语会被内部测试约束。
- 外部包的 locale/detail 在扫描/安装/重启时读取；修改已安装包文案后需重启或重新安装/重载；UI 目前固定以 `zh-CN` 请求展示，`availableLocales` 已可读取但尚无语言切换设置。

## 十、已知限制与下一步

- slots / bundle patch 暂缓；具体阈值与渐进路径见 [插件组织评估](plugin-organization-evaluation.md)。
- `Cc*` 包装器只覆盖 6 个高频控件；`el-option`、表单布局、input-number、switch、checkbox、radio、table、alert、drawer 仍直用 Element（全局 token 已统一观感）。
- 官方 bundle 仅一个 `official`；生成器当前显式读取 `bundles/official/bundle.json`，尚未做通用多 bundle 目录装载或市场索引。
- 非拉丁/更多 locale 文本、详情内图片/链接渲染未支持（详情仅标题/段落/列表/引用/代码/粗体/行内代码）；UI 语言切换待做。
- 布局审计是 DOM 几何/圆角/溢出 + 人工截图复核，不做像素级基线回归；高对比度/强制颜色模式未验收。

后续（Phase 5）可评估：把更多 Element 控件按同模式包装、为多个官方/第三方 bundle 建立只读目录与语言切换、在确认安全边界后试点强类型只读 slot 子集；不建议在无多插件组合需求时引入完整 bundle patch/HMR。
