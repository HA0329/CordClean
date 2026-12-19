# Stage 2 — Runtime Safety 修复记录

基线：用户于 2026-12-12 上传的 `CordClean-main.zip`（README / package.json 版本 `0.6.15`）。

## 本轮确认的现状

- 项目已有统一 `ExecutorService` 删除入口、`CleanTicket` 一次性令牌、执行前 `recheck`、隔离区/回收站和审计相关实现。
- 已有规则级 `skipIfInUse`，在补偿链签发阶段检查运行中进程的 executable / command line。
- 规则元数据通过 `CleanerService` 进入 `CleanItem`，但原有 `CleanTicketItem` 没有保存 `skipIfInUse`，执行器的逐项 `recheck` 因而不会再次执行该规则级占用检查。
- 进程查询输出 JSON 解析失败时，旧逻辑返回空数组；空数组会被解释为“没有匹配进程”，与注释声称的 fail-closed 行为不一致。
- 项目 README 声称 107 个测试文件 / 946 个用例；`docs/project-facts.md` 的生成时间为 2026-11-30，需在依赖安装后重新运行事实收集，不把旧快照当作本轮测试结果。

## 本轮代码改动

### 1. 把占用保护策略写入清理令牌

`CleanTicketItem` 新增可选 `skipIfInUse` 字段。补偿链签发令牌时，仅当原始 `CleanItem.meta.skipIfInUse === true` 才写入该字段。

### 2. 执行前再次检查占用状态

`CompensateService.recheck()` 在策略/链接检查后，对带有 `skipIfInUse` 的令牌项再次调用进程占用检查。这样签发时未占用、执行前变成占用的目标也会被拒绝，缩小检查与删除之间的时间窗口。

### 3. 进程探测解析失败采用 unknown

新增 `parseRunningProcessesResult()`：命令失败、空输出、损坏 JSON、结构错误或没有任何可用进程字段时返回 `null`。`isProcessUsing()` 已将 `null` 解释为“可能占用”，因此 fail-closed；有效的进程列表仍按路径匹配。

### 4. 测试

`tests/in-use.test.ts` 增加解析器测试，覆盖命令失败、空输出、损坏 JSON、null、空对象、单对象和数组格式。

## 验证状态与限制

- 已完成：源码静态核对、补丁落盘、归档完整性检查。
- 未完成：Vitest、TypeScript typecheck、UI typecheck、Electron 构建、Windows 11 实机测试。
- 原因：该 ZIP 未包含 `node_modules`，当前执行环境也没有可用的 `pnpm` 命令；不能把未执行的测试描述为通过。
- 当前改动仅针对运行时占用保护链；尚未实现 Windows Restart Manager / 文件句柄级占用检测、崩溃恢复日志或 System Checkup。这些仍是后续阶段工作。

## 安全边界

本补丁不结束占用进程、不绕过统一执行器、不扩大路径白名单；探测失败时宁可跳过，不将未知状态当作空闲。
