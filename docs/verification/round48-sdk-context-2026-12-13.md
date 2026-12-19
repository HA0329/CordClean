# 第48轮 SDK 工程上下文系统：实现与验证记录（2026-12-13）

## 1. 结论

48.1–48.7 已在 round47 候选源码上落地：

- SDK 事实由 TypeScript Compiler API/TypeChecker 从真实源码生成，不再由手写知识或模型猜测；
- 生成物可追溯、可重复、可被 CI 检查漂移；
- 项目基线可比较 API/RPC/Manifest/权限/执行契约/知识索引六类变化；
- 五态工程上下文检查由可信代码计算，关键缺失/冲突/过期 fail-closed；
- AI 插件工坊的计划生成、代码生成、批准计划回传、定点修复入口均强制检查，前端不能绕过；
- 扩充到 CleanItem、TaskDefinition、Manifest、权限、RPC 和 UI 契约。

本轮**没有发布、没有修改项目版本号、没有真实 AI Key 联调**；原生 Windows Addon 仍因本机缺少 MSVC Build Tools 不可用。

## 2. 实现产物

| 产物 | 路径 |
| --- | --- |
| 白名单 | `scripts/sdk/whitelist.ts` |
| 生成器/CLI | `scripts/sdk/generate.ts`、`scripts/sdk/cli.ts` |
| SDK 类型声明 | `sdk/generated/sdk.d.ts` |
| JSON Schema | `sdk/generated/schema.json` |
| 知识分块 | `sdk/generated/knowledge.json` |
| 项目基线 | `sdk/generated/baseline.json` |
| 生成元数据 | `sdk/generated/meta.json`（时间戳，不入内容哈希） |
| 运行时 bundle | `packages/shared/src/sdk-generated.ts` |
| 契约/五态/比较器 | `packages/shared/src/sdk-context.ts` |
| 人工安全语义 | `packages/shared/src/sdk-manual-safety.ts` |
| 工坊接入 | `packages/plugins/ai-workshop/src/index.ts`、RPC/UI |
| CI | `.github/workflows/ci.yml` |

命令：

```powershell
pnpm sdk:generate
pnpm sdk:check
pnpm test:sdk
```

## 3. 各阶段落地

### 48.1 SDK 生成器

- 使用项目锁定的 TypeScript 5.9.3 Compiler API + TypeChecker，建立真实 `tsconfig` Program；
- 只生成显式白名单符号；白名单外导出不会泄漏到知识库；
- 生成 `.d.ts` 类型闭包、JSON Schema、知识分块、项目基线；
- 每个分块记录 `sourcePath/sourceHash/sdkVersion/schemaVersion/fields/relatedSymbols`；
- 同源码重复生成内容字节一致；`generatedAt` 只进入 `meta.json`；
- `sdk:check` 只比较、不写文件；发现有测试验证漂移不会被自动修复。

### 48.2 首批扫描接口与人工安全语义

- 提取 `TaskScanContext`、`ScanCoverage`、`ScanCompleteness`；
- 人工维护扫描安全规则：覆盖证据不是删除授权、完整性不能只看布尔值、不完整扫描阻断自动清理、插件不是沙箱、权限最小化；
- 生成器不覆盖人工规则；人工规则引用不存在的符号会触发 `conflict`。

### 48.3 基线与差异比较

`compareSdkBaselines()` 输出结构化差异：

- 类型：新增/删除/签名变化；签名不变但源码哈希变化 → `source-changed` 中风险；
- RPC：参数/返回签名变化，高风险方法需人工审核；
- Manifest：字段新增/删除/必填变化；
- 权限：新增权限高风险；
- 执行契约：`CleanerLike/ExecutorLike/CompensateLike/PathPolicyLike` 变化高风险；
- 知识索引：知识哈希变化 → `knowledge-stale`。

### 48.4 五态检查

`checkSdkContext()` 输入当前 bundle、人工安全规则、实际源码哈希和项目版本，输出：

`complete / partial / stale / conflict / insufficient`，并保留 `issues/missing/conflicts/staleItems/restrictedScope/blockedCapabilities/canGenerate`。

规则：

