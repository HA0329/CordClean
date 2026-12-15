# CordClean v0.19.0 发布说明

> 发布日期：2026-12-15<br>
> 主题：**外部 native 插件 Worker-first（worker_threads + RPC façade）**<br>
> 背景：按已确认路线，v0.18.0 完成安装入口闸门与自动化校验后，本轮把外部 v2 包中的 `cleaner/widget/active` 迁到 worker_threads 运行，经 RPC façade 代理宿主服务，宿主保持唯一删除入口；`desktop/integration` 与内置插件保持进程内。**worker 线程不是 OS 沙箱/OS 级隔离；Windows OS 级隔离仍是下一阶段。**

## 一、范围与架构

| 插件类别 | v0.19.0 运行位置 |
| --- | --- |
| 内置 12 个插件（含 AI 顾问/工坊） | 宿主 Node 进程（不变） |
| 外部 v2 包 `kind=cleaner/widget/active` | **worker_threads**（新增 `NativeWorkerProxy`，192 MB 资源上限） |
| 外部 v2 包 `kind=desktop/integration` | 宿主 Node 进程（需要 `window`/完整 ctx，明确保持进程内） |
| 旧式单文件 native 插件（`installNativePlugin`） | 宿主 Node 进程（P1 可信路径，未迁移） |
| 旧式 worker cleaner 插件（`installExternal`） | worker_threads + v0.15 JS 层能力守卫（不变） |

- 新增 `packages/core/src/domains/kernel/native-worker-proxy.ts`：内联 worker 运行时 + 宿主代理（消息协议、扫描事件、UI/任务/辖区注册与清理、超时/取消/崩溃处理）；
- `PluginManager`（`plugins.ts`）按 v2 manifest 的 kind 选择运行时；外部 cleaner/widget/active 的启用走 `enableNativeWorker()`，停用/卸载/崩溃走 `stopNativeWorker()`；
- worker 生命周期：init 20 s、scan 120 s、resolver/command 30 s；`AbortSignal` 取消会转成 `scan-cancel` 并触发 worker 本地 `scan.signal`/`throwIfAborted()`；worker 未捕获异常/意外退出只把该插件标记 `error` 并清理宿主注册，不拖垮宿主；应用退出/服务卸载终止全部 worker；
- 配置：worker 内用插件导出的 `Config` 校验并补默认值；`plugins/config` 先在当前 worker `validate-config`，通过后停止旧 worker、重启并重新 `apply`；非法配置被拒绝且旧 worker 保持运行；`plugins/defaults` 返回 worker 计算的默认值；
- 回退/排障：设置环境变量 `CORDCLEAN_NATIVE_WORKER=0` 可让外部 cleaner/widget/active 临时回到宿主进程内加载（不改变安装确认/静态契约/删除安全链）。

## 二、RPC façade

| 能力 | 支持情况 |
| --- | --- |
| `ctx.effect(fn)` | 支持；收集并逆序执行 disposer（含 async effect 返回的 disposer） |
| `ctx.on` / `ctx.emit` | worker 本地事件总线；不转发宿主事件 |
| `ctx.logger` | 转发到宿主 logger（带 `[external:<id>]` 前缀） |
| `ctx.cleaner.define(task)` | 支持；仅 `scan(scanCtx)`；**传入 `clean` 回调在 define 阶段抛错** |
| `ctx.ui.resolve/command` | 支持；宿主注册代理处理器，UI 调用时反查 worker |
| `ctx.ui.emit/notify` | 支持；转发到宿主 `ctx.ui.emit/notify` |
| `ctx.ui.register` | 不支持；请用 `export const contributes` |
| `ctx.system.env` | 只读快照（TaskEnv 字段 + 白名单环境变量，不含 API Key/Token/Secret） |
| `ctx.system.info/live/disks/hotspots/exists` | 异步 RPC 代理 |
| `ctx.pathPolicy.addRoot` | 代理到宿主；随 worker 停用回收 |
| `ctx.pathPolicy.addClearRoot` | **不支持**（warning 并忽略）；外部 worker 不得扩大清空白名单 |
| `ctx.pathPolicy.check/isProtected/containsProtected/rootOf` | worker 本地宽松视图；**宿主引擎仍重新校验所有 emit 路径**，受保护项在宿主侧标记/过滤 |
| `ctx.settings` | 只读快照（仅非敏感段 + 本插件配置）；`patch`/`set` 抛错；`onChange` 空实现 |
| `ctx.window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress` | 不支持；`inject` 声明这些服务会在 init 时被明确拒绝；需要这些能力的插件应保持 `desktop/integration` 或内置受信插件 |
| `ctx.plugin(...)` 嵌套插件 | 不支持 |

