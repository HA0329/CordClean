# CordClean 界面设计系统（DSH 风格基础层）

> v0.30.0 起，CordClean 的界面基础参考 DSH（DeepSeek Harness）的设计语言：中性偏蓝灰画布、扁平表面、发丝线、克制的层级阴影、统一的圆角阶梯和单色线稿图标。v0.31.0 增补 Vue 组件包装器（Button/Input/Select/Menu/Modal/Tooltip）、设置卡片/模式弹窗几何和逐页亮暗/窄屏验收。实现保持 CordClean 自己的 Vue 3 + Element Plus 技术栈，不引入 DSH 的 React 客户端包、品牌标识或官方图形素材。

相关文档：[侧边栏与功能区域](ui-navigation.md)、[插件开发规范](plugin-authoring.md)、[v2 插件包规范](plugin-package-v2.md)、[测试设计](test-plan.md)。

## 1. 单一来源

| 内容 | 所有权文件 | 说明 |
|---|---|---|
| 静态色板、语义 token、亮暗主题、Element Plus 映射、全局表面/控件几何 | `packages/ui/src/styles.css` | 功能组件只消费 `--cc-*` 语义 token；字面量颜色只允许出现在该文件的 token 声明中 |
| 图标图形（16px 网格、路径唯一来源） | `packages/ui/src/components/icons/artwork.ts` | 只存路径与兼容映射，不依赖 Vue |
| 文档级隐藏 SVG symbol sprite | `packages/ui/src/components/icons/IconSprite.vue` | 每个图标生成 `regular` / `medium` 两个 symbol |
| 统一图标渲染器 | `packages/ui/src/components/icons/AppIcon.vue` | 只输出 `<svg><use href="#cc-icon-…">`，不内联路径 |
| Vue 组件包装器 | `packages/ui/src/components/ui/` | `CcButton` / `CcInput` / `CcSelect` / `CcMenu` / `CcModal` / `CcTooltip`；业务模板只使用包装器 |
| 详情 Markdown 安全渲染 | `packages/ui/src/components/ui/DetailMarkdown.vue` | 仅以模板文本节点渲染标题/段落/列表/引用/代码，不 `v-html` |
| 页面入口 | `packages/ui/src/App.vue` | 根节点只挂载一次 `<IconSprite />` |

旧的 `AreaIcon.vue`、`SectionIcon.vue`、`section-icons.ts` 已移除；它们合并到上述统一图标系统。

## 2. 颜色与主题

- **静态色板**：`--cc-static-neutral-bluish-*`（偏蓝中性灰，00 最亮 → 1000 最深）、`--cc-static-deepseek-*`（50 → 600）、状态色 amber / green / red。
- **语义别名**：`--cc-bg*`、`--cc-panel*`、`--cc-border*`、`--cc-text*`、`--cc-primary*`、`--cc-success*`、`--cc-warning*`、`--cc-danger*`、`--cc-hover-bg`、`--cc-focus-ring` 等。功能样式不允许写 `#hex` / `rgb()` / `rgba()` 颜色字面量。
- **主色**：亮色使用 DeepSeek 蓝 `rgb(65, 118, 230)`；暗色下文本/链接主色提升到 `rgb(122, 170, 255)`，填充型主按钮仍使用 `--cc-primary-fill`（约 `rgb(65, 118, 230)`）以保持白字对比度。
- **亮/暗切换**：沿用 `html.dark` 和 `localStorage['cordclean.theme']`，不改用户已有的切换入口。暗色画布为 `#151517`，分层表面为 `#1b1b1c` / `#232324` / `#2c2c2e`，发丝描边为 6% / 10% / 12% / 16% / 20% 的白色透明度。
- **Element Plus 适配**：`--el-color-primary*`、`--el-bg-color*`、`--el-text-color*`、`--el-border-color*`、`--el-fill-color*`、`--el-box-shadow*`、`--el-font-family`、`--el-border-radius-*` 全部映射到 `--cc-*`，所以主题切换时 Element 组件同步变色，而不是逐组件写两套色值。

## 3. 表面、发丝线与层级

