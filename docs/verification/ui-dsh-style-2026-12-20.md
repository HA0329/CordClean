# 验证记录：v0.30.0 DSH 风格视觉基础层 + 图标系统

> 日期：2026-12-20 · 版本：0.30.0 · 范围：Phase 1 语义视觉基础层、Phase 2 统一 SVG 图标系统、v2 插件品牌图标展示元数据。  
> 关联：[发布说明](../release-notes-v0.30.0.md)、[界面设计系统](../ui-design-system.md)。

## 1. 环境与范围

- Windows 本机、Electron 38、Node 24.24.0；Electron E2E 使用独立临时 `CORDCLEAN_DATA`，不触碰用户正式数据。
- 本版只改 UI 风格、图标、插件展示字段与相关测试/文档；未改清理引擎、路径策略、OS 沙箱 ACL/Job、网络/读取边界或 RPC 方法。
- RPC 数仍 **83**，内置插件仍 **12**、清理任务仍 **38**、规则数仍 **395**。

## 2. 自动化验证结果

### 2.1 类型与静态门禁

| 命令 | 结果 |
|---|---|
| `pnpm typecheck` | 通过（tsc 无错误） |
| `pnpm typecheck:ui` | 通过（vue-tsc 无错误） |
| `pnpm verify:checks` | 通过 |
| `pnpm ui:layout:check` | 通过（9 个页面的响应式规则与 style 结构） |
| `pnpm facts:check` | 通过：12 插件 / 38 任务 / 83 RPC / 151 文件 / 1238 用例 / 395 规则 |
| `pnpm docs:check` | 通过（23 个文件） |
| `pnpm docs:sync:check` | 通过（113 处标记 / 16 个当前口径文档） |
| `pnpm sdk:check` + `pnpm test:sdk` | 通过（45 知识分块 / 45 公开类型 / 83 RPC；SDK 测试 24/24） |
| `pnpm plugins:check` + `pnpm product:baseline:check` | 通过（12 个内置插件与 12 个 worker 产物与源码一致） |

### 2.2 专项测试

- `tests/ui-icons.test.ts`：**6/6**；
- `tests/ui-theme.test.ts`：**6/6**；
- `tests/ui-template-integrity.test.ts`：**16/16**；
- `tests/plugin-manifest.test.ts`：**25/25**；
- `tests/plugin-package.test.ts`：**11/11**；
- `tests/plugin-package-manager.test.ts`：**6/6**；
- 专项合计 **70/70**（含旧测试与新增 18 例）。

新增覆盖点：

1. 图标仓库 16×16 网格、Regular 1/Medium 1.3（含映射函数）、语义集合与兼容映射；
2. `App.vue` 只安装一个 sprite；`IconSprite` 双线重 symbol；`AppIcon` 只输出 `<use>`；
3. 业务组件无内联 `<svg>`、无旧 `AreaIcon/SectionIcon` 引用；
4. UI 模板/脚本无散落 emoji（含 U+2300–23FF 的 ⏳/⏹/⌄ 等符号区）；
5. 亮暗 token、圆角 4/8/12/16/20/28、0.5px elevation、`border:0` + shadow、blur 40px 菜单、无模糊遮罩、superellipse 与 round 配对；
6. 系统/代码字体栈与功能 CSS 字重 ≤500；
7. 全局/组件无 `linear-gradient`/`radial-gradient`，`.vue` 无 `#hex`/`rgba()` 颜色字面量；
8. Element Plus 语义映射、按钮/对话框几何；
9. 清单 `icon` 合法相对路径（含 `./icon.svg`）归一化与非法路径/扩展名拒绝；
10. 图标文件缺失只 warning、超 64KiB 读取诊断失败、合法 SVG 读取为 data URL；
11. PluginManager 启动扫描后暴露 `iconDataUrl`，缺失图标不阻止插件加载。

### 2.3 全量测试

命令：`pnpm exec vitest run`（在主 `pnpm test` 构建之后复核，避免把一次 pretest 构建算作测试）。

结果：**150 个测试文件全部通过；1229 passed / 5 skipped（1234 executed）**。  
（`pnpm facts` 口径为 151 个文件 / 1238 个用例，包含单独 `vitest.sdk.config.ts` 的 1 文件 4 用例；两套口径差异沿用仓库既有约定。）

首次运行全量测试发现 2 个旧断言仍期望 `broken-shortcuts` 的图标为 `🔗`：`tests/builtin-a-workers.test.ts`、`tests/shortcuts.test.ts`。本版已将内置任务图标改为内置符号名 `link`，同步更新这两个期望后重跑全量通过；没有改动被测行为。

### 2.4 构建

`pnpm build` 通过：

- UI Vite：`dist/assets/index-*.css` 约 493.5 kB（gzip 68.9 kB），JS 约 1,485.5 kB（gzip 482.9 kB）；
- `os-sandbox-launcher.exe` 20,480 bytes；
- 12 个内置 worker 全部生成并打包到 Electron dist；
- Electron 桌面主进程、preload、工坊运行时子进程构建完成。

