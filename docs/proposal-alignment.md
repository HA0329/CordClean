# 开题报告 ↔ 仓库对齐表

> 目的：把《基于 Cordis 插件架构的 Windows 安全清理工具的设计与实现》开题报告中的声明，
> 逐条映射到仓库里的代码、测试和文档；写论文/答辩时只引用这张表和
> [项目事实表](project-facts.md)、[性能基准](benchmark.md) 的数字。
>
> 状态含义：✅ 已对齐；🟡 口径需注意（已实现但有边界）；🔴 待补（开题后优先处理）。

## 1. 已对齐的声明

| 开题报告声明 | 仓库证据 | 核对方式 |
| --- | --- | --- |
| 题目：基于 Cordis 插件架构的 Windows 安全清理工具 | README 标题、`package.json` description、`docs/thesis-outline.md` 题目 | `pnpm docs:check` |
| 当前版本 <!--cc:releaseTag-->v0.36.2.5<!--/cc:releaseTag-->（C 类全部离开宿主进程：rule-pack（v0.25.0）、scheduler、ai、ai-workshop（v0.26.0）均为可信内置 worker；显式 C 服务桥（rules/evaluator/cleaner/plugins/settings/egress/aiContext）、async 事件桥、Service 代理（ctx.ai/ctx.aiWorkshop）、宿主 [worker-audit]；12 个可信内置 worker、0 个 in-process、12 个 workerCBridge 白名单；推翻 v0.23.0 C 类进程内决策；v0.24.0 broker/预览、v0.23.0 B 类、v0.22.0 A 类、v0.21.0 工坊运行时测试器、v0.20.2 AI 上下限/内置评估、v0.20.1 V4.1 Flash、v0.20.0 OS 隔离 spike、v0.19.0 Worker-first、v0.18.0 闸门+自动化保持），自 2026-10 起持续迭代 | `package.json` 0.26.0；`git log` 2026-10-18 起 | `git log --reverse` |
| <!--cc:plugins-->13<!--/cc:plugins--> 个内置插件（<!--cc:defaultEnabledPlugins-->9<!--/cc:defaultEnabledPlugins--> 个默认启用） | `packages/core/src/manifest.ts` + 运行时 `ctx.plugins.list()` | [project-facts.md](project-facts.md) |
| 默认 38 个清理任务 | 运行时 `ctx.cleaner.list().length`（加载全部插件后） | [project-facts.md](project-facts.md) |
| <!--cc:rpc-->84<!--/cc:rpc--> 个 RPC 方法 | `packages/shared/src/rpc.ts` 的 `ApiMap` | `pnpm facts` |
| 插件可注册任务、卡片、状态项、命令、页面 | `packages/shared/src/plugin-api.ts`、`packages/core/src/domains/kernel/ui.ts` | `pnpm test:platform` |
| inject 声明依赖、effect 登记副作用、卸载回退 | `packages/core/src/domains/kernel/plugins.ts`；E7/E8 | `tests/e7-unload.test.ts`、`tests/e8-dependency.test.ts` |
| 六层删除安全链（路径策略—链接祖先—补偿链—执行器—隔离恢复—审计） | `packages/core/src/domains/safety/{path-policy,compensate,executor,quarantine,recycle-bin}.ts`、`domains/engine/history.ts` | `pnpm test:security`、`pnpm test:engine` |
| 补偿链七步复核 + `CleanTicket` 票据 | `compensate.issue()` 七步；执行器只接受 `isCleanTicket()`；nonce + 5 分钟 TTL + 一次性消费（见 D1） | `tests/compensate.test.ts`、`tests/engine.test.ts` |
| 取消清理返回已执行部分，不丢报告 | `executor.execute()` 返回 `ExecuteOutcome.cancelled`；`cleaner.clean()` 保留 partial report | `tests/engine.test.ts`、`tests/compensate.test.ts` |
| 隔离区保存副本 + manifest，可恢复 | `quarantine.ts`、`tests/quarantine.test.ts`、S-01 修复记录 | `tests/quarantine.test.ts` |
| 回收站逐项回执 | `recycle-bin.ts` 的 PowerShell JSON 回执 | `tests/recycle.test.ts`（如存在）/ `pnpm test:engine` |
| AI 顾问只接收脱敏画像、输出结构化 JSON | `plugins/ai/src/{profile,service}.ts`、`egress.ts` | `pnpm test:ai` |
| AI 工坊四道静态闸门（导出/契约、inject、manifest/权限、语法/危险 API） | `packages/shared/src/plugin-code.ts`、`packages/core/src/domains/kernel/{plugin-package,plugin-installer}.ts`、`plugins/ai-workshop` | `tests/ai-plugin-workshop.test.ts`、`tests/ai-workshop-plugin.test.ts` |
| 危险路径/链接祖先用例 | `tests/path-attack.test.ts`（14 条）、`tests/path-policy.test.ts`、`tests/fs-safety.test.ts` | `pnpm test:security` |
| 性能快照 | `docs/benchmark.md` + `docs/benchmark.json`（2026-11-23 在目标机重跑） | `pnpm bench`（Windows 目标机） |

## 2. 术语统一

| 开题报告 / 旧文档 | 仓库统一用 | 说明 |
| --- | --- | --- |
| `CleanupToken`（开题报告表 3） | `CleanTicket` | 代码与论文统一用 `CleanTicket`；建议把开题报告表 3 改成“补偿令牌（CleanTicket）” |
| “Cordis 插件架构” / “Cordis 插件框架” | 题目用“Cordis 插件架构”，技术章节可称“Cordis 插件框架” | Cordis 本身是框架；“插件架构”指本文在其上建立的清理领域架构 |
| “三层安全模型”（旧版论文大纲） | “六层删除安全链” | 旧大纲的“路径策略—隔离区—注册表备份”已过期，论文统一写六层 |
| “安全清理” | 删除行为可约束、可恢复、可审计 | 不是杀毒/防护软件；摘要第一段就要定义 |

## 3. 已补 / 待补差异（开题后优先）

### ✅ D1. 一次性令牌、执行前复核与持久化消费账本（2026-12-14 v0.8.0 深化）

- 现状：CleanTicket 增加 once + 5 分钟 TTL；执行器在真正删除前同步 consume()，同一票据第二次执行、超时执行都直接拒绝。
  check() 按签发时记录的 size/mtimeMs 复核，签发后同路径文件被替换会被跳过（reason=changed）。dryRun 预览不消费票据。
