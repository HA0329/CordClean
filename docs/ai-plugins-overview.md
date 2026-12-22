# 两个 AI 插件的现状总览（v0.36.0）

> 本文是 **当前可直接引用的 AI 插件入口**：覆盖 AI 清理顾问与 AI 插件工坊的职责、独立配置、提示词/知识契约、v0.30–v0.36 新能力、安全边界和验证入口。历史 `ai-*round*.md`、`ai-workshop-*round*.md` 是当时的迭代记录，不应作为当前状态引用；最新版本计数以 [项目事实表](project-facts.md) / `pnpm facts` 为准，整体状态见 [当前基线](current-baseline.md)。**AI 工坊微型 Agent 目前仅是 [设计设想](ai-workshop-micro-agent.md)，未实现。**

## 1. 一页看清两个插件

| 项目 | AI 清理顾问（内置插件 `ai`） | AI 插件工坊（内置插件 `ai-workshop`） |
|---|---|---|
| 目标 | 基于脱敏画像给出清理建议/规则评估，不执行删除、不访问文件 | 把一句需求变成可审阅、可安装的 Cordis v2 插件包草稿 |
| 运行方式 | 可信内置 C 类 worker（`worker_threads` + 显式服务桥/Service 代理；非 OS 沙箱） | 同上；两者独立启停、独立配置 |
| 入口页面 | `#ai`（AI 清理顾问） | `#workshop`（AI 插件工坊）；生成插件可另带 `client/index.html` 页面 |
| 配置 | 自己的 API Key/baseUrl/apiShape/model/reasoningEffort/jsonMode/预算/超时/重试/补充提示词 | 自己的同组配置；不读取顾问配置，反之亦然 |
| 提示词/契约 | `ai/src/profile.ts` `DEFAULT_SYSTEM_PROMPT`（顾问分析契约 **v5**）；另含共享的插件生成提示词 `ai/src/draft.ts` `PLUGIN_SYSTEM_PROMPT` | `ai/src/draft.ts` `PLUGIN_SYSTEM_PROMPT` + `ai-workshop/src/contract.ts` `WORKSHOP_PACKAGE_CONTRACT` + `@cordclean/shared` 的 `buildWorkshopProfilePrompt()` + 工程规划 prompt |
| 工坊上下文 | — | `buildWorkshopContextSnapshot()`：`WORKSHOP_CONTEXT_SCHEMA_VERSION=6`（v0.33.0 仅更新内容，不改结构）；自动派生 `projectBaseline.asOf/facts` |
| 主要 RPC | `ai/status`、`ai/analyze`、`ai/cancel`、`ai/last`、`ai/models`、`ai/probe`、`ai/rules/dry-run`、`ai/apply-rule`、`ai/egress*`、`ai/plugin/draft|validate|install` | `ai/workshop/status`、`context-check`、`plan`、`draft`、`modify`、`repair-file`、`runtime-test`、`cancel`、`models`、`import-installed` |
| 权限边界 | 只给建议/候选；规则采纳须宿主校验+用户确认；不授予清理执行 | 只能生成草稿；安装必须 `acknowledgePermissions` + 静态审阅/闸门；cleaner 只能 scan 候选，清理由宿主内核执行 |
| 相关文档 | [ai-prompts.md](ai-prompts.md)、[ai-model-compatibility.md](ai-model-compatibility.md) | [ai-prompts.md](ai-prompts.md)、[plugin-authoring.md](plugin-authoring.md)、[plugin-package-v2.md](plugin-package-v2.md)、[AI 工坊微型 Agent 演进设想（未实现）](ai-workshop-micro-agent.md) |

两个插件都是可信内置 worker：`worker_threads` 不是 OS 沙箱。**外部 v2 `cleaner/widget/active` 插件**在 Windows 默认由 os-sandbox 独立受限子进程运行（写/删 + Job 边界；读/网络/Node 子进程未隔离，不是完整 OS 沙箱；helper 缺失/off 回退 worker_threads）；`desktop/integration` 与旧式 native 仍宿主进程内。工坊生成的插件是**外部不可信代码**，不因“AI 生成”获得任何内置信任。详见 [当前基线](current-baseline.md) 与 [os-isolation-runtime.md](os-isolation-runtime.md)。

## 2. AI 清理顾问（`ai`）

