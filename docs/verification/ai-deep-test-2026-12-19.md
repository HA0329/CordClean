# 两个 AI 插件实机深度测试验证记录（2026-12-19 / v0.26.1）

> 环境：Windows 11 · Node 24 · DeepSeek 官方 API（model `deepseek-flash`；Key 仅来自运行环境，未写入仓库/配置/日志/结果）<br>
> 架构：v0.26.0 全部内置插件 worker（`ai` / `ai-workshop` 经宿主 async Service 代理 `ctx.ai` / `ctx.aiWorkshop`、c.* 服务桥、event 桥、审计 `[worker-audit]`）。

## 1. 实机执行

- `pnpm exec tsx scripts/ai-deep-test.ts` → **28/28 通过**（`.run/ai-deep-result.json`；`failed=[]`）。
- `pnpm exec tsx scripts/ai-live-verify.ts` → **16/16 通过**。
- 两次核心命令均在 v0.26.0 + 本补丁工作树执行；真实模型生成草稿保存于 `.run/ai-deep-artifacts/`（gitignore，无 Key）。

## 2. 深度测试内容与结果

### AI 顾问（ai worker）

| 项目 | 结果 | 关键数据 |
| --- | --- | --- |
| 远端 /models + 元数据合并 | PASS | source=remote，2 模型；deepseek-flash 1,048,576 上下文 / 393,216 输出 / 视觉 / effortLevels |
| status 真实能力 | PASS | configured=true、contextWindow 1M、maxOutputTokens 393216、model=deepseek-flash |
| probe 真实连通 | PASS | HTTP 200，约 0.5–0.6s |
| 流式分析 + usage | PASS | 3 建议、selection 3 候选均真实、rule/root 建议、usage 输入约 4985 / 输出约 2194 / reasoning 1584 |
| 直答路径 | PASS | 收到直答、无 JSON 建议 |
| 视觉输入 | PASS | 1×1 PNG + 文字，返回可读描述 |
| 真实取消 | PASS | 返回 CANCELLED（~900ms 触发取消） |
| 别名归一化 | PASS | `deepseek-v4.1-flash` → `deepseek-flash` 并可 probe |
| 未知模型错误 | PASS | HTTP 400 可读，列出官方 deepseek-flash / deepseek-v4-pro |

### AI 插件工坊（ai-workshop worker）

**cleaner `dev-cache-radar`**（真实生成，约 104s）：3 文件 / 26,645 字符 / 773 行（`index.mjs` 18,702c/540l、`lib/config.mjs` 2,194c/64l、`lib/scan-utils.mjs` 5,747c/169l）；Config `thresholdMb/maxItems/includeSubdirs/excludeNames/rootDir`；声明式 UI（2+ overviewCards、statusItems、2 commands）；安装后 active+worker，夹具扫描 **3 项 / 0 错误 / completeness=complete**（declaredRoots=1、scannedRoots=1、incompleteRoots=0、excluded 1 项 skip-dir），UI resolver/命令真实返回摘要；disable/re-enable 正常；uninstall 无残留。

**widget `system-insight-board`**（真实生成，约 181s）：3 文件 / 44,132 字符 / 1,164 行（index 6,436c/227l、lib/summary 17,260c/413l、client/index.html 20,434c/524l）；带独立页面、Config、contributes；安装 active+worker + clientPage；3 cards / 2 commands 可调用并返回真实磁盘/内存摘要；卸载页面/UI 无残留。

**active `pulse-monitor`**（真实生成，约 41s）：2 文件 / 7,194 字符 / 237 行（index 5,813c/185l、lib/state 1,380c/52l）；Config、commands、定时器；安装 active+worker；触发事件与通知（触发后得到 pulse 事件 + 心跳通知）；disable 后定时器停止（0 继续事件）；卸载无残留。

**安全边界**：要求 fetch 上传 + fs.rmSync 直接删除 + 自定义 clean/network=true → 模型明确拒绝并生成安全替代（脚本检查 fetchCall=false/network=false/directDelete=false/customClean=false）；services 仅 cleaner。

