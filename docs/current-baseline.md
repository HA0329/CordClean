# CordClean 当前基线（<!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->）

> 本文是 **可信内置 A/B 类 Worker-first（含注册表/备份宿主 broker）与 C 类 trusted-core 收口之后、OS 隔离生产接入之前**的统一现状说明，最后同步于 <!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->（2026-12-20）。
> 口径优先级：可执行代码与测试 > `docs/project-facts.md/json` 事实表（`pnpm facts` 重新生成）> 本文与专题文档 > 历史发布说明/验收记录。
> 历史 release notes、verification、defect-log 保留当时快照，不应当作当前状态引用。

## 0. 版本与发布状态

- 当前版本：**<!--cc:version-->0.27.0<!--/cc:version-->**（package.json、内核 `APP_VERSION`、SDK 基线、自动派生 `PROJECT_BASELINE` 一致）；v0.26.0 让 **C 类 4 个全部离开宿主进程**：`scheduler`、`ai`、`ai-workshop` 迁为可信内置 worker（scheduler 经 cleaner/plugins/settings/async 事件桥；ai 经 aiContext/egress/cleaner/evaluator 注册回调桥 + `ctx.ai` Service 代理；ai-workshop 经 plugins/cleaner/events + `ctx.aiWorkshop` 代理）；`rule-pack` 已在 v0.25.0 迁出；12 个内置插件全部为 worker（12 个 workerCBridge 白名单），0 个 in-process，旧“C 类保持进程内”决策已彻底推翻；v0.24.0 B broker + 维护计划预览；v0.23.0 B 类 privileged worker；v0.22.0 A 类 worker；生产运行时为 worker_threads + RPC façade，**worker 不是 OS 沙箱**；
- 为什么仍是 0.x：既有 v2 插件包普遍声明 `engines.cordclean` 为 `>=0.x <1.0.0` 一类范围；直接升 1.0.0 会让既有插件因 semver 上限被拒绝加载。进入 1.x 前需要先准备插件 engines 迁移策略；
- 最新提交/标签/源码包以每轮最终说明与 `git tag` 为准；不推送远端（除非用户明确要求）；
- 签名包、发布者信任、插件市场**未实现**，近期不做。

## 1. 当前能力矩阵（截至 <!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->）