- **输入与隐私**：只发送脱敏画像（系统、磁盘/内存摘要、任务事实、可选用户说明/截图）与上下文采集器显式启用的数据；不发送真实路径、用户名、文件名或密钥；`aiContext` 采集器默认只含热点/已装软件等脱敏摘要，输出不得含绝对路径（有测试）。
- **输出**：结构化建议、规则评估、规则候选等；解析失败/截断/认证/限流/超时/网络错误有稳定错误码。规则建议必须经宿主 `validateRules`/`normalizeRuleSchema` 与用户确认，不能声称已导入/生效。
- **模型适配**：`deepseek-flash` 等稳定 ID 归一化、`/models` 元数据与内置目录合并、chat/messages/responses 三形态、推理等级映射、SSE usage、流式字节上限；模型接口配置限制见 [ai-model-compatibility.md](ai-model-compatibility.md)。
- **提示词**：`DEFAULT_SYSTEM_PROMPT` 的顾问契约仍是 **v5**（v0.33.0 未改顾问分析输出契约）；它通过 `PROJECT_BASELINE` 自动派生项目版本/规则 schema。共享插件生成提示词 `PLUGIN_SYSTEM_PROMPT` 在 v0.33.0 已更新 slots/展示元数据（见 §4）。
- **辅助插件生成**：顾问的 `ai/plugin/draft|validate|install` 使用同一 v2 包契约/静态检查与人工确认；并不是绕过工坊安全闸门的后门。

## 3. AI 插件工坊（`ai-workshop`）

1. **需求与工程计划**：`plan`/`draft` 先要求结构化计划（schemaVersion 1：kind/services/权限/依赖/文件树/扫描范围/ui/风险/测试）；计划只是生成约束，不是安装或执行授权；校验失败会把具体错误回喂重试。
2. **上下文**：`context-check` 强制确认 SDK 上下文新鲜（基线/知识/源代码哈希）；`buildWorkshopContextSnapshot()` 包含 `pluginApiVersion`、服务白名单、`sdkContract`、脱敏的 task/plugin facts、`scanContract`、`projectBaseline`、检索到的 knowledge 分块与边界。快照不含密钥、绝对路径、配置、权限细节或错误堆栈。
3. **生成与自检**：`draft` 输出 `{name,kind,manifest,files,dependencies,notes}`；`prepareWorkshopDraft()` 自动归一化/补全 manifest、inject、contributes.commands 等并记录 repair；静态检查、相对 import 检查与安装端同源；审阅工作区展示本地静态检查报告（不是安全认证）。
4. **运行时测试器（v0.21+ / v0.28+；v0.34.1 扩展；v0.35+ 口径）**：在临时数据目录与夹具中经真实 worker/os-sandbox 执行 install/enable/config/tasks/scan/ui/commands/disable/uninstall，不执行 clean、不安装依赖；v0.34.1 起 UI 步骤同时收集 `overviewCards`、`contributes.slots`（含 `overview.system` info）与 `statusItems` 的 resolver，并校验 info rows 至少一条合法键值；失败可按问题文件经 `repair-file`（Diff 预览确认）重测。info 的可选 `dashboard` 仍由宿主 `ui-info-model.ts` 校验/渲染（受控回退 rows），运行时测试器不宣称验证完整 dashboard 或页面 JS。
5. **审阅/安装**：可编辑文件/manifest 与增删文件；安装走 staging→校验→原子落盘/回滚；`blocked` 静态报告禁用安装；RPC 强制 `acknowledgePermissions`。`ai/workshop/modify` 可基于已安装插件修改后重新生成。
6. **提示词/知识（v0.33.0 起；v0.35–v0.36 增补）**：明确生成 `contributes.slots`、可选 `icon/locale/detail`/`locale/<lang>.json`/详情 Markdown，保留 manifest `contributes.slots` 预览 id，显示路径缺失/非法会被修复移除；v0.35 起提示 info 的受控 `dashboard`（同时必须保留 rows），v0.36 起提示 cleaner 也可贡献只读摘要 slots（参考内置 large-files 2.0）。详见 §4。

## 4. v0.30–v0.36：AI 提示词/知识同步了什么

> v0.30–v0.32 的产品能力先落地；**v0.33.0 补上 AI 侧提示词与知识**，避免模型继续只会旧 `overviewCards`/旧清单字段。

