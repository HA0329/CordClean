# 插件 Worker-first 运行时（v0.19.0 外部；v0.22.0 A 类；v0.23.0 B 类；v0.24.0 broker；v0.25.0–v0.26.0 C 类全部）

> 本文说明 v0.19.0 引入的外部 native 插件 Worker-first 架构、RPC façade、宿主唯一删除入口与**明确边界**。
> 截至 v0.26.0：**12 个可信内置 worker 全部在 worker_threads 中运行**（A 类纯扫描 4 个 + B 类 privileged 4 个 + C 类 rule-pack/scheduler/ai/ai-workshop 4 个）；旧“C 类保持进程内”决策已彻底推翻。**v0.34.0 补充**：另有 1 个可信内置 **in-process widget** `system-info`（只读电脑信息，经 `overview.system` slot 展示，不清理/不联网/不写文件）；worker 仍为 12 个，`CORDCLEAN_BUILTIN_WORKER=0` 只回退这 12 个 worker。
> 核心结论（v0.28.0 起；v0.29.0 参照 DSH 加固）：**Windows 上外部 v2 cleaner/widget/active 默认运行在 os-sandbox 独立受限子进程（写/删 + Job 边界；v0.29.0 加 world `FILE_DELETE_CHILD` 拒绝与先挂起后入 Job；读/网络/Node 子进程未隔离，不是完整 OS 沙箱）；helper 不可用/off 时回退 worker_threads**。12 个可信内置 worker（A4+B4+C4）仍在 worker_threads；desktop/integration 与旧式 native 仍进程内。本页 NativeWorkerProxy 协议/任务/UI/RPC 语义对两条传输一致；os-sandbox 详见 [os-isolation-runtime.md](os-isolation-runtime.md)。

## 1. 覆盖范围

| 插件类别 | 运行位置 | 说明 |
| --- | --- | --- |
| 内置 A 类 4 个纯扫描插件（`shortcuts` / `large-files` / `duplicates` / `empty-dirs`） | **worker_threads**（v0.22.0 起，可信内置 worker 包） | `builtin-workers/*.mjs` 自包含入口；与外部 worker 共用 `NativeWorkerProxy`；仍是 `source=builtin`、不可卸载；`CORDCLEAN_BUILTIN_WORKER=0` 回退进程内 |
| 内置 B 类 4 个 privileged 插件（`recycle` / `startup` / `registry` / `leftovers`） | **worker_threads**（v0.23.0 起，可信内置 worker 包） | custom clean 经宿主受控桥、`deleteInternal` 由宿主执行器代理（v0.23.0）；注册表读取/导出备份/删除与备份目录创建经宿主受控 broker（v0.24.0）；`source=builtin`、不可卸载 |
| 内置 C 类 4 个（`rule-pack` / `scheduler` / `ai` / `ai-workshop`，v0.25.0–v0.26.0 起） | **worker_threads**（可信内置 worker 包，经显式 C 服务桥 + Service/事件代理） | `workerCBridge: true` 白名单：rules.importRules/list、evaluator.evaluate/register/use、cleaner.list/has/lastScan/scan/clean、plugins.list、settings.set、egress.check、aiContext.list/collect、async 事件桥（on/off/emit）、Service 代理（ctx.ai / ctx.aiWorkshop）；宿主 `[worker-audit]`；`source=builtin`、不可卸载 |
| 外部 v2 包：`kind = cleaner / widget / active` | **worker_threads**（v0.19.0 起） | 通过 RPC façade 代理宿主服务；任务只支持 `scan` 候选 |
| 外部 v2 包：`kind = desktop / integration` | 宿主 Node 进程 | 需要 `window`/完整 Cordis 能力，明确保持在进程内 |
| 旧式单文件 native 插件（`installNativePlugin`） | 宿主 Node 进程 | P1 可信路径，本轮不迁移 |
| 旧式 worker cleaner 插件（`installExternal`） | worker_threads + JS 层能力守卫 | v0.15 起已有；与本轮 native worker 独立 |

