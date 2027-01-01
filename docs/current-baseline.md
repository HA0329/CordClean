# CordClean 当前基线（<!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag-->）

> 本文是 **12 个可信内置 worker（A4+B4+C4）+ 1 个 in-process 电脑信息 widget（v0.34.0 拆分，v0.35.0 升级 2.0 实时仪表盘）、外部 v2 OS 隔离生产运行时（v0.28.0 起；v0.29.0 参照 DSH 加固写/删边界）、v0.30–v0.36.2 UI/插件组织收口、AI 文档同步与多轮质量审计之后、完整读/网络隔离与签名生态之前**的统一现状说明，最后同步于 <!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag-->（2026-12-22）。
> 口径优先级：可执行代码与测试 > `docs/project-facts.md/json` 事实表（`pnpm facts` 重新生成）> 本文与专题文档 > 历史发布说明/验收记录。
> 历史 release notes、verification、defect-log 保留当时快照，不应当作当前状态引用。

## 0. 版本与发布状态

- 当前版本：**<!--cc:version-->0.36.2.6<!--/cc:version-->**（package.json、内核 `APP_VERSION`、SDK 基线、自动派生 `PROJECT_BASELINE` 一致）；v0.29.0：**参照 DeepSeek Harness（`dsh-sandbox-windows-acl` / `dsh-win32-process`）加固 Windows os-sandbox**——world `FILE_DELETE_CHILD` 环境性删除拒绝（仅目录继承，能力 ACE 的 DELETE 位成为 work 内删除唯一来源）、先 `CREATE_SUSPENDED` 创建、挂入 Job 后再 `ResumeThread`、ACL 授权/撤销幂等；v0.28.0：Windows 外部 v2 `cleaner/widget/active` 默认进入 os-sandbox 独立受限子进程（`WRITE_RESTRICTED` 受限令牌 + Low IL + 每插件能力 SID ACL 写/删边界 + Job Object kill-on-close/内存上限；读/网络/Node 子进程未隔离；`required` fail-closed，`off`/helper 缺失回退 `worker_threads`）；12 个可信内置 worker 仍是 `worker_threads`，desktop/integration 与旧式 native 仍进程内；**worker_threads 与 os-sandbox 均不是完整 OS 沙箱，宿主仍是唯一删除入口**；
- v0.30.0–v0.32.0 已落地：DSH 风格图标/主题与 Vue 组件包装器（CcButton/CcInput/CcSelect/CcMenu/CcModal/CcTooltip）、安全 DetailMarkdown、设置卡片 R20/模式弹窗 R28/0.5px 发丝线与 35 状态布局审计（960/600 为 CDP viewport 模拟，桌面壳 minWidth 1080；v0.31.1 修正审计窗口隐藏/清理 override）；bundle icon/locale/detail 展示元信息 + 只读 `plugins/bundle` RPC（RPC 84）；声明式 list slots（3 个宿主锚点）与 JSON bundle patch（官方 `cordis.patch.json` + 可选用户层 `bundle.patch.json`，仅受信内置行、无 YAML/`!!js`/HMR）；v0.33.0 同步 AI 提示词/知识/工坊上下文与此处全部当前文档。
- v0.34.0：新增可信 **in-process widget 插件 `system-info`**（13 个内置插件 = 12 worker + 1 in-process，默认启用 9 个）；概览原内嵌「系统信息」拆出为独立插件，通过新增 `overview.system` slot 与 `type:"info"` 键值网格（≤24 行）在统计卡下方、与磁盘卡并列展示系统/处理器/CPU 使用率/内存/启动时间/时区/运行时/数据目录/每磁盘容量；可独立启停。AI 提示词/知识/工坊同步 4 个锚点与 5 种渲染类型；无新 RPC（仍 84）。
- v0.35.0：`system-info` 升级为 **2.0.0 实时仪表盘**：运行时长按 uptime 锚点由宿主本地每秒走时；CPU（总体/每核时间差）、内存、磁盘每秒采样（v0.36.0 起），保留最多 24 次趋势；采用可选受控 `dashboard` 输出 KPI、趋势柱、磁盘容量条与系统/硬件/网络/运行时分组（Windows 硬件档案经固定只读 CIM 查询、5 分钟缓存），旧式 `rows` 继续兼容并在非法 dashboard 时回退；`UiSlotOutlet` 修复刷新/可见性/并发调度并把 `overview.system` 改为通栏核心仪表盘；无新 RPC/slot/type/插件计数变化。
- v0.36.0：概览排版收口（4 统计卡宽屏一行、`overview.system` 通栏、移除重复独立磁盘卡；电脑信息与概览轻量采样统一为每秒，`refreshMs=1000`）；`defineCleanerPlugin({ contributes })` 支持清理插件声明只读 UI，进程内回退由 `PluginManager` 统一登记；`large-files` 升级 2.0.0（worker）并贡献「大文件候选」metric + 「大文件占用焦点」list 概览摘要（候选/总占用、最大目录、扩展名、最大文件、较早文件、扫描状态；仅本次运行内存有效），`PluginsView` 的“查看概览卡片”也统计 slots；AI 提示词/知识、全面文档与 [AI 工坊微型 Agent 演进设想](ai-workshop-micro-agent.md)（仅设计未实现）同步；无新 RPC/slot/type/插件计数变化。
- v0.36.1：修复 Windows 一键启动构建 `[vite:esbuild-transpile] remove ...: Access is denied`。根因是 DSH Windows `workspace-write` 沙箱对工作区及继承的 `node_modules` 常驻打 Low 完整性标签，普通 Medium 启动时工作区内 esbuild 无法删除系统 `%TEMP%`（Medium）中的 >1 MiB transform 临时文件；已将当前工作区标签恢复 Medium（全树复核），并在版本库中加固：根 `build:ui` 改走 `scripts/build-ui.ts`，仅为 Vite 子进程把 `TEMP/TMP/TMPDIR` 指向工作区内 `.run/build-tmp`（Low 模拟回归通过），`scripts/launch.mjs` 改用 `ComSpec /d /s /c` 单字符串调用消除 Node DEP0190。无功能/权限/RPC/插件计数变化；详见 [v0.36.1 发布说明](release-notes-v0.36.1.md)。
- v0.36.2：全面质量审计与稳定性修复（四个只读子审计 + 主代理回归，22 项确证发现修复 21 项）。撤回 v0.36.1 会被火绒实时扫描占用的工作区构建临时目录（恢复系统 `%TEMP%`，当前工作区已为 Medium）；修复 worker 任务分类白名单漏 `browser/privacy/dev`（规则库任务不再被误归 apps，概览恢复系统维护 29 / 隐私整理 5 / 磁盘空间 3 / 启动与应用 1）；同时修复发布脚本自删、`stop.mjs` 误杀、桌面状态误报、隐藏模式预检无日志、`start:desktop` 漏构建 OS 沙箱 helper、`action:report` 规则仍删除、`analysis.roots` 盘符根绕过、被拒规则仍登记、v2 worker 停用后 `defaults/updateConfig` 宿主 import、pre-aborted 取消失效、`defaultSelected` 缺省、legacy 插件 runtime 标识，以及前端 `init` 重试重复监听、“只看推荐”策略不一致、扫描/清理启动失败清空旧报告、插件源码/配置弹窗竞态等。详见 [质量审计报告](quality-audit-v0.36.2.md)、[发布说明](release-notes-v0.36.2.md)。无新 RPC/权限/插件计数变化；唯一遗留（legacy 外部插件停用超过 5 分钟后重新启用）列入下一版。
- 为什么仍是 0.x：既有 v2 插件包普遍声明 `engines.cordclean` 为 `>=0.x <1.0.0` 一类范围；直接升 1.0.0 会让既有插件因 semver 上限被拒绝加载。进入 1.x 前需要先准备插件 engines 迁移策略；
- 最新提交/标签/源码包以每轮最终说明与 `git tag` 为准；不推送远端（除非用户明确要求）；
- 签名包、发布者信任、插件市场**未实现**，近期不做。

## 1. 当前能力矩阵（截至 <!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag-->）

