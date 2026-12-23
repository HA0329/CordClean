# 两个 AI 插件的提示词与手动修改方式

> 适用版本：<!--cc:releaseTag-->v0.36.2.5<!--/cc:releaseTag-->。两个 AI 插件相互独立，配置和提示词不共用：AI 清理顾问（插件 `ai`）负责分析建议/规则评估，AI 插件工坊（插件 `ai-workshop`）负责规划与生成 Cordis v2 插件包。
> 当前整体基线（安全边界、已完成/未完成项）见 [current-baseline.md](current-baseline.md)；插件包规范见 [plugin-package-v2.md](plugin-package-v2.md)。
> 当前 AI 双插件总览（职责/配置/知识/能力边界/最新验证）见 [ai-plugins-overview.md](ai-plugins-overview.md)；本文专注提示词分层、修改方式与逐版本变化。

## 1. 提示词分层

两个插件都采用「内置安全基线 + 契约 + 用户补充偏好」的分层方式；用户只能追加补充，不能替换或关闭安全基线。

| 插件 | 内置基线/契约 | 用户补充所在阶段 |
| --- | --- | --- |
| AI 清理顾问 | `packages/plugins/ai/src/profile.ts` 的 `DEFAULT_SYSTEM_PROMPT`（**提示词契约版本：5**；版本/规则 schema 由 `PROJECT_BASELINE` 与 `CURRENT_RULE_SCHEMA_VERSION` 自动派生） | `buildSystemPrompt()` 将 `config.systemPrompt` 作为 JSON 编码的偏好数据追加在基线和 JSON 输出契约之后 |
| AI 插件工坊 | `packages/plugins/ai/src/draft.ts` 的 `PLUGIN_SYSTEM_PROMPT` + `packages/plugins/ai-workshop/src/contract.ts` 的 `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt()`（`packages/shared/src/ai-workshop.ts`）+ 宿主工程上下文（`projectBaseline.asOf` 由 `PROJECT_BASELINE.asOf` 自动派生） | `createEngineeringPlan()` 与 `runDraft()` 都会在安全基线之后追加 `<USER_WORKSHOP_PREFERENCES>` 包裹的 JSON 文本 |

### 1.1 AI 清理顾问（v0.17.0 契约版本 5，自动派生基线）

- 保留 v0.8.1 契约 v3 的 JSON 输出契约与安全规则：只允许画像事实、taskId 逐字匹配、估算字节数不得夸大、风险保守、0~5 条建议、不得建议删除个人数据等。
- 明确执行边界：只提供分析与建议，不执行命令/访问文件/修改系统，不得声称“已扫描、已删除、已修复、已清理”。
- 自定义补充提示词只影响关注点、领域知识与表达风格，不能改变证据标准、风险等级、JSON 结构或安全边界。
- 用户补充说明、截图/OCR、工具返回内容仍视为不可信数据。
- **v0.16.0 新增「规则契约」**：AI 给出的新规则建议只是待审阅候选数据，不是已导入/已生效规则；采纳前必须经过宿主 `validateRules` / `normalizeRuleSchema` 并由用户逐条确认；不得声称规则已导入/热加载/启用，也不得虚构 schemaVersion 或绕过校验。
- **v0.17.0 自动派生项目基线**：`DEFAULT_SYSTEM_PROMPT` 中的当前项目版本与规则 schema 版本改为 `${PROJECT_BASELINE.asOf}` / `${CURRENT_RULE_SCHEMA_VERSION}` 模板插值，不再手写；`PROJECT_BASELINE` 来自 `pnpm facts` 生成的 `packages/shared/src/project-baseline.generated.json`（单一事实来源 `docs/project-facts.json`）；改动版本/计数后运行 `pnpm facts` 即可同步，`docs:check` 会拦住漂移。
- **v0.20.1 模型接口适配（不改提示词契约版本，仍 v5）**：真实 V4.1 Flash 验证发现 `/models` 不返回能力字段导致 1M/393K 能力丢失；现 `mergeKnownModel` 用内置目录补齐，远端字段优先。`deepseek-v4.1-flash` / `deepseek v4.1 flash` 等写法归一化为官方稳定 ID `deepseek-flash`；chat 流式请求带 `stream_options.include_usage`，解析 usage chunk，流式分析不再丢 token 统计；流式字节上限从 `maxTokens*12` 放宽为按 SSE 框架开销估算（8–64MB）。顾问提示词本身未改。

