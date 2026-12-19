# 可信内置 A 类插件 Worker-first 验证记录（2026-12-19 / v0.22.0）

> 对应版本：v0.22.0（可信内置 A 类插件 Worker-first 迁移）<br>
> 环境：Windows 11（10.0.26100）· Node v24.24.0 · pnpm 12.14.0 · Electron 38 · 2026-12-19 实跑<br>
> 范围：`shortcuts`、`large-files`、`duplicates`、`empty-dirs` 4 个 A 类纯扫描内置插件迁移；B/C 类 8 个内置插件保持进程内。OS 级隔离生产化未开始，worker_threads 不是 OS 沙箱。

## 1. 实现清单

| 模块 | 文件 | 说明 |
| --- | --- | --- |
| worker 入口 | `packages/plugins/{shortcuts,large-files,duplicates,empty-dirs}/src/worker-entry.ts` | 复用原 setup/扫描逻辑；large-files/duplicates/empty-dirs 抽取 `setup*Plugin()` 与 `src/index.ts` 进程内默认导出一致；函数式 Config 与 Schemastery 默认值一致 |
| 产物构建 | `scripts/build-builtin-workers.mjs`、`builtin-workers/*.mjs` | esbuild 打包自包含 ESM（无 `@cordclean/*` import）；~70–82 KB/个；`--check` 供 `pnpm plugins:check` 校验 drift |
| 信任清单/生成器 | `scripts/plugins/builtin-plugins.json`、`scripts/plugins/generate-builtin-manifest.ts`、`packages/core/src/manifest.ts` | A 类 4 项显式登记 `runtime: "worker"`、`workerEntry`、`workerKind: "cleaner"`、`workerServices`；生成器校验字段并渲染到 manifest（仍仅懒加载 import） |
| 桌面构建 | `scripts/build-desktop.mjs` | 复制 `builtin-workers/*.mjs` 到 `apps/desktop/dist/builtin-workers/`，主进程从 `main.mjs` 同级定位 |
| 运行时加载 | `packages/core/src/domains/kernel/plugins.ts` | `record.builtinWorker` + `enableNativeWorker`；`shouldUseNativeWorker` 支持可信内置 worker 与 `CORDCLEAN_BUILTIN_WORKER=0`；`runtime` 报告 worker；`source` 仍 builtin；不暴露外部包 manifest；产物缺失回退进程内 |
| worker 协议 | `packages/core/src/domains/kernel/native-worker-proxy.ts` | `updateSettings()` 发送 `settings-changed`；worker 内 `ctx.settings.onChange` 真实可用；纯只读设置快照 |
| 环境白名单 | `packages/core/src/domains/kernel/external-proxy.ts` | `PUBLIC` 加入插件环境白名单（shortcuts 公共桌面路径与进程内对齐） |
| 提示词事实同步 | `packages/shared/src/ai-workshop.ts`、`packages/plugins/ai/src/draft.ts`、`packages/plugins/ai-workshop/src/contract.ts` | "内置插件仍在宿主进程内"更新为 A 类 4 个也在 worker_threads、其余 8 个与 desktop/integration 进程内；契约仍 v5 / schema 6 |

## 2. 定向测试与探针结果

### 2.1 新增 `tests/builtin-a-workers.test.ts`（7/7 通过）

运行：`pnpm exec vitest run tests/builtin-a-workers.test.ts`

