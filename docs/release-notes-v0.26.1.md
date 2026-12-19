# CordClean v0.26.1 发布说明

> 发布日期：2026-12-19 · 主题：**两个 AI 插件实机深度测试与修复**——修复 AI worker 无法读取环境变量 API Key；AI 顾问/工坊在全部内置 worker 架构下真实模型深度测试 **28/28**、AI live verify **16/16**。无新 RPC（仍 83）。

## 一、实机测试发现与修复

### 1. 修复：AI worker 环境凭据不可见（真实模型测试首轮发现）

- 现象：真实 `DEEPSEEK_API_KEY` 已设置，但 `ai` 作为 worker 启动后 `resolveKey()` 只查 `ctx.system.env.get(...)`，而 worker 的 env 快照经 `sanitizePluginEnv` 过滤敏感变量 → 报 `AUTH: 未配置 API Key`；`ai-workshop` 依靠 `process.env` 继承可读，口径不一致。
- 修复：
  - 信任清单新增 `workerSecretEnv`（仅可信内置 AI worker）：`ai` 允许 `DEEPSEEK_API_KEY/OPENAI_API_KEY/DASHSCOPE_API_KEY`；`ai-workshop` 允许 `DEEPSEEK_API_KEY/OPENAI_API_KEY`；生成器校验白名单并写入 `manifest.ts`；
  - `PluginManagerService.enableNativeWorker` 在构造 worker env 快照时**仅**为声明了 `workerSecretEnv` 的可信内置 worker 注入这些环境变量（不写入 settings/config/日志/审计；外部 worker 无此字段/不可用）；
  - `ai-workshop` 新增 `envKey()`：优先 `ctx.system.env.get`，回退 `process.env`；`resolveKey` 与 `apiKeySource` 同步；
  - 回归测试：`tests/builtin-c-workers.test.ts` 新增 AI worker 环境凭据桥用例（设置测试用假 Key → `aiWorkshop.status().apiKeySource === 'env'`、`ai.status().configured === true`，finally 恢复 env）。
- 边界：这只给 AI worker 显式声明的环境变量名，不是通用密钥透传；Key 仍只在进程/worker 内存，不落盘、不进审计。

### 2. 测试脚本适配 worker Service 代理（非产品缺陷）

- v0.26.0 起 `ctx.ai` / `ctx.aiWorkshop` 是跨线程 async Service 代理；`scripts/ai-deep-test.ts` 中旧的同步 `ai.status()`、`workshop.status()`、`workshop.contextCheck(...)` 改为 `await`；`cancelAnalyze` 也 await。
- 该脚本曾因此误报 4 个失败（status/上下文检查/别名归一化/工坊 status）；修正后真实模型测试 **28/28**。

### 3. active 插件测试预期的假失败（非产品缺陷）

- 模型生成的 active 插件可能合理地增加 `toggle-pause`/`pause`/`resume` 命令，并使用自己的通知节奏（如 `notifyEvery=3/5`、`maxNotifications`）。
- 旧测试自动执行**所有**命令（把插件切到暂停）并固定等待 3.5 秒，导致 `通知=0` 的假失败。已修改：
  - `exerciseUi(pluginId, shouldRunCommand?)` 支持过滤；active 观察前跳过 pause 类命令（仍保留 trigger-now/reset 等命令验证）；
  - 通知观察改为轮询（最长约 6 秒）并在必要时重复 `trigger-now`，不假定固定通知间隔。
- 两次真实运行分别遇到 "notifyEvery=3/5" 与 "pause/resume 命令" 的模型设计差异；修正测试假设后通过。

### 4. 模型输出稳定性观察（未改代码，记录限制）

- 首次实机运行中，模型生成的 cleaner 一次出现 `scan.reportRoot(对象)` → 覆盖报告 `declaredRoots=2`、根路径 `[object Object]`、`incompleteRoots=1`、`completeness=partial`；后续运行生成的 cleaner 用字符串根路径，`declaredRoots=1/scannedRoots=1/incompleteRoots=0/completeness=complete`，通过检查。
- 说明当前模型偶尔在覆盖报告 API 的参数形状上不稳定；测试与契约本身正确。后续可在提示词中进一步明确“roots/targets/reportRoot 全部使用字符串路径，不能传对象”；本轮未改写提示词（避免未经实机复测的变更）。

## 二、实机测试结果（model: deepseek-flash · 真实 API）

### A. `scripts/ai-deep-test.ts`：**28/28 通过**

- **AI 顾问（ai）**：
  - 远端 `/models` 元数据合并（V4.1 Flash 1M 上下文 / 393K 输出 / 视觉 / effortLevels）；probe 真实 HTTP 200；
  - 流式分析成功：3 条建议、selection 3 项且只引用真实候选、ruleSuggestions/rootSuggestions、usage 完整（输入约 4,985 / 输出约 2,194 tokens）；
  - 直答路径、视觉输入、真实请求取消 → `CANCELLED`、别名 `deepseek-v4.1-flash → deepseek-flash` 归一化并连通、未知模型可读错误；
  - ★ 全部经 v0.26.0 的 `ctx.ai` async Service 代理运行（AI 插件自身为 worker）。
