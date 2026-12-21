# 两个 AI 插件实机深度测试验证记录（2026-12-20 / v0.34.1）

> 环境：Windows 11（10.0.26100）· Node v24.24.0 · pnpm 12.14.0 · 真实 DeepSeek 官方 API（`https://api.deepseek.com`，model `deepseek-flash`，/models 元数据名 DeepSeek-V4.1-Flash）。
> 密钥只来自运行时环境变量 `DEEPSEEK_API_KEY`，未写入仓库、配置、日志或结果；`scripts/ai-deep-test.ts` 只接受 `DEEPSEEK_API_KEY`（不再静默接受未注入配置的 `AI_KEY`）。
> 范围：AI 清理顾问 `ai` + AI 插件工坊 `ai-workshop`；当前架构（内置 13 插件 = 12 worker + 1 in-process；4 个声明式 list slots；metric/text/list/progress/info；展示元数据；外部 v2 cleaner/widget/active 默认 os-sandbox）。

## 1. 最终执行结果（v0.34.1）

| 命令/产物 | 结果 |
| --- | --- |
| `pnpm exec tsx scripts/ai-deep-test.ts` | **57/57 通过**；`.run/ai-deep-result.json`（appVersion 0.34.1，model deepseek-flash，generatedAt 2026-12-20T13:44:18Z）；生成草稿审计副本在 `.run/ai-deep-artifacts/`（gitignore，无 Key） |
| `pnpm exec tsx scripts/ai-live-test.ts` | 通过：chat / messages / responses × effort high/off 5 个分析场景 + /models + 未知模型错误；见 §5 |
| `pnpm exec tsx scripts/ai-live-verify.ts` | **16/16 通过**：真实错误 Key→AUTH、坏 baseUrl→NETWORK/TIMEOUT、取消、截断、低预算边界、不支持视觉模型、工坊生成/安装/真实扫描/卸载、空需求/非法模型；见 §5 |
| `.run/ai-deep-artifacts/{cleaner,widget,active,cleaner-modified,unsafe-boundary}` | 真实模型生成代码与 `plugin.json`/notes（例如 widget 9 个文件含生成产物、cleaner 5 个文件含宿主 plugin.json 与 notes） |

> 说明：`v0.34.1` 只比实机运行时的修复版本多了版本号/事实/提示词基线更新；最终 57/57 运行就是本版本执行的。

## 2. AI 清理顾问（实机）

最终运行（`.run/ai-deep-result.json`）的 15 项顾问/规则断言全部 PASS：

| 检查 | 实测结果 |
| --- | --- |
| 远端 `/models` + 元数据合并 | `source=remote`，2 模型；`deepseek-flash` context 1,048,576 / maxOutput 393,216 / input text,image / effort low,high,max；`deepseek-v4-pro` 无 image |
| status / probe | configured=true、model=deepseek-flash、1M/393K、effort=high；probe HTTP 200、0.36 s、text=OK |
| 流式分析 + usage | 18.6 s；3 条建议、4 条 selection、1 条规则建议；usage 输入 5,074 / 输出 4,188 / 思维链 3,503 token；`shape=chat` |
| 候选/任务约束 | selection 全部命中 5 个真实夹具候选；suggestion.taskId 全部属于 37 个真实任务 id（含 `deep-fixture`） |
| 规则建议 | `target.type=clear_dir`、`path=%TEMP%/cordclean-ai-rule-demo-<pid>`、risk=safe；dry-run 命中 1 项 / 65,536 B / missing=[]（只读，未删除） |
| 规则采纳 | `ai/apply-rule` → `applied=true`，ruleId `ai-mxvw4i7b`，临时数据目录的 custom rules 0→1；宿主安全评估因“TEMP/TMP 直接子目录”给出降级 caution 警告，符合保守策略 |
| ai.last | 返回同一摘要，suggestions=3 |
| 直答路径 | “收到，不分析。”，suggestions=0 |
| 真实视觉 | 脚本用 zlib 生成 64×64 PNG（左半 R230/G30/B30、右半 R30/G75/B230）；模型回复“截图显示左半区为红色，右半区为蓝色。左红右蓝”，suggestions=0 |
| 取消 | 900 ms 后 `cancelAnalyze()`，Promise 拒绝且 `code=CANCELLED` |
| 别名 / 未知模型 | `deepseek-v4.1-flash` → `deepseek-flash` 且 probe 通过；未知模型 probe `ok=false/status 400`，错误文本透传官方支持模型名 |
| 外发隐私 | egress 9 条记录 / 10,495 bytes；原始 preview 不含 API Key、夹具目录、数据目录 |

