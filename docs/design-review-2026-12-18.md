# 项目设计建议评审（2026-12-18）

> **评审对象**：《项目设计建议.pdf》（15 页；ChatGPT `gpt-6-t-mini` 对 `https://github.com/HA0329/CordClean` 的重设计方案；2026-12-18 收到，原文保存在 DSH 附件中，未修改）。
>
> **评审基线**：初稿基于本地 `main` @ `4c72ede`（v0.20.2，2026-12-15）与当时过期的本地 `origin/main` 引用；2026-12-18 已核对真实远端（`0519255`，同样为 v0.20.2）并完成合并同步（`4e43fac` + 文档提交），详见 §1。事实口径见 [project-facts.md](project-facts.md)（12 插件 / 38 任务 / 82 RPC / 395 规则 / 143 测试文件 / 1180 用例）。
>
> **评审性质**：只读评审，**不修改代码、不构成版本发布**。本文记录对 PDF 的判断、事实核对、分歧、可吸收建议与落地优先级，供后续设计评审与答辩准备使用。

## 0. 一句话结论

**方向感不错，是一份合格的产品路线图；但不能当成下一轮施工图照单全收。**

- 作为**长期路线图**：约 **7/10**——产品定位、AI 边界、保留 Cordis/v2、不盲目迁移内置插件、AI 工坊真实运行测试等方向都值得吸收；
- 作为**马上照做的改造方案**：约 **3/10**——存在"事实基础混入旧公开仓库、部分建议重复造轮子、范围远超毕设剩余周期"三个问题；
- **P0 已完成（2026-12-18）**：真实远端 `main` 已是 v0.20.2（初稿依据的是过期的本地 remote-tracking ref）；本次已合并本地发布线、保留远端 CI/文档修复，将本评审加入 `main`，并补齐 14 个缺失发布标签。
- 建议定位：**把 PDF 当作"北极星"保存，而不是当施工图**；P0 已收口，后续从"内置插件 A 类试点"或"AI 工坊运行测试器 + 日志驱动修复"中选一个做深。

## 1. 事实核对与 P0 处理结果（2026-12-18 更新）

PDF 开篇指出："`package.json` 和 12 月 15 日变更记录已到 v0.20.2，但 README 首页仍显示 v0.6.15"，并据此把"版本/事实/文档/发布物一致治理"列为 P0。初稿核对时，本地 remote-tracking ref `origin/main` 仍停在 `f996200`（README `0.6.17`），据此判断"公开仓库落后本地 22 个提交"。**随后获得写权限后用 `git ls-remote` 与 GitHub API 核对真实远端发现：远端 `main` 已经是 v0.20.2，只是与本地是两条分叉的同步历史**；经合并、保留远端修复并推送后，P0 已完成。

### 1.1 初稿时（本地旧 remote-tracking ref）

| 项目 | 初稿核对值 |
| --- | --- |
| 本地 README / package.json | **0.20.2**（与 `APP_VERSION`、facts/baseline 一致） |
| 本地 `main` | `4c72ede release: v0.20.2 AI 接口配置上下限放宽与内置插件升级评估` |
| 本地 `origin/main`（未 fetch，已过期） | `f996200 docs: 发布说明记录 Windows CI 通过`；README `0.6.17`，76 RPC、116 文件/998 用例 |
| 本地门禁 | `pnpm facts:check`、`pnpm docs:check`、`pnpm verify:checks` 通过；`PROJECT_BASELINE` / SDK 自动派生 |

### 1.2 真实远端（同步前）

| 项目 | 实际状态（2026-12-18 23:30 前后核对） |
| --- | --- |
| GitHub `main` | `0519255 chore: 移除失败的一次性上传工作流（CDN 大文件拉取超时，改由网页直传）`，2026-12-15T16:24Z |
| 远端 README / package.json | **0.20.2 / 0.20.2**（并非 v0.6.x） |
| 与本地共同祖先 | `f996200`（v0.6.17）；之后两条历史分叉 |
| 远端独有 | **33 个提交**：重建发布线（v0.7.0、v0.7.1、v0.8.0、v0.11.0、v0.17.0、v0.18.0、v0.20.0、v0.20.2 等）+ CI/Windows 测试修复 + `fix(sdk): 生成器统一归一 JSDoc 换行` + docs stale-claim gate + CONTRIBUTING 基线校验 + 发布 workflow 等 |
| 本地独有 | **23 个提交**：完整 v0.7.0–v0.20.2 发布线（含远端未单独保留的 v0.8.1–v0.17、v0.19.0、v0.20.1 等版本提交与标签）+ 2026-12-18 设计评审 |
| v0.20.2 核心文件 | `packages/shared/src/ai-limits.ts`、`docs/builtin-plugin-upgrade-assessment.md`、`docs/release-notes-v0.20.2.md` 两侧内容一致 |
| 远端已有标签 | `v0.20.2`、`v0.11.0` 及旧版本标签；缺本地 14 个标签 |

