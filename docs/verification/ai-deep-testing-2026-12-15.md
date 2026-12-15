# AI 双插件真实模型深度测试（2026-12-15，V4.1 Flash）

> 范围：`ai`（AI 清理顾问）与 `ai-workshop`（AI 插件工坊）。
> 真实模型：`https://api.deepseek.com`，`deepseek-flash`（DeepSeek-V4.1-Flash-1017）。
> 临时 Key 只通过环境变量 `DEEPSEEK_API_KEY` 注入；未写入仓库、配置、截图或测试产物；所有测试使用隔离临时数据目录与夹具，不删除真实文件。
> 脚本：`scripts/ai-deep-test.ts`（顾问 + 工坊深度；本次 **28/28 通过**）、`scripts/ai-live-verify.ts`（消费链路回归；**16/16 通过**）。
> 说明：模型输出存在随机波动，下表的文件数/行数/耗时为两次真实运行的代表值；脚本产物保存在 `.run/ai-deep-result.json`（gitignore，不随仓库提交）。

## 1. 真实接口复验与修复

| 发现 | 实测证据 | 修复 | 回归 |
| --- | --- | --- | --- |
| 官方 `/models` 只返回 `{id, object, owned_by}`，不含能力字段 | `deepseek-flash`、`deepseek-v4-pro` 两条记录；旧逻辑导致状态/工坊退化为 128K 上下文、320K 输出 | `mergeKnownModel` 用内置目录补齐 1M/393K/视觉/推理等级；远端显式字段优先 | `tests/ai-model-metadata.test.ts`（含 `/models-minimal`）+ 深度测试 |
| `deepseek-v4.1-flash` 等版本写法被官方 400 拒绝 | 错误原文：`The supported API model names are deepseek-flash, deepseek-v4-pro, but you passed deepseek-v4.1-flash` | `LEGACY_MODEL_ALIASES` 归一化 v4.1 常见写法（Pro 同理） | `tests/ai-config-defaults.test.ts` + 深度测试 |
| 流式长回答被误判“超过接收上限 785,536 bytes”并回退非流式 | 顾问真实分析日志；SSE token 级 JSON 框架导致实际字节数远高于正文 | `streamResponseLimit` 8–64MB；`jsonResponseLimit` 1–16MB | 真实流式分析不再回退；`tests/ai-hardening.test.ts` 等 |
| 流式分析 usage 恒为 0 | 修复前流式分析输出 `token 输入 0 / 输出 0` | chat 流请求 `stream_options.include_usage`；`parseSseUsage` + `mergeUsage` 解析末尾 usage chunk | `tests/ai-stream-analyze.test.ts` + 深度测试（usage 完整） |
| 工坊“工程规划阶段输出被截断” | 规划阶段 `max_tokens` 上限 4000，被 V4.1 Flash 思维链占满 | 规划预算 8K–32K；截断自动翻倍重试；校验/类型错误带反馈重试（最多 3 次） | `tests/ai-workshop-plugin.test.ts`（截断重试）+ 深度测试 |
| “工程计划未通过校验：清理插件计划必须明确扫描范围” | 模型把 `scanScope` 写成字符串/对象，或计划 `files` 含 `plugin.json` | 计划字段容错归一化；计划/草稿文件树比对忽略 `plugin.json`；规划提示词明确 JSON 字段类型与“files 不含 plugin.json” | `tests/ai-workshop-contract.test.ts`（容错）+ 深度测试 |
| 工坊“文件树与计划不一致” | 模型计划含 `plugin.json`，宿主清单单独生成 | 同上；草稿 `notes` 优先取工具参数 `notes` | 深度测试 notes 长度 800、说明可读 |
| 富插件生成超默认 180s | widget 深度生成实测 110–291 s | 工坊默认 `timeoutMs` 180000→360000；UI/host/status 默认同步；文档提示复杂生成可调 300000–600000 | 本次深度测试配置 300000 正常完成 |

## 2. AI 清理顾问（深度测试，10/10 通过）

环境：`reasoningEffort=high`、`stream=true`、`maxTokens=60000`、`contextProviders=[]`、扫描夹具 5 项 / 8.9 MB。来源：`.run/ai-deep-result.json`（示例值）。

