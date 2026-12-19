# AI 工坊运行时测试器 MVP 验证记录（2026-12-18 / v0.21.0）

> 对应版本：v0.21.0（AI 工坊运行时测试器 MVP + 日志驱动修复闭环）<br>
> 环境：Windows 11（10.0.26100）· Node v24.24.0 · pnpm 12.14.0 · Electron 38 · 2026-12-18 晚间实跑<br>
> 说明：本文记录的是**离线/合成熟练夹具 + mock/真实子进程**的验证结果；本轮未重跑真实模型深度测试（`scripts/ai-deep-test.ts`，需要 API Key；上一轮 v0.20.1 结果为 28/28，可作为历史参考，不代表 v0.21.0 重测）。OS 级隔离生产化仍暂缓。

## 1. 测试范围与实现清单

| 模块 | 文件 | 说明 |
| --- | --- | --- |
| 报告契约 | `packages/shared/src/workshop-runtime.ts` | `WorkshopRuntimeTestReport`、步骤/问题类型、支持 kind 与边界常量 |
| RPC 契约 | `packages/shared/src/rpc.ts`、`packages/host/src/validation.ts` | 新增 `ai/workshop/runtime-test`（RPC 82→83）；复用 `aiWorkshopDraft` zod schema（`modify` 同步使用）；拒绝越界/未知字段 |
| 宿主调度 | `packages/host/src/workshop-runtime-test.ts` | 校验草稿；`mkdtemp`+`realpath` 规范临时目录；写入 `writeAiPluginPackage` 包与夹具；启动子进程；60s 硬超时（可配置 10–120s）；读取/脱敏报告；`finally` 清理临时目录 |
| 子进程执行器 | `packages/host/src/workshop-runtime-child.ts` | 临时 dataDir + 最小内核（不加载内置插件）+ `settingsOverrides.analysis.roots=[fixture]`；真实 worker 插件 install/enable/Config/tasks/scan/ui/commands/disable/uninstall；输出 JSON 报告 |
| 桌面/生产构建 | `scripts/build-desktop.mjs` | 新增第二入口，产出 `apps/desktop/dist/workshop-runtime-child.mjs`（1.4 MB，ESM，Node 平台）；Electron 以 `ELECTRON_RUN_AS_NODE=1` 运行；开发/测试态用 Node + tsx 跑 `.ts` 源码 |
| 报告 UI | `packages/ui/src/components/AiWorkshopRuntimeReport.vue` | 运行/重跑按钮；状态、耗时、步骤网格、问题（含文件定位与「用日志修复此文件」）、脱敏日志、边界说明；父组件用草稿指纹判断报告是否对应当前草稿 |
| 日志→修复提示 | `packages/ui/src/views/ai-workshop-runtime-repair.ts`、`ai-workshop-view-model.ts` 导出 | `collectRuntimeRepairErrors()` / `buildRuntimeRepairContext()`；输入静态错误 + 运行时 issue + 失败步骤/日志摘录，输出给既有 `repair-file` RPC（每错误 ≤500 字/最多30条、上下文 ≤12000 字） |
| 工坊页面集成 | `packages/ui/src/views/AiWorkshopView.vue`、`packages/ui/src/api/store.ts` | 新 RPC 方法；运行状态/错误/报告状态；报告与草稿指纹绑定；失败时自动切到首个问题文件；修复按钮调用既有 `repairActiveFile`（Diff 预览确认）并在应用后触发重新校验 |
| 提示词 | `packages/shared/src/ai-workshop.ts` | `buildWorkshopProfilePrompt()` 增加运行时测试器指引；不改契约版本（AI 顾问 v5 / 工坊上下文 schema 6） |

## 2. 定向测试结果

### 2.1 `tests/workshop-runtime-test.test.ts`（9/9 通过）

运行：`pnpm exec vitest run tests/workshop-runtime-test.test.ts`