### 1.3 P0 处理结果（2026-12-18）

1. **不是"README 没更新"**：本地版本/事实/文档治理在 v0.17–v0.20.2 已建立；PDF 与初稿看到 0.6.x 是因为本地 remote-tracking ref 过期（PDF 抓取时公开页也可能在旧快照/缓存）。真实远端 2026-12-18 已显示 0.20.2。
2. **不能 force push 本地覆盖远端**：会丢掉远端 33 个提交中的 CI/Windows 测试修复、SDK 生成器换行归一、docs 门禁等；也不能丢弃本地完整发布线。
3. **已完成合并与同步**：
   - 以真实 `origin/main`（`0519255`）为第一父，合并本地 `main`（`ba0a34f`）；冲突采用远端版本，保留远端修复；合并提交 `4e43fac`（合并后树相对 `origin/main` 仅新增设计评审文档）；
   - 随后补上 README 入口并更新本评审中的 P0 事实（本提交）；
   - 已推送 `origin/main` 与 14 个本地缺失标签（`v0.7.1`、`v0.8.1`、`v0.9.0`、`v0.10.0`、`v0.12.0`–`v0.20.1`）；远端已有的 `v0.11.0`、`v0.20.2` 保持原指向，不强改；
   - 同步后公开 `main` 为：v0.20.2 + 远端 CI/文档修复 + 设计评审 + README 入口；`pnpm docs:check` / `verify:checks` 重新通过（见 §9）。
4. PDF 的 P0 不应理解为"从零建立治理机制"；沿用现有 `facts:check` / `docs:check` / `verify:checks` / `PROJECT_BASELINE` / release notes 即可；今后每次发布须把 `main` 与对应标签同步到 GitHub，避免再次产生分叉的同步线。

## 2. PDF 内容提要（便于以后对照）

1. **产品定位**：CordClean = Windows 本地系统维护中心 + 可扩展 Cordis 插件平台；四层能力：系统维护中心 → 统一任务与安全执行引擎 → Cordis 插件平台 → AI 顾问/工坊；原则：AI 负责理解/分析/生成/解释，内核负责权限/风险判定/真正执行。
2. **目标架构**：保留 Vue/Electron/TS/Cordis；外壳 → Host/RPC Gateway → Cordis Kernel（PluginManager / Capability Broker / Cleaner Engine / Recovery Engine / AI Gateway / Event & Scheduler）→ 插件运行时（内置/受限 Worker/桌面/AI 生成）→ 共享契约/SDK/Windows 适配/存储。
3. **三大改造点**：PluginManager 升级为插件运行时（发现/生命周期/依赖图/显式 `pluginId` 作用域/健康监测）；Capability Broker（细粒度权限 + 宿主执行 + 默认拒绝 + 最小权限 + 可撤销 + 超时资源限制）；Cleaner Engine 升级为统一任务执行引擎（Task Discovery→Scanner→Finding Normalizer→Risk Evaluator→Plan Builder→User Approval→Execution Broker→Quarantine/Undo→Audit & History；统一 `ActionPlan`）。
4. **插件体系**：沿用 v2 类型与清单；增加 `src/` 源码与运行时 ESM 产物区分；统一插件目录（README/CHANGELOG/locales/tests）；插件中心参考 IDE 扩展中心（发现/详情/配置自动表单/运行监控/版本升级回滚/依赖可视化/独立诊断/残留清理/本地开发模式）；暂缓公开市场、签名、发布者信任。
5. **AI 工坊**：做成插件 IDE：需求分析→工程规划→代码生成→代码审查→自动测试→人工审阅→暂存安装（默认不启用，失败回滚）→运行监控；重点补充**真实运行测试环境 / Plugin Test Runner**（模拟 Windows FS/注册表/系统信息/RPC/事件总线，测试启停/热更新/崩溃/卸载/越权/超时/内存耗尽/异常退出）；共享 AI Gateway（Provider Registry/Model Discovery/Request Engine/Token Budget/Context Builder/Response Validator/Task Manager）；AI 工坊项目工作区（Projects/Requirements/Architecture Plans/Generated Plugins/File Editor/Diff Viewer/Test Reports/Security Reports/Install History）；基于脱敏日志+源码的局部修复补丁并重跑测试。
6. **UI**：保留 shell，重排导航（概览 / 系统检查 / 维护计划 / 系统工具 / 插件中心 / AI 助手 / AI 插件工坊 / 历史与恢复 / 设置）；首页改为维护工作台（系统概况/维护建议/最近活动/主按钮"开始系统检查"）；清理页三栏布局；清理前维护计划预览（操作/文件数/预计释放/可恢复/不可恢复/额外确认）；结果与恢复入口。
7. **推进路线**：P0 基线治理 → P1 Cordis 插件运行时（先 A 类 `shortcuts/empty-dirs/large-files/duplicates`，B 类 `recycle/startup/registry/leftovers` 等宿主清理代理，C 类 `rule-pack/scheduler/ai/ai-workshop` 留宿主）→ P2 权限体系 → P3 统一维护引擎 → P4 AI 工坊工程化 → P5 产品 UI → P6 OS 级隔离生产化。
8. **明确不做**：不换 Cordis；不急着做插件市场；不让 AI 直接改系统；不盲目迁移全部内置插件；不再以功能数量为主要目标。最终愿景："A Modular Windows Maintenance Platform"。