| 方向 | 状态 | 关键位置 / 证据 |
| --- | --- | --- |
| <!--cc:plugins-->13<!--/cc:plugins--> 个内置插件、<!--cc:tasks-->41<!--/cc:tasks--> 个默认清理任务、<!--cc:rules-->448<!--/cc:rules--> 条规则、<!--cc:rpc-->84<!--/cc:rpc--> 个 RPC | ✅ | `docs/project-facts.md`（`pnpm facts`）；默认启用 <!--cc:defaultEnabledPlugins-->9<!--/cc:defaultEnabledPlugins--> 个插件（由 docs:sync 更新）；v0.34.0 起 12 worker + 1 in-process `system-info` |
| 六层删除安全链（路径策略 / 链接祖先 / 补偿票据 / 执行器复核 / 隔离区或回收站 / 审计） | ✅ 不变 | `packages/core/src/domains/safety/`；`docs/threat-model.md` |
| 插件包 v2（plugin.json、清单校验、staging→commit/回滚、client 资源、AI 工坊输出） | ✅ | `docs/plugin-package-v2.md` |
| 壳层自托管：核心页面元数据/视图成为内置 core-shell 贡献，Sidebar/App 统一 shell contribution 组合 | ✅ v0.10.0 | `packages/ui/src/shell/`、[v0.10.0](release-notes-v0.10.0.md) |
| 宿主侧边栏「插件页面」独立分组 + iframe 主内容区 + 路由/启停生命周期 | ✅ v0.9.0 | `packages/ui/src/plugin-nav.ts`、`PluginPageView.vue`、[v0.9.0](release-notes-v0.9.0.md) |
| 插件页面入口元数据 `client.nav`（label/icon/order）与运行时 page `icon/order` | ✅ v0.12.0 | `plugin-manifest.ts`、`packages/ui/src/plugin-nav.ts`、[v0.12.0](release-notes-v0.12.0.md) |
| 插件包本地自检 testkit：`pnpm plugin:test <目录> [--json] [--no-stage]`（静态检查 + 临时暂存演练） | ✅ v0.13.0 | `scripts/plugin-testkit.ts`、[docs/plugin-testkit.md](plugin-testkit.md) |
| 全包服务端脚本静态契约：检查/暂存/启用前复核全部 `.mjs/.js`（排除 `client/`）与相对导入 | ✅ v0.14.0 | `packages/core/src/domains/kernel/plugin-source-audit.ts`、[v0.14.0](release-notes-v0.14.0.md) |
| legacy worker 插件 JS 层运行时能力守卫（fs/network/subprocess 实际拦截，默认拒绝，按 capabilities 放行） | ✅ v0.15.0（范围有限，见 §2） | `worker-capability-guard.ts`、`external-proxy.ts`、[docs/runtime-capability-guard.md](runtime-capability-guard.md) |
| 规则 schema v2 + v1 兼容迁移（`CURRENT_RULE_SCHEMA_VERSION=2`、`normalizeRuleSchema`） | ✅ v0.15.0 | `packages/shared/src/rules.ts`、[docs/rule-schema-and-scan-index.md](rule-schema-and-scan-index.md) |
| 增量目录枚举索引（rule-pack 内共享、目录 mtime+ctime 失效、逐文件 lstat、4096 LRU） | ✅ v0.15.0（内存、rule-pack 范围） | `packages/utils/src/walk-index.ts`、`walk.ts`、rule-pack 插件 |
| 两个 AI 插件全流程体验：流程步骤条、输入/提示词状态、结果/草稿总览 | ✅ v0.11.0 | `AiFlowSteps.vue`、`AiView.vue`、`AiWorkshopView.vue`、[v0.11.0](release-notes-v0.11.0.md) |
| AI 提示词：AI 清理顾问契约 v5（自动派生基线/规则 schema；规则建议只是候选）；工坊 `WORKSHOP_CONTEXT_SCHEMA_VERSION=6` 自动派生 `projectBaseline.asOf/facts` | ✅ v0.17.0 自动派生 / v0.19.0 schema 6 | `packages/plugins/ai/src/profile.ts`、`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、[docs/ai-prompts.md](ai-prompts.md) |
| **v0.33.0 AI 提示词/知识同步**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt`、工坊规划 prompt、`WORKSHOP_KNOWLEDGE`（新增 slots/展示元数据/bundle patch 片段）与 `prepareWorkshopDraft()` 已覆盖 v0.30–v0.32 新能力；顾问分析契约仍 v5、工坊 schema 常量仍 6（内容更新） | ✅ v0.33.0 | [ai-plugins-overview.md](ai-plugins-overview.md)、[ai-prompts.md](ai-prompts.md)、`packages/plugins/ai/{src/draft,src/service-context}.ts`、`packages/plugins/ai-workshop/src/{contract,index}.ts`、`packages/shared/src/ai-workshop.ts` |
| DSH 风格 UI 基础/v0.31 组件包装器：图标/主题、Cc* 六类包装器、DetailMarkdown、设置卡 R20/弹窗 R28/0.5px、35 页面状态布局审计（v0.31.1 修正测试窗口黑块） | ✅ v0.30.0 / v0.31.0 / v0.31.1 | [ui-design-system.md](ui-design-system.md)、`packages/ui/src/components/ui/`、`components/UiSlotOutlet.vue`、`scripts/e2e-layout-audit.mjs`、[v0.31.0 发布说明](release-notes-v0.31.0.md)、[v0.31.1](release-notes-v0.31.1.md) |
| Bundle 展示元信息：icon/locale/detail、locale 文件/详情 Markdown、诊断降级、`plugins/bundle`、插件卡本地化与详情弹窗 | ✅ v0.31.0 | [bundle-manifest.md](bundle-manifest.md)、`packages/shared/src/plugin-{display,bundle}.ts`、`packages/core/src/domains/kernel/{plugin-display,plugin-bundle}.ts`、`bundles/official/` |
| 声明式 list slots（v0.32 三个锚点；v0.34 四个锚点 `overview.system` + `info`；v0.35 info 可选 dashboard 实时仪表盘）+ JSON bundle patch（官方层 + 可选用户层） | ✅ v0.32.0 / v0.34.0 / v0.35.0 | [plugin-organization-evaluation.md](plugin-organization-evaluation.md)、`packages/shared/src/{bundle-patch,plugin-api}.ts`、`packages/core/src/domains/kernel/{ui,bundle-patch}.ts`、`packages/ui/src/components/{UiSlotOutlet,UiInfoDashboard}.vue`、`ui-info-model.ts`、`bundles/official/cordis.patch.json` |
| 电脑信息独立插件 `system-info` 2.0（in-process widget，默认启用）：通过 `overview.system` + `type=info` + 可选 `dashboard` 贡献秒级运行时长、每秒 CPU/内存/磁盘采样与趋势（v0.36 起）、磁盘容量条、系统/硬件/网络/运行时档案；通栏核心仪表盘；独立启停 | ✅ v0.35.0 | `packages/plugins/system-info/`、`packages/ui/src/components/{UiSlotOutlet,UiInfoDashboard}.vue`、`packages/ui/src/views/OverviewView.vue`、`tests/system-info-{plugin,telemetry}.test.ts`、`tests/ui-info.test.ts`、[v0.35.0 发布说明](release-notes-v0.35.0.md) |
| 概览排版与 `large-files` 2.0：4 统计卡宽屏一行 + `overview.system` 通栏 + 移除重复独立磁盘卡；worker cleaner 通过 `defineCleanerPlugin` 的 `contributes` + `ctx.ui.resolve` 贡献概览只读摘要（`large-files` 2.0 的候选/占用/目录/类型/最大文件/较早文件/状态，进程内回退一致登记）；同快照不改变清理安全链 | ✅ v0.36.0 | `packages/plugins/large-files/src/{index,insights,worker-entry}.ts`、`packages/shared/src/services.ts`、`packages/core/src/domains/kernel/plugins.ts`、`packages/ui/src/views/{OverviewView,PluginsView}.vue`、`tests/large-files-insights.test.ts`、[v0.36.0 发布说明](release-notes-v0.36.0.md) |
| AI 双插件 V4.1 Flash 适配与深度验证：`/models` 元数据合并、V4.1 别名、SSE 字节上限与 usage、工坊规划 8K–32K + 截断/校验重试、计划字段容错、`Config`/worker 子集/禁止自定义 clean/丰富度提示词；真实生成 cleaner/widget/active/modify/repair/边界测试 | ✅ v0.20.1 | `packages/plugins/ai/src/{config,models,http,adapters,service}.ts`、`packages/plugins/ai-workshop/src/{index,contract}.ts`、[ai-model-compatibility.md](ai-model-compatibility.md)、[ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)、`scripts/ai-deep-test.ts` |
| AI 接口配置上下限（v0.20.2）：输入 131072–4194304（默认 262144）、输出 131072–1048576（默认 131072）、超时 10s–30min（顾问默认 300s/工坊 600s）、重试 0–10（默认 2）、未知模型回退 1M/393K、流式响应 16–256MB；UI/服务/工坊/脚本同步 | ✅ v0.20.2 | `packages/shared/src/ai-limits.ts`、`packages/plugins/ai/src/{config,http,service,service-context}.ts`、`packages/plugins/ai-workshop/src/index.ts`、AI 设置 UI、[ai-model-compatibility.md](ai-model-compatibility.md) §6 |
| 内置插件升级改造与 A/B 类 Worker-first 落地：12 个 worker 内置插件按可迁移性分级；A 类 `shortcuts/large-files/duplicates/empty-dirs` 4 个与 B 类 `recycle/startup/registry/leftovers` 4 个均已迁移到可信内置 worker；B 类 custom clean 经宿主受控桥、deleteInternal 与注册表/备份经宿主受控 broker（v0.24.0）；C 类 4 个已全部迁为可信内置 worker（v0.25.0 rule-pack；v0.26.0 scheduler/ai/ai-workshop：显式 C 服务桥、async 事件桥、Service 代理与宿主审计）；worker_threads 非 OS 沙箱；v0.34.0 另有 1 个 in-process 电脑信息 widget | ✅ v0.20.2 评估 / **v0.22.0 A 类 / v0.23.0 B 类 / v0.24.0 broker+预览 / v0.25.0 rule-pack / v0.26.0 C 全部** | [builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)、`packages/core/src/manifest.ts`、`scripts/plugins/builtin-plugins.json`、`builtin-workers/*.mjs`、`packages/core/src/domains/kernel/{plugins,native-worker-proxy,registry-broker}.ts`、[verification/maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md) |
| 可信内置 A 类插件 Worker-first（v0.22.0）：`shortcuts/large-files/duplicates/empty-dirs` 4 个由 `builtin-workers/*.mjs` 自包含入口在 worker_threads 运行；任务/配置/settings.onChange 语义保持；`CORDCLEAN_BUILTIN_WORKER=0` 回退进程内；`pnpm plugins:check` 校验 manifest + worker 产物不漂移 | ✅ v0.22.0（A 类试点） | `builtin-workers/*.mjs`、`scripts/build-builtin-workers.mjs`、`packages/plugins/*/src/worker-entry.ts`、`packages/core/src/manifest.ts`、`tests/builtin-a-workers.test.ts` |
| AI 工坊运行时测试器（v0.21.0 MVP；v0.28.0 支持 os-sandbox）：临时目录 + 夹具 + 独立子进程 + 真实 worker/os-sandbox 的 cleaner/widget/active 逐步报告（install/enable/config/tasks/scan/ui/commands/disable/uninstall）；运行错误按文件回喂 `repair-file` 经 Diff 预览确认后应用重测；不执行 clean、不安装依赖；Windows 默认 os-sandbox（写/删 + Job 边界，读/网络/子进程未隔离，不是完整 OS 沙箱） | ✅ v0.21.0 / v0.28.0 | `packages/shared/src/workshop-runtime.ts`、`packages/host/src/workshop-runtime-test.ts`、`workshop-runtime-child.ts`、`packages/ui/src/components/AiWorkshopRuntimeReport.vue`、`ai-workshop-runtime-repair.ts`、`tests/workshop-runtime-test.test.ts` |
| 安装入口闸门：`plugins/install*` 与 `ai/plugin/install` RPC 强制 `acknowledgePermissions`；`plugins/install` / `install-native` import 前静态校验；UI 审阅勾选；工坊静态报告 `blocked` 禁用安装；`eval`/`new Function` 禁止 | ✅ v0.18.0 | `packages/host/src/api.ts`、`packages/shared/src/rpc.ts`、`packages/ui/src/views/PluginsView.vue`、`AiWorkshopView.vue`、`ai-workshop-view-model.ts`、[plugin-package-v2.md](plugin-package-v2.md) |
| 运行时：外部 v2 `cleaner/widget/active` 在 Windows 默认 **os-sandbox** 独立受限子进程（v0.28.0，写/删 + Job 边界；helper 缺失/off 回退 worker_threads）；12 个可信内置 worker（A4+B4+C4）在 worker_threads（v0.22–v0.26）；B 类 custom clean/deleteInternal/注册表备份经宿主受控桥/broker（v0.24.0）；C 类经显式服务桥/事件桥/Service 代理与宿主审计；desktop/integration 保持进程内；宿主唯一删除入口 | ✅ v0.19.0 / v0.22.0 / v0.23.0 / v0.24.0 / v0.25.0 / v0.26.0 / **v0.28.0 os-sandbox** | `packages/core/src/domains/kernel/{native-worker-proxy,os-sandbox,plugins,registry-broker}.ts`、[os-isolation-runtime.md](os-isolation-runtime.md)、[native-worker-runtime.md](native-worker-runtime.md)、`tests/{os-isolation-runtime,native-worker-runtime,builtin-a-workers,builtin-b-workers}.test.ts` |
| Windows OS 级隔离生产运行时（v0.28.0 起；v0.29.0 DSH 加固）：外部 v2 `cleaner/widget/active` 默认 os-sandbox（`os-sandbox-launcher.exe` + 受限令牌/Low IL/能力 SID ACL 写/删边界 + world `FILE_DELETE_CHILD` 拒绝 + 先挂起创建后入 Job + Job kill-on-close/256MB 上限；父进程死亡终止 Job；stdin/stdout v8 行协议复用 NativeWorker 运行时）；**读/网络/Node 子进程未隔离，不是完整 OS 沙箱**；`CORDCLEAN_OS_SANDBOX=off`/helper 缺失回退 worker_threads，required fail-closed | ✅ v0.28.0 / v0.29.0（外部 v2；Windows） | `scripts/os-sandbox/OsSandboxLauncher.cs`、`scripts/build-os-sandbox.mjs`、`packages/core/src/domains/kernel/os-sandbox.ts`、[os-isolation-runtime.md](os-isolation-runtime.md)、`tests/os-isolation-runtime.test.ts` |
| Windows OS 级隔离可行性 spike（历史原型）：独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界；写/删与 Job kill-on-close 实测；**v0.28.0 已在此基础上生产化（仅写/删 + Job）** | ✅ v0.20.0（历史） | `spike/os-isolation/`、[os-isolation-spike.md](os-isolation-spike.md)、`tests/os-isolation-spike.test.ts` |
| 自动化校验加固：`facts:check` 只读新鲜度、`product:baseline:check` CRLF 修复并入 CI、`ui:layout:check` 入 CI、`docs:check`（当前口径文件清单由脚本维护）+ 规则数口径、`verify:checks` 聚合门禁；修复 `rule-pack` 271→265 与 `extra.json` 文案漂移 | ✅ v0.18.0 | `scripts/collect-facts.ts`、`scripts/check-product-baseline.mjs`、`scripts/check-docs.mjs`、`.github/workflows/ci.yml`、`scripts/plugins/builtin-plugins.json`、`packages/plugins/rule-pack/rules/extra.json` |
| SDK 基线、工程上下文检查、知识分块 | ✅ | `sdk/generated/*`、`packages/shared/src/sdk-*`；`pnpm sdk:check` |
| 签名包 / 发布者信任 / 插件市场 | ❌ 未实现，明确不做 | 见 §4 |

## 2. 信任与运行时边界（最重要，禁止夸大）

| 类别 | 实际运行方式 | 运行时能力强制 | 边界 |
| --- | --- | --- | --- |
| 内置插件（12 个，含 AI 两插件，可信） | 可信内置 worker（`worker_threads`；同 Node 进程/同用户，非 OS 沙箱） | 无 OS 沙箱；依赖删除链、宿主受控桥/broker 与代码审阅 | 与宿主同用户权限；B/C 类特权经宿主 broker/服务桥；非 OS 沙箱 |
| v2 `plugin.json` 外部包：`kind=cleaner/widget/active` | Windows 默认 **os-sandbox** 独立受限子进程（v0.28.0 起；v0.29.0 DSH 加固）：受限令牌/Low IL/每插件能力 SID ACL 写/删边界 + world `FILE_DELETE_CHILD` 拒绝 + 先挂起后入 Job + Job（kill-on-close、256MB）；helper 不可用/off 回退 `worker_threads`（v0.19.0，非 OS 沙箱） | 写/删边界：只能写/删 `dataDir/os-sandbox/<plugin>/work`；删除需文件自身有 `DELETE` 授权（DSH 环境性删除拒绝封死借父目录权限）；清理任务只支持 `scan` 候选，自定义 `clean` 在 define 拒绝，宿主是唯一删除入口；**读、网络、Node 子进程未隔离** | **不是完整 OS 沙箱**；读/网络/子进程、硬链接/Everyone/ACL 可写路径等残余见 os-isolation-runtime.md；不是签名/来源信任的替代；worker_threads 回退时无写边界 |
| v2 `plugin.json` 外部包：`kind=desktop/integration` | **宿主进程内加载**，完整 Cordis ctx/Node 权限 | ❌ 未强制。全包静态契约 + 安装 RPC 确认/单文件静态校验 + 权限清单审阅；`eval`/`new Function` 禁止 | 需要 `window`/完整 ctx 的受信场景；不是沙箱 |
| 旧式单文件 native 插件（`installNativePlugin`） | 宿主进程内加载（P1 可信路径，本轮未迁移） | 安装 RPC 确认 + 单文件 import 前静态校验；入参来自 AI 工坊单文件兼容路径时先校验 | 不是沙箱；完整宿主权限 |
| legacy worker 外部插件（`ExternalPluginProxy` / `installExternal`） | worker 线程；v0.15 起有 `worker-capability-guard.ts` JS 层守卫；v0.18.0 起单文件 RPC 安装前静态校验 | ✅ 默认拒绝 fs/network/subprocess；按 `plugin.capabilities` 在 setup 前更新；fsRoots realpath/fd 校验；包装 http/https/http2/net/tls/dgram/dns、fetch/WebSocket、child_process；清理 env；禁用 process.binding/dlopen/worker_threads.Worker | 仍是线程内 JS 包装，**不是 OS 沙箱**；无法防原生扩展/Node 内部漏洞/资源耗尽/绕过 JS 层；仅覆盖 legacy worker 插件 |
| OS 级隔离生产运行时（v0.28.0 起，v0.29.0 DSH 加固，外部 v2 cleaner/widget/active；Windows 默认 auto） | 独立受限子进程 `os-sandbox-launcher.exe` → Node/Electron-as-Node：`WRITE_RESTRICTED` + Low IL + 能力 SID ACL + world `FILE_DELETE_CHILD` 拒绝 + 先挂起后入 Job + Job kill-on-close/256MB + 父进程死亡终止；stdio v8 行协议复用 NativeWorker 运行时 | ✅ 写/删边界（仅 work 目录）、ACL 授权/撤销幂等（含 deny 规则）、环境变量最小化、Job 回收、required fail-closed、auto 回退 worker；ACL 残留由幂等授权覆盖 | **读、网络、Node 子进程未隔离**；`cmd.exe` 工具兼容性残差；无 CPU/IO/句柄配额、无 Job breakaway/ACL 攻击穷尽验收；helper 未签名；不是完整 OS 沙箱；见 [os-isolation-runtime.md](os-isolation-runtime.md) |
| 插件页面 iframe | `sandbox="allow-scripts"` + postMessage bridge，无宿主 DOM | UI 层隔离（不是插件代码沙箱） | 只约束页面脚本 |
| 插件窗口 BrowserWindow | `nodeIntegration=false`、`contextIsolation=true`、`sandbox=true`、禁止导航 | 仅窗口 UI 隔离 | 不改变插件主进程代码权限 |

