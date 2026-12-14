# CordClean v0.9.0 发布说明

> 发布日期：2026-12-14  
> 主题：**补齐宿主左侧边栏的插件页面扩展点——从“插件只能提供业务逻辑”到“插件页面是一等导航参与者”**

## 一、问题与根因：架构缺口，不是 AI 工坊单独的问题

用户反馈：“插件工坊能造出有左侧边栏的插件吗？”此前回答是宿主主侧边栏不可扩展。这是真实的架构缺口：

- **业务逻辑层已经插件化**：清理任务、UI 卡片、状态项、命令、设置、事件、v2 插件包与生命周期都通过契约扩展。
- **壳层导航仍是静态硬编码**：`navigation.ts` 的 `NAV_AREAS` 与 `App.vue` 的 `views` 只认识 7 个核心页面；插件 `pages` 只能在「插件」页的弹窗里打开，不能成为宿主导航的一等入口。
- **AI 插件工坊只是如实描述了宿主限制**：旧提示词只能告诉模型“宿主主侧边栏不可扩展，请做页面内导航”。真正需要改的是宿主扩展点，而不是让工坊“假装能生成”。

v0.9.0 同时改造三层：

1. **宿主导航架构**：新增独立「插件页面」分组与插件页面路由/主内容区宿主；
2. **运行时状态**：`ui/contributions` 与插件启停/重载同步；
3. **AI 插件工坊提示词**：明确教模型如何生成带 `client.mode=page` 的插件获取宿主侧边栏入口，并保持核心导航不可被插件篡改。

## 二、宿主侧边栏新能力

### 1. 插件页面自动进入宿主左侧边栏

启用插件后，入口自动显示在侧边栏顶部独立的 **「插件页面」** 分组：

| 来源 | 触发条件 | 入口标题 |
| --- | --- | --- |
| v2 插件包 `client.mode=page` | `manifest.client = {"mode":"page","entry":"client/index.html"}` 且插件启用 | `manifest.name` |
| 运行时 UI 贡献 `contributes.pages[]` | `export const contributes = { pages: [{ id, title, mode:"iframe", html }] }` | `page.title` |

- 点击入口在**主内容区**打开页面（不是弹窗）；路由为 `#plugin-page/<encoded-pluginId>[/<encodedPageId>]`；
- 支持 hash 深链接、刷新恢复、浏览器前进/后退与 `document.title` 更新；
- 插件禁用/卸载后入口自动移除；停留路由会显示“插件已停用，重新启用后可再次打开”的可恢复提示；
- 插件页面仍运行在 `sandbox="allow-scripts"` iframe 中，支持 `cordclean/plugin-page` postMessage bridge，不注入宿主 DOM；
- 插件可在自己的页面内部实现页面级左侧导航/多 section 布局（见 E2E 演示插件截图），但**不能修改或替换宿主核心导航**（概览 / 扫描与清理 / 插件 / AI 插件工坊 / AI 清理顾问 / 历史与隔离区 / 设置）。

### 2. 新增/修改的关键文件

| 文件 | 作用 |
| --- | --- |
| `packages/ui/src/plugin-nav.ts` | 纯函数：从已启用插件与 `uiEntries` 构建插件页面条目；路由编解码/校验；页面标题解析 |
| `packages/ui/src/views/PluginPageView.vue` | 主内容区插件页面宿主：package client URL / 运行时 iframe HTML、加载/错误/停用状态、postMessage bridge |
| `packages/ui/src/components/SidebarNav.vue` | 在核心导航上方动态渲染「插件页面」分组；插件路由时不高亮任何核心导航 |
| `packages/ui/src/App.vue` | 支持插件页面路由的初始化、hash 监听、导航、标题与 `lastPage` 回退 |
| `packages/ui/src/api/store.ts` | `UiState.uiEntries`；初始化与 `refreshPlugins()` 同步 `ui/contributions`；新增 `refreshUiContributions()` |
| `scripts/e2e-ui.mjs` | 临时 v2 插件包安装→宿主导航入口→iframe 主内容区→禁用后入口移除的完整 E2E |

### 3. 提示词与文档同步

- `PLUGIN_SYSTEM_PROMPT` / `WORKSHOP_PACKAGE_CONTRACT` / `buildWorkshopProfilePrompt` / 工程规划提示词 / 工坊设置抽屉说明：更新为“宿主支持插件页面入口，自动进入「插件页面」分组，核心导航不可修改”；
- `docs/ai-prompts.md` 更新为 v0.9.0 能力说明，并保留两个 AI 插件自定义提示词的手动编辑方式；
- `docs/plugin-package-v2.md` 增加宿主侧边栏入口与 iframe 宿主行为说明。

### 4. AI 顾问/工坊提示词手动编辑（延续 v0.8.1）

- AI 清理顾问：「接口设置」→「自定义补充提示词（可选）」；
- AI 插件工坊：「接口设置」→「提示词与高级参数」→「自定义补充提示词（可选）」；
- 都可输入最多 20,000 字、清空重置、保存热重载；只能追加补充偏好，不能覆盖安全基线/包契约或修改核心导航。

## 三、兼容性与边界

- **向后兼容**：不改变既有 RPC、设置结构、清理任务和 v2 清单 apiVersion=2；未声明 `client.mode=page` 的插件行为不变；
- **新能力**：已有/新建的 v2 插件包只要声明 `client.mode=page` 并包含 `client/index.html`，启用后即自动获得宿主侧边栏入口，无需改入口代码；
- **安全边界**：
  - 核心导航不可由插件注册、修改、替换或注入；
  - 插件页面与宿主之间保持 iframe sandbox + postMessage 协议边界，不访问宿主 DOM；
  - 页面加载地址仍经过宿主 `plugins/client-url` 与插件包静态资源校验；
  - 插件禁用/卸载会移除页面入口；停留在插件页时给出可恢复提示；
- **限制**：本轮仅支持页面级入口（标题取 manifest.name / page.title），暂不支持插件自定义侧边栏图标、排序或替换核心区域；不支持多个 v2 `client.mode=page` 页面（可用运行时 `contributes.pages[]` 多页面）。插件原生代码仍以宿主用户权限运行，不是 OS 沙箱。

## 四、验证

| 项目 | 结果 |
| --- | --- |
| `plugin-nav` 纯函数回归 | 4 用例通过（v2 client 页面、运行时 pages、编码/非法路由、标题） |
| 提示词/契约/UI 模板定向测试 | `ai-hardening`、`ai-workshop-contract`、`ui-template-integrity`、`plugin-nav`：74 用例通过 |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 知识分块 / 82 RPC） |
| `pnpm plugins:check` / `pnpm docs:check` | 通过 |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面正常；安装临时 v2 插件包「侧边栏演示插件」→ 宿主侧边栏顶部「插件页面」分组出现入口 → 主内容区 `sandbox="allow-scripts"` iframe 加载（页面内自建左侧导航）→ 禁用后入口自动移除并显示停用提示；项目版本 0.9.0；扫描全链路通过，无 JS 异常 |
| 全量串行测试 | **132 文件：1123 通过 / 5 平台跳过（合计 1128 个执行用例）** |
| 事实表 | **133 文件 / 1132 用例 / 395 规则**（额外包含生成器配置的 4 个用例） |

## 五、后续方向

- 将核心导航以外的一等页面继续统一到插件贡献契约；为 `contributes.pages` 增加显式 icon/order/权限字段；
- 插件运行时代理（Worker 优先、fs/network/subprocess 实际拦截）与插件 testkit；
- 本地签名包/发布者信任、升级权限 diff、声明式规则 schema 与增量扫描。
