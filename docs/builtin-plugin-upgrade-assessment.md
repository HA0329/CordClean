# 内置插件在新架构下的升级改造可行性评估（v0.20.2；v0.26.0 C 类全部迁出）

> 背景：v0.19.0 已把**外部** v2 `cleaner/widget/active` 包迁移到 `worker_threads` + RPC façade；v0.20.0 完成了独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界的可行性 spike（未接入生产，OS 生产化暂缓）；v0.20.1 完成了 AI 双插件的真实 V4.1 Flash 适配与生成能力验证。
>
> **v0.28.0 更新 / v0.29.0 DSH 加固**：OS 级隔离已生产接入——Windows 外部 v2 `cleaner/widget/active` 默认 os-sandbox 独立受限子进程（写/删 + Job 边界；v0.29.0 参照 DSH 加 world `FILE_DELETE_CHILD` 环境性删除拒绝、先挂起后入 Job；读/网络/子进程未隔离，不是完整 OS 沙箱；helper 缺失/off 回退 worker_threads）。见 [os-isolation-runtime.md](os-isolation-runtime.md)；本文的 A/B/C 内置分级仍是历史评估。
>
> 问题：**新架构/新设计下，原来的 12 个内置插件能否升级改造？**
>
> 结论：**能，但不能“全部一键迁移”。** 12 个内置插件按依赖与删除方式分为三类：4 个是可优先迁移到 Worker-first 的纯扫描型；4 个依赖注册表/回收站/自定义清理，需先补宿主清理代理协议；4 个属于规则/调度/AI 编排或可信核心服务，应保持宿主进程内。该分类对未来 OS 级隔离（独立子进程）同样成立。
>
> **落地进展（截至 v0.24.0）**：A 类 `shortcuts/large-files/duplicates/empty-dirs` 4 个已在 v0.22.0 迁到可信内置 Worker-first（`builtin-workers/*.mjs` 自包含入口 + NativeWorkerProxy + worker `settings.onChange` 快照推送 + `CORDCLEAN_BUILTIN_WORKER=0` 回退）；B 类 `recycle/startup/registry/leftovers` 4 个已在 v0.23.0 迁为可信内置 privileged worker（custom clean 经宿主受控桥 + deleteInternal 宿主执行器代理），并在 v0.24.0 将注册表读取/导出备份/删除与备份目录创建改经宿主受控 broker（`broker.reg`/`broker.powershell`/`broker.backup.ensureDir`）；C 类曾在 v0.23.0 按本文结论收口为 `in-process`；**用户已推翻该决策（v0.25.0 起）**：C 类改为迁出宿主进程；`rule-pack` 在 v0.25.0 迁出，`scheduler/ai/ai-workshop` 在 v0.26.0 迁出；至此 **12 个内置插件全部为 worker（12 个 workerCBridge）、0 个 in-process**。验证见 [builtin-bc-workers-2026-12-19.md](verification/builtin-bc-workers-2026-12-19.md)、[maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md)。以下第 1–6 节保留 v0.20.2 评估时口径，供对照；阶段 2/3 的“保持进程内”等表述已被上述落地进展取代。

## 1. 现状与约束

- 评估时（v0.20.2）12 个内置插件由 `packages/core/src/manifest.ts` 通过 `import()` 在**宿主进程内**加载（可信代码）；`scripts/plugins/builtin-plugins.json` 是清单事实来源；v0.22.0 起 A 类 4 个、v0.23.0 起 B 类 4 个从 `builtin-workers/*.mjs` 在 worker_threads 中运行，C 类 4 个显式保持进程内（见文首进展）；
- 外部 v2 worker 运行时（`native-worker-proxy.ts`）当前支持：`cleaner`（只支持 `scan` 候选，**拒绝自定义 `clean`**）、`ui`、`system`（env 快照 + info/live/disks/hotspots/exists）、`pathPolicy`（`addRoot`、不代理 `addClearRoot`）、只读 `settings` 快照、`effect/on/emit/logger`；`settings.onChange` 为空实现；
- 外部 v2 包禁止 import `@cordclean/*`/`@cordisjs/*`，静态契约禁止直接删除、网络、子进程、`eval` 等；内置插件大量 import `@cordclean/shared`、`@cordclean/utils`，并使用 Cordis Schemastery `Config`；
- 内置插件的“删除”有三类：
  1. 通用引擎删除（任务只 `scan.emit`，宿主执行器/补偿链删除）；
  2. 自定义 `clean` 回调 + `cleanCtx.deleteInternal(...)`（如启动文件夹、回收站）；
  3. 自定义 `clean` 回调 + 注册表读写/`.reg` 备份（注册表类清理）；