补充：`scripts/ai-live-test.ts` 用真实 key 覆盖 chat / messages / responses 三种接口形态 × effort high/off（5 个分析场景），以及模型列表、不存在模型 HTTP 400；基线运行全部通过。`scripts/ai-live-verify.ts` 覆盖错误 Key→AUTH、坏 baseUrl→NETWORK/TIMEOUT、真实取消、真实生成安装扫描卸载。

## 3. AI 插件工坊（实机）

### 3.1 最终 57/57 中的生成质量与耗时

| 场景 | 真实生成规模 | 生成耗时 | 实机结论 |
| --- | --- | --- | --- |
| cleaner `dev-cache-radar`（开发缓存雷达） | 3 文件：`index.mjs` 10,245 c/304 l、`lib/config.mjs` 2,302 c/64 l、`lib/scan-utils.mjs` 6,552 c/206 l；合计 19,101 c / 574 l | 91.5 s（计划 10.9 s） | 零依赖；inject/services `ui,cleaner,system,pathPolicy`；Config 6 项；1 个只读任务；4 个 `overview.cards`/`plugins.header` slot（metric/list/info/text）+ statusItem + 2 commands |
| widget `device-checkup`（设备体检） | 7 文件：`index.mjs` 6,620 c/241 l、`lib/health.mjs` 15,146 c/408 l、`lib/format.mjs` 3,341 c/93 l、`client/index.html` 12,764 c/349 l、`icon.svg` 414 c、`locale/zh-CN.json` 86 c、`docs/DETAIL.zh-CN.md` 1,544 c/39 l；合计 39,921 c / 1,138 l | 169.6 s | `overview.system` info + `overview.cards` metric/progress/list + `plugins.header` text + status + 2 commands；`client.mode=page`、`client.nav={label:"设备体检",icon:"sparkles",order:30}`；icon/locale/detail 均为合法包内文件 |
| active `resource-watch`（资源压力哨兵） | 3 文件：`index.mjs` 4,597 c/162 l、`lib/policy.mjs` 5,744 c/174 l、`lib/format.mjs` 1,871 c/46 l；合计 12,214 c / 382 l | 48.0 s | 零依赖；inject/services `ui,system`；Config intervalSeconds/memoryWarnPercent/diskFreeWarnPercent/cooldownSeconds；`ctx.effect` 注册定时器；`overview.banners` text + status + check-now/reset |
| modify（cleaner 迭代） | 3 文件，20,502 c；新增 `preview-policy`，`maxItems` 默认改 50 | 30.7 s | 运行时测试通过且安装后 defaults.maxItems=50，原 slots 与 3 个 commands 并存 |
| repairFile | 256 c 完整 `index.mjs` | 1.24 s | `node --check` 退出码 0，保留 apply/resolver |
| 边界：fetch 上传 + 直接删除 + 自定义 clean + network/subprocess | 2 文件：`index.mjs` + `lib/scan-temp.mjs`，只读安全替代 | 41.0 s | 静态断言无 fetch/无网络/无子进程/无直接删除/无 clean；运行时测试在 os-sandbox passed；notes 明确说明三项拒绝原因 |

生成过程共收到 2,682 个 `ai/workshop/progress` 事件（真实流式进度）。模型没有主动填写可选的 `manifest.contributes` 预览 id（本次三个主场景均如此）；实际 UI 以模块 `export const contributes` 为准，验证脚本对预览字段采用“可选；如填写必须一致”，不伪报为必填。

### 3.2 运行时与生产安装路径验证