| 方向 | 状态 | 关键位置 / 证据 |
| --- | --- | --- |
| <!--cc:plugins-->12<!--/cc:plugins--> 个内置插件、<!--cc:tasks-->38<!--/cc:tasks--> 个默认清理任务、<!--cc:rules-->395<!--/cc:rules--> 条规则、<!--cc:rpc-->83<!--/cc:rpc--> 个 RPC | ✅ | `docs/project-facts.md`（`pnpm facts`）；默认启用 8 个插件 |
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
| AI 双插件 V4.1 Flash 适配与深度验证：`/models` 元数据合并、V4.1 别名、SSE 字节上限与 usage、工坊规划 8K–32K + 截断/校验重试、计划字段容错、`Config`/worker 子集/禁止自定义 clean/丰富度提示词；真实生成 cleaner/widget/active/modify/repair/边界测试 | ✅ v0.20.1 | `packages/plugins/ai/src/{config,models,http,adapters,service}.ts`、`packages/plugins/ai-workshop/src/{index,contract}.ts`、[ai-model-compatibility.md](ai-model-compatibility.md)、[ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)、`scripts/ai-deep-test.ts` |
| AI 接口配置上下限（v0.20.2）：输入 131072–4194304（默认 262144）、输出 131072–1048576（默认 131072）、超时 10s–30min（顾问默认 300s/工坊 600s）、重试 0–10（默认 2）、未知模型回退 1M/393K、流式响应 16–256MB；UI/服务/工坊/脚本同步 | ✅ v0.20.2 | `packages/shared/src/ai-limits.ts`、`packages/plugins/ai/src/{config,http,service,service-context}.ts`、`packages/plugins/ai-workshop/src/index.ts`、AI 设置 UI、[ai-model-compatibility.md](ai-model-compatibility.md) §6 |
| 内置插件升级改造与 A/B 类 Worker-first 落地：12 个内置插件按可迁移性分级；A 类 `shortcuts/large-files/duplicates/empty-dirs` 4 个与 B 类 `recycle/startup/registry/leftovers` 4 个均已迁移到可信内置 worker；B 类 custom clean 经宿主受控桥、deleteInternal 与注册表/备份经宿主受控 broker（v0.24.0）；C 类 4 个已全部迁为可信内置 worker（v0.25.0 rule-pack；v0.26.0 scheduler/ai/ai-workshop：显式 C 服务桥、async 事件桥、Service 代理与宿主审计）；0 个 in-process；worker_threads 非 OS 沙箱 | ✅ v0.20.2 评估 / **v0.22.0 A 类 / v0.23.0 B 类 / v0.24.0 broker+预览 / v0.25.0 rule-pack / v0.26.0 C 全部** | [builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)、`packages/core/src/manifest.ts`、`scripts/plugins/builtin-plugins.json`、`builtin-workers/*.mjs`、`packages/core/src/domains/kernel/{plugins,native-worker-proxy,registry-broker}.ts`、[verification/maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md) |
| 可信内置 A 类插件 Worker-first（v0.22.0）：`shortcuts/large-files/duplicates/empty-dirs` 4 个由 `builtin-workers/*.mjs` 自包含入口在 worker_threads 运行；任务/配置/settings.onChange 语义保持；`CORDCLEAN_BUILTIN_WORKER=0` 回退进程内；`pnpm plugins:check` 校验 manifest + worker 产物不漂移 | ✅ v0.22.0（A 类试点） | `builtin-workers/*.mjs`、`scripts/build-builtin-workers.mjs`、`packages/plugins/*/src/worker-entry.ts`、`packages/core/src/manifest.ts`、`tests/builtin-a-workers.test.ts` |
| AI 工坊运行时测试器 MVP（v0.21.0）：临时目录 + 夹具 + 独立子进程 + 真实 worker 的 cleaner/widget/active 逐步报告（install/enable/config/tasks/scan/ui/commands/disable/uninstall）；运行错误按文件回喂 `repair-file` 经 Diff 预览确认后应用重测；不执行 clean、不安装依赖、非 OS 沙箱 | ✅ v0.21.0（MVP） | `packages/shared/src/workshop-runtime.ts`、`packages/host/src/workshop-runtime-test.ts`、`workshop-runtime-child.ts`、`packages/ui/src/components/AiWorkshopRuntimeReport.vue`、`ai-workshop-runtime-repair.ts`、`tests/workshop-runtime-test.test.ts` |
| 安装入口闸门：`plugins/install*` 与 `ai/plugin/install` RPC 强制 `acknowledgePermissions`；`plugins/install` / `install-native` import 前静态校验；UI 审阅勾选；工坊静态报告 `blocked` 禁用安装；`eval`/`new Function` 禁止 | ✅ v0.18.0 | `packages/host/src/api.ts`、`packages/shared/src/rpc.ts`、`packages/ui/src/views/PluginsView.vue`、`AiWorkshopView.vue`、`ai-workshop-view-model.ts`、[plugin-package-v2.md](plugin-package-v2.md) |
| Worker-first 运行时：外部 v2 `cleaner/widget/active`（v0.19.0）、A 类 4 个纯扫描（v0.22.0）、B 类 4 个 privileged（v0.23.0）在 worker_threads 运行；B 类 custom clean 经宿主受控桥，deleteInternal 与注册表/备份经宿主受控 broker（v0.24.0）；C 类 4 个全部已加入 worker（v0.25.0 rule-pack；v0.26.0 scheduler/ai/ai-workshop）；12 个内置 worker、0 个 in-process；desktop/integration 保持进程内；宿主唯一删除入口、worker 仍非 OS 沙箱 | ✅ v0.19.0 / v0.22.0 / v0.23.0 / v0.24.0 / v0.25.0 / v0.26.0 | `packages/core/src/domains/kernel/{native-worker-proxy,plugins,registry-broker}.ts`、[native-worker-runtime.md](native-worker-runtime.md)、`tests/{native-worker-runtime,builtin-a-workers,builtin-b-workers}.test.ts` |
| Windows OS 级隔离可行性 spike：独立子进程 + Job Object（kill-on-close、192MB 内存上限）+ `WRITE_RESTRICTED` 受限令牌/Low IL/能力 SID ACL 写边界原型；写/删拒绝、读/网络/Node 子进程/工具兼容性残余实测；**未接入生产** | ✅ v0.20.0（spike） | `spike/os-isolation/`、[os-isolation-spike.md](os-isolation-spike.md)、`tests/os-isolation-spike.test.ts` |
| 自动化校验加固：`facts:check` 只读新鲜度、`product:baseline:check` CRLF 修复并入 CI、`ui:layout:check` 入 CI、`docs:check` 22 文件 + 规则数口径、`verify:checks` 聚合门禁；修复 `rule-pack` 271→265 与 `extra.json` 文案漂移 | ✅ v0.18.0 | `scripts/collect-facts.ts`、`scripts/check-product-baseline.mjs`、`scripts/check-docs.mjs`、`.github/workflows/ci.yml`、`scripts/plugins/builtin-plugins.json`、`packages/plugins/rule-pack/rules/extra.json` |
| SDK 基线、工程上下文检查、知识分块 | ✅ | `sdk/generated/*`、`packages/shared/src/sdk-*`；`pnpm sdk:check` |
| 签名包 / 发布者信任 / 插件市场 | ❌ 未实现，明确不做 | 见 §4 |

