# CordClean v0.10.0 发布说明

> 发布日期：2026-12-14  
> 主题：**壳层自托管（Shell Self-hosted）——向“所有东西都插件化”的终极状态推进的结构性一步**

v0.10.0 不是宣称所有代码都变成了外部插件，而是把**壳层本身**也收拢到与插件相同的贡献模型：

- 之前插件化只做到业务逻辑；核心页面元数据与视图仍散落在 `navigation.ts` / `App.vue` / `SidebarNav.vue`，属于“半插件化”；
- 现在内置核心页面本身也作为一份 **core-shell 贡献**（内置壳层插件），与插件页面一起进入统一的 shell contribution 组合模型；
- 同时保留可信核心边界：核心页面仍由宿主可信 Vue 组件实现，不从外部包加载；插件页面仍只能追加独立「插件页面」分组，不能修改核心导航；
- 按要求，**签名包 / 发布者信任 / 插件市场本轮不做**。

## 一、架构改造

### 1. 核心页面元数据 → `shell/core-pages.ts`

- 原 `navigation.ts` 中的 `NAV_GROUPS` / `NAV_AREAS` 迁到 `packages/ui/src/shell/core-pages.ts`，作为内置 core-shell 的纯数据贡献（6 个分组 / 7 个页面：概览、扫描与清理、插件、AI 插件工坊、AI 清理顾问、历史与隔离区、设置）。
- `navigation.ts` 仅 re-export `NAV_GROUPS / NAV_AREAS`，原有纯函数 API 与测试完全兼容（hash、别名、快捷键、偏好序列化不变）。
- 数据文件不含 Vue 组件，可被 Node 单测直接引用；`navigation.ts` 不反向依赖组件，避免循环与测试环境问题。

### 2. 视图绑定 → `shell/core-shell.ts`（内置 core-shell 插件贡献）

- `CORE_SHELL_VIEWS` / `resolveCoreShellView()` 统一提供核心页面组件映射（含 `cleaning` / `scanning` 瞬态视图）。
- `App.vue` 删除本地静态 `views: Record<string, any>` 表，改为 `resolveCoreShellView(state.page)`；插件路由仍由 `PluginPageView` 解析。
- `CORE_SHELL_PLUGIN` 元数据把 groups / pages / views 归为同一份内置贡献，后续迁移或替换核心页面时有清晰单点。

### 3. 统一组合模型 → `shell/compose-shell.ts`

- `composeShellNavigation(coreGroups, coreAreas, pluginEntries)`：
  - 插件页面分组固定在顶部（`id: plugin-pages`，不可折叠）；
  - 核心分组按 core-shell 顺序排列；
  - 统一输出 `ShellGroupView / ShellAreaView`（含 icon / keywords / description / route / source）。
- `filterShellGroups()`：搜索时同时过滤核心页面与插件页面，空分组自动省略；
- `flattenShellAreas()`：供键盘 Enter 选择与空状态判断使用。
- `SidebarNav.vue`：彻底移除分别硬编码的核心循环与插件循环，只渲染 `filteredGroups`；核心与插件共用选中态、键盘焦点、徽标、搜索路径。
  - 插件页面分组仍置顶，并带「插件」徽标；
  - 核心页面徽标（清理中/异常/隔离区/AI 未配置）与 Alt+1..7 快捷键保持不变；
  - 插件路由激活时不高亮任何核心页面。

### 4. 插件页面（v0.9.0 能力保持）

- v2 插件包 `manifest.client.mode=page` 或运行时 `contributes.pages[]` 自动进入「插件页面」分组；
- 主内容区 `sandbox="allow-scripts"` iframe、postMessage bridge、插件禁用/卸载后入口自动移除；
- 插件页面与核心页面在统一模型中并列，但核心页面不会被插件替换。

## 二、这算不算“所有东西都插件化”的终极状态？

更准确地说：**这是宿主壳层的自托管化，不是把内核也交给不可信插件。**

已经达到的结构：

| 层 | 状态 |
| --- | --- |
| 清理任务/UI 卡片/状态/命令/设置/事件 | 插件贡献（已有） |
| 左侧边栏导航（核心 + 插件页面） | 统一由 shell contribution 组合（本轮） |
| 核心页面元数据/视图绑定 | 内置 core-shell 贡献（本轮） |
| 插件页面入口/宿主渲染/生命周期 | 插件贡献，独立分组（v0.9.0） |

仍需诚实保留的边界：

- 核心页面组件仍是宿主可信代码，不是从外部 npm 包动态加载的“外部核心页插件”。把核心页变成可远程下载/替换是供应链与安全风险，本轮不做；
- Cordis 内核、安全链、持久化、系统适配、AI 服务仍由宿主服务提供，属于“不可插件化的可信基座”；
- 插件原生代码仍以宿主用户权限运行，Manifest 权限仍是审阅/声明层，不是 OS 沙箱；
- 签名包、发布者信任、插件市场按要求暂缓，不在 v0.10.0 范围；
- 插件页面入口的图标/排序/权限配置暂未开放（固定置顶分组，标题取 manifest.name / page.title）。

## 三、验证

| 项目 | 结果 |
| --- | --- |
| `tests/shell-composition.test.ts` | 3 用例通过（核心贡献完整性、插件分组置顶、搜索过滤） |
| `tests/ui-navigation.test.ts` / `tests/plugin-nav.test.ts` / `tests/ui-template-integrity.test.ts` | 通过（含 App/Sidebar 不再硬编码视图与分组的断言） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 知识分块 / 82 RPC，项目版本 0.10.0） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面正常；临时 v2 插件包「侧边栏演示插件」→ 宿主侧边栏入口 → 主内容区沙箱 iframe（页面内自建左侧导航）→ 禁用后入口移除并显示停用提示；项目版本 0.10.0；扫描全链路通过，无 JS 异常 |
| 全量串行测试 | **133 文件：1127 通过 / 5 平台跳过（合计 1132 个执行用例）** |
| 事实表 | **134 文件 / 1136 用例 / 395 规则**（额外包含生成器配置的 4 个用例） |
| `pnpm test:sdk` | 4 文件 / 24 用例通过 |

## 四、兼容性与升级

- 版本为 **0.10.0**（而非 1.0.0）：现有 v2 插件包普遍声明 `engines.cordclean = ">=0.5.0 <1.0.0"` 一类范围；直接升到 1.0.0 会让既有插件包因 semver 上限被拒绝加载，因此本轮采用兼容的 minor 号 0.10.0，保留 `<1.0.0` 范围兼容。真正进入 1.x 前需要准备插件 `engines` 范围迁移与兼容策略；
- 设置 schema、清理任务、RPC、v2 插件包协议与 `apiVersion=2` 不变；
- 旧 `navigation.ts` 导出保持兼容；核心页面顺序、Alt+1..7、搜索与折叠偏好保持原行为；
- 插件包不需要修改：已声明 `client.mode=page` 的 v2 包与运行时 `contributes.pages[]` 自动复用统一模型。

## 五、后续（不做签名包/市场）

- 运行时插件能力代理（Worker 优先、fs/network/subprocess 实际拦截）与插件 testkit；
- 插件页面入口的 icon / order / 权限元数据；
- 声明式规则 schema 版本化与增量扫描索引；
- 核心页进一步拆分为可选内置 bundle（仍保持宿主签名/可信来源，不作为远程市场包）。
