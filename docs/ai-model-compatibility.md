# AI 模型与接口兼容策略（应对未来变化）

> 本文记录我们对 DeepSeek 官方接口的核对结果，以及「模型名/接口字段以后又变了怎么办」的约定。
> 目标：**模型名是数据，不是代码**；接口变化只改适配层，不改内核与界面业务逻辑。

## 1. 官方接口核对（2026-12-15 真实接口复验）

来源（官方文档）：

- [Your First API Call](https://api-docs.deepseek.com/)
- [Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing/)
- [Chat Completions API](https://api-docs.deepseek.com/api/create-chat-completion/)
- [Lists Models（GET /models）](https://api-docs.deepseek.com/api/list-models/)
- [Thinking Mode](https://api-docs.deepseek.com/guides/thinking_mode/)

### 1.1 当前模型 ID 与底层版本

| API 模型 ID（请求用） | 实际提供服务的版本 | 备注 |
| --- | --- | --- |
| `deepseek-flash` | **DeepSeek-V4.1-Flash-1017** | 官方推荐、本项目默认；支持文本 + 图片 |
| `deepseek-v4-pro` | DeepSeek-V4-Pro-0813 | 复杂推理，不支持图片 |

重要区别：

- **`DeepSeek-V4.1-Flash` 是「底层模型版本/显示名」，不是请求里的模型 ID**；请求里应写 `deepseek-flash`。
- **2026-12-15 实测**：POST `deepseek-v4.1-flash` 会返回 HTTP 400，并提示
  `The supported API model names are deepseek-flash, deepseek-v4-pro`。因此本项目把
  `deepseek-v4.1-flash`、`deepseek-v4.1-flash-1017`、`deepseek v4.1 flash` 等常见写法
  归一化为 `deepseek-flash`（Pro 同理），避免用户填写“版本别名”后请求失败。
- 官方明确指出旧 ID `deepseek-v4-flash`、`deepseek-v4-flash-vision-exp` 仍被接受，但对应模型已退役，请求会被路由到 DeepSeek-V4.1-Flash-1017 并按 Flash 计费。
- 更早的 `deepseek-chat` / `deepseek-reasoner` / `deepseek-coder` 已不是当前文档主推 ID。

### 1.2 接口形态与元数据

- OpenAI 兼容 base：`https://api.deepseek.com`；Anthropic 兼容 base：`https://api.deepseek.com/anthropic`。
- 官方同时提供 **Chat Completions、Responses API、Anthropic Messages API** 三种形态；本项目 `apiShape` 的 `chat` / `responses` / `messages` 与之一一对应。
- `GET /models` 的返回结构会随网关/版本变化：**2026-12-15 实测 DeepSeek 官方 `https://api.deepseek.com/models` 只返回 `{id, object, owned_by}`**（`deepseek-flash`、`deepseek-v4-pro`），不含上下文窗口/输出上限/视觉能力/推理等级；部分代理会返回更丰富的元数据。运行时以远端显式字段为优先，缺失字段由内置模型目录补齐（见 §2.2）。
- 聊天参数：`thinking: {type: enabled|disabled}`、`reasoning_effort: none|low|high|max`（`minimal`→`low`，`medium`/`xhigh`→`high`）、`max_tokens` 上限 384K、`stream`、`response_format` 等。
- 思考模式下 `temperature` / `presence_penalty` / `frequency_penalty` 无效；思维链在 `reasoning_content`。
- `stream` 流式响应在 chat 形态下可通过 `stream_options: { include_usage: true }` 在末尾获得 usage chunk；本项目的流式分析/工坊生成会请求并解析它。

## 2. 本项目的应对方式

### 2.1 稳定 ID + 别名表

- 请求始终发送**稳定 ID**（默认 `deepseek-flash`）。
- `packages/plugins/ai/src/config.ts` 维护 `LEGACY_MODEL_ALIASES`：官方明确说明的旧 ID → 稳定 ID（含 `deepseek-chat`、`deepseek-reasoner`、`deepseek-coder`、`deepseek-v4-flash`、`deepseek-v4-flash-vision-exp`），以及 2026-12 复验后补充的版本写法 `deepseek-v4.1-flash` / `deepseek-v4.1-flash-1017` / `deepseek v4.1 flash` / `deepseek-v4.1` → `deepseek-flash`，`deepseek-v4.1-pro` / `deepseek v4.1 pro` → `deepseek-v4-pro`。
- **未知模型名原样保留**：用户手填的新模型、代理模型、私有网关模型不会被改名。
- 迁移只发生一次，日志记录「旧名 → 新名」，配置保存后固化为稳定 ID。

### 2.2 `/models` 是显示名与能力的事实来源

- 界面候选列表优先来自 `/models`：ID 用于请求，`name` 用于「模型版本」展示，`context_window` / `max_output_tokens` / `input_modalities` 用于能力判断。
- **`mergeKnownModel`（v0.20.1）**：对内建已知模型（`deepseek-flash`、`deepseek-v4-pro`），远端 `/models` 缺失的字段由 `FALLBACK_MODELS` 补齐；远端显式提供的能力（例如代理声明 `max_output_tokens: 2000`）仍优先。修复前，官方 `/models` 只返回 ID，导致状态/请求上限退化为 128K 上下文与 320K 输出、工坊误以为模型只有 128K，模型选择器也丢失显示名/视觉/推理等级。
- 模型的上下文/输出上限会参与请求收敛：`max_tokens = min(用户配置, /models.max_output_tokens)`，不会静默抬高用户设置；兜底目录仅用于缺失字段，不再覆盖远端能力。
- 支持「手动输入模型名」：官方列表没有的 ID 也能用，界面明确提示「会原样发送」。

### 2.3 适配层隔离接口差异

- `adapters.ts` 负责三种形态的请求组装与响应解析；`http.ts` 负责超时/重试/SSE。
- 新参数优先通过 `extraBody` / `extraHeaders` 逃生舱验证；验证稳定后再进适配层。
- 流式失败自动回退非流式；两种路径共用同一套解析与 UI。
- **流式字节上限（v0.20.1）**：SSE 是 token 级增量，每个 chunk 重复 `choices[].delta` 等 JSON 框架；旧实现按 `maxTokens * 12` 限制（60000 tokens 仅 785KB），真实长回答/长代码会被误判“超过接收上限”并回退。现 `streamResponseLimit()` 至少 8MB、按 256 bytes/token 估算、最高 64MB；非流式 `jsonResponseLimit()` 至少 1MB、最高 16MB。
- **流式 usage**：chat 流式请求附带 `stream_options.include_usage`，`parseSseUsage` + `mergeUsage` 解析末尾 usage chunk；顾问流式分析不再出现“输入/输出/思维链全为 0”。`max_tokens` 仍包含思维链 token。
- 推理等级做了抽象映射（auto/off/low/medium/high/max），由适配层映射成官方的 `thinking` + `reasoning_effort`（OpenAI 形态）/ `reasoning` + `output_config`（Anthropic 形态）。

### 2.4 失败时的行为

| 变化 | 行为 |
| --- | --- |
| 模型改名 | 别名表迁移；未知名保留；界面可手动刷新 `/models` |
| 模型下线/返回 404 或 400 | 原始 HTTP 错误与厂商 message 透传到界面；不猜测、不自动重试无意义请求 |
| 新增参数 | `extraBody` / `extraHeaders` 直接加，不必重新发布 |
| 新增接口形态 | 新增一个 `ApiShape` 适配器；UI 配置项与探测/测试随之可用 |
| 流式接口异常 | 自动回退非流式；仍失败则给出明确错误 |
| `/models` 不可用或只返回 ID | 回退/补齐内置目录（已知模型保留 1M 上下文 / 393K 输出等能力）；界面显示实际来源 |
| 流式输出很长（含思维链/工具调用） | 放宽容量的 SSE 字节上限；仍失败才回退非流式；流式 usage 可解析 |

## 3. 以后模型名/接口又变了，按这个清单改

1. **先核对官方文档**：确认「请求 ID」「底层版本名」「旧 ID 是否仍被接受」「参数/路径是否变化」。
2. **只改别名表/适配层**：
   - ID 改名 → 更新 `LEGACY_MODEL_ALIASES` 与 `FALLBACK_MODELS` 兜底；
   - 字段改名 → 在 `adapters.ts` 增加映射，旧字段保留兼容；
   - 新形态 → 新增适配器与 `DEFAULT_PATHS`；
   - 新能力 → 优先从 `/models` 元数据读取，不写死版本号。
3. **更新测试**：
   - 别名迁移：`tests/ai-config-defaults.test.ts`；
   - `/models` 能力收敛：`tests/ai-model-metadata.test.ts`；
   - 流式/非流式：`tests/ai-stream-analyze.test.ts`、`tests/ai-sse.test.ts`。
4. **跑契约验证**：`pnpm typecheck && pnpm typecheck:ui && pnpm test`；有条件再用真实 Key 跑 `scripts/ai-live-verify.ts` 与 `scripts/ai-deep-test.ts`。
5. **更新本文档、验证记录与 README**，记录日期、旧 ID、新 ID、官方链接；真实 Key 只通过环境变量注入，不写入仓库/配置/日志。

## 5. 真实接口验证记录

- 2026-11-24：`docs/verification/ai-deep-testing-2026-11-24.md`（首次双插件真实模型矩阵、修复空输出重试）。
- 2026-12-15：`docs/verification/ai-deep-testing-2026-12-15.md`（V4.1 Flash 接口复验、元数据合并/别名/流式 usage/规划预算修复、AI 工坊丰富生成与能力边界深度测试、生成插件真实安装运行）。

## 6. 配置上下限（v0.20.2 起放宽，面向更强模型）

单一事实来源：`packages/shared/src/ai-limits.ts` 的 `AI_INTERFACE_LIMITS`（AI 顾问、AI 工坊、UI、服务、脚本共享）。旧值（60,000–320,000 tokens / 3s–10min / 最多 5 次重试）已不适合未来 1M+ 上下文、更长思维链与更长生成；v0.20.2 调整如下：

| 配置 | v0.20.1 旧值 | v0.20.2 新值 |
| --- | --- | --- |
| 最大输入 token 预算 `maxInputTokens` | 默认/下限 60,000；上限 320,000 | **默认 262,144；下限 131,072；上限 4,194,304** |
| 最大输出 token（含思维链）`maxTokens` | 默认/下限 60,000；上限 320,000 | **默认 131,072；下限 131,072；上限 1,048,576** |
| 超时 `timeoutMs` | 下限 3,000；顾问默认 90,000；工坊默认 360,000；上限 600,000 | **下限 10,000；顾问默认 300,000；工坊默认 600,000；上限 1,800,000** |
| 失败重试 `retries` | 0–5，默认 1 | **0–10，默认 2** |
| 未知模型回退能力 | 上下文 128,000 / 输出 320,000 | **上下文 1,048,576 / 输出 393,216**（对齐 V4.1 Flash；远端元数据仍优先） |
| 流式响应字节上限 | 8–64MB | **16–256MB**（按 256 bytes/token + 1MB 估算） |
| 非流式 JSON 字节上限 | 1–16MB | **4–64MB**（按 16 bytes/token + 1MB 估算） |

说明：

- 这些是**配置预算/超时/重试**的上下限，不是模型真实能力上限；实际请求仍按 `/models` 或内置模型目录的 `contextWindow`/`maxOutputTokens` 收敛（例如 V4.1 Flash 输出上限仍为 393,216，远端声明 2000 时仍收敛到 2000）；
- 旧配置会被规范化到新范围（例如 60,000 → 131,072；90,000 超时保留，仍在范围内；320,000 输出保留）；保存后固化为新值；
- 选择“下限也提高”的理由：未来模型（尤其推理模型）需要更大的最小输出预算与超时，避免默认配置挤占思维链/长代码；如果使用小输出代理模型，请在 `/models` 声明真实 `max_output_tokens` 或按需通过 `extraBody` 覆盖（注意：`extraBody` 优先级最高，可显式覆盖 `max_tokens`）；
- UI 输入框、`normalizeConfig`、工坊 `Config`、`service` 收敛、响应字节上限、重试循环上限（HTTP 最多 11 次尝试、工坊最多 11 轮）已全部同步；`pnpm facts`/单测覆盖。

## 4. 相关文件

- `packages/plugins/ai/src/config.ts`：默认值、别名、配置规范化
- `packages/plugins/ai/src/models.ts`：`/models` 拉取与内置兜底
- `packages/plugins/ai/src/adapters.ts`：三种形态的请求/响应适配
- `packages/plugins/ai/src/http.ts`：超时、重试、SSE
- `packages/plugins/ai/src/service.ts`：分析编排、能力收敛、探测
- `packages/ui/src/views/AiView.vue`：模型选择/手动输入/版本展示/状态栏
- `tests/ai-config-defaults.test.ts`、`tests/ai-model-metadata.test.ts`、`tests/ai-stream-analyze.test.ts`