1. 安全契约冲突优先 `conflict`；
2. 关键主题/符号缺失 `insufficient`；
3. 源码哈希或项目版本过期 `stale`；
4. 非关键 UI 知识缺失 `partial`（仅受限生成）；
5. 所有必要条件齐全才 `complete`。

`complete` 不等于删除/安装授权；执行链仍走原有补偿链、执行前复核、隔离/回收站和审计。

### 48.5 工坊强制接入

- `AiWorkshopService.contextCheck()` 返回可信报告；
- `draftPlugin/planPlugin/repairFile` 在请求 AI 前 fail-closed；
- 已批准计划回传入口重新检查，不能伪造计划绕过；
- 上下文报告进入计划/代码生成提示词；
- 新增 RPC `ai/workshop/context-check`；
- UI 增加“检查工程上下文”按钮和状态卡，展示状态、SDK 版本、规则版本、必备主题、受限/阻断范围和问题列表；
- 原有 API Key、人工计划审批、安装前校验、静态安全扫描、宿主安装复核全部保留。

### 48.6 CI 与回归

CI 新增：

```text
SDK generation drift check       pnpm sdk:check
SDK infrastructure regression    pnpm test:sdk
```

测试覆盖生成稳定性、白名单、源码哈希、漂移检测、六类差异风险、五态、问题列表保留、工坊 RPC/后端阻断/批准计划与定点修复绕过、上下文通过后仍要求 API Key。

### 48.7 扩展覆盖

白名单最终包含 10 个公开契约：

`TaskScanContext`、`ScanCoverage`、`ScanCompleteness`、`CleanItem`、`TaskDefinition`、`TaskDescriptor`、`PluginManifest`、`PluginPermissions`、`PluginUiContributions`、`ApiMap`。

基线包含 82 个 RPC 方法、Manifest 字段和权限声明、4 个执行契约。

## 4. 验证结果

| 命令 | 结果 |
| --- | --- |
| `pnpm sdk:check` | 通过：10 知识分块 / 10 公开类型 / 82 RPC / TS 5.9.3 |
| `pnpm test:sdk` | **4 文件 / 23 用例通过**（含生成器 8 用例） |
| `pnpm test` | **125 文件 / 1089 通过 / 5 跳过**（生成器测试独立运行，合计 126 文件 / 1097 用例） |
| `pnpm typecheck` | 通过 |
| `pnpm typecheck:ui` | 通过 |
| `pnpm build` | UI + Electron 主进程/preload 通过 |
| `pnpm docs:check` | 通过（12 插件 / 38 任务 / 82 RPC / 126 文件 / 1097 用例 / 395 规则） |
| Electron E2E | 7 页面正常；真实 IPC 下工程上下文检查返回 `complete`；无 JS 异常 |

Electron E2E 上下文结果：

```text
工程上下文：complete
sdk-0210b3250080ddd9
规则 round48.7
项目 0.6.15
必备主题：clean-item、manifest、rpc、scan、task
```

证据：

- [sdk-check.log](evidence/round48/sdk-check.log)
- [test-sdk.log](evidence/round48/test-sdk.log)
- [test-full.log](evidence/round48/test-full.log)
- [electron-e2e.log](evidence/round48/electron-e2e.log)
- [ui-workshop-context.png](evidence/round48/ui-workshop-context.png)

## 5. 安全边界与限制

- 生成器证明类型/源码字节/引用关系，不证明代码安全、权限被 OS 强制或 AI 理解安全语义；
- 人工安全规则必须持续维护，不能被生成器覆盖；
- 上下文 `complete` 不是删除/安装授权；原有审批、安装校验、执行前复核仍必须保留；
- 原生 Cordis 插件/Worker 不是安全沙箱；
- 本机未安装 Visual Studio C++ Build Tools，Windows 原生句柄删除 Addon 不可用，相关 5 个用例按设计跳过；
- 未提供真实 AI Key；AI 生成/取消等由 mock/单元测试覆盖，未声称真实模型已验证；
- 生成器测试因同步 TypeScript Program 开销单独运行，CI 必须同时执行 `sdk:check` 和 `test:sdk`，不能只用全量 `pnpm test` 替代。
