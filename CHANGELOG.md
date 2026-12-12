
## 第二十九轮后续 / 第三十轮 - 原生文件操作能力契约与硬链接保护

- Windows 原生模块新增 API v1 `getCapabilities()`，显式报告文件 ID、父目录链、硬链接策略及不支持的目录/UNC 能力。
- 原生句柄删除拒绝 `nNumberOfLinks != 1` 的硬链接文件，避免将共享文件对象当作独占目标处理。
- 原生模块存在但能力 API 不兼容或能力查询失败时，适配层 fail-closed，不将其当作“模块缺失”而回退到路径删除。
- Electron 构建未生成原生模块时清理旧构建目录中的残留 `.node`，防止误打包过期二进制。
- 增加能力契约与硬链接保护测试及文档。

## 第二十九轮：Windows 文件 ID 与父目录句柄安全

- Windows 原生删除现在要求卷序列号和 64 位文件 ID 完全匹配，避免仅凭 size/mtime 判断目标身份。
- 增加父目录句柄链检查，拒绝 UNC/重解析点祖先及无法安全锁定的路径，并在删除前复核祖先身份。
- CI 增加 Node ABI 原生集成测试构建，再针对锁定的 Electron 38.8.6 ABI 重建并验证桌面产物；桌面构建会复制原生模块。
- 增加 Windows 文件 ID 匹配与错配保留测试。
## 第二十六轮

- 清理会话开始时记录本机文件/目录基础身份快照（lstat，不跟随符号链接）。
- 中断核对区分原路径基础身份一致、身份变化、缺失与不可访问；旧会话兼容无快照路径。
- 快照仅用于只读核对，不作为删除授权、内容完整性证明或自动恢复依据。

## 第十六轮

- 强化注册表清理目标白名单：仅允许已知卸载项/App Paths 根目录下的直接子键。
- 清理前重新扫描并复核候选分类，阻止过期扫描项或伪造路径直接进入备份/删除阶段。
- registry 插件升级至 1.1.0，新增目标范围测试与改造记录。

## 第十四轮（2026-12-12）