`scan(scanCtx)` 支持：`signal`（worker 本地 AbortSignal）、`config`、`logger`、`env`、`pathPolicy`、`emit`、`count`、`addError`、`addErrorCount`、`reportRoot`、`markExcluded`、`markExcludedCount`、`markIncomplete`、`throwIfAborted`。宿主 `TaskScanContext` 仍负责路径策略、去重、数量截断与覆盖完整性交叉核验。

## 三、宿主唯一删除入口

- worker 任务只支持 `scan` 候选；**自定义 `clean` 回调会在 `ctx.cleaner.define` 阶段被拒绝**（错误信息提示“只允许 scan 候选，删除由宿主清理引擎执行”）；
- 文件/目录删除始终走宿主 `clean/start → 补偿链七步 → 执行器复核 → 隔离区/回收站/永久删除 → 审计/撤销`；worker 不获得宿主删除 API；
- worker 任务通过 `ctx.cleaner.define(task, 'external:<id>')` 归属到插件；禁用/卸载/崩溃时注销任务、UI 解析器/命令与清理辖区；
- 扫描取消只结束本次扫描，worker 与插件保持可用；崩溃隔离测试验证 worker 未捕获异常不会拖垮宿主。

## 四、提示词、项目基线与文档

- `WORKSHOP_CONTEXT_SCHEMA_VERSION` **5 → 6**；AI 顾问提示词契约仍为 **v5**（未改结构）；`PROJECT_BASELINE.capabilities` 新增：
  - `nativeRuntime: 'worker-first-external'`
  - `nativeWorker: { transport: 'worker_threads', externalKinds: ['cleaner','widget','active'], inProcessKinds: ['desktop','integration'], builtinInProcess: true, rpcFacade: true, hostSoleDeleter: true, osSandbox: false }`
  - `runtimeGuard` 仍只描述 legacy worker JS 守卫（`scope: 'legacy-worker'`、`osSandbox: false`）；`docs:check` 校验这些能力标记与当前实现一致；
- AI 工坊提示词/契约/工程上下文（`draft.ts`、`contract.ts`、`ai-workshop/index.ts`、`shared/ai-workshop.ts`）同步：外部 cleaner/widget/active 走 `worker_threads` + RPC façade、只支持 scan 候选、宿主唯一删除入口；desktop/integration 与内置插件进程内；worker 非 OS 沙箱；
- 新增 [docs/native-worker-runtime.md](native-worker-runtime.md)（覆盖范围、RPC façade、宿主权威、协议、明确边界）；更新 `docs/current-baseline.md`、`docs/threat-model.md`、`docs/plugin-package-v2.md`、`docs/plugin-usage.md`、`docs/ai-prompts.md`、`docs/proposal-alignment.md`（D18）、README、导师简报、CHANGELOG；`docs/release-process.md` 保持；
- `pnpm sdk:generate` 重新生成 SDK（`PluginRuntimeInfo.runtime`、共享契约变动）；`pnpm facts` 重新生成 facts/派生基线（142 文件 / 1173 用例）。

## 五、兼容性与升级注意

