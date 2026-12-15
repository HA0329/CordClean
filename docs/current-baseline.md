# CordClean 当前基线（v0.19.0）

> 本文是**下一阶段 OS 级隔离评估之前**的统一现状说明，最后同步于 v0.19.0（2026-12-15）。
> 口径优先级：可执行代码与测试 > `docs/project-facts.md/json` 事实表（`pnpm facts` 重新生成）> 本文与专题文档 > 历史发布说明/验收记录。
> 历史 release notes、verification、defect-log 保留当时快照，不应当作当前状态引用。

## 0. 版本与发布状态

- 当前版本：**0.19.0**（package.json、内核 `APP_VERSION`、SDK 基线、自动派生 `PROJECT_BASELINE` 一致）；v0.19.0 完成外部 v2 cleaner/widget/active 的 **Worker-first 运行时**（worker_threads + RPC façade、宿主唯一删除入口）；desktop/integration 与内置插件保持进程内；**worker 不是 OS 沙箱，OS 级隔离仍属下一阶段**；
- 为什么仍是 0.x：既有 v2 插件包普遍声明 `engines.cordclean` 为 `>=0.x <1.0.0` 一类范围；直接升 1.0.0 会让既有插件因 semver 上限被拒绝加载。进入 1.x 前需要先准备插件 engines 迁移策略；
- 最新提交/标签/源码包以每轮最终说明与 `git tag` 为准；不推送远端（除非用户明确要求）；
- 签名包、发布者信任、插件市场**未实现**，近期不做。

