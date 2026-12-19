# CordClean v0.21.0 发布说明

> 发布日期：2026-12-18<br>
> 主题：**AI 工坊运行时测试器 MVP + 日志驱动修复闭环**<br>
> 说明：OS 级隔离生产化按用户要求暂缓；生产运行时仍是 v0.19.0 的 worker_threads + RPC façade（**非 OS 沙箱**）；内置插件仍全部保持进程内，本轮**未迁移内置插件**。

## 一、为什么做这个版本

设计评审把「AI 工坊真实运行测试器 + 运行日志驱动修复」列为最值得投入的高杠杆增量：此前 `pnpm plugin:test`（testkit）只做静态检查与暂存演练，不执行代码；`scripts/ai-deep-test.ts` 虽已手工验证生成插件可安装运行，但还没有产品化入口。本版本把它做成工坊的统一能力：

**生成 → 静态校验 → 临时环境运行时测试 → 按文件用日志修复 → Diff 预览确认 → 重新校验 → 重新测试**

## 二、运行时测试器 MVP

### 新增入口

- **RPC**：`ai/workshop/runtime-test`（RPC 总数 82 → **83**），由宿主 `createHandlers` 校验草稿后调用运行时测试器。
- **报告契约**：`packages/shared/src/workshop-runtime.ts` —— `WorkshopRuntimeTestReport`（`ok/status/kind/pluginId/runtime/startedAt/durationMs/timeoutMs/headline/steps/issues/logs/limits`）。
- **宿主调度**：`packages/host/src/workshop-runtime-test.ts` —— 校验草稿、写临时包与夹具、启动独立子进程、硬超时、读取报告、清理临时目录。
- **子进程执行器**：`packages/host/src/workshop-runtime-child.ts` —— 临时 dataDir + 最小内核（不加载内置插件）+ 临时夹具 + 真实 worker 运行插件。
- **桌面/生产构建**：`pnpm build` 额外生成 `apps/desktop/dist/workshop-runtime-child.mjs`；Electron 通过 `ELECTRON_RUN_AS_NODE=1` 启动，开发/测试态通过 Node + tsx 运行源码子进程。
- **UI**：`packages/ui/src/components/AiWorkshopRuntimeReport.vue` —— 工坊审阅页在静态报告下方展示运行时测试面板。

### 执行步骤

对生成草稿先做安装前静态校验，再在**临时数据目录**中安装并通过**真实 worker_threads** 运行；每一步都有状态/耗时/摘要：

| 步骤 | 说明 |
| --- | --- |
| `install` | 通过 `PluginManager.installPackage(..., { enable: false })` 安装到临时数据目录 |
| `enable` | 启用后必须为 `active` 且 `runtime=worker`；否则失败并保留错误日志 |
| `config` | 可配置插件读取默认值并执行一次 `updateConfig` 热更新（worker 重启后仍须 active） |
| `tasks` | cleaner 至少注册一个清理任务；其他类型无任务时 skipped |
| `scan` | **只调用** `ctx.cleaner.scan` 对插件自己的任务做只读扫描；不调用 `clean`；记录候选数/字节/错误/状态 |
| `ui` | 调用声明式 UI 的 resolver（overviewCards / statusItems）并检查返回值非 undefined |
| `commands` | 无参数调用贡献的 commands（最多 12 个），记录成功/失败 |
| `disable` | 禁用后状态为 stopped，任务与 UI 贡献均已回收 |
| `uninstall` | 卸载后插件记录不存在 |

### 支持范围与跳过规则

- 支持：外部 v2 **`cleaner` / `widget` / `active`**（走 worker_threads）；
- `desktop` / `integration`：返回 `status: skipped`（MVP 不做宿主进程内插件的运行时测试，仍以静态检查与人工审阅为准）；
- 声明第三方依赖的草稿：返回 `skipped`（不自动安装 npm 依赖，避免下载/执行依赖脚本）；
- 草稿未通过安装前静态校验：返回 `failed`（`validate` 步骤失败），不启动子进程。

### 隔离与脱敏（重要边界）

- 测试使用临时 `dataDir`、临时包目录与临时夹具（`TEMP/TMP/TMPDIR` → 夹具 Temp；`LOCALAPPDATA` → 夹具；`APPDATA`/`USERPROFILE`/`HOME` → 夹具；其余系统变量保留）；
- 子进程环境移除 API Key / Token / Secret / Password / Credential / Auth 类变量，以及 `DEEPSEEK_*`、`OPENAI_*`、`DASHSCOPE_*`、`ANTHROPIC_*`、`GITHUB_*`、`GH_*`、`AI_*` 前缀变量；
- 宿主默认 **60 秒**硬超时（可配置 10–120 秒），超时后终止子进程；临时目录在结束后清理；
- 报告中的临时路径脱敏为 `<data>` / `<package>` / `<fixture>` / `<tmp>`；issue 尽量按错误堆栈/文件名定位到草稿文件（如 `index.mjs`）；Windows 8.3 短路径已规范化为真实长路径后再脱敏；
- **不是 OS 沙箱/OS 级隔离**：worker_threads 仍共享宿主进程与 Node；测试器不调用 clean、不安装依赖、不执行删除；插件虽然被环境变量引导到夹具，但仍可能通过硬编码路径只读读取真实文件；通过运行时测试不等于安全认证或安装授权。MVP 的局限已随报告 `limits` 字段返回。

## 三、UI 与日志驱动修复闭环