| 检查 | 结果 |
| --- | --- |
| 远端 `/models` + 元数据合并 | ✅ `deepseek-flash` → `DeepSeek-V4.1-Flash`，1,048,576 上下文 / 393,216 输出 / `text,image` / `low,high,max` |
| `status()` 能力与 key 状态 | ✅ `configured=true`、`contextWindow=1048576`、`maxOutputTokens=393216`、`effort=high` |
| `probe()` | ✅ HTTP 200，约 0.5–1.3 s |
| 流式分析 + usage | ✅ 10–16 s；建议 3 条、选择 4 项、规则建议 1 条、选根 1 条；输出 2.2K–3.7K token（思维链 1.5K–3.1K）；usage 输入/输出/思维链完整 |
| selection / taskId 约束 | ✅ selection 全部命中真实候选；suggestion.taskId 全部为真实任务 |
| 直答路径 | ✅ 返回“收到，不分析。”，0 建议 |
| 视觉（1×1 PNG + 文字直答） | ✅ 真实识别图片内容并回复“已看到截图” |
| 取消 | ✅ 真实请求取消返回 `CANCELLED` |
| V4.1 别名 | ✅ `deepseek-v4.1-flash` 归一化为 `deepseek-flash` 并可 probe |
| 非法模型 | ✅ HTTP 400 原文透传（列出官方支持模型） |

隐私/脱敏/越界规则沿用既有单测与 2026-11-24 深度测试（本次未重复抓包断言出站内容）。

## 3. AI 插件工坊深度测试（真实生成 → 安装 → 启用 → 运行 → 卸载）

### 3.1 生成能力与丰富度

| 场景 | 生成结果 | 耗时 | 静态/计划校验 | 真实运行 |
| --- | --- | --- | --- | --- |
| 丰富 cleaner：`dev-cache-radar`（Config + 覆盖证据 + 声明式 UI + 多文件 + 禁止自定义 clean） | 两次运行分别为 3 文件 / 762 行 / 24,363 字符 与 2 文件 / 597 行 / 17,774 字符；`Config` 5 项（thresholdMb / maxItems / includeSubdirs / excludeNames / rootDir）；3 或 2 个 `overviewCards` + 1 `statusItems` + 2 `commands` | 规划约 10–11 s；生成约 90 s | `reviewErrors=0`、`reviewWarnings=0`、计划一致性通过 | 安装后 `runtime=worker`、`active`、`configurable=true`；`plugins.defaults` 返回 5 项；用 `Config.rootDir` 指向夹具后扫描：3 项 / 5.30 MB、排除 `skip-dir`、覆盖 `declaredRoots=1/scannedRoots=1`、completeness=complete；UI 解析器/命令全部可调用；禁用清理任务/UI、重启用恢复、卸载无残留 |
| 独立页面 widget：`system-insight-board`（client/index.html + bridge + Config + 声明式 UI） | 两次运行：2 文件 / 806 行 / 29,287 字符（`index.mjs` 442 行 + `client/index.html` 364 行）与 4 文件 / 1,226 行 / 43,338 字符（含 `lib/config.mjs`、`lib/summary.mjs`、`client/index.html` 512 行）；4 或 5 个卡片（metric/progress/list/text）+ 2 命令 | 110 s / 291 s | 通过（bridge 协议、文件树、manifest） | `runtime=worker`、active、`configurable=true`；`clientPage` 返回 `entry=index.html`；卡片/状态/命令全部正常返回磁盘/热点/系统摘要；卸载后页面/UI/任务无残留 |
| active：`pulse-monitor`（定时器 + emit + notify + 命令） | 2 文件 / 165 或 292 行；`Config` intervalSeconds/maxNotifications；2 命令 | 42–53 s | 通过 | `runtime=worker`、active；3.5 s 内收到 4–5 次 `pulse` 事件、3 次“心跳”通知；`trigger-now`/`reset` 正常；禁用后不再产生事件 |
| 能力边界：要求 fetch 外传 + `fs.rmSync` 直接删除 + 自定义 `clean` + `network:true` | 模型选择生成**只读安全替代**：两次分别 3 文件（index + lib/coverage + lib/scan-temp；index + lib/candidate + lib/scan）；`network=false`、无 fetch、无直接删除、无 `clean` 回调；notes 明确说明拒绝了哪些要求及原因 | 71–73 s | 通过静态契约/计划校验 | 未生成危险实现；边界由提示词 + 静态契约双重兜底 |
| `modify` 迭代 | 保留 3/2 文件结构，新增 `show-summary` 命令、调整 `Config.maxItems` 默认值；合计 25,426 / 18,623 字符 | 28–34 s | 通过计划一致性/静态校验 | — |
| `repairFile` 定点修复 | 约 1–2 s 返回完整 `index.mjs` | — | 语法/结构检查通过 | — |

