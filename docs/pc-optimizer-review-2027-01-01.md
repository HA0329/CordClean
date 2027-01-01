# CordClean ×「系统清理与优化助手」审查评价

> 审查日期：2027-01-01
> 审查对象：CordClean v0.36.2.5（本地工作树）
> 对照基准：`doubao-pc-optimizer` 技能（`SKILL.md`、`references/windows-cleanup.md`、`references/windows-tuning.md`、`references/windows-game-fps.md`）
> 说明：本报告最初只做审查与改进建议；P0–P2 已在本地工作树完成代码与文档收敛，以下各节已同步标注实施状态。
> 当前规则库口径：40 个分类 / 448 条规则（为 `downloads`/`windows_old` 增加只读标记，为 Prefetch/Windows Temp/SystemTemp 补 `skipIfInUse` + `requiresAdmin`，并新增 NVIDIA / AMD 驱动安装缓存、热门 AI 工具缓存两个扩展方向）。

## 1. 总体结论

CordClean 在**删除安全链、白名单路径策略、隔离区、诚实计量、扫描与清理分离、审计与历史**这些核心维度上，已经明显强于一般的“清理脚本/清理工具”，与系统清理与优化助手的“先扫描、再出方案、确认后执行、可回滚”原则高度一致。尤其是把清理能力插件化、把删除做成事务、把 AI 输出当不可信输入，属于加分项。

主要差距不在架构，而在**产品策略与“不可逆项/个人文件/系统工具”的处理口径**：

- 回收站目前被标成 `safe` 且默认选中，与“回收站默认不清空、需单独确认”的安全原则直接冲突；
- “下载目录”规则可以删除用户的下载文件，与“个人目录只报告不删除”的原则冲突；
- `Windows.old` 走的是引擎 `delete_dir`，而更稳妥的做法是引导系统工具（设置→存储 / cleanmgr）并单独确认；
- 启动项管理偏向“删除 Run 键值/启动文件夹文件”，缺少任务管理器同款的 `StartupApproved` 禁用语义；
- 更新缓存只做 `clear_dir`，没有可选的“停止 wuauserv → 清理 → 恢复原状态”处理，可能因服务占用跳过部分文件；
- 项目定位是“清理”，不包含系统调优/游戏帧率优化，这本身合理；可以补只读诊断，但不建议为了“全能”引入电源计划、服务、内存清理等高风险项。

## 2. 对照评价矩阵

