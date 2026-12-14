# CordClean v0.16.0 发布说明

> 发布日期：2026-12-14  
> 主题：**大架构改造前置基线同步**——在下一阶段 native Cordis Worker-first + OS 级隔离之前，把提示词、工坊上下文、代码注释、文档、导师简报、README 与测试口径统一到最新版本。  
> 本轮**不实施**大架构改造本身；签名包、发布者信任、插件市场仍不做。

## 一、为什么要先做这一版

v0.10–v0.15 的快速迭代留下了多处互相矛盾的“旧口径”：

- `external-proxy.ts` 文件头仍写“能力声明运行时并不强制”，但 v0.15 已在 legacy worker 范围内加入 JS 层运行时守卫；
- `docs/architecture.md` / `docs/threat-model.md` 仍把 worker 描述成纯故障隔离、没有运行时强制；
- `docs/plugin-package-v2.md` 仍写“运行时的强制在 Step 3 接入（后续）”；
- `docs/ai-prompts.md` 仍写 v0.9.0 的 `SidebarNav` 顶部插件分组/`App.vue` 静态映射，而 v0.10 已改为统一 shell contribution；
- 工坊工程上下文 `projectBaseline.asOf` 仍为 `round46`，硬编码“第四十六轮全量测试/构建未完成”“事实表生成于 2026-11-30 已过期”；
- 导师简报仍出现 946 个测试、401 条规则、72 个 RPC、284 候选根、17 个策略拦截以及“插件无真正沙箱（加载即全权限）”等不一致陈述；
- AI 提示词未反映 testkit、全包静态契约、规则 schema v2 与 legacy worker/native 边界。

这些会让下一阶段改造（尤其安全边界）建立在错误现状上。本轮逐项同步并建立单一入口。

## 二、更新内容

### 1. 基线入口 `docs/current-baseline.md`

- 当前版本 0.16.0 与 0.x 版本策略（既有 engines `<1.0.0` 兼容）；
- 能力矩阵：12 内置插件 / 38 默认任务 / 395 规则 / 82 RPC；壳层自托管、插件页面与 `client.nav`、testkit、全包静态契约、worker 运行时守卫、规则 schema v2、增量索引、AI 双插件体验与 SDK 基线；
- 信任边界事实表：native Cordis 包插件仍进程内运行、仅静态契约（不是沙箱）；legacy worker 插件 v0.15 有 JS 层守卫（默认拒绝 fs/network/subprocess，按 capabilities 放行）但仍不是 OS 沙箱；
- 未完成边界与下一阶段前置：native Worker-first RPC 服务代理契约、OS 级隔离/资源限制、迁移兼容、验收与安全测试；签名包/市场不做；
- 文档/提示词/测试文件地图。

### 2. AI 提示词与契约同步

- **AI 清理顾问** `packages/plugins/ai/src/profile.ts`：`DEFAULT_SYSTEM_PROMPT` 升级为**提示词契约版本：4**，新增「规则契约」段落：规则建议只是候选数据，宿主规则 schema 为 2，采纳前必须经 `validateRules` / `normalizeRuleSchema` 和用户确认，不得声称已导入/已生效，不得虚构 schemaVersion 或绕过校验；
- **AI 插件工坊**：
  - `PLUGIN_SYSTEM_PROMPT`：示例 engines 更新为 `>=0.16.0 <1.0.0`；新增「本地自检与安全边界」段：`pnpm plugin:test <插件包目录>` 静态自检/暂存演练、不执行代码/不安装依赖；testkit/静态契约不是运行时沙箱或安装授权；工坊生成的是宿主进程内的 native Cordis 包插件；v0.15 Worker 守卫只覆盖 legacy worker 插件，不得宣称已 Worker 隔离/OS 沙箱/绝对安全；
  - `WORKSHOP_PACKAGE_CONTRACT`：`sdkContract.lifecycle` 补充全包静态契约/worker 守卫范围；`projectBaseline.asOf` 更新为 `v0.16.0`，completed/knownLimits/boundaries 全面更新（移除 round46、2026-11-30 过期陈述与“测试未完成”）；新增第 10.1 条说明 testkit、静态契约与 native/legacy worker 边界；
  - `buildWorkshopProfilePrompt`（`packages/shared/src/ai-workshop.ts`）：同步 testkit 与运行时边界；
  - `packages/plugins/ai-workshop/src/index.ts` 工程规划 prompt：替换旧 round46 基线，补充 testkit 提示与 native/legacy worker 边界；
  - `AiWorkshopSettingsDrawer.vue` 提示文案同步 `client.nav`、`pnpm plugin:test` 与“native 插件非 OS 沙箱”。