## 3. 认同、值得吸收的部分

1. **产品定位从"清理工具"升级为"本地系统维护平台 + 插件平台"**：与现有"插件化 + 安全清理链 + AI 辅助"的论文主线一致，也比继续堆规则数（395→500）更有价值。
2. **AI 边界原则**：AI 负责理解/分析/生成/解释，内核负责权限、风险判定和真正执行；这与现有 AI 提示词、工坊静态闸门、七步补偿链、安装权限确认完全一致，应继续作为不可妥协的不变量。
3. **保留 Cordis 与 v2 包协议，不推倒重来**：现有 Vue 3/TS/Electron/Cordis 4、JSON-RPC、隔离区、审计日志、AI 双插件已构成完整基线；重写会同时破坏论文证据链。
4. **内置插件分级迁移**：PDF 的 A/B/C 分类与我们刚完成的 [builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md) 一致——A 类 4 个纯扫描插件先做 Worker-first 试点；B 类 4 个需先有宿主注册表/回收站/备份清理代理；C 类 4 个保持宿主进程内。
5. **AI 工坊的"真实运行测试"与"日志→修复→重测"闭环**：这是 PDF 最有价值的建议，也是当前真实缺口：`pnpm plugin:test` 只做静态检查与暂存演练；`scripts/ai-deep-test.ts` 已手工验证 28/28 的真实生成→安装→运行→卸载链路。下一步应把它泛化成通用运行时测试器，并接入运行错误反馈。
6. **插件详情/配置/运行状态/日志、AI 工坊持久化项目工作区、清理前维护计划预览**：都是可增量落地的真实增强点。
7. **源码与运行产物分离（构建后再安装）**：对内置插件迁移和 AI 生成插件都值得考虑；但改造量比 PDF 暗示的大（见下）。
8. **不急于做插件市场/签名**：与现有"签名包/发布者信任/市场未实现、近期不做"口径一致。

## 4. 需要打问号、不能照做的部分

### 4.1 PluginManager 重构成"真正的插件运行时"：容易与 Cordis 重复造轮子

- 现有插件加载、启停、配置热重载、依赖注入、fiber 生命周期已由 Cordis 承担；worker 任务已通过 `ctx.cleaner.define(task, pluginId)` 带显式 `pluginId`（不是全靠"前后任务集合差集"）。
- PDF 的批评部分成立：内置插件 `record.taskIds` 仍用启用前后集合差，插件加载需要串行；缺少显式作用域/健康重启/依赖图可视化的完整闭环。
- 但"discovered→validated→waiting→starting→active→stopping→disabled/failed"新状态机 + 依赖图 + 拓扑排序 + 循环检测，若脱离 Cordis 自建，会形成**第二套生命周期系统**；PDF 一边说"不换 Cordis"，一边设计替代品，自相矛盾。
- **建议**：增量补缺口，不重写：任务归属彻底显式化（内置插件也显式 `pluginId`）、停用/卸载时注册回收完整性测试、worker 崩溃后的健康状态/退避重启策略、插件依赖关系只做"展示/校验"而非自建调度器；生命周期状态直接映射 Cordis fiber 状态并只补充发现/校验阶段。

