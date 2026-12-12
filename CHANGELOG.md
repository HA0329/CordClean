# 更新日志（Changelog）

> 发布约定：**每次更新都必须有可读的更新说明**。
> 具体做法：新增 `docs/release-notes-vX.Y.Z.md`、在本文件追加对应条目、在 annotated tag 消息中写摘要，并在推送后创建 GitHub Release。
> 版本号遵循语义化版本；详细设计见对应文档。

## v0.6.17 — 2026-12-12

### 质量强化第二轮：Restart Manager、目录票据与 AI 工坊 v2

- 新增 Windows Restart Manager 文件句柄级占用查询（`rstrtmgr.dll`），失败降级 `unknown` 并保守跳过；
  执行器一次批量取快照、2 秒 TTL 复用，恢复 v0.6.16 的“不逐项拉起 PowerShell”约束；
- 目录永久删除与 `clear` 签发冻结子项清单，执行时只处理清单内、身份未变化的文件；
  签发后新增文件不获得删除授权，链接、父目录链变化一律拒绝；
- AI 顾问增加输入/输出预算、上下文窗口、响应体字节上限与流式上限；规则评估恢复
  `countUsableRuleEvalRows`，空输出/全未知/全重复继续抛 `INVALID_RESPONSE`；
- AI 工坊支持 v2 多文件包、相对导入校验、导入已安装外部插件为草稿，并完善生成目标 profile；
- scheduler 新增 `pruneLastRuns()`，清理已删除计划对应的历史运行时间；
- 12 个内置插件包版本与运行时版本对齐，`docs:check` 增加插件包元数据检查；
- 规模：12 插件 / 38 任务 / 76 RPC / **116 测试文件 / 998 用例** / 395 规则；
- 验证：`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm docs:check` 通过；Linux 全量 112 个失败中，
  107 个为既有 Windows 路径/平台用例，5 个为新增的 Windows 路径/平台用例，均不能作为 Windows 运行结论；
  Windows CI 与实机仍需在目标机执行；
- 详细说明：[docs/release-notes-v0.6.17.md](docs/release-notes-v0.6.17.md)。

## v0.6.16 — 2026-12-12

### 规则库 395 + 删除安全链 + AI 规则评估加固

- 规则库参考 PC-Cleaner v0.9.19 扩充 10 条安全规则，校正 system_logs/database_compact 为 caution；
  规则库达到 **37 类 / 395 条**（catalog 28 类/265 条 + extra 9 类/130 条）；
- 隔离区清单损坏/截断时 fail-closed，恢复与彻底删除不再删除清单外文件；
- `skipIfInUse` 令牌透传 + 执行前复核：执行器一次进程快照（2s TTL），不再逐项拉起 PowerShell；
  占用探测改为 free/busy/unknown 三态，探测失败保守跳过并明确提示“无法确认占用”；
- AI 规则评估：风险只升不降、未知/缺失/重复结论不默认建议；空输出继续抛 `INVALID_RESPONSE`
  回退启发式，不再静默变成“0 条建议”；数值/路径/数组字段增加边界；
- AI 工坊修正流式进度 `elapsedMs`（原实现误用 Unix 时间戳），取消/新生成不再多发 cancelled；
- 设置数值上限与 scheduler NaN 计划收敛；v2 插件失败安装清理 staging；
- 规模：12 插件 / 38 任务 / 73 RPC / **109 测试文件 / 961 用例** / 395 规则；
- 验证：`pnpm typecheck`、`pnpm typecheck:ui`、定向单测通过；Windows 全量与实机由 CI/目标机执行；
- 详细说明：[docs/release-notes-v0.6.16.md](docs/release-notes-v0.6.16.md)。

## v0.6.15 — 2026-11-24

### AI 两插件真实模型深度测试与修复

- **D1**：AI 顾问空输出/低 maxTokens 截断不再直接失败——`INVALID_RESPONSE` 自动重试一次并把
  max_tokens 提升到至少 16384（按模型上限收敛）；真实模型空回答 3/3、deepseek-v4-pro 低 token 复验通过；
- **D2**：AI 顾问并发/重复提交时取消旧分析，旧请求 `CANCELLED`、新请求正常返回；
- 真实模型深度矩阵：顾问隐私/图片/选择/失败态/超时/取消全链路；工坊 28/28、事务 4/4、
  依赖/原生/UI 三类生成插件运行验证 6/6；
- 新增 [AI 深度测试记录](docs/verification/ai-deep-testing-2026-11-24.md) 与 [已知问题](docs/known-issues.md)
  （PAT HTTPS 推送偶发挂死及带超时/远端核对处置）；
- 测试基线：**106 文件 / 935 用例**。