- **Worker 运行时范围收紧**：外部 v2 `cleaner/widget/active` 若声明/使用 `window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress`，或使用 `ctx.ui.register`、`ctx.plugin(...)`、`ctx.pathPolicy.addClearRoot`、`ctx.settings.patch/set`、自定义 `clean`，会在启用时报错；这类插件应改为 `desktop/integration`、内置受信插件，或调整为实现 Worker 安全子集（`cleaner/ui/system/pathPolicy/settings` 只读 + `scan` 候选）；
- **`clean` 自定义清理**：外部 cleaner 不再支持；这是为保证宿主唯一删除入口的兼容性收紧；
- **配置更新**：外部 cleaner/widget/active 的 `plugins/config` 会重启 worker（先校验），任务/UI 重新注册；非法配置不改变旧 worker；
- **不改变的部分**：删除安全链、清理引擎、设置/数据格式、RPC 方法数量（仍 82）、规则条数（395）；`desktop/integration`、内置插件、旧式单文件 native 与 legacy worker 路径保持原语义；AI 顾问提示词契约仍为 v5；
- **生成物**：facts/baseline/SDK 已重新生成；改代码/测试/版本后运行 `pnpm facts`；改共享契约后运行 `pnpm sdk:generate`；提交前运行 `pnpm verify:checks`；
- **回退**：`CORDCLEAN_NATIVE_WORKER=0` 可临时让外部 cleaner/widget/active 回到宿主进程内，仅作排障；不改变安装闸门/静态契约。

## 六、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `pnpm facts:check` | 12 插件 / 38 任务 / 82 RPC / **142 测试文件 / 1173 用例** / 395 规则；`facts:check` 通过 |
| `pnpm docs:check` | 通过（22 个检查文件）；能力标记与文档版本/计数一致 |
| `pnpm verify:checks` | 通过（facts:check / docs:check / sdk:check / test:sdk / plugins:check / product:baseline:check / ui:layout:check） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| 新增 `tests/native-worker-runtime.test.ts` | **6 用例通过**：cleaner worker 扫描 + 宿主隔离区删除、widget UI RPC/事件/通知、active、desktop/integration 进程内、自定义 clean 拒绝、配置校验/更新、扫描取消、worker 崩溃隔离 |
| 插件回归定向 | 11 文件 / 67 用例通过（含 v2 e2e、插件包 RPC、AI 工坊包、client 资源、legacy worker、通用 native 插件等） |
| AI 提示词/工坊回归定向 | 6 文件 / 67 用例通过（含 ai-hardening、ai-workshop-contract/plugin/profile 等） |
| 全量串行测试 | **141 文件：1164 通过 / 5 平台跳过（1169 执行用例）**；另有生成器配置 4 用例计入 facts（142 文件 / 1173 用例） |
| `pnpm build` | 通过（UI + Electron 主进程） |
| Electron E2E | 通过：临时 v2 **widget** 插件包在 worker 运行时启用（`runtime=worker`、`status=active`）→ 侧边栏入口 → iframe → 禁用移除；7 页面、扫描全链路（303 项 / 7 任务 / 610 MB）、侧边栏交互；项目版本 0.19.0；无 JS 异常 |

## 七、已知限制（未变，禁止夸大）

- **worker_threads 不是 OS 沙箱/OS 级隔离**：共享宿主进程与 Node 运行时；没有 Job Object、受限令牌、Low IL、ACL 或独立子进程；不能防原生扩展、Node 内部漏洞、资源耗尽或绕过 JS 层的攻击；
- worker 插件仍可 `import node:fs` 等 Node 能力；静态契约禁止直接删除/网络/子进程/`eval`，但**不是运行时强制**；本轮没有对 worker 施加 OS 级文件/网络/进程策略；访问宿主外文件、网络、子进程仍可能绕过清理链；
- worker 任务不支持 `clean` 自定义清理；需要注册表、提权或其它自定义清理的插件仍在进程内受信路径；
- `desktop/integration`、内置插件、旧式单文件 native 插件仍在宿主进程内并拥有完整权限；
- worker 资源限制为 192 MB、超时与崩溃隔离；worker 内 `worker_threads.Worker` 未禁用；无内存/CPU cgroup 级配额；
- 签名包、发布者信任、插件市场仍不做；OS 级隔离属下一阶段；
- 提示词契约版本仍为 v5（顾问）/工坊上下文 schema 升至 v6；AI 生成物流行时需遵守 Worker 安全子集。

## 八、下一步

Phase 3：Windows OS 级隔离可行性 spike —— 独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界（参考 DeepSeek Harness Windows ACL runner），明确写/读/网络/资源残余边界，不承诺完整 OS 沙箱；继续保持宿主唯一删除入口、内置/desktop/integration 进程内、全量验证与文档同步。
