# CordClean 当前基线（v0.18.0）

> 本文是**下一阶段大架构改造之前**的统一现状说明，最后同步于 v0.18.0（2026-12-15）。
> 口径优先级：可执行代码与测试 > `docs/project-facts.md/json` 事实表（`pnpm facts` 重新生成）> 本文与专题文档 > 历史发布说明/验收记录。
> 历史 release notes、verification、defect-log 保留当时快照，不应当作当前状态引用。

## 0. 版本与发布状态

- 当前版本：**0.18.0**（package.json、内核 `APP_VERSION`、SDK 基线、自动派生 `PROJECT_BASELINE` 一致）；v0.18.0 本轮只做自动化校验加固与安装入口闸门，**不改运行时权限模型**；
- 为什么仍是 0.x：既有 v2 插件包普遍声明 `engines.cordclean` 为 `>=0.x <1.0.0` 一类范围；直接升 1.0.0 会让既有插件因 semver 上限被拒绝加载。进入 1.x 前需要先准备插件 engines 迁移策略；
- 最新提交/标签/源码包以每轮最终说明与 `git tag` 为准；不推送远端（除非用户明确要求）；
- 签名包、发布者信任、插件市场**未实现**，近期不做。

## 1. 当前能力矩阵（截至 v0.18.0）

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
| 自动化校验加固：`facts:check` 只读新鲜度、`product:baseline:check` CRLF 修复并入 CI、`ui:layout:check` 入 CI、`docs:check` 22 文件 + 规则数口径、`verify:checks` 聚合门禁；修复 `rule-pack` 271→265 与 `extra.json` 文案漂移 | ✅ v0.18.0 | `scripts/collect-facts.ts`、`scripts/check-product-baseline.mjs`、`scripts/check-docs.mjs`、`.github/workflows/ci.yml`、`scripts/plugins/builtin-plugins.json`、`packages/plugins/rule-pack/rules/extra.json` |
| SDK 基线、工程上下文检查、知识分块 | ✅ | `sdk/generated/*`、`packages/shared/src/sdk-*`；`pnpm sdk:check` |
| 签名包 / 发布者信任 / 插件市场 | ❌ 未实现，明确不做 | 见 §4 |

## 2. 信任与运行时边界（最重要，禁止夸大）

| 类别 | 实际运行方式 | 运行时能力强制 | 边界 |
| --- | --- | --- | --- |
| 内置插件（12 个，含 AI 两插件） | 与内核同 Node 进程，可信代码 | 无沙箱；依赖删除链与代码审阅 | 与内核同权 |
| v2 `plugin.json` 外部包插件（AI 工坊默认产物） | **原生 Cordis 插件，宿主进程内加载**，完整 ctx/Node 权限 | ❌ **未强制**。全包静态契约（检查/暂存/启用前复核）+ 安装 RPC 权限确认/单文件静态校验（v0.18.0）+ 权限清单审阅；`eval`/`new Function` 已禁止 | 不是沙箱；未 Worker 化；静态校验仍可被拼接/编码等绕过 |
| legacy worker 外部插件（`ExternalPluginProxy` / `installExternal`） | worker 线程；v0.15 起有 `worker-capability-guard.ts` JS 层守卫；v0.18.0 起单文件 RPC 安装前静态校验 | ✅ 默认拒绝 fs/network/subprocess；按 `plugin.capabilities` 在 setup 前更新；fsRoots realpath/fd 校验；包装 http/https/http2/net/tls/dgram/dns、fetch/WebSocket、child_process；清理 env；禁用 process.binding/dlopen/worker_threads.Worker | 仍是线程内 JS 包装，**不是 OS 沙箱**；无法防原生扩展/Node 内部漏洞/资源耗尽/绕过 JS 层；仅覆盖 legacy worker 插件 |
| 插件页面 iframe | `sandbox="allow-scripts"` + postMessage bridge，无宿主 DOM | UI 层隔离（不是插件代码沙箱） | 只约束页面脚本 |
| 插件窗口 BrowserWindow | `nodeIntegration=false`、`contextIsolation=true`、`sandbox=true`、禁止导航 | 仅窗口 UI 隔离 | 不改变插件主进程代码权限 |

明确的未完成项（下一阶段起点）：

> v0.18.0 的安装入口闸门（RPC 权限确认、单文件 import 前静态校验、UI 审阅勾选、工坊静态报告 `blocked` 闸门、`eval`/`new Function` 禁止）只提高安装门槛；**运行时权限模型未变**：native 插件仍在宿主进程内，legacy worker 仍是 JS 层守卫，均不是 OS 沙箱。