- 因此“升级改造”包含两个可分开的维度：
  - **运行时迁移**：内置 → worker（或未来独立子进程）执行；
  - **结构统一**：内置也采用 v2 风格 manifest / `Config` / `contributes` / 统一生命周期（仍可在进程内）——两者可以独立推进。

## 2. 12 个内置插件逐项评估

> 证据来自各插件 `src/index.ts` 的 `inject`、`ctx.*`、`ctx.cleaner.define`、`clean` 回调与 `deleteInternal` 使用。

| 插件 | 当前 inject / 关键依赖 | 扫描/清理特征 | 迁移判断 | 相对工作量 |
| --- | --- | --- | --- | --- |
| `shortcuts`（失效快捷方式） | `cleaner`, `pathPolicy`, `system` | 只读 `.lnk` 二进制解析与目标存在性检查；`pathPolicy.addRoot`；无自定义 `clean` | **A 类：可优先迁移**。不依赖 `settings.onChange`；需把 `Config`（Schemastery）改为 worker 可用的函数式配置，并打包为自包含 ESM | S |
| `empty-dirs`（空目录清理） | `cleaner`, `pathPolicy`, `system`, `settings` | 只读遍历空目录；使用 `settings.get().analysis`（roots/excludes）与 `settings.onChange` 动态重建任务；无自定义 `clean` | **A 类：可迁移**。需补 worker `settings.onChange`/设置变更广播；Config 函数化 | S–M |
| `large-files`（大文件扫描） | 同上 | 只读遍历 + 体积阈值；使用 `settings.get().analysis/scan` 与 `onChange`；无自定义 `clean` | **A 类：可迁移**（推荐作为 `onChange` 扩展后的首个试点）；大目录遍历需基准测试 IPC 开销 | M |
| `duplicates`（重复文件查找） | 同上 | 只读三级哈希（体积→头哈希→全量 SHA-256）+ 稳定性校验；使用 `settings` 与 `onChange`；无自定义 `clean` | **A 类：可迁移**；CPU/IO 密集，需测 worker 资源上限与 IPC；Config 函数化 | M |
| `recycle`（回收站） | `cleaner`, `pathPolicy`, `system` | 自定义 `clean`，通过 `cleanCtx.deleteInternal(..., 'recycle-bin')` 清空回收站（含损坏配对处理） | **B 类：需宿主清理代理**。worker 当前拒绝自定义 `clean`，也不暴露 `deleteInternal`；需设计宿主侧回收站清理协议/任务类型 | L |
| `startup`（启动项管理） | `cleaner`, `pathPolicy`, `system` | 自定义 `clean`：注册表 Run/RunOnce 删除 + `.reg` 备份；启动文件夹经 `deleteInternal` | **B 类：需宿主 broker**（注册表删除 + 备份 + deleteInternal 统一协议） | L |
| `registry`（注册表问题） | `cleaner`, `system` | 自定义 `clean`：注册表卸载/文件关联删除 + `.reg` 备份 | **B 类：需宿主 broker**；同时需决定注册表枚举是否在 worker 侧（当前 worker 无注册表 API） | L |
| `leftovers`（应用残留分析） | `cleaner`, `system` | 读取注册表卸载项与安装目录比对；自定义 `clean`（注册表/目录） | **B 类：需宿主 broker**；扫描阶段也依赖注册表读取能力 | L |
| `rule-pack`（规则库） | `cleaner`, `rules`, `pathPolicy`, `system`, `settings`, `evaluator` | 将规则 JSON 转为清理任务；使用宿主规则/evaluator/清空白名单 | **C 类：保持宿主进程内**。规则/evaluator 是核心可信能力，不应暴露给 worker；可做结构统一（v2 清单/配置），不做运行时迁移 | 不建议迁移 |
| `scheduler`（定时扫描） | `cleaner`, `settings`, `rules`, `plugins` | 调度、授权、自动调用 `ctx.cleaner.clean`、事件监听、插件管理 | **C 类：保持宿主进程内**。属于可信编排层，迁移需暴露 `plugins/rules/cleaner.clean`，安全收益低 | 不建议迁移 |
| `ai`（AI 清理顾问） | `cleaner`, `system`, `settings`, `evaluator`, `egress`, `aiContext` | 调用模型、采集上下文、外发审计、规则评估 | **C 类：保持宿主进程内**。AI 层是可信集成；`aiContext/egress/evaluator` 不应开放给 worker；也不需要为安全隔离迁移 | 不建议迁移 |
| `ai-workshop`（AI 插件工坊） | `cleaner`, `settings`, `plugins`, `ui`（及 AI 接口） | 读取 SDK/源码哈希、生成插件包、调用插件管理/安装链 | **C 类：保持宿主进程内**。它本身就是“生成/安装插件”的受信工具，需要在宿主侧做上下文检查与安装事务 | 不建议迁移 |

