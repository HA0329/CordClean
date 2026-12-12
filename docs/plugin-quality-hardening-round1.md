# CordClean 插件质量强化 · 第一轮

基线：远程 `main@6dbf8a1`（`CordClean-main.zip` 对应该提交 + 本轮改动），并合入上一轮 `stage2-runtime-safety` 的执行前占用复核补丁。

## 本轮目标

先修复现有能力中会导致误判、错误建议、反馈失真或无法取消的问题；不新增大模块，不改变统一清理执行器、路径策略、补偿令牌、隔离区和人工确认边界。

## 已实施

### AI 清理顾问（`packages/plugins/ai`）

1. 新增 `normalizeRuleEvalResults`：模型结论必须与本次输入规则 ID 对齐；未知 ID 忽略；缺失或重复结论拒绝默认建议。
2. 风险等级只允许保持或上调，绝不允许 AI 将规则作者声明的 `caution` / `risky` 降为 `safe`。
3. 只有原始规则风险为 `safe`、模型风险仍为 `safe` 且模型明确建议时，才返回 `suggest=true`。
4. 未知风险枚举降级为 `caution`，不再隐式映射成 `safe`。
5. 评估缓存签名包含规则名和类别，避免规则语义变更后复用旧结果。
6. AI 自定义规则建议中的数值字段做有限值、正数和上限校验；路径/模式/数组字段限制长度与数量（数组单条也限长，避免超长字符串进入草稿）。
7. AI 自定义规则的未知风险值默认 `caution`，不再默认 `safe`。
8. 用户目录候选大小统计现在透传取消信号，避免取消后仍持续遍历。
9. `estimatedBytes` 拒绝 `Infinity` / 非数字污染，并限制为安全整数范围。
10. 新增 `countUsableRuleEvalRows` / `hasUsableRuleEvalRows`：空输出、全部未知 `ruleId` 或全部重复结论继续抛 `INVALID_RESPONSE`，让评估器回退启发式并留下告警，而不是静默变成“0 条建议”。

### AI 插件工坊（`packages/plugins/ai-workshop`）

1. 修正流式生成进度的 `elapsedMs`：原实现将 Unix 时间戳直接作为耗时上报；现在上报自本次生成开始经过的毫秒数。
2. 非流式阶段与流式阶段使用一致的耗时口径。
3. 取消生成时先计算并上报真实耗时，再清理计时状态，避免旧请求污染下一次生成。

### Runtime Safety