## 2. 信任与运行时边界（最重要，禁止夸大）

| 类别 | 实际运行方式 | 运行时能力强制 | 边界 |
| --- | --- | --- | --- |
| 内置插件（12 个，含 AI 两插件） | 与内核同 Node 进程，可信代码 | 无沙箱；依赖删除链与代码审阅 | 与内核同权 |
| v2 `plugin.json` 外部包：`kind=cleaner/widget/active` | **worker_threads**（v0.19.0）；worker 内运行插件代码，经 RPC façade 代理宿主服务；宿主注册任务/UI/解析器/命令 | 清理任务只支持 `scan` 候选，**自定义 `clean` 在 define 阶段被拒绝**；文件/目录删除只能走宿主清理引擎；无 OS 级强制 | worker_threads 共享宿主进程，**不是 OS 沙箱/OS 级隔离**；worker 仍可 import Node fs，静态契约禁止直接删除/网络/子进程/`eval` 但非运行时强制；有 192MB 资源上限、超时与崩溃隔离 |
| v2 `plugin.json` 外部包：`kind=desktop/integration` | **宿主进程内加载**，完整 Cordis ctx/Node 权限 | ❌ 未强制。全包静态契约 + 安装 RPC 确认/单文件静态校验 + 权限清单审阅；`eval`/`new Function` 禁止 | 需要 `window`/完整 ctx 的受信场景；不是沙箱 |
| 旧式单文件 native 插件（`installNativePlugin`） | 宿主进程内加载（P1 可信路径，本轮未迁移） | 安装 RPC 确认 + 单文件 import 前静态校验；入参来自 AI 工坊单文件兼容路径时先校验 | 不是沙箱；完整宿主权限 |
| legacy worker 外部插件（`ExternalPluginProxy` / `installExternal`） | worker 线程；v0.15 起有 `worker-capability-guard.ts` JS 层守卫；v0.18.0 起单文件 RPC 安装前静态校验 | ✅ 默认拒绝 fs/network/subprocess；按 `plugin.capabilities` 在 setup 前更新；fsRoots realpath/fd 校验；包装 http/https/http2/net/tls/dgram/dns、fetch/WebSocket、child_process；清理 env；禁用 process.binding/dlopen/worker_threads.Worker | 仍是线程内 JS 包装，**不是 OS 沙箱**；无法防原生扩展/Node 内部漏洞/资源耗尽/绕过 JS 层；仅覆盖 legacy worker 插件 |
| OS 级隔离可行性 spike（`spike/os-isolation/`，**未接入生产**） | 独立子进程 + Job Object（kill-on-close、192MB 进程内存上限）+ `WRITE_RESTRICTED` 受限令牌/Low IL/能力 SID ACL 写边界（C# P/Invoke，PowerShell 编排） | 实测：允许目录写/删成功；非允许目录（含 Low-only 无能力 ACE）写/删 `EPERM`；Job kill-on-close 生效 | **仅写/删边界原型**：读、网络、Node 子进程开放；`cmd.exe` 子进程失败（兼容性残余）；无生产 IPC/ACL 生命周期；不是完整 OS 沙箱；生产运行时仍是 worker_threads |
| 插件页面 iframe | `sandbox="allow-scripts"` + postMessage bridge，无宿主 DOM | UI 层隔离（不是插件代码沙箱） | 只约束页面脚本 |
| 插件窗口 BrowserWindow | `nodeIntegration=false`、`contextIsolation=true`、`sandbox=true`、禁止导航 | 仅窗口 UI 隔离 | 不改变插件主进程代码权限 |

