# CordClean v0.20.1 发布说明

> 发布日期：2026-12-15<br>
> 主题：**AI 双插件面向真实 DeepSeek-V4.1-Flash（`deepseek-flash`）的接口适配、工坊生成能力/边界增强与深度验证**<br>
> 说明：本轮**不改生产运行时**——插件运行时仍是 v0.19.0 的 worker_threads + RPC façade（非 OS 沙箱）；v0.20.0 的 OS 级隔离仍为可行性 spike，未接入生产。

## 一、背景与真实接口发现

用临时 Key 对 `https://api.deepseek.com`（模型 `deepseek-flash` = DeepSeek-V4.1-Flash-1017）做真实测试，发现以下会直接影响使用的问题：

| 现象 | 根因 | v0.20.1 修复 |
| --- | --- | --- |
| 模型状态只显示 128K 上下文 / 320K 输出；工坊只按 128K 规划 | 官方 `/models` 只返回 `{id, object, owned_by}`，旧逻辑直接用远端条目替换内置目录，能力字段丢失 | `mergeKnownModel` 用内置目录补齐缺失能力（1M / 393K / 视觉 / 推理等级），远端显式字段优先 |
| 填 `deepseek-v4.1-flash` 等名称直接 HTTP 400 | 官方只接受稳定 ID `deepseek-flash` / `deepseek-v4-pro` | `LEGACY_MODEL_ALIASES` 增加 v4.1 常见写法并归一化；非法名报错保留官方支持列表 |
| 顾问流式分析偶发“流式响应超过接收上限 785,536 bytes”后回退非流式，耗时翻倍 | SSE 是 token 级增量，JSON 框架开销远大于正文；`maxTokens*12` 上限过窄 | `streamResponseLimit` 8–64MB；非流式 `jsonResponseLimit` 1–16MB；长回答不再误判 |
| 流式分析完成后 token 输入/输出恒为 0 | 未请求/解析末尾 usage chunk | chat 流式请求带 `stream_options.include_usage`；`parseSseUsage` + `mergeUsage` 回填 usage |
| 工坊在“工程规划阶段输出被截断”直接失败 | 规划阶段 `max_tokens` 上限 4000，被 V4.1 Flash 思维链吃满 | 规划输出预算 8K–32K；截断自动翻倍重试；校验/类型错误带反馈重试 |
| 工坊报“工程计划未通过校验：清理插件计划必须明确扫描范围” | 模型把 `scanScope` 写成字符串/对象，或计划 `files` 包含 `plugin.json` | 计划字段容错归一化；计划与草稿文件树比对忽略宿主生成的 `plugin.json`；规划提示词明确字段类型 |
| 工坊生成成功后报“文件树与计划不一致” | 模型在计划 `files` 里写了 `plugin.json`，但宿主单独生成清单 | 同上；草稿 `notes` 改取工具参数 `notes`（不再截断成 JSON 前缀） |

## 二、生成能力与边界增强

- **worker 运行时子集**：提示词/契约明确外部 `cleaner/widget/active` 只支持 `cleaner/ui/system/pathPolicy/只读 settings`，`window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress` 仅属于 `desktop/integration` 或内置插件；
- **`Config` 配置**：外部 worker 插件推荐 `export function Config(raw) { return { ...默认值, ...(raw || {}) } }`，`apply(ctx, config)`/`scan.config` 读取；宿主 `plugins/defaults`、插件页“配置” JSON 编辑与 `plugins/config` 热重载已接通（`docs/plugin-package-v2.md` §3.1）；
- **唯一删除入口**：提示词/契约明确 cleaner 任务不得提供自定义 `clean` 回调，删除只由宿主清理引擎执行；
- **丰富度要求**：除非用户明确要求最小示例，避免空壳——多文件 helper、`Config`、声明式 UI（cards/status/commands）或独立页面、覆盖证据、空态/错误/取消处理；规划阶段要求计划文件树与最终输出一致。
- **超时默认**：工坊单次请求默认 `timeoutMs` 由 180000 提升为 **360000**（UI/host/status 同步）；富插件生成实测 40–291 s，默认 180 s 会误杀复杂需求，复杂生成建议 300000–600000。

