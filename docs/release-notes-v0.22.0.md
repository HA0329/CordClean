# CordClean v0.22.0 发布说明

> 发布日期：2026-12-19<br>
> 主题：**可信内置 A 类插件 Worker-first 迁移**（`shortcuts`、`large-files`、`duplicates`、`empty-dirs`）<br>
> 说明：按 v0.20.2 评估的 A/B/C 分级，本轮完成 **A 类 4 个纯扫描内置插件**向新架构的迁移；B 类与 C 类共 8 个继续进程内；OS 级隔离生产化仍按用户要求暂缓。**worker_threads 仍不是 OS 沙箱**。

## 一、本轮迁移范围

| 类别 | 插件 | 状态 |
| --- | --- | --- |
| **A 类（本轮迁移）** | `shortcuts`（失效快捷方式）、`large-files`（大文件扫描）、`duplicates`（重复文件查找）、`empty-dirs`（空目录清理） | ✅ 运行在可信内置 worker 包（`worker_threads` + NativeWorkerProxy） |
| **B 类（保持进程内）** | `recycle`、`startup`、`registry`、`leftovers` | 需宿主注册表/回收站/备份/自定义清理代理，待与 OS 隔离生产化一起设计 |
| **C 类（保持进程内）** | `rule-pack`、`scheduler`、`ai`、`ai-workshop` | 可信规则/编排/AI 核心，不迁 worker |

四个 A 类插件保持原任务 id、名称、风险、`defaultSelected`、配置语义与 UI 贡献；`source` 仍为 `builtin`、不可卸载、随应用发布。**删除仍由宿主清理引擎唯一执行**：worker 任务只支持 `scan` 候选，不能注册自定义 `clean`。

## 二、可信内置 worker 包

- 每个插件新增 `packages/plugins/<id>/src/worker-entry.ts`：
  - `shortcuts` 复用原 `scanShortcutDirs` / `candidateDirs` 与判定边界；
  - `large-files`、`duplicates`、`empty-dirs` 将 setup 抽取为可复用的 `setupLargeFilesPlugin` / `setupDuplicatesPlugin` / `setupEmptyDirsPlugin`（进程内默认导出与 worker 入口共用同一逻辑，避免两份行为漂移）；
  - Config 使用 worker 支持的函数式约定，默认值与进程内 Schemastery 配置一致。
- 新增 `scripts/build-builtin-workers.mjs`：用 esbuild 将每个 `worker-entry.ts` 打包为**自包含 ESM**（不残留 `@cordclean/*` 导入）：
  - `builtin-workers/shortcuts.mjs`（82,099 bytes）
  - `builtin-workers/large-files.mjs`（73,259 bytes）
  - `builtin-workers/duplicates.mjs`（78,733 bytes）
  - `builtin-workers/empty-dirs.mjs`（70,152 bytes）
- 产物提交到仓库（CI 在测试前只构建 UI，不运行打包脚本，开发/测试态需要已提交产物）；`pnpm plugins:generate` 重新生成，`pnpm plugins:check` 同时校验 **manifest + worker 产物 drift**；`scripts/build-desktop.mjs` 把产物复制到 `apps/desktop/dist/builtin-workers/`（Electron 打包入口从 `main.mjs` 同级定位）。
- `scripts/plugins/builtin-plugins.json` 逐项显式登记 `runtime: "worker"`、`workerEntry`、`workerKind: "cleaner"`、`workerServices`；`packages/core/src/manifest.ts` 由生成器产出对应字段（仍只有懒加载 `import()`，不扫描目录、不执行插件代码）。
- 开发/测试/Web：从仓库根 `builtin-workers/` 读取；桌面构建：从 `apps/desktop/dist/builtin-workers/` 读取。

## 三、运行时与设置协议

- **加载**：`PluginManagerService` 对 `runtime=worker` 的内置记录保存 `record.builtinWorker`，启用时复用同一 `enableNativeWorker()` / `NativeWorkerProxy`；`list()` 的 `runtime` 返回 `'worker'`，`source` 仍 `builtin`、不暴露外部包 manifest（不伪装成外部 v2 包）；禁用/重载/卸载时任务、UI 与 pathPolicy 辖区回收逻辑与外部 worker 一致。
- **回滚**：`CORDCLEAN_BUILTIN_WORKER=0` 让四个 A 类插件回退到原有进程内 `src/index.ts` 加载；产物缺失时也自动回退；`CORDCLEAN_NATIVE_WORKER=0` 继续作为外部 worker 的全局回退。
- **settings 实时读取**（v0.22.0 新增协议）：
  - `NativeWorkerProxy.updateSettings()` 向 worker 发送 `settings-changed` 只读快照；不重启 worker；
  - worker 内 `ctx.settings.onChange(listener)` 由原来的空实现变为真实可用；`ctx.settings.get()` 返回最新快照（非敏感段 + 本插件配置）；
  - 宿主 `PluginManagerService` 订阅 `ctx.settings.onChange`，设置变化时向所有运行中的 worker 推送 `workerSettings(record)`；
  - `large-files` / `duplicates` / `empty-dirs` 每次扫描读取 `settings.analysis.roots/readOnlyRoots/excludes`、`scan.*`，设置变化时重新声明 pathPolicy 辖区——**不需要重载插件**；
  - 插件环境白名单新增 `PUBLIC`（Windows 公共桌面路径；shortcuts 与进程内行为对齐）。
