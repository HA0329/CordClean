# CordClean v0.30.0 发布说明

> 发布日期：2026-12-20 · 主题：**参照 DeepSeek Harness 的视觉基础层与统一图标系统**。本版落实此前 DSH 源码研读后的第 1+2 步：用 `--cc-*` 语义 token 重做扁平、发丝线、克制的界面基础层，并把内联 SVG / emoji 图标收拢成一套 16px 网格、双线重、symbol sprite 的图标系统；同时为 v2 插件包增加可选的 `icon.svg` 品牌图标元数据。不新增 RPC（仍 83）。

## 一、为什么做这一版

上一轮清理电脑后，用户指定按 DSH 的插件化、图标与 UI 风格继续演进 CordClean，并确认先做“第 1+2 步（视觉基础 + 图标系统）”。本版只改界面表达层与插件展示元数据，不动清理执行、安全边界、权限模型或插件运行隔离；CordClean 仍使用自己的 Vue 3 + Element Plus 技术栈，不引入 DSH 的 React 客户端包、Cordis 浏览器客户端运行时或品牌素材。

## 二、Phase 1：DSH 式视觉基础层

- **语义色板**：新增偏蓝中性灰静态色板 `--cc-static-neutral-bluish-*` 与 DeepSeek 蓝 `--cc-static-deepseek-*`；主色亮色为 `rgb(65, 118, 230)`，暗色文本主色提升到 `rgb(122, 170, 255)`，填充按钮继续用 `--cc-primary-fill` 保持白字对比度。
- **亮/暗双主题**：保留 `html.dark` + `localStorage['cordclean.theme']` 切换；暗色画布 `#151517`、分层表面 `#1b1b1c / #232324 / #2c2c2e`、白色 6%–20% 发丝边。Element Plus 的 `--el-color-*`、`--el-bg-color*`、`--el-text-color*`、`--el-border-color*`、`--el-fill-color*`、`--el-box-shadow*`、字体与圆角统一映射到 `--cc-*`，随主题联动。
- **扁平表面**：移除页面径向渐变、卡片/侧栏玻璃渐变、渐变文字、进度条渐变、品牌渐变与彩色光晕；`.cc-card` 改为白色/暗色分层表面 + 0.5px 中性发丝线 + 20px 圆角，无投影。
- **几何**：引入 DSH 圆角阶梯 **4 / 8 / 12 / 16 / 20 / 28px**（`xs/sm/md/lg/xl/panel`）；Element 按钮 H36/R12，小按钮 H28/R8，大按钮 H44/R16；输入/选择 H36/R12；小输入 H28/R8；对话框/消息框 R28；菜单外 R16、项 R8；表格表头 R8；侧栏导航 R12。
- **层级与材质**：新增 `--cc-elevation-panel / prominent / soft`（0.5px 发丝描边画在 `box-shadow` 第一层）；高层级表面 `border: 0` + elevation，避免双描边；下拉/弹层 `backdrop-filter: blur(40px) saturate(150%)`；模态遮罩只压暗不模糊。
- **圆角曲线**：`@supports (corner-shape: superellipse(1.5))` 下全局应用超级椭圆；所有 `50%` / `999px` 正圆与胶囊在自身规则中显式 `corner-shape: round`，保持圆形不变形。
- **排版**：采用 DSH 顺序的系统字体栈（Segoe UI / PingFang SC / Microsoft YaHei），代码字体为 SF Mono / JetBrains Mono / Fira Code / Consolas；正文 14px；功能 CSS 字重统一不超过 500，标题、按钮、强调统一 500。
- **控件覆盖**：全局重设 Element Plus 按钮、输入、文本域、数字输入、选择器下拉、下拉菜单、Tooltip、对话框、消息框、抽屉、表格、标签、警告条、复选框、单选框、开关、分页、进度条、折叠面板、遮罩与滚动条；交互行为仍由 Element Plus 负责。
- **页面清理**：概览/清理/历史/设置/插件/AI/工坊/扫描/清理进行页的渐变、彩色光晕、旧圆角/大阴影、字面量颜色清理为语义 token；概览骨架与工坊/准备骨架改为纯色脉冲，不再使用 shimmer 渐变。

详细 token 与组件映射见 [界面设计系统](ui-design-system.md)。