## 1. 当前能力矩阵（截至 v0.19.0）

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
| AI 提示词：AI 清理顾问契约 v5（自动派生基线/规则 schema；规则建议只是候选）；工坊 `WORKSHOP_CONTEXT_SCHEMA_VERSION=5` 自动派生 `projectBaseline.asOf/facts` | ✅ v0.17.0 自动派生 | `packages/plugins/ai/src/profile.ts`、`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、[docs/ai-prompts.md](ai-prompts.md) |
| 安装入口闸门：`plugins/install*` 与 `ai/plugin/install` RPC 强制 `acknowledgePermissions`；`plugins/install` / `install-native` import 前静态校验；UI 审阅勾选；工坊静态报告 `blocked` 禁用安装；`eval`/`new Function` 禁止 | ✅ v0.18.0 | `packages/host/src/api.ts`、`packages/shared/src/rpc.ts`、`packages/ui/src/views/PluginsView.vue`、`AiWorkshopView.vue`、`ai-workshop-view-model.ts`、[plugin-package-v2.md](plugin-package-v2.md) |
| 外部 native 插件 Worker-first：v2 `cleaner/widget/active` 在 worker_threads 中运行（RPC façade 代理 cleaner/ui/system/pathPolicy/只读 settings；任务只支持 scan 候选；宿主唯一删除入口）；desktop/integration 与内置插件保持进程内 | ✅ v0.19.0 | `packages/core/src/domains/kernel/native-worker-proxy.ts`、`plugins.ts`、[native-worker-runtime.md](native-worker-runtime.md)、`tests/native-worker-runtime.test.ts` |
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
| 插件页面 iframe | `sandbox="allow-scripts"` + postMessage bridge，无宿主 DOM | UI 层隔离（不是插件代码沙箱） | 只约束页面脚本 |
| 插件窗口 BrowserWindow | `nodeIntegration=false`、`contextIsolation=true`、`sandbox=true`、禁止导航 | 仅窗口 UI 隔离 | 不改变插件主进程代码权限 |

明确的未完成项 / 设计边界（下一阶段起点）：

> v0.19.0 的 Worker-first 是 **worker_threads 级**隔离（崩溃/资源/生命周期/消息边界），不是 OS 级隔离；v0.18.0 的安装闸门只提高安装门槛。任何文档、提示词、UI 或发布说明不得把 native worker 描述为“OS 沙箱/OS 级隔离/绝对安全”。

- ❌ 操作系统级隔离（独立子进程 + Job Object / AppContainer / 受限令牌 / Low IL / ACL 写边界；Windows 残余边界评估）——Phase 3 spike，尚未开始；
- ✅ 外部 v2 `cleaner/widget/active` Worker-first（v0.19.0：worker_threads + RPC façade；宿主唯一删除入口；仅 scan 候选）；
- ❌ 外部 worker 的 `clean` 自定义清理（v0.19.0 明确拒绝；如确需注册表/提权等能力，留在内置或 `desktop/integration` 受信进程内插件）；
- ❌ `desktop/integration`、旧式单文件 native 插件与内置插件的 Worker 化（设计上保持进程内）；
- ❌ 持久化增量索引与跨进程失效策略（当前只在 rule-pack 生命周期内存中）；
- ❌ 签名包、发布者信任、插件市场。

## 3. 当前提示词与文档口径（v0.19.0）

- **AI 清理顾问** `DEFAULT_SYSTEM_PROMPT`：`提示词契约版本：5`（`AI_ADVISOR_PROMPT_CONTRACT_VERSION`）；项目版本/规则 schema 通过 `PROJECT_BASELINE.asOf` / `CURRENT_RULE_SCHEMA_VERSION` 自动派生。规则契约：新规则建议只是候选数据，采纳前必须经 `validateRules` / `normalizeRuleSchema` 与用户确认，不得声称已导入/已生效；
- **AI 插件工坊** `PLUGIN_SYSTEM_PROMPT` + `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt` + 工程规划 prompt：已同步 `client.nav`、`pnpm plugin:test` 自检、全包静态契约、legacy worker 守卫范围与“外部 cleaner/widget/active 在 worker_threads 运行（RPC façade、宿主唯一删除入口、仅 scan 候选）；desktop/integration 与内置插件进程内；worker 非 OS 沙箱”的边界；`PLUGIN_SYSTEM_PROMPT` 的项目基线从 `PROJECT_BASELINE` 动态生成；
- 工坊工程事实快照：`projectBaseline.asOf = PROJECT_BASELINE.asOf`（当前 v0.19.0）、`projectBaseline.facts = PROJECT_BASELINE.facts`；`WORKSHOP_CONTEXT_SCHEMA_VERSION = 6`；计数以当前 `docs/project-facts.md` 为准；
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
| 规则 schema 与索引 | [docs/rule-schema-and-scan-index.md](rule-schema-and-scan-index.md)、`packages/shared/src/rules.ts`、`packages/utils/src/walk-index.ts` |
| AI 提示词 | [docs/ai-prompts.md](ai-prompts.md)、`plugins/ai/src/profile.ts`、`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、`plugins/ai-workshop/src/index.ts` |
| SDK / 工坊上下文 | `sdk/generated/*`、`packages/shared/src/sdk-*`、`scripts/sdk/cli.ts`；`pnpm sdk:generate` / `sdk:check` |
| 生成物与静态门禁 | `pnpm facts:check`（只读比较 facts/baseline/MD）、`pnpm docs:check`（22 文件）、`pnpm sdk:check`、`pnpm plugins:check`、`pnpm product:baseline:check`、`pnpm ui:layout:check`、`pnpm verify:checks`；CI 使用 `facts:check` 而非覆盖式 `pnpm facts` |
| 发布流程 | [docs/release-process.md](release-process.md)；每轮版本/文档/事实表/tag/zip 同步 |

## 5. 下一阶段：Windows OS 级隔离可行性 spike（尚未开始）

v0.19.0 已完成外部 v2 `cleaner/widget/active` 的 worker_threads Worker-first + RPC façade + 宿主唯一删除入口；**仍未完成 OS 级隔离**。下一阶段（Phase 3）只做可行性 spike：

1. 独立子进程（而不是 worker_threads）+ Job Object（进程树/CPU/内存/kill-on-close）+ 受限令牌/Low IL/ACL 写边界；参考 DeepSeek Harness Windows ACL runner 的实现与限制；
2. 明确写/读/网络/进程可见性/资源残余边界：不承诺完整 OS 沙箱；对实现不了的部分给出验证与限制说明；
3. 保持宿主唯一删除入口、内置/desktop/integration 进程内、`clean` 自定义清理拒绝、RPC/项目基线/提示词/文档同步；
4. 安全验收：越权写删/资源/崩溃/取消测试与文档如实标注；签名包/市场仍不做。

> 本文件不构成 OS 级隔离的“已完成”声明；v0.19.0 只把外部 cleaner/widget/active 从宿主进程迁移到 worker 线程并建立 RPC façade。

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