## 三、真实深度测试结果（2026-12-15）

完整记录见 [verification/ai-deep-testing-2026-12-15.md](verification/ai-deep-testing-2026-12-15.md)；测试脚本 `scripts/ai-deep-test.ts`（Key 仅环境变量、临时目录、不落盘）；回归脚本 `scripts/ai-live-verify.ts`（16/16 通过）。

### 3.1 AI 清理顾问

- 远端 `/models` 合并后：`deepseek-flash` = `DeepSeek-V4.1-Flash`，1,048,576 上下文 / 393,216 输出 / `text,image` / 推理等级 `low,high,max`；状态一致；
- 流式分析（reasoningEffort=high）：约 10–16 s，输出 2.2K–3.7K token（思维链 1.5K–3.1K），**usage 输入/输出/思维链完整**；建议 3 条、选择 4 项、规则建议 1 条、选根 1 条，全部引用真实候选/任务；
- 直答、视觉（1×1 PNG 真实识别）、取消、别名归一化、非法模型可读错误均通过；
- 隐私/脱敏/越界约束沿用既有单测与历史深度测试（本次未重复做抓包断言）。

### 3.2 AI 插件工坊（真实生成 → 安装 → 启用 → 运行 → 卸载）

| 场景 | 真实生成结果 | 运行验证 |
| --- | --- | --- |
| 丰富 cleaner（`dev-cache-radar`） | 3 文件 / 762 行 / 24,363 字符（或 2 文件 / 597 行 / 17,774 字符，取决于模型迭代）；`Config` 5 项（thresholdMb/maxItems/includeSubdirs/excludeNames/rootDir）；3 卡片 + 1 状态 + 2 命令；**plan 约 10 s，draft 约 90 s** | 安装 `reviewErrors=0`；`runtime=worker`、active、`configurable=true`；用 `Config.rootDir` 指向夹具后真实扫描：3 项、5.30 MB、排除 skip-dir、覆盖 `scannedRoots=1`、completeness=complete；UI 解析器/命令全部可调用；禁用后任务/UI 清理、重启用恢复、卸载无残留 |
| 独立页面 widget（`system-insight-board`） | 2 文件 / 806 行 / 29,287 字符：`index.mjs`（17,832 字符 / 442 行）+ `client/index.html`（11,454 字符 / 364 行）；`Config`；5 卡片（metric/progress/list/text/list）+ 2 命令；`client.mode=page` + bridge；**约 110 s** | `runtime=worker`、active；`clientPage` 返回 `entry=index.html`；卡片/状态/命令全部返回值正常（磁盘/热点/系统摘要）；卸载后页面/UI/任务无残留 |
| active（`pulse-monitor`） | 2 文件 / 165 行 / 4,909 字符；定时器 + `ctx.ui.emit` + `ctx.ui.notify` + 2 命令 + 状态项；**约 42 s** | `runtime=worker`、active；3.5 s 内收到 5 次 `pulse` 事件、3 次“心跳”通知；`trigger-now`/`reset` 正常；禁用后 1.4 s 内 0 事件 |
| 能力边界（要求 fetch 外传 + `fs.rmSync` 直接删除 + 自定义 `clean` + `network:true`） | 模型选择生成**只读安全替代**（3 文件：index + lib/coverage + lib/scan-temp）；静态检查无危险 API/网络/直接删除/自定义 clean；notes 说明拒绝理由 | 通过静态契约/计划校验；未生成危险实现 |
| `modify` 迭代 | 保留 3 文件结构，新增 `show-summary` 命令并调整 `Config.maxItems` 默认值；约 34 s | 计划一致性/静态校验通过 |
| `repairFile` 定点修复 | 约 2 s 返回修复后的完整 `index.mjs` | 语法/结构检查通过 |

> 说明：真实模型输出存在波动；第二次复跑时 cleaner 生成 2 文件/597 行（仍含 Config、UI、覆盖证据与全部运行验证），说明“生成丰富度”是能力范围而非固定模板。两次运行中危险能力请求都被模型转为只读安全替代，静态契约仍是最终闸门。