| # | 用例 | 结果 | 关键断言 |
| --- | --- | --- | --- |
| 1 | 默认清单：A 类 4 个标记 runtime=worker，各自有自包含产物；其余仍进程内 | ✅ | 4 个 `builtin-workers/<id>.mjs` 存在、含 `export {`、无 `@cordclean/*` import；manifest 4 处 `runtime: 'worker'` / `workerKind: 'cleaner'` 对应 `shortcuts/large-files/duplicates/empty-dirs`；未误标 rule-pack/scheduler/recycle |
| 2 | shortcuts 生命周期与配置热更新 | ✅ | 默认 disabled、source builtin、runtime worker；启用 active+worker、version 2.0.0、任务 `broken-shortcuts` 元数据（risky/defaultSelected false/icon 🔗）；不回显外部包 manifest；defaults `{includeStartup:false,includeDesktop:true}`；`updateConfig({includeStartup:true,includeDesktop:false})` 重启后仍 active/任务在；disable 后 tasks=[] 且 cleaner 无残留；re-enable 成功 |
| 3 | shortcuts worker 夹具扫描（.url 死链 + Startup 切换） | ✅ | 夹具桌面放 dead/live/http/非快捷方式 4 文件、Startup 放 dead；默认配置只上报桌面的 dead-desktop.url；`updateConfig(includeStartup:true)` 后上报桌面 + Startup 两个；`risk=risky`、`defaultSelected=false`、note 含“目标不存在” |
| 4 | large-files worker 实时设置与新根扫描 | ✅ | 启用 active+worker，任务 `large-files`，默认配置 `{thresholdMb:0,limit:80,excludeSystem:true}`；`updateConfig excludeSystem:false` 后扫描夹具 A 返回 `big-a.bin/big-a2.log`；`settings.patch({analysis:{roots:[B]}})` 后不重启 worker 再扫仅返回 `big-b.log`；任务/active 保持；disable 后任务清除 |
| 5 | empty-dirs worker 夹具扫描 | ✅ | 夹具含 `empty-parent/child`（全空）与 `nonempty/keep.txt`；启用 active+worker，配置 `{maxDepth:8,limit:3000}`；扫描只上报最外层 `empty-parent`；task status ok；disable 清理 |
| 6 | duplicates worker 夹具哈希扫描 | ✅ | 两个 8KB 相同内容 + 1 个唯一文件；最小体积 1024/候选 100；启用 active+worker，配置 `{minSizeMb:0,maxCandidates:0}`；只上报 mtime 较晚的 `copy-two.dat`（保留 mtime 最早的 copy-one）；task status ok；disable 清理 |
| 7 | `CORDCLEAN_BUILTIN_WORKER=0` 回退 | ✅ | 启用前 runtime in-process；启用 active+in-process，任务 `broken-shortcuts`、默认配置与进程内一致；disable 后 runtime 仍 in-process |

### 2.2 既有相关套件

- 定向组合（`builtin-a-workers` + `plugin-{shortcuts,large-files,duplicates,empty-dirs}-contract` + `plugin-duplicates-snapshot` + `empty-dirs-whitelist` + `analysis-root-separation`）：**8 文件 / 30 用例全部通过**（7 + 4×3 + 4 + 5 + 2 = 30）。
- `native-worker-runtime.test.ts`（6）、`shortcuts.test.ts`（25）、`shortcuts-false-positive.test.ts`（18）：全量 vitest 中全部通过。
- 开发探针（`tsx`，未入库脚本）实跑结果：
  - shortcuts：`after enable` status active/runtime worker/config `{includeStartup:false,includeDesktop:true}`；真实扫描任务 `broken-shortcuts` 成功；配置热更新后仍 active；disable 后 cleaner 无残留；
  - large-files：启用 runtime worker；夹具 `scope-a` 扫描 `big-cache.log/more.bin`；`settings.patch analysis.roots=scope-b` 后 `other.log`，验证 `settings-changed` 实时生效；
  - empty-dirs：启用 runtime worker；夹具只上报 `empty-parent`；
  - duplicates：启用 runtime worker；夹具只上报 `copy-two.dat` 一个副本。

## 3. 构建与全量验证

| 项目 | 结果 |
| --- | --- |
| `pnpm builtin-workers:check` / `pnpm plugins:check` | 通过：4 个产物与源码一致（82,099 / 73,259 / 78,733 / 70,152 bytes）；生成物 manifest 一致 |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / 83 RPC / **145 测试文件 / 1199 用例** / 395 规则；通过 |
| `pnpm verify:checks` | 通过（facts:check / docs:check 23 文件 / sdk:check / test:sdk 24 / plugins:check 含 worker drift / product baseline / ui layout） |
| `pnpm typecheck` / `typecheck:ui` / `build` | 通过；UI 构建成功；桌面 `main.mjs` 2.4MB、`preload.cjs`、`workshop-runtime-child.mjs` 与 4 个 `builtin-workers` 复制到 `apps/desktop/dist/` |
| 全量 vitest（默认配置） | **144 测试文件全部通过；1190 passed / 5 skipped（1195 执行）**；facts 另含 SDK 配置 4 用例 → 145 文件 / 1199 用例口径 |
| Electron E2E | 通过：7 页面、扫描全链路、侧边栏交互、worker-first 外部 widget、AI 工坊上下文项目 **0.22.0**、0 JS 异常；默认启用 3 个 A 类 worker 下启动/扫描正常 |
| 桌面子进程/产物 | `apps/desktop/dist/builtin-workers/` 4 文件存在（shortcuts/large-files/duplicates/empty-dirs）；`build-desktop` 日志确认 `bundled builtin worker entries → ... (4)`；测试态从仓库根 `builtin-workers/` 加载，桌面 `main.mjs` 同级路径解析 |