明确的未完成项 / 设计边界（下一阶段起点）：

> v0.28.0 的 os-sandbox 生产化、v0.29.0 的 DSH 式加固都只覆盖**外部 v2 的 Windows 写/删 + Job 边界**：读、网络、Node 子进程未隔离，也不替代签名/来源信任。12 个可信内置 worker 与回退的 worker_threads 仍不是 OS 沙箱。任何文档、提示词、UI 或发布说明不得把 os-sandbox 描述为“完整 OS 沙箱/绝对安全”。

- ✅ Windows OS 级隔离**生产接入（有限边界，v0.28.0；v0.29.0 参照 DSH 加固）**：外部 v2 cleaner/widget/active 默认 os-sandbox 独立受限子进程（写/删 + world `FILE_DELETE_CHILD` 拒绝 + 挂起后入 Job + ACL 生命周期 + 最小 env + required fail-closed/auto 回退 + 父进程死亡回收实现）；读/网络/子进程未隔离，不是完整 OS 沙箱；v0.20.0 spike 保留为历史证据；
- ❌ 完整 OS 沙箱（读/网络/子进程隔离、AppContainer/WFP、Job breakaway/资源耗尽/ACL 篡改穷尽验收、helper 签名/自动更新、ACL 修复诊断 CLI）——未实现；desktop/integration/旧式 native 不在 os-sandbox；
- ✅ 外部 v2 `cleaner/widget/active` Worker-first（v0.19.0：worker_threads + RPC façade；宿主唯一删除入口；仅 scan 候选）；
- ❌ 外部 worker 的 `clean` 自定义清理（v0.19.0 明确拒绝；如确需注册表/提权等能力，留在内置或 `desktop/integration` 受信进程内插件）；
- ✅ A 类 4 个可信内置纯扫描插件 Worker-first（v0.22.0：`shortcuts/large-files/duplicates/empty-dirs`，`builtin-workers/*.mjs` + NativeWorkerProxy；不可卸载；`CORDCLEAN_BUILTIN_WORKER=0` 回退进程内；worker_threads 非 OS 沙箱）；
- ✅ B 类 4 个 privileged 插件 Worker-first（v0.23.0：`recycle/startup/registry/leftovers`；v0.24.0 起注册表/备份经宿主受控 broker；custom clean 经宿主受控桥；deleteInternal 宿主执行器代理）；
- ✅ C 类 4 个全部迁出（v0.25.0 `rule-pack`；v0.26.0 `scheduler`/`ai`/`ai-workshop`）：12 个可信内置 worker（A4+B4+C4）+ v0.34.0 起新增的 1 个 in-process 电脑信息 widget `system-info`（共 13 个内置插件）；C 服务桥含 rules/evaluator/cleaner/plugins/settings/egress/aiContext + async 事件桥 + Service 代理（`ctx.ai`/`ctx.aiWorkshop`）；宿主审计 `[worker-audit]`；`desktop/integration` 与旧式单文件 native 插件保持进程内；
- ❌ 持久化增量索引与跨进程失效策略（当前只在 rule-pack 生命周期内存中）；
- ❌ 签名包、发布者信任、插件市场。

## 3. 当前提示词与文档口径（<!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag-->）

- **AI 清理顾问** `DEFAULT_SYSTEM_PROMPT`：`提示词契约版本：5`（`AI_ADVISOR_PROMPT_CONTRACT_VERSION`，v0.33.0 未改分析输出契约）；项目版本/规则 schema 通过 `PROJECT_BASELINE.asOf` / `CURRENT_RULE_SCHEMA_VERSION` 自动派生。规则契约：新规则建议只是候选数据，采纳前必须经 `validateRules` / `normalizeRuleSchema` 与用户确认，不得声称已导入/已生效；
- **AI 插件工坊** `PLUGIN_SYSTEM_PROMPT`（与顾问插件生成共用，`ai/src/draft.ts`）+ `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt` + 工程规划 prompt：由 `formatRuntimeBoundarySummary()` 从自动派生基线统一注入运行时边界：外部 v2 cleaner/widget/active 在 Windows 默认 os-sandbox（写/删 + Job；读/网络/Node 子进程未隔离，不是完整 OS 沙箱；helper 缺失/off 回退 worker_threads）；12 个可信内置 worker 在 worker_threads；desktop/integration 进程内；宿主唯一删除入口；其余 client.nav、pnpm plugin:test、全包静态契约、legacy worker 守卫与 B/C 类 broker/服务桥说明保持；`PLUGIN_SYSTEM_PROMPT` 项目基线从 `PROJECT_BASELINE` 动态生成；
- **v0.33.0 AI 新契约同步（v0.34.0 增补）**：上述提示词/规划/上下文现包含 `contributes.slots`（`overview.cards`/`overview.banners`/`overview.system`/`plugins.header`；order -1000..1000；resolve/fallback；类型 `metric/text/list/progress/info`，info 为 `{rows:[{label,value,hint?,tone?}]}` ≤24 行；未知/重复/非法字段启用失败；不是任意组件注入）、可选展示元数据（manifest.icon/locale/detail、locale/<lang>.json、详情 Markdown、限制与诊断不阻塞）以及 JSON bundle patch 的边界（只作用于受信内置行，外部 v2 包不能通过 patch 自动安装/授权；无 YAML/`!!js`/HMR）。`WORKSHOP_KNOWLEDGE` 新增 `plugin-ui-slots`、`plugin-display-metadata`、`bundle-patch` 片段；`PluginContributions.slots` 清单预览、`prepareWorkshopDraft()` 保留 icon/locale/detail 与 slots 预览 id；v0.34.0 的 `system-info`（in-process widget，默认启用，13 个内置插件）通过 `overview.system` + `info` 提供电脑信息；详见 [ai-plugins-overview.md](ai-plugins-overview.md)；
- 工坊工程事实快照：`projectBaseline.asOf = PROJECT_BASELINE.asOf`（当前 <!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag-->）、`projectBaseline.facts = PROJECT_BASELINE.facts`；`WORKSHOP_CONTEXT_SCHEMA_VERSION = 6`（v0.33.0 仅内容更新，未改结构）；计数以当前 `docs/project-facts.md` 为准；
- 安装闸门口径：`docs/plugin-package-v2.md` / `docs/plugin-usage.md` / `docs/threat-model.md` 已写明 RPC 强制 `acknowledgePermissions`、单文件 import 前静态校验、UI 审阅勾选、工坊静态报告 `blocked` 闸门与 `eval`/`new Function` 禁止；同时明确这些都**不是运行时沙箱**；
- 可手动编辑的补充提示词入口不变：AI 顾问与工坊各自 `config.systemPrompt`（最多 20,000 字符），只追加为不可信偏好，不覆盖安全基线；详见 [docs/ai-prompts.md](ai-prompts.md)；
- AI 顾问/工坊配置独立，互不共用；模型仍只给建议/草稿，不能执行删除、安装或授权。

## 4. 文档与文件地图（下一步改造前应保持同步）

