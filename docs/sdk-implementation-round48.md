# 第48轮实现：源码依据的 SDK 工程上下文系统

> 状态：48.1–48.7 已落地代码、生成物与回归测试；本轮不发布、不修改项目版本号。
>
> **版本说明（v0.11.0）**：本文的 10 个公开类型 / 126 文件 / 1097 用例是第 48 轮发布时的历史快照；第 49 轮已扩展到 **45 个公开类型 / 45 个知识分块**，v0.8.0 随票据账本重新生成基线（`consume()` 新增 `ledger-unavailable`），v0.9.0～v0.11.0 未改动公开契约（v0.10.0 重生成后 `sdk:check` 通过）。当前事实为 **134 个测试文件 / 1137 个用例**（见 [项目事实表](project-facts.md) 与 [第49轮工程加固](engineering-hardening-round49.md)）。
>
> 设计原文见 [sdk-auto-generation-design-round48.md](sdk-auto-generation-design-round48.md)。

## 1. 产物与命令

| 产物 | 路径 | 说明 |
| --- | --- | --- |
| SDK 声明 | `sdk/generated/sdk.d.ts` | TypeChecker 提取的公开类型闭包 |
| JSON Schema | `sdk/generated/schema.json` | 参数/上下文结构校验用 |
| 知识分块 | `sdk/generated/knowledge.json` | 可检索的接口事实，不含人工安全解释 |
| 项目基线 | `sdk/generated/baseline.json` | 类型、RPC、Manifest、权限、执行契约、知识哈希 |
| 生成元数据 | `sdk/generated/meta.json` | generatedAt、TS/生成器版本、源码文件哈希；不参与内容哈希 |
| 运行时 bundle | `packages/shared/src/sdk-generated.ts` | AI 工坊/检查器直接消费的生成事实 |

```powershell
pnpm sdk:generate   # 从当前源码写生成物
pnpm sdk:check      # 只检查漂移；CI 使用，不自动改写
pnpm test:sdk       # 生成器/基线/五态/工坊闸门专项回归
```

## 2. 48.1 生成器

- 使用项目依赖实际锁定的 TypeScript（当前 5.9.3）Compiler API + TypeChecker；
- 建立项目 `tsconfig` Program，按名称解析导出符号，不使用正则扫描类型；
- 只生成 `scripts/sdk/whitelist.ts` 中显式登记的公共符号；`export` 不等于公开 SDK；
- 类型、字段、可选性、只读性、类型引用、源码路径、源码哈希均来自 TypeChecker/源码；
- JSON Schema 对对象、数组、联合、字面量、函数签名做保守生成；外部类型保留说明而不是展开；
- 类型声明文件会收集 shared 源码内的引用闭包，保证生成的 `.d.ts` 可读；
- 同一源码重复生成内容稳定；时间戳只写入 `meta.json`，不进入内容哈希；
- 未登记符号（例如 `CleanReport` 当前未公开）不会进入知识库；有测试防止回退。

## 3. 48.2 首批扫描接口与人工安全分层

机器生成：

- `TaskScanContext`
- `ScanCoverage`
- `ScanCompleteness`

每个知识分块包含 `sourcePath/sourceHash/sdkVersion/schemaVersion/symbol/fields/relatedSymbols`。

人工维护（不是生成物）：

- `packages/shared/src/sdk-manual-safety.ts`
- 规则包括：扫描覆盖不是删除授权、扫描上下文不能只凭布尔值理解、不完整扫描阻断自动清理、运行时插件不是沙箱、权限最小化；
- 人工规则只能引用生成符号，不能在生成器重写时被覆盖；
- 安全检查器会验证人工规则引用是否仍存在；人工规则引用了不存在的符号会判为 `conflict`。

## 4. 48.3 基线与差异比较

`packages/shared/src/sdk-context.ts` 的 `compareSdkBaselines()` 比较六类内容：

1. TypeScript API：新增 / 删除 / 签名变化；签名不变但源码哈希变化记为 `source-changed`（中风险）。
2. RPC：方法、参数签名、返回签名；`clean/scan/install/settings` 等高风险方法变化必须人工审核。
3. Plugin Manifest：字段新增/删除/必填变化。
4. 权限：`network/subprocess/services/fsRoots` 等声明变化；新增权限直接高风险。
5. 执行契约：`CleanerLike/ExecutorLike/CompensateLike/PathPolicyLike` 签名变化高风险。
6. 知识索引：知识哈希变化 → `knowledge-stale`，要求重新生成/核对引用。

风险分级：

- 低：兼容性新增；
- 中：源码哈希/非必需 Manifest 变化、知识索引变化；
- 高：删除、签名不兼容、权限扩大、执行契约变化；`requiresHumanReview=true`。

生成器不会自动批准高风险差异。CI 只运行 `sdk:check` 检查漂移，不修改生成物。

## 5. 48.4 五态检查与 fail-closed

入口：

```ts
checkSdkContext(input, SDK_BUNDLE, SDK_MANUAL_SAFETY, {
  observedSourceHashes,
  observedProjectVersion,
})
```

