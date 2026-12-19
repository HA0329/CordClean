# CordClean v0.24.1 发布说明

> 发布日期：2026-12-19 · 主题：**AI 提示词与全局文档事实同步**（无运行时逻辑变更、无新 RPC）

## 一、更新内容

- **AI 提示词源文件同步**：`packages/shared/src/ai-workshop.ts`、`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai-workshop/src/contract.ts` 中所有涉及内置插件的边界更新为当前事实：
  - 8 个可信内置插件在 `worker_threads` 运行：A 类纯扫描 `shortcuts/large-files/duplicates/empty-dirs` + B 类 privileged `recycle/startup/registry/leftovers`；
  - B 类 custom clean 经宿主受控桥、`deleteInternal` 由宿主执行器代理、注册表读取/导出备份/删除与备份目录创建经宿主受控 broker（`broker.reg`/`broker.powershell`/`broker.backup.ensureDir`）；
  - C 类 `rule-pack/scheduler/ai/ai-workshop` 为 4 个 `trusted-core`，保持宿主进程内；不迁 worker 是架构决策——避免把 rules/evaluator/plugins/settings 写/AI/窗口等高权限服务暴露给 worker；
  - worker 仍不是 OS 沙箱。
  - 同步修正了项目基线 `focus` 中遗留的“desktop/integration 与内置插件保持进程内”旧表述。
- **全局文档同步**：
  - `README.md`：快速开始“当前新架构（v0.24.1 同步）”；当前版本与发布说明/验证记录索引；
  - `docs/current-baseline.md`：当前版本/标题/同步日期、能力矩阵行、边界清单、AI 提示词口径；保留 §13–§15 历史发布快照并新增 §16 本同步说明；
  - `docs/native-worker-runtime.md`：覆盖范围拆为 A/B worker + C trusted-core；修正回退（A/B 8 个）、clean 边界、broker 边界；新增 §7 B privileged worker/C 收口、§8 注册表/备份宿主 broker；
  - `docs/plugin-package-v2.md`：运行时范围、清理任务 `clean` 边界、验收表新增 7.3；
  - `docs/builtin-plugin-upgrade-assessment.md`：顶部落地进展更新至 v0.24.0（A/B 已迁、C 已收口、broker 已落地），阶段 2/3 标注历史/落地状态；
  - `docs/runtime-capability-guard.md`、`docs/ai-prompts.md`：当前边界同步，旧 v0.19 条目标注为历史口径。
- **生成物**：`pnpm plugins:generate`、`pnpm facts`、`pnpm sdk:generate` 后 `sdk/generated/*` 与 `packages/shared/src/sdk-generated.ts`、facts 快照同步；worker 产物不变（8 个 builtin-workers，尺寸不变）；版本号 **0.24.1**（root/apps/packages/kernel/测试 VERSION）。

## 二、验证

- `pnpm docs:check`、`pnpm verify:checks`、`pnpm typecheck`：通过；
- 相关定向测试：`ai-workshop-plugin` / `ai-workshop-context-check` / `ai-workshop-view-model` / `builtin-b-workers` 共 4 文件 / 41 用例通过；`verify:checks` 包含 SDK 4 文件 24 用例；
- 提示词/文档残留旧口径扫描：旧“内置插件保持进程内 / B 类 custom clean 经宿主受控桥）”等表述 0 命中；
- facts：12 插件 / 38 任务 / 83 RPC / 146 测试文件 / 1206 用例 / 395 规则；
- 本版本仅改提示词文本/文档/版本号与生成物，不改运行时/UI 逻辑；v0.24.0 的运行时、broker、预览与 E2E 验证见 [release-notes-v0.24.0.md](release-notes-v0.24.0.md) 与 [verification/maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md)。本版本仍建议运行全量回归（见验证记录）。

## 三、边界与兼容性

- 无新增 RPC（仍 83）；AI 顾问契约仍 v5、工坊上下文 schema 仍 6；存储格式、worker 协议、插件清单无结构变化；
- 仅文本层面的提示词事实同步，不改变生成/安装/运行/清理行为；不改变 A/B/C 信任域划分；
- 未推送远端；源码包见最终交付。