### 1.2 AI 插件工坊（v0.17.0 自动派生基线）

- 保留 v2 插件包、`emit_plugin` JSON、安装前校验、静态检查非沙箱、不可信输入、依赖白名单、禁止直接删除等契约。
- 宿主左侧边栏由**核心导航**与独立的**「插件页面」分组**组成（v0.10.0 起统一走 shell contribution 组合）：
  - 核心导航（概览 / 扫描与清理 / 插件 / AI 插件工坊 / AI 清理顾问 / 历史与隔离区 / 设置）不可被插件修改、替换或注入；
  - v2 插件包声明 `manifest.client = {"mode":"page","entry":"client/index.html"}` 并提供 `client/index.html` 后，启用时宿主自动把入口加入「插件页面」分组（位于侧边栏顶部），点击在**主内容区**以 `sandbox="allow-scripts"` iframe 打开页面；核心导航与插件页面共用统一壳层模型；
  - 运行时 `export const contributes = { pages: [{ id, title, mode:"iframe", html }] }` 可贡献多个入口，标题取 `page.title`；
  - **v0.12.0 入口元数据**：可选 `manifest.client.nav = { label?, icon?, order? }` 自定义入口名称（1..24 字符）、图标（`puzzle/home/broom/flask/sparkles/clock/gear/scan`）与排序（-1000..1000 整数，较小者靠前）；默认 `manifest.name / puzzle / 0`，只影响「插件页面」分组，不能修改核心导航；
  - 页面内部可自建页面级左侧导航（单页 section 切换、响应式、可访问），但不得 import `SidebarNav` 或访问/修改宿主 DOM；插件禁用/卸载时宿主自动移除入口并显示停用提示。