### 4.2 Capability Broker：方向对，但在 OS 隔离之前主要是"策略/审计层"，不是安全边界

- 现有系统已有轻量版约束：manifest `permissions`、全包静态契约、安装 RPC 确认、worker 服务子集、宿主唯一删除入口、`pathPolicy`/`executor`/`compensate`/隔离区；PDF 的权限列表（`filesystem.read/scan`、`registry.read/write`、`network.request`、`process.spawn` 等）比现有 `permissions.services/fsRoots/network/subprocess` 更细，审阅/审计表达力更好。
- 但**只要插件仍在同一用户权限的 worker/宿主 JS 中运行，它就可以直接 `import node:fs`、联网、起子进程**；没有 OS 隔离 + 宿主中介 FS/网络代理时，Broker 主要是"声明/检查/审计"，不能宣传为"真正强制"。
- PDF 把 OS 隔离放在 P6，把 P2 权限强制放前面，实际顺序有风险：先做细粒度权限 API 会迫使全部插件/提示词/SDK/工坊契约改写，却仍拦不住直接调用 Node 的代码；**收益/成本不匹配**。
- **建议**：先把新权限词汇**映射**到现有 v2 `permissions`（保持兼容，可用于插件详情、审阅、AI 提示词、审计）；不破坏现有 manifest/SDK/AI 契约；真正的运行时强制随 OS 隔离生产化一起设计（宿主 broker + 受限子进程 + ACL/Job/令牌）——而这正是用户已暂缓到"明天再说"的部分。

### 4.3 Cleaner Engine → 统一 Task Execution Engine / ActionPlan：现有引擎比 PDF 描述的更完整，重写风险极高

- 现有系统已有：`TaskScanContext` 覆盖证据（报告根状态/排除/错误/截断/取消）、路径策略与保护根、七步补偿链、执行前二次复核、一次性票据账本、隔离区/回收站、撤销/历史、执行器、`deleteInternal`、注册表 `.reg` 备份。PDF 只描述了"scan→选择→clean + 执行前二次路径检查"，低估了现有安全链。
- `ActionPlan` 作为**清理前只读计划/审批模型**值得新增（操作预览、可恢复/不可恢复、风险、额外确认），但没必要用它替换/重写现有清理引擎与补偿链；注册表/启动项/回收站已通过 `CleanItem.kind` + 自定义 `clean` 回调在统一链上运行。
- 注意术语不一致：PDF 的 `risk: 'safe' | 'caution' | 'high'` 与现有 `safe/caution/risky` 不同；直接采用会牵动规则、UI、AI、测试与文档。
- 现有 76 个缺陷（含 D-01 越界删除）和 1180 个用例主要围绕这条安全链；毕设阶段重写引擎是**最不划算的赌注**。
- **建议**：新增"维护计划预览"只读模型（基于最近扫描/选择/风险/恢复方式），作为清理确认前的摘要与授权依据；保持现有引擎/补偿/票据/隔离区不动。

### 4.4 Plugin Test Runner + 模拟 Windows FS/注册表：价值高，但"完整模拟 OS"是陷阱

- PDF 正确指出 `pnpm plugin:test` 不执行代码、不安装依赖；真实运行测试是 AI 工坊从"看起来能用"到"经过测试、知道边界、可审阅"的关键。
- 但"模拟 Windows 文件系统、注册表读取和系统信息、Mock RPC/事件总线"成本极高、容易失真；而且**只要运行真实 Node worker，插件仍可能直接读真实用户文件**——mock 只能拦走宿主 API 的路径，拦不住直接 `fs` 的代码；在 OS 隔离未生产化前，不能说"运行测试通过 = 安全认证"。
- **建议 MVP**（高性价比、可验证）：
  1. 临时数据目录 + 专门夹具目录 + 受控环境变量；安装/启用生成插件（worker）；
  2. 真实 worker 运行时跑：静态校验、安装、启用、`scan`（仅夹具根，宿主只允许删除夹具内文件或仅做 dry-run）、UI 解析器/命令、配置热更新、取消、禁用、崩溃、卸载；
  3. 自动生成报告（耗时、覆盖率、错误、权限/服务清单、残余、失败分类）；运行错误回喂 `repairFile` 做一轮修复后重跑；
  4. 注册表/回收站/桌面插件先静态+受限 dry-run，完整 mock Windows/OS 沙箱等 OS 隔离方案落地后再说。