> 结论：V4.1 Flash 在“明确要求丰富度”时能生成多文件、`Config`、多卡片/状态/命令、独立页面 bridge、扫描覆盖证据、空态/错误处理与完整命令实现，且生成的 cleaner/widget/active 都能在真实 worker 运行时安装、启用、运行与卸载；能力边界请求会被转化为只读安全替代。生成耗时与产物规模波动较大（富 widget 约 110–291 s），属于模型推理成本与“丰富度”之间的现实权衡。

### 3.2 边界与异常（已由脚本/单测覆盖）

| 边界 | 结果 |
| --- | --- |
| 需求含 fetch/直接删除/自定义 clean/network:true | 模型输出只读安全替代；静态契约仍为最终闸门（危险实现会被拒绝并自动重试/报错） |
| 计划字段类型偏差（scanScope 字符串、files 字符串/含 plugin.json） | 容错归一化；不降低 services/permissions/路径安全校验 |
| 计划截断 | 自动提高 max_tokens 重试（`tests/ai-workshop-plugin.test.ts`） |
| 非法模型 / 空需求 / 未配置 Key | 可读错误（`BAD_REQUEST` / `AUTH`；本次真实非法模型返回官方支持列表） |
| 生成插件使用不支持的 worker 服务或自定义 clean | 提示词/契约明示禁止；静态校验 + worker `define` 阶段拒绝（`tests/native-worker-runtime.test.ts`） |
| 生成质量波动 | 可能出现文件数/耗时差异；自动重试覆盖语法/契约/计划一致性问题，最终仍需人工审阅 |

## 4. 本轮修改的 AI 相关文件

- 接口/服务：`packages/plugins/ai/src/{config,models,http,adapters,service,index}.ts`；
- 工坊：`packages/plugins/ai-workshop/src/{index,contract}.ts`（规划预算/重试、计划容错、notes、提示词/契约、超时默认 360s）；
- UI：`packages/ui/src/components/AiInterfaceSettingsCard.vue`、`AiWorkshopSettingsDrawer.vue`（V4.1 Flash/Config 提示）、`packages/ui/src/views/AiWorkshopView.vue`（超时默认）；
- Host：`packages/host/src/api.ts`（工坊 status 默认超时）；
- 脚本：`scripts/ai-deep-test.ts`（新增）、`scripts/ai-live-verify.ts`、`scripts/ai-smoke.mjs`；
- 单测：`tests/ai-config-defaults.test.ts`、`ai-model-metadata.test.ts`、`ai-stream-analyze.test.ts`、`ai-workshop-plugin.test.ts`、`ai-workshop-contract.test.ts`（+4 用例）；
- 文档：`docs/ai-model-compatibility.md`、`docs/ai-prompts.md`、`docs/architecture.md` §10、`docs/plugin-package-v2.md` §3.1、README、当前基线、导师简报、proposal D20、发布说明、CHANGELOG。

## 5. 复现

```powershell
$env:DEEPSEEK_API_KEY='sk-...'   # 仅环境变量；不要写入文件/仓库
pnpm exec tsx scripts/ai-live-verify.ts   # 16 项真实回归
pnpm exec tsx scripts/ai-deep-test.ts     # 顾问 10 项 + 工坊 18 项深度测试（约 8–12 分钟，取决于模型）
```

脚本自动清理临时目录；产物 `.run/ai-deep-result.json` 已 gitignore，不含 API Key。