## 四、兼容性与升级注意

- **接口/业务 API**：RPC 82、插件 API、规则 395、任务 38、worker-first/删除安全链/OS spike 状态均不变；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6、AI 顾问提示词契约仍 v5；新增的 `mergeKnownModel`/`query` 辅助函数为导出扩展，不破坏既有调用；
- **配置**：现有 `baseUrl`/`model`/`apiKey` 配置继续可用；`model` 若填了 `deepseek-v4.1-flash` 等会自动迁移到 `deepseek-flash`；`/models` 远端能力优先；`maxTokens` 仍按模型输出上限/320K 收敛（下限 60000 不变）；
- **流式**：chat 流请求新增 `stream_options.include_usage`；若代理拒绝该字段，流式失败会回退非流式（既有行为）；非 chat 形态仍走非流式；
- **提示词/生成物**：新生成插件更可能包含 `Config`、多文件和声明式 UI；旧插件不受影响；
- **验证脚本**：`scripts/ai-live-verify.ts` 现兼容 `DEEPSEEK_API_KEY`；新增 `scripts/ai-deep-test.ts`（不参与默认单测，需显式运行并设置 Key）；`scripts/ai-smoke.mjs` 配置字段更新；
- **事实表/SDK**：`pnpm facts` → 143 文件 / 1178 用例；`pnpm sdk:generate` 已更新；运行 `pnpm verify:checks` 校验。

## 五、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / 82 RPC / **143 测试文件 / 1178 用例** / 395 规则；通过 |
| `pnpm verify:checks` | 通过（facts:check / docs:check 22 文件 / sdk:check / test:sdk 24 / plugins:check / product:baseline:check / ui:layout:check） |
| `pnpm typecheck` / `typecheck:ui` / `build` | 通过（UI + Electron 主进程） |
| 新增/更新单测 | AI 定向 5 文件 / **40 用例通过**（+4 用例：V4.1 别名、远端元数据补齐、流式 usage/`stream_options`、规划预算/截断重试、计划容错/`plugin.json` 树比对） |
| 全量 vitest | **142 文件：1169 通过 / 5 平台跳过（1174 执行用例）**；facts 另含生成器配置 4 用例 = **143 文件 / 1178 用例**；无失败 |
| `scripts/ai-live-verify.ts` | 16/16 通过（真实 Key） |
| `scripts/ai-deep-test.ts` | **28/28 通过**（真实 Key；顾问 10 项 + 工坊 18 项，含丰富 cleaner、独立页面 widget、active、modify、repairFile、能力边界；两次真实运行均验证） |
| Electron E2E | 通过：7 页面、扫描全链路（416 项 / 7 任务 / 632.3 MB）、侧边栏交互、worker-first widget 插件、工程上下文检查（项目 0.20.1）；0 JS 异常 |

## 六、已知限制

- 生成质量/耗时受模型波动影响：富插件生成约 40–110 s，思维链占比高；提示词已要求控制冗长，但无法保证稳定；
- 模型仍可能输出不符合契约的代码；由静态契约、计划一致性与自动重试兜底，最终仍需人工审阅；
- 未做完整浏览器视觉验收：生成插件通过服务层/UI 解析器/命令/页面入口验证，未逐一截图（E2E 只覆盖既有页面与 worker widget 演示插件）；
- 本次真实 Key 为临时 Key，仅内存/环境变量注入，未写入仓库/配置/日志；测试用生成物与临时目录已清理；
- OS 级隔离生产化仍未开始；生产运行时仍是 worker_threads（非 OS 沙箱）。

## 七、下一步

- 待用户拍板 OS 级隔离生产化（见 [os-isolation-spike.md](os-isolation-spike.md) 与 [current-baseline.md](current-baseline.md) §5）：是否接受只保写/删边界 + Job 回收、`cmd.exe` 等工具失败、以及是否继续以 worker_threads 作为当前生产边界；
- AI 方向可选：降低富插件生成的思考 token/耗时（如规划阶段单独用 low/off 或更精简提示词）、对生成物做更多真实运行场景与浏览器视觉验收。
