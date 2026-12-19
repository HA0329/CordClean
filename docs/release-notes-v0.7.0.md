# CordClean v0.7.0 发布说明

发布日期：2026-12-13

## 1. 本版定位

v0.7.0 是在 round47 Windows Integration Candidate 基线上，完成第48轮“源码依据的 SDK 工程上下文系统”后的功能版本。

本版的核心变化不是增加一个清理插件，而是把 AI 插件工坊从“给模型一些 SDK 文档”升级为：

**真实源码 → SDK 自动提取 → 知识索引 → 项目基线差异 → 五态完整性检查 → 人工审批 → 代码生成 → 静态安全检查**

同时包含前几轮扫描覆盖证据、Windows 平台集成测试和实机清理链修复。

## 2. 新增与改进

### 2.1 第48轮：SDK 工程上下文系统

- 使用项目锁定的 TypeScript 5.9.3 Compiler API/TypeChecker，从真实源码生成 SDK 声明、JSON Schema、知识分块和项目基线。
- 显式公共 API 白名单；白名单外导出不会进入 SDK 知识。
- 产物包含 `sourcePath/sourceHash/sdkVersion/schemaVersion` 等来源元数据；同源码重复生成稳定，时间戳只进入 `meta.json`。
- 生成物与检查器统一按 LF 比较，兼容 Windows Git `autocrlf=true` 检出，避免跨工作区误报漂移。
- 新增命令：
  - `pnpm sdk:generate`
  - `pnpm sdk:check`
  - `pnpm test:sdk`
- 首批提取 `TaskScanContext`、`ScanCoverage`、`ScanCompleteness`，人工安全语义独立维护在 `packages/shared/src/sdk-manual-safety.ts`。
- 新增六类基线差异比较：类型、RPC、Manifest、权限、执行契约、知识索引；删除/签名不兼容/权限扩大/执行契约变化标记高风险并需要人工审核。
- 新增五态上下文检查：`complete / partial / stale / conflict / insufficient`；关键上下文缺失或冲突 fail-closed。
- AI 插件工坊在计划生成、代码生成、批准计划回传和定点修复入口强制检查；前端不能绕过。
- 新增 RPC `ai/workshop/context-check` 和工坊“工程上下文”状态卡。
- 覆盖扩展到 `CleanItem`、`TaskDefinition`、`TaskDescriptor`、`PluginManifest`、`PluginPermissions`、`PluginUiContributions`、`ApiMap`（82 个 RPC）。

### 2.2 扫描覆盖与 Windows 集成

- 扫描覆盖契约、根状态、排除/不可访问/未完成证据接入规则包、应用残留、注册表、启动项、快捷方式、回收站和外部 Worker。
- 完整性读取器交叉核验任务状态、错误、取消、截断和覆盖证据；旧报告 fail-closed。
- 新增 Windows 平台集成测试：SID、PowerShell UTF-8、计划任务只读查询、HKCU-only 注册表、ACL 拒绝访问。
- 新增原生文件句柄删除适配层与测试；本机无 MSVC 时明确显示不可用。

### 2.3 清理链路与实机修复

- 修复补偿链双次 `lstat` 的 mtime 精度误判，避免 Windows 上所有文件被误判为“混合快照”。
- 修复非递归目录删除使用 `fs.rm(...recursive:false)` 导致空目录 EISDIR。
- 智能部分清理不再把“保留非空目录”计为删除失败。
- Restart Manager 查询改为临时 JSON 文件 + 批量查询，避免长路径 base64 触发 PowerShell/AMSI `AccessViolationException`，并显著缩短大目录清理时间。
- `forceQuarantine` 时清理报告/审计正确显示 `quarantine`，不再显示 `recycle`。
- 清理审计、历史、恢复列表、撤销状态接口完成实机验证。

### 2.4 AI 工坊与 UI

- AI 上下文预算支持长上下文，不再按单行 500 字符硬截断。
- 取消底层采集错误统一映射为 `CANCELLED`。
- 工坊提示词补齐“能力与证据边界”“不可信数据”“静态检查不等于沙箱”等安全基线。
- 双栏 Diff 修正空文件/替换行顺序。
- 修复历史页未定义图标和 Electron E2E 概览标题选择器。

## 3. 验证结果

- `pnpm typecheck` / `pnpm typecheck:ui`：通过。
- `pnpm test`：125 个测试文件 / 1089 用例通过 / 5 平台跳过；生成器专项独立运行后合计 126 文件 / 1097 用例。
- `pnpm test:sdk`：4 文件 / 23 用例通过。
- `pnpm sdk:check`：10 个知识分块 / 10 个公开类型 / 82 RPC / TypeScript 5.9.3。
- `pnpm docs:check`：通过（12 插件 / 38 任务 / 82 RPC / 126 文件 / 1097 用例 / 395 规则）。
- `pnpm build`：UI + Electron 主进程/preload 通过。
- Electron E2E：7 页面渲染正常；真实 IPC 下工程上下文检查返回 `complete`；扫描全链路无 JS 异常。
- round47 候选实机 RPC：16/16 通过（普通用户、隔离数据目录、临时 fixture 清理→隔离→恢复）。

## 4. 兼容与升级

- 数据目录、设置结构保持兼容；无需迁移。
- 插件包 API 仍为 v2，现有插件 Manifest 不需要修改。
- 新增 RPC 方法 `ai/workshop/context-check`；旧界面忽略不会影响原有生成流程。
- 新增生成物：`sdk/generated/*` 与 `packages/shared/src/sdk-generated.ts`。升级/部署时必须同时更新；CI 通过 `pnpm sdk:check` 防止漂移。
- 源码运行需 Node.js 22+ 与 pnpm 12.14.0。
- 原生 Windows Addon 仍为可选；没有构建产物时使用原有 Node 路径删除，并明确显示 `native-addon-unavailable`。

## 5. 已知限制

- 本机无 Visual Studio C++ Build Tools，原生句柄/硬链接/junction 的 5 个用例按设计跳过，未声称已验证。
- 当前验证在普通用户上下文完成；管理员专属路径未重复验证。
- 未提供真实 AI Key，未声称真实模型联调通过；AI 逻辑由 mock/单元测试覆盖。
- SDK 生成器证明类型/源码字节/引用关系，不证明代码安全、OS 权限强制或人工安全语义正确。
- `complete` 不是删除/安装授权；原有审批、安装校验、执行前复核和审计继续保留。

## 6. 发布产物

- 版本：`0.7.0`
- 更新日志：[CHANGELOG.md](../CHANGELOG.md)
- 实现说明：[docs/sdk-implementation-round48.md](sdk-implementation-round48.md)
- 验证记录：[docs/verification/round48-sdk-context-2026-12-13.md](verification/round48-sdk-context-2026-12-13.md)
- 源码包：由 `node scripts/package-release.mjs` 生成。