- **扁平**：页面背景为冷调近白灰，卡片为白色/暗色分层表面，**不使用径向渐变、线性渐变或彩色光晕**；不再用玻璃拟态卡片。
- **发丝线**：中性实线（卡片、输入、按钮、分割线、表格）使用 `0.5px`；状态色边框保持 `1px`；`dashed` 记号保持 `1px`。中文 Windows 在 100% 缩放下浏览器可能把 0.5px 吸附为 1 个设备像素，这是预期渲染。
- **卡片**：`border: 0.5px solid var(--cc-border)`，`border-radius: var(--cc-radius-xl)`（20px），不投影（`box-shadow: none`）。
- **高层级表面**：菜单/下拉、对话框、消息框、抽屉和底部悬浮栏使用 `border: 0` + `--cc-elevation-panel / prominent / soft`。这些阴影的第一层就是 `0 0 0 0.5px` 发丝描边，避免“边框 + 阴影”双描边。
- **菜单材质**：`background: var(--cc-menu-surface)` + `backdrop-filter: blur(40px) saturate(150%)`；遮罩只压暗、不模糊（`--cc-mask`、`backdrop-filter: none`），避免背景可辨读性下降。
- **亮暗圆角曲线**：支持时全局应用 `corner-shape: superellipse(1.5)`；`50%` 圆形和 `999px` 胶囊在同一规则里显式写 `corner-shape: round`，避免被超级椭圆拉方。

## 4. 圆角与组件几何

| Token | 值 | 用途 |
|---|---|---|
| `--cc-radius-xs` | 4px | 键帽、行内代码、标签、复选框 |
| `--cc-radius-sm` | 8px | 小按钮/小输入（H28）、紧凑菜单项、图标键帽 |
| `--cc-radius-md` | 12px | 标准按钮/输入、导航行、分段标签外层 |
| `--cc-radius-lg` | 16px | 大按钮、大弹层、空状态图标框 |
| `--cc-radius-xl` | 20px | 内容卡片、插件卡片、设置卡片、抽屉 |
| `--cc-radius-panel` | 28px | 对话框、消息框、主面板 |

默认控件：

- Element `el-button`：H36 / R12 / 0.5px 描边；`size="small"` 为 H28 / R8；`size="large"` 为 H44 / R16；文本/链接按钮不占固定高度。
- 输入/选择：H36 / R12；`size="small"` 为 H28 / R8；textarea R12；焦点为 1px 主色内描边 + 3px 低透明 focus ring。
- 菜单/下拉项：H32 / R8，外层 R16，4px 内边距；弹层关闭箭头、使用玻璃材质。
- 对话框/消息框：R28、0 边框、`--cc-elevation-prominent`；退出确认框继续限制最大宽度 420px。
- 页面级卡片：R20；卡片内图标框：32–40px / R8–R12；空状态图标框：48–52px / R16。
- 按钮、输入、标签、开关、菜单项 hover/选中/焦点不改变圆角；`@media (hover: hover)` 保留悬停反馈，键盘 focus 始终可见。

## 5. 排版与动效

- 正文字体：`-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif`。
- 代码/路径/等宽：`'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, 'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei'`（末尾带中文回退，避免 Windows 中文变宋体）。
- 正文 14px、行高 1.6；辅助说明 12–13px；功能 CSS 全局字重不超过 **500**（标题、强调、按钮统一 500，不再使用 600/650/700）。
- 过渡统一使用 `0.18s cubic-bezier(0.4, 0, 0.2, 1)` 或现组件的短过渡；`prefers-reduced-motion: reduce` 会关闭动画/过渡。

## 6. 图标系统

### 6.1 契约

- 设计网格：**16×16**；所有图形是极简几何描边，无渐变/阴影/纹理，不依赖图标字体或位图。
- 线重：**Regular 1 CSS px**、**Medium 1.3 CSS px**；路径带 `vector-effect="non-scaling-stroke"`，所以缩放/折叠侧边栏时不随 viewBox 变粗。
- 颜色：`stroke="currentColor"`、`fill="none"`；图标跟随文字/状态色，不在消费方 CSS 里重写 `stroke-width`。
- 尺寸：默认 16px；菜单/表格/按钮 12–16px；空状态/状态卡 22–34px；`size` 只控制 SVG 框，不改变线重。
- 每个图标有 `cc-icon-<glyph>-regular` 与 `cc-icon-<glyph>-medium` 两个 symbol；`AppIcon` 的 `weight` 选择图形，`name` 是具名图标。
- `AppIcon` 是唯一跨组件图标入口；`IconSprite` 在 `App.vue` 挂载一次；业务 `.vue` 文件不得再写内联 `<svg>`。
- **禁止 emoji 当图标**：模板/脚本中不再散落 emoji；内置任务/类别/空状态/运行报告/工坊闸门都用 `AppIcon`。历史任务元数据里的 emoji 由 `resolveIconName()` 兼容映射（例如 `🧪 → flask`、`🔗 → link`、`🗑️ → trash`、`🧬 → duplicates`）。
- 新增图标：在 `ICON_ARTWORK` 加一条路径数组（并更新 `tests/ui-icons.test.ts` 中的语义集合），`IconSprite`/`AppIcon` 自动派生 regular/medium —— 不需要再改 `AreaIcon` / `SectionIcon` 分支。