| # | 用例 | 结果 | 关键断言 |
| --- | --- | --- | --- |
| 1 | 合格 cleaner 草稿 | ✅ | clean install→enable(active+worker)→config→tasks→scan→disable→uninstall 全部 passed；worker 运行时；草稿对象不被修改；报告不含 `cc-wr-` 临时路径与用户名（脱敏） |
| 2 | 合格 widget 草稿（Config + resolver + commands） | ✅ | `config` passed（默认值 prefix 热更新）；`ui` 2/2、`commands` 2/2 passed；无任务时 `tasks` skipped；卸载 passed |
| 3 | 扫描抛错 cleaner | ✅ | 报告 `failed`；`scan` 步骤 failed；issue message 含 `scan exploded` 且 `file='index.mjs'`；日志包含错误 |
| 4 | apply 抛错 widget | ✅ | 报告 `failed`；存在失败步骤与 issue；`uninstall` 仍 passed（失败后清理成功） |
| 5 | desktop / integration 草稿 | ✅ | `status=skipped`、`ok=false`；`runtime-scope` skipped 并说明 MVP 范围；耗时 <5s（不执行插件） |
| 6 | 语法错误草稿 | ✅ | `validate` failed；报告含 issue；未启动子进程（耗时短） |
| 7 | 含第三方依赖草稿 | ✅ | `status=skipped`；`dependencies` skipped；issue 提示不装依赖 |
| 8 | RPC 契约（校验 + 真实 handler） | ✅ | `validateParams('ai/workshop/runtime-test', {draft})` 通过；未知字段/缺 draft 拒绝；经 `createHandlers` 调用返回 passed、pluginId 正确 |
| 9 | 密钥环境不泄漏 | ✅ | 宿主设置 `DEEPSEEK_API_KEY` 后运行，测试插件中 `ctx.system.env.get('DEEPSEEK_API_KEY')` 不存在，报告通过且日志不含该值 |

### 2.2 日志→修复提示与既有工坊视图模型

- `tests/ai-workshop-view-model.test.ts`：**26/26 通过**（原 23 + 新增 3）：
  - 只汇总当前文件静态错误 + 运行时问题（不混入其它文件错误）；
  - 显式点击 issue 时包含它并去重/截断（≤500 字）；无错误时使用兜底提示；
  - 修复上下文包含“运行时测试器报告（临时环境 smoke test，不是安全认证）”、失败/警告步骤与脱敏日志摘录，不包含 passed 步骤；无报告时原样返回 base；超长截断至 ≤12000 字。
- 定向组合：`workshop-runtime-test` + `ai-workshop-view-model` 共 **35/35** 通过。
- 相关既有套件（`ai-workshop-plugin` 7、`ai-workshop-contract` 24、`workshop-api` 8、`ai-plugin-package` 12、`validation` 3、`architecture` 2、`sdk-*`）在改动后均通过。

## 3. 全量验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `pnpm facts:check` | 12 插件 / 38 任务 / **83 RPC** / **144 测试文件 / 1192 用例** / 395 规则；通过 |
| `pnpm verify:checks` | 通过（facts:check / docs:check 23 文件 / sdk:check 45 知识分块·45 类型·83 RPC / test:sdk 24 用例 / plugins:check 12 插件 / product baseline / ui:layout:check 9 页面） |
| `pnpm typecheck` | 通过 |
| `pnpm typecheck:ui` | 通过 |
| `pnpm build` | 通过：UI 1756 模块；`apps/desktop/dist/main.mjs` 2.4MB、`preload.cjs` 546B、**`workshop-runtime-child.mjs` 1.4MB** |
| 全量 vitest（默认配置） | **143 文件全部通过；1183 passed / 5 skipped（Windows 原生相关跳过）；共 1188 执行用例**（facts 另含 SDK 配置 4 用例，故为 144 文件 / 1192 用例口径） |
| Electron E2E（`node scripts/e2e-ui.mjs`） | 通过：7 个核心页面、侧边栏折叠/搜索/快捷键、扫描全链路（本机环境 418 项/7 任务/1.4GB）、退出确认、Worker-first 外部 widget、宿主插件页面；AI 工坊已启用且工程上下文检查项目 **0.21.0**；0 JS 异常 |
| 编译子进程 smoke | `node apps/desktop/dist/workshop-runtime-child.mjs <input> <report>` 手动运行（cleaner 草稿）：`report: passed`，步骤 install→enable→config(skipped)→tasks→scan→ui(skipped)→commands(skipped)→disable→uninstall 全部符合预期；退出码 0；另以 `electron.exe` + `ELECTRON_RUN_AS_NODE=1` 运行同一子进程包也得到 `report: passed` |
| 脱敏检查 | 子进程报告 issue/log 中临时目录替换为 `<data>/<package>/<fixture>/<tmp>`；测试断言不包含 `cc-wr-` 与 `Administrator`；子进程环境不含宿主 API Key（测试 #9） |