## 三、Phase 2：统一图标系统

- **单一图形来源**：新增 `packages/ui/src/components/icons/artwork.ts`（`ICON_ARTWORK` 路径唯一来源）、`IconSprite.vue`（文档级隐藏 SVG symbol sprite）、`AppIcon.vue`（唯一渲染器）与 `index.ts`。`App.vue` 只挂载一次 `<IconSprite />`。
- **规格**：16×16 网格；Regular **1 CSS px** / Medium **1.3 CSS px**；路径带 `vector-effect="non-scaling-stroke"`；`stroke="currentColor"`、圆角线帽/连接；默认 16px，不随 viewBox 缩放改变粗细；每个图标生成 `cc-icon-<glyph>-regular` 与 `cc-icon-<glyph>-medium` 两个 symbol。
- **移除旧体系**：删除 `AreaIcon.vue`、`SectionIcon.vue`、`section-icons.ts`；全部模板迁移到 `<AppIcon>`。业务组件不再有内联 `<svg>`、旧图标组件调用或 emoji 图标；图形扩展到 bolt / lock / rocket / code / robot / package / trash / link / files / duplicates / registry / globe / apps / 关闭 / 停止 / 减号 / chevrons 等。
- **任务与内置插件**：`TaskDefinition.icon` 继续兼容字符串；内置清理任务、`rule-pack` 类别与健康体检卡片改为内置图标名（如 `trash`、`link`、`files`、`duplicates`、`folder`、`puzzle`、`registry`、`rocket`、`globe`、`code`、`robot`）；旧任务元数据中的 emoji 经 `resolveIconName()` 兼容映射（如 `🧪 → flask`、`🔗 → link`、`🗑️ → trash`），未知值回退到语义默认值。
- **空态/状态/流程**：历史与隔离区空态/错误态、概览空态/错误态、插件空态/能力警告、设置搜索/保存失败、清理结果/推荐横幅/受保护提示、AI 流程步骤/分析/隐私提示、工坊闸门/静态检查/运行时报告/生成进度与草稿空态，均改用 `AppIcon`，不再显示系统 emoji 字体差异。
- **插件品牌图标（v2 清单可选字段）**：
  - `plugin.json` 可声明顶层 `"icon": "./icon.svg"`，推荐 36×36；支持 `.svg` / `.png` / `.jpg` / `.jpeg` / `.webp`，≤64 KiB。
  - 清单校验：越界/非法相对路径或不支持扩展名为错误；合法路径但文件缺失、不可读、超限只产生 warning（`plugin-icon-unavailable` / `plugin-icon-too-large`），不阻塞插件加载。
  - 宿主 `scanPluginPackages` 解析 `iconPath`，PluginManager 读取为 data URL，`PluginRuntimeInfo.iconDataUrl` / `PluginInfo.iconDataUrl` 暴露给界面；插件卡片左侧 36×36 品牌位优先展示，缺省按类别图标回退，最后回退 `puzzle`。
  - 图标仅作为展示元数据，不是签名/来源证明；UI 用 `<img>` 渲染，不把 SVG 注入宿主 DOM。旧插件无需修改。

## 四、文档、测试与工程更新

- **新增文档**：[界面设计系统](ui-design-system.md)（token/圆角/层级/图标契约/插件品牌图标/验证/限制）；同步更新 [侧边栏与功能区域](ui-navigation.md)、[插件开发规范](plugin-authoring.md)、[v2 插件包规范](plugin-package-v2.md)、[测试设计](test-plan.md)、README 文档索引及自动派生 facts/SDK/文档标记。
- **新增/调整测试**：新增 `tests/ui-icons.test.ts`（6 例）与 `tests/ui-theme.test.ts`（6 例）；`ui-template-integrity` 迁到 `AppIcon` 并扩展检查；`plugin-manifest` 新增 icon 字段校验 2 例；`plugin-package` 新增品牌图标读取 3 例；`plugin-package-manager` 新增启动扫描 → `iconDataUrl`/缺失图标降级 1 例；`shortcuts` / `builtin-a-workers` 的内置任务图标期望由 `🔗` 更新为 `link`。
- **E2E/截图**：`scripts/e2e-ui.mjs` 折叠态图标选择器改为 `.cc-icon`，退出确认框截图等待 350ms 过入场动画；重跑后刷新 `docs/screenshots/ui-*.png`（7 区域、扫描结果、明细抽屉、退出确认、窄轨、暗色、工坊上下文等）。
- **自动派生**：`pnpm version:bump 0.30.0` 重新生成 `docs/project-facts.*`、`project-baseline.generated.json`、`sdk/generated/*`、`packages/shared/src/sdk-generated.ts`、12 个内置 worker 产物与 113 处文档 token（16 个当前口径文档）。

