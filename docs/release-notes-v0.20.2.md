# CordClean v0.20.2 发布说明

> 发布日期：2026-12-15<br>
> 主题：**AI 接口配置上下限放宽（面向更强模型）+ 内置插件在新架构下的升级改造可行性评估**<br>
> 说明：OS 级隔离生产化按用户要求暂缓（明天再议）；生产运行时仍是 v0.19.0 的 worker_threads + RPC façade（非 OS 沙箱）；本轮**未改写内置插件运行时**，仅完成分级评估与路线建议。

## 一、AI 接口配置上下限放宽

单一事实来源：`packages/shared/src/ai-limits.ts` 的 `AI_INTERFACE_LIMITS`；AI 顾问、AI 工坊、UI、服务层、host 状态回退、脚本与测试统一使用。

| 配置 | v0.20.1 旧值 | v0.20.2 新值 |
| --- | --- | --- |
| 最大输入 token 预算 `maxInputTokens` | 默认/下限 60,000；上限 320,000 | **默认 262,144；下限 131,072；上限 4,194,304** |
| 最大输出 token（含思维链）`maxTokens` | 默认/下限 60,000；上限 320,000 | **默认 131,072；下限 131,072；上限 1,048,576** |
| 超时 `timeoutMs` | 下限 3,000；顾问默认 90,000；工坊默认 360,000；上限 600,000 | **下限 10,000；顾问默认 300,000；工坊默认 600,000；上限 1,800,000** |
| 失败重试 `retries` | 0–5，默认 1 | **0–10，默认 2** |
| 未知模型回退能力 | 上下文 128,000 / 输出 320,000 | **上下文 1,048,576 / 输出 393,216**（对齐 V4.1 Flash；远端元数据优先） |
| 流式响应字节上限 | 8–64MB | **16–256MB**（256 bytes/token + 1MB） |
| 非流式 JSON 字节上限 | 1–16MB | **4–64MB**（16 bytes/token + 1MB） |

实现细节：

- `normalizeConfig` / Config schema / 工坊 Config 均按新范围规范化；旧配置自动迁移到新下限（60,000→131,072；320,000 输出保留；旧超时仍在范围内者保留）；
- 实际请求仍受模型能力约束：`max_tokens = min(配置, 模型输出上限, 上下文窗口保留, 1M 上限)`；V4.1 Flash 仍为 393,216 输出 / 1,048,576 上下文；远端 `/models` 声明 2000 输出时仍收敛到 2000；`extraBody` 仍可显式覆盖 `max_tokens`；
- HTTP 重试尝试上限 6→11（`retries` 最大 10），AI 草稿与工坊生成重试轮次上限 5→11；顾问分析自动扩容重试使用新上下限；
- 响应字节上限同步放宽（`streamResponseLimit`/`jsonResponseLimit`），避免 128K–1M 输出被误判超限；
- UI：AI 顾问接口设置卡、工坊设置抽屉的输入框 `min/max/step` 与提示更新；AI 顾问/工坊页的默认值与旧配置迁移、一键翻倍输出上限（按新上限）、工坊默认超时（600s）、host 状态回退与脚本 `ai-live-verify`/`ai-smoke` 同步；
- 真实接口探测：`max_tokens=131072` 对 `https://api.deepseek.com`（`deepseek-flash`）返回 HTTP 200（约 1.1s，finish=stop）。

**取舍说明（请确认是否符合预期）**：本次按“上下限都提高”实现——下限从 60K 提到 128K（输入默认 256K）、超时下限 3s→10s、重试上限 5→10；对不声明输出上限的未知代理模型，默认会发送更高的 `max_tokens`（131072）。如更希望“下限降低、上限提高”（兼容小模型/小代理），只需改 `AI_INTERFACE_LIMITS` 一处即可调回/调整。

## 二、内置插件新架构升级改造评估

文档：[docs/builtin-plugin-upgrade-assessment.md](builtin-plugin-upgrade-assessment.md)。结论：**能升级，但不能全部一键迁移**；12 个内置插件分为三类（对 Worker-first 与未来 OS 独立子进程同样成立）：