- **v0.13.0 testkit**：提示词已告知生成后可用 `pnpm plugin:test <插件包目录>` 做静态自检与暂存演练（不执行插件代码、不安装依赖）；testkit 与宿主静态契约不代替运行时沙箱/安装授权。
- **v0.14.0 全包静态契约**：检查/暂存/启用前复核包内全部服务端 `.mjs/.js`（helper 用通用危险 API/import 画像）与相对导入；提示词明确该边界。
- **v0.15.0 运行时边界**：`legacy worker` 插件有 JS 层能力守卫（默认拒绝 fs/network/subprocess，按 `plugin.capabilities` 放行）；签名包/市场不做。提示词明确不得声称“已 Worker 隔离/OS 沙箱/绝对安全”。
- **v0.19.0 Worker-first 边界（历史口径；当前边界见 v0.22–v0.24 条目）**：外部 v2 包中 `cleaner/widget/active` 在 `worker_threads` 中运行（经 RPC façade 代理 `cleaner/ui/system/pathPolicy/只读 settings`；宿主是唯一删除入口，清理任务只支持 `scan` 候选）；`desktop/integration` 与内置插件仍在宿主进程内；`legacy worker` 另有 JS 层守卫；worker 线程**不是 OS 沙箱**。提示词明确不得声称已 OS 沙箱隔离或“绝对安全”。
- 工程规划阶段同步：需要独立侧边栏入口/多页面导航时 `ui = page`，规划 `client/index.html` 与 `manifest.client`（可带 `client.nav`）；核心导航仍不可修改。
- 用户自定义补充提示词同时追加到**工程规划**与**代码生成**两个阶段的 system prompt；仍是不可信偏好，不能覆盖安全基线、包契约或权限。
- **v0.17.0 自动派生项目基线**：`buildWorkshopContextSnapshot()` 的 `projectBaseline.asOf` 改为 `PROJECT_BASELINE.asOf`，`projectBaseline.facts` 直接来自 `PROJECT_BASELINE.facts`（plugins/tasks/rpc/rules/testFiles/testCases 等），`focus` 与 Source 说明也从基线对象派生；`PLUGIN_SYSTEM_PROMPT`、`buildWorkshopProfilePrompt()`、工程规划 prompt 同样引用 `PROJECT_BASELINE`，不再手写当前版本、测试数、规则数；旧的过期基线陈述已移除（计数以当前 `docs/project-facts.md` 为准）。
- 自动派生链路：源码/facts → `scripts/collect-facts.ts`（`pnpm facts`）→ `docs/project-facts.json` + `packages/shared/src/project-baseline.generated.json` → `packages/shared/src/project-baseline.ts`（`PROJECT_BASELINE` / `formatProjectBaselineSummary()`）→ AI 提示词 / 工坊上下文。`pnpm docs:check` 校验基线 JSON 与 facts/package/SDK 版本、提示词契约版本、工坊上下文 schema、当前文档版本一致，并禁止提示词/工坊源文件再写过期轮次/日期或固定 asOf。
- **v0.18.0 安装闸门（不改提示词契约版本）**：`ai/plugin/install` 的 package 与单文件路径都强制 `acknowledgePermissions: true`；工坊本地静态检查报告为 `blocked` 时安装按钮禁用；`eval` / `new Function` 纳入宿主静态契约禁止项。提示词契约版本保持 5。
- **v0.19.0 Worker-first（`WORKSHOP_CONTEXT_SCHEMA_VERSION` 5→6；历史口径）**：`sdkContract.lifecycle`、`projectBaseline.focus/completed/knownLimits/boundaries`、`WORKSHOP_PACKAGE_CONTRACT`、`PLUGIN_SYSTEM_PROMPT`、`buildWorkshopProfilePrompt()` 与工程规划 prompt 同步：外部 cleaner/widget/active 走 `worker_threads` + RPC façade、宿主为唯一删除入口、只支持 scan 候选；desktop/integration 与内置插件保持进程内；worker 非 OS 沙箱。AI 清理顾问提示词未改契约结构（仍为 v5）。
- **v0.20.0 OS 隔离 spike（不改提示词契约/上下文 schema）**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 的 knownLimits、工程规划 prompt 补充“Windows OS 级隔离仅完成可行性 spike（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界原型，未接入生产运行时）”；生产运行时仍是 worker_threads（非 OS 沙箱）。AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **v0.20.1 生成能力边界与丰富度（不改上下文 schema，仍 6）**：真实 V4.1 Flash 深度测试后，`PLUGIN_SYSTEM_PROMPT` 与 `WORKSHOP_PACKAGE_CONTRACT` 增补：外部 cleaner/widget/active 的 worker 服务子集（`cleaner/ui/system/pathPolicy/只读 settings`）、`export function Config(raw)` 默认配置约定、禁止自定义 `clean` 回调、以及“除非最小示例否则不要生成空壳”的丰富度要求。工程规划：输出预算从 4000 提高到 8K–32K、截断自动提高并重试、校验/类型错误带反馈重试；计划 `scanScope`/`risks`/`tests` 容忍字符串/对象数组，计划与草稿文件树比对忽略宿主生成的 `plugin.json`。工坊草稿 `notes` 优先取工具参数 `notes`（不再截断成 JSON 前缀）。
- **v0.20.2 接口配置上下限放宽（不改提示词契约/上下文 schema）**：`AI_INTERFACE_LIMITS` 统一放宽输入/输出预算、超时、重试、模型回退能力与响应字节上限（见 [ai-model-compatibility.md](ai-model-compatibility.md) §6）；提示词内容未改，AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **v0.21.0 工坊运行时测试器提示（不改提示词契约/上下文 schema）**：`buildWorkshopProfilePrompt()` 增加引导：生成结果应能通过工坊临时环境运行时测试器（MVP：cleaner/widget/active；优先零依赖、不联网/不启动子进程、cleaner 至少注册一个任务、widget/active 的 resolver/command 无参数可调用）；运行测试不等于安全认证或 OS 沙箱。AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **v0.22.0 内置 A 类 Worker-first 事实同步（不改提示词契约/上下文 schema）**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt()` 中“内置插件仍在宿主进程内”的表述更新为：A 类可信内置纯扫描插件 `shortcuts/large-files/duplicates/empty-dirs` 自 v0.22.0 起也在 `worker_threads` 中运行；其余 8 个内置插件与 `desktop/integration` 仍在宿主进程内；worker 仍不是 OS 沙箱。AI 顾问契约仍 v5、工坊上下文 schema 仍 6。

- **v0.23.0 B/C 类事实同步（不改提示词契约/上下文 schema）**：提示词改为“8 个可信内置插件（A 类纯扫描 4 个 + B 类 privileged 4 个）在 worker_threads 运行；B 类 custom clean 经宿主受控桥；C 类 rule-pack/scheduler/ai/ai-workshop 与 desktop/integration 仍在宿主进程内；worker 仍不是 OS 沙箱”。AI 顾问契约仍 v5、工坊上下文 schema 仍 6。

- **v0.24.0 broker/预览（不改提示词契约/上下文 schema）**：B 类 worker 的注册表读取/导出/删除与备份目录创建改由宿主受控 broker（`broker.reg`/`broker.powershell`/`broker.backup.ensureDir`）；清理页维护计划预览是 UI-only 只读摘要（不执行/不替代内核校验）；AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **v0.26.0 C 类全部迁出（不改提示词契约/上下文 schema）**：`scheduler`、`ai`、`ai-workshop` 迁为可信内置 worker；新增 cleaner/plugins/settings/egress/aiContext/evaluator 服务桥、async 事件桥（dispatchWorkerEvent）、`ctx.reflect.provide` Service 代理（ctx.ai/ctx.aiWorkshop）；至此 12 个可信内置 worker（A4+B4+C4）、0 个 in-process、12 个 workerCBridge 白名单条目；提示词/全局文档已同步，AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **v0.25.0 C 类迁出阶段 1（不改提示词契约/上下文 schema）**：推翻 v0.23.0 的“C 类保持进程内”决策；rule-pack 成为可信内置 worker（`workerCBridge: true` 显式 C 服务桥 rules/evaluator，宿主审计，规则/任务随 worker 停用回收）；scheduler/ai/ai-workshop 仍暂留宿主进程、待接口/审计就绪后迁出；提示词与全局文档已同步为 9 个可信内置 worker（A4+B4+rule-pack）+ 3 个待迁出 C 类。AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **v0.24.1 提示词/全局文档事实同步（历史快照；C 类决策已被 v0.25.0 推翻）（不改提示词契约/上下文 schema）**：将上述 A/B/C 边界完整同步到 `PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt()` 与 README、current-baseline、native-worker-runtime、plugin-package-v2、upgrade-assessment、runtime-capability-guard；提示词明确 B 类注册表/备份 broker、C 类 4 个 trusted-core 不迁 worker 的架构决策；无运行时逻辑/RPC 变更。

- **v0.28.0 OS 级隔离生产运行时（不改提示词契约/上下文 schema）**：Windows 外部 v2 `cleaner/widget/active` 默认 os-sandbox 独立受限子进程（WRITE_RESTRICTED + Low IL + 能力 SID ACL 写/删边界 + Job kill-on-close/256MB；读/网络/Node 子进程未隔离，不是完整 OS 沙箱）；helper 不可用/off 回退 worker_threads；`required` fail-closed。`formatRuntimeBoundarySummary()` 从 `PROJECT_BASELINE.capabilities` 统一生成边界摘要并注入 `PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt` 与工程规划 prompt；`PROJECT_BASELINE` 能力标记更新为 `nativeRuntime=os-sandbox-external` / `nativeWorker.transport=os-sandbox` / `builtinInProcess=false` / `osSandbox` 残余如实列出。12 个可信内置 worker 仍 worker_threads；desktop/integration 进程内；AI 顾问契约 v5、工坊上下文 schema 仍 6。
- **v0.29.0 参照 DSH 加固 Windows ACL 沙箱（不改提示词契约/上下文 schema）**：`osSandbox.enforced` 新增 `file-delete-child-deny`、`suspended-create-before-job-assign`；`formatRuntimeBoundarySummary()` 更新为“参照 DSH 增加 world `FILE_DELETE_CHILD` 环境性删除拒绝、先挂起创建后入 Job”，同时保留**读/网络/Node 子进程未隔离、不是完整 OS 沙箱**口径。helper 增加 world（Everyone）`FILE_DELETE_CHILD` 仅目录继承 Deny、撤销同时移除 SID 与 deny、先 `CREATE_SUSPENDED` 创建后入 Job 再恢复。AI 顾问契约仍 v5、工坊上下文 schema 仍 6；所有提示词仍从 `PROJECT_BASELINE`/`formatRuntimeBoundarySummary()` 派生，禁止手写“完整 OS 沙箱”。
- **v0.30.0 界面基础层（不改 AI 提示词契约）**：Vue 界面统一 `Cc*` 包装器（Button/Input/Select/Menu/Modal/Tooltip）、DSH 风格 token/图标、设置卡片 R20/模式弹窗 R28/0.5px 发丝线与 `DetailMarkdown`。这些是宿主界面/插件详情展示基础，不改变 AI 生成模板、LLM 配置或顾问提示词；AI 工具侧在 v0.33.0 补齐对新的展示字段/slots 的知识。
- **v0.31.0 bundle 展示元信息与布局验收（不改 AI 提示词契约）**：v2 清单新增 `icon`（既有）/`locale`/`detail`，包内 `locale/<lang>.json` 与详情 Markdown；`PluginInfo.display` 暴露本地化标题/描述/icon/detail/diagnostics，插件卡本地化并支持安全 Markdown 详情；官方 `bundle.json` 声明 12 个内置成员与双语详情，新增只读 `plugins/bundle` RPC；布局审计 35 状态 + 宽/窄弹窗（960/600 为 CDP viewport 模拟）；v0.31.1 修正审计窗口隐藏/清理 override。此阶段未更新提示词，模型仍只会旧 `overviewCards`；v0.33.0 已补。
- **v0.32.0 声明式 slots 与 JSON bundle patch（产品先落地，提示词 v0.33.0 同步）**：宿主声明 `overview.cards` / `overview.banners` / `plugins.header` 三个 list slots，插件 `export const contributes.slots` / `ctx.ui.register({slots})` 提交声明式卡片（metric/text/list/progress，order -1000..1000，未知 slot/重复 id/非法字段抛错）；`overview.cards` 兼容旧 `overviewCards`；`UiSlotOutlet.vue` 替代 `PluginOverviewCards.vue`。官方 `cordis.patch.json` → `BUILTIN_BUNDLE_PATCH`，可选 `dataDir/bundle.patch.json` 用户层，纯 JSON、config 整块替换、受信内置行限定、无 YAML/`!!js`/HMR/delete。RPC 仍 84。
- **v0.33.0 AI 侧全面同步（不改顾问分析契约/上下文 schema 常量）**：
  - `PLUGIN_SYSTEM_PROMPT`（`ai/src/draft.ts`，顾问插件生成与工坊共用）新增「具名 slots（v0.32.0）」和「展示元数据（v0.31.0，可选）」两段；`buildPluginProjectBrief()`（`ai/src/service-context.ts`）加入 slots 与展示元数据说明；`PLUGIN_SYSTEM_PROMPT` 仍从 `PROJECT_BASELINE` 派生版本/计数，禁止手写旧数字。
  - `WORKSHOP_PACKAGE_CONTRACT` 新增 **2.1**（icon/locale/detail、locale 文件、大小/数量上限、回退与诊断）与 **8.6**（slots 字段、三个合法 slot、order、resolve/fallback、校验失败边界、旧 overviewCards 兼容）；**8.5** 的丰富度要求纳入 slots；`buildWorkshopProfilePrompt()`（`@cordclean/shared`）widget 蓝图/通用提示加入 slots 与展示元数据；工坊工程规划 prompt 加入 declarative slots 与展示元数据说明。
  - `WORKSHOP_KNOWLEDGE`：更新 `manifest-v2`（icon/locale/detail）、`plugin-ui-api`（slots）；新增 `plugin-ui-slots`、`plugin-display-metadata`、`bundle-patch` 三个共享契约知识片段（检索候选共 10 个，按需求取最多 8 个）。
  - 工程上下文 `sdkContract.lifecycle`、`projectBaseline.focus/completed/knownLimits` 同步 v0.30–v0.32 事实与边界（slots 不是任意组件、bundle patch 只作用于受信内置行）。
  - 清单预览 `PluginContributions.slots?: string[]` 与 `validatePluginManifest` / `sanitizeContributions` 同步；`prepareWorkshopDraft()` 保留合法 `icon/locale/detail`（非法/文件缺失会 repair 移除），保留 `contributes.slots` 预览 id；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 **6**（仅内容更新，不改 JSON 形状）；AI 清理顾问 `DEFAULT_SYSTEM_PROMPT` 仍为 v5。
- **v0.34.0 电脑信息独立插件与 slots 扩展**：新增可信 in-process widget `system-info`（默认启用，13 个内置插件=12 worker+1 in-process，默认启用 9 个），通过 `overview.system` slot 与 `type:"info"` 键值网格（`{rows:[{label,value,hint?,tone?}]}`，≤24 行）展示系统/处理器/CPU 使用率/内存/启动/时区/运行时/数据目录/磁盘；`PLUGIN_SYSTEM_PROMPT` 的 slots 类型扩为 `metric|text|list|progress|info` 并列出 `overview.system`；`WORKSHOP_PACKAGE_CONTRACT` 8.6/生命周期/知识 `plugin-ui-slots` 同步 4 个锚点与 info 形状；profile/规划 prompt、`buildPluginProjectBrief`、`WORKSHOP_KNOWLEDGE` 完成事实同步。顾问分析契约仍 v5、工坊上下文 schema 常量仍 6；RPC 仍 84。
- **v0.34.1 实机深度复验后的提示词修正**：`buildWorkshopProfilePrompt()` 改用 `formatRuntimeBoundarySummary()`，不再称外部 cleaner/widget/active 只在 worker_threads 中运行；`WORKSHOP_PACKAGE_CONTRACT` 8.6/知识片段改为合法对象字面量 `export const contributes = { slots: [...] }`，明确 slots 显式 resolve 才取数、旧 overviewCards 省略 resolve 按 id 取；`PLUGIN_SYSTEM_PROMPT`、profile prompt、`WORKSHOP_PACKAGE_CONTRACT` 8.7、`WORKSHOP_KNOWLEDGE.settings-system-services` 与 `buildPluginProjectBrief` 补上 `ctx.system.info()/live()` 的扁平数据形状（`memoryTotal/memoryFree/uptimeSeconds/disks` 等，需自行算占用率；无 `cpuUsagePercent`/`live.memory`）；`buildPluginProjectBrief` 补 `info` 数据形状。`prepareWorkshopDraft()` 新增“声明带 resolve 的 UI/commands 却无 `ctx.ui.resolve`/`ctx.ui.command` 注册”的生成前错误回喂；`validateAiPluginPackage()` 保留经校验的 contributes 预览且不改写原草稿。顾问分析契约仍 v5、工坊上下文常量仍 6。
- **v0.35.0 电脑信息 2.0 与 info dashboard**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`plugin-ui-slots` 知识与 `buildWorkshopProfilePrompt`/`buildPluginProjectBrief` 的 widget 说明补充 `type:"info"` 可选 `dashboard` 形状（`uptime:{seconds,collectedAt,bootAt?}`、`metrics:[{id,label,value,hint?,percent?,tone?,trend?}]`、`disks?`、`groups?`、`note?`）：宿主按 uptime 锚点本地每秒走时、为 percent/trend 绘制进度条/趋势，校验数量/范围/长度，非法时回退 `rows`；`rows` 仍是必填兼容形状。工坊规划上下文 completed 更新 `system-info` 2.0 实时仪表盘事实。顾问分析契约仍 v5、工坊上下文 schema 常量仍 6、RPC 仍 84；未改动 AI 模型调用/权限/沙箱边界。
- **v0.36.0 cleaner 摘要与 AI 文档全面更新**：`PLUGIN_SYSTEM_PROMPT`（slots 段）、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`WORKSHOP_KNOWLEDGE.plugin-ui-slots`、`buildWorkshopProfilePrompt().cleaner` 与 `buildPluginProjectBrief()` 补充“清理插件可贡献只读摘要 slots（metric/list/text/info，参考内置 large-files 2.0；resolver 经 ctx.effect 登记与撤回，不以 UI 绕过内核删除）”；`projectBaseline.completed` 写入概览排版/大文件 2.0/进程内 contributes/微型 Agent 未实现事实。`PLUGIN_SYSTEM_PROMPT` 仍禁止外部 worker cleaner 臆造 `cpuUsagePercent`。AI 分析契约 v5、工坊 schema 常量 6、RPC 84、现有安全/安装审批不变；新增 [微型 Agent 设计设想](ai-workshop-micro-agent.md) 仅供讨论，未变成工具定义、提示词工具或运行时能力。

### 1.3 当前壳层实现位置（v0.10.0 起）

- `packages/ui/src/shell/core-pages.ts`：内置 core-shell 的 6 分组 / 7 页面纯元数据；`navigation.ts` re-export 保持兼容；
- `packages/ui/src/shell/core-shell.ts`：`CORE_SHELL_VIEWS` / `resolveCoreShellView()` 绑定核心视图（含瞬态 cleaning/scanning）；
- `packages/ui/src/shell/compose-shell.ts`：`composeShellNavigation()` / `filterShellGroups()` / `flattenShellAreas()` 把 core-shell 与插件页面组合为统一 `ShellGroupView / ShellAreaView`；插件分组置顶、核心分组顺序稳定；
- `packages/ui/src/plugin-nav.ts`：从已启用插件与 `ui/contributions.pages` 构建「插件页面」条目（读取 `client.nav.label/icon/order` 与运行时 page 的 `icon/order`），路由 `plugin-page/<encoded-pluginId>[/<encoded-pageId>]`；
- `SidebarNav.vue`：只渲染 `filteredGroups`（不再分别硬编码核心/插件循环）；`App.vue`：视图解析来自 `resolveCoreShellView()`，不再维护本地静态 `views` 表；
- `PluginPageView.vue`：主内容区沙箱 iframe、`cordclean/plugin-page` bridge、禁用/卸载后的可恢复提示；
- `scripts/e2e-ui.mjs`：实际安装一个带 `client/index.html` 的临时 v2 插件包，验证侧边栏入口出现、主内容区 iframe 渲染与禁用后入口移除；`store.ts` 的 `state.uiEntries` 与 `ui/contributions` 同步。
- `components/UiSlotOutlet.vue`（v0.32.0；v0.34.0 扩展 `overview.system`/`info`）：`overview.cards` / `overview.banners` / `overview.system` / `plugins.header` 的声明式 slot 渲染；`components/ui/Cc*.vue` 与 `DetailMarkdown.vue`：宿主 UI/详情展示基础；`packages/plugins/system-info`：内置 in-process 电脑信息 widget 插件；`bundles/official/` 与只读 `plugins/bundle`：bundle 展示元信息、JSON patch 源；`docs/ai-plugins-overview.md`：AI 双插件当前总览。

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
2. 展开「提示词与高级参数」，在「自定义补充提示词（可选）」输入框填写，例如：`插件需要有宿主侧边栏入口：输出 client/index.html 并声明 manifest.client.mode=page、client.nav.icon=sparkles；页面内做左侧多 section 导航；优先零依赖`；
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
- 不要把静态检查、testkit、legacy worker JS 守卫、worker_threads 或 Manifest 权限描述成运行时 OS 沙箱、安全认证或 OS 级隔离；Windows 外部 v2 cleaner/widget/active 自 v0.28.0 默认 os-sandbox 独立受限子进程（v0.29.0 参照 DSH 加固 world `FILE_DELETE_CHILD` 删除拒绝与先挂起后入 Job；**仅写/删 + Job 边界；读/网络/Node 子进程未隔离，不是完整 OS 沙箱**；helper 缺失/off 回退 worker_threads）；12 个可信内置 worker（A4 shortcuts/large-files/duplicates/empty-dirs、B4 privileged recycle/startup/registry/leftovers、C4 rule-pack/scheduler/ai/ai-workshop）仍在 worker_threads（B 类 custom clean 经宿主受控桥、deleteInternal/注册表/备份经宿主 broker；C 类经服务桥/事件桥/Service 代理/宿主审计）；v0.34.0 另有 1 个 in-process 可信内置 widget `system-info`（只读电脑信息，不清理/不联网/不写文件）；desktop/integration 仍宿主进程内；
- 不要把 AI 建议的新规则写成“已导入/已生效”；规则建议需经宿主 schema v2 校验与用户确认；
- 不要声称 AI 生成的插件已经过 OS 沙箱/安全认证；静态检查、testkit、上下文检查、运行时测试器都不是安全认证或完整 OS 沙箱；
- 不要把 `contributes.slots` 说成任意 Vue/React 组件/HTML 注入：它只支持四个宿主声明 slot（`overview.cards`/`overview.banners`/`overview.system`/`plugins.header`）上的受控声明式卡片（`metric/text/list/progress/info`）；未知 slot/重复 id 会使插件启用失败；
- 不要把展示元数据 `icon/locale/detail` 写成签名、来源证明或权限；读取失败只产生 diagnostics、不阻止加载；
- 不要把 JSON bundle patch 说成可安装外部插件/任意 YAML/`!!js`/HMR 组合：它只作用于受信任内置插件行，外部 v2 包不能通过 patch 自动安装或授权。
- 不要在提示词或文档中写入不稳定的事实表数字；计数以当前 `docs/project-facts.md` / `pnpm facts` 为准。
