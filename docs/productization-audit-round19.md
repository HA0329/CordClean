# 第十九轮：产品化总审计与基线重整

## 本轮目标

从第十八轮完整源码出发，按实用性、产品完整性、插件化、工程维护性、验证与发布能力重新建立项目基线。本轮不新增清理插件，不把静态审阅包装成 Windows 实机验收。

## 一、审计基线与可复现事实

- 项目版本：`0.6.15`（根 `package.json`）。
- 内置插件目录：12 个；本轮核对了每个 `packages/plugins/<id>/package.json`、插件入口版本和 `packages/core/src/manifest.ts`。
- `tests/` 当前有 118 个 `*.test.ts` 文件（本轮文件系统统计）。
- `docs/project-facts.json` 仍生成于 `2026-11-30`，记录 107 个测试文件 / 946 个用例；它是过期快照，不能作为当前统计。
- `docs/benchmark.md` 的实测数据来自 `0.6.10` / commit `08507de` / `2026-11-23`，不能代表 `0.6.15` 性能。
- 当前工作环境未安装 `node_modules`，因此本轮不能运行 Vitest 收集、完整类型检查、UI/桌面构建或基准测试。

## 二、本轮确认并修复的一致性问题

### 1. 内置插件版本清单漂移

修复前有 6 个插件的 core manifest 版本落后于 package/runtime：

| 插件 | package/runtime | manifest（修复前） | manifest（修复后） |
|---|---:|---:|---:|
| scheduler | 2.2.0 | 1.0.0 | 2.2.0 |
| recycle | 1.2.0 | 1.0.0 | 1.2.0 |
| registry | 1.1.0 | 1.0.0 | 1.1.0 |
| startup | 1.2.0 | 1.0.0 | 1.2.0 |
| ai-workshop | 2.0.0 | 1.0.0 | 2.0.0 |
| ai | 2.0.0 | 1.0.0 | 2.0.0 |

新增 `pnpm product:baseline:check`，静态核对插件目录、manifest、package.json 与入口运行时版本，防止后续再次漂移。

### 2. 文档数字过期

README、test-plan、architecture 中不再把 107/946 写成当前事实，统一引导到由 `pnpm facts` 重新生成的项目事实表。由于依赖未安装，本轮没有伪造新的 Vitest 用例总数，也没有覆盖 `project-facts.json` 的生成元数据。

### 3. 基准版本口径错误

`docs/benchmark.md` 明确标记为 0.6.10 的历史快照；必须在当前 0.6.15 环境重新运行 `pnpm bench` 才能形成当前性能结论。

### 4. 插件化文档承诺过度

修正文档中“新增插件无需修改内核任何代码”的绝对表述。当前业务实现解耦，但内置插件仍需在 `packages/core/src/manifest.ts` 登记动态 import，并更新 workspace 依赖。真正的动态发现尚未实现。

### 5. 插件开发模板依赖版本过时

将插件开发规范中的 schemastery 示例依赖从 `^3.17.2` 更新为与当前 workspace 一致的 `^3.18.0`。

## 三、产品能力矩阵与审计结论

| 领域 | 当前源码证据 | 产品判断 | 优先级 |
|---|---|---|---|
| 规则清理 | rule-pack 规则 JSON 驱动，扫描任务由插件注册 | 是核心日常价值；先治理命中率、重复目标、误报和维护频率，不盲目扩规则 | P1 |
| 回收站 | recycle 插件处理 Windows 回收站数据 | 有明确价值；应补充真实多卷、权限、SID、损坏配对和恢复场景验收 | P1 |
| 大文件/重复文件/空目录 | 独立磁盘分析插件 | 形成“发现-解释-选择-安全处理”链条；需要防止结果过期及重复计算 | P1 |
| 残留项/注册表 | leftovers 与 registry 分离；均有专用识别/备份逻辑 | 职责相邻但不可直接合并：残留识别是跨注册表与文件系统的应用关联分析，registry 是注册表专项规则；应共享证据模型而非合并插件 | P2 |
| 启动项/快捷方式 | startup 与 shortcuts 分离 | 两者都涉及启动体验但对象模型不同；保持独立，统一呈现和操作审计 | P2 |
| 定时扫描 | scheduler 只扫描并通知，不后台自动删除 | 定位合理；应补充通知送达、系统休眠/重启后的调度语义 | P2 |
| AI 顾问/工坊 | ai 与 ai-workshop 独立插件 | 职责应继续分离：顾问只提供建议，工坊生成插件草稿；AI 不能授予删除或插件执行权限 | P2 |
| 恢复与审计 | core 有 quarantine/history/undo 等服务 | 必须形成独立恢复中心；隔离恢复、Windows 回收站恢复、注册表备份恢复和永久删除不能混称撤销 | P1 |
| 文件占用 | 有 in-use 预检与 Restart Manager 设计文档 | 设计文档不等于实现；`unknown` 不得按 `clear` 处理，需原生 provider 与 Windows 验收 | P1 |
| 外部插件 | v2 包、原生 Cordis 加载、旧 worker 路径 | 原生插件拥有宿主 Node 权限；Worker 仅故障隔离，不是安全沙箱；不能把声明式权限宣传为 OS 强制隔离 | P0 |
| 安装/升级 | package-release.mjs 生成源码目录；CI 有 release workflow | 尚未证明具备普通用户安装器、签名、自动更新、数据迁移和回滚的完整交付闭环 | P2 |

