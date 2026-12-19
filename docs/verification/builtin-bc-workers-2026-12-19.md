# 内置 B/C 类插件升级验证记录（2026-12-19 / v0.23.0）

> 版本 v0.23.0：B 类 privileged worker 迁移 + C 类 trusted-core 进程内收口。OS 隔离生产化仍暂缓；worker_threads 不是 OS 沙箱。

## 1. 实现

- **B 类（recycle/startup/registry/leftovers）**：`packages/plugins/<id>/src/worker-entry.ts` 薄包装复用原默认插件定义（含 Schemastery Config 与 custom clean）；`builtin-workers/*.mjs` 自包含产物（4 个 B 产物约 88–126KB）；`builtin-plugins.json` 登记 `runtime=worker`、`workerCustomClean=true`、`workerEntry`；`manifest.ts` 共 8 个 `runtime: worker`（A4+B4）、4 个 `workerCustomClean: true`、4 个 `runtime: in-process`、4 个 `trustTier: trusted-core`。
- **受控 clean 桥**：`NativeWorkerProxyOptions.allowCustomClean` 仅可信内置 B 类开启；worker `ctx.cleaner.define` 有授权时接受 `clean`；宿主 `normalizeWorkerTaskDefinition`/`NativeWorkerProxy.clean()` 转发 items/context、支持 `clean-cancel`；worker `cleanCtx.deleteInternal` → `hostCall('executor.deleteInternal')` → 宿主 `ExecutorService.deleteInternal`；`systemCallForWorker` 拒绝非授权 worker 的 deleteInternal；外部 worker 仍拒绝自定义 clean。
- **C 类（rule-pack/scheduler/ai/ai-workshop）**：显式 `runtime=in-process` + `trustTier=trusted-core`，不新增 worker 入口/产物；原因：依赖 rules/evaluator/plugins/settings 写/AI/窗口等高权限宿主服务，迁入 worker 需大幅扩大暴露面（架构决策，不是遗漏）。
- **提示词**：同步“8 个可信内置 worker（A+B），C 类与 desktop/integration 进程内；B 类 custom clean 经宿主受控桥；worker 非 OS 沙箱”到 `PLUGIN_SYSTEM_PROMPT`/`WORKSHOP_PACKAGE_CONTRACT`/`buildWorkshopProfilePrompt()`；契约仍顾问 v5 / 工坊 schema 6。`docs:check` 不硬编码当前版本。

## 2. 测试

- 新增 `tests/builtin-b-workers.test.ts` — **4/4 通过**：
  1. 清单/产物：8 个 worker、4 个 workerCustomClean、4 个 in-process、4 个 trusted-core；B 产物存在、C 无产物/无 workerEntry；
  2. B 类默认启用后均为 active+worker、任务 id 分别为 recycle/startup/registry/leftovers；禁用后任务与 cleaner 记录回收、再启用成功；
  3. C 类 runtime 均为 in-process、source builtin、默认启用状态不变；
  4. 可信 worker clean 桥：allowCustomClean=true 时 dry-run 返回结果且无宿主调用；非 dryRun 调用 `deleteInternal` 经宿主回调返回 `{ok:true,bytes:7}`；allowCustomClean=false 时 create 被拒（自定义 clean 不允许）。
- `tests/builtin-a-workers.test.ts` 更新为 v0.23 清单期望（8 worker/8 workerKind；C 无 workerEntry）。
- 既有 4 个 B 类 plugin contract 测试（12/12）在 B 启用为 worker 后通过；已有 pure 测试（startup/registry/leftovers/recycle）覆盖原清理逻辑（本轮未改变这些逻辑源代码）。
- 全量 vitest：**145 测试文件全部通过；1194 passed / 5 skipped（1199 执行）**；facts 口径 146 文件 / 1203 用例（含 SDK 配置 4 用例）。
- `pnpm facts`：**146 文件 / 1203 用例 / 83 RPC / 395 规则**。

## 3. 验证与构建

| 项目 | 结果 |
| --- | --- |
| `pnpm plugins:check`（manifest + 8 worker drift） | 通过：8 个产物与源码一致 |
| `pnpm verify:checks` | 通过（facts/docs/sdk/test:sdk/plugins:check/product baseline/ui layout） |
| `pnpm typecheck` / `typecheck:ui` / `pnpm build` | 通过；`apps/desktop/dist/builtin-workers/` 已复制 8 个文件 |
| 全量 vitest | **145 文件全部通过；1194 passed / 5 skipped（1199 执行）** |
| Electron E2E | 通过：7 页面、扫描全链路、0 JS 异常；默认启用含 A/B 类 worker 下正常启动 |
| 版本/标签/源码包 | 版本 **0.23.0**；提交与源码包见最终交付（tag v0.23.0） |

## 4. 安全边界与限制

- B 类为可信内置 privileged worker，**不是 OS 沙箱**；注册表/.reg 备份/计划任务/PowerShell 等操作仍由可信插件代码在 worker_threads 中直接执行（同用户权限）；只有 deleteInternal 经宿主执行器校验代理；
- 外部 worker 仍只 scan 候选、禁止自定义 clean；A 类与 C 类的既有边界未改变；
- C 类保持进程内是明确架构决策（需把 rules/evaluator/plugins/settings 写/AI/窗口服务暴露给 worker 才可能迁移；本轮不做）；
- 本轮未做 B 类真实注册表/回收站清理回归（依赖具体系统状态，原有自定义清理逻辑未改；新增合成 clean 桥测试覆盖协议与宿主代理）；未重跑真实模型深度测试；
- 默认启用的 7 个 A/B 类 worker 的启动/内存/性能开销尚无新 benchmark；`CORDCLEAN_BUILTIN_WORKER=0` 回退 A/B 类到进程内，`CORDCLEAN_NATIVE_WORKER=0` 回退外部 worker。

## 5. 复现命令

```powershell
$env:PATH = 'C:\Windows\System32;' + $env:PATH
pnpm plugins:check
pnpm exec vitest run tests/builtin-b-workers.test.ts tests/builtin-a-workers.test.ts
pnpm verify:checks
pnpm typecheck; pnpm typecheck:ui
pnpm build
node scripts/e2e-ui.mjs
pnpm exec vitest run
```

## 6. 关联文档

[release-notes-v0.23.0.md](../release-notes-v0.23.0.md) · [current-baseline.md](../current-baseline.md) §14 · [architecture.md](../architecture.md) §10.8 · [native-worker-runtime.md](../native-worker-runtime.md) · [proposal-alignment.md](../proposal-alignment.md) D24 · [builtin-plugin-upgrade-assessment.md](../builtin-plugin-upgrade-assessment.md)