- v0.8.0 补强：消费记录同步追加到 `dataDir/audit/ticket-consumed.jsonl` 并 fsync；进程重启后已消费 nonce 仍被拒绝（`tests/ticket-ledger.test.ts`）；账本损坏/不可写时 fail-closed（`ledger-unavailable`）。
- 证据：`tests/safety-hardening.test.ts`（重放/过期/替换/mtime 变化/dryRun 不烧票）、`tests/ticket-ledger.test.ts`（跨重启重放/损坏账本）。
- 残余：桌面端按单实例运行，账本不是多进程并发事务锁，也不防同一用户拥有数据目录写权限后的恶意篡改；票据本身仍不落盘，只持久化消费记录。

### ✅ D2. AI 根建议的扩权闸门与只读分析范围（v0.8.0 分权）

- 现状：AI 建议不再写入 `analysis.roots`，只写入新增的 `analysis.readOnlyRoots`；`large-files` / `duplicates` / `empty-dirs` 可扫描只读根，但不为其声明清理辖区，清理时由路径策略以 outside 拒绝。
- 宽目录（AppData/Desktop/Downloads/Windows/Program Files 等）在 AI 根建议中禁用且提交时过滤；盘符根不可选。
- 证据：`tests/analysis-root-separation.test.ts`（只读根不进入清理 roots/rootOf）；设置页扫描范围拆成两组展示，只读根可即时移除。
- 兼容边界：手动 `analysis.roots` 仍沿用既有行为，可被内置分析插件声明为清理辖区；本轮是兼容式分权，并未把所有手动扫描根自动视为只读。手动根的授权仍由用户在设置页显式添加。

### ✅ D3. preflightDirectory 不再让大目录整体跳过（2026-11-23 已修）

- 现状：预检改为只检查顶层目录可读性，不再递归 open(file,'r+')；超过 5000 项、只读子项都不再阻塞，删除降级为逐项执行（先 clearDirectory 再删空目录），失败子项如实返回 ok:false，已释放字节照实计入，不再静默跳过。
- 证据：	ests/safety-hardening.test.ts（5001 项目录被完整删除、只读文件不再阻塞）、	ests/in-use.test.ts（预检语义改为顶层可读性）；功能探针：5001 项目录 reedBytes=5001、目录已删除。
- 残余：逐项删除时若个别子项被占用，会留下部分内容并返回失败结果（不再保证「要么全删要么不动」）。
### 🟡 D4. “唯一删除入口”的内部维护例外（已收敛为受控通道）

- 现状：执行器新增 `deleteInternal(path, reason)` 受控内部通道，按 reason 校验前缀（`recycle-bin`/`startup-entry`/`quarantine`/`logs`/`plugin-staging`/`generated-plugins`）；`startup`、`recycle` 插件已改用它，插件内不再有 `fs.unlink`/`deletePath` 直删。`plugin-installer` 暂存/插件包卸载、`mover` 删源、隔离区目录清理也已收敛到该通道（cleanup/deleteSource 回调）；只剩日志轮转（logger 基础设施，无 ctx）属于已记录例外。
- 论文写法：写“**用户数据**删除统一经补偿链 + 执行器；内部维护路径经执行器受控通道或模块内维护删除”，并指向 [威胁模型](threat-model.md)。不要写“所有文件删除都只有一个入口”。
### ✅ D5. 性能快照已在目标机重跑（v0.6.10）

- 现状：2026-11-23 在 Windows 11（Ryzen 5 5600 / 12 线程 / Node 24.22.1）用 v0.6.10 重跑 `pnpm bench`，`docs/benchmark.md` 与 `docs/benchmark.json` 为同一次快照（6.5 ms / 167.6 ms / 25 786 文件·秒^-1 / 2 031 文件·秒^-1）。
- 注意：性能数字随机器与磁盘状态波动，论文表 6-2 引用时写清本次快照的日期、CPU/内存/磁盘、Windows 版本与 commit。

### ✅ D6. 递归删除绕过受保护目录名（2026-11-23 已修）

- 现状：执行器在目录递归删除/清空前扫描子树，命中 `.git`、`.venv`、`.idea`、`.vscode`、微信/QQ 数据目录等受保护名即整项拒绝，不再把受保护目录随父目录一起删掉。
- 证据：`tests/safety-hardening.test.ts` 两条用例；独立审计 P0（2026-11-23）。
- 残余：这是删除前的额外一次全树遍历（大目录 IO 成本约 +1 遍），极端超大目录的扫描时间与删除本身同量级。
### ✅ D7. 隔离区 purge 路径穿越（2026-11-23 已修）

- 现状：`manifest.jsonl` 行结构校验；`storedName` 必须是单层文件名且解析后位于会话目录内，非法记录丢弃并告警；`restore()` 校验原路径必须是绝对路径且不在隔离区内。
- 证据：`tests/quarantine.test.ts` 3 条篡改用例（相对路径穿越、绝对路径、非法恢复目标）。
- 残余：恢复目标已加路径策略校验（D-75：系统目录/辖区外一律拒绝）；同用户仍可篡改清单把目标指向「当前允许清理范围内」的其他位置；清单 HMAC 签名仍未做（密钥与清单同目录同用户可读，收益有限，留作后续）。
### ✅ D8. 插件页面进入宿主左侧边栏（2026-12-14 v0.9.0 补强）

- 现状：宿主侧边栏新增独立「插件页面」分组（位于侧边栏顶部），由 `state.plugins` + `state.uiEntries` 动态驱动：
  - v2 插件包声明 `manifest.client = {"mode":"page","entry":"client/index.html"}`，启用后自动挂载入口（标题取 `manifest.name`）；
  - 运行时 `contributes.pages[]` 也可贡献多个入口（标题取 `page.title`）；
  - 插件页面在主内容区以 `sandbox="allow-scripts"` iframe 渲染，支持 `cordclean/plugin-page` bridge；禁用/卸载后入口自动消失。
