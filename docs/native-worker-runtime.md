# 外部 native 插件 Worker-first 运行时（v0.19.0）

> 本文说明 v0.19.0 引入的外部 native 插件 Worker-first 架构、RPC façade、宿主唯一删除入口与**明确边界**。
> 核心结论：**这是 worker_threads 级的故障/生命周期/消息边界，不是 OS 沙箱，也不是完整 Worker-first 迁移**。

## 1. 覆盖范围

| 插件类别 | 运行位置 | 说明 |
| --- | --- | --- |
| 内置 12 个插件（含 AI 顾问/工坊） | 宿主 Node 进程 | 不迁移；可信代码，Cordis fiber |
| 外部 v2 包：`kind = cleaner / widget / active` | **worker_threads**（v0.19.0 起） | 通过 RPC façade 代理宿主服务；任务只支持 `scan` 候选 |
| 外部 v2 包：`kind = desktop / integration` | 宿主 Node 进程 | 需要 `window`/完整 Cordis 能力，明确保持在进程内 |
| 旧式单文件 native 插件（`installNativePlugin`） | 宿主 Node 进程 | P1 可信路径，本轮不迁移 |
| 旧式 worker cleaner 插件（`installExternal`） | worker_threads + JS 层能力守卫 | v0.15 起已有；与本轮 native worker 独立 |

回滚/诊断开关：设置环境变量 `CORDCLEAN_NATIVE_WORKER=0` 可让外部 cleaner/widget/active 临时回到宿主进程内加载（仅用于排障，不改变安装确认/静态契约/删除安全链）。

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
| `ctx.settings` | 只读快照（仅非敏感段 + 本插件配置）；`patch`/`set` 抛错；`onChange` 空实现 |
| `ctx.window`、`ctx.rules`、`ctx.evaluator`、`ctx.history`、`ctx.quarantine`、`ctx.compensate`、`ctx.executor`、`ctx.recycleBin`、`ctx.ai`、`ctx.aiContext`、`ctx.egress` | 不支持；声明注入这些服务会在 init 时被明确拒绝；需要这些能力的插件应保持 `desktop/integration` 或内置受信插件 |
| `ctx.plugin(...)` 嵌套插件 | 不支持 |

`scan(scanCtx)` 可用方法：`signal`（worker 本地 AbortSignal，宿主取消会触发）、`config`、`logger`、`env`、`pathPolicy`、`emit`、`count`、`addError`、`addErrorCount`、`reportRoot`、`markExcluded`、`markExcludedCount`、`markIncomplete`、`throwIfAborted`。宿主 `TaskScanContext` 仍负责路径策略、去重、数量截断与覆盖完整性交叉核验。

## 4. 宿主权威与删除链

- worker 只返回清理候选与覆盖事件；**文件/目录删除始终由宿主清理引擎执行**：`clean/start → 补偿链七步 → 执行器复核 → 隔离区/回收站/永久删除 → 审计/撤销`；
- worker 任务通过 `ctx.cleaner.define(task, external:<id>)` 注册，任务归属记录到插件；禁用/卸载/worker 崩溃时宿主注销任务、UI 解析器/命令与清理辖区；
- worker 任务不支持 `clean` 回调；需要注册表、提权或其它自定义清理的能力应留在内置/受信进程内插件；
- 任务扫描超时 120 s、resolver/command 30 s、init 20 s；worker 未捕获异常/意外退出只把该插件标记为 `error`，不拖垮宿主；禁用/应用退出时终止 worker。

## 5. 明确边界（禁止夸大）

- **不是 OS 沙箱**：`worker_threads` 共享宿主进程与 Node 运行时；没有 Job Object、受限令牌、Low IL、ACL 或独立子进程；无法阻止原生扩展、Node 内部漏洞、资源耗尽或绕过 JS 层的攻击；
- worker 插件源码仍可 `import node:fs` 等 Node 能力；静态契约禁止直接删除/网络/子进程/`eval`，但**静态契约不是运行时强制**；真正的文件/网络/进程隔离属于下一阶段 OS 级隔离评估；
- `worker_threads` 提供的是崩溃/超时/资源上限（192 MB）与生命周期隔离，以及“清理能力只回传候选、宿主执行删除”的架构边界；
- `desktop`/`integration` 与内置插件仍在宿主进程内并拥有完整权限；旧式单文件 native 插件也未迁移；
- 外部 cleaner 的 `clean` 自定义清理被拒绝；这是 v0.19.0 的兼容性收紧；
- 配置更新会重启 worker 重新 `apply`；非法配置在重启前被 `validate-config` 拒绝，旧 worker 保持运行；
- 签名包、发布者信任、插件市场仍不做；`CORDCLEAN_NATIVE_WORKER=0` 仅作诊断回退。

v0.20.0 已完成 Windows OS 级隔离**可行性 spike**（`spike/os-isolation/`：独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界原型，写/删拒绝与 Job kill-on-close 实测通过；读/网络/子进程/工具兼容性残余见 [os-isolation-spike.md](os-isolation-spike.md)）；**未接入生产**，生产运行时仍是本页描述的 worker_threads + RPC façade。生产化（独立子进程替换 worker_threads、IPC、ACL 生命周期等）尚未开始。