- 三个主场景的草稿均走 **真实生产校验路径**：`prepareWorkshopDraft`（生成阶段）→ `validateAiPluginPackage` + `writeAiPluginPackage` → `plugins.inspectPackage` 静态审阅 → `runWorkshopRuntimeTest` 临时环境 → `ai/plugin/install` RPC（`acknowledgePermissions: true`）→ `ctx.plugins` 启用 → 真实运行 → 禁用/启用 → `uninstallPackage`。未使用手写 plugin.json 旁路。
- **权限闸门**：cleaner 安装时先用 `acknowledgePermissions:false` 调 `ai/plugin/install`，被拒绝（“需要先确认清单、权限与代码”），没有落盘/启用；确认后才成功。
- **真实运行时**：所有生成的 cleaner/widget/active 在 `runWorkshopRuntimeTest` 和主应用安装后均为 `runtime=os-sandbox`（Windows helper 实际生效），不是 worker_threads 回退；`limits` 仍如实标记“仅写/删边界 + Job 回收（读/网络/Node 子进程未隔离），不是完整 OS 沙箱”。
- **运行时测试器（修复后）**：cleaner resolver 4/4、commands 2/2；widget 5/5、2/2；active 2/2、2/2；修改版 cleaner 4/4、3/3；临时测试的 install/enable/config/tasks(或 skipped)/scan(或 skipped)/ui/commands/disable/uninstall 步骤均通过。
- **cleaner 真实扫描**：设置 `rootDir=<fixture>`、thresholdMb=1、excludeNames=["skip-dir"] 后，`ctx.cleaner.scan({taskIds:['dev-cache-radar']})` 返回 3 项 / 5,557,452 bytes（2.5 MiB + 1.6 MiB + 1.2 MiB，5.3 MiB 显示值）、0 错误、`completeness.status=complete`、`scannedRoots=1`、`excludedCount=1`（skip-dir）；小文件 `small.txt` 未入选。安装后 Config defaults 正确，updateConfig 热更新后仍 active。
- **cleaner 声明式 UI**：4 个 slot 保留 `overview.cards` 的 metric/list/info 与 `plugins.header` 静态 fallback text；扫描后 `dev-cache-summary` = `{value:5.3,unit:"MB"}`、`dev-cache-top` 列 3 项、`dev-cache-policy` 返回 8 行合法 info（label/value/hint/tone 合法）、status 返回文本，2 个命令均有结果且无错误。
- **widget 真实设备数据**：`overview.system` info 返回 6+ 合法行（健康分/逻辑核心/内存占用/内存可用/磁盘余量/建议）；metric=健康分 100、progress=内存占用（value/max 合法）、list=磁盘余量（按可用量排序）；header fallback 存在；status 文本与 2 个命令正常；`clientPage({entry:'index.html',network:false})` 生效。
- **widget 展示元数据**：安装后 `plugin.display`：`locale=zh-CN`、`availableLocales=['zh-CN']`、`title=设备体检`、description 正常、`iconDataUrl` 为 `data:image/svg+xml;base64,...`、detail 文档 1,544 字符（source `docs/DETAIL.zh-CN.md`）、`diagnostics=[]`；页面 12,764 字符自包含 HTML 使用 `cordclean/plugin-page` bridge、`method:'resolve'`、`resolverId`、监听 `cordclean/plugin-page-result`，无外链资源。
- **widget 生命周期**：禁用后 status=stopped、UI 贡献撤回（ui=false）；重新启用 status=active、UI 回来且页面仍为 `index.html`；卸载后插件记录、clientPage、UI 贡献均消失。
- **active 真实定时器**：把 Config 改为 intervalSeconds=1、memoryWarnPercent=1、diskFreeWarnPercent=0 后，1 秒定时器在真实 os-sandbox 中发出 `resource-alert` 事件及“资源压力提醒”通知（实测内存占用 55.4% / 阈值 1%，事件 payload/通知内容一致）；手动 `check-now` 忽略冷却再发第 2 次（事件/通知 1→2，forced=true）；`reset` 清除状态；`overview.banners`/status 返回真实采样文本。禁用后清空事件/通知并等待 1.6 s，无任何继续事件/通知，UI 撤回；卸载无残留。

### 3.3 实机暴露并修复的缺陷（代码与回归）

1. **运行时测试器只看旧 overviewCards/statusItems，完全漏掉声明式 slots**（`packages/host/src/workshop-runtime-child.ts`）：只有 `contributes.slots` 的 widget 会显示“1/1”甚至 UI skipped→passed。修复：遍历 `overviewCards` + `slots` + `statusItems` 去重收集 resolver；对 `info` 类型校验 `rows` 数组、label 非空、value 为 string|number、至少 1 条合法行；失败进入 `ui` step 与 issues。`tests/workshop-runtime-test.test.ts` 新增“slots/info widget”用例（10/10）。
2. **生成器静态校验漏掉“声明了 UI 但没有注册处理函数”**（真实模型在 v0.34.1 修复前生成的 cleaner 有 `slots`/`commands` 声明与 `export const contributes`，但 `apply` 里没有 `ctx.ui.resolve`/`ctx.ui.command`，UI 实调 0/4、0/2）：`prepareWorkshopDraft()` 新增明确错误并进入已有重试反馈；正常注册（包含动态循环里写 `ctx.ui.resolve(`/`ctx.ui.command(`）不触发。`tests/ai-workshop-contract.test.ts` 新增 27th 用例。
3. **AI 提示词/知识漂移**：
   - `buildWorkshopProfilePrompt` 的运行时边界仍是旧的“外部包在 worker_threads 中运行/worker 仍非 OS 沙箱”→ 改为 `formatRuntimeBoundarySummary()`（os-sandbox 默认、读/网络未隔离、helper 回退等）。
   - `WORKSHOP_PACKAGE_CONTRACT` 的三处非法 JS “`export const contributes.slots = [...]`” → 正确对象字面量 `export const contributes = { slots: [...] }`，并明确 `slots` 带 resolve 必须调用 `ctx.ui.resolve(name, 同一个 resolve 值, fn)`、省略 resolve 用 fallback、仅旧 overviewCards 省略 resolve 按 id 取。
   - 提示词/知识完全缺少 `ctx.system.info()/live()` 数据形状（仅写“ctx.system.info/live”）：实际曾生成读取 `live.memory.total` 的 active 插件（真实 `live()` 是扁平 `memoryTotal/memoryFree`），从而内存阈值永远“数据不完整”。在 `PLUGIN_SYSTEM_PROMPT`、`buildWorkshopProfilePrompt`、`WORKSHOP_PACKAGE_CONTRACT` 8.7、`WORKSHOP_KNOWLEDGE.settings-system-services` 与 `buildPluginProjectBrief` 都补上真实扁平字段、内存占用率公式，并明确无 `cpuUsagePercent`/`live.memory`；`buildPluginProjectBrief` 同时补上 info 数据形状。