## 四、架构风险与未来方向

1. **插件发现仍是静态装配。** `core/manifest.ts` 与 workspace 依赖是新增内置插件时的登记点。短期先做生成式 manifest（从插件 package 元数据生成），后续再评估运行时发现；不要直接改成任意目录自动执行。
2. **权限声明不是隔离。** 原生 Cordis 插件及其 npm 依赖在宿主权限下执行。外部插件平台升级必须先建立宿主 RPC 能力代理，再考虑独立进程、受限令牌/AppContainer、资源限制和签名信任。
3. **UI 与 RPC 领域文件偏集中。** `CleanView.vue`、`AiWorkshopView.vue`、`AiView.vue`、`SettingsView.vue` 等大文件适合按领域渐进拆分；`api.ts` 应按 RPC 域拆分。不得一次性大重构。
4. **扫描结果快照与授权需分离。** 历史报告可持久化用于比较，但旧报告不能在重启后自动成为可执行删除授权；执行必须重新校验目标身份、任务授权和当前状态。
5. **恢复能力应有明确状态机。** 每项操作记录 planned / in-progress / quarantined / restored / partially-restored / failed / permanently-deleted 等可解释状态，区分可恢复性。
6. **真实 Windows 验收是发布门槛。** 模拟文件系统测试不能替代 Restart Manager、注册表、回收站、权限提升、DPI 与 Electron 外壳的 Windows 实测。

## 五、下一阶段实施顺序

### P0：安全信任边界
- 外部插件权限声明与实际执行限制的差距必须在 UI、文档和安装确认中明确。
- 不把 worker_threads、iframe、BrowserWindow 或静态扫描称为安全沙箱。
- 建立受限插件 RPC API 与 OS 隔离原型，完成威胁模型和逃逸测试后才允许扩展插件生态。

### P1：用户核心闭环
- 系统体检/清理中心：把磁盘空间、隐私、维护问题分开展示，按收益、风险、可信度排序。
- 恢复中心：文件隔离恢复、注册表备份恢复、冲突处理、恢复校验和失败重试。
- Windows 文件占用 provider：busy / clear / unknown 三态，unknown fail-closed。
- 真实用户场景：普通用户、管理员、开发者、游戏/影音四类环境的扫描命中、错误、耗时、收益和恢复记录。

### P2：可维护性与交付
- 从插件元数据生成 manifest 与版本一致性门禁。
- RPC/UI 按领域渐进拆分并补组件级测试。
- Windows 安装器、代码签名、升级、配置迁移、卸载与回滚。
- 插件 SDK、模板、测试/调试工具；AI 工坊迁移到同一 SDK 后再考虑插件目录/市场。

## 六、验证记录

本轮静态验证项目：
- `node scripts/check-product-baseline.mjs`
- `node scripts/check-docs.mjs`
- `node scripts/check-ui-layout.mjs`
- 插件入口版本与 package/manifest 的交叉核对
- ZIP 完整性检查

未执行项目：
- `pnpm install --frozen-lockfile`
- `pnpm facts`（需要依赖与运行时插件装配）
- `pnpm test` / Vitest list
- `pnpm typecheck` / `pnpm typecheck:ui`
- `pnpm build` / Electron E2E
- `pnpm bench`
- Windows 真实清理、恢复、Restart Manager 与安装升级验收

这些未执行项不能被解释为通过。
