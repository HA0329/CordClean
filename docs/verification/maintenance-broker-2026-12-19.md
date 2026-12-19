# B 类注册表/备份宿主 broker 与维护计划预览验证记录（2026-12-19 / v0.24.0）

## 1. 实现

- **worker 侧**：`packages/utils/src/proc.ts` 的 `reg`/`powershell`/`ensureBackupDir` 检测 `globalThis.__cordcleanRegistryBroker`（由 `NativeWorkerProxy` 仅在 `allowRegistryBroker=true` 时注入）→ `hostCall('broker.*')`；worker 不再本地执行注册表子进程/备份 mkdir。
- **宿主 broker**：`packages/core/src/domains/kernel/registry-broker.ts` `callRegistryBroker()`：`reg` 仅 `query/export/delete/add`，`powershell` 脚本 ≤120k，`backup.ensureDir` 在宿主 mkdir；超时/缓冲/参数校验；`systemCallForWorker` 对未授权 worker 拒绝 `broker.*`。`deleteInternal` 仍由独立宿主执行器代理；`runCommand`/schtasks 等非注册表子进程仍在 worker。
- **信任标记**：`scripts/plugins/builtin-plugins.json` 对 startup/registry/leftovers 登记 `workerRegistryBroker: true`；生成器校验并写入 `manifest.ts`（3 处）；`record.builtinWorker.allowRegistryBroker` 接入 `NativeWorkerProxy.create`。
- **备份操作**：startup/registry/leftovers 的备份目录创建改用 `ensureBackupDir()`（host broker）；`.reg` 导出仍由 reg broker 在宿主写文件。
- **维护计划预览**：`clean-preflight.ts` 新增 `buildMaintenancePlanPreview()`；`CleanView.vue` 新增只读卡片（`data-testid="maintenance-plan-preview"`）展示操作数/项目构成/预计释放（扫描时估算）/处理方式/涉及任务/恢复性/风险/额外确认/只读说明；不执行/不改选择；`scripts/e2e-ui.mjs` 校验关键字段。

## 2. 测试

- `tests/clean-preflight.test.ts`：**5/5 通过**（原 3 + 新增 2：三类项目/永久删除/高风险/失效选择额外确认；隔离模式可恢复 + dryRun 说明、受保护项不计入计划）。
- `tests/builtin-b-workers.test.ts`：**5/5 通过**（清单/产物/workerRegistryBroker 计数；B 类 active+worker 任务与禁用回收；backup.ensureDir/非法 reg 子命令/空脚本/未知方法拒绝；C 类 in-process；custom clean dry-run + deleteInternal 代理 + 未授权拒绝）。真实 startup/registry/leftovers 的注册表读取经宿主 broker 的完整链路由 Electron E2E 全量扫描覆盖（扫描全链路成功、0 JS 异常）。
- 全量 vitest：**145 文件全部通过；1197 passed / 5 skipped（1202 执行）**；前两次全量运行各出现 1 个不同清理类用例失败（compensate / smart-partial-clean），单独运行均通过，第三次全量通过；属并行 I/O 环境抖动，记录备查。
- `pnpm facts`：146 文件 / 1206 用例 / 83 RPC / 395 规则（通过）。

## 3. 构建与 E2E

| 项目 | 结果 |
| --- | --- |
| `pnpm plugins:check`（8 worker drift） | 通过（8 个产物与源码一致） |
| `pnpm verify:checks` / typecheck / typecheck:ui | 通过 |
| `pnpm build` | 通过；8 个 builtin-workers 复制到 `apps/desktop/dist/builtin-workers/` |
| 全量 vitest | **145 文件全部通过；1197 passed / 5 skipped（1202 执行）** |
| Electron E2E（含维护计划预览字段） | 通过：7 页面、扫描全链路、维护计划预览字段（操作数/预计释放/恢复性等）校验通过、项目版本 0.24.0、0 JS 异常 |
| 版本/标签/源码包 | 版本 **0.24.0**；提交/标签/源码包见最终交付 |

## 4. 边界

broker 是可信内置 B 类代码的宿主受控代理，不是不可信注册表脚本沙箱；非注册表子进程（如 schtasks）仍由可信插件 worker 直接执行；worker_threads 非 OS 沙箱。维护计划预览为 UI-only 扫描时估算，不替代执行时内核校验与最终清理报告；受保护/失效项不计入计划。C 类保持 trusted-core 进程内，A/B worker 仍可用 `CORDCLEAN_BUILTIN_WORKER=0` 回退进程内。

## 5. 关联

[release-notes-v0.24.0.md](../release-notes-v0.24.0.md) · [current-baseline.md](../current-baseline.md) §15 · [architecture.md](../architecture.md) §10.9 · [proposal-alignment.md](../proposal-alignment.md) D25