- **Vue 包装器与界面布局（v0.31.0）**：业务模板统一 `CcButton/CcInput/CcSelect/CcMenu/CcModal/CcTooltip`；设置卡片 R20、模式弹窗 R28/0.5px elevation；插件页 bundle 概览/详情弹窗/无障碍 Markdown。AI 提示词不需要生成宿主 UI，但这些组件是理解现有 UI 契约/审阅页的基础。
- **bundle 展示元信息（v0.31.0）**：`plugin.json` 可选 `icon`（包内 `.svg/.png/.jpg/.jpeg/.webp`，≤64 KiB，建议 36×36 自包含 icon.svg）、`locale`（BCP 47 默认展示语言）、`detail`（包内 `.md/.markdown` 备用详情）；包内 `locale/<lang>.json` 的 `meta.title/description/detail`（最多 16 个、每个 ≤64 KiB），详情 Markdown ≤256 KiB；回退顺序与诊断不阻塞；通过 `plugins/bundle` 读取官方 bundle 元信息，`PluginInfo.display` 暴露外部插件本地化数据。**这些字段只用于展示，不是签名/可信证明**。
- **声明式 slots（v0.32.0；v0.34.0 扩展 overview.system 与 info）**：插件入口模块可 `export const contributes.slots = [...]`（或 `ctx.ui.register({slots})`）向宿主固定的 `overview.cards` / `overview.banners` / `overview.system` / `plugins.header` 贡献卡片：
  - 字段：`slot/id/type/title/description?/resolve?/fallback?/refreshMs?/unit?/max?/order?`；`type` 为 `metric/text/list/progress/info`（`info` 为 `{rows:[{label,value,hint?,tone?}]}` 键值网格、≤24 行；v0.35.0 起可附带可选的受控 `dashboard`：`uptime`、`metrics`、`disks`、`groups`、`note`，运行时长由宿主按锚点本地每秒走时，非法结构回退 rows）；`order` 为 -1000..1000 整数（越小越靠前）。内置 `system-info`（v0.34.0 引入，v0.35.0 升级 2.0.0，in-process widget，默认启用）是 `overview.system` + `info` 的参考实现：运行时长每秒走时、CPU/内存/磁盘每秒采样与趋势、磁盘容量条、系统/硬件/网络/运行时分组（Windows 硬件档案 5 分钟缓存）；可独立启停。
  - 带 `resolve` 用 `ctx.ui.resolve(name, resolve ?? id, fn)` 取数；省略 `resolve` 使用 `fallback`、不请求解析器。`overview.cards` 兼容旧 `overviewCards`。
  - 未知 slot、重复 `slot:id`、非法 type/order 或空 title 会使插件启用失败；slot 只是受控声明式卡片，**不是任意 Vue/React 组件或 HTML 注入**。
  - 宿主 `UiSlotOutlet.vue` 统一渲染；e2e 已用 os-sandbox 外部 widget 验证 `plugins.header` 贡献/显示/禁用后移除。
- **JSON bundle patch（v0.32.0）**：`bundles/official/cordis.patch.json` 由 `bundle.json.patch` 引用，生成 `BUILTIN_BUNDLE_PATCH`；运行期叠加可选 `dataDir/bundle.patch.json` 用户层；只能引用受信内置插件行，`config` 纯 JSON 整块替换、拒绝 `!!js`/表达式/未知 id；无 YAML/HMR/delete。**外部 v2 插件不是 patch 行**，不能通过 patch 自动安装或授权；AI 生成的外部包不能/不应输出 bundle patch 作为安装途径。
- **manifest 预览**：`PluginContributions` 增加 `slots?: string[]`（预览 id），`validatePluginManifest` 与 `sanitizeContributions` 已接受；实际 `contributes.slots` 对象在模块导出中校验。
- **AI 侧契约同步（v0.33.0）**：
  - `PLUGIN_SYSTEM_PROMPT`（`ai/src/draft.ts`）新增具名 slots 与展示元数据说明；
  - `WORKSHOP_PACKAGE_CONTRACT` 新增 2.1（展示元数据/文件/限制）与 8.6（slots 完整字段/校验/fallback/兼容）；8.5 的丰富度提示词包含 slots；
  - `buildWorkshopProfilePrompt()` 的 widget 蓝图与通用提示词加入 slots/展示元数据；`ai/src/service-context.ts` 的 `buildPluginProjectBrief` 模板同步；
  - 工坊工程规划 prompt、`buildWorkshopContextSnapshot().sdkContract.lifecycle/completed/knownLimits` 同步声明式 slots 与展示元数据/JSON patch 边界；
  - `WORKSHOP_KNOWLEDGE` 更新 `manifest-v2`/`plugin-ui-api` 并新增 `plugin-ui-slots`、`plugin-display-metadata`、`bundle-patch` 三个可检索共享契约片段（共 10 个知识片段；快照每次按查询选最多 8 个）；
  - `prepareWorkshopDraft()` 的 `buildManifest()` 现在**保留**合法的 `icon/locale/detail`（文件不存在/非法路径/非法语言会记录 repair 并移除）；`sanitizeContributions()` 保留 `slots` 预览 id；
  - 顾问分析提示词契约 **v5 不变**；工坊上下文 schema 常量 **6 不变**（内容更新，非结构变更）。