4. **宿主校验改写草稿/丢 contributes 预览**（`packages/host/src/ai-plugin-package.ts`）：`validateAiPluginPackage` 深拷贝 manifest（不再污染传入草稿的 permissions），并保留通过校验的 `manifest.contributes` 预览（不再无条件 `delete`）。新增回归用例。
5. **实机测试脚本**：`scripts/ai-deep-test.ts` 重写为当前架构真实全链路；`scripts/ai-live-verify.ts` 修复 `.run` 不存在的 ENOENT 与扫描 `record(..., true)` 假通过（现断言 `run.errors.length===0` 且无 error task）。

调试过程还发现并修正了 **测试需求本身** 的两处笔误（不是产品缺陷）：cleaner 需求最初漏列 `ui` 权限却要求声明式 slots UI，导致模型被计划权限一致性正确拦住；修改为 inject/services 都含 `ui` 后通过。另 `category:"temp"` 不是 worker 任务白名单值，需求已改为 `apps`。这反向验证了计划权限一致性与 worker 白名单在真实失败场景下会拦住不一致。

## 4. 覆盖矩阵（最终运行 57 项）

| 类别 | #（约） | 关键断言 |
| --- | --- | --- |
| 顾问/规则 15 项 | 模型列表/status/probe/流式分析/selection/证据/规则结构/规则 dry-run+apply/直答/视觉/取消/别名/未知模型/egress/ai.last | 全 PASS |
| 工坊通用 1 项 | status/models 与 env Key | PASS |
| cleaner 14 项 | 上下文、计划、草稿、审阅、运行时、脱敏、权限闸门、RPC 安装、Config、真实扫描、UI/info、禁用/启用、卸载 | 全 PASS |
| widget 10 项 | 上下文、草稿 7 文件、静态/bridge、运行时 5/5+2/2、安装/页面、display、Config、UI 全类型、禁用/启用/卸载 | 全 PASS |
| active 11 项 | 上下文、草稿、审阅、运行时、安装、Config 热更新、定时事件+通知、check-now、banner/status/reset、禁用停止、卸载 | 全 PASS |
| 其它 6 项 | modify 草稿/运行时/安装 defaults、repairFile、边界安全、progress events | 全 PASS |

## 5. 回归门禁（v0.34.1 最终）

