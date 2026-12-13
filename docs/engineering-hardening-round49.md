# 第49轮：工程可维护性与故障韧性加固

> 基于 v0.7.0（第48轮 SDK 工程上下文）继续演进，不发布、不修改版本号。

## 49.1 内置插件清单自动生成

### 问题

`packages/core/src/manifest.ts` 同时承担“信任白名单、展示元数据、版本号、懒加载入口”四种职责；新增插件要手改内核装配文件，容易漏改版本或误加目录。

### 实现

- 新增人工信任清单：`scripts/plugins/builtin-plugins.json`
  - 只登记内置插件的 id、包名、展示名、描述、分类、默认启用状态；
  - 不在运行时扫描 `packages/plugins` 后自动执行任何目录。
- 新增生成器：`scripts/plugins/generate-builtin-manifest.ts`
  - 从信任清单 + 各插件 `package.json` + 入口 `version` 元数据生成 `packages/core/src/manifest.ts`；
  - 校验：重复 id、目录未登记、包名/版本/运行时版本不一致、未知分类、缺失入口；
  - 生成内容稳定（LF，无时间戳），只生成懒加载 `import()`；
  - `--check` 只比较，不写文件。
- 命令：
  ```powershell
  pnpm plugins:generate
  pnpm plugins:check
  pnpm test:plugins
  ```
- CI 在 SDK 门禁后增加 `pnpm plugins:check`；新增 `tests/builtin-manifest.test.ts` 覆盖生成一致性、版本校验、未登记目录拒绝、漂移检测不写回。

### 边界

新增**内置**插件仍需在信任清单显式登记（这是故意的信任控制）；但不再需要编辑内核 `manifest.ts`。目录扫描只用于发现“未登记目录并报错”，不会自动注册或执行。

## 49.2 系统级故障注入框架

### 实现

- 测试专用工具：`tests/helpers/fault-injection.ts`
  - `FaultInjector.fail(point, error, times)` / `delay(...)`；
  - `wrapAsync` / `wrapSync` 把故障点绑定到真实边界对象；
  - 触发计数可断言，`restoreAll()` 保证用例隔离；
  - 不在生产代码中留 `TEST_FAULT` 环境变量后门。
- 场景矩阵：`tests/fault-injection.test.ts` 覆盖 10 类：
  1. 清理中进程崩溃 → journal interrupted，不确定项不自动重放；
  2. 隔离区写入失败 → 原文件保留、失败计数；
  3. 磁盘空间不足 → 安全中止；
  4. 插件无限循环 → Worker 超时终止；
  5. 插件进程崩溃 → 宿主继续运行；
  6. 票据重复提交 → 重放拒绝、幂等；
  7. 用户配置损坏 → 备份后回退默认；
  8. 插件安装/升级中断 → staging 清理、不半安装；
  9. 文件被外部替换 → 执行前复核拒绝；
  10. 权限复核异常 → fail-closed、原文件保留。

### 使用约定

- 故障点使用业务语义命名，不从测试反向污染生产逻辑；
- 每个故障用例必须断言“故障确实触发”（`firedCount`）和“系统未越过安全边界”；
- 新增故障场景优先复用现有边界（执行器、隔离区、Worker、安装事务），避免为测试新增公开 API。

## 49.3 SDK 知识覆盖扩展

### 覆盖范围

白名单从 10 个符号扩展到 **45 个公开类型**，覆盖：

- 文件系统安全：`PathPolicyCheck`、`PathPolicyLike`
- 扫描/清理项：`ScanError`、`ScanRootStatus`、`ScanRootCoverage`、`TaskScanResult`、`ScanReport`、`CleanItemDraft`
- 执行器：`ExecutorLike`、`CleanOptions`、`CleanReport`、`CleanItemResult`、`CleanItemChildResult`、`CleanMode`
- 补偿与恢复：`CompensateLike`、`CleanAuditItem`
- 隔离区：`QuarantineLike`、`QuarantineSessionLike`、`QuarantineRecord`
- 插件生命周期/安装：`PluginManagerLike`、`PluginRuntimeInfo`、`PluginPackageReview`、`PluginPackageIssue`、`PluginManifestIssue`、`PluginCompatibilityContext`
- 事件与 UI：`UiContributionApi`、`PluginUiEvent`、`PluginNotifyEvent`
- 错误码：`RpcFailure`、`RpcError`、`RPC_ERRORS`
- Windows 原生：`NativeDeleteResult`、`WindowsNativeFsCapabilities`
- AI 工坊：`AiWorkshopEngineeringPlan`