回滚/诊断开关：设置环境变量 `CORDCLEAN_NATIVE_WORKER=0` 可让外部 cleaner/widget/active 临时回到宿主进程内加载（仅用于排障，不改变安装确认/静态契约/删除安全链）；`CORDCLEAN_BUILTIN_WORKER=0` 让 A/B/C 共 12 个可信内置 worker 回退进程内。内置 worker 产物缺失时也会自动回退进程内。

## 2. 架构

```text
宿主 PluginManager
  ├─ 读取 v2 manifest（kind ∈ cleaner/widget/active）
  ├─ NativeWorkerProxy（worker_threads，resourceLimits 192 MB）
  │    ├─ init/validate-config → worker import 入口模块并 apply(ctx, config)
  │    ├─ 任务注册：worker ctx.cleaner.define(task) → 宿主 ctx.cleaner.define(task, external:<id>)
  │    ├─ 扫描：宿主 cleaner.scan → 宿主 synthetic scan(ctx) → worker task.scan(scanProxy)
  │    │        worker 流式 scan-event → 宿主 TaskScanContext（emit/count/error/root/coverage）
  │    ├─ UI：worker ctx.ui.resolve/command → 宿主 ctx.ui.resolve/command（RPC 反查）
  │    │        worker ctx.ui.emit/notify → 宿主 ctx.ui.emit/notify
  │    ├─ 辖区：worker ctx.pathPolicy.addRoot → 宿主 pathPolicy.addRoot（随 worker 停用回收）
  │    └─ 系统：ctx.system.env 快照；info/live/disks/hotspots/exists 经 req/resp RPC
  └─ 宿主清理引擎：路径策略 / 去重 / 截断 / 覆盖完整性 / 补偿链 / 执行器 / 隔离区/回收站
```

实现位置：

- `packages/core/src/domains/kernel/native-worker-proxy.ts`：worker 内联运行时 + 宿主侧代理/消息协议/资源清理；
- `packages/core/src/domains/kernel/plugins.ts`：运行时选择、宿主注册、配置更新、禁用/故障清理；
- `tests/native-worker-runtime.test.ts`：cleaner 扫描+宿主删除、widget UI RPC、active、desktop/integration 进程内、自定义 clean 拒绝、配置校验/更新、扫描取消、worker 崩溃隔离。
- `scripts/build-builtin-workers.mjs`、`builtin-workers/*.mjs`：可信内置 A 类插件的自包含 ESM 入口（由 `pnpm plugins:generate` / `build:desktop` 生成，`pnpm plugins:check` 校验 drift）；`scripts/build-desktop.mjs` 复制到 `apps/desktop/dist/builtin-workers/`；`tests/builtin-a-workers.test.ts` 验证 4 个迁移插件。

## 3. RPC façade 支持范围

worker 内的 `ctx` 由运行时构造（不是完整 Cordis Context）：

| 能力 | 支持情况 |
| --- | --- |
| `ctx.effect(fn)` | 支持；收集并逆序执行 disposer（含 async effect 返回的 disposer） |
| `ctx.on` / `ctx.emit` | worker 本地事件总线；不转发宿主事件 |
| `ctx.logger` | 转发到宿主 logger（带 `[external:<id>]` 前缀） |
| `ctx.cleaner.define(task)` | 支持；仅 `scan(scanCtx)`；**传入 `clean` 回调会在 define 阶段抛错**（宿主唯一删除入口） |
| `ctx.ui.resolve/command` | 支持；宿主注册代理处理器，UI 调用时反查 worker |
| `ctx.ui.emit/notify` | 支持；转发到宿主 `ctx.ui.emit/notify` |
| `ctx.ui.register` | 不支持；请通过 `export const contributes` 声明 UI 贡献 |
| `ctx.system.env` | 只读快照（TaskEnv 字段 + 白名单环境变量，不含 API Key/Token/Secret） |
| `ctx.system.info/live/disks/hotspots/exists` | 异步 RPC 代理 |
| `ctx.pathPolicy.addRoot` | 代理到宿主；随 worker 停用回收 |
| `ctx.pathPolicy.addClearRoot` | **不支持**（记录 warning 并忽略）；不允许外部 worker 扩大清空白名单 |
| `ctx.pathPolicy.check/isProtected/containsProtected/rootOf` | worker 本地宽松视图（`check` 返回 allowed）；**宿主引擎仍会重新校验所有 emit 的路径**，受保护项在宿主侧标记/过滤 |
| `ctx.settings` | 只读快照（仅非敏感段 + 本插件配置）；`patch`/`set` 抛错；v0.22.0 起 `onChange` 支持：宿主设置变化时通过 `settings-changed` 推送新快照并调用监听器（不重启 worker；宿主侧由 `PluginManagerService` 订阅 `ctx.settings.onChange` 推送） |
| `ctx.window`、`ctx.rules`、`ctx.evaluator`、`ctx.history`、`ctx.quarantine`、`ctx.compensate`、`ctx.executor`、`ctx.recycleBin`、`ctx.ai`、`ctx.aiContext`、`ctx.egress` | 不支持；声明注入这些服务会在 init 时被明确拒绝；需要这些能力的插件应保持 `desktop/integration` 或内置受信插件 |
| `ctx.plugin(...)` 嵌套插件 | 不支持 |

