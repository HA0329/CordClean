# CordClean v0.6.16 发布说明

- 发布日期：2026-12-12
- 上一版本：[v0.6.15](release-notes-v0.6.15.md)
- 对比范围：`v0.6.15..main`（11 个提交）+ 插件质量强化第一轮

## 新增与改进

### 规则库：参考 PC-Cleaner v0.9.19 扩充

- 新增 10 条安全规则：NVIDIA ComputeCache、QQ 浏览器 Cache/Code Cache、搜狗 WebCache、Slack/Teams/飞书-Lark 缓存、传递优化跟踪日志、系统级 WER Temp、设备元数据缓存；
- 校正迁移时弱化的风险等级：`system_logs` / `database_compact` 由 `safe` 调整为 `caution`；
- 规则库达到 **37 类 / 395 条**（catalog 28 类/265 条 + extra 9 类/130 条）；
- 差异与未采纳项见 [rule-pack-pc-v0919.md](verification/rule-pack-pc-v0919.md)。

### 删除安全链

- **隔离区清单 fail-closed**：`manifest.jsonl` 损坏或截断时，恢复/彻底删除不再把“清单外文件”当成可删对象；截断清单恢复误删与计数/状态问题修复（`4bd9786`）。
- **`skipIfInUse` 真正生效**：规则元数据透传到 `CleanTicketItem`，签发时检查一次，执行前再检查一次，缩小“扫描/签发后进程才启动”的竞态窗口。
- **执行前占用检查不再逐项拉起 PowerShell**：执行器开始删除前取一次进程快照，按 2 秒 TTL 刷新，`recheck()` 复用快照做匹配；旧实现每项 `forceRefresh=true`，几百项会把秒级清理拖成分钟级。
- **占用探测三态**：`free` / `busy` / `unknown`；探测失败仍保守跳过，但文案明确写“无法确认占用”，不再误报“正在使用”。
- **解析 fail-closed**：命令失败、空输出、损坏 JSON、结构异常或全部字段为空均返回 `unknown`；`\\?\` 长路径前缀在匹配前归一化。

### AI 清理顾问

- 新增 `normalizeRuleEvalResults`：模型结论必须与输入规则 ID 对齐；未知 ID 忽略；缺失/重复结论不产生默认建议；
- 风险只允许保持或上调，AI 不能把规则作者声明的 `caution` / `risky` 降为 `safe`；
- 未知风险枚举降级为 `caution`；只有原始风险为 `safe`、模型风险仍为 `safe` 且明确建议时才 `suggest=true`；
- **空输出继续触发回退**：新增 `countUsableRuleEvalRows` / `hasUsableRuleEvalRows`，空输出、全部未知 ID 或全部重复结论抛 `INVALID_RESPONSE`，让评估器回退启发式并留下告警，不再静默变成“0 条建议”；
- 自定义规则建议的数值字段做有限值/正数/上限校验；路径、名称数组限制条数与单条长度；`estimatedBytes` 拒绝 `Infinity`/非数字；
- 评估缓存签名包含规则名和类别；用户目录候选大小统计透传取消信号。

### AI 插件工坊

- 修正流式生成进度 `elapsedMs`：原实现把 Unix 时间戳直接当耗时；现在上报自本次生成开始经过的毫秒数；
- 取消生成先计算并上报真实耗时，再清理计时状态；
- 新生成取代旧生成时只中断旧请求，不再向界面发一次多余的 `cancelled`。

### 其他修复

- 设置数值上限与 scheduler `NaN` 计划收敛（`a6c7bad`）；
- v2 插件失败安装清理 staging，补 `PluginManager` 的 executor 注入（`f6eb178`）；
- CI 断言兼容 EBUSY 兜底（`6dbf8a1`）；
- 实机全流程测试记录（2026-11-30）：38 任务扫描、清理安全链、插件、AI、调度与破坏性场景矩阵，8 个缺陷修复（`3bb1c99`）。

## 兼容性与升级

- `CleanTicketItem` 新增可选字段 `skipIfInUse`；旧票据/旧数据没有该字段时行为不变。
- 规则库新增/校正风险等级后，默认勾选数量可能变化；请以扫描页的“默认推荐”为准。
- `skipIfInUse` 依赖 Windows PowerShell/WMI；探测不可用时相关项会保守跳过并在结果中说明，不会把未知状态当成空闲。
- 本项目仍只支持 Windows；Linux 仅用于类型检查与纯逻辑测试。

## 验证结果

- `pnpm typecheck` 通过；`pnpm typecheck:ui` 通过；
- `pnpm exec vitest run tests/ai-rule-eval-normalization.test.ts tests/compensate-recheck.test.ts`：13/13 通过；
- Linux 全量对照：本分支 **107 个失败 / 852 通过 / 2 跳过**，未改动 `main` 为 **107 个失败 / 844 通过 / 2 跳过**；失败集合一致（Windows 回收站/PowerShell 环境限制），新增 8 个用例全部通过；
- `pnpm facts`：12 插件 / 8 默认启用 / 38 任务 / 73 RPC / **109 测试文件 / 961 用例** / 395 规则（37 类）；
- Windows CI（windows-latest）已于 2026-12-12 跑通 `pnpm typecheck`、`pnpm typecheck:ui`、`pnpm docs:check` 与全量 `pnpm vitest run`；Electron 构建与目标机 `pnpm bench` 仍需在实机执行。

## 已知限制

- 未实现 Windows Restart Manager / 文件句柄级占用检测；当前只匹配进程 executable / command line，命令行只是“提到路径”时可能偏保守。
- `parseRunningProcessesResult` 把合法的空数组也视为 unknown（Windows 实际不会出现零进程，影响可忽略）。
- 上传 ZIP 中 7 个 `.bat` 文件名被转义为 `#U...`；发布包应从 git 工作区重新打包，不使用该 ZIP 作为发布资产。

## 升级建议

1. 备份 `%APPDATA%/CordClean`（或项目数据目录）后覆盖安装；
2. 首次启动检查规则库版本与默认勾选项；
3. 在 Windows 11 上跑一次“扫描 → 预演 → 清理 → 撤销/隔离区恢复”全流程；
4. 如遇 `skipIfInUse` 项被大量跳过，先检查 PowerShell/WMI 是否可用，再看清理结果中的“无法确认占用”提示。