详细说明：[docs/release-notes-v0.6.15.md](docs/release-notes-v0.6.15.md)
## v0.6.14 — 2026-11-24

### 修复 v0.6.13 CI 红

- **文档计数过期**：新增 SSE 回归用例后测试口径 931→932，但 5 个文档未同步，CI `Docs consistency` 先失败、
  后续 typecheck/单测被跳过；已按 `docs/project-facts.md` 全量同步（106 文件/932 用例）。
- **AI 流式边界加固**：超时/断网/限流/AUTH 不再回退非流式（避免一次请求拖成两次超时）；
  识别 `finish_reason=length` 后主动停止读取；取消在 fetch 前后均立即 CANCELLED；
  SSE 边界测试改为可注入 fetch + 可控流，消除回环连接/时序导致的 CI 不确定性。
- 验证：Node 22+CI=true 全量 106 文件/932 用例通过；typecheck/build/docs:check/e2e 通过。

详细说明：[docs/release-notes-v0.6.14.md](docs/release-notes-v0.6.14.md)
## v0.6.13 — 2026-11-23

### 真实用户模拟 + 真实模型验证补做

- AI 顾问/工坊用临时 Key 真调模型：16/16 通过（分析、生成→校验→安装→启用→真实扫描→卸载、
  AUTH/NETWORK/CANCELLED/截断/视觉不支持等失败态）；
- 真实用户矩阵 15/15：首次使用/空数据/乱序越界/取消/断网/无权限/长路径/大目录/并发/重启恢复等；
- 新增 `scripts/ai-live-verify.ts`、`scripts/user-sim-matrix.ts` 与验证记录文档（Key 仅环境变量）。

### 修复

- AI 顾问/工坊 `maxTokens` 配置说明补充「≤2048 自动提升为 65536」，消除真实测试发现的误导。

### 验证

- 106 文件 / 931 用例通过；typecheck/build/docs:check/e2e 通过；真实模型 16/16；用户矩阵 15/15。

详细说明：[docs/release-notes-v0.6.13.md](docs/release-notes-v0.6.13.md)
## v0.6.12 — 2026-11-23

### AI 插件加固（不做无 Key 绕过）

- AI 清理顾问：分析/插件生成提示词契约加固、`preparePluginDraft` 预检与自动重试、`isRetryableAiCode` 统一重试、
  429/503 遵守 Retry-After、CANCELLED 不回退非流式、SSE 截断正确归类、虚构 taskId 降级；
- AI 插件工坊：v2 包契约注入、安装前自检/自动修复（清单/files/client/inject/bridge）、错误分类与 retry 阶段、
  无 Key/无模型明确不可用 + 去配置引导。

### 12 个内置插件整改收口

- 核心：`cleaner.scan` 未知 taskIds 报错（不再静默全量）；
- empty-dirs 白名单（自身隔离区/AppData/系统目录）；large-files/duplicates 排除应用运行时库与程序目录；
- registry 孤儿卸载项检测、leftovers 扩根+排除、scheduler 启动补跑+nextRunAt、shortcuts MSI/UWP/悬空 .url、
  recycle $I/$R 配对异常、startup 计划任务可禁用/恢复、rule-pack 被拒规则 17→0/错误 72→0/规则 385 条。

### 验证

- **106 个测试文件 / 931 个用例通过**；typecheck、build、docs:check、e2e 7 页面通过；
- 12 插件审计契约违例 0；rule-pack 真实命中 467 项 / 约 3.88 GB。

详细说明：[docs/release-notes-v0.6.12.md](docs/release-notes-v0.6.12.md)
## v0.6.11 — 2026-11-23

### 侧边栏与 7 个功能区独立升级

- 侧边栏：分组导航、Ctrl/Cmd+K 搜索、Alt 1..7 / Alt ↑↓、hash 深链接、折叠轨、状态徽标、偏好持久化容错；
- 概览/清理/插件/工坊/AI/历史/设置 7 个区域全部完成三态、空状态分型、上下文恢复与可访问性；
- 插件区公共壳（搜索/状态筛选/批量启停重载/异常堆栈与重试/能力风险提示）；12 个内置插件逐个独立验证；
- 工坊新增 `ai/workshop/cancel`：放弃生成真正中断宿主 HTTP；AI 顾问错误分类改为稳定错误码优先；
- 历史撤销清理失败给出逐条「原始路径 — 失败原因」；设置区补字段来源角标/恢复默认预览/危险变更确认。

### 安全与 UI 规范

- 删除安全链加固（一次性令牌/执行前复核/受保护目录/大目录降级）、隔离区清单防篡改与恢复路径策略校验；
- 页面标题图标统一为内联 SVG SectionIcon；修复设置页 11 个分组标题乱码；原生 button 补 type；插件卡展开逻辑与体积/时间格式化统一；
- 新增 `tests/ui-template-integrity.test.ts` 静态回归。

