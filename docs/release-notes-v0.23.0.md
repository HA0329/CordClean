# CordClean v0.23.0 发布说明

> 发布日期：2026-12-19<br>
> 主题：**B 类 privileged worker 迁移 + C 类 trusted-core 收口**<br>
> 说明：A 类 4 个已自 v0.22.0 起在可信内置 worker 运行；v0.23.0 将 B 类 4 个 `recycle`/`startup`/`registry`/`leftovers` 迁入可信内置 worker，并显式将 C 类 4 个 `rule-pack`/`scheduler`/`ai`/`ai-workshop` 收口为 `runtime: in-process` + `trustTier: trusted-core`。OS 级隔离生产化仍暂缓；**worker_threads 不是 OS 沙箱**。

## 一、B 类：可信内置 privileged worker（4 个）

- **迁移**：`recycle`、`startup`、`registry`、`leftovers` 新增薄的 `src/worker-entry.ts`（复用原进程内插件定义/Schemastery Config/自定义 clean），esbuild 产物分别为 `builtin-workers/{recycle,startup,registry,leftovers}.mjs`（125,971 / 92,521 / 88,511 / 98,726 bytes）；信任清单登记 `runtime: "worker"`、`workerCustomClean: true`、`workerKind: "cleaner"` 与服务列表；`pnpm plugins:check` 校验产物 drift；桌面构建复制到 `apps/desktop/dist/builtin-workers/`（共 8 个内置 worker 产物）。
- **宿主受控 custom clean 桥**：
  - `NativeWorkerProxyOptions.allowCustomClean` 只对可信内置 B 类开启；worker `ctx.cleaner.define` 仅在该授权下接受 `clean(items, cleanCtx)`；外部 worker 仍**拒绝自定义 clean**；
  - 宿主 `normalizeWorkerTaskDefinition` 支持传入 clean 回调；`NativeWorkerProxy.clean()` 通过 `clean` 请求调用 worker 自定义 clean，并转发取消（`clean-cancel`）；
  - `cleanCtx.deleteInternal(target, reason)` 经 `hostCall('executor.deleteInternal', ...)` 交由宿主 `ExecutorService.deleteInternal` 执行与校验；`systemCallForWorker` 仅对 `allowCustomClean` 的可信内置 worker 放行该方法，外部/未授权 worker 调用被拒绝；
  - worker 清理上下文提供 `signal/env/logger/pathPolicy/dryRun/mode/quarantineDir/deleteInternal/throwIfAborted`。
- **B 类边界（不夸大）**：注册表读写、`.reg` 备份导出、计划任务禁用、PowerShell/reg.exe/子进程等仍由可信内置插件代码在 worker 线程中执行（仍为同用户权限的受信代码，不是 OS 沙箱）；只有 `deleteInternal` 代理宿主执行器。B 类任务 id、风险、默认选择、dryRun/备份语义保持不变；`recycle` 等原有测试保持通过。

## 二、C 类：trusted-core 进程内收口（4 个）

- `rule-pack`、`scheduler`、`ai`、`ai-workshop` 在信任清单中显式登记 `runtime: "in-process"`、`trustTier: "trusted-core"`；**不新增 workerEntry、不生成 worker 产物、不改变进程内加载/生命周期**；`manifest.ts` 计数：4 个 in-process + 4 个 trusted-core。
- **架构决策**：C 类依赖高权限宿主核心服务（`rules`/`evaluator`/`settings` 写/`plugins`/`aiContext`/`egress`/`window`/`ai` 等），将其迁入 worker 需要把这些能力全部暴露给 worker 线程，会显著扩大攻击面并破坏当前信任边界；因此本轮明确收口为受信进程内插件，而不是“遗漏迁移”。若未来要求物理隔离，需先完成这些服务的受控 broker 设计与 OS 隔离生产化。
- 提示词事实同步：8 个可信内置插件（A 类纯扫描 4 + B 类 privileged 4）在 worker_threads 运行；C 类 4 个与 `desktop/integration` 仍在宿主进程内；AI 顾问契约仍 v5、工坊上下文 schema 仍 6；**无新增 RPC（仍 83）**。

## 三、验证与发布物

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / 83 RPC / **146 测试文件 / 1203 用例** / 395 规则；通过 |
| `pnpm verify:checks` / typecheck / typecheck:ui / build | 通过（8 个 builtin-workers 复制到 dist） |
| `tests/builtin-b-workers.test.ts` | **4/4 通过**：清单/产物（8 worker、B 权限标记、C in-process+trust）／B 类 active+worker 任务与禁用回收／C 类 in-process／受控 clean 桥 dry-run + deleteInternal 代理 + 未授权拒绝 |
| 全量 vitest / Electron E2E | **145 文件全部通过；1194 passed / 5 skipped（1199 执行）**；facts 口径 146 文件 / 1203 用例；Electron E2E 通过（7 页面、扫描全链路、0 JS 异常） |
| 版本/标签/源码包 | 版本 **0.23.0**；提交与源码包见最终交付（tag v0.23.0） |

## 四、升级注意与已知限制

- 无新 RPC、无存储格式变化；A 类 4 个 worker 与 C 类 4 个进程内保持；`CORDCLEAN_BUILTIN_WORKER=0` 仍回退 A/B 类可信内置 worker 到进程内；`CORDCLEAN_NATIVE_WORKER=0` 仍回退外部 worker；
- B 类迁移为 privileged trusted worker，**不是 OS 沙箱**；注册表/备份/计划任务/PowerShell 操作未 broker 化到宿主（仍由可信内置代码在 worker 执行）；若需要严格隔离，应等 OS 隔离生产化方案；
- 本轮未新增完整 B 类真实清理回归（受 Windows 注册表/回收站环境限制）；通过自定义 clean 桥合成用例 + 原纯函数/契约测试 + 全量回归覆盖；未重跑真实模型深度测试；
- 默认启用插件现在启动时创建 7 个 A/B 类 worker 线程（`shortcuts` 默认禁用），启动/内存/性能开销需后续 `pnpm bench` 实测。