`scan(scanCtx)` 可用方法：`signal`（worker 本地 AbortSignal，宿主取消会触发）、`config`、`logger`、`env`、`pathPolicy`、`emit`、`count`、`addError`、`addErrorCount`、`reportRoot`、`markExcluded`、`markExcludedCount`、`markIncomplete`、`throwIfAborted`。宿主 `TaskScanContext` 仍负责路径策略、去重、数量截断与覆盖完整性交叉核验。

## 4. 宿主权威与删除链

- worker 只返回清理候选与覆盖事件；**文件/目录删除始终由宿主清理引擎执行**：`clean/start → 补偿链七步 → 执行器复核 → 隔离区/回收站/永久删除 → 审计/撤销`；
- worker 任务通过 `ctx.cleaner.define(task, external:<id>)` 注册，任务归属记录到插件；禁用/卸载/worker 崩溃时宿主注销任务、UI 解析器/命令与清理辖区；
- 外部 worker 与非 privileged 的 A 类 worker 任务不支持 `clean` 回调；B 类 trusted privileged worker 仅在信任清单显式 `workerCustomClean: true` 并经受控 clean 桥时才可定义 `clean`；注册表/备份操作仅在 `workerRegistryBroker: true` 时经宿主 broker；C 类 4 个经 `workerCBridge: true` 的显式 C 服务桥/Service 代理/async 事件桥（宿主审计）；
- 任务扫描超时 120 s、resolver/command 30 s、init 20 s；worker 未捕获异常/意外退出只把该插件标记为 `error`，不拖垮宿主；禁用/应用退出时终止 worker。

## 5. 明确边界（禁止夸大）

- **不是 OS 沙箱**：`worker_threads`（回退/可信内置）共享宿主进程与 Node 运行时；无 Job Object（内置）、受限令牌、Low IL、ACL 或独立子进程；无法阻止原生扩展、Node 内部漏洞、资源耗尽或绕过 JS 层的攻击。Windows 外部 v2 默认走 os-sandbox（独立子进程 + 写/删边界 + Job），但读/网络/子进程未隔离，见 §11；
- worker 插件源码仍可 `import node:fs` 等 Node 能力；静态契约禁止直接删除/网络/子进程/`eval`，但**静态契约不是运行时强制**；真正的文件/网络/进程隔离属于下一阶段 OS 级隔离评估；
- `worker_threads` 提供的是崩溃/超时/资源上限（192 MB）与生命周期隔离，以及“清理能力只回传候选、宿主执行删除”的架构边界；
- `desktop`/`integration` 与旧式单文件 native 插件仍在宿主进程内并拥有完整权限；A/B/C 类共 12 个可信内置 worker 在 worker_threads 中运行（仍不是 OS 沙箱；可信内置 worker 包不经过外部安装审批；A 类只注册 scan 候选；B 类 custom clean、deleteInternal 与注册表/备份经宿主受控桥/broker，但计划任务/PowerShell 非注册表子进程等仍由可信插件代码在 worker 中执行）；
- 外部 cleaner 的 `clean` 自定义清理被拒绝；这是 v0.19.0 的兼容性收紧；
- 配置更新会重启 worker 重新 `apply`；非法配置在重启前被 `validate-config` 拒绝，旧 worker 保持运行；
- 签名包、发布者信任、插件市场仍不做；`CORDCLEAN_NATIVE_WORKER=0` 仅作诊断回退。