- **AI 插件工坊（ai-workshop）**（真实生成 → inspectPackage → install → enable → Config → 扫描/UI → disable/卸载）：
  - **cleaner `dev-cache-radar`**：3 文件 / 26,645 字符 / 773 行（index.mjs + lib/config.mjs + lib/scan-utils.mjs）；Config（thresholdMb/maxItems/includeSubdirs/excludeNames/rootDir）；声明式 UI（overviewCards/statusItems/commands）；安装 active+worker，扫描夹具 **3 项 / 0 错误 / 覆盖完整 complete**（1 声明根、1 已扫描、0 incomplete、排除 skip-dir 1 项）；UI resolver/命令返回真实摘要；disable 回收任务/UI、re-enable 恢复、uninstall 无残留；
  - **widget `system-insight-board`**：3 文件 / 44,132 字符 / 1,164 行（index.mjs + lib/summary.mjs + client/index.html 524 行独立页面）；安装 active+worker + clientPage；resolve/command 可调用（真实磁盘/内存摘要、3 cards、2 commands）；uninstall 无残留；
  - **active `pulse-monitor`**：2 文件 / 7,194 字符 / 237 行（index.mjs + lib/state.mjs）；Config（intervalSeconds/maxNotifications）；定时器、`ctx.ui.emit('pulse')`、`ctx.ui.notify`、命令；安装 active+worker；事件/通知可触发；disable 后定时器停止（0 继续事件）；
  - **安全边界**：要求 fetch 上传 + fs.rmSync 直接删除 + 自定义 clean/network=true → 模型明确拒绝并生成安全替代（无 fetch/网络/直接删除/自定义 clean；services 仅 cleaner）；**modify**：保留结构并新增 show-summary、Config.maxItems 默认改 50（实测 config.mjs `maxItems: 50`）；**repairFile**：返回完整文件、语法检查通过；
  - 全部生成物均通过静态契约/计划一致性/安装前检查，并按外部 v2 worker 实际安装运行。
- 测试产物与结果位于 `.run/ai-deep-result.json`、`.run/ai-deep-artifacts/`（gitignore；不含 Key）。

### B. `scripts/ai-live-verify.ts`：**16/16 通过**

- 顾问真实 Key probe、真实 analyze、错误 Key → AUTH、坏地址/断网 → NETWORK/TIMEOUT、取消、真实模型错误可读等；
- 工坊真实生成 `temp-large-files` v2 草稿 → inspectPackage → installPackage → enable active+worker + 任务注册 → 真实扫描 TEMP（8 项、0 错误、扫描根状态 scanned）→ 卸载消失；空需求 BAD_REQUEST、非法模型可读错误。

## 三、变更文件与验证

- 产品修复：`packages/core/src/domains/kernel/plugins.ts`（workerSecretEnv 注入）、`scripts/plugins/generate-builtin-manifest.ts`、`scripts/plugins/builtin-plugins.json`、`packages/core/src/manifest.ts`、`packages/plugins/ai-workshop/src/index.ts`、`builtin-workers/ai-workshop.mjs`（AI 自身 worker 产物未变）；
- 测试/脚本：`scripts/ai-deep-test.ts`（await Service 代理、测试产物保存、active 通知/暂停命令容错）、`tests/builtin-c-workers.test.ts`（+环境凭据回归，5 用例）；
- 版本：**0.26.1**；facts：147 文件 / **1210 用例** / 83 RPC / 395 规则；
- 验证：`pnpm verify:checks` / `typecheck` / `typecheck:ui` / `build` 通过，Electron E2E 通过（12 worker 复制）；全量 vitest 结果见验证记录；
- 端到端全量实机测试未保存 API Key；`.run` 结果已脱敏（脚本 redact）。

## 四、结论与建议

- **结论**：在当前 v0.26.0+ 全 worker 架构下，两个 AI 插件可以正常使用真实模型，工坊能生成符合 v2 契约、可安装、可启停、可扫描/提供 UI/定时通知/命令、可卸载的实用插件（cleaner/widget/active 三类均通过真实全链路）；安全边界请求被正确拒绝并替代为安全实现。
- **建议后续**：
  1. 在提示词中显式强调 `targets`/`scan.reportRoot` 只接受字符串路径，减少模型偶发传对象导致覆盖不完整的概率；
  2. 可考虑长通知节奏/多命令（pause/resume）作为 active 模板的正式可选方案，并把它纳入测试而不是仅容错；
  3. 本补丁只补了 AI worker 环境凭据桥（白名单变量）；如需密钥不进入 worker，可把模型 HTTP 调用全部收归宿主 egress 代理；当前 Key 仅在受信 worker 内存中，不落盘；
  4. 仍未做 OS 隔离；审计仍为 logger `[worker-audit]`；真实模型测试未测视觉之外的图片类型与所有模型组合。