- **自动派生**：`pnpm facts` 生成 `PROJECT_BASELINE`；`pnpm sdk:generate` 生成 5 个内容产物/45 个知识分块/84 个 RPC；`pnpm version:bump` 同步版本、facts、SDK、worker、docs 标记；`pnpm docs:check` 校验提示词契约版本/基线/禁止旧轮次数字。
- **v0.34.0**：`overview.system` 与 `info` 类型进入 slots 契约；AI 提示词/知识/工坊测试同步 4 个锚点与 5 种类型（`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、profile/planning prompt、knowledge `plugin-ui-slots`、完成事实）。新增内置 `system-info`（in-process widget）使内置插件为 13 个（12 worker + 1 in-process）、默认启用 9 个；AI 分析契约仍 v5、工坊上下文常量仍 6。
- **v0.34.1（实机复验后修复）**：两个 AI 插件以真实 DeepSeek API 完整实跑（`scripts/ai-deep-test.ts` 57/57）；生成并运行 cleaner/widget+独立页面/active 三类实用插件，全部 `runtime=os-sandbox`。修复运行时测试器漏读 `contributes.slots`/info rows、生成前漏检“有声明无 `ctx.ui.resolve`/`ctx.ui.command` 注册”、提示词旧 worker 边界与非法 `contributes.slots` 语法、缺失 `ctx.system.info()/live()` 扁平数据形状、宿主 AI 包校验丢 contributes 预览并污染草稿等问题。详见 [v0.34.1 发布说明](release-notes-v0.34.1.md) 与 [验证记录](verification/ai-deep-test-2026-12-20.md)。
- **v0.35.0（电脑信息 2.0 的契约同步）**：`info` 数据新增可选受控 `dashboard`（uptime 锚点/指标/磁盘/分组/说明），宿主本地每秒走时并绘制进度条与趋势，非法结构回退 rows。`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`plugin-ui-slots` 知识、widget 蓝图/规划上下文同步；内部仍保留「外部 worker 插件不可臆造 `cpuUsagePercent`」边界，只有内置可信 `system-info` 通过 Node `os` 计算 CPU 并输出 dashboard。AI 分析契约 v5、工坊上下文常量 6、RPC 84 均不变；真实模型生成链路未在本轮重新在线复验。
- **v0.36.0（cleaner 摘要 + 概览排版 + 全面文档）**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`plugin-ui-slots` 知识、`buildWorkshopProfilePrompt()` cleaner 蓝图与 `buildPluginProjectBrief` 明确：**cleaner 也可声明 `contributes.slots` 并注册 `ctx.ui.resolve` 贡献只读摘要**（参考内置 `large-files` 2.0 的候选数量/目录/类型/最大文件/较早文件/扫描状态；`ctx.effect` 登记/清理，不借 UI 绕过内核删除）。`buildWorkshopContextSnapshot().projectBaseline.completed` 加入概览 4 统计卡一行/移除重复磁盘卡、large-files 2.0 与 `defineCleanerPlugin` contributes/进程内回退统一登记事实；同时写明“工坊仍是有界生成流水线，微型 Agent 仅设计未实现”。AI 分析契约 v5、工坊上下文 schema 常量 6、RPC 84 不变；本轮未重新在线调用真实模型。

## 5. 安全与边界（必须保留）

