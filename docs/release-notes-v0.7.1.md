# CordClean v0.7.1 发布说明

发布日期：2026-12-13

## 1. 本版定位

v0.7.1 是 v0.7.0 之后的工程加固补丁版本，主要内容为第49轮：内置插件清单自动生成、系统级故障注入框架、SDK 知识覆盖扩展，以及大型模块的首批渐进拆分。

本版**不新增清理任务、不改变插件包协议、不修改用户数据结构**。

## 2. 变更内容

### 2.1 内置插件清单自动生成

- 新增显式信任清单 `scripts/plugins/builtin-plugins.json`；
- 新增 `pnpm plugins:generate` / `pnpm plugins:check`；
- `packages/core/src/manifest.ts` 改为由信任清单 + 插件包/运行时版本生成；
- CI 增加插件清单漂移与版本一致性门禁；
- 目录扫描只用于发现未登记插件并报错，**不自动注册或执行**。

### 2.2 故障注入测试框架

- 新增测试专用 `FaultInjector`，通过真实边界对象注入故障，不在生产代码留测试后门；
- 覆盖十类系统级故障：清理崩溃、隔离区写入失败、磁盘不足、插件死循环/崩溃、票据重放、配置损坏、安装中断、文件替换、权限复核异常；
- 每个场景断言故障确实触发，并验证 fail-closed 或安全恢复。

### 2.3 SDK 知识覆盖扩展

- 公开白名单从 10 个符号扩展到 **45 个公开类型**；
- 覆盖路径策略、执行器、补偿/恢复、隔离区、插件生命周期/安装、事件/UI、错误码、Windows 原生能力和 AI 工坊计划；
- 人工安全规则升级到 `round49.3`，保持“机器生成事实 / 人工安全语义”分离；
- 修复 SDK 声明文件相对导入、字符串联合合成 iterator 字段导致的非确定性问题；
- `sdk:generate` / `sdk:check` 继续作为 CI 生成物门禁。

### 2.4 渐进拆分（首批）

- `packages/plugins/ai/src/service.ts` 拆出 `response.ts` / `draft.ts` / `service-context.ts`，公共 API 保持 re-export；
- `AiWorkshopView.vue` 抽出 `AiWorkshopContextCard.vue`、`AiWorkshopPlanDialog.vue`、`AiWorkshopRepairDialog.vue`、`AiWorkshopReadinessGuide.vue`、`AiWorkshopSettingsDrawer.vue`；
- `ai-workshop-view-model.ts` 拆出 `ai-workshop-common.ts` / `ai-workshop-history.ts` / `ai-workshop-validation.ts` / `ai-workshop-analysis.ts`（主文件约 428 行）；
- 继续按领域拆分 `CleanView`（任务选择组件）、`SettingsView`（5 个设置卡片）、`AiView`（接口设置卡片）、`HistoryView`（恢复总览组件）；
- 既有 view-model、AI 工坊和 AI 顾问测试继续通过。

## 3. 验证结果

- `pnpm plugins:check`：通过（12 插件版本/运行时/manifest 一致）；
- `pnpm test:plugins`：4 用例通过；
- `pnpm test:sdk`：4 文件 / 24 用例通过；
- `pnpm test`：127 文件 / 1104 通过 / 5 平台跳过；事实表合计 128 文件 / 1113 用例；
- `pnpm typecheck` / `pnpm typecheck:ui`：通过；
- `pnpm build`：UI + Electron 主进程/preload 通过；
- `pnpm docs:check`：通过；
- Electron E2E：7 页面正常，上下文检查返回 `complete`（规则 `round49.3`），无 JS 异常。

## 4. 兼容与升级

- 用户数据目录、配置文件、隔离区、历史记录格式不变，无需迁移；
- v2 插件包 Manifest 协议不变；SDK 类型覆盖为新增，不删除既有公开符号；
- 升级后需重新运行 `pnpm plugins:check`、`pnpm sdk:check`（CI 已执行）；
- 源码部署需同时更新 `sdk/generated/*`、`packages/shared/src/sdk-generated.ts` 和生成的 `packages/core/src/manifest.ts`。

## 5. 已知限制

- 本机无 Visual Studio C++ Build Tools，原生 Windows Addon 未编译，相关 5 个用例按设计跳过；
- 未提供真实 AI Key，未声称真实模型联调通过；
- 大型 View 只完成首批拆分，`CleanView.vue` / `SettingsView.vue` / `AiView.vue` / `HistoryView.vue` 的剩余拆分按行为回归测试逐步推进；
- SDK 覆盖扩大不改变权限模型；`complete` 仍不是删除/安装授权。

## 6. 相关文档

- [第49轮工程加固](engineering-hardening-round49.md)
- [第48轮 SDK 实现](sdk-implementation-round48.md)
- [更新日志](../CHANGELOG.md)