生成物：45 个知识分块、45 个公开类型、82 个 RPC、16 个 Manifest 字段、4 个权限、4 个执行契约。

同时修复两个生成质量问题：

- 字符串联合类型内部的合成 iterator 属性（名称含随机 type id）不再进入知识字段，保证跨 Program 实例确定；
- `sdk.d.ts` 中声明源文件的 `import('./x.ts')` 重写为相对于 `sdk/generated/` 的路径，并纳入 `packages/utils` 的 Windows 原生类型闭包。

### 人工安全语义

`packages/shared/src/sdk-manual-safety.ts` 升级到 `round49.3`，新增：

- 路径策略只读，不能由插件/模型授予辖区；
- 删除必须经过执行器与一次性票据；
- 隔离区清单不能直接信任；
- 恢复核对不能变自动重放；
- 插件安装/升级/卸载必须人工审批；
- 原生能力可用不等于删除授权；
- 错误码不是继续操作的许可。

生成事实与人工安全规则继续分文件、分版本维护；扩大 SDK 覆盖不会让 AI 自动获得新的宿主权限。

## 49.4 渐进拆分大型文件（首批）

原则：先保留行为测试，再移动逻辑；原模块保留 re-export，避免调用方同时改动。

首批完成：

- `packages/plugins/ai/src/service.ts` 1518 行拆为：
  - `response.ts`：响应 JSON 解析、脱敏、建议规范化、规则评估、token 预算；
  - `draft.ts`：草稿清单修复、源码检查、插件类型/依赖解析、提示词；
  - `service.ts` 保留 `AiService` 编排与 `createAiService`，并 re-export 原公共 API。
- `packages/ui/src/views/AiWorkshopView.vue` 抽出首个独立组件：
  - `packages/ui/src/components/AiWorkshopContextCard.vue`
  - 只接收 `SdkContextCheckReport`，不再直接操作页面状态；原页面只负责组合。
- `packages/ui/src/views/ai-workshop-view-model.ts` 首批拆出：
  - `ai-workshop-validation.ts`：安装前校验摘要、危险 API 静态提示；
  - 原文件保留 re-export，现有 23 个 view-model 用例继续通过。
- 既有 AI 工坊、AI 顾问测试继续作为行为回归；类型检查通过。

### 后续拆分清单（不在本轮一次重写）

| 文件 | 下一刀 | 回归策略 |
| --- | --- | --- |
| `CleanView.vue` | 扫描结果、选择、预检/执行拆组件 | 现有 clean view-model / E2E 快照 |
| `SettingsView.vue` | 按设置领域拆 section 组件 | 设置模型与持久化测试 |
| `AiView.vue` | 分析输入、结果、状态拆组件 | AI view-model / 服务测试 |
| `HistoryView.vue` | 历史、隔离区、恢复拆组件 | history/quarantine 测试 |
| `ai-workshop-view-model.ts` | 已拆 validation；继续拆 common/workflow/history | 现有 23 个 view-model 用例逐函数迁移 |
| `ai/service.ts` | 继续拆 `AiService` 的请求/流式/评估编排 | 现有 AI 形态/超时/预算测试 |

## 验收

```powershell
pnpm plugins:check
pnpm test:plugins
pnpm test:sdk
pnpm typecheck
pnpm typecheck:ui
pnpm test
pnpm build
pnpm docs:check
```

已执行（Windows 11 / Node 24.22.1）：

| 项目 | 结果 |
| --- | --- |
| `pnpm plugins:check` | 通过：12 个内置插件，包版本/运行时版本/manifest 一致 |
| `pnpm test:plugins` | 4 个用例通过 |
| `pnpm test:sdk` | 4 文件 / 24 用例通过（生成器已缓存 Program，6 秒级） |
| `pnpm test` | 127 文件 / 1104 通过 / 5 平台跳过；合计事实表 128 文件 / 1113 用例 |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm build` | UI + Electron 主进程/preload 通过 |
| `pnpm docs:check` | 通过（12 插件 / 38 任务 / 82 RPC / 128 文件 / 1113 用例 / 395 规则） |
| Electron E2E | 7 页面正常；上下文卡片组件抽出后仍返回 `complete`（规则 `round49.3`），无 JS 异常 |