- startup 插件新增 Windows 系统计划任务保护：扫描阶段跳过 `\Microsoft\Windows\` 子树，避免把系统更新、安全与维护任务作为普通启动优化项。
- 计划任务禁用执行阶段增加二次保护，防止旧扫描结果或伪造清理项绕过扫描过滤。
- 增加计划任务保护规则单测；startup 插件版本升级至 `1.2.0`。
- 详见 `docs/plugin-quality-hardening-round14.md`。

# 更新日志（Changelog）

## 第二十二轮（2026-12-12）

- 清理确认弹窗新增执行前安全总览：当前有效选择数量、扫描时估算体积、风险分布、处理模式与可恢复性。
- 对取消/截断/错误扫描、扫描报告与当前列表不一致、失效或受保护选择显示警告；确认时再次校验选择，发现无效 ID 则中止并清理无效选择。
- 明确区分 Windows 回收站、CordClean 隔离区与永久删除；说明扫描体积不是实际释放空间，最终结果以内核清理报告为准。
- 新增纯函数预检模型及回归测试；不改变内核授权、路径策略或删除执行逻辑。
- 详见 [第二十二轮清理执行前安全总览](docs/clean-execution-preflight-round22.md)。


> 发布约定：**每次更新都必须有可读的更新说明**。
> 具体做法：新增 `docs/release-notes-vX.Y.Z.md`、在本文件追加对应条目、在 annotated tag 消息中写摘要，并在推送后创建 GitHub Release。
> 版本号遵循语义化版本；详细设计见对应文档。

## 未发布 — 规则库参考 PC-Cleaner v0.9.19 扩展（2026-11-24）

- 新增 10 条安全规则：NVIDIA ComputeCache；QQ 浏览器 Cache/Code Cache；搜狗 WebCache；
  Slack/Teams/飞书-Lark 缓存；传递优化跟踪日志；系统级 WER Temp；设备元数据缓存；
- 校正迁移时弱化的风险等级：system_logs/database_compact safe→caution（对齐 PC-Cleaner v0.9.19）；
- 当前规模：37 分类 / **395 条规则**（默认装载 31 类 / 306 条）；测试 **107 文件 / 939 用例**；
- 真实扫描：入库规则 296→306，项 462→463（+1 设备元数据缓存 713,480B），错误 0；
- 安全：初始化 0 条规则被安全门拒绝；`audit-plugin rule-pack` 0 错误 0 契约违例；
- 详细差异/新增规则表/未采纳项：[docs/verification/rule-pack-pc-v0919.md](docs/verification/rule-pack-pc-v0919.md)。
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

## 未发布 — 全面质量审查与内置插件维护（第十一轮，2026-12-12）

- 全面复核 12 个内置插件、AI、规则库、核心安全链与测试缺口；按现有证据保留已具备充分安全边界的插件，不盲目扩大删除范围；
- 修正 12 个插件 `package.json` 与运行时插件版本漂移，统一 `schemastery` 依赖声明至 `^3.18.0`；
- `docs:check` 新增内置插件包元数据与依赖兼容性检查；
- scheduler 升级至 2.2.0，清理已删除计划遗留的 `lastRuns`，避免陈旧状态无限积累或被复用计划 ID 继承；
- 详细审查结论与各插件升级判断见 [第十一轮全面审查记录](docs/plugin-quality-hardening-round11.md)。

## Round 15

- Hardened duplicate-file scanning with pre/post hash `lstat` snapshots; files modified, replaced, or converted to symbolic links during scanning are excluded from duplicate groups.
- Added snapshot-stability regression tests and bumped the duplicates plugin to 1.1.0.

## [Unreleased] - 第十七轮

- 强化回收站 `$I` / `$R` 清理前配对状态复核，拒绝使用过期孤立项状态删除新形成的配对数据。
- 回收站清理拒绝符号链接及特殊文件目标；recycle 插件版本升级至 1.2.0。

## 0.6.15 — 第十八轮清理执行链强化

- 非 Windows 目录清理改为严格遵循签发时冻结的子项清单，避免递归触及票据签发后新增的文件。
- 子项删除前复核类型、链接状态、设备号、inode、大小和修改时间；目录仅以非递归方式移除。
- 补充目录清理竞态回归测试与第十八轮改造记录。

## 第十九轮：产品化总审计

- 修复 6 个内置插件在 core manifest 中的版本漂移，并新增 `pnpm product:baseline:check` 一致性门禁。
- README、测试计划与架构文档不再把过期测试数量描述为当前事实。
- 将 0.6.10 性能数据明确标记为历史快照，避免误作 0.6.15 基准。
- 修正插件开发规范中 schemastery 版本示例及“新增插件无需修改内核”的过度承诺。
- 新增 `docs/productization-audit-round19.md`，记录产品能力矩阵、插件边界、架构风险、优先级路线与验证限制。

## [Unreleased] - 第二十轮

### Added
- 新增系统体检工作流中心，按已启用插件实际注册的任务分类提供系统维护、磁盘空间、隐私整理、启动与应用扫描入口。
- 增加完整体检和恢复/历史快捷入口，继续复用既有扫描、风险确认、清理和隔离区流程。

### Changed
- 概览入口更名为「系统体检」，同步更新导航描述。

### Safety
- 工作流只发起扫描，不自动选择或删除项目；扫描/清理进行中禁止重复启动。

## [Unreleased] - 第二十一轮

- 新增本机扫描报告摘要，保留最近 10 次扫描并提供最近两次扫描的只读差异对比。
- 扫描报告不保存绝对路径、文件名或内容；截断报告会明确标记比较不完整。
- 在历史与隔离区页面明确区分 CordClean 隔离区、Windows 回收站、永久删除与最近一次撤销的恢复边界。
- 新增扫描报告快照纯函数及回归测试。

## 第二十三轮（清理执行审计与持久化）

- 为 `CleanReport` 增加逐项执行审计，记录成功、失败、跳过、已不存在及实际处理模式；达到上限时显式标记截断。
- 撤销凭据增加项目与任务标识，降低只依赖路径进行追踪的歧义。
- 宿主持久化最近 20 次非预演清理报告，新增审计列表/详情 RPC。
- 历史与隔离区页面新增清理执行审计表格和逐项详情。
- 新增 `docs/clean-execution-audit-round23.md`，明确本机路径隐私、插件自定义清理可观测性及恢复边界。

## 第二十四轮：事务化清理会话与崩溃恢复核对

- 新增本机清理会话日志，记录会话开始、逐项开始、逐项结果与结束状态。
- 应用启动时将遗留的 running 会话标记为 interrupted；不自动重放任何未完成项目。
- 新增 `clean/recovery-list` RPC，在历史与隔离区页面显示异常中断会话及状态不确定项目数量。
- 会话开始/项目开始日志无法持久化时阻止后续破坏性操作；结果日志失败则保留保守的 running 状态供下次核对。
- 新增清理会话日志状态转换测试。
- 安全边界：running 项目只表示结果不确定，不代表尚未执行；恢复前必须重新扫描与复核。


## 第二十五轮

- 新增中断清理会话逐项只读核对 API 与历史页交互。
- 显式区分隔离区可恢复、回收站手动还原、永久删除、插件专用恢复及文件系统状态不确定。
- 撤销上次清理后追加逐项恢复审计记录。
- 增加恢复状态映射测试与安全边界文档。

## 第二十七轮 - 清理执行窗口二次身份复核

- 补偿链签发改用 `lstat`，冻结文件对象的设备/inode、大小、修改时间、状态变更时间与模式提示。
- 执行前增加 ctime/mode 校验；执行器在实际隔离、压缩、删除前再次复核，回收站批次逐项复核后才提交。
- 增加签发后文件变化的回归测试与 TOCTOU 限制说明。

## 第二十八轮：Windows 原生文件句柄安全层

- 新增可选 Node-API Windows 文件删除模块：打开重解析点本身、拒绝目录/链接、按句柄复核 size/mtime，并通过 `SetFileInformationByHandle` 标记删除。
- 新增 utils 适配层与能力状态查询；原生模块缺失时明确报告不可用并兼容既有 Node 路径执行。
- 执行器仅对 Windows 普通文件的永久删除接入原生路径；原生调用失败时 fail-closed，不回退路径删除。
- 新增原生模块构建说明、限制说明与 adapter 测试。

## 第二十六至三十一轮持续强化（第二十六至三十一轮）
- 第二十六轮：清理会话增加文件身份快照及中断核对字段。
- 第二十七轮：清理执行前增加最后时刻身份复核，缩小路径检查与使用之间的时间窗口。
- 第二十八至三十轮：引入可选 Windows 原生文件句柄删除、文件 ID/父目录链/硬链接策略及原生能力契约。
- 第三十一轮：抽象 `WindowsFileSafetyProvider` 稳定接口；AI 清理顾问自定义提示词改为追加式，保护内置安全基线；AI 插件工坊强化未来模型兼容、输入不可信、插件非沙箱及可验证交付约束。


## 第三十二轮：AI 工程上下文与证据契约强化

- AI 插件工坊新增版本化工程事实快照：仅提供白名单宿主服务与脱敏内置任务事实，明确快照之外的 API 未知，不得臆造。
- 工坊定点修复请求将需求、诊断、上下文与源文件作为 JSON 编码的不可信数据传递，减少项目内容中的提示注入混淆。
- AI 清理顾问提示词升级为契约版本 2，建议数量改为 0–5 条，证据不足时允许为空，避免与“不得凑数”规则冲突。
- 明确多模态、工具调用和更强推理不扩大本次输入数据范围，也不产生文件访问或删除授权。
- 增加工程快照白名单、任务脱敏及提示词边界回归测试。

## 第三十三轮（AI 工坊 SDK 知识契约与多文件迭代加固）
- AI 插件工坊工程事实快照升级至 schema v2，增加来自共享插件契约常量的插件类型、客户端模式、manifest 必填字段、生命周期约束和包体积上限。
- 明确快照是精简 SDK 契约而非完整 SDK 文档，未知 API 仍必须标注未知，不得臆造。
- 多文件插件迭代请求改为 JSON 数据封装，将用户需求和现有插件源码作为不可信数据传递，降低源码注释/内容混入高优先级指令的风险。
- 扩展工程快照契约测试，覆盖 SDK 元数据、生命周期和包限制。

## 第三十四轮（AI 工坊 SDK 知识检索）

- 工坊工程上下文升级为 Schema v3，加入按需求检索的共享插件契约知识片段。
- 知识片段覆盖 Manifest、声明式 UI、清理服务、设置/系统服务、插件管理和 RPC 协议，并携带来源路径、符号与信任标记。
- 生成流程将用户需求传入检索器，限制知识片段数量，明确未命中 API 不得臆造。
- 新增知识检索契约测试与技术边界文档。

## 2026-12-12 — 第三十五轮：AI 插件工程计划阶段

- AI 插件生成改为先规划后生成：增加结构化工程计划 JSON 阶段。
- 新增工程计划本地校验，约束插件类型、服务白名单、依赖、文件树、扫描范围与权限。
- 自动规划阶段强制关闭网络和子进程权限；清理插件必须声明 cleaner 服务与扫描范围。
- 将通过校验的计划传入代码生成请求，并保留原有安装前校验与逐文件语法检查。
- 增加 planning/planned 进度状态与工程计划契约测试。