- **运行测试**：审阅页静态报告下方新增「临时环境运行时测试（MVP）」面板；点击「运行临时环境测试」后显示运行中状态，完成后展示结论、每步状态/耗时/摘要、问题列表与可折叠的脱敏日志。顶栏显示 kind / runtime / 总耗时。
- **报告与当前草稿绑定**：报告带草稿指纹（`code/files/manifest/dependencies`）；用户修改文件、清单或应用修复后，旧报告自动视为过期不再展示，避免用旧测试结论误导。
- **按文件修复**：
  - 带 `file` 的问题提供「用日志修复此文件」按钮；点击后自动切换到该文件并调用既有 `ai/workshop/repair-file`；
  - `packages/ui/src/views/ai-workshop-runtime-repair.ts` 的 `collectRuntimeRepairErrors()` 汇总该文件的静态校验错误 + 运行时错误（每条 ≤500 字、最多 30 条）；`buildRuntimeRepairContext()` 追加运行时失败/警告步骤与脱敏日志摘录（上下文总长 ≤12000 字）；
  - 保留既有安全流程：模型返回只作为候选，进入 `AiWorkshopRepairDialog` 的逐行 Diff 预览，必须由用户点击「只应用当前文件」才会更新草稿；不会自动覆盖；
  - 应用修复后旧报告自动隐藏、重新执行静态校验；用户可再次点击「运行临时环境测试」验证修复结果，形成日志驱动循环。
- **提示词**：`buildWorkshopProfilePrompt()` 增补运行时测试器指引（零依赖、不联网/不启动子进程、cleaner 至少注册一个任务、widget/active 的 resolver/command 无参数可调用）；**AI 顾问契约仍 v5、工坊上下文 schema 仍 6**，不改变提示词契约版本。

## 四、兼容性与升级注意

- 无数据库/存储格式/RPC 破坏性变更；新增 RPC `ai/workshop/runtime-test`，RPC 总数 83；插件清单/SDK 契约未变（45 个知识分块、45 个公开类型）；`pnpm sdk:generate` 已同步；
- 版本号：root / apps/desktop / apps/web / packages/{core,host,shared,ui,utils} → **0.21.0**；内核 `APP_VERSION=0.21.0`；facts 派生 `PROJECT_BASELINE` 自动更新；
- 运行时测试器仅针对生成的草稿（工坊 `draft`）操作，不修改已安装插件；`apps/desktop/dist/workshop-runtime-child.mjs` 需随 `pnpm build` 一起产出；开发/测试态依赖 `node_modules/tsx` 存在；
- testkit 与运行时测试器定位不同：`pnpm plugin:test` 静态+暂存、不执行代码；工坊运行时测试器执行真实 worker，但只覆盖 cleaner/widget/active 的临时环境 smoke test；
- 新增边界文档：`docs/verification/workshop-runtime-tester-2026-12-18.md`、`docs/release-notes-v0.21.0.md`；更新 README、当前基线、architecture §10.6、ai-prompts、plugin-testkit、plugin-package-v2、thesis-outline、proposal-alignment D22、导师简报、benchmark 版本引用等。

## 五、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / **83 RPC** / **144 测试文件 / 1192 用例** / 395 规则；通过 |
| `pnpm verify:checks` | 通过（facts / docs 23 文件 / sdk / test:sdk 24 / plugins / product baseline / ui layout） |
| `pnpm typecheck` / `typecheck:ui` / `build` | 通过（UI 1756 模块 + 桌面 main.mjs 2.4MB + preload + `workshop-runtime-child.mjs` 1.4MB） |
| 新增运行时测试器定向测试 | **9 用例通过**（合格 cleaner/widget、扫描抛错/apply 抛错、desktop/依赖/语法失败、RPC 契约、密钥环境不泄漏、路径脱敏） |
| 日志→修复提示纯函数测试 | 新增 3 用例通过（只汇总当前文件错误、显式 issue 去重/截断、上下文包含失败步骤/脱敏日志且 ≤12000） |
| 全量 vitest | **143 文件全部通过；1183 passed / 5 skipped（1188 执行）**；facts 口径 144 文件 / 1192 用例（含 SDK 配置 4 用例） |
| Electron E2E | 通过：7 页面、扫描全链路、侧边栏交互、worker-first widget、AI 工坊上下文项目 **0.21.0**、0 JS 异常 |
| 编译子进程 smoke | `apps/desktop/dist/workshop-runtime-child.mjs` 手动 smoke 通过（cleaner install→enable→tasks→scan→disable→uninstall，status passed） |

## 六、已知限制 / 下一步

- 运行时测试器是 MVP：仅 cleaner/widget/active；不安装第三方依赖；不校验 `client/` 页面脚本实际渲染（页面 bridge 仍由静态检查、宿主校验与真实模型深度测试覆盖）；不验证定时器/通知长期行为（active 的 `commands`/`ui` 路径已覆盖，定时器生命周期由插件合同/E2E 另行验证）；
- 运行时测试环境不是 OS 沙箱；worker_threads 共享进程资源；真正隔离需等 OS 级隔离生产化（已暂缓）；
- 未重跑真实模型深度测试（`scripts/ai-deep-test.ts` 需 API Key，上一轮 28/28 结果仍可参考，但版本不同）；本轮用离线 mock/合成熟练夹具验证运行时链路与 UI/修复提示；
- 后续可增量做：真实运行日志驱动的自动重试一次（当前由用户点击、Diff 审阅确认）、更多夹具类型（如 active 定时观察）、生成插件运行时测试覆盖率展示、在评测/研究文档中记录修复前后对比案例。