### 6.2 现有图标语义

导航：`home`、`broom`、`puzzle`、`flask`、`sparkles`、`clock`、`gear`、`scan`。

工作区与状态：`disk`、`monitor`、`check`、`shield`、`alarm`、`bolt`、`book`、`archive`、`lock`、`folders`、`toolbox`、`health`、`receipt`、`info`、`alert`、`search`、`image`、`brain`、`hourglass`、`pin`、`folder`、`sun`、`moon`、`power`、`close`、`stop`、`globe`、`apps`、`rocket`、`code`、`robot`、`package`、`trash`、`link`、`files`、`duplicates`、`registry`、`chevron-down`、`chevron-right`、`minus`。

### 6.3 任务与插件图标

- 内置清理任务和 `rule-pack` 的类别图标已改为内置图标名（如 `trash`、`link`、`files`、`duplicates`、`folder`、`puzzle`、`registry`、`rocket`、`globe`、`code`、`robot`）；第三方插件仍可传 emoji，`resolveIconName()` 会映射到最近的内置图标，未知值回退到调用方默认值。
- 插件包可选声明顶层 `"icon": "./icon.svg"`（推荐 36×36 的 SVG，也可 PNG/JPEG/WebP）。扫描时读取为 data URL 并放入 `PluginRuntimeInfo.iconDataUrl`；插件卡片 36×36 品牌位显示它，缺省/读取失败按类别图标 → `puzzle` 回退。
- 图标只作为展示元数据：非法路径/扩展名是清单校验错误；合法路径但文件缺失/超过 64 KiB 只是 warning（`plugin-icon-unavailable` / `plugin-icon-too-large`），不阻止插件加载。UI 用 `<img>` 渲染 data URL，不把 SVG 注入宿主 DOM。

## 7. Element Plus 覆盖范围

`styles.css` 覆盖以下控件的 DSH 化外观：按钮、输入、文本域、选择器下拉、下拉菜单、Tooltip、对话框、消息框、抽屉、表格、标签、警告条、复选框、单选框、开关、分页、进度条、遮罩、滚动条。

仍然保留 Element Plus 的交互/无障碍行为（焦点管理、弹层 portal、表格、分页、表单校验），不重写组件实现；v0.31.0 起六个高频控件通过 `Cc*` 包装器对外（见 §10），业务模板不再直接调用 Element 原语。功能插件 iframe 页面仍是插件自己的样式，不在宿主主题控制范围。

## 8. 验证

```bash
pnpm typecheck:ui
pnpm exec vitest run tests/ui-components.test.ts tests/ui-icons.test.ts tests/ui-theme.test.ts tests/ui-template-integrity.test.ts
pnpm build:ui
node scripts/e2e-ui.mjs
node scripts/e2e-layout-audit.mjs --shots .run/layout-audit
```