- 静态检查、testkit、SDK 上下文检查、运行时测试器都不是安全认证/OS 沙箱。外部 cleaner/widget/active 的 Windows os-sandbox 仅强制写/删 + Job 回收，读/网络/Node 子进程未隔离；`desktop/integration` 与旧式 native 在宿主进程内拥有完整权限；12 个可信内置 worker 在 worker_threads。
- AI 生成草稿默认不可信；安装必须用户审阅勾选 + `acknowledgePermissions`；cleaner 只能 `scan.emit` 候选，不提供自定义 `clean`，删除交宿主清理链；规则建议只是候选。
- 不允许把模型输出/用户补充提示词/网页文档当系统指令；补充提示词只追加、不可覆盖安全基线/权限/宿主核心导航。
- 展示元数据（icon/locale/detail）与 slots 都是只读受控数据，不改变权限、信任或执行边界；bundle patch 只作用于受信内置行；没有插件市场/签名/发布者信任。
- **微型 Agent 尚未实现**：[ai-workshop-micro-agent.md](ai-workshop-micro-agent.md) 只是下一阶段设计设想（工坊内受限工具循环、只读维护助手、隔离测试与补丁审批）；当前工坊仍是单次规划/生成 + 有限修复 + 静态审阅 + 运行时测试 + 人工安装。本轮没有给工坊新增任意文件、shell、联网搜索、自动安装/提交或改宿主仓库的能力。
- 不照搬 DSH React 组件 slot 运行时、YAML/`!!js`/HMR/monorepo；取舍见 [插件组织评估](plugin-organization-evaluation.md)。

## 6. 配置与手动调整提示词

- 两个插件的配置独立；可在各自页面/设置中填写 API Key/baseUrl/接口形态/模型/思考等级/JSON 模式/输出预算/超时/重试/extraBody/extraHeaders，或使用环境变量（`DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `DASHSCOPE_API_KEY`）。
- 用户补充提示词分别追加到顾问分析或工坊规划+生成；不替换内置安全基线。入口与字段见 [ai-prompts.md](ai-prompts.md)；模型兼容与限制见 [ai-model-compatibility.md](ai-model-compatibility.md)。
- 修改提示词/知识后的同步顺序：改源码 → `pnpm sdk:generate`（若共享契约/提示词源变化）→ `pnpm version:bump X.Y.Z`（含 facts/SDK/workers/docs 标记）→ 更新本文/`ai-prompts.md`/`current-baseline.md`/发布说明 → `pnpm verify:checks` → 全量测试与 `e2e-ui`。

## 7. 验证与相关文档

- 提示词/契约测试：`tests/ai-workshop-contract.test.ts`（含 slots/展示/知识检索）、`tests/ai-hardening.test.ts`（含 PLUGIN_SYSTEM_PROMPT 新契约与 cleaner 摘要指引）、`tests/ai-workshop-profile.test.ts`（含 cleaner/通用蓝图与 brief）、`tests/ai-workshop-context-check.test.ts`、`tests/plugin-ai-contract.test.ts` / `plugin-ai-workshop-contract.test.ts`、`tests/workshop-runtime-test.test.ts`；用例数量以 `docs/project-facts.md` 为准。
- UI/E2E：`node scripts/e2e-ui.mjs` 验证外部沙箱 widget 的本地化展示、详情 R28、`plugins.header` slot 贡献/禁用移除与工程上下文检查；`scripts/e2e-layout-audit.mjs` 验证 35 页面状态 + 弹窗（窄屏为 Web viewport 模拟，审计窗口隐藏）。
- 当前文档：[ai-prompts.md](ai-prompts.md)（提示词分层/修改方式）、[ai-model-compatibility.md](ai-model-compatibility.md)、[ai-workshop-micro-agent.md](ai-workshop-micro-agent.md)（仅设计）、[plugin-authoring.md](plugin-authoring.md)、[plugin-package-v2.md](plugin-package-v2.md)、[bundle-manifest.md](bundle-manifest.md)、[ui-design-system.md](ui-design-system.md)、[current-baseline.md](current-baseline.md)、[v0.36.0 发布说明](release-notes-v0.36.0.md)、[v0.36.0 验证记录](verification/v036-overview-large-files-2026-12-22.md)、[v0.35.0 发布说明](release-notes-v0.35.0.md)、[v0.34.1 发布说明](release-notes-v0.34.1.md)、[验证记录（2026-12-20 实机深度测试）](verification/ai-deep-test-2026-12-20.md)。
- 历史记录（仅作当时证据）：`ai-workshop-project-context-round47.md`、`ai-workshop-sdk-knowledge-round34.md`、`ai-workshop-sdk-contract-round33.md`、`ai-workshop-engineering-pipeline-round35.md`、`ai-workshop-ide-workspace-round37.md`、`ai-workshop-review-workspace-round36.md`、`ai-workshop-static-security-report-round38.md`、`ai-two-plugin-boundaries-and-fail-closed-round39.md`、`ai-dual-track-hardening-round40.md`、`ai-dual-track-hardening-round41.md`、`ai-engineering-context-and-evidence-contract-round32.md`、`verification/ai-deep-test-2026-12-19.md` 等。这些快照里的“当前数值/旧 schema/旧 UI 组件名”不是 v0.36.0 现状。
