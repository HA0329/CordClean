# CordClean v0.6.17 发布说明

> 发布日期：2026-12-12
> 基线：v0.6.16（`b14395f`）

## 重点

本版本把质量强化第二轮的增量移植到 v0.6.16 之上，保留上一轮的删除安全修复，并补齐 Windows 文件句柄占用、目录票据子项授权、AI 预算与工坊 v2 多文件包。

## 删除安全链

- 新增 Windows Restart Manager 文件句柄级占用查询：通过 `rstrtmgr.dll` 的 `Rm*` API 查询文件占用，失败降级 `unknown`，不结束进程、不修改系统状态。
- 执行器在真正删除前按批取一次文件句柄快照，并按 2 秒 TTL 复用；`recheck()` 只查表，不再逐文件启动 PowerShell。
- 恢复 `skipIfInUse` 的 `free / busy / unknown` 三态：探测失败提示“无法确认占用”，不再误写成“正在使用”。
- 目录永久删除和 `clear` 签发时冻结子项清单；执行阶段只处理清单内、文件身份未变化的项目，签发后新增文件不获得删除授权。
- `clear` 票据现在也带子项清单，避免 Windows 执行器因空 manifest 静默跳过全部子项。

## AI 与工坊

- AI 顾问增加输入预算、模型上下文窗口、输出上限、响应体字节上限与流式响应上限。
- 规则评估恢复 `countUsableRuleEvalRows()` / `hasUsableRuleEvalRows()`：空输出、全部未知 ruleId、全部重复结论继续抛 `INVALID_RESPONSE`，不再静默变成“0 条建议”。
- AI 工坊支持 v2 多文件包、包内相对导入校验、导入已安装外部插件为只读草稿；生成目标 `profile` 已接入 RPC 参数类型。
- 工坊提示词明确后台插件必须返回 `clear` 函数；上下文预算不再把长行强制截到 500 字符或 40 行。

## 其他

- scheduler 增加 `pruneLastRuns()`，清理已删除计划对应的历史运行时间。
- 12 个内置插件包版本与运行时版本对齐；`docs:check` 增加插件包元数据检查。
- 规则库仍为 37 类 / 395 条；默认装载 31 类 / 306 条。

## 验证

- Windows CI（GitHub Actions）：`typecheck`、`typecheck:ui`、`docs:check`、`build` 与全量测试通过，998 / 998 用例通过。
- 新增/恢复的定向测试：`compensate-recheck`、`ai-rule-eval-normalization`、`ai-token-limits`、`ai-workshop-profile`、`restart-manager` 全部通过。
- Linux 全量仍有 112 个平台相关失败（107 个既有、5 个新增的 Windows 路径/平台用例），不作为 Windows 结论；Windows 行为以 CI 与目标机实机为准。

## 规模

12 个内置插件 / 38 个任务 / 76 个 RPC / 116 个测试文件 / 998 个用例 / 395 条规则。