判定优先级：`conflict > insufficient > stale > partial > complete`。

- `conflict`：Bundle 结构错、人工安全规则引用不存在的主题/符号、知识 ID 重复；
- `insufficient`：任务所需主题/符号缺失（cleaner 需要 scan/clean-item/task/manifest/rpc 及对应符号）；
- `stale`：源码哈希变化、项目版本与基线不一致；
- `partial`：非关键 UI 知识缺失，只允许受限生成；清理执行关键上下文缺失不会被降级为 partial；
- `complete`：所有必要条件满足，但仍不等于删除/安装授权。

报告包含 `issues/missing/conflicts/staleItems/restrictedScope/blockedCapabilities/canGenerate`；问题列表不会被最终状态覆盖。

## 6. 48.5 AI 工坊强制接入

- `AiWorkshopService.contextCheck()`：可信代码计算，可供 RPC/UI；
- `draftPlugin()`、`planPlugin()`、`repairFile()` 在请求 AI 前调用 `enforceContext()`，阻断 `conflict/stale/insufficient` 与 `canGenerate=false`；
- 已批准计划回传入口会**重新检查**；不能靠前端禁用按钮或伪造 `approvedPlan` 绕过；
- 上下文状态写入计划/代码生成提示词，AI 只能使用已确认的当前契约；
- 原有 API Key、计划人工审批、安装前校验、静态安全扫描、宿主安装/执行复核全部保留；
- UI 增加“检查工程上下文”入口与状态卡，展示状态、SDK 版本、必备主题、受限/阻断范围和问题列表；
- RPC：`ai/workshop/context-check`。

## 7. 48.6 CI 与回归测试

CI 在 UI 构建、facts/docs 之后增加：

```text
SDK generation drift check       pnpm sdk:check
SDK infrastructure regression    pnpm test:sdk
```

`test:sdk` 覆盖：

- 同源码重复生成稳定、时间戳不影响内容；
- 白名单外符号不泄漏；
- sourceHash 与真实源码一致；
- 生成物漂移检测不自动改写；
- API/RPC/Manifest/权限/执行契约的风险分级；
- 五态状态、问题列表保留、fail-closed；
- 工坊 RPC 检查、后端入口阻断、批准计划/定点修复绕过防护；
- 上下文 complete 后仍保留 API Key/审批/安装校验。

## 8. 48.7 覆盖范围扩展

公开白名单已扩展到：

- 扫描：`TaskScanContext`、`ScanCoverage`、`ScanCompleteness`
- 清理项：`CleanItem`
- 任务：`TaskDefinition`、`TaskDescriptor`
- Manifest：`PluginManifest`、`PluginPermissions`
- UI：`PluginUiContributions`
- RPC：`ApiMap`（82 个方法，方法级参数/返回签名）

基线额外生成 Manifest 字段、权限声明和 4 个执行契约；RPC 方法级风险已分类。

## 9. 安全边界（不要夸大）

- SDK 生成器证明“类型/源码字节/引用关系”，不证明代码安全、权限被 OS 强制执行或 AI 理解安全语义；
- `complete` 不是删除/安装授权；执行仍走扫描、选择、补偿链、执行前复核、隔离/回收站、审计；
- AI 不能修改生成物来消除 CI 漂移；生成物更新必须由开发者运行 `sdk:generate` 并提交；
- 原生 Cordis 插件不是沙箱；Worker 也不是安全沙箱；
- 本机未安装 Visual Studio C++ Build Tools，原生 Windows Addon 未编译；原生相关用例按设计跳过，不能声称已验证；
- 本轮未提供真实 AI Key，未声称真实模型/真实网络已验证。

## 10. 本轮验收命令与结果

```powershell
pnpm sdk:check
pnpm test:sdk
pnpm typecheck
pnpm typecheck:ui
pnpm test
pnpm build
pnpm docs:check
```

已验证（2026-12-13，Windows 11 26100 / Node 24.22.1）：

| 项目 | 结果 |
| --- | --- |
| `pnpm sdk:check` | 通过：10 个知识分块 / 10 个公开类型 / 82 RPC / TypeScript 5.9.3 |
| `pnpm test:sdk` | 通过：4 个文件 / 23 用例（含生成器 8 用例） |
| `pnpm test` | 通过：125 个文件 / 1089 用例通过 / 5 平台跳过（生成器测试单独运行，合计 126 文件 / 1097 用例） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm build` | UI + Electron 主进程/preload 构建通过；原生 Addon 本机不可用 |
| `pnpm docs:check` | 通过（12 插件 / 38 任务 / 82 RPC / 126 文件 / 1097 用例 / 395 规则） |
| Electron E2E | 7 个页面正常；工程上下文检查在真实 Electron IPC 下返回 `complete`，无 JS 异常 |

说明：生成器测试会同步构建整个 TypeScript Program，单独放入 `pnpm test:sdk`，避免全量并行套件占用 worker 的 RPC 事件循环；CI 两个门禁都会执行。`pnpm test` 仍包含基线/五态/工坊闸门等快速用例。
