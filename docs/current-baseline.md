# CordClean 当前基线（v0.20.2）

> 本文是 **AI 接口配置上限放宽与内置插件升级评估之后、OS 隔离生产接入之前**的统一现状说明，最后同步于 v0.20.2（2026-12-15）。
> 口径优先级：可执行代码与测试 > `docs/project-facts.md/json` 事实表（`pnpm facts` 重新生成）> 本文与专题文档 > 历史发布说明/验收记录。
> 历史 release notes、verification、defect-log 保留当时快照，不应当作当前状态引用。

## 0. 版本与发布状态

- 当前版本：**0.20.2**（package.json、内核 `APP_VERSION`、SDK 基线、自动派生 `PROJECT_BASELINE` 一致）；v0.20.2 放宽 AI 接口配置上下限（输入/输出 token 预算、超时、重试、模型回退能力、响应字节上限；`AI_INTERFACE_LIMITS` 单一事实来源），并完成 12 个内置插件的新架构升级改造可行性评估（A/B/C 三类，暂不改写内置运行时）；v0.20.1 完成 V4.1 Flash 接口适配与真实深度验证；v0.20.0 完成 OS 隔离可行性 spike（未接入生产）；生产运行时仍是 v0.19.0 的 worker_threads + RPC façade，**worker 不是 OS 沙箱**；
- 为什么仍是 0.x：既有 v2 插件包普遍声明 `engines.cordclean` 为 `>=0.x <1.0.0` 一类范围；直接升 1.0.0 会让既有插件因 semver 上限被拒绝加载。进入 1.x 前需要先准备插件 engines 迁移策略；
- 最新提交/标签/源码包以每轮最终说明与 `git tag` 为准；不推送远端（除非用户明确要求）；
- 签名包、发布者信任、插件市场**未实现**，近期不做。

## 1. 当前能力矩阵（截至 v0.20.2）

| 方向 | 状态 | 关键位置 / 证据 |
| --- | --- | --- |
| 12 个内置插件、38 个默认清理任务、395 条规则、82 个 RPC | ✅ | `docs/project-facts.md`（`pnpm facts`）；默认启用 8 个插件 |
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
| 内置插件升级改造评估：12 个内置插件按 Worker-first 可迁移性分级（4 个 A 类可优先试点、4 个 B 类需宿主清理代理、4 个 C 类保持进程内）与分阶段路线；**未改写内置运行时** | ✅ v0.20.2（评估） | [builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)、`packages/core/src/manifest.ts`、`native-worker-proxy.ts` |
| 安装入口闸门：`plugins/install*` 与 `ai/plugin/install` RPC 强制 `acknowledgePermissions`；`plugins/install` / `install-native` import 前静态校验；UI 审阅勾选；工坊静态报告 `blocked` 禁用安装；`eval`/`new Function` 禁止 | ✅ v0.18.0 | `packages/host/src/api.ts`、`packages/shared/src/rpc.ts`、`packages/ui/src/views/PluginsView.vue`、`AiWorkshopView.vue`、`ai-workshop-view-model.ts`、[plugin-package-v2.md](plugin-package-v2.md) |
| 外部 native 插件 Worker-first：v2 `cleaner/widget/active` 在 worker_threads 中运行（RPC façade 代理 cleaner/ui/system/pathPolicy/只读 settings；任务只支持 scan 候选；宿主唯一删除入口）；desktop/integration 与内置插件保持进程内 | ✅ v0.19.0 | `packages/core/src/domains/kernel/native-worker-proxy.ts`、`plugins.ts`、[native-worker-runtime.md](native-worker-runtime.md)、`tests/native-worker-runtime.test.ts` |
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
- ❌ `desktop/integration`、旧式单文件 native 插件与内置插件的 Worker 化（设计上保持进程内）；
- ❌ 持久化增量索引与跨进程失效策略（当前只在 rule-pack 生命周期内存中）；
- ❌ 签名包、发布者信任、插件市场。

## 3. 当前提示词与文档口径（v0.20.2）

- **AI 清理顾问** `DEFAULT_SYSTEM_PROMPT`：`提示词契约版本：5`（`AI_ADVISOR_PROMPT_CONTRACT_VERSION`）；项目版本/规则 schema 通过 `PROJECT_BASELINE.asOf` / `CURRENT_RULE_SCHEMA_VERSION` 自动派生。规则契约：新规则建议只是候选数据，采纳前必须经 `validateRules` / `normalizeRuleSchema` 与用户确认，不得声称已导入/已生效；
- **AI 插件工坊** `PLUGIN_SYSTEM_PROMPT` + `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt` + 工程规划 prompt：已同步 `client.nav`、`pnpm plugin:test` 自检、全包静态契约、legacy worker 守卫范围与“外部 cleaner/widget/active 在 worker_threads 运行（RPC façade、宿主唯一删除入口、仅 scan 候选）；desktop/integration 与内置插件进程内；worker 非 OS 沙箱；OS 级隔离仅完成可行性 spike、未接入生产”的边界；v0.20.1 补充 worker 服务子集、`export function Config(raw)` 约定、禁止自定义 `clean` 回调与丰富度要求；`PLUGIN_SYSTEM_PROMPT` 的项目基线从 `PROJECT_BASELINE` 动态生成；
- 工坊工程事实快照：`projectBaseline.asOf = PROJECT_BASELINE.asOf`（当前 v0.20.0）、`projectBaseline.facts = PROJECT_BASELINE.facts`；`WORKSHOP_CONTEXT_SCHEMA_VERSION = 6`（v0.20.0 未改 schema）；计数以当前 `docs/project-facts.md` 为准；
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