### 2.5 Electron E2E

命令：`node scripts/e2e-ui.mjs`（最终结果以本轮最后一次运行输出为准）。

通过项：

- 7 个页面（系统体检、扫描与清理、插件、AI 插件工坊、AI 清理顾问、历史与隔离区、设置）依次渲染，无 `console.error` / 页面异常；
- 退出确认框宽度 **420px**、标题与按钮正确；
- 临时 v2 外部 widget 插件安装并进入 os-sandbox，`runtime=os-sandbox`、`status=active`；宿主侧栏「插件页面」入口出现，点击后 iframe 为 `sandbox="allow-scripts"`，禁用后入口移除且页面显示停用提示；
- 工坊启用后工程上下文检查返回 `complete`（修复版 SDK 与项目版本 0.30.0 匹配）；
- 真实扫描：363 项可清理，161.7 MB；6 个任务；默认推荐 45 项 144.8 MB；维护计划预览包含操作数/预计释放/处理方式/恢复性（随临时环境/系统缓存变化，数量每次可能不同）；
- 分组 6 行 → 明细本页 100 行 → 详情抽屉 → 返回分组仍为 6 行；
- AI 顾问插件启用后接口设置表单渲染；
- 主题 light→dark→light 切换；截取暗色页面（`ui-theme-dark.png`）；
- 侧栏折叠到 **68px**，图标 7 个、文字标签 0；展开到 **232px**，标签 7 个；
- Ctrl+K 聚焦搜索、过滤后 2 项 vs 清空 7 项、Alt+2 跳 `#clean`。

注：首次重跑时工程上下文检查等待超时，定位为 `packages/shared` 新字段/源码变化后 SDK 基线尚未重新生成（状态为 stale），并非 UI 回归；执行 `pnpm version:bump 0.30.0` 自动重生成 SDK 后检查通过。随后因退出确认截图在入场动画中间帧而把截图前等待补到 350ms；最终重跑通过。

## 3. 截图目视复核

截图为 1304×841 的 Electron 渲染结果（亮色 7 个区域、扫描结果、明细抽屉、退出确认框、窄轨、暗色、工坊上下文、AI 启用/配置等）：

- **亮色**：顶部 pill 为透明底 + 发丝描边，左侧栏 `#f9fafb` 与内容灰画布有克制区分；卡片为白底 20px 圆角 + 0.5px 边，无渐变/光晕；按钮/输入/下拉/表格/标签的蓝、圆角与高度一致；导航项激活为浅蓝填充、无左侧色条；任务卡 32px 图标框使用 16px 网格线稿。
- **暗色**：页面、卡片、侧栏、按钮、输入、标签、图标均随 `html.dark` 切换；发丝线为白色低透明度；主按钮保持蓝底白字，链接/图标主色更亮，未见旧的纯白卡片残留。
- **退出确认框**：等待入场动画后为白色 R28 圆角、0 边框、elevation 柔光 + 0.5px 描边，宽 420px；遮罩只压暗不模糊。
- **扫描结果/明细**：推荐横幅为平面卡片 + 蓝色图标框，无渐变横幅；进度条为单色蓝；底部悬浮栏使用 elevation，双按钮/筛选/标签层级清楚。
- **工坊/AI/设置**：工坊步骤条、校验闸门/空态由线稿 AppIcon 替代 emoji；AI 隐私说明/告警保持语义色；设置搜索框、输入、数字输入、单选按钮、开关、保存/危险按钮统一几何与发丝线。
- **窄轨**：68px 只保留品牌徽记与 7 个图标，无文字残留；可键盘/鼠标点击进入。

## 4. 兼容性与残余观察

- 无 RPC/权限/沙箱/清理行为变更；外部 v2 插件不声明 `icon` 时不受影响。
- `TaskDefinition.icon` 仍接受任意字符串；旧 emoji 走兼容映射；内置任务现在返回内置符号名（如 `link`），依赖旧 emoji 的宿主内部测试已同步。
- 旧 UI 组件 `AreaIcon.vue` / `SectionIcon.vue` / `section-icons.ts` 已删除；它们是宿主内部实现，不在共享插件 API 中。
- 0.5px 发丝线在 Windows 100% 缩放下会被 Chromium 吸附为 1 个设备像素；E2E 截图符合预期。
- 无自动像素回归；暗色/亮色只做了 Electron 实机截图目视复核。插件 iframe 内页保持插件自身样式，不随宿主主题变化。
- 未运行与本次无关的 `pnpm bench` / `bench:logging` / 真实 AI 模型在线调用；本轮不涉及性能/AI 接口改动。

## 5. 结论

本版完成 Phase 1 与 Phase 2 的验收：双主题语义视觉基础层、Element Plus 一致化、扁平/发丝线/圆角/elevation 规范、统一 16px 双线重 symbol sprite、业务无内联 SVG/emoji、插件品牌图标可选元数据均有自动化与实机验证。Phase 3/4 的更深插件化与组件替换不在本版范围。