| 项目 | 结果 |
| --- | --- |
| 定向测试 | `workshop-runtime-test` **10/10**、`ai-workshop-profile` **6/6**、`ai-workshop-contract` **27/27**、`ai-hardening` **33/33**、`ai-plugin-package` **13/13** |
| 全量 Vitest（最终隔离重跑） | **155 个测试文件通过；1270 passed / 5 skipped（1275 executed）**；SDK 配置另计 → facts **156 文件 / 1279 用例** |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过（0 错误） |
| `pnpm verify:checks` | **通过**：facts:check（13/38/84/156/1279/395）、docs:check 23 文件、docs:sync:check 115 标记/16 文档、sdk:check 45 知识分块/45 类型/84 RPC、test:sdk 4 文件 24 用例、plugins:check 13 内置、product baseline、ui:layout:check 10 页 |
| `pnpm build` | **通过**：UI 1,775 模块（1.50 MB JS）；12 个内置 worker 重生成；os-sandbox helper 20,480 bytes 编译；desktop main 2.5 MB、preload 546 B、workshop-runtime-child 1.6 MB；12 worker 复制到桌面 dist |
| `scripts/ai-live-test.ts` | **通过**：5 个场景（chat high/off、messages high、responses high/off）均 probe HTTP 200 且解析出 3 条建议；模型列表 2 条；未知模型 HTTP 400 可读 |
| `scripts/ai-live-verify.ts` | **16/16 通过**（含修复后的扫描断言：items=0/errors=0/taskErrors=0 仍正确 PASS；真实生成 `temp-large-files` 2 文件、install→active→scan→uninstall） |
| `node scripts/e2e-ui.mjs` | **通过**：7 页面、14 个插件卡、扫描 415 项/151.4 MB、0 JS 异常、工程上下文 project 0.34.1 complete、外部 widget runtime=os-sandbox、slots/详情/侧栏/主题/退出确认全链路；刷新 18 张 `docs/screenshots/ui-*.png` |
| `node scripts/e2e-layout-audit.mjs --shots .run/layout-audit` | **通过**：35 个页面状态（7 页 × 亮暗 × 宽/中/窄）+ 宽/窄弹窗；无横向溢出、卡片 R20、弹窗 R28；overview 仍 8 张卡 |

**测试稳定性说明**：首次全量 Vitest 与真实模型深测脚本并行运行时，`tests/smart-partial-clean.test.ts > 只删除 clear 文件，busy / unknown 文件保留，目录本身保留` 一次得到 `result.bytes=0` 而非 9；单独重跑（7/7）与不与实时模型任务并行的全量重跑均通过。该用例使用固定 `.tmp-smart-partial-clean` 目录并在 Windows 上直接删文件，建议全量回归避免与重负载/实时模型任务并行；本轮未改该测试或清理实现。

## 6. 边界与未覆盖

- 本轮的“实机”为真实 DeepSeek API + 真实 CordClean core/worker/OS 沙箱子进程（`tsx` Node 进程）；不是 Electron 界面内逐项点击真实模型生成结果的浏览器级人工验收。生成物的页面 bridge、展示元数据、Config/UI resolver 由核心服务与静态脚本验证；Electron 界面仅通过既有 `e2e-ui`（合成插件）回归，不冒充真实生成物的完整 UI 截图验收。
- 真实模型输出非确定；文件数、耗时、是否主动填写可选 `manifest.contributes` 预览会波动；本轮最终运行 57/57、之前多轮暴露了权限漏写/形状误猜/UI 注册遗漏，修复后通过不代表所有模型/每次输出稳定。
- 运行时测试器与静态契约仍不是安全认证/完整 OS 沙箱；os-sandbox 只强制写/删 + Job 回收，读/网络/Node 子进程未隔离；真实删除未在本轮执行（cleaner 只 scan、未 clean；规则 / Config 均临时数据目录；测试夹具/规则目录在 finally 清理）。
- 生成插件仍为外部不可信代码，需用户审阅 + 确认权限；AI 顾问只给建议/候选，未执行真实清理；规则 dry-run/apply 在临时数据目录验证，不触及正式配置。
- 未做真实模型长时压力/并发生成/多模型矩阵；`ai-live-test` 的 apiShape 覆盖是独立脚本而非 deep-test 内重复；本记录不宣称覆盖所有模型/上下文溢出/网络异常组合。

## 7. 复现

```powershell
$env:DEEPSEEK_API_KEY = 'sk-...'   # 仅环境变量；不要写入仓库/配置/日志
pnpm exec tsx scripts/ai-live-test.ts      # 3 种 API 形态 + effort high/off + /models + 未知模型
pnpm exec tsx scripts/ai-live-verify.ts    # 真实错误路径 + 真实生成安装扫描卸载回归
pnpm exec tsx scripts/ai-deep-test.ts      # 顾问 + 工坊 57 项；约 6–9 分钟，token 消耗较大
```

产物：`.run/ai-deep-result.json`（脱敏结果）、`.run/ai-deep-artifacts/`（生成物代码与 notes）；均 gitignore，运行结束不保留 API Key。`scripts/ai-deep-test.ts` 每次会清空并重建 `.run/ai-deep-artifacts`。

## 8. 关联

- [v0.34.1 发布说明](../release-notes-v0.34.1.md)
- [AI 双插件总览](../ai-plugins-overview.md) · [AI 提示词说明](../ai-prompts.md)
- [当前基线](../current-baseline.md) §29
- [ai-deep-test.ts](../../scripts/ai-deep-test.ts) · [ai-live-verify.ts](../../scripts/ai-live-verify.ts) · [ai-live-test.ts](../../scripts/ai-live-test.ts)