| 类别 | 插件 | 判断与所需工作 |
| --- | --- | --- |
| **A 类：可优先 Worker-first 试点（4）** | `shortcuts`、`empty-dirs`、`large-files`、`duplicates` | 只读扫描 + 候选上报，删除走宿主引擎；`shortcuts` 依赖最少（S，可先做）；`empty-dirs`/`large-files`/`duplicates` 还需 worker `settings.onChange`/设置变更通知与 `Config` 函数化；大目录/哈希需性能基准 |
| **B 类：需宿主清理代理协议（4）** | `recycle`、`startup`、`registry`、`leftovers` | 自定义 `clean` + `deleteInternal` / 注册表读写 + `.reg` 备份；worker 当前拒绝自定义 clean 且无注册表 API，需先设计受控宿主 broker（授权/备份/补偿/审计）；建议与 OS 隔离生产化一起设计 |
| **C 类：保持宿主进程内（4）** | `rule-pack`、`scheduler`、`ai`、`ai-workshop` | 规则/evaluator、调度/自动清理、AI 上下文/外发审计、插件生成/安装链属于可信核心/编排层；迁移无安全收益且扩大攻击面 |

若要迁移 A 类，需补齐：可信内置 worker 包的打包/加载分支（自包含 ESM、不 import `@cordclean/*`）、`settings.onChange` 广播、`Config` 兼容、内置身份/不可误卸载、回滚开关（如 `CORDCLEAN_BUILTIN_WORKER=0`）、性能与 E2E 回归。另可独立做“结构统一”（v2 风格清单/Config/contributes，仍进程内），但改动面大、对安全边界无直接提升，本轮不做。

## 三、兼容性与升级注意

- **无数据格式/RPC/规则/任务变更**；RPC 仍 82、规则 395、任务 38、插件 12；提示词契约仍为顾问 v5 / 工坊 schema 6；worker-first / OS spike 状态不变；
- **AI 配置**：现有配置保留，低值按新下限规范化；建议在界面上确认输入/输出预算、超时与重试（工坊默认超时变为 600s）；自定义小输出代理请通过 `/models` 声明 `max_output_tokens` 或 `extraBody.max_tokens` 覆盖；
- **UI 表单**：AI 顾问/工坊设置的 token 步进改为 65,536（仍可手动输入任意在范围内的整数）；超时步进 5,000/10,000；工坊重试 0–10；
- **新增文档**：`docs/builtin-plugin-upgrade-assessment.md`、本发布说明；更新 `docs/ai-model-compatibility.md` §6、`docs/ai-prompts.md`、`docs/architecture.md` §10.5、README、当前基线、导师简报、proposal D21；`docs/plugin-package-v2.md` §3.1 保持；
- **事实表/SDK**：`pnpm facts` → 143 文件 / 1180 用例；`pnpm sdk:generate` 已更新（`AI_INTERFACE_LIMITS` 进入共享契约，SDK 源哈希刷新）。

## 四、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `facts:check` | 12 插件 / 38 任务 / 82 RPC / **143 测试文件 / 1180 用例** / 395 规则；通过 |
| `pnpm verify:checks` | 通过（facts:check / docs:check 22 文件 / sdk:check / test:sdk 24 / plugins:check / product:baseline:check / ui:layout:check） |
| `pnpm typecheck` / `typecheck:ui` / `build` | 通过（UI + Electron 主进程） |
| AI 定向单测 | 新增/更新 `ai-token-limits`（默认值 262144/131072、输入 131072–4194304 / 输出 131072–1048576、超时 10s–30min、重试 0–10、响应上限 16–256MB/4–64MB）、`ai-model-metadata`、`ai-workshop-plugin`、`ai-hardening`、`ai-robust` 等；全量测试中 AI/工坊全部通过 |
| 全量 vitest | **142 文件：1171 通过 / 5 平台跳过（1176 执行用例）**；facts 另含生成器配置 4 用例 = **143 文件 / 1180 用例**；无失败 |
| 真实接口探测（`max_tokens=131072`） | HTTP 200，约 1.1s，finish=stop |
| Electron E2E | 通过：7 页面、扫描全链路（416 项 / 7 任务 / 635 MB）、侧边栏交互、worker-first widget 插件、AI 接口设置表单渲染、工程上下文检查（项目 0.20.2）；0 JS 异常 |

## 五、已知限制 / 下一步

- 内置插件迁移本轮仅评估，**未改代码**；A 类试点需要新打包/加载链路与 `settings.onChange` 扩展，建议单独一轮实施并做性能/E2E 回归；
- B 类注册表/回收站清理迁移依赖宿主 broker 设计，建议与 OS 隔离生产化（明天再议）一起评审；
- AI 下限提高后，对未声明能力的小型代理模型可能不兼容；通过 `/models` 元数据或 `extraBody` 适配；
- 真实模型深度测试与 v0.20.1 相同（28/28），本轮未重复运行生成场景，仅验证接口限额与单测/全量回归。

待你确认：是否先做 A 类试点（建议 `shortcuts` 或 `large-files`）、是否接受“可信内置 worker 包随应用发布、不可卸载、带回滚开关设计”。