明确的未完成项 / 设计边界（下一阶段起点）：

> v0.19.0 的 Worker-first 是 **worker_threads 级**隔离（崩溃/资源/生命周期/消息边界），不是 OS 级隔离；v0.20.0 只完成**独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界的可行性 spike**，未接入生产；v0.18.0 的安装闸门只提高安装门槛。任何文档、提示词、UI 或发布说明不得把 native worker 或该 spike 描述为“OS 沙箱/OS 级隔离/绝对安全”。

- ✅ Windows OS 级隔离**可行性 spike**（v0.20.0：独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界原型；写/删边界与 Job kill-on-close 实测通过；读/网络/子进程/工具兼容性/ACL 生命周期残余如实记录，见 [os-isolation-spike.md](os-isolation-spike.md)）；
- ❌ OS 级隔离**生产接入**（用独立子进程替换 worker_threads、RPC/IPC 与任务/UI/取消/超时迁移、ACL 授权/撤销/修复/诊断、策略/部署/CI、安全验收与回滚开关）——尚未开始；
- ✅ 外部 v2 `cleaner/widget/active` Worker-first（v0.19.0：worker_threads + RPC façade；宿主唯一删除入口；仅 scan 候选）；
- ❌ 外部 worker 的 `clean` 自定义清理（v0.19.0 明确拒绝；如确需注册表/提权等能力，留在内置或 `desktop/integration` 受信进程内插件）；
- ✅ A 类 4 个可信内置纯扫描插件 Worker-first（v0.22.0：`shortcuts/large-files/duplicates/empty-dirs`，`builtin-workers/*.mjs` + NativeWorkerProxy；不可卸载；`CORDCLEAN_BUILTIN_WORKER=0` 回退进程内；worker_threads 非 OS 沙箱）；
- ✅ B 类 4 个 privileged 插件 Worker-first（v0.23.0：`recycle/startup/registry/leftovers`；v0.24.0 起注册表/备份经宿主受控 broker；custom clean 经宿主受控桥；deleteInternal 宿主执行器代理）；
- ✅ C 类 4 个全部迁出（v0.25.0 `rule-pack`；v0.26.0 `scheduler`/`ai`/`ai-workshop`）：12 个可信内置 worker（A4+B4+C4）、0 个 in-process；C 服务桥含 rules/evaluator/cleaner/plugins/settings/egress/aiContext + async 事件桥 + Service 代理（`ctx.ai`/`ctx.aiWorkshop`）；宿主审计 `[worker-audit]`；`desktop/integration` 与旧式单文件 native 插件保持进程内；
- ❌ 持久化增量索引与跨进程失效策略（当前只在 rule-pack 生命周期内存中）；
- ❌ 签名包、发布者信任、插件市场。

## 3. 当前提示词与文档口径（<!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->）