- `tests/ui-icons.test.ts`：16px 网格、1/1.3px 双线重、symbol sprite、无业务内联 SVG、无旧图标组件、无散落 emoji、映射完整性。
- `tests/ui-theme.test.ts`：色板/语义 token/圆角阶梯/发丝线/elevation/superellipse/字体栈/字重 ≤500/无渐变/无 Vue 字面量颜色/Element 映射。
- `tests/ui-components.test.ts`：六类包装器存在/透传 attrs/emit/v-model/插槽；业务模板无直接 `el-button/input/select/dialog/tooltip/dropdown`；卡片 R20、弹窗 R28、0.5px hairline 与窄屏圆角不降级。
- `tests/ui-template-integrity.test.ts`：保留原有模板完整性检查，并校验 `AppIcon` 名称都有定义。
- e2e 截图存于 `docs/screenshots/ui-*.png`，覆盖亮色 7 个页面、退出确认框、窄轨道、插件详情弹窗等；暗色主题截图由 `scripts/e2e-ui.mjs` 同步刷新。
- `scripts/e2e-layout-audit.mjs` 在真实 Electron 中检查 7 页 × 5 状态（亮/暗 × 1304/960/600px）共 35 个页面状态 + 亮/暗模式弹窗：无横向溢出、卡片 R20、设置网格 2↔1 列、侧栏 232↔68、弹窗 R28 且窄屏不越界。**960/600 是 CDP viewport 模拟（供 Web 视图/极窄视口响应式），不是 Electron 原生窗口尺寸（桌面壳 `minWidth:1080`）**；审计窗口在后台屏外全透明渲染，不使用可见窗口做 viewport 模拟（见 §11 / v0.31.1 修正）。

## 10. Vue 组件包装器（v0.31.0）

业务模板只使用 `packages/ui/src/components/ui/` 的 `Cc*` 组件；Element Plus 原语留在包装器内部。所有包装器 `inheritAttrs: false` + `v-bind="$attrs"`，保留原生/Element 事件与无障碍属性，并带 `data-cc-control` 供验收脚本定位。

| 包装器 | 内部原语 | 对外契约 | 说明 |
|---|---|---|---|
| `CcButton` | `el-button` | `type` / `size` / `plain` / `text` / `link` / `round` / `circle` / `loading` / `disabled` / `icon?: IconName`；默认插槽与 `#icon` | H36/R12，`small` H28/R8，`large` H44/R16；加载/禁用/焦点行为由 Element 保留 |
| `CcInput` | `el-input` | `v-model`（`update:modelValue`）；`type="textarea"` 等 attrs 透传；`prefix/suffix/prepend/append` 插槽透传 | 单行/文本域同一入口；不包含 `el-input-number` |
| `CcSelect` | `el-select` | `defineModel<any>()`；默认/empty/tag 等全部插槽透传 | `<el-option>` 仍由 Element 提供；下拉面板由全局 DSH 材质层统一 |
| `CcMenu` | `el-dropdown` + `el-dropdown-menu` | `items: CcMenuItem[]`、`trigger`（默认 click）、`disabled`、`@command`；默认插槽为触发元素 | `CcMenuItem = { command,label,icon?,disabled?,divided?,danger?,hint? }`；替代原来的散装 dropdown-item |
| `CcModal` | `el-dialog` | `v-model`（boolean）、`title`、`width`、`alignCenter`（默认 true）、`appendToBody`（默认 true）；全部插槽透传 | 模式弹窗外框 R28、`border:0` + 0.5px elevation；窄屏最大宽度 `calc(100vw - 32px)`；需要彻底销毁内容时传 `destroy-on-close` |
| `CcTooltip` | `el-tooltip` | `content`、`disabled`、`placement`（默认 top）；默认插槽为触发元素 | 提示气泡样式由全局 `.el-popper.is-dark` 统一 |

边界：`el-option`、`el-form` / `el-form-item`、`el-input-number`、`el-switch`、`el-checkbox`、`el-radio-group`、`el-table`、`el-alert`、`el-drawer` 等仍直接使用 Element Plus（已在全局 token 层统一外观）；`ElMessage` / `ElMessageBox` 仍是 Element 服务。后续可以按同样的包装器方法逐步收拢，不在本版一次性重写全部控件。