- 这条与我们已有的 `scripts/ai-deep-test.ts` 高度重合：**泛化它，而不是重新设计一套仿真 OS**。

### 4.5 AI Gateway 统一底层：大部分已存在，重命名不是优先项

- 现有 `@cordclean/plugin-ai` 已提供共享适配层（chat/messages/responses）、模型发现+元数据合并、流式/usage/超时/重试/取消、上下文预算、响应解析、外发审计；AI 顾问与 AI 工坊共享这套适配，同时保持独立配置/提示词/业务策略（PDF 也要求保留独立业务配置）。
- PDF 表中的 Provider Registry / Model Discovery / Request Engine / Token Budget / Context Builder / Response Validator / Task Manager 基本对应现有模块；把它们改名为 "AI Gateway" 主要是架构整理，收益有限。
- 真正的增量价值在：运行测试器、持久化项目工作区、运行日志→局部修复→重测闭环、更多模型/更强模型适配（v0.20.1–v0.20.2 已做 V4.1 Flash 与上下限放宽）。
- **建议**：不新造一套 AI Gateway；以现有 `plugin-ai` 为共享内核，后续按需补项目工作区/repair loop。

### 4.6 UI/插件中心：PDF 很可能看的是旧版界面，主导航重排风险高

- 当前 E2E 的 7 页导航：**概览 / 扫描与清理 / 插件 / AI 插件工坊 / AI 清理顾问 / 历史与隔离区 / 设置**；"核心导航不可被插件修改"写进 v2 契约与 E2E，插件页面只进入独立「插件页面」分组。PDF 的 9 项导航会改核心信息架构，连带改插件页面导航契约、E2E、文档、导师简报、答辩截图。
- PDF 配图来自 Obsidian/VS Code/Yandex/AppVero/Dribbble，不是 CordClean 当前界面；"三栏清理页/维护计划预览"应作为现有清理流程的增量，而不是按外部产品重做整站。
- **建议**：保持核心导航与 7 页结构；在现有清理页/结果页增加"维护计划预览/恢复摘要"；插件中心可增量补详情、配置、运行状态、日志；"像 IDE 扩展市场"的视觉与版本升级/降级/回滚先不做（PDF 也明确不急做市场）。

### 4.7 P0 基线治理：已基本完成，不该重复建设

- 已有：`pnpm facts` / `facts:check`（facts/派生基线/文档一致性）、`docs:check`（22 文件、规则数口径、提示词契约/schema）、`pnpm verify:checks` 聚合门禁、`plugins:check`、`product:baseline:check`、`ui:layout:check`、SDK 生成/校验、release notes/CHANGELOG/导师简报/当前基线。
- 初稿曾认为公开 GitHub 落后 22 个提交；2026-12-18 核对真实远端并合并同步后已解决（见 §1），后续按每次发布同步即可。
- **建议**：不再新造一套"单一事实来源"；把 P0 动作收敛为"公开仓库同步/快照声明 +（可选）README 顶部版本徽标/链接到 release notes"。

### 4.8 范围与节奏：P0–P6 是数月到一年的产品平台工程，不是毕设剩余时间清单

- P0 基线治理基本完成；P1 内置插件试点是 1–2 周级工程（打包/加载分支、`settings.onChange`、Config、性能、E2E）；P2 权限体系 + P3 统一引擎 + P4 测试运行器/项目工作区 + P5 UI 重排 + P6 OS 隔离，任何两项认真做都够一个完整迭代。
- 全部照做最可能的结果：每项做一半、现有 1180 用例/E2E 回归不断、答辩前没有稳定演示版本。
- **建议**：把 PDF 保存为长期 roadmap；本轮/下一轮只选 1–2 个高杠杆增量做深（见 §5），并明确"不做什么"。

## 5. 建议的落地优先级

