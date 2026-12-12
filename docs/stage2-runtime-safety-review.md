# Stage 2 — Runtime Safety 修复记录

基线：远程 `main@6dbf8a1`（用户 2026-12-12 上传的 `CordClean-main.zip` 对应此提交，README / package.json 版本 `0.6.15`）。

## 本轮确认的现状

- 项目已有统一 `ExecutorService` 删除入口、`CleanTicket` 一次性令牌、执行前 `recheck`、隔离区/回收站和审计相关实现。
- 已有规则级 `skipIfInUse`，在补偿链签发阶段检查运行中进程的 executable / command line。
- 规则元数据通过 `CleanerService` 进入 `CleanItem`，但原有 `CleanTicketItem` 没有保存 `skipIfInUse`，执行器的逐项 `recheck` 因而不会再次执行该规则级占用检查。
- 进程查询输出 JSON 解析失败时，旧逻辑返回空数组；空数组会被解释为“没有匹配进程”，与注释声称的 fail-closed 行为不一致。
- 项目 README 当时声称 107 个测试文件 / 946 个用例；`docs/project-facts.md` 的生成时间为 2026-11-30。该快照已过时，本轮完成后事实表为 **109 文件 / 961 用例**（见 `docs/project-facts.md`）。

## 本轮代码改动

### 1. 把占用保护策略写入清理令牌

`CleanTicketItem` 新增可选 `skipIfInUse` 字段。补偿链签发令牌时，仅当原始 `CleanItem.meta.skipIfInUse === true` 才写入该字段。

### 2. 执行前再次检查占用状态

`CompensateService.recheck()` 在策略/链接检查后，对带有 `skipIfInUse` 的令牌项再次检查进程占用。这样签发时未占用、执行前变成占用的目标也会被拒绝，缩小检查与删除之间的时间窗口。

执行器在开始删除前取一次进程快照，并按 2 秒 TTL 刷新；`recheck()` 传入快照做纯匹配。旧实现逐项 `forceRefresh=true`，每个 `skipIfInUse` 项都会启动一次 `powershell.exe`/WMI 查询，几百项会把秒级清理拖成分钟级。

### 3. 进程探测解析失败采用 unknown

新增 `parseRunningProcessesResult()`：命令失败、空输出、损坏 JSON、结构错误或没有任何可用进程字段时返回 `null`。占用匹配改为 `free` / `busy` / `unknown` 三态：`null` 返回 `unknown`，仍按占用保守跳过，但文案明确写“无法确认占用”，不再误报“正在使用”。

### 4. 测试

`tests/in-use.test.ts` 增加解析器测试；`tests/compensate-recheck.test.ts` 直接向 `recheck()` 传入快照，覆盖 busy / unknown / free、无 `skipIfInUse` 不拦截、`\\?\` 长路径前缀和解析器 fail-closed。

## 验证状态与限制

- 已完成：源码静态核对；补丁落盘；`pnpm typecheck` 与 `pnpm typecheck:ui` 通过；`tests/compensate-recheck.test.ts` 5/5、`tests/ai-rule-eval-normalization.test.ts` 8/8 通过；`pnpm facts` 为 109 文件 / 961 用例。
- Linux 上定向回归的 15 个失败与未改动 `main` 完全一致（Windows 回收站/PowerShell 环境限制），不是本轮引入。
- 已完成：Windows 11 CI 全量 `pnpm test`、类型检查与文档一致性检查（2026-12-12 通过）；未完成：Electron 构建、目标机 `pnpm bench` 与实机验证。
- 上传的 ZIP 中 7 个 `.bat` 文件名被转义为 `#U...`，不能作为发布包；发布应从 git 工作区用 `git archive` 或保留 UTF-8 文件名的压缩工具重新打包。
- 当前改动仅针对运行时占用保护链；尚未实现 Windows Restart Manager / 文件句柄级占用检测、崩溃恢复日志或 System Checkup。这些仍是后续阶段工作。

## 安全边界

本补丁不结束占用进程、不绕过统一执行器、不扩大路径白名单；探测失败时宁可跳过，不将未知状态当作空闲。