- 架构边界：核心导航（概览/扫描与清理/插件/AI 插件工坊/AI 清理顾问/历史与隔离区/设置）不可被插件替换或修改；插件只能追加独立分组的页面入口，不能注入宿主 DOM。AI 插件工坊提示词已同步指引生成带页面的插件。
- 证据：`tests/plugin-nav.test.ts`（路由/贡献纯函数）、`tests/ui-template-integrity.test.ts`（宿主接线与 sandbox）、Electron E2E 临时 v2 插件包安装→侧边栏出现→主内容区 iframe→禁用后移除；`docs/ai-prompts.md` 与 `docs/release-notes-v0.9.0.md`。

### ✅ D9. 壳层自托管：核心页面成为 core-shell 贡献（2026-12-14 v0.10.0 推进）

- 现状：核心页面元数据（6 分组 / 7 页面）集中到纯数据贡献表 `packages/ui/src/shell/core-pages.ts`；`navigation.ts` 仅 re-export 以保持兼容；视图绑定由 `shell/core-shell.ts` 的 `CORE_SHELL_VIEWS / resolveCoreShellView` 提供，`App.vue` 不再维护本地 `views` 表。
- 统一组合：`shell/compose-shell.ts` 把 core-shell 贡献与插件页面贡献组合为同一 `ShellGroupView/ShellAreaView` 模型；`SidebarNav.vue` 只渲染 `filteredGroups`，核心与插件页面共用搜索/选中态/键盘焦点/徽标；插件页面分组置顶，核心分组顺序不变。
- 边界：核心页面仍由宿主可信代码实现（不动态下载/不执行第三方核心页代码）；插件只能追加「插件页面」分组，不能修改核心导航；签名包/插件市场本轮明确不做。
- 证据：`tests/shell-composition.test.ts`（核心贡献完整性、插件分组置顶、搜索过滤）、`tests/ui-template-integrity.test.ts`（App/Sidebar 不再硬编码视图/分组）、Electron E2E（临时 v2 插件包→宿主侧边栏入口→主内容区 iframe→禁用后移除）。

### ✅ D10. 两个 AI 插件的全流程体验与信息展示（2026-12-14 v0.11.0）

- 新增共享 `AiFlowSteps.vue`：AI 清理顾问显示「配置接口 → 准备输入 → 发起分析 → 审阅建议」；AI 插件工坊显示「启用与接口 → 描述需求 → 工程计划 → 生成与校验 → 人工审阅安装」；完成/进行中/待办/错误状态与每步提示均来自真实状态，支持响应式与 `aria-current`。
- AI 顾问：状态栏增加提示词来源（默认/自定义字数）与上下文/截图摘要；结果增加四项计数概览（建议/规则/推荐清理项/扫描根）与「查看上次结果」锚点；空态图标统一 SectionIcon。
- AI 工坊：顶部状态栏增加提示词来源；审阅区增加草稿信息总览（文件与体积、类型与界面、权限声明、校验状态）；移除旧的三步重复工作流，统一由顶部流程条展示。
- 边界：仅展示层改进，不改变执行/安装授权；结果概览不是执行许可，草稿权限仍是审阅声明而非运行时沙箱；签名包/市场不做。
- 证据：`tests/ui-template-integrity.test.ts` 新增断言；`ai-view-model` / `ai-workshop-view-model` 既有回归通过；E2E 7 页面与插件侧边栏回归通过。

### ✅ D11. 插件页面入口元数据 client.nav（2026-12-14 v0.12.0）

- 现状：`PluginClientDeclaration` 新增可选 `nav: { label?, icon?, order? }`，`validatePluginManifest` 严格校验（label 1..24 字符、icon 白名单、order -1000..1000 整数）；非 page 模式声明 nav 仅警告并忽略；未知字段仅警告。
- `UiPageContribution` 新增可选 `order`（`icon` 已有）；`plugin-nav.ts` 使用 `client.nav` 与运行时 page 的 icon/order：标题优先 nav.label、图标白名单归一化（默认 puzzle）、按 order 稳定排序；`compose-shell.ts` 使用贡献图标。
- AI 工坊 `prepareWorkshopDraft` 与 `normalizePluginManifest` 修复客户端入口时保留 nav；提示词/契约/规划器指导生成 `client.nav`；签名包与插件市场仍不做。
- 证据：`tests/plugin-nav-metadata.test.ts`（合法/非法 metadata、排序、label/icon、运行时 page icon/order）；`tests/plugin-nav.test.ts` / `shell-composition.test.ts` / `ai-hardening.test.ts` / `ai-workshop-contract.test.ts` 同步。

### ✅ D12. 插件包本地测试套件 testkit（2026-12-14 v0.13.0）

- 现状：新增 `pnpm plugin:test <目录> [--json] [--no-stage]`，复用安装端 `inspectPluginPackage` / `stagePluginPackage` / `checkPluginSource` / `validatePluginRelativeImports`，做清单/兼容/入口/包内全部脚本/相对导入检查，并在临时目录执行真实复制与路径/限额校验；不执行插件代码、不安装依赖、不写正式 plugins。
- 报告列出错误/警告与检查项，退出码 0/1/2；`--json` 供 CI/工具消费；`--no-stage` 可关闭暂存演练。
- 边界：静态检查与暂存演练不是运行时沙箱、安全认证或安装授权；最终安装仍需人工确认与宿主校验；签名包/市场不做。
- 证据：`tests/plugin-testkit.test.ts` 4 用例（合法包/危险入口/隐藏 helper 危险 API/断链相对导入/非法 nav/缺失入口/关闭暂存）；`docs/plugin-testkit.md`。

### ✅ D13. 插件能力边界加固阶段一：全包源码静态契约（2026-12-14 v0.14.0）

- 现状：新增 `auditPluginPackageSources`，检查包内全部服务端 `.mjs/.js`（排除 `client/`）与相对导入；helper 使用 `checkPluginSource(..., { entryShape: false })` 只做危险 API/import 画像，不要求独立插件形状；`checkPluginSource` 新增可选 `entryShape`（默认 true 兼容）。
- 接入：`inspectPluginPackage` 报告 helper 错误/警告；`stagePluginPackage` 复制前与暂存副本各审计一次（`package-source-check-failed`/`staged-source-check-failed`）；`PluginManager.loadModule` 启用/重载前复核 helper，防止安装后替换。
- 边界：静态检查不是 OS 沙箱；不实现 fs/network/subprocess 运行时拦截，native 插件仍以宿主权限运行；签名包/市场不做。
- 证据：`tests/plugin-source-audit.test.ts`（helper 未声明 fetch、入口断链相对导入、合法 helper 无误报）；`plugin-testkit` 复用同一 inspect 审计。