| 优先级 | 内容 | 风险/成本 | 验收标准 |
| --- | --- | --- | --- |
| **优先 0：公开仓库同步（已完成 2026-12-18）** | 真实远端 `main` 已是 `0519255`（v0.20.2）；合并本地发布线（保留远端 33 个修复）+ 设计评审文档，推送 `main` 与 14 个缺失标签 | 已完成；远端已有 `v0.11.0`/`v0.20.2` 标签保留原指向 | 公开 `main` = v0.20.2 + 修复 + 评审，标签补齐；评审打开 GitHub 不再看到 v0.6.x |
| **优先 1：内置插件 A 类试点** | 先做 `shortcuts`（S），再 `large-files` + worker `settings.onChange`；可信内置 worker 包打包/加载分支、Config 函数化、回滚开关 | 中；需性能/E2E 回归 | 现有扫描结果/测试/E2E 不回归；UI 设置变更即时生效；有性能对比与回滚开关 |
| **优先 2：AI 工坊运行测试器 MVP + 日志驱动修复** | 泛化 `scripts/ai-deep-test.ts`：夹具+临时数据目录+真实 worker+报告；运行错误回喂 `repairFile` 重测 | 中；需明确"运行测试≠安全认证" | 生成 cleaner/widget/active 可自动测试并出报告；失败可修复重测；不触碰真实用户文件（宿主只允许夹具/仅 dry-run） |
| **优先 3：清理页"维护计划预览"** | 只读计划/恢复摘要（操作数、预计释放、可恢复/不可恢复、风险、额外确认），集成现有流程，不改核心导航 | 低–中 | 与扫描/选择/风险/恢复状态一致；E2E 覆盖；不改变清理安全链 |
| **后置** | B 类宿主清理代理/注册表 broker；Capability Broker 运行时强制；Cleaner Engine/ActionPlan 重写；插件市场/版本升级回滚；完整 OS 隔离生产化 | 高；依赖 OS 隔离与威胁模型决策 | 需独立设计评审与迭代，不纳入本轮 |

## 6. PDF 未充分覆盖的风险

1. **兼容性迁移**：权限字段、`ActionPlan`、风险枚举、核心导航的任何改动都会牵动 v2 插件规范、AI 提示词/工坊 schema、SDK、外部插件与既有 1180 用例；PDF 没有给出迁移/兼容/回滚方案。
2. **测试运行器执行不可信代码的安全边界**：没有 OS 隔离时，测试器必须明确"临时目录+夹具+只读/dry-run+不能写真实目录"；"运行测试通过"不能表述为"安全认证"；worker 仍可读真实文件。
3. **插件中心需求蔓延**：升级/降级/回滚/依赖可视化/本地开发模式接近插件市场基础设施；与"签名包/市场近期不做"的既定边界需区分清楚。
4. **公开仓库呈现（已处理）**：初稿依据旧 ref 认为公开页是 v0.6.17；真实远端已是 v0.20.2。保持每次发布同步 `main`/标签即可避免回退。
5. **论文/答辩证据链**：现有测试、缺陷、事实表、发布说明与 E2E 是论文素材；大规模重构会消耗时间并降低可复现证据的稳定性。任何改造都应每轮保持测试/typecheck/build/E2E、文档/facts/版本/标签/源码包同步（沿用既有发布流程）。
6. **外部 AI 评审的输入质量**：给外部模型的仓库链接/快照决定其结论；建议后续提供当前 zip 或明确 commit，避免又基于旧 GitHub 给建议。

## 7. 概念映射：PDF 术语 → 现有实现与真实缺口

