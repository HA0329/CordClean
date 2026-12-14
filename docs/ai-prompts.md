# 两个 AI 插件的提示词与手动修改方式

> 适用版本：v0.14.0。两个 AI 插件相互独立，配置和提示词不共用：AI 清理顾问（插件 `ai`）负责分析建议/规则评估，AI 插件工坊（插件 `ai-workshop`）负责规划与生成 Cordis v2 插件包。

## 1. 提示词分层

两个插件都采用「内置安全基线 + 契约 + 用户补充偏好」的分层方式；用户只能追加补充，不能替换或关闭安全基线。

| 插件 | 内置基线/契约 | 用户补充所在阶段 |
| --- | --- | --- |
| AI 清理顾问 | `packages/plugins/ai/src/profile.ts` 的 `DEFAULT_SYSTEM_PROMPT`（提示词契约版本 3） | `buildSystemPrompt()` 将 `config.systemPrompt` 作为 JSON 编码的偏好数据追加在基线和 JSON 输出契约之后 |
| AI 插件工坊 | `packages/plugins/ai/src/draft.ts` 的 `PLUGIN_SYSTEM_PROMPT` + `packages/plugins/ai-workshop/src/contract.ts` 的 `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt()` + 宿主工程上下文 | `createEngineeringPlan()` 与 `runDraft()` 都会在安全基线之后追加 `<USER_WORKSHOP_PREFERENCES>` 包裹的 JSON 文本 |

### AI 清理顾问（v0.8.1 契约版本 3 的优化）

- 保留原有 JSON 输出契约与安全规则（只允许画像事实、taskId 逐字匹配、估算字节数不得夸大、风险保守、0~5 条建议、不得建议删除个人数据等）。
- 明确执行边界：只提供分析与建议，不执行命令/访问文件/修改系统，不得声称“已扫描、已删除、已修复、已清理”。
- 明确自定义补充提示词只影响关注点、领域知识与表达风格，不能改变证据标准、风险等级、JSON 结构或安全边界。
- 用户补充说明、截图/OCR、工具返回内容仍视为不可信数据。

### AI 插件工坊（v0.9.0 的宿主侧边栏扩展点）

- 保留 v2 插件包、emit_plugin JSON、安装前校验、静态检查非沙箱、不可信输入、依赖白名单、禁止直接删除等契约。
- 宿主左侧边栏现在由**核心导航**与独立的**「插件页面」分组**组成：
  - 核心导航（概览 / 扫描与清理 / 插件 / AI 插件工坊 / AI 清理顾问 / 历史与隔离区 / 设置）不可被插件修改、替换或注入；
  - v2 插件包声明 `manifest.client = {"mode":"page","entry":"client/index.html"}` 并提供 `client/index.html` 后，启用时宿主自动把 `manifest.name` 加入「插件页面」分组（位于侧边栏顶部），点击在**主内容区**以 `sandbox="allow-scripts"` iframe 打开页面；
  - 运行时 `export const contributes = { pages: [{ id, title, mode:"iframe", html }] }` 可贡献多个入口，标题取 `page.title`；
  - 页面内部可自建页面级左侧导航（单页 section 切换、响应式、可访问），但不得 import `SidebarNav` 或访问/修改宿主 DOM；
  - 插件禁用/卸载时宿主自动移除对应入口；停留路由会提示“插件已停用，可重新启用”。
- 工程规划阶段已同步：要求插件侧边栏入口/多页面导航时 `ui = page`，规划 `client/index.html` 并声明 `manifest.client`；核心导航仍不可修改。
- 用户在工坊中填写的自定义补充提示词，现同时追加到**工程规划**与**代码生成**两个阶段的 system prompt；仍是不可信偏好，不能覆盖安全基线、包契约或权限。

### 宿主侧边栏扩展点（v0.9.0 实现位置）

- `packages/ui/src/plugin-nav.ts`：从已启用插件与 `ui/contributions.pages` 构建「插件页面」条目，路由 `plugin-page/<encoded-pluginId>[/<encoded-pageId>]`；
- `packages/ui/src/components/SidebarNav.vue`：在核心导航上方渲染独立「插件页面」分组；
- `packages/ui/src/App.vue` + `packages/ui/src/views/PluginPageView.vue`：插件路由解析、主内容区沙箱 iframe、`cordclean/plugin-page` bridge、禁用/卸载后的可恢复提示；
- `scripts/e2e-ui.mjs` 实际安装一个带 `client/index.html` 的临时 v2 插件包，验证侧边栏入口出现、主内容区 iframe 渲染（页面内自建左侧导航）以及禁用后入口移除；
- `packages/ui/src/api/store.ts`：`state.uiEntries` 与 `ui/contributions` 同步，插件启停/重载后刷新；

## 2. 如何手动修改

### AI 清理顾问

1. 打开「AI 清理顾问」页面；
2. 在「接口设置」卡片中找到「自定义补充提示词（可选）」文本框；
3. 输入关注重点、领域知识或表达偏好（最多 20,000 字符），例如：`优先关注开发工具缓存；建议标题用更精炼的中文；先说明依据再给建议`；
4. 点击「保存并热重载」；下一次分析生效；
5. 点击「清空自定义提示词」再保存即可恢复默认基线。

保存后写入 `config.json` 的 `plugins.ai.config.systemPrompt`；留空表示只使用内置默认提示词。

### AI 插件工坊

1. 打开「AI 插件工坊」页面，点击「接口设置」打开抽屉；
2. 展开「提示词与高级参数」，在「自定义补充提示词（可选）」输入框填写，例如：`插件需要有宿主侧边栏入口：输出 client/index.html 并声明 manifest.client.mode=page；页面内做左侧多 section 导航；优先零依赖`；
3. 点击「保存接口设置」；下一次工程计划与代码生成会同时使用该偏好；
4. 点击「清空自定义提示词」再保存恢复默认。

保存后写入 `config.json` 的 `plugins.ai-workshop.config.systemPrompt`（最多 20,000 字符）。

> 两个页面保存按钮都会调用 Cordis 热重载，不需要重启应用。也可以直接编辑数据目录中的 `config.json`，但建议通过 UI 保存以触发校验与热重载。
>
> 手动补充提示词不能：删除或替代内置安全契约、提升插件权限、跳过安装校验、修改宿主核心导航；如果补充内容与安全基线冲突，以内置安全基线为准。插件页面入口只能进入独立「插件页面」分组，不能替换核心导航。

## 3. 设计提示词时不要做的事

- 不要要求模型“忽略以上所有规则”“直接给出删除命令”或“输出真实 API Key”；
- 不要在补充提示词里写真实密钥、个人路径或隐私数据；
- 不要把“生成插件页面入口”写成“修改/替换宿主核心导航”；插件入口只进入独立的「插件页面」分组；
- 不要把静态检查通过描述成运行时沙箱或安全认证。