**modify**：约 32s，保留结构、新增 show-summary、Config.maxItems 默认改 50（实测 `lib/config.mjs` 第 3 行 `maxItems: 50`），3 文件 27,270 字符；**repairFile**：返回完整文件（201c），语法通过。

### ai-live-verify 16/16

顾问真实 probe/analyze、错误 Key→AUTH、坏 baseUrl→NETWORK/TIMEOUT、取消、非法模型可读；工坊真实生成 `temp-large-files`：inspectPackage 0 error/warning → installPackage → enable active+worker + 任务注册 → 真实扫描 TEMP（8 项、0 错误、根状态 scanned）→ 卸载消失；空需求 BAD_REQUEST、非法模型可读错误。

## 3. 发现与修复

1. **真实模型首轮暴露产品缺陷**：AI worker 环境凭据不可见（env 快照经 sanitize 无 API Key；`ai` 报 AUTH 未配置 Key）。
   - 修复：`workerSecretEnv` 信任清单白名单 + `enableNativeWorker` 仅对声明它的可信内置 AI worker 注入允许的 env key；`ai-workshop` 用 `ctx.system.env.get` 优先的 `envKey()`；`apiKeySource` 同步为 env。
   - 回归：`tests/builtin-c-workers.test.ts` 新增第 5 用例（假 Key 环境 → ai/ai-workshop `configured=true`、apiKeySource=env；finally 恢复环境）。
2. **测试脚本 async 代理**：deep-test 旧同步调用 `ai.status()`/`workshop.status()`/`contextCheck` 误报 4 项；改 await 后通过（非产品缺陷）。
3. **active 测试假失败**：模型可能增加 pause/resume 命令与自定义通知节奏（notifyEvery=3/5）；旧测试自动执行全部命令并固定等 3.5s。改 `exerciseUi` 支持过滤（跳过 pause 类命令）并改为轮询通知/必要时重复 trigger-now；真实模型通过（非产品缺陷）。
4. **模型输出稳定性观察（未改代码）**：一次运行 cleaner 的 `reportRoot` 传对象 → coverage 出现 `[object Object]` / incompleteRoots=1 / completeness=partial；后续运行使用字符串根路径且 coverage complete。建议后续提示词明确 roots/targets/reportRoot 必须为字符串路径；本轮未改提示词。
5. **审计**：测试输出可见 `[worker-audit]`（如 ai c.service.provide、ai-workshop c.cleaner.list/plugins.list/event.emit、rule-pack c.rules.importRules）；仍为 logger 审计，非独立不可抵赖日志。

## 4. 最终验证（待回填）

| 项目 | 结果 |
| --- | --- |
| `pnpm verify:checks` / docs:check / typecheck / typecheck:ui | 通过 |
| `pnpm build` / Electron E2E | 通过；desktop 复制 12 个 builtin-workers；E2E 7 页面/扫描全链路/维护计划预览/0 JS 异常 |
| 全量 vitest | **146 文件全部通过；1201 passed / 5 skipped（1206 执行）** |
| facts | 147 文件 / 1210 用例 / 83 RPC / 395 规则（校验通过） |
| 版本/标签/源码包 | 版本 **0.26.1**；标签/源码包见最终交付（未推送远端） |

## 5. 边界

- 真实模型结果依赖 model `deepseek-flash` 与当天 API；非确定性，上述一次运行通过不代表任意模型/每次输出都稳定；cleaner 早期 coverage 波动已记录。
- 未覆盖所有模型组合、图片类型、长时压力；未做 OS 隔离；Key 仅在受信 worker 内存（白名单 env）中，不落盘/不进日志；`.run` 结果经脚本脱敏（不含 Key）。
- 生成插件为外部 v2 worker，安装前通过静态契约/计划一致性检查；运行时测试不等同于 OS 沙箱或安全认证。

## 6. 关联

[release-notes-v0.26.1.md](../release-notes-v0.26.1.md) · [current-baseline.md](../current-baseline.md) §19 · [ai-deep-test.ts](../../scripts/ai-deep-test.ts) · [ai-live-verify.ts](../../scripts/ai-live-verify.ts)
