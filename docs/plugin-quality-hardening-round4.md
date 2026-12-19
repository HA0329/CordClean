# CordClean 插件质量强化 Round 4

## 本轮范围

本轮在 Round 3 开发树上继续修改，优先解决 AI 输入/输出容量过小的问题，并将 Windows Restart Manager 文件句柄查询接入清理补偿链的文件级检查。

## AI Token 容量

- AI 清理顾问和 AI 插件工坊分别提供输入预算 `maxInputTokens` 与输出上限 `maxTokens`。
- 两项默认均为 60,000 tokens，配置范围均为 60,000–320,000 tokens。
- 老配置缺少输入预算时迁移为 60,000；旧的低输出配置也通过 `normalizeConfig` 收敛到 60,000。
- 输入预算只用于文本提示词、用户说明、项目契约与上下文摘要；截图是图片输入，不把图片字节误算成文本 token，视觉 token 由模型侧计算。
- 实际输入预算同时受模型 `contextWindow`、输出预算和图片预留空间约束。AI 顾问优先保留固定安全提示词与候选白名单，只裁剪可选上下文；AI 工坊超过输入预算则明确报错，不静默截断用户需求。
- 输出上限同时受模型 `maxOutputTokens` 和上下文窗口约束；模型目录明确给出较低上限时按模型能力收敛。
- 流式响应按估算 token 数提前停止；非流式响应在进入业务解析前检查 token 数。HTTP/SSE 另有响应体字节上限，避免接口忽略 `max_tokens` 时无限接收。
- Token 估算是保守本地估算，不等同于各模型厂商 tokenizer；最终真实用量以 API 返回的 usage 为准。

## Restart Manager

新增 `packages/utils/src/restart-manager.ts`：

- 通过 Windows 自带 `rstrtmgr.dll` 的 `RmStartSession`、`RmRegisterResources`、`RmGetList`、`RmEndSession` 只读查询文件资源占用。
- 批量调用 PowerShell，但在进程内为每个文件建立独立 Restart Manager session，避免把批次内任意一个文件的占用错误归因到所有文件。
- 仅注册文件资源；不注册目录资源，规避目录资源查询可能出现的权限问题。
- 返回 `busy / clear / unknown` 三态；查询失败、输出缺失、权限不足或结果解析异常均按 `unknown` 处理。
- 在补偿链签发阶段，对文件项执行句柄级占用查询；执行前复核再次查询。`busy` 与 `unknown` 都会跳过，且不会结束进程或重启服务。
- 目录级 `skipIfInUse` 仍使用既有进程路径/命令行预检；目录内逐文件部分清理尚未实现，列入下一阶段。

## 测试与验证

新增：
- `tests/ai-token-limits.test.ts`
- `tests/ai-response-cap.test.ts`
- `tests/restart-manager.test.ts`
- 扩展 `tests/ai-model-capability.test.ts`

本轮环境无 `node_modules`、无 pnpm，无法运行 Vitest、完整 TypeScript 类型检查、Vue 类型检查或 Electron 构建。已使用全局 TypeScript `transpileModule` 对本轮修改的 TS 文件及两个 Vue `<script setup>` 做语法诊断，均无语法错误。

Restart Manager 的 PowerShell/C# P/Invoke 实际调用尚未在 Windows 11 实机验证；当前只完成实现与纯解析测试，不能宣称 Windows 端已通过。上线前必须在 Windows 11 验证共享句柄、独占句柄、服务占用、多进程占用、权限不足、长路径、路径不存在、超时与取消。