- **提示词事实同步**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt()` 中“内置插件仍在宿主进程内”的表述改为“A 类 4 个可信内置纯扫描插件自 v0.22.0 起也在 worker_threads；其余 8 个与 desktop/integration 仍进程内”；**AI 顾问契约仍 v5、工坊上下文 schema 仍 6**。

## 四、安全边界（不得夸大）

- **不是 OS 沙箱**：worker_threads 共享宿主进程与 Node 运行时，无 Job Object/受限令牌/Low IL/ACL；`desktop/integration`、B/C 类内置插件与旧式单文件 native 插件仍在宿主进程内；OS 级隔离生产化尚未开始；
- **删除权仍在宿主**：worker 里 `ctx.cleaner.define` 只接受 `scan`（传入 `clean` 回调被拒绝）；扫描 emit 的候选仍由宿主路径策略/去重/覆盖完整性/补偿链/执行器/隔离区复核；
- **可信内置 vs 外部**：A 类 worker 入口是随应用发布的可信内置代码（不经过外部安装包审批，但同样只注册 scan 候选）；外部 v2 cleaner/widget/active 仍走原有安装审批与静态契约；
- **worker 可读 Node fs**：A 类扫描原本就需要读取文件系统（`node:fs`）；worker_threads 不阻止直接读文件，也不阻止硬编码读取；不提供安全认证/OS 隔离承诺；
- **故障/资源**：沿用 NativeWorkerProxy 的 192MB 资源上限、init/scan/RPC 超时、崩溃标记 error（不自动重启）；手动 `plugins/reload` 或重新启用可恢复；`CORDCLEAN_BUILTIN_WORKER=0` 可用于排障回退。

## 五、兼容性与升级注意

- 版本号：root / apps/desktop / apps/web / packages/{core,host,shared,ui,utils} → **0.22.0**；内核 `APP_VERSION=0.22.0`；facts 派生基线自动更新；**无新增 RPC（仍 83）**、无存储格式变更；插件 API 版本/清单契约不变；
- 已启用 A 类插件的用户配置（`includeStartup/includeDesktop`、large-files 阈值/limit/excludeSystem、duplicates minSize/maxCandidates、empty-dirs maxDepth/limit）在 worker 与进程内两种模式下语义保持；settings 文件路径、任务归属不变；
- 若只部署桌面构建产物，请确保 `apps/desktop/dist/builtin-workers/*.mjs` 随 `main.mjs` 一并保留（`pnpm build` 会自动复制）；缺失时会自动回退进程内并打 warning；
- `pnpm plugin:test`（testkit）仍只做静态检查/暂存演练、不执行代码；v0.22.0 不改其边界。A 类 worker 实际代码由构建脚本生成并纳入 `plugins:check` drift 校验；
- 本轮为 A 类试点：**B 类注册表/回收站/备份清理、C 类核心仍进程内**；OS 隔离 spike 状态不变（未接入生产）。

## 六、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / 83 RPC / **145 测试文件 / 1199 用例** / 395 规则；通过 |
| `pnpm verify:checks` | 通过（含 `plugins:check` 的 manifest + worker 产物 drift 校验） |
| `pnpm typecheck` / `typecheck:ui` / `build` | 通过；`apps/desktop/dist/builtin-workers/` 复制 4 个文件 |
| `tests/builtin-a-workers.test.ts` | **7 用例通过**（产物/manifest 元数据、shortcuts 生命周期/配置热更新、shortcuts 夹具 .url 死链 + Startup 切换、large-files 实时 settings 新根、empty-dirs 夹具空目录、duplicates 夹具哈希、`CORDCLEAN_BUILTIN_WORKER=0` 回退） |
| 既有 4 个 A 类契约/假阳性/哈希/白名单测试 | **8 文件 / 30 用例通过**（含 builtin-a-workers；native-worker-runtime 6、shortcuts 25、shortcuts-false-positive 18 全量中通过） |
| 全量 vitest | **144 文件全部通过；1190 passed / 5 skipped（1195 执行）**；facts 口径 145 文件 / 1199 用例（含 SDK 配置 4 用例） |
| Electron E2E / 桌面构建产物 | 通过：7 页面、扫描全链路、AI 工坊上下文项目 **0.22.0**、0 JS 异常；默认启用 A 类 worker 下启动/扫描正常；`dist/builtin-workers/` 4 文件已复制 |
| 手工探针（开发环境） | ✅ shortcuts worker 启用/扫描/配置热更新/禁用；large-files worker 夹具 + `settings.patch` 后扫描新根；empty-dirs worker 夹具空目录；duplicates worker 夹具重复组 |

## 七、已知限制 / 下一步

- A 类迁移是 Worker-first，不是 OS 级隔离；要防恶意插件仍需等 OS 隔离生产化（已暂缓）；
- B 类 `recycle/startup/registry/leftovers` 仍进程内，需要宿主清理代理协议（注册表读写 + `.reg` 备份 + deleteInternal + 审计）才能迁移；C 类保持进程内；
- 本轮没有新增性能基准；默认启用的 3 个 A 类插件现在在启动时创建 worker 线程，启动/内存开销需后续 `pnpm bench` 实测（现有 benchmark 是 v0.6.10 历史快照）；
- 未重跑真实模型深度测试（本轮不涉及 AI 接口实现；提示词事实同步已过静态/单测与 SDK 检查）；
- 已验证 `CORDCLEAN_BUILTIN_WORKER=0` 回退；未加入动态 UI 开关/按插件级回退（环境变量可回退全部 A 类）。