**具名 UI slots（v0.32.0；v0.34.0 扩展；v0.35.0 信息仪表盘；v0.36.0 概览排版/cleaner 摘要）**：`UiSlotOutlet.vue` 是宿主声明的 `overview.cards` / `overview.banners` / `overview.system` / `plugins.header` list slots 的统一渲染出口，消费既有 `ui/contributions` RPC；插件的 `contributes.slots` 与旧 `overviewCards` 都由它按 `order` 排序、按需 `resolve` 并在无 resolver 时使用 fallback 渲染。渲染类型含 `metric/text/list/progress/info`；`info` 的 `rows` 继续为键值网格（最多 24 行），可选 `dashboard` 由 `UiInfoDashboard.vue` 呈现：语义主色浅底的实时运行时长区（等宽数字 `font-variant-numeric: tabular-nums`、呼吸状态点、每秒本地走时）、三枚 KPI（大号百分比 + 细进度条 + 趋势柱）、磁盘容量条和 2/4 列分组档案；所有颜色/圆角/发丝线来自 `--cc-*` token，支持亮暗主题与 `prefers-reduced-motion`。概览「电脑信息」由独立内置插件 `system-info` 通过 `overview.system` 贡献并占满整行（v0.36 起其下不再重复独立磁盘卡；4 张统计卡宽屏一行，`overview-stats` 在 ≤1200px 降 2 列、≤820px 降 1 列）；`large-files` 2.0 贡献的 metric/list 摘要卡沿用统一卡片网格与文本 token，无状态时返回可读占位而非空白。它只渲染受控声明式卡片，不注入任意 Vue/React 组件；详细契约见 [插件组织评估](plugin-organization-evaluation.md) 与 [插件开发规范 §10.3](plugin-authoring.md)。

## 11. 逐页布局验收（v0.31.0）

- **设置卡片**：`.settings-grid > .cc-card` 在所有断点保持 R20、0.5px 中性发丝线；≤1200px 从 2 列切成 1 列（16px gap）。窄屏不再把卡片圆角降到 R16。
- **模式弹窗**：`.el-dialog` / `CcModal` 固定 R28、`border: 0`、`--cc-elevation-prominent`（0.5px 发丝线 + 柔和投影）；`align-center` 默认开启；600px 视口宽度下仍完整落在视口内，内边距 16px。
- **对齐与间距**：页面根 `.cc-page` 使用统一 `clamp(14px,1.35vw,22px)` 纵向间距；卡片内边距 16–22px（≤820px 14px）；页面标题左信息右操作，≤820px 自动换行；按钮组 gap 10px、行距 8px；表格/下拉/输入的内边距和圆角由同一 token 层约束。
- **窄屏**：≤900px 侧栏自动收为 68px 图标轨（≤560px 为 58px）；≤820px 4/3/2 列网格折为 1 列；≤1100px 顶栏允许换行。`scripts/e2e-layout-audit.mjs` 用 CDP viewport 模拟在 1304、960、600px 三档检查（无横向溢出）；其中 960/600 仅代表 Web 视图/更窄视口——Electron 桌面窗口 `minWidth:1080`，原生窗口不会进入这些宽度，不能把 600px 当成原生窄窗。审计脚本以 `CORDCLEAN_E2E_HIDDEN=1` 在屏外全透明窗口中渲染，结束清空 viewport override，避免可见窗口出现 Emulation 黑区。
- **深浅色**：同一套 `--cc-*` 语义 token 驱动亮/暗；审计在 1304px 与 600px 两档都验证暗色，卡片底色、文字、边框、按钮/弹窗与图标均自动切换，无硬编码色值残留在业务 `.vue`。
- **逐页状态**：overview、clean、plugins、workshop、ai、history、settings 七页在 5 种（主题×宽度）状态 = 35 个页面状态全部通过；另加宽/窄模式弹窗检查。`v0.31.0` 初版布局审计在可见窗口里使用 `Emulation.setDeviceMetricsOverride`，造成右侧/底部未绘制黑块（测试工具假象，非产品 UI 问题）；`v0.31.1` 已改为隐藏窗口并清理 override，详见 [v0.31.1 修正说明](release-notes-v0.31.1.md)。

详细实机记录见 [v0.31.0 验证记录](verification/ui-dsh-components-2026-12-20.md)。

## 12. 已知限制

- v0.31.0 已有 Vue 包装器与声明式 bundle 展示元信息，但仍没有引入 DSH 的 React primitives、CSS Modules、slots/bundle patch 运行时或完整设计 token 包；Element Plus 仍是控件底座。slots / bundle patch 的单独评估见 [插件组织评估](plugin-organization-evaluation.md)。
- 图标是 CordClean 自有几何图形，灵感来自 DSH 的线稿规范；没有照搬 DSH 商标、产品图标库或官方素材。
- 插件品牌图标是可选展示字段，不是签名/可信声明；安装前仍需走清单、源码和权限审阅。
- 没有自动化像素基线/高对比度模式回归；布局审计断言 DOM 几何/圆角/溢出与人工截图复核，不等同于像素级快照测试。
