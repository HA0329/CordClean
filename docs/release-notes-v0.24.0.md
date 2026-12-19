# CordClean v0.24.0 发布说明

> 发布日期：2026-12-19 · 主题：**B 类注册表/备份宿主 broker 化 + 清理页“维护计划预览”**

## 一、B 类注册表/备份宿主 broker

- `packages/utils/src/proc.ts`：`reg`、`powershell` 与新增 `ensureBackupDir` 在可信内置 B 类 worker 中检测到 `globalThis.__cordcleanRegistryBroker` 时，改走 `hostCall('broker.*')` 到宿主执行；in-process/宿主机直接调用时保持原逻辑。
- `NativeWorkerProxyOptions.allowRegistryBroker`：仅信任清单 `workerRegistryBroker: true` 的 `startup`/`registry`/`leftovers` 开启；worker 脚本仅在该授权下注入桥；未授权 worker 无桥且 `systemCallForWorker` 拒绝 broker 方法。
- 宿主 `packages/core/src/domains/kernel/registry-broker.ts`：`callRegistryBroker(method,args)` 仅允许 `reg`（子命令 `query/export/delete/add`，参数数量/类型校验）、`powershell`（脚本长度 ≤120k、超时/缓冲上限）与 `backup.ensureDir`（宿主创建备份目录）；`.reg` 导出文件由宿主写入；日志/审计/错误沿用宿主侧。
- B 类插件备份目录创建改走 `ensureBackupDir`；`deleteInternal` 仍由宿主执行器代理；`runCommand`/计划任务等非注册表命令仍由可信内置插件 worker 执行——**broker 是可信代码的受控宿主代理，不是不可信注册表脚本/OS 沙箱**。

## 二、清理页“维护计划预览”

- `buildMaintenancePlanPreview()`（`packages/ui/src/views/clean-preflight.ts` 纯函数，UI-only 只读摘要）：从当前勾选 + `buildCleanPreflight` 派生：
  - 操作数、预计释放（扫描时估算）、涉及任务、处理方式；
  - 项目构成：文件/目录/注册表/其他；
  - 恢复性：回收站/隔离区可恢复 vs 永久删除不可恢复；
  - 风险：安全/谨慎/高风险计数；
  - 额外确认：永久删除、高风险、谨慎项、强制隔离、回收站回退、失效选择、扫描告警、仅预演。
- `CleanView.vue`：存在勾选时在清理结果下方显示 `维护计划预览` 卡片（`data-testid="maintenance-plan-preview"`，标注“只读 · 不执行”）；不执行操作、不改选择、不改核心导航/清理流程/内核校验；`scripts/e2e-ui.mjs` 在默认推荐选择后校验预览关键字段。
- `buildCleanPreflight` 口径保持；受保护项/失效选择不计入可执行计划。

## 三、验证与发布物

- `pnpm facts`：146 文件 / 1206 用例 / 83 RPC / 395 规则（通过）
- `tests/clean-preflight.test.ts` 5/5（+2 维护计划用例）；`tests/builtin-b-workers.test.ts` 5/5（清单/产物、B 生命周期、C 进程内、clean 桥、broker 校验：backup.ensureDir、非法 reg 子命令/空脚本/未知方法拒绝）
- 全量 vitest：**145 文件全部通过；1197 passed / 5 skipped（1202 执行）**；verify:checks / typecheck / typecheck:ui / build 通过；Electron E2E 通过（7 页面、扫描全链路、维护计划预览字段校验、0 JS 异常）
- 版本 **0.24.0**；提交/标签/源码包见最终交付；未推送远端
- 边界/限制：broker 只覆盖注册表与备份操作（非注册表子进程仍由可信 worker 直执行）；维护计划预览是 UI 估算，不保证实际释放空间；无新增 RPC（83）；C 类仍 trusted-core 进程内。
- 稳定性备注：全量 vitest 前两次各出现 1 个不同清理类用例失败（compensate / smart-partial-clean），单独运行均通过；第三次全量通过。看起来是并行 I/O 下环境抖动，与 broker/预览改动无直接关联，但已如实记录。