### 验证

- 全量 **95 个测试文件 / 716 个用例通过**；typecheck / build / docs:check / e2e 7 页面通过；
- 12 个内置插件审计 0 契约违例，`--clean` 沙箱真实清理复核 0 残留。

详细说明：[docs/release-notes-v0.6.11.md](docs/release-notes-v0.6.11.md)
## v0.6.10 — 2026-11-14

### 插件依赖挂起状态同步（E8）

- 修复 provider 禁用后 consumer fiber PENDING、但插件管理器仍显示 active 的状态不同步；
- 新增 `suspended` 状态，`list()/find()` 从 fiber 状态派生 effective status；UI 显示「等待依赖」；
- E8 测试增加 suspended/active 状态同步断言；补充 E7/E8 实验材料；
- 全量 69 文件 / 489 用例通过。

详细说明：[docs/release-notes-v0.6.10.md](docs/release-notes-v0.6.10.md)

## v0.6.9 — 2026-10-31

### 剩余 P1/后续修复

- 工坊启用时 Key 配置兜底（settings 恢复）+ 回归测试；真实配置启停复核通过；
- 宿主 iframe bridge 兼容旧工坊协议，旧 client 页面无需重新生成；
- AI 推荐过滤 CordClean 自身数据/临时/截图产物；
- 工坊 chat 形态改为真实 SSE 流式进度（request/streaming/received/validating/done），失败回退非流式；
- AI 扫描根保持可选添加（AppData 默认勾选、范围提示、二次确认）；
- 全量 67 文件 / 487 用例通过；真实流式生成 8.2 秒、60 个进度事件。

详细说明：[docs/release-notes-v0.6.9.md](docs/release-notes-v0.6.9.md)

## v0.6.8 — 2026-10-31

### AI 规则安全门 + 工坊 bridge/engines/扫描根/流式修复

- AI 规则拒绝 npm-cache 父缓存、AppData/Temp/盘符根等宽目录；AI 规则默认不选中，采纳前二次确认；
- 工坊 client 页面 bridge 契约写入 prompt，校验阶段错误协议直接阻止安装；
- engines 自动修正并显示 warning；审阅区展示修正清单；
- AI 扫描根逐项可选（AppData 等仍可显式添加）+ 范围提示/确认；流式原始 JSON 收进调试折叠面板；工坊生成增加阶段反馈；
- 全量 66 文件 / 483 用例通过；详见 [深度验收报告](docs/verification/ai-workshop-deep-test-2026-10-31.md)。

详细说明：[docs/release-notes-v0.6.8.md](docs/release-notes-v0.6.8.md)

## v0.6.7 — 2026-10-31

### %TEMP% 逐文件拆分 + 任务级批量操作

- `%TEMP%` 不再作为单个清理项，改为逐顶层条目上报；默认不勾选，可逐项选择，并跳过 CordClean 自身数据目录；
- 清理能力区新增分类三态勾选、全选任务、反选、扫描选中任务；
- 全量 65 个文件 / 475 个用例通过；后端复核 307 条临时条目、根目录项不再出现。

详细说明：[docs/release-notes-v0.6.7.md](docs/release-notes-v0.6.7.md)

## v0.6.6 — 2026-10-31

### 真实用户走查 P2 修复

- 结果区数字对账（发现 = 可清理 + 受保护；可清理 = 推荐 + 待确认）；
- Web 外壳不再误显示 Electron Node；
- 清理能力区支持任务搜索/风险筛选，任务列表限高滚动；
- 历史记录支持展开查看回收站/隔离区/消失/跳过/失败明细；
- AI 未配置 Key 时增加「填写 API Key」入口；
- 日志时间带日期（MM-DD HH:mm:ss）；
- 全量 65 个文件 / 475 个用例通过；P2 复核见 [走查报告](docs/verification/usability-walkthrough-2026-10-31.md)。

详细说明：[docs/release-notes-v0.6.6.md](docs/release-notes-v0.6.6.md)

## v0.6.5 — 2026-10-31

### 真实用户走查 P1 修复