1. `skipIfInUse` 从规则元数据透传到 `CleanTicketItem`，签发时和执行前各检查一次。
2. 执行器在开始删除前取一次进程快照，并按 2 秒 TTL 刷新；`recheck()` 只做纯匹配，不再为每个 `skipIfInUse` 项启动一次 `powershell.exe` / WMI 查询（旧实现逐项 `forceRefresh=true`，几百项会把秒级清理拖成分钟级）。
3. 进程占用改为 `free` / `busy` / `unknown` 三态：探测失败仍保守跳过，但文案明确写“无法确认占用”，不再误报“正在使用”。
4. 进程解析对非字符串字段 fail-closed；`\\?\` 长路径前缀在匹配前归一化。

## 新增测试

`tests/ai-rule-eval-normalization.test.ts` 覆盖：

- AI 不能降低规则风险；
- 未知风险、缺失结论、重复结论保守处理；
- 忽略输入集合之外的规则 ID；
- 空输出/全部未知 ID/全部重复结论被判定为“没有结论”（触发回退）；
- AI 自定义规则风险未知时降为 caution；
- 负数、Infinity 和超大 maxDepth 归一化；
- 路径/名称数组的条数与单条长度限制；
- AI 估算空间字段异常值处理。

`tests/compensate-recheck.test.ts` 覆盖：

- 执行前快照命中 → `in-use`，文案为“正在使用”；
- 快照为 `null` → `in-use`，文案为“无法确认”，不误报“正在使用”；
- 快照为空 → 放行；没有 `skipIfInUse` 的项即使命中也不拦截；
- `\\?\` 长路径前缀匹配、解析器拒绝非字符串字段。

## 插件全景首轮审查（本轮未声称全部重构完成）

| 插件 | 现有职责/已有保护 | 后续质量强化重点 |
|---|---|---|
| `ai` | 脱敏画像、候选 ID 白名单、规则评估、取消、三类接口适配 | 上下文质量与可解释性、分批评估、模型能力识别、错误诊断与成本控制 |
| `ai-workshop` | 独立凭据、流式生成、取消、安装前契约/语法校验 | 生成质量评分、依赖/API 风险说明、失败定位、回归样例与人工审阅体验 |
| `rule-pack` | 声明式规则、路径策略登记、规则级评估、AI 规则不默认勾选 | 规则来源/置信度展示、扫描耗时与错误统计、规则冲突检测 |
| `duplicates` | 体积→头部哈希→完整 SHA-256，只报告不删除，有限并发与候选上限 | 硬链接/云占位文件识别、扫描统计 UI、哈希前后文件变化复核 |
| `empty-dirs` | 空目录检测、占位目录白名单 | 保留目录解释、排除原因可视化、嵌套目录处理边界测试 |
| `large-files` | 大文件发现与结果上限 | 大文件类别/可重建性说明、路径权限错误可见性、扫描预算 |
| `leftovers` | 卸载残留发现、注册表与文件系统线索 | 枚举失败与空结果区分、卸载项关联证据、误报抑制 |
| `recycle` | 回收站 `$I/$R` 配对分析、孤立元数据检查、受控删除 | 不同 Windows 版本/卷类型测试、异常配对的可解释性 |
| `registry` | 注册表候选清理与统一执行约束 | 导出/恢复验证、注册表视图差异、权限失败分类 |
| `scheduler` | 定时任务与调度配置 | 时区/DST、重复任务、失败重试和状态同步 |
| `shortcuts` | 快捷方式检查与失效目标识别 | 离线卷/网络路径/URL 误报测试、修复前后验证 |
| `startup` | 启动项与计划任务，禁用而非删除，支持恢复 | 注册表编码、计划任务权限、恢复回执与部分失败状态 |

## 验证边界

已在开发机/云主机执行：

- `pnpm install --frozen-lockfile`；`pnpm typecheck` 通过；`pnpm typecheck:ui` 通过；
- `pnpm exec vitest run tests/ai-rule-eval-normalization.test.ts tests/compensate-recheck.test.ts`：13/13 通过；
- `pnpm facts`：12 插件 / 38 任务 / 73 RPC / **109 测试文件 / 961 用例** / 395 规则；
- Linux 全量对照：本分支 107 个失败 / 852 通过 / 2 跳过，未改动 `main` 为 107 个失败 / 844 通过 / 2 跳过；失败集合一致（Windows 回收站/PowerShell 环境限制），新增 8 个用例全部通过。

未完成：

- Windows CI 全量 `pnpm test` 已于 2026-12-12 通过；Electron 构建需在目标机执行；
- `pnpm bench` 尚未在目标机重跑，全量清理耗时以 Windows 基准为准；
- 未实现 Restart Manager / 文件句柄级占用检测，当前只匹配进程 executable / command line。

因此本轮结论是“源码级修复 + 类型检查 + 定向单测 + Windows CI 全量测试通过”；Electron 构建与目标机 bench 仍未验证。

## 下一步建议顺序

1. AI 顾问：上下文来源可视化、脱敏预览、按 token 预算裁剪、模型能力探测、结构化失败诊断。
2. AI 工坊：按文件显示校验错误、生成差异审阅、依赖权限说明、固定回归提示集。
3. 插件质量：逐个补齐空结果/失败状态区分、扫描统计、恢复验证和 Windows 平台测试。
4. 所有插件最终统一走完整测试矩阵，再进入 Restart Manager 与 System Checkup。