- ❌ native Cordis 包插件 **Worker-first 迁移**（把 `ctx.cleaner/ui/settings/system/...` 服务经 RPC 代理到 Worker，或等价隔离架构）；
- ❌ 操作系统级沙箱（Job Object / AppContainer / 受限令牌 / 子进程 + Node permission model 等）与资源隔离；
- ❌ 持久化增量索引与跨进程失效策略（当前只在 rule-pack 生命周期内存中）；
- ❌ 签名包、发布者信任、插件市场。

任何文档、提示词、UI 或发布说明不得把 v0.15 Worker 守卫描述为“native 插件已隔离 / 全量 Worker 化 / OS 沙箱 / 绝对安全”。

## 3. 当前提示词与文档口径（v0.18.0）

- **AI 清理顾问** `DEFAULT_SYSTEM_PROMPT`：`提示词契约版本：5`（`AI_ADVISOR_PROMPT_CONTRACT_VERSION`）；项目版本/规则 schema 通过 `PROJECT_BASELINE.asOf` / `CURRENT_RULE_SCHEMA_VERSION` 自动派生。规则契约：新规则建议只是候选数据，采纳前必须经 `validateRules` / `normalizeRuleSchema` 与用户确认，不得声称已导入/已生效；
- **AI 插件工坊** `PLUGIN_SYSTEM_PROMPT` + `WORKSHOP_PACKAGE_CONTRACT` + `buildWorkshopProfilePrompt` + 工程规划 prompt：已同步 `client.nav`、`pnpm plugin:test` 自检、全包静态契约、legacy worker 守卫范围与“native 插件仍未 Worker 化/非 OS 沙箱”的边界；`PLUGIN_SYSTEM_PROMPT` 的项目基线从 `PROJECT_BASELINE` 动态生成；
- 工坊工程事实快照：`projectBaseline.asOf = PROJECT_BASELINE.asOf`（当前 v0.18.0）、`projectBaseline.facts = PROJECT_BASELINE.facts`；`WORKSHOP_CONTEXT_SCHEMA_VERSION = 5`；计数以当前 `docs/project-facts.md` 为准；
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
| 规则 schema 与索引 | [docs/rule-schema-and-scan-index.md](rule-schema-and-scan-index.md)、`packages/shared/src/rules.ts`、`packages/utils/src/walk-index.ts` |
| AI 提示词 | [docs/ai-prompts.md](ai-prompts.md)、`plugins/ai/src/profile.ts`、`plugins/ai/src/draft.ts`、`plugins/ai-workshop/src/contract.ts`、`plugins/ai-workshop/src/index.ts` |
| SDK / 工坊上下文 | `sdk/generated/*`、`packages/shared/src/sdk-*`、`scripts/sdk/cli.ts`；`pnpm sdk:generate` / `sdk:check` |
| 生成物与静态门禁 | `pnpm facts:check`（只读比较 facts/baseline/MD）、`pnpm docs:check`（22 文件）、`pnpm sdk:check`、`pnpm plugins:check`、`pnpm product:baseline:check`、`pnpm ui:layout:check`、`pnpm verify:checks`；CI 使用 `facts:check` 而非覆盖式 `pnpm facts` |
| 发布流程 | [docs/release-process.md](release-process.md)；每轮版本/文档/事实表/tag/zip 同步 |

## 5. 下一阶段大架构改造（尚未开始）的起点与验收前置

目标（待实施）：把 v2 native Cordis 外部包插件迁移到 Worker-first（或等价隔离架构），为插件代码提供真实 OS 级隔离/资源限制，同时保持删除安全链与现有插件能力。

前置条件（本轮已做的是“口径与基线就绪”，不是架构实现）：

1. 文档/提示词/UI 现状描述一致，不再宣称旧边界；本文作为改造前基线；
2. 先定义 Worker RPC 服务代理契约与兼容层：`ctx.cleaner`、`ctx.ui`、`ctx.settings`、`ctx.system`、`ctx.pathPolicy`、`ctx.rules`、`ctx.evaluator`、`ctx.history`、`ctx.quarantine`、`ctx.compensate`、`ctx.executor`、`ctx.recycleBin`、`ctx.ai`、`ctx.aiContext`、`ctx.egress`、`ctx.window` 的同步/异步代理语义、取消、超时、错误与生命周期回收；
3. 设计隔离进程/OS 权限（Job Object / AppContainer / 受限令牌 / Node permission model 等）与文件系统/网络/子进程强制策略；不能仅复用当前线程内 JS monkeypatch 并称其为 OS 沙箱；
4. 迁移策略与兼容性：v2 包如何选择 worker/native、旧包兼容与 engines semver 迁移、AI 工坊提示词与 SDK 契约同步、testkit 静态规则更新；
5. 安全验收：新增针对逃逸/越权/资源耗尽/崩溃恢复的测试；现有全量测试、类型检查、build/E2E、事实表、文档口径同步；签名包/市场仍不做（除非另行明确要求）。

> 本文件不构成上述目标的“已完成”声明；它只固定改造前的真实基线。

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