v0.28.0 已把 v0.20.0 spike 生产化为 os-sandbox：Windows 外部 v2 cleaner/widget/active 默认在独立受限子进程运行（`os-sandbox-launcher.exe` + WRITE_RESTRICTED/Low IL/能力 SID ACL 写/删边界 + Job kill-on-close/256MB）；`CORDCLEAN_OS_SANDBOX=auto|required|off` 策略，helper 缺失/off 回退 worker_threads；读/网络/Node 子进程未隔离，不是完整 OS 沙箱。详见 [os-isolation-runtime.md](os-isolation-runtime.md)。

## 6. v0.22.0：可信内置 A 类插件迁移

- `scripts/plugins/builtin-plugins.json` 为 4 个 A 类插件登记 `runtime: "worker"`、`workerEntry`、`workerKind: "cleaner"`、`workerServices`（`cleaner/pathPolicy/system/settings`）；生成的 `manifest.ts` 仍是懒加载清单，不扫描目录、不执行插件代码；
- 每个插件的 `src/worker-entry.ts` 复用原 setup/扫描逻辑（`large-files/duplicates/empty-dirs` 将 setup 抽取为可复用函数，进程内默认导出保持行为）；esbuild 产物为自包含 ESM，不 import `@cordclean/*`，约 70–82 KB；桌面构建复制到 `apps/desktop/dist/builtin-workers/`，开发/测试/WEB 从仓库根 `builtin-workers/` 读取；
- `PluginManagerService` 对 `runtime=worker` 的内置记录使用 `record.builtinWorker` + 同一 `enableNativeWorker()`；任务归属仍用内置插件 id（`shortcuts` 等），不是 `external:`；`source` 仍 `builtin`、不可卸载；worker 停止时状态清理与外部 worker 一致；
- `NativeWorkerProxy` 新增 `updateSettings()` 向 worker 推送设置快照；`ctx.settings.onChange` 由空实现变为真实可用；`PUBLIC` 环境变量加入白名单；这些均为 v0.22.0 新增协议，不改 `config` 更新重启语义（`plugins/config` 仍会验证并重启 worker）；详情见 [verification/builtin-a-workers-2026-12-19.md](verification/builtin-a-workers-2026-12-19.md)。


## 7. v0.23.0：B 类 privileged worker 与 C 类 trusted-core

- B 类 `recycle/startup/registry/leftovers`：薄 `src/worker-entry.ts` 复用进程内插件定义（含 Schemastery Config 与自定义 clean）；自包含 `builtin-workers/*.mjs` 产物；信任清单登记 `runtime=worker`、`workerCustomClean: true`；`NativeWorkerProxyOptions.allowCustomClean` 仅对该类可信内置 worker 开启，宿主 `NativeWorkerProxy.clean()` 转发 `clean(items, cleanCtx)` 并支持 `clean-cancel`，`cleanCtx.deleteInternal` 经 `hostCall('executor.deleteInternal')` 由宿主执行器校验；外部 worker 仍拒绝自定义 clean。
- **已被 v0.25.0/v0.26.0 推翻**：v0.23.0 当时将 C 类设为 `in-process`；v0.25.0 起分阶段迁出，v0.26.0 已完成全部 4 个 C 类（见 §9–§10）。
- 提示词/文档已更新为 12 个可信内置 worker、0 个 in-process；契约仍顾问 v5/工坊 schema 6。

## 8. v0.24.0：B 类注册表/备份宿主 broker