> 备注：开发/测试态以 tsx 运行子进程时，tsx 自身的缓存/临时文件可能落在夹具 Temp 中，使扫描候选数多于夹具里显式写入的 4 个文件；这仅说明扫描对夹具运行正常，测试不断言精确候选数。桌面构建产物（`.mjs`）不经过 tsx，夹具由宿主显式写入。

## 4. 安全性/边界核验

- **仅只读/生命周期**：子进程只调用 `cleaner.scan`，从不调用 `cleaner.clean`；不执行真实删除；不安装第三方依赖；不连接模型/网络（运行时测试器本身不需要 API Key）。
- **环境隔离意图**：临时 dataDir；`TEMP/TMP/TMPDIR` → 夹具 `Temp`；`LOCALAPPDATA` → 夹具；`APPDATA`/`USERPROFILE`/`HOME` → 夹具；`CORDCLEAN_NATIVE_WORKER=1` 强制 worker；删除 API/token/secret/password/credential/auth 类环境变量及厂商前缀变量。
- **宿主边界**：宿主以 60s 硬超时终止子进程；子进程崩溃/超时不会导致宿主/RPC 崩溃；临时目录 `finally` 清理（最多重试 3 次）；主 dataDir 与已安装插件不被修改。
- **报告脱敏**：临时路径（含 Windows 8.3 短路径规范化后的真实长路径）替换为占位符；子进程自身堆栈帧过滤；日志/issue 限长/限量（logs ≤80 行、issues ≤30 条、单条摘要 ≤700 字）。
- **不夸大**：`WorkshopRuntimeTestReport.limits` 与 UI/文档均明确：worker_threads 共享宿主进程与 Node，**不是 OS 沙箱/OS 级隔离**；通过运行时测试不等于安全认证或安装授权。测试器通过环境变量引导夹具，但不能阻止插件硬编码只读读取真实目录。
- **MVP 范围**：仅 cleaner/widget/active；desktop/integration 与含第三方依赖的草稿直接 skipped；不执行 `client/` 页面脚本渲染；不验证 active 定时器的长期运行行为（命令/resolver/生命周期路径已验证）。

## 5. 已知限制与后续

- 本轮未重复真实模型深度测试；新增的 `buildWorkshopProfilePrompt` 测试器提示未做真实模型回归。下一轮需要真实 Key 时，建议在环境变量中临时提供并只记录脱敏结果（不落盘）。
- 日志驱动修复目前是“按文件一键生成候选 → 人工 Diff 审阅确认 → 应用并重测”；不是无人值守自动改写/自动安装（有意保持人工闸门）。
- 运行测试报告未持久化到工程工作区（当前仅存于页面状态；草稿变更后自动失效）；PDF 设想的“AI 工坊项目工作区/持久化报告/历史安装”仍是后续可选演进。
- 运行时测试器子进程入口需要在 `pnpm build` 后随桌面产物存在；开发态依赖 `node_modules/tsx`。打包/分发若省略 `apps/desktop/dist` 的此文件，RPC 会返回明确的 `runner` 失败报告（不崩溃）。

## 6. 复现命令

```powershell
$env:PATH = 'C:\Windows\System32;' + $env:PATH
pnpm exec vitest run tests/workshop-runtime-test.test.ts tests/ai-workshop-view-model.test.ts
pnpm facts
pnpm sdk:generate
pnpm verify:checks
pnpm typecheck; pnpm typecheck:ui
pnpm build
node scripts/e2e-ui.mjs
pnpm exec vitest run
```

## 7. 关联文档

- [release-notes-v0.21.0.md](../release-notes-v0.21.0.md)
- [current-baseline.md](../current-baseline.md) §12
- [architecture.md](../architecture.md) §10.6
- [ai-prompts.md](../ai-prompts.md)（v0.21.0 条）
- [plugin-testkit.md](../plugin-testkit.md)、[plugin-package-v2.md](../plugin-package-v2.md)