- 测试：`tests/ai-hardening.test.ts` 断言契约 v4/规则契约；`tests/ai-workshop-contract.test.ts` 断言 `projectBaseline.asOf=v0.16.0`、无 round46/“第四十六轮”、含 testkit 与 legacy worker 边界、契约含 `pnpm plugin:test` 与 native 边界。

### 3. 代码注释/文档边界修正

- `packages/core/src/domains/kernel/external-proxy.ts` 文件头重写为 v0.15 真实边界（legacy worker JS 层守卫、默认拒绝/放行策略、不是 OS 沙箱、不覆盖 native 包插件、env 副本清理、无删除能力）；
- `packages/core/src/domains/kernel/worker-host.ts` 文件头：明确是未被插件管理器接入的低层工具/测试用，不含能力守卫，生产协议在 external-proxy；
- `docs/architecture.md`：6.3/6.4 节重写 external worker/native 信任边界；性能表加入 rule-pack 增量目录索引行；
- `docs/threat-model.md`：3.2 节重写为 A（native v2：进程内 + 静态契约，不是沙箱）/ B（legacy worker：JS 层守卫范围与非 OS 沙箱）/ 供应链共同风险，残余风险同步；
- `docs/plugin-package-v2.md`：权限声明更正为 native 非运行时强制、legacy worker 守卫范围；安装流程加入 v0.14 全包审计/暂存副本复核；启用前复核/ testkit 说明；步骤表新增 v0.9–v0.15 与下一阶段 native Worker-first；
- `docs/ai-prompts.md`：全面重写为 v0.16.0 口径（提示词 v4、工坊上下文 v0.16.0、`shell/compose-shell.ts` / `core-pages.ts` / `core-shell.ts` / `plugin-nav.ts` / `SidebarNav.vue` / `App.vue` / `PluginPageView.vue` 当前实现位置）；
- `docs/known-issues.md`：新增当前能力边界（v0.16.0）章节；
- `docs/benchmark.md`：当前版本引用改为 0.16.0（仍保留历史快照声明）；
- `docs/plugin-testkit.md` / `docs/runtime-capability-guard.md` / `docs/rule-schema-and-scan-index.md` 保持与 v0.16.0 基线一致。

### 4. README / 导师简报 / 提案对齐

- README：当前版本 0.16.0；新增“插件安全边界（如实说明）”核心特性行；ApiMap 73 → 82（以事实表为准）；链接当前基线、v0.16.0 发布说明、worker 守卫、规则 schema/索引、testkit；
- 导师简报 HTML：版本统一 v0.16.0；规则 401→395、RPC 72→82、测试 946→1155（事实表口径）、规则分类 28→37、候选根 284→416（命中 142、策略拦截 6）；最新进展卡片改为“插件能力边界、testkit、规则 schema v2 与增量索引”；局限表/Q8 改写为 native 进程内非沙箱、legacy worker JS 守卫边界、下一阶段 Worker-first + OS 隔离；删除过时 LOC/文档数/提交数硬编码，改为约 400 次提交/规模以仓库为准；
- `docs/proposal-alignment.md`：当前版本行更新为 v0.16.0，新增 D15“大架构改造前置基线同步”。

## 三、验证

| 项目 | 结果 |
| --- | --- |
| AI / 工坊 / SDK / 模板定向回归（8 文件） | **98 个用例通过**（含 ai-hardening 33、ai-workshop-contract 23、ai-workshop-profile 3、ui-template-integrity 16 等） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（项目版本 0.16.0；45 类型 / 45 知识分块 / 82 RPC） |
| `pnpm facts` / `pnpm docs:check` | 通过（**140 测试文件 / 1155 用例 / 395 规则 / 82 RPC**） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面、临时 v2 插件侧边栏入口→iframe→禁用移除、扫描全链路通过；项目版本 0.16.0；无 JS 异常 |
| 全量串行测试 | **139 文件：1146 通过 / 5 平台跳过（合计 1151 个执行用例）** |

## 四、兼容性与边界

- 本轮只改提示词/注释/文档/测试断言/版本号，不改插件协议、清理链、运行时守卫行为或数据库/设置 schema；
- 0.16.0 仍保持对既有 v2 插件 engines `<1.0.0` 范围兼容；
- **native Cordis Worker-first + OS 沙箱仍未实现**；v0.15 Worker 守卫仍只覆盖 legacy worker 插件，且是 JS 层守卫，不是 OS 沙箱；签名包/市场不做；
- 下一阶段实施前，以 [docs/current-baseline.md](current-baseline.md) 的“验收前置”为起点；不要在本轮基线上误称已完成大架构隔离。