## 五、验证

- `pnpm typecheck`、`pnpm typecheck:ui`：通过；
- `pnpm verify:checks`：通过（facts 151 文件 / 1238 用例；docs 23 个文件；113 处标记 / 16 个当前口径文档；SDK 45 知识分块 / 45 公开类型 / 83 RPC；12 内置 worker 与源码一致；ui:layout:check 9 个页面通过）；
- 全量 Vitest（最终复核见 [验证记录](verification/ui-dsh-style-2026-12-20.md)）：150 个测试文件通过，**1229 passed / 5 skipped（1234）**；
- `pnpm build`：通过（UI Vite 构建 + helper + 12 内置 worker + Electron 桌面主进程/preload/工坊运行时子进程）；
- Electron E2E（`node scripts/e2e-ui.mjs`）：通过——7 个页面渲染、退出确认 420px、外部 v2 插件 os-sandbox 运行与侧栏入口、工程上下文 `complete`、真实扫描 363 项 / 161.7 MB、维护计划预览、分组↔明细→分组恢复、暗色切换、侧栏 68↔232 折叠/展开、Ctrl+K 搜索与 Alt+2 快捷键；无 JS 异常；
- 亮/暗主题与退出确认、扫描结果、明细抽屉、窄轨截图完成目视复核（详见验证记录）。

## 六、兼容性与升级

- **无新 RPC**（83）、无新增权限服务、无清理/沙箱行为变更；外部 v2 插件不声明 `icon` 照常运行。
- **插件 API 兼容**：`TaskDefinition.icon` / `TaskDescriptor.icon` 仍为可选字符串；旧 emoji 值自动映射；`client.nav.icon` 白名单不变（`puzzle/home/broom/flask/sparkles/clock/gear/scan`）。
- **UI 内部 API**：旧 `AreaIcon.vue` / `SectionIcon.vue` / `section-icons.ts` 为宿主内部组件，不对外导出；若外部脚本曾直接引用它们需改 `AppIcon`。
- **视觉变化**：页面整体从淡蓝渐变/玻璃卡片切换为冷灰扁平 + 发丝线 + 蓝色强调；这是本版目标变化，非故障。暗色偏好、导航折叠偏好和已有设置数据保持兼容。
- **图标元数据**：v2 包新增 `icon` 可选字段；已安装插件如要显示品牌图标需更新 `plugin.json` 并重新安装/重启扫描包目录；不更新不会被强制。

## 七、已知限制与后续

- 这是“视觉基础层 + 图标系统”，尚未引入 DSH 的 React primitives、CSS Modules、slots/bundle patch 或插件声明式 UI 运行时；Element Plus 仍是控件底座。
- 所有图标是 CordClean 自有几何图形（遵循 DSH 线稿规范但不使用其商标/官方素材）；图标替换目前通过源码 `ICON_ARTWORK` 完成，尚无运行时主题按 symbol id 替换的 API。
- 插件 iframe 页面是插件自己的样式，不在宿主主题控制范围；插件品牌图标渲染为 `<img>`，不保证第三方 SVG 的视觉质量或可读性，也不构成可信来源声明。
- `corner-shape: superellipse(1.5)` 依赖较新的 Chromium/Electron，不支持时回退普通圆角；100% 缩放下 0.5px 发丝线可能被吸附为 1 个设备像素，属正常渲染。
- 无自动化像素快照/视觉回归；E2E 只覆盖页面渲染、交互与无 JS 异常，视觉依赖截图目视复核。全屏高对比度/强制颜色模式未单独验收。

下一步（Phase 3/4）可评估：Vue 组件包装器统一到 DSH 几何、更多自定义控件替换 Element 表单样式、插件元数据（icon/locale/detail/order）只读发现，以及更深入的 slots/服务 seam 设计；不在本版范围。