- **AI 清理顾问** `DEFAULT_SYSTEM_PROMPT`：`提示词契约版本：5`（`AI_ADVISOR_PROMPT_CONTRACT_VERSION`）；项目版本/规则 schema 通过 `PROJECT_BASELINE.asOf` / `CURRENT_RULE_SCHEMA_VERSION` 自动派生。规则契约：新规则建议只是候选数据，采纳前必须经 `validateRules` / `normalizeRuleSchema` 与用户确认，不得声称已导入/已生效；
- **AI 插件工坊** `PLUGIN_SYSTEM_PROMPT` + `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt` + 工程规划 prompt：已同步 `client.nav`、`pnpm plugin:test` 自检、全包静态契约、legacy worker 守卫范围与当前边界“12 个可信内置 worker（A 类纯扫描 4 个 + B 类 privileged 4 个 + C 类 rule-pack/scheduler/ai/ai-workshop 4 个）在 worker_threads 运行；B 类 custom clean 经宿主受控桥，deleteInternal 与注册表/备份经宿主受控 broker；C 类经显式服务桥、async 事件桥与 Service 代理并由宿主审计；0 个 in-process；worker 非 OS 沙箱；OS 级隔离仅完成可行性 spike、未接入生产”；v0.20.1 补充 worker 服务子集、`export function Config(raw)` 约定、外部 worker 禁止自定义 `clean` 与丰富度要求；`PLUGIN_SYSTEM_PROMPT` 的项目基线从 `PROJECT_BASELINE` 动态生成；
- 工坊工程事实快照：`projectBaseline.asOf = PROJECT_BASELINE.asOf`（当前 <!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->）、`projectBaseline.facts = PROJECT_BASELINE.facts`；`WORKSHOP_CONTEXT_SCHEMA_VERSION = 6`（v0.20.0 未改 schema）；计数以当前 `docs/project-facts.md` 为准；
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
| Windows OS 级隔离 spike | [docs/os-isolation-spike.md](os-isolation-spike.md)、[spike/os-isolation/README.md](../spike/os-isolation/README.md)、`spike/os-isolation/*`、`tests/os-isolation-spike.test.ts` |
| AI 模型兼容与真实深度验证 | [docs/ai-model-compatibility.md](ai-model-compatibility.md)、[docs/verification/ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)、`scripts/ai-live-verify.ts`、`scripts/ai-deep-test.ts` |
| 内置插件升级改造评估 | [docs/builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)、`packages/core/src/manifest.ts`、`packages/plugins/*/src/index.ts` |
| 规则 schema 与索引 | [docs/rule-schema-and-scan-index.md](rule-schema-and-scan-index.md)、`packages/shared/src/rules.ts`、`packages/utils/src/walk-index.ts` |
| AI 提示词 | [docs/ai-prompts.md](ai-prompts.md)、`plugins/ai/src/profile.ts`、`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、`plugins/ai-workshop/src/index.ts` |
| SDK / 工坊上下文 | `sdk/generated/*`、`packages/shared/src/sdk-*`、`scripts/sdk/cli.ts`；`pnpm sdk:generate` / `sdk:check` |
| 生成物与静态门禁 | `pnpm facts:check`（只读比较 facts/baseline/MD）、`pnpm docs:check`（22 文件）、`pnpm sdk:check`、`pnpm plugins:check`、`pnpm product:baseline:check`、`pnpm ui:layout:check`、`pnpm verify:checks`；CI 使用 `facts:check` 而非覆盖式 `pnpm facts` |
| 发布流程 | [docs/release-process.md](release-process.md)；每轮版本/文档/事实表/tag/zip 同步 |

## 5. 下一阶段：OS 级隔离生产化（尚未开始）

v0.20.0 已完成 Windows OS 级隔离**可行性 spike**；生产运行时仍为 worker_threads + RPC façade，**未接入**独立子进程/受限令牌/ACL。是否以及如何生产化需另行确认，起点与已知约束：

1. 威胁模型/兼容性评审：明确产品只保“写/删边界 + Job 回收”，还是要求读/网络隔离（后者需 AppContainer/网络代理等，成本显著更高）；接受 `cmd.exe`/部分工具在受限令牌下失败或另设计兼容层；
2. 把 `SandboxLauncher` 从 Add-Type 原型转为可部署辅助器（原生 exe 或受控 addon），设计独立子进程 ↔ 宿主 IPC/RPC，复用 v0.19.0 façade 语义（scan 候选、UI resolve/command、取消/超时、配置更新、崩溃回收）；
3. ACL 生命周期：每插件/工作区能力 SID、授权/撤销/修复/诊断、并发锁、失败回滚、`FILE_DELETE_CHILD` Deny、Low 标签传播；处理 Everyone/硬链接/ACL 可写路径残余；
4. 资源/进程：验证 Job 内存上限生效，补 CPU/Job 内存/活跃进程/句柄限制评估；Job breakaway/后代/句柄白名单；
5. 安全验收：写逃逸、Job breakaway、ACL 篡改、IPC 注入、资源耗尽、崩溃恢复、回滚开关；全量回归、build/E2E、文档/提示词/能力标记同步；签名包/市场仍不做。

> 本文件不构成 OS 级隔离生产化“已完成”的声明；v0.20.0 只冻结 spike 结论、实测证据与残余边界。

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
- **仍手工的边界**：未入 facts 的派生展示值（默认装载 35 类/344 条、默认勾选 16 类/178 条、deepOnly 51 条、候选根 416、缺陷 76 条、历史耗时）、release notes/CHANGELOG/验证记录、历史发布链接；后续若频繁变动先把派生量纳入 facts。
- **发布**：版本 0.27.0；无新 RPC（83）；未推送远端。