| 维度 | 清理与优化助手原则 | CordClean 当前表现 | 评价 |
| --- | --- | --- | --- |
| 先只读扫描再执行 | 扫描不修改系统，先给方案 | 扫描与清理严格分离；扫描只产出候选，支持 dryRun 预演 | ✅ 对齐 |
| 清理前预估容量与合计 | 每项可释放容量 + 合计，用户先知道要删多少 | 任务级估算、勾选合计、清理报告、诚实计量 | ✅ 对齐 |
| 确认后执行 | 用户勾选后才清理，高风险项显式确认 | 安全项默认推荐、谨慎/高风险默认不选、确认摘要、维护计划预览 | ✅ 基本对齐；不可逆项需加强 |
| 风险分级 | L0 只读 / L1 安全清理 / L2 系统修改 / L3 禁止 | 任务 `safe/caution/risky` + 路径策略 + 补偿链；无 L2 调优项 | ✅ 清理范围内对齐 |
| 白名单与黑名单 | 临时文件/缓存可清；WinSxS、Installer、页面文件、个人目录不可删 | 规则库明确排除 WinSxS/MSI Cache，路径策略保护系统目录；规则审计有拦截记录 | ✅ 强项 |
| 个人文件只报告 | 桌面/文档/图片/视频/下载中的文件只报告，不代删 | `downloads-1/2/3` 的 target 已加 `readonly: true`，规则评估器只报告路径/大小并标 `protected` + `只读报告`；`usage_traces` 仍保持默认不选和提示 | ✅ 已收敛为只读报告 |
| 回收站 | 默认不清空，扫描只报告；明确确认后才清空 | `recycle` 任务已改为 `risk: risky`、`defaultSelected: false`；每个草稿带 `irreversible: true`、`caution`/`risky`，不参与推荐与“全选”；确认弹窗新增“不可恢复”勾选项 | ✅ 已对齐 |
| Windows.old | 默认不删；必须单项确认，优先用系统工具，禁止脚本强删 | `windows_old-1` 的 target 已加 `readonly: true`，只报告不执行 `delete_dir`；清理页系统工具卡片提供“存储感知/cleanmgr”引导 | ✅ 已收敛为只读 + 系统工具引导 |
| 更新缓存 | 可清 `SoftwareDistribution/Download`；停止服务须记录并恢复原状态 | `system_admin-1` 保持 `clear_dir` + `skipIfInUse` + `requiresAdmin`；**不停止/不修改 wuauserv 状态**，正在使用的文件直接跳过，避免服务状态改变；系统工具卡片提供手动处理入口 | ✅ 安全默认 + 明确口径 |
| 缩略图/预读取/着色器缓存 | 缩略图、着色器可清；Prefetch 收益小、可选项 | 规则覆盖 `thumbcache_*`、DXCache/D3DSCache/NVIDIA/AMD、Prefetch（caution） | ✅ 覆盖完整 |
| 崩溃转储/日志 | 系统日志、WER、Minidump、MEMORY.DMP 可清；排障时保留 | `system_logs`、`crash_telemetry` 覆盖 WER/转储/日志，并有 `skipIfInUse`；同时对 Prefetch、`Windows\Temp`、`SystemTemp` 补 `skipIfInUse` + `requiresAdmin`；`MEMORY.DMP` 由系统工具卡片引导用磁盘清理处理 | ✅ 基本对齐 + 规则加固 |
| 浏览器缓存与隐私 | 只清 Cache/Code Cache；不碰密码/Cookie/历史（除非单独确认） | `web_cache` 与 `browser_privacy` 分分类；隐私项为 risky 且默认不装载 | ✅ 对齐 |
| 微信/聊天缓存 | 只清缓存，不删用户接收的文件/聊天记录 | `wechat_cache` 16 条规则均指缓存/日志/升级包/小程序缓存，未包含聊天文件目录 | ✅ 对齐 |
| 启动项管理 | 禁用优先，不直接删除；保留安全软件/OEM/输入法/云同步 | HKCU Run / 用户启动文件夹改为 `StartupApproved` 禁用（可恢复）；HKLM/公共启动文件夹仍删除但保留 `.reg` 备份；安全软件/OEM/输入法/云同步等给出“建议保留”提示 | ✅ 已改善 |
| 注册表清理 | 禁止批量删注册表；修改前备份，可回滚 | 注册表高风险默认不选，删除前 `reg export`，失败则中止 | ✅ 较稳健 |
| 进程/内存/服务调优 | 不杀关键进程；不推“内存整理”；服务默认不动 | 不做进程/服务/内存清理；未引入危险优化项 | ✅ 克制合理 |
| 游戏帧率优化 | 软件优化通常 5–15%，不夸大；不碰 VBS/核心隔离/页面文件 | 不在定位内；未提供电源计划/GameDVR/HAGS 等修改 | ✅ 未越界；建议保持定位 |
| 报告与回滚 | 前后对比、撤销方式、删除去向 | 历史、隔离区恢复、注册表备份、回收站回执、JSONL 日志；清理页新增系统盘清理前后可用空间对比（清理后重新采样） | ✅ 强项 + 已补对比 |
| AI 安全边界 | 不直接执行删除，人工确认 | AI 顾问只建议、工坊生成需四道静态闸门 + 运行时测试 + 人工审阅；模型无删除接口 | ✅ 超出基线 |

## 3. 值得保留的优点

1. **事务化删除链**：路径策略 + 链接祖先 + 补偿链 + 一次性 `CleanTicket` + 执行器复核 + 隔离区/回收站 + 审计，比“扫描后直接 `fs.rm`”高一个层级。
2. **诚实计量**：区分 `freedBytes / recycledBytes / quarantinedBytes / vanished / skipped`，不把“搬到隔离区”说成“已释放”。
3. **规则即数据**：40 类 / 448 条规则，新增清理域不用改内核；规则审计能发现死规则和路径策略拦截。
4. **AI 产出准入闭环**：AI 只给建议；工坊生成物走“四道静态闸门 → 运行时测试 → 人工审阅 → staging 原子安装/回滚”，模型不持有删除接口。
5. **对 OS 隔离边界的诚实说明**：os-sandbox 只强制写/删 + Job，读/网络/子进程未隔离；文档没有把它吹成“完整 OS 沙箱”，这在答辩中很重要。
6. **克制的功能边界**：没有加“内存整理”“一键优化服务”“关闭 Defender”这类伪优化或高风险项，符合清理工具的本分。

## 4. 优先补足与改善建议（实施状态）

### P0：策略冲突（已实现）