- `@cordclean/utils` 的 `reg`、`powershell` 与新增 `ensureBackupDir` 在 worker 内检测到 `globalThis.__cordcleanRegistryBroker` 时改走 `hostCall('broker.*')`；worker 脚本仅在 `allowRegistryBroker=true`（信任清单 `workerRegistryBroker: true` 的 `startup`/`registry`/`leftovers`）注入桥。
- 宿主 `callRegistryBroker()`（`packages/core/src/domains/kernel/registry-broker.ts`）：`reg` 仅允许 `query/export/delete/add` 并校验参数；`powershell` 脚本长度 ≤120k、限制超时/缓冲；`backup.ensureDir` 在宿主创建备份目录；`.reg` 导出文件由宿主写入。`systemCallForWorker` 对未授权 worker 拒绝 `broker.*`；`deleteInternal` 仍走独立宿主执行器代理。
- 边界：broker 是可信内置 B 类代码的受控宿主代理，不是不可信注册表脚本沙箱；`runCommand`/schtasks 等非注册表子进程仍由可信插件 worker 执行；worker_threads 不是 OS 沙箱。
- 相关文档：[verification/builtin-bc-workers-2026-12-19.md](verification/builtin-bc-workers-2026-12-19.md)、[verification/maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md)。

## 9. v0.25.0：C 类离开宿主进程（阶段 1：rule-pack）

- **目标变更**：v0.23.0 的“C 类保持进程内是架构决策”被用户明确推翻；C 类改为离开宿主进程，分阶段实施：v0.25.0 先迁 `rule-pack`，`scheduler/ai/ai-workshop` 仍暂留宿主进程、待接口/审计完善后迁出。
- **显式 C 服务桥**：信任清单 `workerCBridge: true`（当前仅 rule-pack）→ `NativeWorkerProxyOptions.allowCBridge` → worker 仅在该授权下获得 `ctx.rules`（`importRules`/`list`）与 `ctx.evaluator`（当前 `evaluate`）代理；`supportedServices` 仅向该 worker 扩展 `rules`/`evaluator`。宿主 `systemCallForWorker` 的 `c.rules.importRules`/`c.rules.list`/`c.evaluator.evaluate` 仅对 `allowCBridge` 开放，并记录 `[worker-audit] <id> <method>`（仅方法名/规则数/输入数，不记录正文）。
- **规则/任务生命周期**：worker 内 `ctx.rules.importRules` 计算每规则 roots 映射 → 宿主用自建 scope 调用 `RulesService.importRules`（scope.effect 清理器登记到 `record.workerCleanups`、scope.emit 转发宿主）；worker 停用/启动失败时执行清理器，规则与任务随 worker 回收（实测：before 306 rules/38 tasks → disable 后 0 rules/7 tasks → re-enable 恢复）。
- **审计/边界**：`[worker-audit]` 记录 C 服务桥、broker.reg/powershell/backup.ensureDir、executor.deleteInternal 的调用（方法/计数/脚本字符数）；仍为 worker_threads 非 OS 沙箱；外部 worker 不可用 C 服务桥；C 服务桥不是把所有宿主服务开放——仅 rule-pack 所需的 rules/evaluator 子集。
- **验证**：`tests/builtin-c-workers.test.ts`（rule-pack worker 生命周期/规则回收/恢复）；rule-pack contract + rules 测试通过；既有 A/B worker 测试计数更新为 9 worker；详见 [verification/c-worker-stage1-2026-12-19.md](verification/c-worker-stage1-2026-12-19.md)。

## 10. v0.26.0：C 类全部迁出（scheduler / ai / ai-workshop）