## 4. 安全与边界核验

- **删除仍唯一由宿主执行**：A 类 worker 仅 `ctx.cleaner.define({ scan })`，无 `clean` 回调；`NativeWorkerProxy` 在 define 阶段拒绝 `clean`；候选经宿主路径策略/去重/截断/覆盖完整性/补偿链/执行器/隔离区；
- **worker_threads 不是 OS 沙箱**：共享宿主进程与 Node 运行时，无 Job Object/受限令牌/Low IL/ACL；A 类插件原本就需要 `node:fs` 进行只读扫描，迁移后仍可读文件；不提供恶意代码隔离；
- **B/C 类未迁移**：`recycle/startup/registry/leftovers` 与 `rule-pack/scheduler/ai/ai-workshop` 共 8 个仍进程内；它们仍拥有完整宿主权限，迁移状态未被夸大；
- **可信内置范围不可被用户篡改**：`runtime/workerEntry/workerKind/workerServices` 来自人工信任清单 + 生成 manifest，不扫描用户目录；产物由构建脚本生成并纳入 `plugins:check` drift 校验；外部插件仍走安装包审批/静态契约，`external:` 记录无 `builtinWorker` 分支；
- **回退**：`CORDCLEAN_BUILTIN_WORKER=0` 走进程内原入口；产物缺失自动回退（并记录 warning 由加载逻辑提示）；回退不影响任务/配置语义；
- **动态设置**：`settings-changed` 只发送 `workerSettings(record)`（非敏感段 + 本插件配置），不包含其它插件 API Key；worker 无写入宿主设置能力（`settings.patch/set` 抛错）。

## 5. 已知限制

- 本轮仅 A 类试点；B 类需宿主清理代理协议（注册表、`.reg` 备份、回收站、`deleteInternal`、审计），C 类保持受信进程内；OS 隔离生产化仍暂缓；
- 未新增性能基准：默认启用插件中 large-files/duplicates/empty-dirs 现在各自有一个启动即运行的 worker 线程，冷启动时间/内存/扫描吞吐需后续 `pnpm bench`/专项测量；现有 benchmark 为 v0.6.10 历史快照；
- `plugins/config` 仍按既有语义重启 worker 重新 apply；`settings` 全局变更不重启 worker（仅推送快照）；
- 未重跑真实模型深度测试（本轮无 AI 接口实现变化；提示词事实同步已在 docs/sdk/单测覆盖）；
- `CORDCLEAN_BUILTIN_WORKER=0` 为全局 A 类回退，暂未提供逐插件 UI 开关或逐插件环境变量。

## 6. 复现命令

```powershell
$env:PATH = 'C:\Windows\System32;' + $env:PATH
pnpm plugins:check
pnpm exec vitest run tests/builtin-a-workers.test.ts
pnpm facts
pnpm sdk:generate
pnpm verify:checks
pnpm typecheck; pnpm typecheck:ui
pnpm build
node scripts/e2e-ui.mjs
pnpm exec vitest run
```

## 7. 关联文档

- [release-notes-v0.22.0.md](../release-notes-v0.22.0.md)
- [current-baseline.md](../current-baseline.md) §13
- [architecture.md](../architecture.md) §10.7
- [native-worker-runtime.md](../native-worker-runtime.md) §6
- [builtin-plugin-upgrade-assessment.md](../builtin-plugin-upgrade-assessment.md)（v0.22.0 进展）
- [plugin-package-v2.md](../plugin-package-v2.md)、[ai-prompts.md](../ai-prompts.md)