### ✅ D14. Worker 运行时能力守卫、规则 schema v2 与增量目录索引（2026-12-14 v0.15.0）

- **Worker 运行时能力守卫**：legacy worker 插件内实际包装 fs/fs.promises、http/https/http2/net/tls/dgram/dns、global fetch/WebSocket、child_process、process.binding/dlopen/worker_threads；默认全拒绝，按 `plugin.capabilities` 在 setup 前更新；fsRoots 做 realpath 最近祖先校验与 fd 白名单；测试验证越界 fs/network/subprocess 实际调用抛 `CAPABILITY_DENIED`，允许目录与声明能力后放行。边界：只覆盖 worker 插件；native Cordis 包插件仍进程内 + 静态契约；不是 OS 沙箱。
- **规则 schema v2**：`CURRENT_RULE_SCHEMA_VERSION=2`、`normalizeRuleSchema()` v1 兼容迁移、非法版本拒绝；RulesService 接入；内置规则包声明 schemaVersion 2。
- **增量目录枚举索引**：`createWalkIndex()` + `walk({ index })` 目录列表缓存（mtime+ctime 失效、逐文件 lstat、4096 LRU）；rule-pack 跨规则/扫描复用；测试覆盖命中、大小更新、增删失效。
- 证据：`tests/worker-capability-guard.test.ts`、`tests/rule-schema.test.ts`、`tests/walk-index.test.ts`；`docs/runtime-capability-guard.md`、`docs/rule-schema-and-scan-index.md`。

### ✅ D15. 大架构改造前置基线同步（2026-12-14 v0.16.0）