1. **回收站：默认不选、不可逆二确认（✅ 已完成）**
   - `packages/plugins/recycle/src/index.ts`：任务改为 `risk: 'risky'`、`defaultSelected: false`；提示“默认不选、不进入推荐/全选”。
   - `packages/plugins/recycle/src/pairing.ts`：正常配对草稿改为 `caution` + `defaultSelected: false` + `irreversible: true`；损坏配对/孤立残留同样带 `irreversible`。
   - `packages/shared/src/selection.ts`：`recommendIds()` 跳过 `readonly` 与 `irreversible` 项。
   - `packages/core/src/domains/engine/cleaner.ts`：`pushItem()` 对 `readonly`/`irreversible` 强制 `defaultSelected: false`，只读项标 `protected`。
   - `packages/ui/src/views/CleanView.vue` / `clean-preflight.ts`：批量选择排除不可逆项；确认弹窗显示“不可恢复”提示，必须勾选复选框才能继续；列表展示“不可恢复/只读报告”标签。

2. **下载目录：只读报告（✅ 已完成）**
   - `packages/shared/src/rules.ts`：`RuleTarget` 新增 `readonly?: boolean`。
   - `packages/plugins/rule-pack/src/index.ts`：`readonly` 目标只报告、不产出可清理项；`clear_dir/delete_dir` 分支只统计 `folderSize` 后返回只读报告。
   - `packages/plugins/rule-pack/rules/catalog.json`：`downloads-1/2/3`、`windows_old-1` 加 `"readonly": true`；`system_admin-2/3/4` 的 Prefetch、`Windows\Temp`、`SystemTemp` 补 `skipIfInUse: true` + `requiresAdmin: true`；`extra.json` 的 Prefetch 规则同步补标记。

### P1：重要改善（已实现 / 明确口径）

3. **`Windows.old`：只读 + 系统工具引导（✅ 已完成）**
   - `windows_old-1` 保持 `risky`、默认不装载，target 改为 `readonly: true`，不再走引擎 `delete_dir`；清理页系统工具卡片提供“设置 → 系统 → 存储 → 临时文件 → 以前的 Windows 安装”与 `cleanmgr` 引导。

4. **启动项：StartupApproved 禁用优先（✅ 已完成）**
   - `packages/plugins/startup/src/index.ts`：HKCU Run 写入 `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run` 的 12 字节禁用值；用户启动文件夹写入 `StartupApproved\StartupFolder`；`meta.action='disable'`、`restorable: true`。
   - HKLM / 公共启动文件夹仍删除但保留 `.reg` 备份并提示管理员权限。
   - 新增 `startupKeepHint()`：对安全软件、显卡/OEM 管理、输入法、云同步等给出“建议保留”提示（仅提示，不阻止手动操作）。

5. **更新缓存：保持安全默认（✅ 明确设计决策）**
   - `system_admin-1`（`SoftwareDistribution/Download`）保持 `clear_dir + skipIfInUse + requiresAdmin`，**不自动停止 wuauserv、不改服务启动类型**，避免引入服务状态恢复风险；正在使用的文件跳过并在结果中体现。需要完整清理时通过系统工具卡片引导用户用 Windows 自带磁盘清理/存储感知。

6. **不可逆 / 只读标记（✅ 已完成）**
   - `CleanItem` / `CleanItemDraft` 新增 `irreversible?: boolean`、`readonly?: boolean`；`CleanPreflight` 新增 `irreversible` / `irreversibleBytes`，维护计划增加 `irreversibleItems` 与不可恢复额外确认提示。
   - 规则 schema 通过 `RuleTarget.readonly` 支持只读报告规则；当前 `downloads-1/2/3` 与 `windows_old-1` 已使用该标记。

### P2：可选增强（已完成安全部分，保持范围克制）

7. **只读诊断（✅ 已补关键项）**
   - 概览页新增内存占用 ≥85% 提示（建议关闭不用的后台程序或重启，不推荐“内存整理/压缩”工具）；原有磁盘 ≥90% 紧张告警保留。
   - 清理页“系统工具（只读引导）”卡片集中展示 `cleanmgr`、存储感知、DISM 组件清理、任务管理器启动项、Windows.old 清理、还原点/卷影副本只读查看命令，只复制命令不代执行系统修改。
8. **系统工具入口（✅ 已完成）**：同上，只提供说明和复制，不自动改服务/启动项/电源计划。
9. **清理前后空间对比（✅ 已完成）**：`store.ts` 在清理开始时记录系统盘快照，`clean/done` 后重新采样，清理结果页展示“清理前/后 C 盘可用空间 →”；预演不展示。
10. **保持范围克制（✅ 坚持）**：未新增“内存整理/压缩”、批量禁用服务、GameDVR/HAGS/电源计划修改、关闭 VBS/Defender 等功能。