| PDF 概念 | 现有实现/对应 | 真实缺口 | 建议 |
| --- | --- | --- | --- |
| PluginManager 生命周期/依赖图/健康 | Cordis fiber + `PluginManagerService`（启停/配置热重载/任务/UI 注册）；worker 任务显式 `pluginId` | 内置插件 `record.taskIds` 仍用集合差；无统一健康重启/依赖可视化 | 增量补显式归属、健康/重启、卸载回收；不自建第二套生命周期 |
| Capability Broker | manifest `permissions` + 静态契约 + worker 服务子集 + pathPolicy/executor/隔离区 + 安装确认 | 无 OS 强制；权限粒度较粗；无统一审阅/审计视图 | 先映射权限词汇用于审阅/审计；运行时强制随 OS 隔离 |
| Cleaner Engine → ActionPlan | scan/覆盖证据 + 七步补偿链 + 票据 + 执行器 + 隔离区/撤销/历史；`CleanItem.kind` 支持 registry/entry | 缺统一"维护计划预览/授权摘要"只读模型 | 只读 ActionPlan 预览；不重写引擎 |
| Plugin Test Runner | `pnpm plugin:test` 静态检查/暂存；`scripts/ai-deep-test.ts` 真实链路手工验证 28/28 | 缺通用自动运行测试器与报告/修复闭环 | 泛化 deep-test；夹具+临时数据目录+worker；不 mock 整个 Windows |
| AI Gateway | `@cordclean/plugin-ai` 共享适配 + 模型发现/合并 + usage/重试/取消/预算/解析/egress；独立配置/提示词 | 缺持久化项目工作区、运行日志→修复闭环 | 复用现有适配；补工作区/repair loop |
| 插件中心 | `PluginsView` 列表/启停/配置 JSON/安装卸载/事务；`client.nav` 页面入口 | 缺详情/日志/版本升级/依赖可视化/市场 | 先补本地详情/日志；市场后置 |
| OS 隔离生产化 | v0.20.0 spike（独立子进程+Job+受限令牌/Low IL/ACL 写边界，写/删边界+kill-on-close 实测，读/网络/Node 子进程开放，`cmd.exe` 失败；未接入生产） | 生产化未开始；用户 2026-12-15 选择"暂不决定"，待设计评审 | 单独 spike→设计评审→实现；不承诺 OS 沙箱 |

## 8. 推荐下一步 & 待决策

1. ~~公开仓库同步~~：**已完成（2026-12-18）**——真实远端已是 v0.20.2；本次已合并本地历史、追加设计评审并推送 `main` 与 14 个缺失标签（见 §1）。
2. **A 类试点**：是否先做 `shortcuts`（或 `large-files`）的 Worker-first 迁移？需接受"可信内置 worker 包随应用发布、不可用户卸载、`CORDCLEAN_BUILTIN_WORKER=0` 回滚"。
3. **AI 工坊运行测试器 MVP**：是否先泛化 `ai-deep-test.ts` 并接入日志驱动修复？范围限定 cleaner/widget/active 的临时目录+夹具测试，注册表/桌面后置。
4. **UI 增量**：是否做清理前"维护计划预览/恢复摘要"（不改核心导航）？
5. **后置项**：B 类宿主清理代理、Capability Broker 运行时强制、统一引擎重写、插件市场 UI、OS 隔离生产化——等待独立设计评审与明确的威胁模型/时间预算。

> 本文只记录评审意见；是否采纳、采用哪个优先级由项目负责人决定。PDF 原文是外部 AI（ChatGPT gpt-6-t-mini）生成的产品建议，配图来自 Obsidian/VS Code/Yandex/AppVero/Dribbble，不是 CordClean 当前界面；引用时请注明来源与基线差异。

## 9. 证据与参考

- 初稿记录（2026-12-18 23:00）：本地 `main` @ `4c72ede`，本地旧 ref `origin/main` = `f996200`；该 ref 过期。真实远端核对（`git ls-remote --heads origin` / GitHub API）：`main` = `0519255`，README `0.20.2`；共同祖先 `f996200` 后两条分叉历史（远端 33 / 本地 23）。
- 同步后（2026-12-18）：`origin/main` 与本地 `main` 已合并并推送（合并提交 `4e43fac` + 文档提交）；`git rev-list --left-right --count origin/main main` = `0 0`；`origin/main:README.md` 与 `package.json` 为 `0.20.2`。
- 当前事实表与基线：[project-facts.md](project-facts.md)、[current-baseline.md](current-baseline.md)、[README.md](../README.md)。
- 内置插件评估：[builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)。
- AI 双插件深度测试：[verification/ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)；接口策略：[ai-model-compatibility.md](ai-model-compatibility.md)。
- Worker-first 与 OS spike：[native-worker-runtime.md](native-worker-runtime.md)、[os-isolation-spike.md](os-isolation-spike.md)。
- 评审对象：DSH 附件《项目设计建议.pdf》（15 页，sha256 `e8a45a8a527ab59276814ac3330e8d28ea00188b47b0395b9635216ea7815691`，原文只读未修改）。