- 扫描结果页「去选择可清理项」自动定位结果区；步骤条按状态高亮；
- 历史页撤销按钮按 `clean/undo-state.available` 禁用并说明原因；任务显示可读名称；
- 预演结果「继续实际清理」保留选择并直接进入实际清理确认；
- 空目录默认不勾选、不进入推荐；整体 `%TEMP%` 标记不推荐并提示风险；`defaultSelected` 与 `recommended` 对齐；
- 全量 65 个文件 / 475 个用例通过；走查复核见 [修复记录](docs/verification/usability-walkthrough-2026-10-31.md#8-p1-修复记录2026-10-31)。

详细说明：[docs/release-notes-v0.6.5.md](docs/release-notes-v0.6.5.md)

## v0.6.4 — 2026-10-28

### PC-Cleaner 规则库同步

- 上游最新 **v0.9.11**：重新导入 `rules.json` 并与本地逐条对比，规则数据 28 分类 / 271 条完全一致；
- 上游多出的 `broken_shortcuts` 由 `shortcuts` 插件实现、`dev_purge`（依赖 `<CWD>`）有意不导入；
- 同步 v0.9.11 安全保护网：`wechat files` / `tencent files` / `weixin` / `weixinshuju` / `xwechat_files`、`.git` / `.venv` / `.idea` / `.vscode` 按完整路径段拦截；
- 保持 `%APPDATA%\Tencent\WeChat\Logs` / `Temp` 可清理，新增保护测试；
- 规则审计：37 分类 / 401 条 / 414 根，0 错误；全量测试 65 文件 / 474 用例。

详细说明：[docs/release-notes-v0.6.4.md](docs/release-notes-v0.6.4.md) · [规则同步验收](docs/verification/pc-cleaner-rules-sync-2026-10-28.md)

## v0.6.3 — 2026-10-26

### 日志系统 Phase 3

- **重复日志合并**：默认 3000ms 窗口内按 `level + scope + message` 合并，输出汇总 `fields.repeat`，可在设置中调整或关闭（`0` 关闭）；
- **插件级日志级别**：`logging.pluginLevels` 支持按插件覆盖 debug/info/warn/error，设置页可按插件选择；
- **结构化诊断导出**：新增 `app/logs/export-json` RPC 与「导出 JSON」按钮，包含环境 + 最近 2000 条结构化日志；
- 设置页新增重复合并窗口、插件级别覆盖；日志设置均可运行时生效；
- 验证：65 个测试文件 / 473 个用例通过；JSONL 写入约 204,000 行/秒；README/架构/测试计划/论文大纲同步。

详细说明：[docs/release-notes-v0.6.3.md](docs/release-notes-v0.6.3.md) · [日志设计](docs/logging.md)

## v0.6.2 — 2026-10-26

### 日志系统 Phase 2

- **结构化 JSONL**：统一日志文件改为每行一个 `LogEntry`（ts/level/scope/message/fields/requestId/pluginId）；
- **实时 tail**：新增 `onLogEvent` 总线，WebSocket/IPC 推送，日志查看器支持实时开关；
- **运行时日志配置**：级别、单文件上限、轮转份数、旧日志保留天数可在设置中即时调整；
- **RPC requestId**：每次 RPC 生成 `rpc-N`，失败/慢请求日志可关联；
- 新增 `app/logs/entries` RPC；验证：65 个测试文件 / 471 个用例通过。

详细说明：[docs/release-notes-v0.6.2.md](docs/release-notes-v0.6.2.md)

## v0.6.1 — 2026-10-26

### 统一日志系统（Phase 1）

- 内核/插件日志与诊断日志统一写入 `<dataDir>/logs/cordclean.log`，插件日志进入界面；
- 64KB/100ms 缓冲写入 + 5MB 轮转/保留策略，旧 `app-*.log` 自动清理；
- RPC 日志降噪：高频只读成功不记，失败/慢请求记录，参数摘要 + 统一脱敏；
- 日志查看器支持级别过滤/搜索/暂停/自动刷新/复制/打开目录；
- 新增崩溃/未处理异常日志；验证：64→65 文件 / 468 用例通过。

详细说明：[docs/release-notes-v0.6.1.md](docs/release-notes-v0.6.1.md)

## v0.6.0 — 2026-10-26

### 插件系统 v2 + 独立 AI 插件工坊

- 外部插件升级为目录 + `plugin.json` v2 清单：apiVersion/engines/权限/依赖声明；
- 安装事务 staging → 校验 → 原子落盘/回滚，旧单文件插件继续兼容；
- AI 插件工坊拆为独立插件，默认生成多文件 v2 插件包，独立 API 配置、审阅后安装；
- AI 清理顾问修复图片/补充说明发送与直答路径；磁盘实时采样、源码查看器；
- 真实模型验收 4/4 类插件；验证：64 个测试文件 / 462 个用例通过。

详细说明：[docs/release-notes-v0.6.0.md](docs/release-notes-v0.6.0.md) · [验收报告](docs/verification/ai-workshop-live-test-2026-10-26.md)

## 更早版本

- v0.5.x：扫描/清理基础能力、规则库、插件化框架、AI 清理顾问、双外壳与测试体系。详见仓库历史与 [docs](docs/)。