| 关注点 | 单一来源 / 主要文档 |
| --- | --- |
| 计数与测试规模 | `docs/project-facts.md/json`（`pnpm facts`）；`docs/thesis-outline.md`、`README.md`、`docs/benchmark.md`、`docs/mentor-brief/*` 必须用当前口径 |
| 架构与信任边界 | [docs/architecture.md](architecture.md)、[docs/threat-model.md](threat-model.md)、[docs/current-baseline.md](current-baseline.md)（本文） |
| 插件包规范 | [docs/plugin-package-v2.md](plugin-package-v2.md)、`packages/shared/src/plugin-manifest.ts`、`plugin-api.ts` |
| 插件自检 | [docs/plugin-testkit.md](plugin-testkit.md)、`scripts/plugin-testkit*.ts` |
| worker 运行时守卫 | [docs/runtime-capability-guard.md](runtime-capability-guard.md)、`packages/core/src/domains/kernel/worker-capability-guard.ts` |
| AI 工坊运行时测试器（MVP） | [workshop-runtime-test 验证记录](verification/workshop-runtime-tester-2026-12-18.md)、`packages/host/src/workshop-runtime-{test,child}.ts`、`packages/shared/src/workshop-runtime.ts`、[release-notes-v0.21.0.md](release-notes-v0.21.0.md) |
| 内置 A 类 Worker-first 验证记录 | [builtin-a-workers-2026-12-19.md](verification/builtin-a-workers-2026-12-19.md)、[release-notes-v0.22.0.md](release-notes-v0.22.0.md)、[builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md) |
| 外部 native Worker-first 运行时 | [docs/native-worker-runtime.md](native-worker-runtime.md)、`packages/core/src/domains/kernel/native-worker-proxy.ts`、`plugins.ts` |
| Windows OS 级隔离生产运行时 | [docs/os-isolation-runtime.md](os-isolation-runtime.md)、`packages/core/src/domains/kernel/os-sandbox.ts`、`scripts/os-sandbox/OsSandboxLauncher.cs`、`scripts/build-os-sandbox.mjs`、`tests/os-isolation-runtime.test.ts`、[v0.28 validation](verification/os-isolation-production-2026-12-20.md)、[v0.29 DSH 加固 validation](verification/os-isolation-dsh-hardening-2026-12-20.md) |
| Windows OS 级隔离历史 spike | [docs/os-isolation-spike.md](os-isolation-spike.md)、[spike/os-isolation/README.md](../spike/os-isolation/README.md)、`spike/os-isolation/*`、`tests/os-isolation-spike.test.ts` |
| AI 模型兼容与真实深度验证 | [docs/ai-model-compatibility.md](ai-model-compatibility.md)、[docs/verification/ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)、`scripts/ai-live-verify.ts`、`scripts/ai-deep-test.ts` |
| 内置插件升级改造评估 | [docs/builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)、`packages/core/src/manifest.ts`、`packages/plugins/*/src/index.ts` |
| 规则 schema 与索引 | [docs/rule-schema-and-scan-index.md](rule-schema-and-scan-index.md)、`packages/shared/src/rules.ts`、`packages/utils/src/walk-index.ts` |
| AI 提示词 | [docs/ai-prompts.md](ai-prompts.md)、`plugins/ai/src/profile.ts`、`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、`plugins/ai-workshop/src/index.ts` |
| AI 双插件当前总览 | [docs/ai-plugins-overview.md](ai-plugins-overview.md)（职责、独立配置、提示词/知识、v0.30–v0.33 同步、边界、验证入口） |
| 电脑信息插件 / 概览 slots | [v0.34.0 发布说明](release-notes-v0.34.0.md)、`packages/plugins/system-info/`、`packages/ui/src/components/UiSlotOutlet.vue`、`tests/system-info-plugin.test.ts`、[plugin-authoring.md](plugin-authoring.md) §10.3 |
| 界面/插件组织（v0.30–v0.32） | [ui-design-system.md](ui-design-system.md)、[bundle-manifest.md](bundle-manifest.md)、[plugin-organization-evaluation.md](plugin-organization-evaluation.md)、[plugin-authoring.md](plugin-authoring.md)、[plugin-package-v2.md](plugin-package-v2.md) |
| SDK / 工坊上下文 | `sdk/generated/*`、`packages/shared/src/sdk-*`、`scripts/sdk/cli.ts`；`pnpm sdk:generate` / `sdk:check` |
| 生成物与静态门禁 | `pnpm facts:check`（只读比较 facts/baseline/MD）、`pnpm docs:check`（当前口径文件清单由脚本维护）、`pnpm sdk:check`、`pnpm plugins:check`、`pnpm product:baseline:check`、`pnpm ui:layout:check`、`pnpm verify:checks`；CI 使用 `facts:check` 而非覆盖式 `pnpm facts` |
| 发布流程 | [docs/release-process.md](release-process.md)；每轮版本/文档/事实表/tag/zip 同步 |

## 5. OS 级隔离生产运行时（v0.28.0 起；v0.29.0 参照 DSH 加固）

v0.20.0 的 spike 已被 v0.28.0 生产化（有限边界）取代：Windows 上外部 v2 `cleaner/widget/active` 默认进入 **os-sandbox** 独立受限子进程。v0.29.0 按用户决定参照 DeepSeek Harness 的 `dsh-sandbox-windows-acl` / `dsh-win32-process` 模型加固写/删边界；未发布 AppContainer 读/网络隔离。

- 架构：`os-sandbox-launcher.exe`（`scripts/os-sandbox/OsSandboxLauncher.cs`，生产 helper）→ 受限令牌 + Low IL + 每插件能力 SID + Job Object；Node/Electron-as-Node 子进程运行与 worker_threads 同一份 NativeWorker 运行时（stdio v8 行协议适配 parentPort）；宿主 `NativeWorkerProxy.createOnTransport()` 保持全部 RPC/任务/UI/取消/超时语义。
- ACL 生命周期：每插件 `dataDir/os-sandbox/<safe-id>-<hash>/work` 是唯一可写目录；授权一次写入能力 SID `Modify` Allow + world `FILE_DELETE_CHILD` Deny（仅 `ContainerInherit`）+ Low 标签（v0.29.0）；撤销同时移除 SID 与 deny、恢复 Medium；仅目录继承 deny，文件不继承；重复授权/撤销幂等；runtime 只读；读不需要 ACL、读未隔离。
- 进程创建：`CreateProcessAsUserW` / `CreateProcessWithTokenW` 先以 `CREATE_SUSPENDED` 创建，`AssignProcessToJobObject` 成功后才 `ResumeThread`（v0.29.0），关闭创建到入 Job 的竞态窗口；Job 仍 `KILL_ON_JOB_CLOSE` + 256MB 进程上限。
- 默认策略：Windows `auto`（helper 可用用 os-sandbox；缺失/失败记录警告并回退 worker_threads）；`CORDCLEAN_OS_SANDBOX=required` fail-closed；`off` 强制 worker；`CORDCLEAN_OS_SANDBOX_HELPER` 可指定 helper；非 Windows off。
- 强制边界（实测）：写/删只允许 work 目录；outside 写/删 EPERM/EACCES；**无文件级 DELETE 授权时不能借父目录权限删除 work 内文件（v0.29.0，DSH FILE_DELETE_CHILD 拒绝）**；环境变量白名单（不含 API Key/Token/NODE_OPTIONS）；Job kill-on-close/进程内存上限；先挂起后入 Job 的派生后代在禁用后被回收；ACL 幂等授权/撤销。父进程死亡 watch 已实现但本轮未单独验收。
- 残余边界：读/网络/Node 子进程未隔离（Node 子进程仍可创建、后代继承 Job；受限孙进程 NAMED pipe stdio 可能 EPERM）；`cmd.exe` 工具兼容性残差；硬链接是文件对象别名、Everyone/ACL 可写路径/ACL 篡改未穷尽验收；无 CPU/IO/句柄配额；helper 未签名；不是完整 OS 沙箱，不替代签名/来源信任；desktop/integration 与旧式 native 不在 os-sandbox；12 个可信内置 worker 仍是 worker_threads。
- 下一步（如要开放插件市场/不可信分发/AI 自动安装）：读隔离 + 网络隔离（AppContainer/WFP/代理）+ 签名/发布者信任 + 完整攻击验收/ACL 诊断修复 + helper 发布签名与更新。

> 本文件不把 os-sandbox 描述为“完整 OS 沙箱”；详见 [os-isolation-runtime.md](os-isolation-runtime.md)、[v0.28 验证记录](verification/os-isolation-production-2026-12-20.md) 与 [v0.29 DSH 加固验证记录](verification/os-isolation-dsh-hardening-2026-12-20.md)。

## 6. v0.17.0：自动派生项目基线与 docs:check 扩展

- `pnpm facts`（`scripts/collect-facts.ts`）现在同时生成 `packages/shared/src/project-baseline.generated.json`：包含 version/asOf、facts（插件/默认任务/RPC/规则分类/规则/测试文件/用例）、promptContracts（AI 顾问契约版本、工坊上下文 schema 版本）与能力开关（nativeRuntime=in-process、runtimeGuard.scope=legacy-worker/osSandbox=false/nativeWorkerFirst=false、testkit/staticContract 非沙箱标记等）。
- `packages/shared/src/project-baseline.ts` 导出 `PROJECT_BASELINE` / `formatProjectBaselineSummary()` / `PROJECT_BASELINE_AS_OF`；AI 清理顾问提示词、工坊 `PLUGIN_SYSTEM_PROMPT`、`projectBaseline`、`buildWorkshopProfilePrompt`、工程规划 prompt 统一从该对象读取版本与计数。
- `pnpm docs:check` 现在覆盖：派生基线 vs `docs/project-facts.json` vs `package.json` vs SDK meta 的版本/计数一致；AI 顾问契约版本 vs docs/ai-prompts；工坊上下文 schema 版本；提示词/工坊源文件必须引用 `PROJECT_BASELINE`、`CURRENT_RULE_SCHEMA_VERSION`；禁止过期 `round46` / `第四十六轮` / `2026-11-30` 与硬编码 projectBaseline.asOf；并校验 README/current-baseline/benchmark/proposal 的当前版本。
- 变更流程：改版本/源码 → `pnpm facts`（重算 facts + 派生基线 JSON）→ `pnpm sdk:generate`（共享契约变化后）→ `pnpm docs:check`（发现漂移会失败并提示具体文件）。
- 本轮同时修复 `scripts/collect-facts.ts` 的内置插件来源解析：从 `scripts/plugins/builtin-plugins.json` 读取，`plugins.defaultEnabled` / `ids` 不再因 manifest 格式变化而误算为 0 / []。

## 7. v0.18.0：安装入口闸门与自动化校验加固

- **规则数文案漂移修复**：`scripts/plugins/builtin-plugins.json` 与生成的 `packages/core/src/manifest.ts` 中 `rule-pack` 描述由 `271` 修正为 `265`；`packages/plugins/rule-pack/rules/extra.json` 的 description 去掉硬编码数字。`docs:check` 从 16 增至 **22 个检查文件**，新增：builtin JSON/manifest/extra 的规则数派生校验、当前文档规则数锚点、旧口径 `271/401` 禁止。
- **facts:check**：`pnpm facts:check` 只读比较已提交的 `docs/project-facts.json`（忽略 `generatedAt`/`commit`）、`packages/shared/src/project-baseline.generated.json` 与 `docs/project-facts.md`（忽略生成时间行），不一致时给出具体差异并失败；CI 由 `pnpm facts` 改为 `pnpm facts:check`，不再用生成覆盖掩盖未提交漂移。
- **product baseline 修复并入 CI**：修复 `scripts/check-product-baseline.mjs` 的 CRLF 解析缺陷（此前 `manifest.ts` 被 CRLF 检出时 12 个插件全报 missing），新增 CRLF 回归测试；新增 `product:baseline:check`、`ui:layout:check` CI 步骤；新增 `pnpm verify:checks` 聚合静态门禁。
- **安装入口闸门**：
  - `plugins/install-package`、`plugins/install-native`、`plugins/install` 与 `ai/plugin/install` 在 RPC 层强制 `acknowledgePermissions: true`（缺失时在落盘/import 前拒绝）；
  - `plugins/install`（旧式 worker 单文件）与 `plugins/install-native`（原生 Cordis 单文件）在 `import()` 前执行 `validatePluginCode` 静态校验；`install-native` 不再接受绕过原生契约的单文件；
  - UI 插件包弹窗与本地插件弹窗新增审阅确认勾选，未勾选时安装按钮禁用；AI 工坊 `installGate` 将本地静态报告 `blocked` 纳入闸门；
  - 静态契约新增禁止 `eval` / `new Function`；仍保留静态契约可被拼接/编码绕过的残余边界，native 插件仍同进程，不是 OS 沙箱。
- **兼容与升级**：`plugins/install*` 的 RPC 参数新增必填 `acknowledgePermissions`（旧调用方需显式传 `true` 并自行承担审阅责任）；SDK 类型与仓库内调用/测试/E2E 已同步；`ai/plugin/install` 单文件路径也强制确认（此前仅 package 路径强制）。
- **测试/文档**：新增/更新安装确认、单文件静态校验、eval 禁止、工坊静态闸门、product baseline CRLF 等测试；事实表 **141 文件 / 1167 用例**；README、发布说明、导师简报、proposal D17、AI 提示词与威胁模型同步。

## 8. v0.19.0：外部 native 插件 Worker-first（worker_threads + RPC façade）

- **运行时范围**：外部 v2 `plugin.json` 包中 `kind=cleaner/widget/active` 在 `worker_threads` 中加载并执行 `apply(ctx)`；内置 12 插件、`desktop/integration` 外部包、旧式单文件 native 插件保持宿主进程内（`CORDCLEAN_NATIVE_WORKER=0` 可作排障回退）；
- **RPC façade**：worker 内提供 `cleaner`（仅 `define` + `scan`）、`ui`（resolve/command/emit/notify）、`system`（只读 env 快照 + 异步 info/live/disks/hotspots/exists）、`pathPolicy`（代理 `addRoot`；不代理 `addClearRoot`）、只读 `settings`、`effect`/`on`/`emit`/`logger`；`window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress` 明确不支持；`ctx.ui.register` 与 `ctx.plugin` 不支持；
- **宿主唯一删除入口**：worker 任务只支持 `scan` 候选；传入 `clean` 回调会在 `define` 阶段被拒绝；文件/目录删除只走宿主 `clean/start → 补偿链七步 → 执行器复核 → 隔离区/回收站/永久删除`；`scan` 的路径策略、去重、截断与覆盖完整性仍由宿主引擎执行与交叉核验；
- **生命周期**：任务/UI 解析器/命令/`pathPolicy.addRoot` 随 worker 停用或崩溃回收；配置更新先在当前 worker 校验，再重启 worker 重新 `apply`；worker 未捕获异常只把该插件标记为 `error` 并清理宿主注册；应用退出终止全部 worker；
- **明确边界**：worker_threads 共享宿主进程与 Node 运行时，**不是 OS 沙箱/OS 级隔离**；无 Job Object、受限令牌、Low IL、ACL 或独立子进程；worker 插件仍可 import Node fs；静态契约（禁止直接删除/网络/子进程/`eval`）仍非运行时强制；`desktop/integration` 与内置插件仍拥有完整宿主权限；`clean` 自定义清理是 v0.19.0 的兼容性收紧；
- **提示词/文档**：`WORKSHOP_CONTEXT_SCHEMA_VERSION` 5→6；AI 工坊提示词/契约/工程上下文/`docs/ai-prompts.md`、`docs/native-worker-runtime.md`、`docs/threat-model.md`、`docs/plugin-package-v2.md`、README 与导师简报同步 worker 边界；AI 顾问提示词契约仍为 v5；
- **门禁**：`pnpm facts` 生成 `nativeRuntime=worker-first-external`、`nativeWorker` 能力标记（transport/externalKinds/inProcessKinds/rpcFacade/hostSoleDeleter/osSandbox=false）；`docs:check` 校验这些标记与当前实现一致；`pnpm verify:checks`、全量测试、typecheck、build 与 Electron E2E（widget 插件 worker 运行时）通过；
- **下一阶段**：Phase 3 Windows OS 级隔离可行性 spike（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界；明确残余边界，不承诺完整 OS 沙箱）。

## 9. v0.20.0：Windows OS 级隔离可行性 spike（未接入生产）

- **原型**：`spike/os-isolation/`——`SandboxLauncher.cs`（C# P/Invoke，PowerShell `Add-Type` 编译，无新 npm 依赖）+ `run-spike.ps1` + `probe.mjs` + `run.mjs`；`tests/os-isolation-spike.test.ts` 自动验收；
- **机制**：独立子进程；Job Object `KILL_ON_JOB_CLOSE` + `JOB_OBJECT_LIMIT_PROCESS_MEMORY`（192 MB）；`CreateRestrictedToken(DISABLE_MAX_PRIVILEGE|WRITE_RESTRICTED)`，restricting SIDs = Everyone + logon SID（从 TokenGroups 发现）+ 路径派生的能力 SID（`S-1-4-a-b`）；令牌降 Low 完整性（`S-1-16-4096`）；默认 DACL 合并能力 SID；`CreateProcessAsUserW`（失败尝试 `CreateProcessWithTokenW`；不回落不受限）；`allowed` 目录通过 `.NET Set-Acl` 授能力 SID `Modify(OI)(CI)` + `icacls` 设 Low 标签；
- **实测（Windows 11 IoT 企业版 LTSC 10.0.26100，Node 24.24.0，标准用户；PowerShell 7.6.6 与 5.1.26100.8115）**：allowed 写/读/删允许；outside 写/删 `EPERM` 且 sentinel 保留；lowonly（Low 标签、无能力 ACE）写 `EPERM`（证明能力 SID ACL 是写边界一部分）；outside 读允许（读未隔离）；回环 TCP 允许；Node 子进程可创建；`cmd.exe` 子进程失败（exit 1，工具兼容性残余）；Job kill-on-close 生效（400ms 关 Job，1.5s 后写 marker 的子进程未写出）；临时目录清理成功；
- **残余边界**：读/网络/进程创建未隔离；Everyone 广泛授权对象、硬链接、ACL 可写路径未验证/已知风险；无 `FILE_DELETE_CHILD` Deny、per-session temp SID/撤销缓存、`read-only` 模式；Job 内存上限已配置但未压力验证；无 CPU/IO/句柄配额；无生产 IPC/ACL 生命周期/部署/CI；
- **结论**：局部可行；**未接入** `PluginManager`/`NativeWorkerProxy`，生产仍是 worker_threads（非 OS 沙箱）；生产化需另行评审与实施（见 §5 与 [os-isolation-spike.md](os-isolation-spike.md)）；
- **提示词/文档**：AI 工坊提示词/契约/工程规划补充“OS 级隔离仅完成可行性 spike、未接入生产”；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6、AI 顾问契约仍 v5；`docs:check` 继续校验既有能力标记（nativeWorker.osSandbox=false / runtimeGuard.osSandbox=false）；新增 [os-isolation-spike.md](os-isolation-spike.md)、`spike/os-isolation/README.md`、发布说明与 D19。

## 10. v0.20.1：AI 双插件 V4.1 Flash 接口适配与深度验证

- **真实模型结论（`https://api.deepseek.com`，`deepseek-flash` = DeepSeek-V4.1-Flash-1017）**：官方 `/models` 只返回 `{id, object, owned_by}`；请求必须使用稳定 ID `deepseek-flash` / `deepseek-v4-pro`，传 `deepseek-v4.1-flash` 会 HTTP 400；chat 流支持 `stream_options.include_usage`；thinking + `response_format` 可用；
- **模型接口修复**：`mergeKnownModel` 用内置目录补齐缺失能力（1M 上下文 / 393K 输出 / 视觉 / 推理等级），远端显式字段优先；`LEGACY_MODEL_ALIASES` 增加 v4.1 常见写法；`streamResponseLimit` 8–64MB + `jsonResponseLimit` 1–16MB；chat SSE 请求 `stream_options.include_usage` 并解析 usage（`parseSseUsage`/`mergeUsage`），顾问流式分析 usage 不再为 0；
- **工坊生成链路**：规划 `max_tokens` 8K–32K（截断翻倍重试、校验/类型错误带反馈重试）；`scanScope`/`risks`/`tests` 容忍字符串/对象数组；计划与草稿文件树比对忽略宿主生成的 `plugin.json`；草稿 `notes` 优先取工具参数 `notes`；提示词/契约增补 worker 服务子集、`Config`、禁止自定义 `clean` 与丰富度要求；
- **深度验证**：`scripts/ai-deep-test.ts` 覆盖顾问（模型元数据、流式分析/usage、候选/任务约束、直答、视觉、取消、别名、非法模型）与工坊（丰富 cleaner：多文件+Config+覆盖证据+声明式 UI；独立页面 widget；active 定时/通知；危险能力请求；modify；repairFile），并真实安装/启用/扫描/UI 调用/卸载生成插件；结果见 [verification/ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)；
- **文档**：新增/更新 [ai-model-compatibility.md](ai-model-compatibility.md)、[ai-prompts.md](ai-prompts.md)、[architecture.md](architecture.md) §10、[plugin-package-v2.md](plugin-package-v2.md) §3.1、README、导师简报、事实表与发布说明；
- **未变**：生产运行时仍为 worker_threads + RPC façade（非 OS 沙箱）；工坊上下文 schema 仍 6、AI 顾问契约仍 v5；OS 级隔离生产化仍待拍板。

## 11. v0.20.2：AI 接口配置上下限放宽 + 内置插件升级改造评估

- **AI 接口上限/下限（`packages/shared/src/ai-limits.ts` 单一事实来源）**：
  - `maxInputTokens`：默认 262,144；范围 131,072–4,194,304（原默认/下限 60,000、上限 320,000）；
  - `maxTokens`：默认 131,072；范围 131,072–1,048,576（原默认/下限 60,000、上限 320,000）；实际请求仍按 `/models` 或内置目录的输出上限收敛（V4.1 Flash 仍为 393,216）；
  - `timeoutMs`：10,000–1,800,000；顾问默认 300,000、工坊默认 600,000（原下限 3,000、默认 90,000/360,000、上限 600,000）；
  - `retries`：0–10，默认 2（原 0–5、默认 1）；HTTP 重试尝试与工坊生成/草稿重试上限同步到 11；
  - 未知模型回退能力：上下文 1,048,576 / 输出 393,216；流式响应上限 16–256MB；非流式 4–64MB；
  - AI 顾问/工坊、UI 设置表单与默认值迁移、host 状态回退、脚本（`ai-live-verify`/`ai-smoke`）与测试同步；**不改生产运行时、不改提示词契约（顾问 v5、工坊 schema 6）**；
- **内置插件升级改造评估**（[builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)）：
  - **A 类可优先 Worker-first 试点（4）**：`shortcuts`、`empty-dirs`、`large-files`、`duplicates`——只读扫描 + 候选上报，删除走宿主引擎；需打包为自包含 ESM、`Config` 函数化、worker `settings.onChange` 通知（shortcuts 不需要）、性能/回归验证；
  - **B 类需宿主清理代理协议（4）**：`recycle`、`startup`、`registry`、`leftovers`——自定义 `clean`/`deleteInternal`/注册表读写与 `.reg` 备份；worker 当前拒绝自定义 clean 且无注册表 API，需设计受控宿主 broker 后再迁移；
  - **C 类保持宿主进程内（4）**：`rule-pack`（rules/evaluator）、`scheduler`（plugins/cleaner.clean/rules）、`ai`（aiContext/egress/evaluator）、`ai-workshop`（plugins/安装链/SDK）——可信核心/编排/AI 层，迁移无安全收益且扩大攻击面；
  - 另可独立做“结构统一”（v2 风格清单/Config/contributes/生命周期，仍进程内），但本轮不重写内置插件；建议先做 A 类试点（如 `shortcuts` 或 `large-files`）再决定是否扩大；
- **验证**：新增/更新 `tests/ai-token-limits.test.ts`（默认/上下限/超时重试/响应上限）等；`pnpm facts` → 143 文件 / 1180 用例；`pnpm verify:checks`、全量测试、typecheck、build、E2E 同步；真实接口用 `max_tokens=131072` 探测 HTTP 200 通过。

## 12. v0.21.0：AI 工坊运行时测试器 MVP + 日志驱动修复闭环

- **运行时测试器（MVP）**：新 RPC `ai/workshop/runtime-test`（`packages/shared/src/workshop-runtime.ts` 报告契约）→ `packages/host/src/workshop-runtime-test.ts`（宿主调度/临时目录/超时/脱敏）+ `packages/host/src/workshop-runtime-child.ts`（独立 Node/Electron 子进程：临时 dataDir + 夹具 + 真实 worker 内核）→ `packages/ui/src/components/AiWorkshopRuntimeReport.vue`（报告面板）。
  - 支持外部 v2 `cleaner / widget / active`（worker_threads）：`install` → `enable`（必须 active + worker）→ `config`（Config 默认值/热更新）→ `tasks`（cleaner 至少一个任务）→ `scan`（只读扫描插件任务；**不调用 clean**）→ `ui`（resolver）→ `commands`（命令）→ `disable`（停止并回收任务/UI）→ `uninstall`（插件记录消失）；`desktop / integration`、含第三方依赖、未通过静态校验的草稿返回 `skipped` / `validate failed` 说明；
  - 子进程环境：临时 dataDir 与夹具（`TEMP/TMP/TMPDIR`→夹具 Temp、`LOCALAPPDATA`→夹具、`APPDATA/USERPROFILE/HOME`→夹具），移除 API Key/Token/凭据类环境变量；宿主硬超时 60s（可配置 10–120s）后终止子进程；主进程/主 dataDir 不受影响；不安装 npm 依赖、不执行 clean；
  - 报告契约：`WorkshopRuntimeTestReport`（ok/status/kind/pluginId/runtime/steps/issues/logs/limits + startedAt/durationMs/timeoutMs）；issue 尽量按错误堆栈/文件名定位到草稿文件；临时路径替换为 `<data>/<package>/<fixture>/<tmp>`；`pnpm build` 额外构建 `apps/desktop/dist/workshop-runtime-child.mjs`（Electron 用 `ELECTRON_RUN_AS_NODE=1` 或开发态 Node/tsx 启动）；
  - 脱敏与边界：worker_threads 共享宿主进程/Node，**不是 OS 沙箱/OS 级隔离**；运行测试通过 ≠ 安全认证/安装授权；测试器通过 env 覆盖引导插件扫描夹具，但不禁止插件硬编码读取真实目录（只读）；不调用 clean，不安装依赖；MVP 边界见报告 `limits` 字段；
- **日志驱动修复闭环**：运行时报告 UI 展示步骤/问题/脱敏日志；每个带 `file` 的问题提供「用日志修复此文件」→ 自动汇总该文件静态校验错误 + 运行时错误/失败步骤/日志摘录 → 既有 `ai/workshop/repair-file`（不改提示词契约）→ 现有 Diff 预览确认（不自动覆盖）→ 应用后草稿指纹变化使旧报告自动失效 → 重新校验 → 可重新运行测试；纯函数 `collectRuntimeRepairErrors` / `buildRuntimeRepairContext`（`packages/ui/src/views/ai-workshop-runtime-repair.ts`）单测覆盖；
- **测试与验证**：新增 `tests/workshop-runtime-test.test.ts`（9 用例：合格 cleaner/widget、扫描抛错/apply 抛错、desktop/integration/依赖/语法失败、RPC、密钥环境不泄漏、报告脱敏）；`tests/ai-workshop-view-model.test.ts` 增加日志→修复提示单测；`pnpm facts` → **144 文件 / 1192 用例 / 83 RPC**；`pnpm verify:checks`、全量 vitest、typecheck/typecheck:ui、build、Electron E2E 见验证记录；已手工验证 `apps/desktop/dist/workshop-runtime-child.mjs` 编译产物可运行；
- **未变**：生产运行时仍为 worker_threads + RPC façade（非 OS 沙箱）；AI 顾问提示词契约 v5、工坊上下文 schema 6；`buildWorkshopProfilePrompt` 仅增补运行时测试器提醒，不改契约版本；OS 隔离生产化仍暂缓；未推送远端。

## 13. v0.22.0：可信内置 A 类插件 Worker-first（shortcuts / large-files / duplicates / empty-dirs）

- **迁移范围**：仅 v0.20.2 评估中的 A 类 4 个纯扫描内置插件；`source` 仍 `builtin`、不可卸载、随应用发布，任务 id/名称/风险/`defaultSelected`/UI 贡献不变；B 类（`recycle/startup/registry/leftovers`）与 C 类（`rule-pack/scheduler/ai/ai-workshop`）共 8 个继续进程内（B 类需宿主清理代理，C 类为可信编排/AI 核心）。
- **可信内置 worker 包**：每个插件新增 `packages/plugins/<id>/src/worker-entry.ts`（复用原插件 setup/扫描逻辑，Config 使用 worker 支持的函数式约定）；`scripts/build-builtin-workers.mjs` 用 esbuild 打包为自包含 ESM `builtin-workers/<id>.mjs`（不残留 `@cordclean/*` import），`pnpm plugins:generate` / `build:desktop` 生成，`pnpm plugins:check` 校验 drift；`scripts/build-desktop.mjs` 把它们复制到 `apps/desktop/dist/builtin-workers/`；清单 `scripts/plugins/builtin-plugins.json` 的 `runtime: "worker"`、`workerEntry`、`workerKind`、`workerServices` 逐项显式登记，生成到 `packages/core/src/manifest.ts`（仍只有懒加载 import，不执行代码）。
- **加载与隔离边界**：`PluginManagerService` 对 `runtime=worker` 的内置记录使用同一 `NativeWorkerProxy`（worker_threads + RPC façade）；内置 worker 调用 `ctx.cleaner.define` 注册的任务只支持 `scan` 候选，删除仍由宿主清理引擎/补偿链/执行器完成；`desktop/integration` 及未迁移内置插件不变。**worker_threads 仍不是 OS 沙箱**；A 类插件代码为可信内置源码，不经过外部安装审批/包沙箱，但也不获得删除执行权。
- **动态设置**：worker 的只读 `settings` 快照新增宿主 → worker 的 `settings-changed` 推送（`NativeWorkerProxy.updateSettings`，由 `PluginManagerService` 订阅 `ctx.settings.onChange` 触发，不重启 worker）；`ctx.settings.onChange` 在 worker 内真实可用；`large-files`/`duplicates`/`empty-dirs` 继续在扫描开始时读取 `settings.analysis.roots/readOnlyRoots/excludes`、`scan.*`，设置变化后重新声明 pathPolicy 辖区。`PUBLIC` 环境变量加入插件环境白名单（shortcuts 公共桌面路径与进程内一致）。
- **回滚**：`CORDCLEAN_BUILTIN_WORKER=0` 让 A 类 4 个插件回退进程内加载（与 `CORDCLEAN_NATIVE_WORKER=0` 的全局回退区分）；产物缺失时自动回退进程内并继续可用。
- **测试与验证**：新增 `tests/builtin-a-workers.test.ts` 7 用例（4 个自包含产物与 manifest 元数据、shortcuts 生命周期/配置热更新、shortcuts 夹具 .url 死链+Startup 切换、large-files 夹具扫描 + `settings.patch` 实时新根、empty-dirs 夹具空目录、duplicates 夹具哈希、`CORDCLEAN_BUILTIN_WORKER=0` 回退）；既有 shortcuts/large-files/duplicates/empty-dirs 契约、shortcuts 假阳性、native worker runtime 测试保持通过；`pnpm facts` → **145 文件 / 1199 用例 / 83 RPC**；全量 vitest、verify:checks（含 plugins:check worker drift）、typecheck/typecheck:ui、build、Electron E2E 结果见验证记录。
- **未变/边界**：AI 顾问提示词契约 v5、工坊上下文 schema 6（仅提示词内容同步 A 类 worker 事实）；无新 RPC、无存储格式变化；OS 隔离生产化仍暂缓；未推送远端。

## 14. v0.23.0：B 类 privileged worker + C 类 trusted-core 收口

- **B 类迁移**：`recycle`（worker 125,971B）、`startup`（92,521B）、`registry`（88,511B）、`leftovers`（98,726B）4 个内置插件新增 `worker-entry.ts`（薄包装复用原进程内插件定义），生成 `builtin-workers/*.mjs` 并在信任清单登记 `runtime=worker` + `workerCustomClean: true`。
- **宿主受控 clean 桥**：`NativeWorkerProxyOptions.allowCustomClean` 仅对可信内置 B 类开启；worker `ctx.cleaner.define` 在有该授权时允许 `clean(items, cleanCtx)`；宿主把任务包装为带 clean 的 TaskDefinition，`runtime.clean()` 通过请求调用 worker clean，并转发取消；`cleanCtx.deleteInternal` 经 `hostCall(executor.deleteInternal)` 由宿主 `ExecutorService.deleteInternal` 执行并校验 reason/路径；外部 worker 仍拒绝自定义 clean。
- **B 类执行边界**：注册表读写/.reg 备份/计划任务禁用/PowerShell 等由可信内置插件代码在原 worker 中执行（仍非 OS 沙箱、仍为同用户权限的受信代码）；deleteInternal 由宿主代理；C 类与未迁移逻辑不变。
- **C 类收口**：`rule-pack`、`scheduler`、`ai`、`ai-workshop` 在信任清单中显式 `runtime: "in-process"` + `trustTier: "trusted-core"`，无 workerEntry/产物；`manifest.ts` 计数：8 个 `runtime: worker`（A4+B4）、4 个 `runtime: in-process`（C4）、4 个 `workerCustomClean: true`、4 个 `trustTier: trusted-core`。C 类保持宿主进程内是明确架构决策（不把 rules/evaluator/plugins/AI/窗口等高权限服务暴露给 worker），不是遗漏。
- **提示词**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt()` 同步 B/C 事实；AI 顾问契约仍 v5，工坊上下文 schema 仍 6；无新 RPC（83）。
- **测试**：`tests/builtin-b-workers.test.ts` 4 用例（8 worker/4 in-process 元数据与产物；B 类 active+worker 任务 id/禁用回收；C 类 in-process；trusted worker custom clean 桥 dry-run + deleteInternal 代理 + 不允许未授权 clean）；`tests/builtin-a-workers.test.ts` 更新为 8 worker 计数；全量 vitest/verify:checks/typecheck/build/E2E 待回填（见验证记录）。
- **边界**：B 类迁移是 trusted privileged worker，不是 OS 沙箱；deleteInternal 有宿主校验，但 registry 操作/子进程仍由可信插件在 worker 中直接执行；OS 隔离生产化仍暂缓；未推送远端。

## 15. v0.24.0：B 类注册表/备份宿主 broker 化 + 清理页“维护计划预览”

- **B 类注册表/备份 broker**：`packages/utils/src/proc.ts` 的 `reg`/`powershell` 与新增 `ensureBackupDir` 检测到 `__cordcleanRegistryBroker` 时改走 `hostCall('broker.*')`；worker 仅在 `allowRegistryBroker=true`（信任清单 `workerRegistryBroker: true`：startup/registry/leftovers）时由 `NativeWorkerProxy` 注入桥；宿主 `callRegistryBroker` 限定 reg 子命令 `query/export/delete/add`、脚本长度 ≤120k、超时/缓冲上限；`backup.ensureDir` 在宿主创建备份目录；未授权 worker 不注入桥且 `systemCallForWorker` 拒绝 broker 方法。B 类仍通过宿主 deleteInternal 代理与自定义 clean 桥；`runCommand`/计划任务等非注册表子进程仍由可信 worker 执行（非 OS 沙箱）。
- **清理页维护计划预览**：`clean-preflight.ts` 新增纯函数 `buildMaintenancePlanPreview()`；`CleanView.vue` 在有勾选时展示 `cc-card maintenance-plan`（`data-testid="maintenance-plan-preview"`）：操作数/预计释放（扫描时估算）/涉及任务/处理方式、项目构成/恢复性/风险、额外确认列表与只读说明；不执行、不改选择、不替代执行校验/清理报告；E2E 校验关键字段。
- **测试**：`tests/clean-preflight.test.ts` +2 用例（3 类项目、永久删除/风险/失效选择额外确认；隔离模式可恢复与预演说明、受保护项不计入）；`tests/builtin-b-workers.test.ts` 5 用例（+startup worker 经宿主 broker 扫描、backup.ensureDir、非法 reg 子命令/空脚本/未知方法拒绝）；全量 vitest/verify:checks/typecheck/typecheck:ui/build/E2E 见验证记录；facts **146 文件 / 1206 用例 / 83 RPC**。

## 16. v0.24.1：AI 提示词与全局文档事实同步

- 本版本仅同步文本/文档/生成物与版本号：`packages/shared/src/ai-workshop.ts`、`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai-workshop/src/contract.ts` 更新为 8 个可信内置 worker（A4+B4）+ C 类 4 个 trusted-core 进程内；B 类注册表/备份经宿主受控 broker、custom clean 经宿主受控桥、deleteInternal 宿主执行器代理；C 类不迁 worker 是架构决策；修正 `focus` 中旧“内置插件保持进程内”表述。
- 全局文档同步：README、current-baseline、native-worker-runtime（§7–§8）、plugin-package-v2（7.3）、builtin-plugin-upgrade-assessment、runtime-capability-guard、ai-prompts；旧 v0.19 条目标注历史口径；新增 release-notes-v0.24.1 / verification/prompt-docs-sync-2026-12-19。
- 无运行时/UI 逻辑变更、无新 RPC（83）、契约仍 v5/工坊 schema 6；facts 146 文件/1206 用例；验证见 [prompt-docs-sync-2026-12-19.md](verification/prompt-docs-sync-2026-12-19.md)。

## 17. v0.25.0：C 类离开宿主进程（阶段 1：rule-pack worker + 显式 C 服务桥/审计）

- **决策推翻**：用户明确要求 C 类离开宿主进程，“C 类保持进程内是架构决策”不再成立；改为分阶段迁出。阶段 1 完成 `rule-pack`：`runtime: worker`、`workerKind: cleaner`、`workerCBridge: true`、`workerServices` 增加 rules/evaluator；生成 `builtin-workers/rule-pack.mjs`（约 246KB），共 9 个内置 worker 产物；剩余待迁出 C 类 `scheduler/ai/ai-workshop` 仍 in-process/trusted-core（暂态，不是永久决策）。
- **显式 C 服务桥**：仅 `allowCBridge`（rule-pack）的 worker 获得 `ctx.rules`（importRules/list）与 `ctx.evaluator`（evaluate）代理；宿主 `systemCallForWorker` 的 `c.rules.importRules`/`c.rules.list`/`c.evaluator.evaluate` 需 `allowCBridge`；rule-pack `setup` 改为 `await importRules`；宿主用自建 scope 调 `RulesService.importRules`，清理器入 `record.workerCleanups`，`scope.emit` 转发宿主；worker 停用/失败时清理规则与任务。
- **审计**：`auditWorkerCall` 对 `c.*`、`broker.*`、`executor.deleteInternal` 记录 `[worker-audit] <plugin> <method>` 与计数/脚本字符数（不记录规则正文/密钥）；仍为 worker_threads 非 OS 沙箱。
- **测试**：新增 `tests/builtin-c-workers.test.ts` 2 用例（9 worker/1 workerCBridge/3 in-process/3 trusted-core 与产物；rule-pack worker active/规则与任务回收/恢复）；rule-pack contract + rules 测试通过；A/B worker 测试计数更新；全量验证/facts 见 [c-worker-stage1-2026-12-19.md](verification/c-worker-stage1-2026-12-19.md)（facts 147 文件/1208 用例/83 RPC）。

## 18. v0.26.0：C 类全部离开宿主进程（scheduler / ai / ai-workshop worker + 服务/事件代理与审计）

- **C 类完成**：`scheduler`（v0.26.0，80,273B）、`ai`（270,283B）、`ai-workshop`（650,710B）迁为可信内置 worker；`rule-pack`（v0.25.0）已在阶段 1；至此 **12 个可信内置 worker（A4+B4+C4）、0 个 in-process、4 个 workerCBridge 白名单标记（仅 C 类 4 个插件）。
- **scheduler**：worker 经显式 C 服务桥获 cleaner.list/has/lastScan/scan/clean、plugins.list、rules.list、settings.set（workerSettings 增加 scheduler 快照）与 async 事件桥（`c.event.on/off/emit`；宿主 `dispatchWorkerEvent` 供 API 授权/运行）；`rulesHash` 支持同步 in-process 与 Promise worker 两种返回值；授权/撤销处理器返回新配置并兼容 callback；宿主 API `scheduler/authorize|revoke|run` 改走 async `dispatchWorkerEvent`（旧同步 `ctx.emit` callback 仅保留 in-process 兼容）；实测约 31 任务/306 规则环境 worker 启动、授权、run 经宿主 cleaner.scan/clean 自动清理 safe 项。
- **ai**：worker `ctx.reflect.provide` 把 Service 方法表登记宿主 → PluginManager 用 `ctx.reflect.provide` 创建 async 服务代理（`ctx.ai`）；新增 egress.check、aiContext.list/collect、evaluator.register/unregister/use 与宿主→worker 评估策略回调（`run-evaluator`）；`AiService` 的 cleaner.list/lastScan/egress.check 改 await；`status()` 用缓存的 aiContext 列表保持同步 API；setup async + `await evaluator.use('ai')`。
- **ai-workshop**：同样 Service 代理 `ctx.aiWorkshop`；cleaner.list/plugins.list/settings/事件桥；`projectBrief` 改 async；宿主 API 状态/取消等 await 服务代理；进度事件经 worker→宿主转发。
- **验证**：`tests/builtin-c-workers.test.ts` 4 用例（清单/产物 12 worker/4 workerCBridge? 实际 12 workerCBridge 配置；rule-pack 生命周期；scheduler worker 授权+run 全链路；ai/ai-workshop Service 代理状态/contextCheck/models/evaluator 注册回收）；AI 相关 8 个测试文件 70 用例、rule-pack/rules 21 用例、scheduler 43 用例通过；全量 vitest 与 E2E 见验证记录；facts 147 文件/1209 用例/83 RPC。
- **边界**：worker_threads 仍非 OS 沙箱；Service 代理调用为跨线程 async；in-process `ctx.emit` 同步 callback 模式在 worker 场景改为 async `dispatchWorkerEvent`（公开 API 已适配）；审计仍为宿主 logger `[worker-audit]`（方法/计数/字符数）并非独立不可抵赖日志。

## 19. v0.26.1：两个 AI 插件实机深度测试与修复

- **真实模型测试**：`scripts/ai-deep-test.ts` **28/28**、`scripts/ai-live-verify.ts` **16/16**（DeepSeek 官方 API，model=deepseek-flash；Key 仅来自环境变量，不入库/配置/日志；结果脱敏存 `.run/ai-deep-result.json`、草稿存 `.run/ai-deep-artifacts/`）。
- **修复**：AI worker env 快照 sanitize 掉 API Key 导致真实模型 AUTH 未配置 Key；新增 `workerSecretEnv` 信任白名单（仅 AI worker 的 DEEPSEEK_API_KEY/OPENAI_API_KEY/DASHSCOPE_API_KEY），`enableNativeWorker` 注入允许变量；`ai-workshop.envKey()` 优先 `ctx.system.env.get`；新增回归用例（builtin-c-workers 5 用例）。
- **生成插件实测**：cleaner `dev-cache-radar` 3 文件/773 行，扫描夹具 3 项 0 错误 coverage complete；widget `system-insight-board` 3 文件/1,164 行含独立页面，3 cards/2 commands 可用；active `pulse-monitor` 2 文件/237 行，事件/通知可触发、disable 停止；危险请求被拒绝并生成安全替代；modify 新增 show-summary 且 maxItems 默认 50；repair 语法通过；三类均能安装/启用/禁用/卸载无残留。
- **测试脚本**：deep-test 适配 worker async Service 代理（await status/contextCheck/cancelAnalyze）；active 测试过滤 pause 命令与自适应通知节奏（模型可加 pause/resume、notifyEvery=3/5），避免测试假设造成假失败。
- **限制**：真实模型输出有非确定性（一次 cleaner reportRoot 传对象致 coverage incomplete，后续运行 complete；建议提示词强调字符串根路径）；未做 OS 隔离；Key 位于受信 worker 内存；审计仍为 logger `[worker-audit]`。
- **发布**：版本 0.26.1；facts 147 文件 / 1210 用例 / 83 RPC；验证见 [ai-deep-test-2026-12-19.md](verification/ai-deep-test-2026-12-19.md)。

## 20. v0.26.2：全量 UI 按键/交互审计与两个真实 UI 缺陷修复

- **审计**：新增 `scripts/e2e-full-audit.mjs`，真实 Electron + 临时 dataDir/夹具（`clean.mode=quarantine`）下 **46/46 通过**、0 JS 异常；覆盖壳层/概览/清理/隔离区/历史/插件/设置/AI 顾问与工坊的主要按键、筛选、对话框与清理→隔离区→恢复链路。
- **修复 1**：AI 顾问页被 KeepAlive 缓存，在插件页启用 AI 后仍显示「AI 插件未启用」/按钮不可用（宿主 `ai/status.available=true`）；`setPluginEnabled` 在 enable/disable 完成后主动刷新 `aiStatus`（3 次重试）。
- **修复 2**：设置页「恢复默认」把嵌套 `buildPatch()` 传入期望扁平表单快照的 `previewResetDefaults()`，changes 恒 0、永远提示已是默认值；改为 `previewResetDefaults(form)`，数字项 dirty 后确认框正常出现。
- **回归**：既有 `e2e-ui.mjs` 通过；`verify-clean-ui.mjs`（mock 3000 项）25/25；全量 vitest 146 文件 / 1201 passed / 5 skipped（1206 执行）；facts 147 文件 / 1210 用例 / 83 RPC。
- **边界**：OS 原生副作用按钮（文件选择器/外部打开/导出）与真实模型 UI 生成调用未实际点击；破坏性确认（清空历史/隔离区、外部包安装卸载等）仅验证到确认框或由单元/集成测试覆盖；详见 [ui-full-audit-2026-12-19.md](verification/ui-full-audit-2026-12-19.md)。
- **发布**：版本 0.26.2；无新 RPC（83）；未推送远端。

## 21. v0.27.0：文档/工程效率“反内卷”（单一来源 + 自动标记 + 版本一条命令）

- **问题**：每次版本/计数变化需手改十几份文档与生成物，v0.26.2 发布触及约 48 个文件；README 顶部成为跨版本长摘要，mentor-brief 的 data-count 与文本两处并存。
- **实现**：`scripts/doc-markers.ts` 定义 17 个 `<!--cc:token-->` token 与 16 个当前口径文档 `DOC_SYNC_FILES`；`scripts/sync-docs.ts`（`pnpm docs:sync` / `docs:sync:check`，后者已入 `verify:checks`）；`scripts/bump-version.mjs`（`pnpm version:bump X.Y.Z`：更新版本源 → facts → SDK → 12 worker → docs:sync）。`scripts/check-docs.mjs` 先剥离标记，旧口径检查保持有效。
- **迁移**：86 处手写版本/计数 → **113 处 cc 标记** / 16 个文档；README 顶部改为自动 `latestReleaseBlock`（历史看 CHANGELOG）；mentor-brief 移除 data-count 副本并改 05-script 读取标记文本；current-baseline 仅顶部当前状态加标记，§11–§20 历史章节保留原样。详见 [doc-single-source.md](doc-single-source.md)。
- **验证**：新增 `tests/doc-sync.test.ts` 3 用例；facts 147/1210 → **148 文件 / 1213 用例** 后 `pnpm facts && pnpm docs:sync` 自动更新 5 个文档计数，`docs:check` 通过；`pnpm version:bump 0.27.0` 实测（11 个文档 / 113 处标记更新）。
- **仍手工的边界**：未入 facts 的派生展示值（默认装载 38 类/397 条、默认勾选 16 类/178 条、deepOnly 51 条、候选根 469、缺陷 76 条、历史耗时）、release notes/CHANGELOG/验证记录、历史发布链接；后续若频繁变动先把派生量纳入 facts。
- **发布**：版本 0.27.0；无新 RPC（83）；未推送远端。

## 22. v0.28.0：OS 级隔离生产运行时（Windows 外部 v2 cleaner/widget/active）

- **范围**：仅 Windows 外部 v2 `cleaner/widget/active`；可信内置 12 worker 仍 `worker_threads`；`desktop/integration` 与旧式 native 仍宿主进程内；legacy worker 守卫不变。
- **实现**：`os-sandbox-launcher.exe`（C#，`scripts/os-sandbox/OsSandboxLauncher.cs`，`pnpm os-sandbox:build` / build:desktop 自动编译）+ `packages/core/src/domains/kernel/os-sandbox.ts`；受限令牌 `WRITE_RESTRICTED`（Everyone + logon SID + 每插件能力 SID）、Low IL、能力 SID ACL 写/删边界（仅 `dataDir/os-sandbox/<safe-id>-<hash>/work`）、Job Object `KILL_ON_JOB_CLOSE` + 256MB 进程上限、父进程死亡终止 Job；stdio 换行 `v8.serialize` 协议适配 `parentPort`，与 worker_threads 共用同一份 NativeWorker 运行时（`NativeWorkerProxy.createOnTransport`）；插件 stdout 重定向 stderr；最小 env 白名单（无 API Key/Token/NODE_OPTIONS）；ACL 授权/撤销幂等（禁用/退出/崩溃撤销；异常残留由下次幂等重授覆盖）。
- **策略**：`CORDCLEAN_OS_SANDBOX`（Windows 默认 `auto`；`required` fail-closed；`off` 强制 worker；helper 缺失/启动失败在 auto 下警告并回退 `worker_threads`）；`CORDCLEAN_OS_SANDBOX_HELPER` 可覆盖 helper 路径；`runtime` 新增 `'os-sandbox'`；插件卡片显示运行时透明标签。
- **边界（不夸大）**：只强制**写/删 + Job 回收**；**读、网络、Node 子进程未隔离**；`cmd.exe` 兼容性残差；Everyone/硬链接/ACL 可写路径/Job breakaway/ACL 篡改/CPU/IO/句柄配额/内存上限压力未穷尽验收；helper 未签名、无更新机制；不是完整 OS 沙箱，不替代签名/来源信任。详见 [os-isolation-runtime.md](os-isolation-runtime.md) 与 [验证记录](verification/os-isolation-production-2026-12-20.md)。
- **提示词/基线**：`PROJECT_BASELINE.capabilities` 更新为 `nativeRuntime=os-sandbox-external`、`nativeWorker.transport=os-sandbox` / `fallbackTransport=worker_threads` / `builtinInProcess=false` / `osSandbox`（production/scope/enforced/notEnforced）；新增 `formatRuntimeBoundarySummary()` 并注入 AI 顾问/工坊提示词与工程上下文；`docs:check` 校验强制/残余标记。`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6，AI 顾问契约仍 v5。
- **测试**：`tests/os-isolation-runtime.test.ts` 5 用例；既有 spike 保留；Electron E2E 临时外部 widget 实测 `runtime=os-sandbox`；全量 vitest / verify 见验证记录；facts **149 文件 / 1218 用例 / 83 RPC / 395 规则**；版本由 `pnpm version:bump 0.28.0` 升级（113 标记 / 16 文档自动同步）。
- **发布**：版本 0.28.0；无新 RPC（83）；未推送远端。

## 23. v0.29.0：参照 DSH 加固 Windows ACL 沙箱

- **实现**：`os-sandbox` 写/删边界补上 world `FILE_DELETE_CHILD` 仅目录继承拒绝、先 `CREATE_SUSPENDED` 创建后入 Job；ACL 授权/撤销幂等（含 deny 规则）；仅覆盖 Windows 外部 v2 cleaner/widget/active；读/网络/Node 子进程仍未隔离，不是完整 OS 沙箱。详见 [v0.29.0 发布说明](release-notes-v0.29.0.md)、[os-isolation-runtime.md](os-isolation-runtime.md)。
- **验证/文档**：新增 os-sandbox 加固用例；更新 current-baseline、os-isolation-runtime/spike、threat-model、native-worker-runtime、README 与 AI 提示词边界摘要（AI 契约 v5 / 工坊 schema 6 未变）；`formatRuntimeBoundarySummary()` 统一注入。

## 24. v0.30.0：DSH 风格界面基础层与图标系统

- 中性蓝灰画布、语义 token（亮/暗）、圆角阶梯、0.5px 发丝线/克制 elevation、superellipse 配对、字体字重 ≤500、无渐变/硬编码色；统一 `AppIcon`/隐藏 SVG symbol sprite（16px 网格、regular/medium 双线重）；业务 `.vue` 去除 emoji 伪图标与内联 SVG；Element Plus 映射到 `--cc-*`。
- 新增 `ui-icons`（6）与 `ui-theme`（6）测试、`ui-template-integrity` 迁移；插件 icon 元数据（v0.30.0）进入 `display` 展示链。详见 [v0.30.0 发布说明](release-notes-v0.30.0.md)、[ui-design-system.md](ui-design-system.md)。

## 25. v0.31.0：包装器/布局验收 + bundle 展示元信息；v0.31.1：审计窗口修正

- **Vue 包装器**：新增 `CcButton/CcInput/CcSelect/CcMenu/CcModal/CcTooltip` 与 `DetailMarkdown`；业务模板无直接 el-button/input/select/dialog/tooltip/dropdown；设置卡片 R20、模式弹窗 R28/0 边框/0.5px elevation；窄屏卡片不降 R16。
- **逐页布局审计**：`scripts/e2e-layout-audit.mjs` 在真实 Electron 检查 7 页 × 5 状态（亮/暗 × 1304/960/600）= 35 页面状态 + 宽/窄弹窗；CSS 溢出/几何/R28/R20 通过。**口径**：960/600 是 CDP viewport 模拟，不是原生窗口尺寸（桌面壳 minWidth 1080）。v0.31.1 修复：初版在可见窗口使用 Emulation 导致测试窗口露出未绘制 `#0b0f16` 黑块；改为 `CORDCLEAN_E2E_HIDDEN=1` 屏外/opacity 0/skipTaskbar 渲染并清理 override，正常启动行为不变。详见 [v0.31.1 发布说明](release-notes-v0.31.1.md) 与 [验证记录 §5.3](verification/ui-dsh-components-2026-12-20.md)。
- **bundle 展示元信息**：v2 manifest 新增 locale/detail 与既有 icon；包内 `locale/<lang>.json`（meta.title/description/detail；≤16×64KiB）与详情 Markdown（≤256KiB、realpath 约束）；回退链、诊断降级不阻塞；`PluginDisplayInfo` 进 `PluginInfo.display`，插件卡本地化/诊断徽标/“详情”R28 弹窗；`DetailMarkdown` 无 v-html；官方 `bundle.json`+icon/locale/docs 生成 `BUILTIN_BUNDLE`；新增只读 `plugins/bundle` RPC（RPC 83→84）。详见 [bundle-manifest.md](bundle-manifest.md)。
- **验证**：v0.31.0 全量 152 文件/1246 passed/5 skipped；v0.31.1 同量回归 + 隐藏审计/正常 e2e-ui；截图 `ui-plugin-detail.png`、`ui-settings-import-{wide,narrow}.png` 等入库。

## 26. v0.32.0：声明式 list slots 与 JSON bundle patch

- **slots**：`UI_SLOT_NAMES`/`UI_SLOT_DEFINITIONS`/`UiSlotContribution`/`normalizeUiSlotContributions()`；宿主声明 `overview.cards`、`overview.banners`、`plugins.header` 三个 list slots；插件通过 `contributes.slots`（模块导出）或 `ctx.ui.register({slots})` 提交；order 升序、未知 slot/重复 id/非法 type/order/空标题抛错；带 resolve 用 ctx.ui.resolve，省略则 fallback 不请求；`UiSlotOutlet.vue` 替代 `PluginOverviewCards.vue`，兼容旧 overviewCards；禁用/卸载自动清理；e2e 外部 os-sandbox widget 贡献/移除验证（`ui-plugin-slot.png`）。边界：受控声明式卡片，不含任意 Vue/React 组件、single/chain/hoc/factory/React renderer。
- **bundle patch**：`bundle.json` 新增 `patch`；`bundles/official/cordis.patch.json` 为 DSH patch 的 JSON 子集（insert + 按 id 更新 disabled/config、config 纯 JSON 整块替换、拒绝 `!!js`/函数/未知字段、未知/未受信 id/重复 insert）；生成器校验并输出 `BUILTIN_BUNDLE_PATCH`；运行期 `resolveBuiltinBundleManifest(dataDir)` 叠加官方层+可选 `dataDir/bundle.patch.json` 用户层，settings 优先、坏 overlay 忽略不阻塞；无 YAML/`!!js`/delete/HMR/多 profile；外部 v2 包不能进 patch。
- **评估修正**：重写 [plugin-organization-evaluation.md](plugin-organization-evaluation.md)，承认基于 Cordis 的宿主数据层并不困难，暂缓主要是优先级/范围取舍；记录已落地子集与仍不照搬的 DSH 完整能力。
- **验证**：新增 `ui-slots`（5）、`bundle-patch`（5）、`ui-components` 6、`builtin-manifest` 4；全量 154 文件/1257 passed/5 skipped；facts 155 文件/1266 用例/84 RPC；隐藏布局审计 35 状态+弹窗通过；e2e-ui 通过（工程上下文 0.32.0）。详见 [v0.32.0 发布说明](release-notes-v0.32.0.md)。

## 27. v0.33.0：全面文档同步，重点 AI 插件提示词/知识与工坊上下文

- **AI 侧同步**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`（2.1 展示元数据、8.6 slots、8.5 丰富度）、`buildWorkshopProfilePrompt`、工坊规划 prompt、`WORKSHOP_KNOWLEDGE`（新增 slots/display metadata/bundle patch，共 10 个片段）、`buildWorkshopContextSnapshot` lifecycle/completed/knownLimits、`PluginContributions.slots` 预览、`prepareWorkshopDraft` 保留 icon/locale/detail 与 slots id。顾问分析契约 v5 不变、工坊上下文 schema 常量 6 不变（内容更新）。
- **文档**：新增 [ai-plugins-overview.md](ai-plugins-overview.md) 当前总览；重写/更新 `ai-prompts.md`（v0.30–v0.33 变化条目、修改方式、禁止事项）、`README.md`（特性/技术栈/内置插件表/架构/AI 文档索引）、`current-baseline.md` 本页、`architecture.md`、`known-issues.md`、`plugin-package-v2.md`、`plugin-authoring.md`、`generic-plugin-framework.md`、`ui-navigation.md`、`test-plan.md` 与 AI 相关验证/发布说明。
- **验证**：新增/更新 AI 契约测试断言（slots/展示元数据/知识检索/显示字段保留）；全量测试、`verify:checks`、构建、e2e-ui 与隐藏布局审计结果见 [v0.33.0 发布说明](release-notes-v0.33.0.md) 与 [验证记录](verification/ai-docs-sync-2026-12-20.md)。

## 28. v0.34.0：电脑信息拆分为独立插件并扩展概览 slots

- **新内置插件 `system-info`**：可信 in-process widget（`runtime: 'in-process'`，默认启用；内置插件 12 → **13**，默认启用 8 → **9**；12 个 worker 不变）。`packages/plugins/system-info/src/index.ts` `inject:['ui','system']`，在 `apply` 中经 `ctx.effect` 注册 `ctx.ui.register('system-info', contributes, 'widget')` 与 `ctx.ui.resolve('system-info','system-overview', ...)`；禁用/重载/卸载随 Cordis fiber 自动撤回贡献。只读 `ctx.system.info()/live()` 与 Node `os`，不清理/不联网/不写文件。
- **概览信息增强**：独立卡片标题「电脑信息」，包含操作系统版本（`os.version()`，如 Windows 11 IoT Enterprise LTSC 2024）、版本/架构、处理器型号、逻辑处理器与基准频率、15 秒间隔 CPU 使用率、物理内存已用/总数/占用率/可用、系统启动时间+已运行、计算机名、当前用户与管理员权限、时区/区域、Node/Electron 运行时、数据目录，以及每个固定磁盘的可用/总量/已用百分比（≥80% 警告、≥90% 危险着色）。另为 `os.cpus()` 累计 CPU 时间做模块级差分，首轮为开机以来均值、后续为间隔采样。
- **UI 布局**：`UI_SLOT_NAMES` 新增 `overview.system`（4 个 list slots）；`UiCardContribution.type` 新增 `info`（5 种渲染器）；`UiSlotOutlet.vue` 新增 `asInfoRows()`（最多 24 行、白名单 tone、异常结构安全跳过）与两列键值网格（≤980px 单列，≤560px 调整文本宽度），`info` 不显示插件名/嵌套卡片边框；`overview.system` 标题图标 `monitor`、右侧显示“本机只读快照”不显示计数；概览模板将磁盘卡+电脑信息卡移到统计卡正下方（原系统信息内嵌卡已移除），HealthWorkflow/插件卡片/最近清理顺延；`system-info` 禁用时磁盘卡自动占满整行。
- **AI/契约同步**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`（8.6 等）、profile/规划 prompt、`buildPluginProjectBrief`、`WORKSHOP_KNOWLEDGE`（`plugin-ui-slots` 动态 4 个 slot、5 种类型与 info 形状）、工坊上下文 lifecycle/completed/knownLimits 加入 `overview.system`、`info`、`system-info` 事实（v0.34.0）；顾问契约仍 v5、工坊 schema 常量仍 6；RPC 仍 84。
- **bundle/清单**：`scripts/plugins/builtin-plugins.json` 末尾新增 `system-info`；`bundles/official/bundle.json` 与 `cordis.patch.json` 13 个成员（`system-info` 无 disabled=默认启用）；locale 描述改为 13 个插件；`plugins:generate`/`plugin:test` 等接受 `export const version = '...'` 元数据（`generate-builtin-manifest.ts` 与 `check-product-baseline.mjs` 同时支持旧 `version:` 写法）。
- **验证**：新增 `tests/system-info-plugin.test.ts`（2 用例：默认启用/`overview.system`+`info` 贡献；resolver 内容丰富且禁用撤回/重启用恢复）；`ui-slots` 6、`ui-components` 7、相关 builtin/plugin/AI 测试更新；全量与 e2e/布局审计结果见 [v0.34.0 发布说明](release-notes-v0.34.0.md) 与 [验证记录](verification/system-info-overview-2026-12-20.md)。

## 29. v0.34.1：两个 AI 插件实机深度复验与生成链路修复

- **实机结论**：真实 DeepSeek API（`deepseek-flash`）下重写后的 `scripts/ai-deep-test.ts` **57/57 通过**；15 项顾问/规则断言全通过（模型元数据、流式 usage、候选/任务约束、新规则 dry-run→临时 apply、直答、真实双色图视觉、取消、别名/模型错误、egress 不含 Key/夹具/数据目录）。工坊真实生成并走完整生产路径的三类插件全部在 **os-sandbox** 实跑通过：cleaner `dev-cache-radar`（3 文件 574 行；夹具 3 项/5,557,452 B/complete；slots metric/list/info/header；resolver 4/4）、widget `device-checkup`（7 文件 1,138 行；独立页面 + icon/locale/detail + `overview.system` info，resolver 5/5、commands 2/2、`display.diagnostics=[]`）、active `resource-watch`（3 文件 382 行；1 秒定时真实 alert+通知、check-now 忽略冷却、reset、禁用停止）；modify（maxItems 50 + preview-policy + 运行时 4/4、3/3）、repairFile（node --check 0）、危险需求安全替代（只读、os-sandbox 通过）。
- **运行时测试器修复**：`workshop-runtime-child.ts` 同时收集 `overviewCards` + `contributes.slots` + `statusItems` 的 resolver；对 info 校验 rows 合法行；`workshop-runtime-test` 新增 slots/info 用例（10/10）。限制仍如实：不是完整 UI 数据形状/页面 JS 运行时/安全认证。
- **生成链路修复**：`prepareWorkshopDraft` 对“声明带 resolve 的 slot/状态项却无 `ctx.ui.resolve`”或“声明 commands 却无 `ctx.ui.command`”给出可读错误进入重试；提示词/知识补齐 `ctx.system.info()/live()` 扁平数据形状（memoryTotal/memoryFree/disks/uptimeSeconds）与无 `cpuUsagePercent`/`live.memory` 边界，修正 `export const contributes = { slots: [...] }` 语法、显式 resolve 语义、profile prompt 的 os-sandbox 运行时边界；`buildPluginProjectBrief` 补 info。验证中曾暴露“无 UI 注册”“误读 live.memory.total”两种真实模型缺陷，修复后重生成通过。
- **宿主校验与脚本**：`validateAiPluginPackage` 深拷贝草稿并保留经校验的 `manifest.contributes` 预览；`ai-live-verify` 修复 `.run` 不存在 ENOENT 与扫描恒 true 假通过；`ai-deep-test` 改用当前 v0.34 架构真实生产路径/RPC/运行时测试器。
- **验证**：`workshop-runtime-test` 10、`ai-workshop-profile` 6、`ai-workshop-contract` 27、`ai-hardening` 33、`ai-plugin-package` 13 均通过；全量 Vitest **155 文件 / 1270 passed / 5 skipped（1275 executed）**；facts **156 文件 / 1279 用例 / 13 插件 / 38 任务 / 84 RPC / 395 规则**；`ai-deep-test` **57/57**；`ai-live-test`/`ai-live-verify`/`verify:checks`/`build`/`e2e-ui` 最终回填见 [验证记录](verification/ai-deep-test-2026-12-20.md)。无新增 RPC/权限；顾问契约 v5、工坊 schema 6 不变。

## 30. v0.35.0：电脑信息插件 2.0 与实时仪表盘

- **契约扩展（向后兼容）**：`UiInfoCardValue` 新增可选 `dashboard`（`uptime:{seconds,collectedAt,bootAt?}`、`metrics:[{id,label,value,hint?,percent?,tone?,trend?}]`、`disks?:[{mount,total,used,free,percent,system?}]`、`groups?:[{title,rows}]`、`note?`）与 `updatedAt`；`rows` 仍为兼容键值网格。`ui-info-model.ts` 对来自插件的 dashboard 做数量/长度/数值/ tone 白名单校验（≤4 指标、≤24 趋势点、≤8 磁盘、≤4 分组×8 行），不合法回退 rows。未改 `UI_SLOT_NAMES`（仍 4）与 `UiCardContribution.type`（仍 5），无新 RPC（84）。
- **system-info 2.0.0（in-process widget）**：`refreshMs:2000`；`CpuUsageTracker` 以 `os.cpus()` 相邻时间差计算总体/每核百分比并保留 24 次总体趋势，首次/异常回退开机以来均值；内存/磁盘每轮实时读取；uptime 锚点交宿主本地按秒外推；Windows 硬件档案（物理核心/线程、L2/L3、GPU、主板/机型、电池）经固定只读 PowerShell/CIM 查询后台填充（8 秒超时）、5 分钟缓存，失败 10 秒重试且不阻塞首帧；网络摘要来自 `os.networkInterfaces()`；主机运行时/PID/RSS 来自 `process`。输出 3 个主指标、磁盘列表、4 组档案（含各线程负载）与旧式 rows（≤24 行）。仅只读，不清理/不联网/不写文件，无用户输入进入命令。
- **UI/刷新**：新增 `UiInfoDashboard.vue`：快速浅底 hero（等宽数字、每秒走时、开机时刻、采样/更新时刻、失败时保留数据并标记）、KPI（进度条 + 趋势柱）、磁盘容量条、2/4 列档案分组和说明；颜色/圆角/发丝线全用语义 token，支持亮暗与 reduced-motion。`UiSlotOutlet` 增加 1 秒本地时钟、`visibilitychange` 隐藏暂停/切回立即 reload、同卡并发保护、reload seq 防过期覆盖、info 错误保留旧值；`OverviewView` 将 `overview.system` 置于统计卡下方通栏，磁盘卡随后通栏（移除 `cc-grid-2` 固定双列，避免高仪表盘右栏长期留白），内存/磁盘轻量采样改 2 秒，文案同步。
- **提示词/测试/验证**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`plugin-ui-slots` 知识、widget 蓝图/规划上下文同步 info dashboard；新增 `tests/system-info-telemetry.test.ts`、`tests/ui-info.test.ts`，扩展 `system-info-plugin` 与 `ui-components`、`e2e-ui`（验证运行时长走时 0 天 06:xx→+2 秒、同步文案更新、硬件档案），facts/SDK 生成物与 release 文档同步。详见 [v0.35.0 发布说明](release-notes-v0.35.0.md) 与 [验证记录](verification/system-info-2-overview-2026-12-21.md)。

## 31. v0.36.0：概览排版收口、large-files 2.0 与 AI 文档/微型 Agent 设想

- **概览排版**：`OverviewView.vue` 给 4 张统计卡加 `overview-stats`（>1200px 4 列一行；≤1200px 2 列；≤820px 1 列），首屏不再被 2×2 大卡占满；移除与 `system-info` 仪表盘重复的独立「磁盘使用情况」卡（磁盘总量/可用统计与 ≥90% alert 保留；磁盘明细在 `overview.system` 的容量条中）；`HealthWorkflowCenter` 去掉额外 margin；顺序变为告警/banners → 4 统计卡 → 通栏电脑信息仪表盘 → 健康维护 → 插件卡片 → 最近清理。`scripts/check-ui-layout.mjs` 的 Overview 布局门禁同步改为检查 `overview-stats` 4/2 列断点与窄屏规则。v0.36.0 同时把 `system-info` 的 `refreshMs` 与概览轻量采样从每 2 秒改为每秒（`1_000`）：hero 右上角改为“实时走时 · 每秒更新”，采样与更新时间移到 KPI 上方的独立 `.sys-sampling` 行，运行时长仍由本地时钟每秒走时。
- **清理插件声明式 UI（共享架构）**：`CleanerPluginModule/Options` 增加可选 `contributes?: PluginUiContributions`，`defineCleanerPlugin()` 原样转发；`PluginManager.finishEnable()` 对任意进程内插件模块的 `contributes` 统一登记（已自行 `ctx.ui.register` 的跳过），`CORDCLEAN_BUILTIN_WORKER=0` 回退与外部 native/package 同一路径。`PluginsView.cardsFor()` 统计旧 `overviewCards` + `overview.*` slots，内置 `system-info` 与 `large-files` 的概览卡片可从插件卡跳转。
- **large-files 2.0.0（worker cleaner）**：新增 `src/insights.ts`（纯函数：目录相对末两级聚合、扩展名小写聚合、最大文件、>1 年/≤30 天年龄桶、Top-3 目录/类型、计数/占用视图与焦点列表格式化）；`setupLargeFilesPlugin` 在成功扫描末尾将快照保存在 worker 内存，并通过 `ctx.effect(() => ctx.ui.resolve(...))` 注册 `large-files-insight-count`（metric：`N 个 · X GB`）与 `large-files-insight-focus`（list：目录/类型/最大文件/较早文件/扫描状态/范围阈值，≤8 行）；未扫描/零候选返回可读占位；禁用/重载/重启清除快照。`inject` 与清单 `workerServices` 增加 `ui`；版本升 2.0.0、说明/任务 tips 同步；不改变扫描根、排除、阈值、Top-N 或删除安全链。
- **AI 提示词/知识全面同步**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`buildPluginProjectBrief`、`WORKSHOP_KNOWLEDGE.plugin-ui-slots`、`buildWorkshopProfilePrompt` 的 cleaner 指引补充“清理插件可贡献只读摘要 slots（参考 large-files 2.0），resolver 须经 ctx.effect 登记/清理，不能借 UI 绕过内核删除”；工坊上下文 completed 加入 v0.36 概览/大文件/微型 Agent 状态事实。新增 [ai-workshop-micro-agent.md](ai-workshop-micro-agent.md)：阶段 0 现状、阶段 1 工坊内受限工具循环、阶段 2 只读维护助手/隔离 worktree/测试运行器/补丁审阅、阶段 3 受控维护 Agent 的边界/验收；明确本轮只设计，不实现、不新增 RPC/权限。
- **文档/测试/验证**：README、architecture §15.3/§15.5/§15.6、current-baseline §0/§1/§31、plugin-authoring §10.3、generic-plugin-framework、plugin-organization-evaluation、plugin-package-v2、ui-navigation、ui-design-system、known-issues、test-plan、ai-plugins-overview、ai-prompts、plugin-usage 等更新；新增 `tests/large-files-insights.test.ts`（洞察纯函数、defineCleanerPlugin 转发、worker UI 贡献/禁用撤回/重启用归零、进程内回退登记），扩展 `ui-components` 静态断言与 `e2e-ui`（插件卡“查看概览卡片”、布局）。验证结果见 [v0.36.0 发布说明](release-notes-v0.36.0.md) 与 [验证记录](verification/v036-overview-large-files-2026-12-22.md)。