> 说明：A 类 4 个都只做只读扫描 + 候选上报，删除统一走宿主执行器；B 类 4 个依赖注册表/回收站/备份/自定义删除；C 类 4 个是规则、调度与 AI 编排。该划分与 OS 级隔离生产化无关——即使未来替换成独立子进程，A 类可直接复用 RPC façade，B 类仍需宿主 broker，C 类仍应留在宿主。

## 3. 为什么不能直接把全部内置插件搬进 worker

1. **删除能力边界**：worker 运行时的关键安全约束是“只回传 scan 候选，删除由宿主执行”；`recycle/startup/registry/leftovers` 依赖自定义 `clean` 与 `deleteInternal`/注册表 API，直接迁移会破坏该约束；需要新增受控的宿主清理代理协议（任务类型、白名单动作、备份/补偿/审计、授权）。
2. **宿主服务依赖**：`rule-pack`（rules/evaluator）、`scheduler`（plugins/rules/cleaner.clean）、`ai`（aiContext/egress/evaluator）、`ai-workshop`（plugins/安装链）依赖的服务不在 worker façade 中；把这些服务暴露给 worker 会扩大攻击面，违背“只给外部不可信包最小能力”的设计。
3. **`settings` 语义**：A 类中的 `empty-dirs/large-files/duplicates` 依赖 `settings.get()` 与 `settings.onChange()` 动态更新扫描根/阈值；当前 worker 只提供启动时只读快照，`onChange` 为空操作，迁移前必须补“设置变更通知/重新声明”机制。
4. **构建与打包**：内置插件是 TypeScript 源码、通过工作区别名 import `@cordclean/shared`/`@cordclean/utils`、用 Schemastery 定义 `Config`；外部 v2 包要求自包含 ESM、函数式或 Standard Schema 配置、包内相对 import。迁移需要新增内置插件的打包管线（bundle + manifest + 版本/engines）与加载器分支（可信内置包 vs 外部包）。
5. **行为/性能回归**：A 类插件在真实机器上扫描大量文件（大文件、重复哈希）；worker 消息与资源上限（当前 192MB）需要基准与调优；`empty-dirs` 等依赖全局设置变化即时生效，丢失 `onChange` 会导致用户改设置后插件行为不更新。
6. **升级/回滚**：内置插件应保持不可被用户误卸载、随应用版本发布；若改为 v2 包形态，需要明确“内置/受信”来源标识、升级覆盖策略、回滚开关与 E2E/审计覆盖。

## 4. 推荐路线（分阶段）

### 阶段 0（已完成）：评估与分级
- 输出本评估；不重写内置插件、不改当前生产运行时；
- 保持 v0.20.2 生产边界：内置 12 插件仍宿主进程内；外部 cleaner/widget/active worker-first；OS 隔离仅 spike。

### 阶段 1：A 类 Worker-first 试点（建议先 `shortcuts`，再 `large-files`）
1. 新增**可信内置 worker 包**构建/加载分支：把选定内置插件的 TS 源码打包为自包含 ESM（含 `plugin.json` 元数据或内置 manifest 描述），仍随应用发布、默认启用、不可误卸载；
2. 扩展 worker façade：
   - `settings.onChange`：宿主 settings 变化时向 worker 推送新的只读设置快照并触发监听回调（或由宿主通知重建任务）；
   - 保留只读 `settings` 快照；明确 `scan.config` 与插件 `Config` 合并策略（函数式 `Config(raw)` 返回默认值）；
   - 如需 `pathPolicy.containsProtected/isProtected` 的准确视图，评估是否把宿主判定结果随 `scan-event` 返回；当前可保持宿主最终校验；