- 新增 [docs/current-baseline.md](current-baseline.md) 作为下一阶段（native Cordis Worker-first + OS 级隔离）前的统一现状入口：能力矩阵、信任边界（native 仅静态契约；legacy worker 有 JS 层守卫但非 OS 沙箱）、文档/提示词地图、未完成边界与下一阶段验收前置。
- AI 提示词同步：AI 清理顾问 `DEFAULT_SYSTEM_PROMPT` 升级到契约 v4（新增规则建议只是候选、需 schema v2 校验/人工确认）；AI 工坊 `PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、profile 指引、工程规划 prompt 同步 `pnpm plugin:test`、client.nav、全包静态契约与 legacy worker/native 边界；工坊 `projectBaseline.asOf` 从 `round46` 更新为 `v0.16.0`，删除过期的测试/事实表陈述；测试断言同步。
- 文档/导师简报同步：修正 `external-proxy.ts` / `worker-host.ts` 过期边界注释，重写 `docs/architecture.md` / `docs/threat-model.md` 的外部插件信任边界；更新 `docs/plugin-package-v2.md` 的权限/安装/检查流程；README/导师简报中的 82 RPC、395 规则、1155 测试、候选根 416/命中 142/拦截 6 等当前口径，以及过时安全声明；`docs/plugin-testkit.md`、`docs/runtime-capability-guard.md`、`docs/rule-schema-and-scan-index.md` 与 `docs/ai-prompts.md` 保持同步。
- 边界：本轮只做基线对齐，**不实施** native Worker-first、OS 沙箱、签名包或插件市场；不夸大旧版 worker JS 守卫。

### ✅ D16. 自动派生项目基线与 docs:check（2026-12-14 v0.17.0）

- `pnpm facts` 同时生成 `packages/shared/src/project-baseline.generated.json`（version/asOf、facts 计数、promptContracts、能力开关）；`packages/shared/src/project-baseline.ts` 导出 `PROJECT_BASELINE` / `formatProjectBaselineSummary()` / `PROJECT_BASELINE_AS_OF`。
- AI 清理顾问 `DEFAULT_SYSTEM_PROMPT`（契约 v5）通过 `PROJECT_BASELINE.asOf` 与 `CURRENT_RULE_SCHEMA_VERSION` 插值；工坊 `PLUGIN_SYSTEM_PROMPT`、`buildWorkshopProfilePrompt`、工程规划 prompt、`projectBaseline.asOf/facts/focus` 与 `WORKSHOP_CONTEXT_SCHEMA_VERSION=5` 全部从 `PROJECT_BASELINE` 派生；不再手写当前版本、测试数或规则数。
- `docs:check` 新增：派生基线 vs `docs/project-facts.json` / `package.json` / SDK meta 的版本与计数一致；AI 顾问契约版本、工坊上下文 schema 版本与 docs/ai-prompts 一致；提示词/工坊源文件必须引用 `PROJECT_BASELINE` 与 `CURRENT_RULE_SCHEMA_VERSION`，禁止 `round46`/`第四十六轮`/`2026-11-30` 与硬编码 `projectBaseline.asOf`；README/current-baseline/benchmark/proposal 当前版本同步；并修复 facts 中内置插件 defaultEnabled/ids 解析。
- 证据：`pnpm facts`、`pnpm docs:check`、`tests/ai-hardening.test.ts`、`tests/ai-workshop-contract.test.ts`；具体验证见 [release-notes-v0.17.0.md](release-notes-v0.17.0.md)。

### ✅ D17. 安装入口闸门与自动化校验加固（2026-12-15 v0.18.0）

- **安装入口闸门**：`plugins/install-package`、`plugins/install-native`、`plugins/install`、`ai/plugin/install` 在 RPC 层强制 `acknowledgePermissions: true`，缺失时在落盘/import 前拒绝；`plugins/install`（旧式 worker 单文件）与 `plugins/install-native`（原生 Cordis 单文件）在 `import()` 前执行 `validatePluginCode` 静态校验；UI 插件包/本地插件弹窗要求审阅勾选后才启用安装；工坊 `installGate` 将本地静态报告 `blocked` 纳入闸门；`eval`/`new Function` 纳入静态契约禁止项。native 插件仍在宿主进程内运行，静态闸门不是 OS 沙箱。
- **自动化校验加固**：`pnpm facts:check` 只读比较 `docs/project-facts.json`（忽略 `generatedAt`/`commit`）、`packages/shared/src/project-baseline.generated.json` 与 `docs/project-facts.md`；CI 改用 `facts:check` 并新增 `product:baseline:check`、`ui:layout:check`；修复 `check-product-baseline.mjs` 的 CRLF 解析缺陷（此前 `manifest.ts` 为 CRLF 时 12 个插件全报 missing），新增 CRLF 回归测试；`docs:check` 扩至 22 文件，新增规则数派生校验与 `271/401` 旧口径禁止，修复 `rule-pack` 文案 `271→265` 与 `extra.json` 硬编码数字漂移；新增 `pnpm verify:checks` 聚合静态门禁。
- **证据**：`pnpm verify:checks`、`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm exec vitest run`、`pnpm build`、Electron E2E；新增/更新测试见 `tests/plugin-package-api.test.ts`、`tests/workshop-api.test.ts`、`tests/plugin-workshop-contract.test.ts`、`tests/ai-workshop-view-model.test.ts`、`tests/product-baseline.test.ts`；具体验证见 [release-notes-v0.18.0.md](release-notes-v0.18.0.md)。

### ✅ D18. 外部 native 插件 Worker-first（worker_threads + RPC façade）（2026-12-15 v0.19.0）

- **范围**：只迁移外部 v2 `plugin.json` 包中的 `kind=cleaner/widget/active` 到 worker_threads；内置 12 插件、`desktop/integration` 外部包与旧式单文件 native 插件保持宿主进程内；`CORDCLEAN_NATIVE_WORKER=0` 可作排障回退。
- **架构**：`NativeWorkerProxy`（内联 worker 运行时 + 宿主代理）提供 RPC façade：`cleaner`（仅 `define`+`scan`）、`ui`（resolve/command/emit/notify）、`system`（只读 env 快照 + 异步查询）、`pathPolicy`（`addRoot` 代理；不代理 `addClearRoot`）、只读 `settings`、`effect/on/emit/logger`；`window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress` 明确不支持。任务/UI 解析器/命令/清理辖区随 worker 停用/崩溃回收；配置更新先在当前 worker 校验，再重启 worker 重新 apply；worker 未捕获异常只把该插件标记 error，不影响宿主。
- **宿主唯一删除入口**：worker 任务只支持 `scan` 候选；传入 `clean` 回调会在 `define` 阶段被拒绝；文件/目录删除只走宿主清理引擎/补偿链/执行器；`scan` 的路径策略、去重、截断与覆盖完整性由宿主执行与交叉核验。
- **提示词/基线**：`WORKSHOP_CONTEXT_SCHEMA_VERSION` 5→6；AI 工坊提示词/契约/工程上下文/`docs/ai-prompts.md`、`docs/native-worker-runtime.md`、`docs/threat-model.md`、`docs/plugin-package-v2.md` 同步 worker 边界；`PROJECT_BASELINE` 能力标记新增 `nativeRuntime=worker-first-external` 与 `nativeWorker`（transport/externalKinds/inProcessKinds/rpcFacade/hostSoleDeleter/osSandbox=false），`docs:check` 强制校验。
- **边界**：worker_threads 共享宿主进程与 Node 运行时，**不是 OS 沙箱/OS 级隔离**；无 Job Object/受限令牌/Low IL/ACL/独立子进程；worker 仍可 import Node fs；静态契约（禁直删/网络/子进程/`eval`）非运行时强制；desktop/integration 与内置插件仍拥有完整宿主权限；自定义 `clean` 是本轮兼容性收紧。
- **证据**：`tests/native-worker-runtime.test.ts`（cleaner 扫描+宿主隔离区删除、widget UI RPC/事件/通知、active、desktop/integration 进程内、自定义 clean 拒绝、配置校验/更新、扫描取消、worker 崩溃隔离）；`pnpm verify:checks`、全量测试、typecheck、build、Electron E2E（widget 插件 worker 运行时）；详见 [release-notes-v0.19.0.md](release-notes-v0.19.0.md)。

### ✅ D19. Windows OS 级隔离可行性 spike（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界）（2026-12-15 v0.20.0）

- **目标**：Phase 3 只做可行性 spike，回答“独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界”能否在 Windows 落地、残余边界是什么；不接入生产、不承诺完整 OS 沙箱。
- **原型**：`spike/os-isolation/`——`SandboxLauncher.cs`（C# P/Invoke，Add-Type 编译，无新 npm 依赖）+ `run-spike.ps1` + `probe.mjs` + `run.mjs`；参考 DSH `dsh-sandbox-windows-acl` 的 `WRITE_RESTRICTED` 受限令牌、logon SID + Everyone + 路径派生能力 SID（`S-1-4-a-b`）、Low IL、令牌默认 DACL 能力 SID、Job Object `KILL_ON_JOB_CLOSE` 与 fail-closed spawn。
- **实测（Win11 10.0.26100，Node 24.24.0，标准用户；PowerShell 7.6.6 与 5.1 均通过）**：allowed 写/读/删允许；outside 写/删 `EPERM` 且 sentinel 保留；lowonly（Low 标签、无能力 ACE）写 `EPERM`；Job kill-on-close 生效（400ms 关 Job，1.5s 后写 marker 的子进程未写出）；临时目录清理成功。
- **实测残余**：outside 读允许（读未隔离）；回环 TCP 允许（网络未隔离）；Node 子进程可创建（进程创建未禁止）；`cmd.exe` 子进程失败（工具兼容性风险）；Job 内存上限已配置 192MB 但未压力验证；无 CPU/IO/句柄配额。
- **明确边界**：Everyone 广泛授权对象/硬链接/ACL 可写路径未验证或已知风险；未实现 `FILE_DELETE_CHILD` Deny、per-session temp SID/撤销缓存、read-only 模式、ACL 修复/诊断、生产 IPC、Job breakaway、部署/CI；`PluginManager`/worker 运行时未切换到独立子进程；生产仍是 worker_threads（非 OS 沙箱）。
- **证据**：`tests/os-isolation-spike.test.ts`（1 用例；非 Windows 跳过）、`docs/os-isolation-spike.md`、`spike/os-isolation/README.md`、`pnpm verify:checks`、全量测试/typecheck/build/E2E；详见 [release-notes-v0.20.0.md](release-notes-v0.20.0.md)。
- **结论**：局部可行；生产化需另行评审与实施，不在 v0.20.0 范围；不得宣称“插件已 OS 沙箱化”。

### ✅ D20. AI 双插件 V4.1 Flash 接口适配与工坊深度验证（2026-12-15 v0.20.1）

- **真实接口发现与修复**：官方 `/models` 只返回 ID → `mergeKnownModel` 用内置目录补齐 1M/393K/视觉/推理等级（远端显式字段优先）；`deepseek-v4.1-flash` 等写法被官方 400 拒绝 → 别名归一化到 `deepseek-flash`；SSE token 级框架开销使 `maxTokens*12` 字节上限误判超限 → `streamResponseLimit` 8–64MB；chat 流带 `stream_options.include_usage` 并解析 usage；工坊规划 4000 输出预算被思维链吃满 → 8K–32K + 截断/校验反馈重试；计划 `scanScope` 字符串/对象容错；plan/draft 文件树比对忽略宿主生成的 `plugin.json`；草稿 `notes` 取工具参数。
- **生成能力与边界**：提示词/契约补充外部 cleaner/widget/active 的 worker 服务子集、`export function Config(raw)` 默认配置、禁止自定义 `clean` 回调、丰富度要求（多文件/Config/声明式 UI/页面 bridge/覆盖证据/空态错误取消）。
- **真实深度测试**：`scripts/ai-deep-test.ts`（顾问 + 工坊；Key 只走环境变量、临时目录、不落盘）；真实生成并安装运行：丰富 cleaner（3 文件 / 762 行 / Config / 3 卡片+1 状态+2 命令 / 覆盖 scanned+excluded / 真实扫描 3 项）、独立页面 widget（2 文件 / 806 行 / 5 卡片+2 命令+bridge 页面）、active（2 文件 / 定时事件+通知+命令）、modify、repairFile、危险能力请求安全替代/拒绝；`scripts/ai-live-verify.ts` 16/16；新增单测 +4，facts 143 文件/1178 用例。
- **证据**：[ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)、[ai-model-compatibility.md](ai-model-compatibility.md)、[release-notes-v0.20.1.md](release-notes-v0.20.1.md)、`tests/ai-{config-defaults,model-metadata,stream-analyze,workshop-plugin,workshop-contract}.test.ts`。
- **边界**：模型生成质量仍受模型波动影响；真实 UI 视觉只在生成插件安装后验证 RPC/页面入口，未做完整浏览器截图验收；测试 Key 为临时 Key，已按约定不落盘；OS 隔离生产化仍未开始。

### ✅ D21. AI 接口配置上下限放宽与内置插件升级改造评估（2026-12-15 v0.20.2）

- **AI 接口上下限**：`packages/shared/src/ai-limits.ts` 统一输入 131,072–4,194,304（默认 262,144）、输出 131,072–1,048,576（默认 131,072）、超时 10s–30min（顾问 300s/工坊 600s）、重试 0–10（默认 2）、未知模型回退 1M/393K、流式响应 16–256MB、非流式 4–64MB；配置、服务收敛、工坊、UI、脚本、测试与文档同步；实际请求仍按模型元数据/目录收敛（V4.1 Flash 输出 393,216）。
- **内置插件评估**：[builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md) 按 12 个内置插件的 `inject`/清理方式/宿主依赖分级：A 类 `shortcuts/empty-dirs/large-files/duplicates` 可优先 Worker-first 试点（需打包自包含 ESM、Config 函数化、`settings.onChange` 通知、性能回归）；B 类 `recycle/startup/registry/leftovers` 需宿主注册表/回收站/备份清理代理协议；C 类 `rule-pack/scheduler/ai/ai-workshop` 保持宿主进程内（可信规则/编排/AI）。本轮不改写内置运行时。
- **验证与边界**：新增 AI 限额单测；`pnpm facts` 143 文件/1180 用例；全量测试/typecheck/build/E2E/verify:checks；真实 `max_tokens=131072` 探测 HTTP 200；OS 隔离生产化仍暂缓，生产运行时仍为 worker_threads。


### ✅ D22. AI 工坊运行时测试器 MVP 与日志驱动修复闭环（2026-12-18 v0.21.0）

- **运行时测试器 MVP**：新增 `ai/workshop/runtime-test` RPC 与报告契约 `WorkshopRuntimeTestReport`（`packages/shared/src/workshop-runtime.ts`）；`packages/host/src/workshop-runtime-test.ts` 在临时数据目录创建夹具包并启动独立子进程 `workshop-runtime-child.ts`，在临时 dataDir + 临时夹具（TEMP/TMP/LOCALAPPDATA/APPDATA/USERPROFILE/HOME 重定向、移除密钥/凭据环境变量）中启动真实内核 + worker，对生成的 cleaner/widget/active 插件执行 install → enable(active+worker) → Config 默认值/热更新 → tasks → 只读 scan → UI resolver → commands → disable → uninstall 的逐步测试；不调用 clean、不自动安装依赖；宿主 60s 硬超时后终止子进程；desktop/integration、含依赖或静态校验失败草稿返回 skipped/failed 并说明原因；报告将临时路径脱敏为 `<data>/<package>/<fixture>/<tmp>`，issue 尽量按文件名/堆栈定位到草稿文件；`pnpm build` 同步构建 `apps/desktop/dist/workshop-runtime-child.mjs` 供 Electron/生产使用；
- **日志驱动修复闭环**：工坊页面新增 `AiWorkshopRuntimeReport.vue` 面板（步骤、问题、脱敏日志、运行/重跑）；带文件的问题提供「用日志修复此文件」按钮：`collectRuntimeRepairErrors` / `buildRuntimeRepairContext` 把该文件静态校验错误 + 运行时错误 + 失败步骤/日志摘录汇总进既有 `ai/workshop/repair-file` 的 errors/context（不改提示词契约），模型返回先进入现有 Diff 预览，用户确认后只应用该文件并重新校验；草稿指纹变化后旧报告自动失效；
- **边界（如实声明）**：worker_threads 共享宿主进程/Node，**不是 OS 沙箱/OS 级隔离**；运行时测试通过不等于安全认证或安装授权；测试器通过 env 覆盖引导插件扫描临时夹具，但不会也不可能阻止插件硬编码读取真实目录（只读）或绕过 Node 权限；不执行 clean、不安装第三方依赖；OS 隔离生产化仍按用户要求暂缓；
- **测试/验证**：`tests/workshop-runtime-test.test.ts` 9 用例（合格 cleaner/widget、扫描/apply 失败、desktop/依赖/语法失败、RPC 契约、密钥 env 不泄漏、日志脱敏路径）；`tests/ai-workshop-view-model.test.ts` 新增运行时日志→修复提示纯函数测试；`pnpm facts` 144 文件 / 1192 用例 / 83 RPC；`pnpm verify:checks`、全量 vitest、typecheck/typecheck:ui、build、Electron E2E 见验证记录；编译产物 `workshop-runtime-child.mjs` 手工 smoke 通过；
- **证据**：[docs/verification/workshop-runtime-tester-2026-12-18.md](verification/workshop-runtime-tester-2026-12-18.md)、[release-notes-v0.21.0.md](release-notes-v0.21.0.md)、`packages/host/src/workshop-runtime-{test,child}.ts`、`packages/ui/src/components/AiWorkshopRuntimeReport.vue`、`packages/ui/src/views/ai-workshop-runtime-repair.ts`、`tests/workshop-runtime-test.test.ts`；

### ✅ D23. 可信内置 A 类插件 Worker-first 迁移（2026-12-19 v0.22.0）

- **范围**：按 v0.20.2 评估，将 A 类 4 个纯扫描内置插件 `shortcuts`、`large-files`、`duplicates`、`empty-dirs` 迁移到新架构；`source` 仍 `builtin`、不可卸载、任务/配置/UI 生命周期保持；B 类（`recycle/startup/registry/leftovers`）与 C 类（`rule-pack/scheduler/ai/ai-workshop`）共 8 个继续进程内；
- **可信内置 worker 包**：各插件 `src/worker-entry.ts` 复用既有 setup/扫描逻辑（`large-files`/`duplicates`/`empty-dirs` 抽取可复用 setup 并保留进程内默认导出）；`scripts/build-builtin-workers.mjs` 用 esbuild 打包自包含 ESM `builtin-workers/<id>.mjs`（4 个约 70–82 KB，不残留 `@cordclean/*` 导入）；`scripts/plugins/builtin-plugins.json` 显式登记 `runtime=worker`/`workerEntry`/`workerKind`/`workerServices`，生成到 `packages/core/src/manifest.ts`；`pnpm plugins:generate`、`pnpm plugins:check`（含 worker 产物 drift）、`scripts/build-desktop.mjs` 复制到 `apps/desktop/dist/builtin-workers/`；
- **运行时扩展**：`PluginManagerService` 对内置 worker 记录使用同一 NativeWorkerProxy（worker_threads + RPC façade；任务只支持 scan 候选、删除走宿主唯一入口）；新增 worker `settings-changed` 推送 + worker 内 `ctx.settings.onChange` 真实回调（`NativeWorkerProxy.updateSettings`，宿主订阅 `ctx.settings.onChange`，不重启 worker）；`PUBLIC` 加入插件环境白名单；`CORDCLEAN_BUILTIN_WORKER=0` 或产物缺失时回退进程内；
- **验证**：新增 `tests/builtin-a-workers.test.ts` 7 用例（产物/manifest 元数据；shortcuts 生命周期/配置热更新；shortcuts 夹具 .url 死链 + Startup 切换；large-files 夹具 + settings 实时新根；empty-dirs 夹具空目录；duplicates 夹具哈希；回退开关）；既有 4 插件契约/假阳性/worker 测试通过；`pnpm facts` **145 文件 / 1199 用例 / 83 RPC**；全量 vitest/verify:checks/typecheck/build/E2E 见验证记录；
- **边界（不夸大）**：worker_threads 共享宿主进程/Node，**不是 OS 沙箱**；A 类可信内置源码仍为可信代码（不经过外部安装审批），但无删除执行权；OS 隔离生产化仍暂缓；AI 提示词内容同步 A 类 worker 事实，契约仍顾问 v5 / 工坊 schema 6；
- **证据**：[docs/verification/builtin-a-workers-2026-12-19.md](verification/builtin-a-workers-2026-12-19.md)、[release-notes-v0.22.0.md](release-notes-v0.22.0.md)、`builtin-workers/*.mjs`、`scripts/build-builtin-workers.mjs`、`packages/core/src/domains/kernel/{plugins,native-worker-proxy}.ts`、`tests/builtin-a-workers.test.ts`；

### ✅ D24. B 类 privileged worker 迁移与 C 类 trusted-core 收口（2026-12-19 v0.23.0）

- **B 类迁移**：`recycle/startup/registry/leftovers` 信任清单与 worker 产物（workerCustomClean=true）；`NativeWorkerProxy` 新增可信 `clean` 桥、取消消息、`executor.deleteInternal` 宿主代理（仅 allowCustomClean 可信内置 worker 可调用）；外部 worker 仍拒绝自定义 clean。
- **C 类收口**：`rule-pack/scheduler/ai/ai-workshop` 显式 `runtime=in-process` + `trustTier=trusted-core`，无 worker 入口/产物；原因：依赖 rules/evaluator/plugins/settings 写/AI 与窗口等高权限宿主服务，暴露给 worker 会显著扩大攻击面；本轮按架构决策保持受信宿主进程内。
- **边界**：B 类为可信 privileged worker（非 OS 沙箱）；注册表/.reg 备份/PowerShell 操作仍在 worker 内由可信插件代码执行；仅 deleteInternal 经宿主执行器代理；未新增 RPC（83）；提示词契约仍顾问 v5/工坊 schema 6。
- **验证**：`tests/builtin-b-workers.test.ts`（4 用例）、`tests/builtin-a-workers.test.ts` 更新 8 worker；全量 vitest/verify:checks/typecheck/build/E2E 见验证记录；facts 146 文件 / 1203 用例 / 83 RPC。
- **证据**：[verification/builtin-bc-workers-2026-12-19.md](verification/builtin-bc-workers-2026-12-19.md)、[release-notes-v0.23.0.md](release-notes-v0.23.0.md)、`builtin-workers/*.mjs`、`packages/core/src/domains/kernel/native-worker-proxy.ts`、`plugins.ts`、`tests/builtin-b-workers.test.ts`；

### ✅ D25. B 类注册表/备份宿主 broker 化与清理页“维护计划预览”（2026-12-19 v0.24.0）

- **注册表/备份 broker**：`@cordclean/utils` 的 `reg`/`powershell` 与新增 `ensureBackupDir` 在可信内置 B 类 worker 中经全局注入桥 → `hostCall('broker.*')` → `callRegistryBroker()`；宿主只允许 `query/export/delete/add` reg 子命令、限制脚本长度/超时/输出缓冲；`backup.ensureDir` 在宿主创建备份目录；未授权 worker 不注入桥且 host 拒绝 broker 方法；`deleteInternal` 仍经独立宿主执行器代理。
- **清理页维护计划预览**：`buildMaintenancePlanPreview()` 纯函数从 `buildCleanPreflight` + 当前勾选/扫描派生只读计划：操作数、项目构成（文件/目录/注册表/其他）、预计释放（扫描时估算）、处理方式、可恢复/不可恢复、风险计数、额外确认（永久删除/高风险/谨慎/失效选择/扫描告警/预演）；`CleanView.vue` 在存在勾选时展示“维护计划预览”卡片并标注“只读 · 不执行”，不改核心导航/选择/清理流程；E2E 覆盖关键字段。
- **边界**：broker 是可信内置代码的受控宿主代理，不是不可信注册表脚本沙箱；`runCommand`/schtasks 等非注册表子进程仍由可信插件 worker 执行；维护计划预览是 UI-only 估算，不替代执行时内核校验与最终报告。
- **验证**：`tests/clean-preflight.test.ts` +2 用例；`tests/builtin-b-workers.test.ts` +1 用例（真实 startup worker 经 broker 扫描、backup.ensureDir、非法 reg/脚本/未知方法拒绝）及清理桥；全量 vitest/verify:checks/typecheck/typecheck:ui/build/E2E 见验证记录；facts 146 文件/1206 用例/83 RPC。
- **证据**：[verification/maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md)、[release-notes-v0.24.0.md](release-notes-v0.24.0.md)、`packages/core/src/domains/kernel/registry-broker.ts`、`packages/utils/src/proc.ts`、`packages/ui/src/views/{clean-preflight.ts,CleanView.vue}`、`tests/clean-preflight.test.ts`、`tests/builtin-b-workers.test.ts`；

### ✅ D26. C 类离开宿主进程阶段 1：rule-pack worker 与显式 C 服务桥/审计（2026-12-19 v0.25.0）

- **决策变更**：用户明确推翻“C 类保持进程内是架构决策”；C 类目标为全部离开宿主进程，分阶段实施。v0.25.0 先迁 `rule-pack`；`scheduler/ai/ai-workshop` 仍暂留进程内，待 cleaner/plugins/settings 写/事件/aiContext/egress/Service 代理与审计完善后迁出。
- **显式 C 服务桥**：信任清单 `workerCBridge: true`（仅 rule-pack）→ `allowCBridge` → worker 增加 `ctx.rules`（importRules/list）与 `ctx.evaluator`（evaluate）代理；宿主 `systemCallForWorker` 的 `c.rules.importRules`/`c.rules.list`/`c.evaluator.evaluate` 仅对获授权 worker 开放并记录 `[worker-audit]`；规则清理器登记到 `record.workerCleanups`，worker 停用/失败时回收（实测 306 rules/38 tasks → disable 0 rules/7 tasks → re-enable 恢复）。
- **测试/边界**：新增 `tests/builtin-c-workers.test.ts`（rule-pack worker 生命周期/规则回收恢复）；rule-pack contract + rules 测试通过；worker_threads 非 OS 沙箱；C 服务桥只开放 rule-pack 所需 rules/evaluator 子集，不是全部 C 宿主服务；无新 RPC（83）；契约仍顾问 v5/工坊 schema 6。
- **证据**：[verification/c-worker-stage1-2026-12-19.md](verification/c-worker-stage1-2026-12-19.md)、[release-notes-v0.25.0.md](release-notes-v0.25.0.md)、`packages/core/src/domains/kernel/{plugins,native-worker-proxy}.ts`、`packages/plugins/rule-pack/src/worker-entry.ts`、`tests/builtin-c-workers.test.ts`；

### ✅ D27. C 类全部离开宿主进程：scheduler / ai / ai-workshop 迁出与服务/事件代理审计（2026-12-19 v0.26.0）

- **scheduler**：新增 cleaner.list/has/lastScan/scan/clean、plugins.list、rules.list、settings.set、async 事件桥（c.event.on/off/emit；宿主 dispatchWorkerEvent）；worker scheduler 授权/运行与宿主 cleaner 扫描/清理全链路验证。
- **ai**：worker ctx.reflect.provide 登记 Service 方法表；宿主 ctx.reflect.provide 建 async ctx.ai 代理；egress.check、aiContext.list/collect、evaluator.register/unregister/use + run-evaluator 回调桥；AiService async 化 cleaner/egress 调用。
- **ai-workshop**：async ctx.aiWorkshop Service 代理；cleaner.list/plugins.list await；进度事件转发；宿主 API 状态/取消 await 代理。
- **结果**：12 个可信内置 worker（A4+B4+C4）、0 个 in-process、12 个 workerCBridge 白名单；`tests/builtin-c-workers.test.ts` 4 用例；AI 相关 8 文件 70 用例；scheduler 43 用例；全量 vitest 见验证记录；facts 147 文件/1209 用例/83 RPC。
- **边界**：worker_threads 非 OS 沙箱；Service 代理/事件桥为跨线程 async；仍审计为 logger `[worker-audit]`；尚未做到独立审计存储/OS 隔离。
- **证据**：[verification/c-workers-complete-2026-12-19.md](verification/c-workers-complete-2026-12-19.md)、[release-notes-v0.26.0.md](release-notes-v0.26.0.md)、`packages/core/src/domains/kernel/{plugins,native-worker-proxy}.ts`、`packages/plugins/{scheduler,ai,ai-workshop}/src/worker-entry.ts`、`tests/builtin-c-workers.test.ts`；
## 4. 论文里建议怎么写

- 已对齐的部分：直接引用 [project-facts.md](project-facts.md) 与 [benchmark.md](benchmark.md)，不要在各章手抄数字。
- D1~D3：要么在开题后补代码和测试，要么在论文“局限与后续工作”里如实写“当前实现为 X，Y 尚未完成”。不要用“已实现”掩盖差异；答辩时被追问代码细节会很难看。
- D4：用“用户数据删除”限定范围，既准确又不削弱贡献。
- 每次改数量/性能，先跑 `pnpm facts`、`pnpm docs:check`，再改论文。
