# 第四十七轮前（历史快照）：AI 插件工坊项目上下文更新

> **v0.33.0 提示**：本文是第 47 轮当时的迭代记录，文中的 asOf=round46、旧测试/规则计数与“旧 SDK 摘要”仅供历史对照。当前工程上下文已升级为自动派生 `PROJECT_BASELINE`，并补充了 v0.30–v0.32 的界面/展示元数据/slots/bundle patch 契约；最新状态请读 [ai-plugins-overview.md](ai-plugins-overview.md)、[ai-prompts.md](ai-prompts.md)、[current-baseline.md](current-baseline.md) 与 `packages/plugins/ai-workshop/src/contract.ts`。

## 审查结论

需要更新。此前工坊工程上下文快照为 Schema v3，知识索引主要覆盖 Manifest、UI、Cleaner、Settings/System、PluginManager 和 RPC 基础契约；对第四十三至第四十六轮建立的扫描完整性与覆盖证据契约没有专门知识片段。工坊的项目简报也没有向模型提供当前插件运行元数据，且没有明确要求新清理插件实现逐根覆盖报告。

## 本轮更新

### 1. 工程上下文 Schema v4

- 新增 `pluginFacts`：从运行时 `ctx.plugins.list()` 获取最多 40 个插件的 ID、名称、分类、来源、版本、状态、启用状态和任务数。
- 明确不采集插件配置、绝对路径、权限配置、错误堆栈或密钥。
- 新增 `scanContract`，向模型提供 `TaskScanContext` 的扫描覆盖方法、根状态和完整性状态。
- 新增 `projectBaseline`，标明上下文基于 round46，并说明已经完成的扫描覆盖工作和仍未完成的验证。

### 2. 新增扫描覆盖知识片段

`scan-coverage-contract` 以共享源码为依据，引用：

- `packages/shared/src/task.ts`：`TaskScanContext`、`reportRoot`、`markExcluded`、`markIncomplete` 等接口。
- `packages/shared/src/index.ts`：`ScanCoverage`、`ScanCompleteness`、`getScanCompleteness` 等类型和读取器。

检索扫描、覆盖率、权限、截断等需求时，模型可以按需获得这份契约摘要。

### 3. 强化生成提示词

清理插件生成规则新增要求：

- 每个声明根目录都要报告最终状态。
- 主动排除使用 `markExcluded`。
- 权限/IO/解析失败、未知范围、遍历上限和候选上限必须登记错误或未完成原因。
- 只有实际完整遍历结束才可报告 `scanned`。
- 不得静默吞错，也不得把已出现缺口的根重新报告为完整。
- `complete` 由宿主计算；插件自报覆盖证据不是全盘穷尽证明。

工程计划阶段也要求模型在清理插件计划中明确扫描覆盖证据和测试方案。

## 当前项目基线（asOf=round46）

- CordClean 是 Windows 专用、基于 Cordis 的插件化清理工具。
- 插件产物是原生 Cordis v2 多文件插件包；当前插件 API 版本为 2。
- 扫描任务完整性已统一为 `complete / partial / limited / cancelled`。
- 扫描根状态已统一为 `scanned / inaccessible / excluded / unsupported / incomplete`。
- 十个非 AI 内置扫描插件已逐步接入覆盖报告，外部插件 Worker 也传递覆盖证据。
- 定时自动清理通过 `getScanCompleteness()` 交叉核验；不完整或矛盾报告应 fail-closed。
- 覆盖证据仍依赖插件主动报告，不是宿主对文件系统穷尽范围的独立证明。
- 原生插件和 Worker 均不是操作系统安全沙箱。
- round46 记录的 Vitest 全量测试、完整类型检查、Electron 构建和 Windows 实机集成测试尚未完成；不得向模型宣称已验证。

## 仍然存在的上下文缺口

- 项目事实表 `docs/project-facts.md` 的快照生成时间为 2026-11-30；本源码包实际有 121 个 `tests/*.test.ts` 文件，而旧快照记载 107 个。规则数也存在口径差异：旧快照写 395 条，当前内置清单描述 catalog 271 + extra 130 = 401 条。应重新安装依赖并运行 `pnpm facts`，不要手工修改生成文件，也不要把旧数字作为当前实时统计。
- 当前工坊的 SDK 知识索引仍是人工维护的精简摘要，不是 AST 自动提取的完整 API 文档。
- `pluginFacts` 只反映运行时插件管理器当前可见的元数据；若插件管理器未就绪则省略，不猜测静态插件清单。
- 本轮更新让模型更了解扫描契约和当前工程状态，但不会扩大模型权限，也不会替代宿主校验、人工审阅、安装事务或 Windows 测试。

## 验证计划

- `tests/ai-workshop-contract.test.ts` 覆盖 Schema v4、插件元数据脱敏、扫描知识片段检索及提示词要求。
- 完整 Vitest、TypeScript 类型检查、Vue 检查和 Electron 构建需要在依赖安装环境运行。