### 规则库补全说明

- 原规则库已覆盖清理助手白名单的大部分：`system_temp`（`%TEMP%`、`Windows\Temp`、崩溃转储、缩略图/图标缓存、WER）、`system_admin`（`SoftwareDistribution/Download`、Prefetch、系统转储、LiveKernelReports、传递优化、组件日志、搜索索引等）、`system_logs`、`gpu_caches`、`web_cache`、`wechat_cache`、`crash_telemetry`、浏览器/云盘/通讯/影音/办公/游戏缓存等。
- 本轮补充与收敛：`downloads-1/2/3` 与 `windows_old-1` 只读；为 `system_admin-2/3/4` 与 extra Prefetch 规则补 `skipIfInUse` + `requiresAdmin`；新增 `nvidia_driver_cache` 分类（6 条：NVIDIA App 的 grd / crd / nvapp、旧版 GeForce Experience Downloader、NVIDIA App 日志、`C:\NVIDIA` 旧版独立安装包解压残留）；新增 `amd_driver_cache` 分类（1 条：`C:\AMD` 驱动安装包解压残留）；新增 `ai_tool_caches` 分类（46 条：WorkBuddy、CodeBuddy IDE/CLI、豆包桌面端、Trae/Trae CN、Claude Desktop 标准与 MSIX、Cursor、Windsurf 的缓存/日志/traces/诊断目录）；这些分类均为 `caution`、默认不勾选，缓存/日志规则均 `skipIfInUse`，显卡驱动安装残留规则需管理员，明确不触碰已安装驱动与 WorkBuddy/CodeBuddy/豆包/Claude/Cursor/Windsurf 的会话、工作空间、登录态、技能、记忆和配置；`MEMORY.DMP` 因位于受保护 `%WINDIR%` 根、规则导入会被安全策略拒绝（运行时日志：`规则包 system_admin：1 条规则因安全策略跳过`），改由系统工具卡片引导用磁盘清理处理，不为了“多一条规则”绕过路径策略；保留 `WinSxS`、`Installer`、`pagefile.sys`、`hiberfil.sys`、个人目录等黑名单边界。
- 规则审计结果：40 个分类 / 448 条规则 / 469 个候选根目录；结构校验 0 错误；未实现规则类型 0 条；本机 NVIDIA 驱动缓存 4/6 个目录、豆包 AI 缓存 14/46 个目录存在，其余工具目录本机未安装，策略拦截 0 个新增目标。

## 5. 对论文与答辩的用法

- 可以把“CordClean 与系统清理安全原则的对齐”写成第 3/4 章的需求与安全设计依据：
  - 不删个人文件、不默认清空回收站、不可逆项单独确认、系统工具优先、启动项禁用优先、失败跳过不强杀进程、诚实计量与可回滚。
- 把本轮“安全策略收敛”写入 CHANGELOG 与答辩材料：回收站默认不选 + 不可逆确认、下载目录/`Windows.old`/`MEMORY.DMP` 只读报告、启动项 `StartupApproved` 禁用、系统工具只读引导、清理前后空间对比。
- 答辩时主动说明：CordClean 不是系统调优/杀毒软件，而是“安全清理 + 插件架构”的验证；不承诺帧率提升，也不做服务/注册表批量优化。

## 6. 本次同步更新的旧文档

- `docs/thesis-outline.md`：修正 8→9 个默认启用插件、6→7 个页面、12→13 个插件（性能快照处标注 v0.6.10 口径）、67/76→78 个缺陷与 D-01–D-78。
- `docs/proposal-alignment.md`：更新“当前版本”行的插件/运行时口径（12 个可信 worker + 1 个 in-process `system-info`，13 个内置插件，默认启用 9 个）。
- `docs/current-baseline.md`：修正 `system-info` 采样周期为每秒（v0.36.2.5 起），以及当前基线中“12 worker + 1 in-process system-info”的表述。
- `README.md`：更新规则库表（448 条 / 397 条默认装载）、回收站与启动项风险/动作说明、扫描结果选择 v2 的安全特性、已知限制。
- `docs/defect-log.md`：移除“计划任务不支持禁用”的过时限制，改为说明启动项以禁用为主（StartupApproved / `/DISABLE`）。
- 本报告：`docs/pc-optimizer-review-2027-01-01.md`。