3. 为 `shortcuts`（S）做试点：打包 → worker 启用 → 真实 `.lnk` 扫描回归 → 候选/覆盖与宿主执行器删除回归 → 性能对比 → E2E；通过后再做 `large-files`（M，先补 `settings.onChange`）与 `empty-dirs`/`duplicates`；
4. 提供 `CORDCLEAN_BUILTIN_WORKER=0` 回滚到进程内（排障/兼容），并在文档/事实表/提示词标注 `runtime: builtin-worker` 与边界；
5. 验收：现有 12 插件默认行为/扫描结果/测试/E2E 不回归；UI 设置（扫描根、阈值、排除）变更后 worker 插件即时生效；性能损耗在可接受范围（建议 <10–15%，需实测）；卸载/禁用/重启无残留。

### 阶段 2：B 类宿主清理代理协议（v0.23.0/v0.24.0 已按受控桥 + broker 落地；以下为评估时设计口径）
- 定义受控的“宿主清理动作”协议：由宿主执行注册表删除 + `.reg` 备份、回收站清空、`deleteInternal`、补偿/审计；worker 只声明动作与目标，不直接执行；
- 迁移 `recycle`（回收站）与 `startup/registry/leftovers`（注册表 + 备份）前，必须先完成威胁模型/授权/回滚设计；OS 隔离生产化未定前，B 类保持进程内；
- 若未来 OS 隔离采用独立子进程，B 类可复用同一宿主 broker 协议（高权限动作始终留在宿主/受控代理）。

### 阶段 3：C 类迁出宿主进程（原“保持进程内”决策已被推翻；v0.25.0 rule-pack + v0.26.0 scheduler/ai/ai-workshop 全部完成）
- `rule-pack/scheduler/ai/ai-workshop` 不迁移 worker；可作为“受信内置插件”统一 v2 元数据/配置/UI 贡献与生命周期（低收益、需评估对现有核心 UI/设置/AI 流程的回归风险）；
- 未来 OS 隔离若要求“所有非核心插件出进程”，可将 `rule-pack/scheduler` 拆为“宿主核心服务 + 受控 worker 执行层”，但当前不做。

## 5. 若只做“结构升级”而不迁移运行时
- 可以把 12 个内置插件统一为 v2 风格 manifest（`id/name/version/kind/entry/permissions/contributes/configSchema`）+ `Config` 约定 + 统一生命周期/能力声明，仍由宿主进程内加载；
- 收益：插件页/配置 UI/文档/AI 工坊上下文口径统一，未来迁移 A/B 类更平滑；
- 成本/风险：改动面大（rule-pack、scheduler、AI、清理任务注册、设置页、UI 与测试），且对安全边界没有直接提升；建议只在确定要做迁移时按插件逐步统一，不搞全量重写。

## 6. 建议你拍板的事项

1. 是否先做 **A 类试点**（推荐：`shortcuts` 或 `large-files`；不影响 OS 隔离生产化决策，可独立验证 Worker-first 对内置插件的收益/成本）；
2. 如果要做，是否接受“内置插件以可信内置 worker 包形式随应用发布、不可被用户卸载、保留 `CORDCLEAN_BUILTIN_WORKER=0` 回滚”；
3. B 类（注册表/回收站）是否等 OS 级隔离生产化方案确定后再一起设计宿主 broker；
4. C 类（规则/调度/AI）是否保持进程内（建议是），是否需要对它们做结构统一（可后置）。

> 相关文件：`packages/core/src/manifest.ts`、`packages/core/src/domains/kernel/native-worker-proxy.ts`、`packages/core/src/domains/kernel/plugins.ts`、`packages/plugins/*/src/index.ts`、[native-worker-runtime.md](native-worker-runtime.md)、[os-isolation-spike.md](os-isolation-spike.md)、[current-baseline.md](current-baseline.md)。