- **scheduler worker**：新增 `c.cleaner.list/has/lastScan/scan/clean`、`c.plugins.list`、`c.rules.list`、`c.settings.set`、`c.event.on/off/emit`；worker 内 `ctx.cleaner` 的 list/scan/clean/lastScan 与 settings.set 对 `workerCBridge` 改为宿主代理；宿主 `dispatchWorkerEvent(pluginId,event,args)` 提供 async 授权/运行入口（宿主 API 已改）；`rulesHash` 支持同步 in-process 与 Promise worker；worker 的 scheduler 事件由宿主事件桥转发到宿主 UI。
- **ai worker**：worker `ctx.reflect.provide` 登记 Service 方法表 → 宿主 `ctx.reflect.provide` 建立 async `ctx.ai` 代理；新增 `c.egress.check`、`c.aiContext.list/collect`、`c.evaluator.register/unregister/use` 与宿主→worker `run-evaluator` 回调；`AiService` async 化 cleaner/egress 调用；`status()` 以缓存 aiContext 列表保持同步；setup async。
- **ai-workshop worker**：Service 代理 `ctx.aiWorkshop`；`ctx.cleaner.list`/`ctx.plugins.list` 经桥并 await；进度事件经 `c.event.emit` 转发宿主；宿主 API 状态/取消/工作流 await 服务代理。
- **审计**：`[worker-audit] <plugin> <method>` 覆盖 c.* / broker.* / executor.deleteInternal；含方法名与计数/脚本字符数，不记录规则/密钥正文。
- **测试**：`tests/builtin-c-workers.test.ts` 4 用例；AI 相关 8 文件 70 用例；scheduler 43 用例；全量 vitest / E2E / 12 worker 构建见 [verification/c-workers-complete-2026-12-19.md](verification/c-workers-complete-2026-12-19.md)。


## 11. v0.28.0 起：OS 级隔离生产运行时（os-sandbox；v0.29.0 参照 DSH 加固）

- 范围：仅 **Windows 外部 v2 cleaner/widget/active**；默认 auto 启用，helper 缺失/off 回退 worker_threads，required fail-closed；可信内置 12 worker、desktop/integration、旧式 native 保持原运行时。
- 架构：`scripts/os-sandbox/OsSandboxLauncher.cs` 编译为 `os-sandbox-launcher.exe`（`pnpm os-sandbox:build` / build:desktop）；受限令牌子进程通过 stdio 换行 v8 行协议运行同一份 NativeWorker 运行时（`NativeWorkerProxy.createOnTransport`）；所有任务/UI/scan/cancel/timeout/config 语义与 worker_threads 一致。
- ACL：每插件 `dataDir/os-sandbox/<safe-id>-<hash>/work` 唯一授权（能力 SID Modify + Low 标签）；**v0.29.0 参照 DSH 同步写入 world（Everyone）`FILE_DELETE_CHILD` 仅 `ContainerInherit` 拒绝，撤销时同时移除 SID 与 deny；无文件级 DELETE 授权时不能借父目录权限删除 work 内文件**；runtime 只读；禁用/退出/崩溃撤销；授权幂等；ACL 只作用于我们自己的沙箱工作目录（读不需要 ACL，网络/子进程未隔离）。
- Job/回收：KILL_ON_JOB_CLOSE + 进程内存上限 256MB；**v0.29.0：先以 `CREATE_SUSPENDED` 创建子进程、入 Job 后才 `ResumeThread`（DSH 顺序）；派生的分离后代继承 Job，禁用后被回收**；父进程死亡 helper 终止 Job（实现，未单独验收）；禁用后延迟写入被回收（测试）；dispose 超时后 terminate helper/Job。
- 环境：最小白名单 env（不含 API Key/Token/NODE_OPTIONS）；TEMP/TMP=work/temp；Electron-as-Node 带 ELECTRON_RUN_AS_NODE=1。
- 残余：读允许、网络未限制、Node 子进程允许（继承 Job；受限孙进程 NAMED pipe stdio 可能 EPERM）、cmd.exe 兼容性残差、硬链接/Everyone/ACL 可写路径未穷尽、无 CPU/IO/句柄配额、helper 未签名、完整攻击验收未穷尽；**不是完整 OS 沙箱**。
- 测试：`tests/os-isolation-runtime.test.ts` 7 用例（v0.29.0 新增 DSH deny 与分离后代用例）+ Electron E2E 外部 widget runtime=os-sandbox；详见 [os-isolation-runtime.md](os-isolation-runtime.md) 与 [v0.29 验证记录](verification/os-isolation-dsh-hardening-2026-12-20.md)。
