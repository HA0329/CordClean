## v0.36.2.6 — 2027-01-01

> 发布说明：[docs/release-notes-v0.36.2.6.md](docs/release-notes-v0.36.2.6.md)

主题：**清理安全策略收敛 + 热门应用规则库扩充**。回收站默认不选并加不可逆确认；下载目录、`Windows.old` 改为只读报告；启动项优先 `StartupApproved` 禁用；新增系统工具只读引导、内存预警与清理前后系统盘对比；规则库由 37 类 / 395 条扩充到 40 类 / 448 条，新增 NVIDIA/AMD 驱动安装缓存与 WorkBuddy、CodeBuddy、豆包、Trae、Claude Desktop、Cursor、Windsurf 缓存日志规则。

- **安全策略**：回收站改 `risky`、`defaultSelected: false`、`irreversible: true`；确认弹窗需勾选不可恢复；下载目录与 `Windows.old` 加 `readonly: true`；`CleanItem` / `RuleTarget` 新增只读/不可逆标记。
- **启动项**：HKCU Run、用户启动文件夹写 `StartupApproved` 禁用键（可恢复），计划任务 `/DISABLE`；HKLM / 公共启动文件夹保留 `.reg` 备份；新增安全软件/OEM/输入法/云同步“建议保留”提示。
- **系统工具与诊断**：清理页新增 `cleanmgr` / 存储感知 / DISM / 任务管理器 / Windows.old / 还原点只读引导卡片；概览新增内存 ≥85% 预警；清理结果页展示系统盘前后可用空间；更新缓存保持 `skipIfInUse` 不停止服务，Prefetch/Windows Temp/SystemTemp 补占用跳过与管理员标记。
- **规则库**：新增 NVIDIA 驱动更新缓存 6 条、AMD 驱动安装残留 1 条、AI 工具缓存 46 条（WorkBuddy/CodeBuddy/豆包/Trae/Claude/Cursor/Windsurf）；全部 `caution`、默认不选、`skipIfInUse`，明确不触碰用户会话、工作空间、登录态、配置与已安装驱动。
- **文档与验证**：更新审查报告、README、缺陷记录、release notes 与当前口径；facts、docs、SDK、内置 worker、桌面端产物同步；规则相关 22 用例通过，typecheck / facts / docs / plugins / product-baseline / ui-layout / build:desktop 通过。
- **发布**：版本号 `0.36.2.5 → 0.36.2.6`；源码 zip 生成于仓库外上级目录；本地无 `git`，未提交/推送远端。

## v0.36.2.5 — 2026-12-23

> 发布说明：[docs/release-notes-v0.36.2.5.md](docs/release-notes-v0.36.2.5.md)

主题：**外部评审核实后的数据安全与契约一致性修复**。按复核后的问题清单修 mover、清理统计、调度授权、Electron/WS 契约、AI 隐私文案及关键 UI 缺陷；RPC 84、插件 13（默认启用 9）、任务 38、规则 395 不变，无新增依赖。

- **mover**：`COPYFILE_EXCL` 原子占位解决同名并发覆盖；目标目录在 mkdir 前后按真实路径检查 `isProtected`，拒绝 NTFS junction 写入受保护目录；链接失败后源还原失败时保留目标幸存副本并如实报告，目录回滚二次失败不再谎称已还原；目录字节数用 `folderSize` 统计。
- **清理统计**：自定义 `task.clean` 成功字节计入 `freedBytes` / `quarantinedBytes`（清空回收站报告不再为 0）；vanished 不重复计失败/进 failures，自定义 vanished 补计 `vanished`。
- **调度授权**：设置页先保存草稿并只发送白名单字段；`scheduler/authorize` 返回计划内真实 hash；插件停用时 `scheduler/run` 明确报错且界面禁用“立即运行”。
- **跨壳与传输**：Electron IPC 接入共享 `validateParams` 与自有属性查表，`clean/start` 空 `itemIds` 被拒绝；导航仅允许 `uiEntry` 并拦截 `will-redirect`；JSON-RPC 校验请求对象/method/自有 handler、校验包进 try/catch，畸形帧返回标准错误；HTTP/WS 上限统一 32MB，工坊文件总量限 16MB；WS 断线清空队列不重放已失败写命令。
- **AI 隐私**：隐私说明按实际发文字段重写（主目录文件夹名、已安装软件名、上下文摘要、补充文本/截图、API Key 鉴权直发）；egress 字节按完整请求体统计。
- **UI/文档**：分类汇总 checkbox 移出 group、修复全选/半选；点击卡片/标题可勾选；补 aria-label 与禁用态；扫描后任务面板默认收起为摘要（修改任务可展开）；明细表操作列 `fixed="right"`；README 13 插件图与粘连链接修复；known-issues 移除个人环境记录。
- **同日补充（不升版本号，仍为 v0.36.2.5）**：启动/状态/停止共用 `scripts/process-identity.mjs`（PID + 完整命令行入口路径 + `/api/ping` JSON 身份）；7 个 BAT 透传真实退出码；legacy 外部 `.mjs` 插件 idle 释放后重新启用会重建代理并恢复配置；窄屏侧栏改为 `matchMedia` 驱动，`Ctrl+K`/切换按钮以 232px 浮层展开并聚焦、`Esc`/导航收起、短 aria-label；主蓝与 warning 对比度分别提升到 5.24:1/4.64:1；历史页回收站标题改为“上次撤销涉及的回收站项”；停用插件尾注改“启用后可查看配置”、禁用热重载；新增 status-safety、idle 重启用、对比度回归。
- **测试/验证**：管理员恢复工作区 Medium 后，全量 `pnpm test` **166/166 文件通过；1322 passed / 5 skipped（1327 executed）**；事实表 **167 文件 / 1331 用例**；typecheck/typecheck:ui/verify:checks/build 通过；真实 Electron E2E-UI、全量交互 **46/46**、布局 **35 状态**、清理页 **25/25**、窄屏侧栏探针均通过。截图重新生成于 v0.36.2.5。
- **发布**：版本号保持 v0.36.2.5 不变；源码 zip 重新生成于仓库外上级目录，本地 tag 随补充提交更新。未推送远端；其余未处理的 P2/P3（工坊标题层级/重复提示/按钮折行、Element Plus 全量迁移、CI 发布流、跨平台测试解耦等）与既有 os-sandbox/API Key 边界保留在发布说明中。

## v0.36.2.4 — 2026-12-22

> 发布说明：[docs/release-notes-v0.36.2.4.md](docs/release-notes-v0.36.2.4.md)

主题：**四段修订号发布（v0.36.2.4）与宿主版本兼容**。在 v0.36.2 / `a611265` 基础上只升级版本号并适配四段版本比较；清理逻辑、RPC（84）、内置插件（13，默认启用 9）、任务（38）、规则（395）与权限边界均不变，无新增依赖。

- **版本号**：`pnpm version:bump 0.36.2.4` 支持可选第四段修订号；根及 7 个 workspace `package.json`、内核 `APP_VERSION`、运行时测试 `VERSION`、facts、SDK、12 个内置 worker 产物与 16 个当前口径文档的 115 处标记全部同步。事实表 **164 文件 / 1314 用例**（新增 2 条）；README 当前版本/最新发布指向本版说明。
- **插件兼容**：`parseVersion` / `compareVersions` / `satisfiesVersionRange` 支持四段数字修订号（缺省按 0 处理，比较纳入 `revision`），范围比较符与 `^`/`~` 也接受四段版本；`0.36.2.4` 不再触发 `invalid-app-version`，工坊按当前宿主合成的 `engines.cordclean: ^0.36.2.4` 合法且匹配当前宿主。`0.36.2.3` 不满足 `^0.36.2.4`，`0.36.2.5` 满足，旧三段范围语义保持。
- **测试/验证**：全量 `pnpm test` **163 文件通过；1305 passed / 5 skipped（1310 executed）**；`typecheck`、`typecheck:ui`、`verify:checks`、`build` 通过；`package-release.mjs --intro` 生成源码包并压缩为 zip。详见发布说明与本地 `.run/v03624-*.log`。
- **兼容说明**：四段版本号是本项目修订号扩展，不是 SemVer 2.0.0；对外以源码 zip 分发，不发布 npm 包、不推送远端。继承 v0.36.2 的 legacy 外部 `.mjs` 插件 idle 释放后再启用遗留边界，见 [known-issues.md](docs/known-issues.md)。

## v0.36.2 — 2026-12-22

> 发布说明：[docs/release-notes-v0.36.2.md](docs/release-notes-v0.36.2.md) · 质量审计：[docs/quality-audit-v0.36.2.md](docs/quality-audit-v0.36.2.md) · 验证记录：[docs/verification/v0362-quality-audit-fixes-2026-12-22.md](docs/verification/v0362-quality-audit-fixes-2026-12-22.md)

主题：**全面质量与代码审计后的稳定性修复**（四个只读子审计 + 主代理回归，22 项确证发现修复 21 项、1 项列入下一版）。无新 RPC/权限/UI 渲染类型：RPC 84、内置插件 13（12 worker + 1 in-process）、默认启用 9、任务 38、规则 395 不变。

- **启动/构建**：撤回 v0.36.1 的“工作区临时目录”方案（火绒实时扫描会短暂锁定 → `The process cannot access the file because it is being used by another process`），根 `build:ui` 恢复直接 Vite/系统 `%TEMP%`；当前工作区完整性标签已恢复 Medium（全树 104,257 对象 Medium、0 Low）。`start:desktop` 改为 `pnpm build`（含 OS 沙箱 helper 与 12 worker），`dev:desktop` 改用 `pnpm build:desktop`；`launch.mjs` 隐藏模式从首行起写 `.run/launch.log`，预检失败立即退出并保留日志，已有桌面实例不再误开浏览器；`status.mjs` 用 `.run/cordclean.mode` + Electron 窗口就绪后写入的 `.run/desktop-ready` 区分“正在启动（桌面版）”/“运行中（桌面版）”，不再套用 Web 端口；`stop.mjs` 用 PowerShell/CIM 校验命令行归属后才终止，移除按端口兜底误杀，陈旧 PID 不杀无关进程。
- **分类修复**：`normalizeWorkerTaskDefinition` 分类白名单改为从共享 `CATEGORIES` 派生，保留 `browser/privacy/dev`；恢复了规则库任务正确归属，概览从“系统维护 34 / 隐私整理 0”恢复为 **系统维护 29 / 隐私整理 5 / 磁盘空间 3 / 启动与应用 1**（默认风险设置；隐私整理含 4 个浏览器任务 + 使用痕迹）。E2E 新增“隐私整理 5 个可用任务 · 扫描按钮可点击”实机断言。
- **安全与内核**：`action:'report'` 在 `scanRule` 入口统一短路（find_dirs/files_by_rule/compact_db 不再产出删除/压缩项）；`analysis.roots` 构造与热更新都拒绝盘符根（与 addRoot 同守卫，设置 UI 同步拦截）；rule-pack 只使用 `importRules.accepted` 进行辖区登记/任务定义/扫描；停用的 v2 worker 包调用 `defaults()`/`updateConfig()` 不再在宿主 import 插件入口（保留上次 worker 默认值）；pre-aborted signal 直接取消不派发 worker scan/clean；worker 省略 `defaultSelected` 保持未声明由引擎按 risk 推导；legacy 外部插件 runtime 正确标记 `legacy-worker`。同时 `package-release.mjs` 拒绝目标覆盖/包含源仓库，并把 `git ls-files` 提前到删除前。
- **前端**：`init()` 重试前关闭旧 transport（Electron `close()` 调用 preload 返回的取消函数），避免重复处理事件；“只看推荐”改按当前推荐集合过滤，与阈值/包含谨慎项一致；扫描/清理启动失败恢复上一份报告；概览“来自 N 个已启用插件”只数有任务的插件；插件源码/配置弹窗加请求序号防旧响应覆盖新弹窗；E2E 清理 localStorage 后重载页面，消除历史折叠偏好影响。
- **测试/验证**：新增 `worker-task-category`(3)、`package-release`(2)、`stop-safety`(3)、`launch-script`(1)、`ui-transport`(1) 并扩充 rule-pack-evaluator/safety-hardening/native-worker-runtime/external-install/builtin-c-workers；全量 **163 文件通过；1303 passed / 5 skipped（1308 executed）**；facts **164 文件 / 1312 用例**；typecheck/typecheck:ui/verify:checks/build/e2e-ui 通过；实际一键启动（Explorer Medium 令牌 + 隔离数据）约 11 秒出现窗口，状态由“正在启动（桌面版）”转“运行中（桌面版）”，stop.mjs 成功关闭。概览等 4 张截图重新生成（38 任务 / 来自 8 个已启用插件 / v0.36.2）。
- **遗留**：legacy 外部 `.mjs` 插件停用超过 5 分钟被 idle dispose 后再启用仍复用旧 synthetic、扫描报“插件已卸载”，需重建 proxy/synthetic，列入下一版；后台模式父进程仍不等待隐藏子进程结束（失败原因已落 `.run/launch.log`）。

## v0.36.1 — 2026-12-22

> 勘误（v0.36.2）：本版的工作区临时目录包装器在火绒实时扫描下会被占用，已由 [v0.36.2](docs/release-notes-v0.36.2.md) 撤回并替代。

> 发布说明：[docs/release-notes-v0.36.1.md](docs/release-notes-v0.36.1.md) · 验证记录：[docs/verification/v0361-launch-build-fix-2026-12-22.md](docs/verification/v0361-launch-build-fix-2026-12-22.md)

主题：**修复 Windows 一键启动构建时 `[vite:esbuild-transpile] remove ...: Access is denied`**。无功能/权限变化：RPC 84、内置插件 13（12 worker + 1 in-process）、默认启用 9、任务 38、规则 395 不变。

- **根因**：工作区根及 `node_modules` 下的 `esbuild.exe`/Electron 等继承 `Mandatory Label\Low Mandatory Level`（DSH Windows `workspace-write` 沙箱常驻标签）。普通权限（Medium）双击启动时，Low 完整性的 esbuild 在 >1 MiB transform 时于系统 `%TEMP%`（Medium）建临时文件，随后 `remove ...: Access is denied`，Vite 构建因此失败；不是代码或依赖损坏。
- **环境修复**：用 `icacls "<工作区>" /setintegritylevel "(OI)(CI)M"` 将工作区根恢复 Medium（不改 DACL/所有者）；全树复核对象均为 Medium、0 个 Low；清除失败构建残留的临时文件后 `pnpm build:ui` 正常通过。
- **构建加固**：根 `build:ui` 改走 `scripts/build-ui.ts` + `scripts/ui-build-env.ts`——为 Vite 子进程把 `TEMP/TMP/TMPDIR` 限定到工作区内 `.run/build-tmp`，让 esbuild 临时文件继承与工作区相同的完整性，不再跨完整性删除；普通环境无行为变化。模拟“工作区 Low + esbuild Low、由 Explorer Medium 令牌启动”的回归构建通过（1780 modules / 6.83s / 0 全局临时残留）。
- **启动器**：`scripts/launch.mjs` 改为 `ComSpec /d /s /c` 单字符串调用，消除 Node.js DEP0190（`shell:true` + args）弃用警告；用实际 `4-启动桌面版-后台运行.bat`（Medium 令牌）验证约 9–11 秒出现 `CordClean · 扫描与清理` 窗口，0 条弃用警告。
- **测试/验证**：新增 `tests/ui-build-env.test.ts`（3 条）；全量 **159 个文件通过；1291 passed / 5 skipped（1296 executed）**；facts **160 文件 / 1300 用例**；typecheck/typecheck:ui/verify:checks/build/e2e-ui 通过。同步修复 `scripts/e2e-ui.mjs` 的偏好隔离：清理 localStorage 后重载页面，避免本机历史“全部分组折叠”导致误报侧边栏缺失（非产品回归）。详见验证记录。
- **发布**：`pnpm version:bump 0.36.1`（facts/SDK/12 worker/115 处文档标记/16 个当前口径文档同步）；新增发布说明与验证记录；README、current-baseline、defect-log（D-77）补充 Windows 构建故障排查与根因。

## v0.36.0 — 2026-12-22

> 发布说明：[docs/release-notes-v0.36.0.md](docs/release-notes-v0.36.0.md) · 验证记录：[docs/verification/v036-overview-large-files-2026-12-22.md](docs/verification/v036-overview-large-files-2026-12-22.md) · 微型 Agent 设想（仅设计）：[docs/ai-workshop-micro-agent.md](docs/ai-workshop-micro-agent.md)

主题：**概览排版收口 + 大文件扫描 2.0（可信 worker cleaner 的声明式只读摘要）+ AI 文档全面同步与微型 Agent 设想**。无新 RPC（84）/权限/内置插件数（13 = 12 worker + 1 in-process）、默认启用 9、任务 38、规则 395 不变。

- **概览排版**：4 张统计卡宽屏一行（`overview-stats`：>1200px 4 列、≤1200px 2 列、≤820px 1 列）；移除与 `system-info` 2.0 仪表盘重复的独立「磁盘使用情况」卡（顶部磁盘总量/低空间 alert 保留）；`HealthWorkflowCenter` 间距收敛；顺序为统计卡 → 通栏电脑信息 → 健康维护 → 插件卡片 → 最近清理；`check-ui-layout`/`e2e-ui` 新增真实布局断言，截图更新。
- **按秒实时性**：`system-info` `refreshMs` 2000→1000、概览宿主轻量采样 2000→1000；hero 右上角改为“实时走时 · 每秒更新”，CPU/内存/磁盘采样与数据更新时间移到 KPI 上方独立 `.sys-sampling` 行（不再把“每 2 秒”紧贴运行时长）；E2E 在 1.15 秒窗口内验证运行时长只前进 1 秒。
- **新架构**：`CleanerPluginModule/Options` 新增可选 `contributes?: PluginUiContributions`，`defineCleanerPlugin()` 转发；`PluginManager.finishEnable()` 对进程内模块 contributes 统一登记（含 `CORDCLEAN_BUILTIN_WORKER=0` 回退，已自行 register 跳过）；`PluginsView.cardsFor()` 统计旧 overviewCards + overview.* slots。
- **large-files 2.0.0（worker）**：扫描候选时同步聚合候选数量/总占用、目录 Top、扩展名、最大文件、>1 年/≤30 天年龄桶、耗时/遍历/错误/截断状态；成功扫描后在 worker 内存保存并通过 `ctx.ui.resolve` 输出两个只读概览卡（metric「大文件候选」+ list「大文件占用焦点」，5s refresh，未扫描/零候选可读回退）；禁用/重载/重启清除；不写盘/不联网/不改清理安全链或任务数量。
- **AI/文档**：AI 提示词/知识/工程上下文同步 cleaner 只读摘要与 v0.36 事实（PLUGIN_SYSTEM_PROMPT、WORKSHOP_PACKAGE_CONTRACT 8.6、plugin-ui-slots、cleaner 蓝图、brief、completed），顾问契约 v5/工坊 schema 6 不变；全面更新 README/architecture/baseline/插件/UI/AI 文档；新增 AI 工坊微型 Agent 演进设想（阶段化工具循环/只读维护助手/隔离测试/补丁审批，仅设计未实现）。
- **测试/验证**：新增 `tests/large-files-insights.test.ts`（5）；全量 **158 文件通过；1288 passed / 5 skipped（1293 executed）**；facts **159 文件 / 1297 用例**（含 sdk-generator 4）；SDK **4 文件 24 用例**；typecheck/typecheck:ui/verify:checks/build 通过；e2e-ui 通过（概览 4 卡/行、无重复磁盘卡、large-files「查看概览卡片（2）」、0.36.0 上下文）；专用 Electron 夹具确认概览显示 `3 个 · 3.6 MB` 与占用焦点（`ui-overview-large-files.png`）；隐藏布局审计 35 状态 + 弹窗通过。

## v0.35.0 — 2026-12-21

> 发布说明：[docs/release-notes-v0.35.0.md](docs/release-notes-v0.35.0.md) · 验证记录：[docs/verification/system-info-2-overview-2026-12-21.md](docs/verification/system-info-2-overview-2026-12-21.md) · 契约：[docs/plugin-authoring.md](docs/plugin-authoring.md) §10.3

主题：**电脑信息插件 2.0：实时电脑仪表盘**。`system-info` 2.0.0 保留 `overview.system` + `type:"info"` + `rows`，新增可选受控 `dashboard`；运行时长由宿主本地每秒走时，CPU/内存/磁盘每 2 秒采样并绘制趋势/容量条，Windows 硬件档案（物理核心/缓存/GPU/主板/电池，固定只读 CIM、5 分钟缓存）与网络/运行时档案更强；`UiSlotOutlet` 隐藏暂停/可见立即补采/并发保护；概览改为通栏仪表盘 + 磁盘卡。无新 RPC（84）/权限/worker；13 内置插件（12 worker + 1 in-process）、默认启用 9、任务 38、规则 395 不变。

- **数据/刷新**：uptime 锚点本地 1 秒走时（不额外 RPC）；`refreshMs: 2000`；`CpuUsageTracker` 总体/每核差分与 24 次趋势；硬件档案后台探测 8 秒超时、5 分钟缓存、10 秒失败重试；每轮 3 KPI（CPU/内存/系统盘）+ 磁盘 + 系统/硬件/网络/运行时四组。
- **UI**：`UiInfoDashboard.vue` + `ui-info-model.ts`（≤4 指标/≤24 趋势/≤8 磁盘/≤4 组×8 行、长度/百分比/tone 白名单、异常回退 rows）；亮暗语义 token、窄屏响应式；`OverviewView` 轻量采样 5s→2s；截图 `ui-overview*.png` 更新。
- **测试/验证**：全量 **157 文件通过；1283 passed / 5 skipped（1288）**；facts **158 文件/1292 用例**（含被全量排除的生成器测试 1 文件 4 用例）；`pnpm test:sdk` 4 文件/24 用例；typecheck/typecheck:ui/verify:checks/build 通过；e2e-ui 实测运行时长 `0天06:43:21 → 0天06:43:23`、同步文案更新、硬件档案加载、7 页/14 卡片/工程上下文 0.35.0 通过；布局审计 35 页状态 + 弹窗通过。
- **发布**：`pnpm version:bump 0.35.0`（facts/SDK/12 worker/115 处文档标记/16 文档）；新增 release/verification 文档；AI 提示词/知识与当前口径文档同步（顾问契约 v5、工坊 schema 6 不变）。

## v0.34.1 — 2026-12-20

> 发布说明：[docs/release-notes-v0.34.1.md](docs/release-notes-v0.34.1.md) · 验证记录：[docs/verification/ai-deep-test-2026-12-20.md](docs/verification/ai-deep-test-2026-12-20.md) · AI 总览：[docs/ai-plugins-overview.md](docs/ai-plugins-overview.md)

主题：**两个 AI 插件实机深度复验与生成链路修复**（真实 DeepSeek API；无新 RPC/权限，RPC 仍 84、内置 13 插件/9 默认启用、任务 38、规则 395；顾问契约 v5、工坊上下文 schema 6 不变）。

- **实机结果**：重写的 `scripts/ai-deep-test.ts` **57/57 通过**（v0.34.1；顾问/规则 15 项全部 PASS）；真实生成并安装运行三类当前架构插件：cleaner `dev-cache-radar`（3 文件/19,101 字符/91.5 s；真实夹具 3 项/5,557,452 B/complete；resolver 4/4、commands 2/2）、widget `device-checkup`（7 文件/39,921 字符/169.6 s；独立页面 + icon/locale/detail + `overview.system` info，5/5、2/2）、active `resource-watch`（3 文件/12,214 字符/48.0 s；1 秒定时器真实事件+“资源压力提醒”通知、check-now 强制第二次、禁用停止）；全部实际 `runtime=os-sandbox`；modify/repairFile/危险需求安全替代均通过。
- **运行时测试器修复**：`workshop-runtime-child.ts` 现同时收集 `overviewCards` + **`contributes.slots`** + `statusItems` 的 resolver，并校验 `info` 的 `rows` 结构；新增 slots/info 回归用例（`workshop-runtime-test` 10/10）。
- **生成前校验**：`prepareWorkshopDraft` 识别“声明了带 resolve 的 slot/状态项却没有 `ctx.ui.resolve(...)`”或“声明 commands 却没有 `ctx.ui.command(...)`”并给出可读错误回喂重试；新增契约用例（`ai-workshop-contract` 27/27）。
- **AI 提示词/知识同步**：profile prompt 改用 `formatRuntimeBoundarySummary()`（os-sandbox 默认，不再说只在 worker_threads）；修正三处非法 `export const contributes.slots =` 语法；显式 resolve 语义；在 `PLUGIN_SYSTEM_PROMPT`、profile prompt、`WORKSHOP_PACKAGE_CONTRACT` 8.7、`WORKSHOP_KNOWLEDGE.settings-system-services`、`buildPluginProjectBrief` 补齐 `ctx.system.info()/live()` 的扁平数据形状（`memoryTotal/memoryFree/...`）并明确无 `cpuUsagePercent`/`live.memory`；profile/brief 回归扩为 6/6。
- **宿主包校验**：`validateAiPluginPackage` 深拷贝 manifest（不再改写调用方草稿），保留经过校验的 `manifest.contributes` 预览；新增回归（`ai-plugin-package` 13/13）。
- **脚本与门禁**：`ai-live-verify` 修复 `.run` 缺失 ENOENT 与扫描条件恒为 true 的假通过；新增/更新 `ai-workshop-profile`/`ai-workshop-contract`/`ai-hardening`/`ai-plugin-package`/`workshop-runtime-test` 测试；facts **156 文件 / 1279 用例**，全量 Vitest **155 文件 / 1270 passed / 5 skipped（1275）**；typecheck/typecheck:ui 通过；verify/build/e2e 最终结果见验证记录。
- **发布**：`pnpm version:bump 0.34.1`（facts/SDK/12 worker/docs 标记）；`docs/release-notes-v0.34.1.md` 与 `docs/verification/ai-deep-test-2026-12-20.md` 新增；未改变清理/沙箱/UI 产品代码。

## v0.34.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.34.0.md](docs/release-notes-v0.34.0.md) · 验证记录：[docs/verification/system-info-overview-2026-12-20.md](docs/verification/system-info-overview-2026-12-20.md) · 作者指南：[docs/plugin-authoring.md](docs/plugin-authoring.md)

主题：**概览电脑信息增强并拆为独立内置插件 `system-info`**。新增 `overview.system` slot 与 `info` 键值网格渲染器；信息更丰富（OS 版本/架构、CPU 型号/逻辑核/基准频率/间隔使用率、内存明细、启动时间+运行时长、主机名/用户/权限、时区/区域、Node/Electron、数据目录、每磁盘可用/总量/已用%）；电脑信息卡移到统计卡下方、与磁盘卡并列；可独立启停。内置插件 **13（12 worker + 1 in-process）**、默认启用 **9**；RPC 仍 84、任务 38、规则 395。

- **`system-info` 插件**：`packages/plugins/system-info` 可信 in-process widget，`inject:['ui','system']`，通过 `ctx.effect` 注册 `ctx.ui.register` + `ctx.ui.resolve`，禁用/卸载自动撤回；`overview.system` + `type:'info'` + `refreshMs:15000`；默认启用、不可卸载；无 Config/UI；只读系统信息（`ctx.system.info()/live()` + Node os），不清理/不联网/不写文件；CPU 首轮开机均值、后续 15 秒间隔差分。
- **slots/info 渲染**：`UI_SLOT_NAMES` 加入 `overview.system`（4 个）；`UiCardContribution.type` 加入 `info`（5 种）；新增 `UiInfoRow`/`UiInfoCardValue`；`UiSlotOutlet.vue` 新增 `asInfoRows()`（≤24 行、tone 白名单、异常行安全跳过）与两列键值网格（≤980px 单列/≤560px 调整）、`overview.system` 图标 monitor/不显示计数、info 不渲染嵌套卡片边框与插件名；`OverviewView.vue` 移除旧内嵌系统信息卡，把磁盘+电脑信息移到统计卡正下方；`system-info` 缺失时磁盘卡占满(`:only-child`)；`check-ui-layout` 更新为 10 页并检查 UiSlotOutlet 响应式规则。
- **清单/生成器**：`builtin-plugins.json` 加 `system-info`（runtime in-process/default true，排末尾）；core 依赖；`bundles/official` 13 成员/13 插件 locale 描述；`generate-builtin-manifest.ts`、`check-product-baseline.mjs`、`check-docs.mjs` 支持 `export const version`；`system-info/package.json` 加 `schemastery`。`plugins:check` 通过 13 内置/12 worker。
- **AI/文档**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、profile/规划 prompt、`buildPluginProjectBrief`、`WORKSHOP_KNOWLEDGE`（动态 4 slots）、上下文 lifecycle/completed/knownLimits 同步 `overview.system`/`info`/`system-info`（顾问契约 v5/工坊上下文常量 6 不变）；更新 README、current-baseline §28、ai overview/ai-prompts、architecture §15.5、known-issues、plugin-authoring/package-v2/generic-framework/ui-navigation/ui-design-system/plugin-organization-evaluation/plugin-usage/test-plan/native-worker-runtime/runtime-capability-guard/bundle-manifest 等当前文档；历史发布说明保留当时口径。
- **测试/验证**：新增 `tests/system-info-plugin.test.ts`（2：默认启用/overview.system+info/resolver/禁用撤回/重启用）；`ui-slots` 6、`ui-components` 7；manifest 13/9、bundle/pluginIds 13、C worker 断言 1 in-process；全量 **155 文件通过；1265 passed / 5 skipped（1270 executed）**；facts **156 文件 / 1274 用例 / 13 插件 / 38 任务 / 84 RPC / 395 规则**；typecheck/verify/build 通过；e2e-ui 新增概览电脑信息断言并刷新截图；隐藏布局审计 35 状态 + 弹窗通过；未跑真实模型线上调用。
- **发布**：`pnpm version:bump 0.34.0`（facts/SDK/12 worker/115 文档标记）；提交/标签/源码包见交付。

## v0.33.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.33.0.md](docs/release-notes-v0.33.0.md) · AI 双插件总览：[docs/ai-plugins-overview.md](docs/ai-plugins-overview.md) · 提示词说明：[docs/ai-prompts.md](docs/ai-prompts.md) · 验证记录：[docs/verification/ai-docs-sync-2026-12-20.md](docs/verification/ai-docs-sync-2026-12-20.md)

主题：**全面文档同步，重点 AI 插件提示词/知识/工坊上下文**（把 v0.30–v0.32 的包装器/布局、bundle 展示元信息、声明式 slots、JSON bundle patch 补进 AI 两个插件与当前文档）；无 RPC/权限/清理/沙箱/产品 UI 行为变更，顾问契约 v5、工坊上下文 schema 常量 6 不变（内容更新）。

- **AI 提示词/契约**：`PLUGIN_SYSTEM_PROMPT` 新增 slots（三锚点、字段、order、resolve/fallback、失败边界、非任意组件）与展示元数据（icon/locale/detail、locale 文件、详情上限、回退/非签名）；`WORKSHOP_PACKAGE_CONTRACT` 新增 2.1 展示元数据、8.6 slots、8.5 丰富度纳入 slots；`buildWorkshopProfilePrompt`、工坊规划 prompt、`buildPluginProjectBrief` 同步；工程规划 `ui=declarative` 可规划 slots。
- **AI 知识/上下文**：`WORKSHOP_KNOWLEDGE` 更新 `manifest-v2`/`plugin-ui-api`，新增 `plugin-ui-slots`/`plugin-display-metadata`/`bundle-patch`（共 10 片段，按需求取最多 8）；上下文 `sdkContract.lifecycle`、`projectBaseline.focus/completed/knownLimits` 加入 v0.30–v0.32 事实与边界；`PluginContributions.slots?: string[]` 预览与 manifest 校验/sanitize 同步；`prepareWorkshopDraft()` 保留合法 `icon/locale/detail` 与 slots 预览 id，非法/缺失路径 repair 移除。
- **当前文档全面更新**：新增 `ai-plugins-overview.md`；重写/更新 `ai-prompts.md`（v0.30–v0.33 变化、实现位置、禁区）、`README.md`（特性/技术栈 84 RPC/架构图/`ai-workshop` 行/AI 配置表/文档索引）、`current-baseline.md`（§0/§1/§3/§4 + 补齐 §23–§27 的 v0.29–v0.33）、`architecture.md`（§15）、`known-issues.md`（v0.33 边界）、`plugin-package-v2.md`/`generic-plugin-framework.md`/`ui-navigation.md`/`test-plan.md` 与 round47 历史提示；修正 README 82 RPC/22 文件/`systemPrompt` 覆盖/重复行与 v2 表格损坏行。
- **验证**：facts **155 文件 / 1270 用例 / 84 RPC / 395 规则**；全量 Vitest **154 文件通过；1261 passed / 5 skipped（1266）**；AI 契约 26/26、ai-hardening 33/33、profile 4/4、manifest 28/28；typecheck/typecheck:ui/verify:checks/build 通过；e2e-ui（0.33.0 工程上下文、slots/详情/扫描等）与隐藏窗口布局审计 35 状态+弹窗通过；未跑真实模型线上复验（不宣称线上生成已稳定支持新契约）。
- **发布**：`pnpm version:bump 0.33.0`（facts/SDK/12 worker/114 文档标记）；提交/标签/源码包见交付。

## v0.32.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.32.0.md](docs/release-notes-v0.32.0.md) · 评估复盘：[docs/plugin-organization-evaluation.md](docs/plugin-organization-evaluation.md) · bundle patch 契约：[docs/bundle-manifest.md](docs/bundle-manifest.md) · 作者指南：[docs/plugin-authoring.md](docs/plugin-authoring.md)

主题：**基于 Cordis 落地 DSH 式声明式 slots 与 JSON bundle patch**（回应“并不困难”的反馈；修正 v0.31.0 评估口径）。RPC 仍 84，无新权限，无清理/沙箱行为变更。

- **声明式 list slots**：共享 `UI_SLOT_NAMES` / `UI_SLOT_DEFINITIONS` / `UiSlotContribution` / `normalizeUiSlotContributions()`；3 个宿主锚点 `overview.cards`（兼容旧 overviewCards）、`overview.banners`、`plugins.header`；`contributes.slots` / `ctx.ui.register({slots})` 提交；`order` 升序、`slot/id/type/title` 校验、未知/重复抛错（声明即认领）；禁用/卸载自动移除。新 `UiSlotOutlet.vue` 替代 `PluginOverviewCards.vue`，统一解析/fallback/定时刷新；无 resolver 的 slot 使用 fallback 不发解析请求。e2e 外部 os-sandbox widget 贡献 `plugins.header` slot 并验证禁用移除（截图 `ui-plugin-slot.png`）。边界：受控数据槽，不含任意 Vue/React 组件、single/chain/hoc/factory 或 React renderer。
- **JSON bundle patch**：`bundles/official/bundle.json` 增加 `"patch": "cordis.patch.json"`；新增 `bundles/official/cordis.patch.json`（DSH patch 的 JSON 子集：`insert` + 按 id 更新 `disabled`/`config`）；12 行与受信内置清单一一对应、4 个默认禁用一致；`config` 纯 JSON、整块替换、拒绝 `!!js`/函数/未知字段。生成器校验并输出 `BUILTIN_BUNDLE_PATCH`；运行期 `resolveBuiltinBundleManifest(dataDir)` 叠加官方层 + 可选 `dataDir/bundle.patch.json` 用户层，用户 settings 优先，坏 overlay 忽略且不阻塞；无 YAML/表达式/动态模块/HMR/delete/多 profile。
- **评估修正**：重写 `docs/plugin-organization-evaluation.md`，承认 Cordis 宿主数据层确实容易，暂缓主要是优先级/范围取舍；记录已落地子集与仍不照搬的 DSH 完整能力及后续触发条件。
- **测试/验证**：新增 `tests/ui-slots.test.ts`（5）、`tests/bundle-patch.test.ts`（5）；`ui-components` 6、`builtin-manifest` 4。全量 Vitest **154 文件通过；1257 passed / 5 skipped（1262）**；facts **155 文件 / 1266 用例 / 12 插件 / 38 任务 / 84 RPC / 395 规则**；typecheck/typecheck:ui/verify:checks/build 通过；`e2e-ui` 通过（含 slot 贡献/禁用移除、工程上下文 0.32.0）；隐藏窗口布局审计 35 状态 + 弹窗通过（v0.31.1 黑块修正保持）。
- **发布**：`pnpm version:bump 0.32.0`（facts/SDK/12 worker/113 处文档标记）；源码包 v0.32.0 与提交/标签见交付。

## v0.31.1 — 2026-12-20

> 发布说明：[docs/release-notes-v0.31.1.md](docs/release-notes-v0.31.1.md) · v0.31.0 说明：[docs/release-notes-v0.31.0.md](docs/release-notes-v0.31.0.md) · 验证记录（§5.3 复盘）：[docs/verification/ui-dsh-components-2026-12-20.md](docs/verification/ui-dsh-components-2026-12-20.md)

主题：**修正布局审计测试窗口黑块假象**（用户反馈；仅测试工具/测试窗口控制与文档，产品 UI/清理/沙箱行为不变，RPC 仍 84）。

- **根因**：`scripts/e2e-layout-audit.mjs` v0.31.0 在**可见** Electron 窗口（原生约 1320×880）中调用 CDP `Emulation.setDeviceMetricsOverride(width:960/600, height:900)` 模拟窄视口。Emulation 只改布局视口、不改原生表面；只绘制 600×900 区域，其余露出 `BrowserWindow.backgroundColor #0b0f16`，形成黑块。宽度 1304/960/600 与高度 841/800/900 循环使黑块形状各异；用户截图（1306×873、内容止于 x=600）对应 `light-narrow/clean`。属测试工具假象，不是产品 UI 缺陷；当时只看 `Page.captureScreenshot` 的 viewport 截图、未检查原生窗口，故我未察觉——验收方法缺陷。
- **修正**：`apps/desktop/src/main.ts` 新增仅测试用 `CORDCLEAN_E2E_HIDDEN=1`：BrowserWindow 置屏外 x/y=-32000、`opacity:0`、`skipTaskbar:true`，`ready-to-show` 后 `showInactive()` 保持真实绘制表面供 CDP 截图；正常启动不设该 env 时完全保持原 `show()` 行为。`scripts/e2e-layout-audit.mjs` 启动时传该 env、结束调用 `Emulation.clearDeviceMetricsOverride`、隐藏窗口下等侧栏宽度落定再测量（修复偶发过渡态）；头注释与文档明确 **960/600 是 Web viewport 模拟，不是 Electron 原生窗（桌面壳 minWidth=1080）**，纠正此前把它当原生 600px 窄窗的口径。
- **验证**：隐藏窗口 `e2e-layout-audit --shots` 重跑：35 页面状态 + 宽/窄弹窗全部通过（0 违规/0 JS 错误）；审计期间真实桌面截屏确认没有 CordClean 测试窗口/黑块；`Page.captureScreenshot` 对屏外透明窗口仍正常。正常可见窗口 `e2e-ui` 回归通过；typecheck/typecheck:ui/verify:checks/build 通过；全量 Vitest 见验证记录。
- **文档**：新增 `release-notes-v0.31.1.md`；`ui-design-system.md`、v0.31.0 发布说明（顶部更正）、验证记录（§5.3 复盘）与自动派生文档标记同步。
- **发布**：`pnpm version:bump 0.31.1`；无新增 RPC（84）/权限/产品行为变更。

## v0.31.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.31.0.md](docs/release-notes-v0.31.0.md) · 验证记录：[docs/verification/ui-dsh-components-2026-12-20.md](docs/verification/ui-dsh-components-2026-12-20.md) · 设计系统：[docs/ui-design-system.md](docs/ui-design-system.md) · bundle 清单：[docs/bundle-manifest.md](docs/bundle-manifest.md) · 插件组织评估：[docs/plugin-organization-evaluation.md](docs/plugin-organization-evaluation.md)

主题：**组件与布局收口 + bundle 展示元信息与声明式插件清单**——新增 6 类 Vue 组件包装器并完成全部业务模板迁移；设置卡片全断点 R20、模式弹窗 R28、0.5px 发丝线与 7 页 × 5 状态布局审计通过；v2 插件/内置官方 bundle 引入 icon/locale/detail 元信息、`bundles/official/bundle.json` 与只读 `plugins/bundle` RPC；slots / bundle patch 单独评估后暂缓。新增 1 个只读 RPC（83 → 84），无新权限/无清理与沙箱行为变更。

- **Vue 包装器**：新增 `components/ui/{CcButton,CcInput,CcSelect,CcMenu,CcModal,CcTooltip}.vue`（+ `DetailMarkdown` / `types.ts` / `index.ts`）；业务模板无直接 `el-button/input/select/dialog/tooltip/dropdown`；所有包装器透传 attrs/事件/插槽并带 `data-cc-control`；`el-option`/表单/数字输入/开关/表格/告警等继续直用 Element（统一 token 外观）。
- **布局几何**：`.cc-card`（含设置卡片）全断点 R20，≤1200px 设置网格 2→1 列；`.el-dialog`/CcModal R28、`border:0` + `--cc-elevation-prominent`（0.5px 发丝线）；窄屏卡片不再降 R16；设置/操作/搜索/标题在 600px 下换行对齐无溢出。
- **逐页验收**：新增 `scripts/e2e-layout-audit.mjs` 真实 Electron 审计：overview/clean/plugins/workshop/ai/history/settings ×（亮宽 1304 / 暗宽 1304 / 亮中 960 / 亮窄 600 / 暗窄 600）= **35 状态**，37 张可见卡片 R20、设置列数 2/2/1/1/1、侧栏 232/232/232/68/68，文档/网格/卡片横向溢出 0、JS 错误 0；导入弹窗宽 1304→620×480/R28、窄 600→568×480/R28、border 0、box-shadow 含 0.5px 且 fits。提交代表截图 `ui-settings-import-{wide,narrow}.png`、`ui-settings-narrow*.png`、`ui-plugins-narrow.png`、`ui-plugin-detail.png`。
- **bundle 展示元信息**：v2 清单新增可选 `locale`（BCP47 默认语言）与 `detail`（Markdown 备用路径）；包内 `locale/<lang>.json` 的 `meta.title/description/detail` + `icon` 读取为 `PluginInfo.display`（locale/availableLocales/title/description/iconDataUrl/detail/diagnostics）；≤16 locale×64KiB、detail≤256KiB、realpath 约束；损坏/越界/缺失仅诊断降级不阻塞；回退 请求链→默认 locale→en→任意；插件卡显示本地化标题/描述/locale/图标、诊断徽标与“详情”按钮；`DetailMarkdown` 安全渲染（无 v-html）。
- **声明式官方 bundle**：新增 `bundles/official/{bundle.json,icon.svg,locale/{zh-CN,en-US}.json,docs/DETAIL.{zh-CN,en-US}.md}`；`pnpm plugins:generate` 校验成员均为受信内置插件且官方 bundle 覆盖全部 12 个，生成 `BUILTIN_BUNDLE`（icon data URL + 各 locale 文本/详情）；新增只读 RPC **`plugins/bundle`**（`{language?}` → title/description/icon/locale/detail/pluginIds/availableLocales）；插件页显示只读官方 bundle 概览（44px 图标/zh-CN/12 个声明插件/查看详情 R28 弹窗）。
- **选择性评估**：新增 `docs/plugin-organization-evaluation.md`；不引入 DSH slots 组件贡献运行时（当前 Cordis Service + `ctx.ui` 固定声明式贡献 + iframe 已够用），不引入 bundle patch/HMR/YAML/`!!js`（与受信清单/PluginManager 重叠）；仅采纳只读展示元数据、声明式成员清单与生成期校验；列出重新评估触发条件和渐进路径。
- **测试与文档**：新增 `ui-components`（5）、`plugin-display`（9），`plugin-manifest` +2、`plugin-package-manager` 扩展 display、`plugin-package-api` +1；全量 Vitest **152 文件通过；1246 passed / 5 skipped（1251）**；facts **153 文件 / 1255 用例 / 12 插件 / 38 任务 / 84 RPC / 395 规则**；`verify:checks`、typecheck、typecheck:ui、`build`、`e2e-ui`、布局审计全部通过。更新 `ui-design-system`（§10 包装器/§11 布局验收）、`plugin-authoring`（§10.2/10.3）、`plugin-package-v2`、`test-plan`、README 索引与自动派生文档标记。
- **发布**：`pnpm version:bump 0.31.0`（版本、facts、SDK 84 RPC、12 内置 worker、113 处文档标记）；未推送远端。

## v0.30.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.30.0.md](docs/release-notes-v0.30.0.md) · 验证记录：[docs/verification/ui-dsh-style-2026-12-20.md](docs/verification/ui-dsh-style-2026-12-20.md) · 设计系统：[docs/ui-design-system.md](docs/ui-design-system.md)

主题：**参照 DSH 的视觉基础层 + 统一图标系统**——把渐变/玻璃/大圆角风格改为偏蓝中性灰 + DeepSeek 蓝的扁平语义 token、0.5px 发丝线、4/8/12/16/20/28 圆角阶梯、elevation 三件套与双线重 16px symbol 图标；同时为 v2 插件包增加可选 `icon.svg` 品牌图标。无新 RPC（仍 83）。

- **视觉基础层（Phase 1）**：`styles.css` 重写 token 层（`--cc-static-neutral-bluish-*`、`--cc-static-deepseek-*`、语义别名、亮/暗主题、Element Plus 全量映射）；移除径向/线性渐变、渐变文字、彩色光晕、玻璃卡片；卡片 R20 + 0.5px 边无投影，对话框/消息框 R28 + 0 边框 + elevation，菜单 blur(40px) saturate(150%)，遮罩不模糊；`superellipse(1.5)` 与 `corner-shape: round` 配对；字体 Segoe UI/PingFang/Microsoft YaHei，功能 CSS 字重 ≤500。
- **统一图标系统（Phase 2）**：新增 `components/icons/{artwork.ts,IconSprite.vue,AppIcon.vue}` 单一仓库；16×16 网格、Regular 1px / Medium 1.3px、`non-scaling-stroke`、`currentColor`、每个图标 regular/medium 两个 symbol；删除 `AreaIcon/SectionIcon/section-icons`；全部宿主模板迁到 `<AppIcon>`，无业务内联 SVG / 散落 emoji；内置任务与 `rule-pack` 类别改用内置图标名，旧 emoji 由 `resolveIconName()` 兼容；历史/概览/插件/设置/清理/AI/工坊的空态、状态、闸门、流程图标统一。
- **插件品牌图标**：`plugin.json` 新增可选顶层 `icon`（`./icon.svg` 等 5 种类型、包内相对路径、≤64 KiB）；扫描得到 `iconPath`，PluginManager 读取为 data URL 并通过 `PluginInfo.iconDataUrl` / `PluginRuntimeInfo.iconDataUrl` 暴露；插件卡 36×36 品牌位优先展示，缺失/失败只 warning 并按类别 → puzzle 回退；不阻塞加载。
- **页面/文档**：新增 `docs/ui-design-system.md`，更新 `ui-navigation`、`plugin-authoring`、`plugin-package-v2`、`test-plan`、README 索引；清理概览/清理/历史/设置/插件/AI/工坊/扫描页的旧字面量颜色、渐变、圆角与光晕。
- **测试**：新增 `tests/ui-icons.test.ts`（6）与 `tests/ui-theme.test.ts`（6）；`ui-template-integrity` 迁 AppIcon；`plugin-manifest` +2、`plugin-package` +3、`plugin-package-manager` +1；同步内置任务图标旧期望（🔗→link）。全量 Vitest **150 文件通过；1229 passed / 5 skipped**；facts **151 文件 / 1238 用例 / 12 插件 / 38 任务 / 83 RPC / 395 规则**；`verify:checks`、typecheck、typecheck:ui、`build`、Electron E2E 通过；截图全部刷新。
- **发布**：`pnpm version:bump 0.30.0`（自动更新版本、facts、SDK、12 内置 worker、113 处文档标记）；无新 RPC（83）；未推送远端。

## v0.29.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.29.0.md](docs/release-notes-v0.29.0.md) · 验证记录：[docs/verification/os-isolation-dsh-hardening-2026-12-20.md](docs/verification/os-isolation-dsh-hardening-2026-12-20.md) · 运行时说明：[docs/os-isolation-runtime.md](docs/os-isolation-runtime.md)

主题：**参照 DeepSeek Harness 加固 Windows ACL 沙箱**——在 v0.28.0 os-sandbox 上移植 DSH 的 world `FILE_DELETE_CHILD` 环境性删除拒绝、先 `CREATE_SUSPENDED` 创建再入 Job 后恢复、幂等 ACL 生命周期。**仍只强制写/删 + Job 边界，读/网络/Node 子进程未隔离，不是完整 OS 沙箱**；无新 RPC（仍 83）。

- **ACL（DSH 式）**：helper `--acl-grant` 在一次 `SetAccessControl` 写入能力 SID `Modify` Allow + world（Everyone）`FILE_DELETE_CHILD`(DC) Deny（仅 `ContainerInherit`）；让能力 ACE 的 DELETE 位成为 work 内删除唯一来源；`--acl-revoke` 同时移除 SID/deny 并恢复 Medium 标签；重复授权/撤销幂等；宿主在授权中途失败时回滚已写入 ACE。
- **进程创建（DSH 式）**：`CreateProcessAsUserW` / `CreateProcessWithTokenW` 使用 `CREATE_SUSPENDED`，`AssignProcessToJobObject` 成功后才 `ResumeThread`，关闭创建到入 Job 的竞态窗口；Job `KILL_ON_JOB_CLOSE` + 256MB 进程内存上限保持不变。
- **测试**：`tests/os-isolation-runtime.test.ts` 增至 **7 用例**——新增 world deny ACE 继承/撤销断言、构造无文件级 DELETE 授权文件后无法借父目录删除、派生的 `detached:true, stdio:'ignore'` 后代在禁用后被 Job 回收；原有写/删边界、env、协议、Job、fail-closed/fallback、cleaner scan 回归全通过。全量 vitest **148 文件；1211 passed / 5 skipped**；facts **149 文件 / 1220 用例**。
- **基线/文档**：`osSandbox.enforced` 新增 `file-delete-child-deny`、`suspended-create-before-job-assign`；`formatRuntimeBoundarySummary()`、`docs/check-docs.mjs` 同步校验；更新 `os-isolation-runtime.md`、current-baseline、threat-model、native-worker-runtime、architecture、known-issues、README、AI 提示词与验证记录；新增 release-notes-v0.29.0。
- **未发布 AppContainer 试验**：本轮曾试做 AppContainer 读/网络隔离，遇到 Node 子进程 stdio/NAMED pipe 与 AppContainer 的平台限制；按用户决定回到 DSH 受限令牌模型，不把“完整 OS 沙箱”写成已实现能力。**读/网络/Node 子进程仍未隔离；helper 未签名；父死 watch 本轮未单独验收。**
- **发布**：`pnpm version:bump 0.29.0`（自动同步 facts/SDK/12 worker/docs 标记）；无新 RPC（83）；未推送远端。

## v0.28.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.28.0.md](docs/release-notes-v0.28.0.md) · 验证记录：[docs/verification/os-isolation-production-2026-12-20.md](docs/verification/os-isolation-production-2026-12-20.md) · 运行时说明：[docs/os-isolation-runtime.md](docs/os-isolation-runtime.md)

主题：**OS 级隔离生产化**——Windows 外部 v2 `cleaner/widget/active` 默认进入 **os-sandbox** 独立受限子进程：受限令牌/Low IL/每插件能力 SID ACL **写/删边界** + Job（kill-on-close、256MB）+ 生产 stdio IPC/ACL 生命周期/最小环境/策略开关。**读、网络、Node 子进程未隔离，不是完整 OS 沙箱**；不替代签名/来源信任。12 个可信内置 worker 仍 worker_threads；desktop/integration/旧式 native 仍进程内。

- **新增**：`scripts/os-sandbox/OsSandboxLauncher.cs` + `scripts/build-os-sandbox.mjs`（`pnpm os-sandbox:build`；`build:desktop` 自动编译 `os-sandbox-launcher.exe`）；`packages/core/src/domains/kernel/os-sandbox.ts`；`NativeWorkerProxy.createOnTransport()` / `NativeWorkerTransport` / `buildNativeWorkerData` / 导出 `NATIVE_WORKER_RUNTIME_SCRIPT`；插件管理器外部 v2 选择 os-sandbox；`runtime: 'os-sandbox'` 类型与插件卡片透明标签；AI 工坊运行时测试器接受 os-sandbox。
- **边界/策略**：仅 own sandbox `work` 目录可写/删（EPERM/EACCES outside）；ACL 授权/撤销幂等；Job kill-on-close/256MB；父进程死亡终止 Job；最小 env（不含 API Key/Token/NODE_OPTIONS）；`CORDCLEAN_OS_SANDBOX=auto|required|off`（Windows 默认 auto；required fail-closed；off/helper 缺失回退 worker_threads）；`CORDCLEAN_OS_SANDBOX_HELPER` 覆盖 helper。**读/网络/Node 子进程未隔离；cmd.exe 兼容性残差；无 CPU/IO 配额；helper 未签名；不是完整 OS 沙箱。**
- **基线/提示词/文档**：`PROJECT_BASELINE` 能力更新（`nativeRuntime=os-sandbox-external`、`nativeWorker.transport=os-sandbox`、`fallbackTransport=worker_threads`、`builtinInProcess=false`、`osSandbox` enforced/notEnforced）；`formatRuntimeBoundarySummary()` 注入 AI 顾问/工坊提示词；`docs:check` 校验强制/残余标记；新增 `os-isolation-runtime.md`、release-notes、验证记录，更新 current-baseline/threat-model/native-worker-runtime/plugin-package-v2/runtime-capability-guard/README/thesis/architecture 等。
- **测试**：新增 `tests/os-isolation-runtime.test.ts` 5 用例（ACL 幂等、写/删边界+env+协议、Job 回收、required fail-closed/auto fallback、os-sandbox cleaner scan+宿主删除）；既有 worker/工坊/prompt 测试适配双运行时；Electron E2E 临时外部 widget 实测 `runtime=os-sandbox`；facts 149 文件 / 1218 用例 / 83 RPC。
- **发布**：`pnpm version:bump 0.28.0`（113 标记/16 文档自动同步）；无新 RPC（83）；未推送远端。

## v0.27.0 — 2026-12-20

> 发布说明：[docs/release-notes-v0.27.0.md](docs/release-notes-v0.27.0.md) · 验证记录：[docs/verification/doc-efficiency-2026-12-20.md](docs/verification/doc-efficiency-2026-12-20.md) · 指南：[docs/doc-single-source.md](docs/doc-single-source.md)

主题：**文档/工程效率“反内卷”**——版本/事实单一来源 + `<!--cc:token-->` 自动标记 + `docs:sync`/`docs:sync:check` + `pnpm version:bump`；不再每次发版手改十几份文档。无产品运行时行为变更；无新 RPC（仍 83）。

- **新增**：`scripts/doc-markers.ts`（17 个 token、16 个当前口径文档清单、标记替换/剥离）、`scripts/sync-docs.ts`（`pnpm docs:sync` / `docs:sync:check`，后者加入 `verify:checks`）、`scripts/bump-version.mjs`（`pnpm version:bump X.Y.Z`：版本源 + facts + SDK + 12 worker 产物 + docs 标记一条命令）。
- **迁移**：当前文档 86 处手写版本/计数 → **113 处 cc 标记**；README 顶部跨版本长摘要改为自动 `latestReleaseBlock`（历史只看 CHANGELOG）；mentor-brief 去掉重复 `data-count` 静态副本，05-script 改读标记文本；`check-docs.mjs` 检查前剥标记保持旧口径守卫。
- **验证**：新增 `tests/doc-sync.test.ts` 3 用例；facts 自动从 147 文件/1210 用例变 **148 文件 / 1213 用例**；`pnpm facts && pnpm docs:sync` 自动更新 5 个文档的计数、无需手改；`pnpm version:bump 0.27.0` 实测升级（11 个文档/113 处标记变 0.27.0）；`docs:check` / `docs:sync:check` / `typecheck` 通过。
- **文档/版本**：新增 `docs/doc-single-source.md`、release-notes-v0.27.0、doc-efficiency 验证记录；release-process/CONTRIBUTING/README 工作流更新；current-baseline §21；仍手工的边界（未入 facts 的派生展示值、release notes/CHANGELOG/验证记录、历史章节）已写明。

## v0.26.2 — 2026-12-19

> 发布说明：[docs/release-notes-v0.26.2.md](docs/release-notes-v0.26.2.md) · 验证记录：[docs/verification/ui-full-audit-2026-12-19.md](docs/verification/ui-full-audit-2026-12-19.md)

主题：**全量 UI 按键/交互审计与修复**——真实 Electron 临时数据目录下 46 项逐页交互检查全部通过（0 JS 异常）；发现并修复 2 个真实 UI 缺陷；既有 e2e + mock 清理页 25 项通过。

- **修复**：AI 顾问页被 KeepAlive 缓存后，在插件页启用 AI 仍显示「AI 插件未启用」/按钮不可用；`setPluginEnabled('ai', …)` 在 enable/disable 完成后主动刷新 `aiStatus`（最多 3 次重试）。
- **修复**：设置页「恢复默认」把嵌套 `buildPatch()` 传给按扁平表单快照解析的 `previewResetDefaults()`，changes 恒为 0，永远提示“已经是默认值”；改为 `previewResetDefaults(form)`，修改数字项后恢复默认确认框正常出现。
- **新增**：`scripts/e2e-full-audit.mjs`（真实 Electron 46 项：壳层/概览/清理/隔离区/历史/插件/设置/AI 工坊/顾问，含夹具扫描→隔离区清理→恢复、热重载、启用/停用、对话框取消等）；`e2e-ui`/`verify-clean-ui` 25 项保持通过。
- **文档/版本**：0.26.2；release-notes-v0.26.2、ui-full-audit 验证记录、current-baseline §20；facts 147 文件 / 1210 用例 / 83 RPC；无新 RPC；未推送远端。

## v0.26.1 — 2026-12-19

> 发布说明：[docs/release-notes-v0.26.1.md](docs/release-notes-v0.26.1.md) · 验证记录：[docs/verification/ai-deep-test-2026-12-19.md](docs/verification/ai-deep-test-2026-12-19.md)

主题：**两个 AI 插件实机深度测试与修复**——真实 deepseek-flash 模型下 deep-test **28/28**、ai-live-verify **16/16**；修复 AI worker 环境凭据桥。

- **修复**：AI worker env 快照不含 API Key（真实测试首轮 AUTH 未配置 Key）；新增 `workerSecretEnv` 信任白名单（仅 ai/ai-workshop 的 DEEPSEEK_API_KEY/OPENAI_API_KEY/DASHSCOPE_API_KEY），`enableNativeWorker` 仅对声明它的可信内置 AI worker 注入 env；`ai-workshop.envKey()` 优先 `ctx.system.env.get`；回归测试加入 `builtin-c-workers`（5 用例）。
- **测试脚本**：`ai-deep-test.ts` 适配 async Service 代理（await status/contextCheck/cancelAnalyze）、生成草稿存 `.run/ai-deep-artifacts`、active 测试过滤 pause 命令并自适应等待通知节奏；真实模型 28/28；`ai-live-verify` 16/16。
- **文档/版本**：新增 release-notes-v0.26.1 / ai-deep-test 验证记录；README/current-baseline §19 等版本同步 0.26.1；facts 147 文件 / 1210 用例 / 83 RPC；无新 RPC；未推送远端。

## v0.26.0 — 2026-12-19

> 发布说明：[docs/release-notes-v0.26.0.md](docs/release-notes-v0.26.0.md) · 验证记录：[docs/verification/c-workers-complete-2026-12-19.md](docs/verification/c-workers-complete-2026-12-19.md)

主题：**C 类全部离开宿主进程**——`scheduler`、`ai`、`ai-workshop` 迁为可信内置 worker；12 个内置 worker（A4+B4+C4）、0 个 in-process。推翻 v0.23.0 的“C 类保持进程内”决策。

- **scheduler worker**：cleaner.list/has/lastScan/scan/clean、plugins.list、rules.list、settings.set 宿主桥；async 事件桥（c.event.on/off/emit + 宿主 dispatchWorkerEvent）；rulesHash 同步/异步兼容；宿主调度 API 改 async。
- **ai worker**：ctx.reflect.provide 登记 Service 方法表 → 宿主 async `ctx.ai` 代理；aiContext/egress/evaluator 服务桥；evaluator 注册→宿主 `run-evaluator` 回调；AiService async 化 cleaner/egress 调用。
- **ai-workshop worker**：async `ctx.aiWorkshop` Service 代理；cleaner/plugins/settings/events；projectBrief async；进度事件转发；宿主 API await 代理。
- **审计/日志**：`[worker-audit]` 覆盖 c.*/broker.*/deleteInternal（方法/计数/字符数）；worker logger 支持 printf 占位符。
- **测试/文档**：`tests/builtin-c-workers.test.ts` 4 用例；AI 相关 8 文件 70 用例；scheduler 43 用例；A/B/C 测试计数更新为 12 worker；提示词源与 README/current-baseline §18/native-worker-runtime §10/plugin-package-v2 7.5/assessment/runtime-capability-guard/ai-prompts/proposal D27 全面同步；facts 147 文件 / 1209 用例 / 83 RPC；版本 0.26.0。

## v0.25.0 — 2026-12-19

> 发布说明：[docs/release-notes-v0.25.0.md](docs/release-notes-v0.25.0.md) · 验证记录：[docs/verification/c-worker-stage1-2026-12-19.md](docs/verification/c-worker-stage1-2026-12-19.md)

主题：**C 类离开宿主进程阶段 1：rule-pack 可信内置 worker + 显式 C 服务桥（rules/evaluator）与宿主审计**。推翻 v0.23.0 的“C 类保持进程内是架构决策”。

- **rule-pack worker**：信任清单 `runtime: worker`、`workerEntry`、`workerCBridge: true`；新增 `worker-entry.ts`；`setup` async 化；`builtin-workers/rule-pack.mjs`（约 246KB）；共 9 个内置 worker。
- **C 服务桥/审计**：`allowCBridge` 白名单 → worker `ctx.rules`（importRules/list）与 `ctx.evaluator.evaluate` 代理；宿主代理函数、规则 scope 清理器入 `record.workerCleanups`（停用/失败回收）、`[worker-audit]` 轻量日志；`PluginManagerService` 注入 rules/evaluator。
- **移出进行中**：scheduler/ai/ai-workshop 仍暂留宿主进程（待 cleaner/plugins/settings 写/事件/aiContext/egress/Service 代理与审计后迁出）；不再称“C 类保持进程内是架构决策”。
- **文件同步**：AI 提示词源（ai-workshop.ts / draft.ts / contract.ts）、README、current-baseline §17、native-worker-runtime §9、plugin-package-v2 7.4、builtin-plugin-upgrade-assessment、runtime-capability-guard、ai-prompts、proposal-alignment D26、发布说明/验证记录/CHANGELOG。
- **测试/版本**：新增 `tests/builtin-c-workers.test.ts`（2 用例）；facts 147 文件 / 1208 用例 / 83 RPC；版本 0.25.0；全量验证见验证记录。

## v0.24.1 — 2026-12-19

> 发布说明：[docs/release-notes-v0.24.1.md](docs/release-notes-v0.24.1.md) · 验证记录：[docs/verification/prompt-docs-sync-2026-12-19.md](docs/verification/prompt-docs-sync-2026-12-19.md)

- **AI 提示词源同步**：`ai-workshop.ts` / `ai` 的 `draft.ts` / `ai-workshop/contract.ts` 更新为 8 个可信内置 worker（A4+B4）+ C 类 4 个 trusted-core 进程内；补充 B 类注册表/备份宿主受控 broker、clean 桥、deleteInternal 代理；修正 `focus` 中旧“内置插件保持进程内”表述。
- **全局文档同步**：README、current-baseline、native-worker-runtime、plugin-package-v2、builtin-plugin-upgrade-assessment、runtime-capability-guard、ai-prompts、release-notes/verification/CHANGELOG；旧 v0.19 条目标注历史口径。
- **生成物/版本**：facts/SDK 重新生成；版本 0.24.1；无运行时/UI 逻辑变更、无新 RPC（83）、契约仍 v5/schema 6。

## v0.24.0 — 2026-12-19

> 发布说明：[docs/release-notes-v0.24.0.md](docs/release-notes-v0.24.0.md) · 验证记录：[docs/verification/maintenance-broker-2026-12-19.md](docs/verification/maintenance-broker-2026-12-19.md)

- **B 类注册表/备份宿主 broker**：worker 内 `reg`/`powershell`/`ensureBackupDir` 经注入桥 → `hostCall('broker.*')` → 宿主 `callRegistryBroker()`；仅 `workerRegistryBroker: true` 的 startup/registry/leftovers 开启；限定 reg 子命令/脚本长度/超时；备份目录与 `.reg` 导出在宿主写入；未授权 worker 拒绝 broker 方法；deleteInternal 仍独立代理。
- **清理页“维护计划预览”**：`buildMaintenancePlanPreview()` 只读摘要（操作数/项目构成/预计释放/处理方式/任务数/恢复性/风险/额外确认）；`CleanView.vue` 卡片标注“只读 · 不执行”，不改选择/执行流程；E2E 校验。
- **测试/版本**：`tests/clean-preflight.test.ts` +2；`tests/builtin-b-workers.test.ts` 5 用例；facts 146 文件 / 1206 用例 / 83 RPC；版本 0.24.0。

## v0.23.0 — 2026-12-19

> 发布说明：[docs/release-notes-v0.23.0.md](docs/release-notes-v0.23.0.md) · 验证记录：[docs/verification/builtin-bc-workers-2026-12-19.md](docs/verification/builtin-bc-workers-2026-12-19.md)

主题：**B 类 privileged worker 迁移 + C 类 trusted-core 收口**；OS 隔离生产化仍暂缓，worker_threads 不是 OS 沙箱。

- **B 类迁移**：`recycle`/`startup`/`registry`/`leftovers` 新增薄 worker-entry + 自包含 `builtin-workers/*.mjs`；信任清单登记 `runtime=worker`、`workerCustomClean=true`；共 8 个内置 worker 产物（A4+B4）。
- **受控 custom clean 桥**：仅 `allowCustomClean` 的可信内置 worker 可定义 `clean`；`NativeWorkerProxy.clean()`/`clean-cancel`；worker `cleanCtx.deleteInternal` 经 `hostCall(executor.deleteInternal)` 由宿主执行器校验执行；外部/未授权 worker 拒绝自定义 clean。
- **C 类收口**：`rule-pack`/`scheduler`/`ai`/`ai-workshop` 显式 `runtime: in-process` + `trustTier: trusted-core`，无 worker 产物；提示词事实同步；契约仍顾问 v5/工坊 schema 6，无新增 RPC（83）。
- **测试/版本**：新增 `tests/builtin-b-workers.test.ts`（4 用例）；`pnpm facts` 146 文件/1203 用例/83 RPC；版本 0.23.0；全量验证见验证记录。

## v0.22.0 — 2026-12-19

> 发布说明：[docs/release-notes-v0.22.0.md](docs/release-notes-v0.22.0.md) · 验证记录：[docs/verification/builtin-a-workers-2026-12-19.md](docs/verification/builtin-a-workers-2026-12-19.md) · 架构：[docs/architecture.md](docs/architecture.md) §10.7

主题：**可信内置 A 类插件 Worker-first 迁移**（`shortcuts`、`large-files`、`duplicates`、`empty-dirs`）；B/C 类 8 个插件保持进程内；OS 级隔离生产化仍暂缓，worker_threads 不是 OS 沙箱。

- **可信内置 worker 包**：4 个 A 类插件新增 `src/worker-entry.ts`，复用原 setup/扫描逻辑（large-files/duplicates/empty-dirs 抽取可复用 setup，进程内默认导出保留）；`scripts/build-builtin-workers.mjs` esbuild 打包为自包含 ESM `builtin-workers/*.mjs`（4 个产物）；`scripts/plugins/builtin-plugins.json` 登记 `runtime: "worker"`/`workerEntry`/`workerKind`/`workerServices`，生成到 `manifest.ts`；`pnpm plugins:generate`/`plugins:check` 含产物 drift 校验；`scripts/build-desktop.mjs` 复制到 `apps/desktop/dist/builtin-workers/`。
- **运行时**：`PluginManagerService` 对 `runtime=worker` 内置记录使用 `record.builtinWorker` + 同一 `NativeWorkerProxy`；`runtime` 报告为 worker、`source` 仍 builtin、不可卸载/不暴露外部包 manifest；`CORDCLEAN_BUILTIN_WORKER=0` 或产物缺失回退进程内；worker 仍只 scan 候选、宿主唯一删除入口。
- **settings 协议**：`NativeWorkerProxy.updateSettings()` + worker `settings-changed` 推送，使 `ctx.settings.onChange` 在 worker 内真实可用（不重启 worker）；宿主 `PluginManagerService` 订阅 settings 变更广播只读快照；large-files/duplicates/empty-dirs 的设置变化（analysis.roots 等）实时生效并重建 pathPolicy 辖区；`PUBLIC` 加入插件环境白名单。
- **提示词/文档**：同步 A 类 worker 事实到 `PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt()`；契约仍 v5/工坊 schema 6；新增 `docs/release-notes-v0.22.0.md`、`docs/verification/builtin-a-workers-2026-12-19.md`；更新 README、current-baseline §13、architecture §10.7、native-worker-runtime §6、plugin-package-v2、ai-prompts、builtin-plugin-upgrade-assessment 进展、thesis-outline、proposal D23、导师简报、benchmark、CONTRIBUTING 等。
- **测试/版本**：新增 `tests/builtin-a-workers.test.ts`（7 用例）；`pnpm facts` → **145 文件 / 1199 用例 / 83 RPC**；版本 0.22.0；全量 vitest/verify:checks/typecheck/build/E2E 见验证记录。

## v0.21.0 — 2026-12-18

> 发布说明：[docs/release-notes-v0.21.0.md](docs/release-notes-v0.21.0.md) · 验证记录：[docs/verification/workshop-runtime-tester-2026-12-18.md](docs/verification/workshop-runtime-tester-2026-12-18.md) · 架构：[docs/architecture.md](docs/architecture.md) §10.6

主题：**AI 工坊运行时测试器 MVP + 日志驱动修复闭环**；OS 级隔离生产化按用户要求暂缓，生产运行时仍为 worker_threads + RPC façade（非 OS 沙箱），未迁移内置插件。

- **运行时测试器 MVP**：新增 `ai/workshop/runtime-test` RPC（总数 83）与 `WorkshopRuntimeTestReport` 共享契约；`packages/host/src/workshop-runtime-test.ts` 在临时 dataDir + 夹具中启动独立子进程 `workshop-runtime-child.ts`，用真实 worker 对生成的 `cleaner/widget/active` 插件执行 install → enable(active+worker) → Config 默认值/热更新 → tasks → 只读 scan → UI resolver → commands → disable → uninstall；不调用 clean、不安装第三方依赖；desktop/integration、含依赖或静态校验失败的草稿返回 skipped/failed 并说明原因；60s 硬超时后终止子进程；报告脱敏临时路径并按文件名/堆栈定位问题文件；`pnpm build` 额外构建 `apps/desktop/dist/workshop-runtime-child.mjs`。
- **UI + 日志驱动修复**：新增 `AiWorkshopRuntimeReport.vue`（步骤/问题/脱敏日志/重新运行）；带文件的问题可点「用日志修复此文件」，`ai-workshop-runtime-repair.ts` 把该文件静态错误 + 运行时错误 + 失败步骤/日志摘录送入既有 `ai/workshop/repair-file`；模型候选仍先经 Diff 预览，用户确认后才应用当前文件，应用后旧报告自动失效并可重测；新增纯函数单测。
- **安全/边界**：子进程环境重定向临时/用户目录到夹具并删除密钥/凭据环境变量；worker 仍共享宿主进程/Node，运行时测试通过 ≠ 安全认证/安装授权/OS 沙箱；提示词仅在 `buildWorkshopProfilePrompt` 增加测试器提醒，AI 顾问契约仍 v5、工坊上下文 schema 仍 6。
- **文档与测试**：新增 `tests/workshop-runtime-test.test.ts`（9 用例）与 3 个日志修复提示单测；`pnpm facts` → 144 文件 / 1192 用例 / 83 RPC；更新 README、当前基线、architecture §10.6、ai-prompts、plugin-testkit、plugin-package-v2、thesis-outline、proposal D22、导师简报、benchmark、设计评审相关链接与发布说明；版本 0.21.0。

## v0.20.2 — 2026-12-15

> 发布说明：[docs/release-notes-v0.20.2.md](docs/release-notes-v0.20.2.md) · 内置插件评估：[docs/builtin-plugin-upgrade-assessment.md](docs/builtin-plugin-upgrade-assessment.md) · 接口策略：[docs/ai-model-compatibility.md](docs/ai-model-compatibility.md) §6

主题：**AI 接口配置上下限放宽（面向更强模型）+ 内置插件新架构升级改造可行性评估**；OS 隔离生产化按用户要求暂缓，生产运行时不变。

- **AI 配置上下限**：新增共享单一事实来源 `packages/shared/src/ai-limits.ts`：输入 131,072–4,194,304（默认 262,144）、输出 131,072–1,048,576（默认 131,072）、超时 10s–30min（顾问默认 300s、工坊默认 600s）、重试 0–10（默认 2）、未知模型回退 1M/393K、流式响应 16–256MB、非流式 4–64MB；`normalizeConfig`、Config/工坊 schema、service/工坊收敛、HTTP/工坊重试上限、响应字节上限、UI 表单/默认值迁移/一键翻倍、host 状态回退、脚本与单测全部同步。
- **内置插件升级评估**：新增 [builtin-plugin-upgrade-assessment.md](docs/builtin-plugin-upgrade-assessment.md)，12 个内置插件逐项按 `inject`/清理方式/宿主依赖分级：**A 类可优先 Worker-first 试点**（`shortcuts`、`empty-dirs`、`large-files`、`duplicates`）；**B 类需宿主注册表/回收站/备份清理代理**（`recycle`、`startup`、`registry`、`leftovers`）；**C 类保持宿主进程内**（`rule-pack`、`scheduler`、`ai`、`ai-workshop`）；给出打包、`settings.onChange`、Config、回滚开关、性能与验收路线。本轮不改写内置运行时。
- **测试/文档**：`tests/ai-token-limits.test.ts` 扩展默认值/上下限/超时重试/响应上限；`ai-model-metadata`/`ai-workshop-plugin` 期望与超时相关测试同步（`ai-hardening`/`ai-robust` 适配 10s 超时下限）；更新 README、当前基线、architecture、ai-model-compatibility、ai-prompts、proposal D21、thesis、benchmark、导师简报、发布说明；facts **143 文件 / 1180 用例**；SDK 重新生成。
- **边界**：实际请求仍按模型元数据/目录收敛（V4.1 Flash 输出仍 393,216）；未声明输出上限的小代理模型可能需 `/models` 元数据或 `extraBody` 适配；内置插件 A 类迁移、B 类宿主 broker、OS 隔离生产化均未开始。

## v0.20.1 — 2026-12-15

> 发布说明：[docs/release-notes-v0.20.1.md](docs/release-notes-v0.20.1.md) · 深度测试：[docs/verification/ai-deep-testing-2026-12-15.md](docs/verification/ai-deep-testing-2026-12-15.md) · 接口策略：[docs/ai-model-compatibility.md](docs/ai-model-compatibility.md)

主题：**AI 双插件面向真实 DeepSeek-V4.1-Flash（`deepseek-flash`）的接口适配、工坊生成能力/边界增强与深度验证**；不改生产运行时（worker_threads / OS 隔离状态不变）。

- **模型接口修复**：`mergeKnownModel` 在官方 `/models` 只返回 ID 时用内置目录补齐 1M 上下文/393K 输出/视觉/推理等级（远端显式字段优先）；`deepseek-v4.1-flash` / `deepseek v4.1 flash` 等归一化为官方稳定 ID `deepseek-flash`（Pro 同理）；SSE 字节上限从 `maxTokens*12` 放宽为 8–64MB；chat 流请求带 `stream_options.include_usage` 并解析 usage（顾问流式分析 usage 不再为 0）；非流式 JSON 上限 1–16MB。
- **工坊生成链路**：工程规划 `max_tokens` 由 4000 提升为 8K–32K，截断自动翻倍重试、校验/类型错误带反馈重试；`scanScope`/`risks`/`tests` 容忍字符串/对象数组；计划与草稿文件树比对忽略宿主生成的 `plugin.json`；草稿 `notes` 优先取工具参数 `notes`；规划提示词明确字段类型与“files 不含 plugin.json”。
- **提示词/契约**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 增补外部 cleaner/widget/active 的 worker 服务子集（`cleaner/ui/system/pathPolicy/只读 settings`）、`export function Config(raw)` 默认配置约定、禁止自定义 `clean` 回调、以及丰富度要求；`docs/ai-prompts.md`、`docs/plugin-package-v2.md` §3.1、`docs/ai-model-compatibility.md`、`docs/architecture.md` §10 同步；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6、AI 顾问契约仍 v5。
- **测试/深度验证**：新增 `scripts/ai-deep-test.ts`（顾问 + 工坊真实深度测试，Key 仅环境变量、临时目录、不落盘）；`scripts/ai-live-verify.ts` 兼容 `DEEPSEEK_API_KEY`；`scripts/ai-smoke.mjs` 配置字段更新；新增/更新单测（别名、远端元数据补齐、流式 usage/`stream_options`、规划预算/截断重试、计划容错/`plugin.json` 树比对）；真实生成并安装运行丰富 cleaner、独立页面 widget、active、modify、repairFile 与危险能力边界场景。
- **文档/口径**：README、当前基线、导师简报、thesis-outline、benchmark、proposal D20、AI 模型兼容策略、架构、插件包规范、AI 提示词同步；UI 设置提示更新为 V4.1 Flash 与 `Config` 说明；事实表 **143 文件 / 1178 用例**；SDK 重新生成。
- **边界**：生成质量仍受模型波动影响；富插件生成约 40–110 s；未做完整浏览器视觉验收；危险能力请求由模型输出安全替代或静态校验拒绝；OS 级隔离生产化仍待拍板，生产运行时仍是 worker_threads（非 OS 沙箱）。

## v0.20.0 — 2026-12-15

> 发布说明：[docs/release-notes-v0.20.0.md](docs/release-notes-v0.20.0.md) · spike 报告：[docs/os-isolation-spike.md](docs/os-isolation-spike.md) · 原型：[spike/os-isolation/README.md](spike/os-isolation/README.md)

主题：**Windows OS 级隔离可行性 spike**（独立子进程 + Job Object + `WRITE_RESTRICTED` 受限令牌/Low IL/能力 SID ACL 写边界）；**未接入生产，不是完整 OS 沙箱**。

- **原型**：`spike/os-isolation/`——`SandboxLauncher.cs`（C# P/Invoke，PowerShell Add-Type 编译，无新 npm 依赖）+ `run-spike.ps1` + `probe.mjs` + `run.mjs`；参考 DSH `dsh-sandbox-windows-acl` 的 WRITE_RESTRICTED 受限令牌、logon SID + Everyone + 路径派生能力 SID（`S-1-4-a-b`）、Low IL、默认 DACL 能力 SID、Job kill-on-close 与 fail-closed spawn。
- **实测（Win11 10.0.26100，Node 24.24.0，标准用户；PowerShell 7.6.6 与 5.1 均通过）**：allowed 写/读/删允许；outside 写/删 `EPERM` 且 sentinel 保留；lowonly（Low 标签、无能力 ACE）写 `EPERM`；Job kill-on-close 生效（400ms 关 Job，1.5s 后写 marker 的子进程未写出）；临时目录清理成功。
- **残余边界**：outside 读允许（读未隔离）；回环 TCP 允许（网络未隔离）；Node 子进程可创建（进程创建未禁止）；`cmd.exe` 子进程失败（工具兼容性风险）；Job 内存上限已配置 192MB 但未压力验证；无 CPU/IO/句柄配额；Everyone 广泛授权对象/硬链接/ACL 可写路径、`FILE_DELETE_CHILD` Deny、per-session temp SID/撤销、ACL 生命周期、IPC、Job breakaway、部署/CI 均未覆盖或未生产化。
- **测试/文档**：新增 `tests/os-isolation-spike.test.ts`（1 用例；非 Windows 跳过）；事实表 **143 文件 / 1174 用例**；`docs/os-isolation-spike.md`、`spike/os-isolation/README.md`、`docs/release-notes-v0.20.0.md`、`docs/current-baseline.md`、`docs/threat-model.md`、`docs/proposal-alignment.md`（D19）、README、导师简报、thesis、benchmark、AI 提示词/`docs/ai-prompts.md` 同步“仅完成可行性 spike、未接入生产”；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 仍 6、AI 顾问契约仍 v5。
- **未改变**：生产运行时仍是 worker_threads + RPC façade（非 OS 沙箱）；插件 API、RPC 82、规则 395、任务 38、安装闸门、worker-first 语义、数据格式不变；签名包/市场不做；OS 隔离生产化需另行评审。

## v0.19.0 — 2026-12-15

> 发布说明：[docs/release-notes-v0.19.0.md](docs/release-notes-v0.19.0.md) · 运行时说明：[docs/native-worker-runtime.md](docs/native-worker-runtime.md)

主题：**外部 native 插件 Worker-first（worker_threads + RPC façade）**；worker 不是 OS 沙箱，Windows OS 级隔离属下一阶段。

- **范围**：外部 v2 `plugin.json` 包中 `kind=cleaner/widget/active` 迁到 `worker_threads`（`NativeWorkerProxy`，192 MB 资源上限）；`desktop/integration`、内置 12 插件与旧式单文件 native 插件保持宿主进程内；`CORDCLEAN_NATIVE_WORKER=0` 可作排障回退。
- **RPC façade**：worker 内支持 `cleaner`（仅 `define`+`scan`）、`ui`（resolve/command/emit/notify）、`system`（只读 env 快照 + 异步查询）、`pathPolicy`（`addRoot` 代理；不代理 `addClearRoot`）、只读 `settings`、`effect/on/emit/logger`；`window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress` 明确不支持；`ctx.ui.register`、`ctx.plugin` 不支持。
- **宿主唯一删除入口**：worker 任务只支持 `scan` 候选，传入 `clean` 回调在 `define` 阶段被拒绝；文件/目录删除只走宿主清理引擎/补偿链/执行器；`scan` 的路径策略、去重、截断与覆盖完整性由宿主执行与交叉核验。
- **生命周期**：任务/UI 解析器/命令/`pathPolicy.addRoot` 随停用/卸载/崩溃回收；配置先在当前 worker 校验再重启；worker 未捕获异常只把该插件标记 `error` 并清理宿主注册，不影响宿主；应用退出终止全部 worker；扫描取消触发 worker `scan.signal/throwIfAborted`。
- **提示词/基线**：`WORKSHOP_CONTEXT_SCHEMA_VERSION` 5→6（AI 顾问契约仍 v5）；AI 工坊提示词/契约/工程上下文、`docs/ai-prompts.md`、`docs/native-worker-runtime.md`、`docs/threat-model.md`、`docs/plugin-package-v2.md`、`docs/plugin-usage.md`、`docs/current-baseline.md`、README、导师简报与 proposal D18 同步 worker 边界；`PROJECT_BASELINE` 能力标记新增 `nativeRuntime=worker-first-external` 与 `nativeWorker`，`docs:check` 强制校验。
- **测试/文档**：新增 `tests/native-worker-runtime.test.ts`（6 用例：cleaner 扫描+宿主隔离区删除、widget UI RPC/事件/通知、active、desktop/integration 进程内、自定义 clean 拒绝、配置校验/更新、扫描取消、worker 崩溃隔离）；事实表 **142 文件 / 1173 用例**；SDK 重新生成；Electron E2E 用临时 v2 widget 插件验证 worker 运行时 + 侧边栏页面。
- **边界不变**：worker_threads 共享宿主进程与 Node 运行时，**不是 OS 沙箱/OS 级隔离**；worker 插件仍可 import Node fs；静态契约/安装闸门非运行时强制；desktop/integration 与内置插件仍拥有完整宿主权限；签名包/插件市场不做；OS 级隔离（独立子进程 + Job Object + 受限令牌/Low IL/ACL）为下一阶段 spike。

## v0.18.0 — 2026-12-15

> 发布说明：[docs/release-notes-v0.18.0.md](docs/release-notes-v0.18.0.md)

主题：**安装入口闸门 + 自动化校验加固**（不改运行时权限模型，不是 OS 沙箱）。

- **修复真实漂移**：`rule-pack` 文案 `271→265`（builtin JSON、生成的 manifest、extra.json 去硬编码）；`docs:check` 从 16 扩到 **22 个检查文件**，新增规则数派生校验与旧口径 `271/401` 禁止；修复 `check-product-baseline.mjs` 的 CRLF 解析缺陷（此前 12 个插件全报 missing）并新增 7 个 CRLF/漂移回归用例。
- **自动化校验加固**：`pnpm facts:check` 只读比较 facts/派生基线/Markdown（忽略 generatedAt/commit/生成时间行），CI 由 `pnpm facts` 改为 `facts:check`；CI 新增 `product:baseline:check`、`ui:layout:check`；新增 `pnpm verify:checks` 聚合静态门禁。
- **安装入口闸门**：`plugins/install-package` / `plugins/install-native` / `plugins/install` / `ai/plugin/install` 在 RPC 层强制 `acknowledgePermissions: true`；`plugins/install` 与 `plugins/install-native` 在 `import()` 前执行 `validatePluginCode` 静态校验；`ai/plugin/install` 单文件路径也强制确认；静态契约新增禁止 `eval`/`new Function`。
- **UI 闸门**：插件包弹窗与本地插件弹窗新增审阅确认勾选，未勾选禁用安装；AI 工坊 `installGate` 将本地静态报告 `blocked` 纳入安装闸门；`scripts/e2e-ui.mjs` 同步确认参数；SDK 生成物重新生成。
- **测试/文档**：事实表 **141 文件 / 1167 用例**；新增/更新 `tests/plugin-package-api.test.ts`、`tests/workshop-api.test.ts`、`tests/plugin-workshop-contract.test.ts`、`tests/ai-workshop-view-model.test.ts`、`tests/product-baseline.test.ts`；更新 `docs/plugin-package-v2.md`、`docs/threat-model.md`、`docs/plugin-testkit.md`、`docs/plugin-usage.md`、`docs/current-baseline.md`、`docs/ai-prompts.md`、`docs/proposal-alignment.md`（D17）、`docs/release-process.md`、README、导师简报。
- **边界不变**：native 插件仍进程内运行、静态契约/确认闸门不是 OS 沙箱；legacy worker 仍是 JS 层守卫；native Worker-first 与 OS 级隔离为下一阶段；签名包/插件市场不做。

## v0.17.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.17.0.md](docs/release-notes-v0.17.0.md)

主题：**自动派生项目基线 + docs:check 覆盖提示词/工坊上下文**。

- `pnpm facts`（`scripts/collect-facts.ts`）现在同时生成 `packages/shared/src/project-baseline.generated.json`：version/asOf、facts 计数（插件/默认启用/任务/RPC/规则分类/规则/测试文件/用例）、promptContracts（AI 顾问契约版本、工坊上下文 schema 版本）与能力开关（nativeRuntime=in-process、runtimeGuard.scope=legacy-worker/osSandbox=false/nativeWorkerFirst=false、testkit/staticContract 非沙箱标记等）；同时修复 facts 的 `plugins.defaultEnabled/ids` 解析（改读 `scripts/plugins/builtin-plugins.json`）。
- 新增 `packages/shared/src/project-baseline.ts`：`PROJECT_BASELINE` / `PROJECT_BASELINE_AS_OF` / `formatProjectBaselineSummary()` / 类型定义；共享包 index 导出。
- AI 清理顾问 `DEFAULT_SYSTEM_PROMPT` 升级为契约 v5：版本与规则 schema 通过 `PROJECT_BASELINE.asOf` / `CURRENT_RULE_SCHEMA_VERSION` 插值；AI 顾问导出 `AI_ADVISOR_PROMPT_CONTRACT_VERSION`。
- AI 插件工坊：`WORKSHOP_CONTEXT_SCHEMA_VERSION=5`；`projectBaseline.asOf/facts/focus/completed/boundaries` 全部由 `PROJECT_BASELINE` 派生（不再手写当前版本/计数/过期轮次）；`PLUGIN_SYSTEM_PROMPT`、`buildWorkshopProfilePrompt`、工程规划 prompt 同步引用自动基线，并明确 testkit/client.nav/全包静态契约/legacy worker 与 native Cordis 边界。
- `pnpm docs:check` 扩展（16 个检查文件）：派生基线 vs `docs/project-facts.json` / `package.json` / SDK meta 版本与计数；AI 顾问契约版本与 docs/ai-prompts 一致；工坊上下文 schema 版本；提示词/工坊源文件必须引用 `PROJECT_BASELINE` / `CURRENT_RULE_SCHEMA_VERSION`；禁止过期 `round46`/`第四十六轮`/`2026-11-30` 与硬编码 `projectBaseline.asOf`；README/current-baseline/benchmark/proposal 当前版本同步。
- 文档：新增 `docs/release-notes-v0.17.0.md`；更新 `docs/ai-prompts.md`、`docs/current-baseline.md`、README、导师简报版本、benchmark、proposal D16、测试断言。
- 不改变插件运行时/清理链/数据库/设置；签名包/插件市场仍不做。

## v0.16.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.16.0.md](docs/release-notes-v0.16.0.md) · 现状入口：[docs/current-baseline.md](docs/current-baseline.md)

主题：**大架构改造前置基线同步**（不实施 native Worker-first / OS 沙箱；只统一最新口径）。

- 新增 [docs/current-baseline.md](docs/current-baseline.md)：当前能力矩阵、信任边界事实表（native 仅静态契约 / legacy worker 有 JS 层守卫但非 OS 沙箱）、提示词与文档地图、下一阶段验收前置。
- AI 提示词：AI 清理顾问 `DEFAULT_SYSTEM_PROMPT` 升级为契约 v4（规则建议只是候选、需 schema v2 校验与用户确认，不得声称已导入/生效）；AI 工坊 `PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT`、`buildWorkshopProfilePrompt`、工程规划 prompt 同步 testkit、client.nav、全包静态契约与 native/legacy worker 边界；示例 engines 改为 `>=0.16.0 <1.0.0`。
- 工坊工程上下文：`projectBaseline.asOf` 从 `round46` 更新为 `v0.16.0`，移除过期的 2026-11-30 事实表/“全量测试尚未完成”等矛盾陈述，补全 v0.13–v0.15 完成项与当前边界；测试断言同步。
- 代码注释/文档：`external-proxy.ts`、`worker-host.ts` 文件头边界说明同步 v0.15 守卫与 native 未 Worker 化事实；重写 `docs/architecture.md`、`docs/threat-model.md` 外部插件信任边界；更新 `docs/plugin-package-v2.md` 权限/检查流程；`docs/ai-prompts.md` 全面重写为 v0.16.0（含 shell 统一贡献实现位置）；`docs/known-issues.md` 增加当前能力边界。
- 导师简报/README 口径：版本/规则数（395）/RPC（82）/测试（140 文件 / 1155 口径）/候选根（416，命中 142，拦截 6）/安全局限与 Q8 同步；删除过时的 946 测试、401 规则、72 RPC、284 候选根等数字与“native 全权限/未验证”等矛盾陈述；`docs/benchmark.md` 当前版本引用更新 0.16.0。
- 新增 `docs/release-notes-v0.16.0.md`；版本 0.16.0、SDK 基线、事实表重新生成；签名包/插件市场仍不做。

## v0.15.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.15.0.md](docs/release-notes-v0.15.0.md)

主题：**三项收尾一次落地**：Worker 运行时能力守卫、规则 schema v2、增量目录枚举索引。

- **Worker 运行时能力守卫**（`worker-capability-guard.ts` 内联进 `external-proxy.ts` RUNTIME）：
  - 默认全拒绝策略；模块导入后、setup 前按 `plugin.capabilities` 更新；
  - 在 worker 内实际包装 `fs/fs.promises`（路径规范化+realpath 最近存在祖先、两路径操作、fd 白名单）、`http/https/http2/net/tls/dgram/dns`、global `fetch`/`WebSocket`、`child_process`；清理 `process.env` 秘密；禁止 `process.binding/dlopen` 与 `worker_threads.Worker`；
  - Node 内部 ESM 解析器调用栈仅对 `fs.realpathSync` 等内部 loader 调用放行；
  - 新增 `tests/worker-capability-guard.test.ts`（越界 fs/network/subprocess 实际调用抛 `CAPABILITY_DENIED`；允许目录正常读取；声明能力后放行）。
  - 边界：仅覆盖 legacy worker 插件；native Cordis 包插件仍在宿主进程内（静态边界，未 Worker 化）；不是 OS 沙箱。
- **规则 schema v2**：`CURRENT_RULE_SCHEMA_VERSION=2`、`normalizeRuleSchema()`；缺省按 v1 兼容并迁移；非法版本拒绝；`RulesService` 接入；内置 `catalog.json`/`extra.json` 声明 `schemaVersion: 2`；新增 `tests/rule-schema.test.ts`。
- **增量目录枚举索引**：`utils/walk-index.ts` + `walk({ index })` 目录列表缓存（目录 mtime+ctime 失效、文件每次 lstat、4096 LRU）；rule-pack 插件跨规则/跨扫描复用；新增 `tests/walk-index.test.ts`（缓存命中、文件大小更新、增删失效、上限淘汰）。
- 文档：新增 `docs/runtime-capability-guard.md`、`docs/rule-schema-and-scan-index.md`；签名包与插件市场仍不做。

## v0.14.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.14.0.md](docs/release-notes-v0.14.0.md)

主题：**插件能力边界加固（阶段一）：全包服务端脚本静态契约统一复核**。

- 新增 `packages/core/src/domains/kernel/plugin-source-audit.ts`：`auditPluginPackageSources(packageDir, manifest)` 扫描包内全部 `.mjs/.js`（`client/` 页面脚本除外）与相对导入；helper 模块使用 `checkPluginSource(..., { entryShape: false })` 只检查危险 API/import 画像，不要求 helper 重复导出 apply/name。
- `checkPluginSource` 新增可选 `entryShape?: boolean`（默认 true，向后兼容）；设为 false 时跳过入口形状/inject/未使用依赖提示。
- **检查阶段**：`inspectPluginPackage` 把 helper 的静态错误/警告加入审阅结果；**暂存阶段**：`stagePluginPackage` 在复制前与暂存副本各做一次全包审计，失败抛 `package-source-check-failed` / `staged-source-check-failed`；**启用阶段**：`PluginManager.loadModule` 每次加载/重载外部 v2 包前复核 helper，防止安装后被替换绕过。
- 新增 `tests/plugin-source-audit.test.ts`（入口合法但 helper 含未声明 fetch 被 inspect 报告/stage 拒绝；入口相对导入断链被发现；合法 helper 无误报）。
- `plugin-testkit` 复用同一 inspect 审计，报告检查项合并为清单/入口/全包脚本/相对导入。
- 边界：仍为静态检查，不是 OS 沙箱；不改变运行时 API，签名包/市场仍不做。

## v0.13.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.13.0.md](docs/release-notes-v0.13.0.md)

主题：**插件包本地测试套件 testkit——插件作者的安装前自检工具**。

- 新增 `pnpm plugin:test <插件包目录> [--json] [--no-stage]`（CLI：`scripts/plugin-testkit-cli.ts`；库：`scripts/plugin-testkit.ts`）：
  - 复用安装端 `inspectPluginPackage`：清单/兼容性/入口静态契约；
  - 扫描包内全部 `.mjs/.js`（client/ 除外）：`checkPluginSource` 未声明依赖、危险 API、inject 缺失等；
  - 包内相对导入解析校验（`validatePluginRelativeImports`）；
  - 暂存演练：`stagePluginPackage` 真实复制到临时目录，校验路径/文件数/总字节/深度/入口体积，不执行插件代码、不安装依赖、不落盘正式 plugins；完成后清理临时目录；
  - 拒绝符号链接/联接点；输出人类可读或 `--json` 报告，非 0 退出码表示未通过。
- 新增 `docs/plugin-testkit.md` 使用说明与边界声明；`tests/plugin-testkit.test.ts` 4 个用例覆盖合法包、危险入口、其他脚本危险 API/断链相对导入、非法 nav/缺失入口、关闭暂存。
- 版本/发布说明/事实表更新到 0.13.0；签名包与插件市场仍不做。

## v0.12.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.12.0.md](docs/release-notes-v0.12.0.md)

主题：**插件页面入口元数据（client.nav）——让插件自定义宿主侧边栏入口展示**。

- `PluginClientDeclaration` 新增可选 `nav: { label?, icon?, order? }`；`validatePluginManifest` 严格校验：label 1..24 字符、icon 仅限 `puzzle/home/broom/flask/sparkles/clock/gear/scan`、order 为 -1000..1000 整数；非 page 模式声明 nav 仅警告并忽略；未知字段仅警告。
- `UiPageContribution` 新增可选 `order`（icon 已有）；运行时 UI pages 同样可设置入口图标/排序。
- `plugin-nav.ts` 读取 `client.nav` 与运行时 page 的 icon/order：标题优先 nav.label，图标白名单归一化（默认 puzzle），按 order 稳定排序（相同 order 保持声明顺序）；`compose-shell.ts` 使用贡献图标。
- AI 工坊 `prepareWorkshopDraft` / `normalizePluginManifest` 修复客户端入口时保留 nav 元数据；提示词/契约/规划器指导生成 `client.nav`。
- 新增 `tests/plugin-nav-metadata.test.ts`（合法/非法 metadata、排序、label/icon、运行时 page icon/order）；提示词断言同步。
- 文档/发布说明/事实表/版本更新到 0.12.0；签名包与插件市场仍不做。

## v0.11.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.11.0.md](docs/release-notes-v0.11.0.md)

主题：**两个 AI 插件的全流程使用与信息展示升级**。

- 新增共享 `AiFlowSteps.vue` 全流程步骤条：AI 清理顾问显示「配置接口 → 准备输入 → 发起分析 → 审阅建议」；AI 插件工坊显示「启用与接口 → 描述需求 → 工程计划 → 生成与校验 → 人工审阅安装」，支持已完成/进行中/待办/错误状态与每步提示，响应式与 aria-current。
- AI 清理顾问：状态栏新增提示词来源（默认安全基线/自定义字数）与上下文/截图摘要；分析结果新增四项概览（清理建议/新规则建议/推荐清理项/扫描根建议）与结果锚点「查看上次结果」；空态 emoji 图标改为统一 SectionIcon。
- AI 插件工坊：顶部状态栏新增提示词来源；审阅区新增草稿信息总览（文件与体积、类型与界面、权限声明用于审阅、当前校验状态）；移除工作流卡片中重复的三步旧样式，统一由顶部流程步骤条展示。
- 保持签名包、发布者信任、插件市场暂不做；不改安全链、插件协议与版本范围。
- 新增 UI 模板回归断言与事实表更新。

## v0.10.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.10.0.md](docs/release-notes-v0.10.0.md)

主题：**壳层自托管（Shell Self-hosted）——向“所有东西都插件化”推进的结构性一步**。签名包/插件市场本轮明确不做。

- 核心页面的元数据从 `navigation.ts` 迁到纯数据贡献表 `shell/core-pages.ts`（6 个核心分组 / 7 个核心页面）；`navigation.ts` 保留 re-export 以兼容既有 API 与单测。
- 新增内置「core-shell 插件」约定 `shell/core-shell.ts`：把视图绑定（`CORE_SHELL_VIEWS` / `resolveCoreShellView`）统一收拢为贡献；`App.vue` 删除本地静态 `views` 表。
- 新增统一组合模型 `shell/compose-shell.ts`（`composeShellNavigation` / `filterShellGroups` / `flattenShellAreas`）：插件页面分组置顶、核心分组顺序稳定、搜索过滤空分组、统一 area 结构。
- `SidebarNav.vue` 改为纯渲染 `filteredGroups`，不再分别硬编码核心循环/插件循环，不再调用 `filterAreas`/`groupedAreas`；核心与插件页面共用选中态、键盘焦点、徽标与搜索路径。
- 插件页面的 route、生命周期（禁用/卸载自动移除）、主内容区 sandbox iframe、AI 工坊提示词与 v0.9.0 保持一致；签名包、发布者信任、插件市场按要求暂不做。
- 新增 `tests/shell-composition.test.ts`（核心贡献完整性、插件分组置顶、搜索过滤）与模板完整性断言；SDK 基线随 0.10.0 重新生成。
- 文档：新增 `docs/release-notes-v0.10.0.md`；README/导师简报/proposal alignment（新增 D9）更新到 0.10.0。

## v0.9.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.9.0.md](docs/release-notes-v0.9.0.md) · 提示词说明：[docs/ai-prompts.md](docs/ai-prompts.md)

主题：**宿主左侧边栏的一等插件页面扩展点**（修复“插件化只到业务逻辑、外壳仍静态硬编码”的架构缺口）。

- 宿主左侧新增独立「插件页面」分组：v2 插件包声明 `manifest.client = { mode: "page", entry: "client/index.html" }` 后，启用即自动挂载入口（标题取 `manifest.name`）；运行时 `contributes.pages[]` 也可贡献多个入口（标题取 `page.title`）。
- 新增 `plugin-nav.ts` 路由与贡献模型：`plugin-page/<encoded-pluginId>[/<encoded-pageId>]`，支持 hash 深链接、返回/前进与页面标题；纯函数回归覆盖非法路径/编码。
- 新增 `PluginPageView.vue`：在主内容区以 `sandbox="allow-scripts"` iframe 渲染插件页面，支持 `cordclean/plugin-page` postMessage bridge；禁用/卸载插件后入口自动移除，停留路由展示可恢复提示。
- `App.vue` 路由解析支持插件页面；`SidebarNav.vue` 由 `state.plugins + state.uiEntries` 动态构建插件页面分组（置于侧边栏顶部，禁用/卸载同步消失）；核心导航仍不可被插件替换/修改。
- `store.ts` 初始化与 `refreshPlugins` 同步 `ui/contributions`，插件启停/重载后侧边栏与页面状态保持一致。
- 两个 AI 插件提示词同步更新：AI 工坊现在明确指导生成带 `client.mode=page` 的插件以获得宿主侧边栏入口，页面内部可自建多 section 左侧导航；AI 顾问契约版本 3 保持不变。
- E2E 新增临时 v2 插件包安装 → 宿主侧边栏入口出现 → 主内容区 iframe 渲染 → 禁用后入口移除的完整回归；实机截图确认。
- 文档新增/更新 `docs/release-notes-v0.9.0.md`、`docs/ai-prompts.md`、`docs/plugin-package-v2.md`、proposal alignment 与 README。

## v0.8.1 — 2026-12-14

> 发布说明：[docs/release-notes-v0.8.1.md](docs/release-notes-v0.8.1.md) · 提示词说明：[docs/ai-prompts.md](docs/ai-prompts.md)

- AI 清理顾问提示词契约升级到版本 3：明确只提供分析与建议，不得声称已扫描/已删除/已修复/已清理；补充自定义提示词只能影响关注点与风格，不能改变证据标准、风险等级与 JSON 契约。
- AI 插件工坊提示词新增“宿主左侧主导航边界”：插件不能注册/修改/注入宿主主侧边栏；需要左侧边栏或多页面导航时，在独立插件页面 `client/index.html` 内实现页面级左侧导航。
- 工坊工程规划阶段同步使用自定义补充提示词，并提示 `ui=page` 的页面级导航方案；`WORKSHOP_PACKAGE_CONTRACT` 与 widget profile 指引同步更新。
- AI 清理顾问「接口设置」新增“自定义补充提示词”输入框（最多 20,000 字符、清空按钮），保存到 `plugins.ai.config.systemPrompt` 并热重载生效。
- AI 插件工坊设置抽屉升级“自定义补充提示词”为 4 行输入、字数限制与清空按钮；保存后同时作用于工程规划与代码生成。
- 扫描结果分组/明细/样例/受保护项的“查看明细 / 详情 / 打开位置”按钮统一为软按钮样式：圆角边框、主操作浅色高亮、悬停与箭头动效；修复样式丢失导致裸文字按钮显得零碎的问题。
- 新增 `docs/ai-prompts.md`，说明两个 AI 插件的提示词分层、手动编辑方式和安全边界；新增提示词/UI 回归断言。

## v0.8.0 — 2026-12-14

> 发布说明：[docs/release-notes-v0.8.0.md](docs/release-notes-v0.8.0.md)

本版主题：**可信清理深化**。分析范围与清理辖区分权、删除授权消费记录跨重启持久化，并持续打磨设置/扫描/概览页交互与回归。

### 可信清理与扩展性

- **分析 / 清理分权（D2）**：`analysis` 新增 `readOnlyRoots`；AI 建议的扫描根只写入只读分析范围，绝不授予清理权限；`large-files`、`duplicates`、`empty-dirs` 扫描只读根但不声明清理辖区，清理时由路径策略拒绝；范围较大的目录禁止由 AI 建议加入。
- **删除授权持久化账本（D1）**：`compensate.consume()` 将一次性票据消费记录 `fsync` 到 `dataDir/audit/ticket-consumed.jsonl`；进程重启后同一票据仍被拒绝重放；账本损坏或不可写时 fail-closed。
- 设置页「扫描范围」显示手动扫描根与只读分析根两组，并解释清理授权差异；移除只读根即时生效。
- 新增 `ticket-ledger` / `analysis-root-separation` 回归测试并同步 SDK 生成基线（0.8.0）。

### 界面与交互

- 修复扫描与清理页拆分后任务卡片样式丢失导致的文字重叠/规则重复。
- 退出确认按空闲/扫描中/清理中生成文案与按钮，空闲不再警告“扫描或清理会被中断”；修复全局样式把 420px 紧凑确认框撑满窗口的问题。
- 修复系统体检与维护卡片因内置任务 `pluginId='builtin'` 被误过滤而全部显示 0 可用任务、按钮不可点的问题。
- AI 清理顾问/工坊界面移除“模型来源：内置目录 / 内置兜底列表 / 内置候选”等内部兜底提示；接口获取失败时改为提示重试或手动输入模型名。
- 发布前清理本地旧凭据备份：旧 API Key 字段已清空；仓库与 Git 历史只保留明显的测试占位值，不含真实密钥。
- 新增 `health-workflow` / `quit-confirmation` / AI 模型来源文案回归测试；详见 [界面反馈修复记录](docs/verification/ui-feedback-fixes-2026-12-14.md)。

## v0.7.1 — 2026-12-13

> 发布说明：[docs/release-notes-v0.7.1.md](docs/release-notes-v0.7.1.md)

本版为第49轮工程加固补丁：内置插件清单自动生成、故障注入框架、SDK 覆盖扩展与大型模块首批渐进拆分；不新增清理任务、不修改插件协议和用户数据结构。

## 第四十九轮：工程可维护性与故障韧性加固

- 内置插件清单改由显式信任清单 + 生成器产出，新增 `pnpm plugins:generate` / `pnpm plugins:check` 与 CI 版本一致性门禁；目录扫描只报未登记项，不自动注册/执行。
- 新增系统级故障注入测试框架，覆盖清理崩溃、隔离区写入失败、磁盘不足、插件死循环/崩溃、票据重放、配置损坏、安装中断、文件替换、权限异常十类场景。
- SDK 白名单扩展到 45 个公开类型，覆盖路径策略、执行器、补偿/恢复、隔离区、插件生命周期/安装、事件/UI、错误码和 Windows 原生能力；修复 SDK 声明文件相对导入与字符串联合合成字段的确定性问题。
- 开始渐进拆分大型模块：`ai/service.ts` 拆出 `response.ts` / `draft.ts`，`AiWorkshopView.vue` 抽出 `AiWorkshopContextCard.vue`；原公共 API 保持 re-export。
- 详见 [docs/engineering-hardening-round49.md](docs/engineering-hardening-round49.md)。

## v0.7.0 — 2026-12-13

> 发布说明：[docs/release-notes-v0.7.0.md](docs/release-notes-v0.7.0.md)

本版汇总第43–48轮：扫描覆盖与完整性证据、Windows 平台集成测试、AI 工坊项目上下文，以及第48轮 SDK 工程上下文系统；同时包含实机清理链修复。

## v0.6.17 — 2026-12-12

- 移植质量强化第二轮：Restart Manager 文件句柄查询、目录票据冻结子项授权、AI 输入/输出预算与工坊 v2 多文件包。
- 保留 v0.6.16 的删除安全修复与规则库 395 条。
- 详细说明：[docs/release-notes-v0.6.17.md](docs/release-notes-v0.6.17.md)。

## v0.6.16 — 2026-12-12

- 规则库参考 PC-Cleaner v0.9.19 扩充到 37 类 / 395 条。
- 隔离区清单损坏/截断 fail-closed；skipIfInUse 三态与执行前复核；AI 规则评估加固。
- 详细说明：[docs/release-notes-v0.6.16.md](docs/release-notes-v0.6.16.md)。

## 第四十八轮：源码依据的 SDK 工程上下文系统

- 新增 TypeScript Compiler API/TypeChecker SDK 生成器：显式公共 API 白名单、类型闭包声明、JSON Schema、知识分块、源码哈希、项目基线与生成元数据；产物排序/序列化确定，时间戳只进入 meta。
- 新增 `pnpm sdk:generate` / `pnpm sdk:check`；CI 增加生成物漂移检查和 `pnpm test:sdk` 专项门禁，检查不自动改写产物。
- 首批提取 `TaskScanContext`、`ScanCoverage`、`ScanCompleteness`，并把扫描安全语义放入独立人工维护的 `sdk-manual-safety.ts`，与机器生成事实分层。
- 新增六类基线差异比较（类型/RPC/Manifest/权限/执行契约/知识索引）及低/中/高风险分级；删除、签名不兼容、权限扩大和执行契约变化必须人工审核。
- 新增五态工程上下文检查：complete / partial / stale / conflict / insufficient，保留完整问题列表、受限范围和 fail-closed 规则。
- AI 插件工坊在计划生成、代码生成、计划回传和定点修复入口强制检查上下文；新增 RPC `ai/workshop/context-check` 与界面状态卡，人工审批、API Key、安装校验和宿主复核继续保留。
- 扩展到 `CleanItem`、`TaskDefinition`、`TaskDescriptor`、`PluginManifest`、`PluginPermissions`、`PluginUiContributions`、`ApiMap`（82 个 RPC）等契约。
- 新增生成器/基线/五态/工坊闸门/绕过防护回归测试。详见 `docs/sdk-implementation-round48.md`。

## 第四十七轮：Windows 扫描安全集成测试

- 新增 Windows 平台集成测试：当前用户 SID、PowerShell UTF-8 中文输出、计划任务只读查询、HKCU-only 注册表探测及临时目录 ACL 拒绝访问。
- ACL 测试同时验证原始 `readdir()`、公共 `walk()` 和 `folderSize()` 能报告权限错误，并在恢复 ACL 后确认哨兵文件仍然存在。
- 原生文件安全测试补充真实独占句柄占用与 NTFS junction 父链拒绝；既有文件 ID/体积快照和多硬链接拒绝测试继续保留。
- 增加 `pnpm test:windows` 专项命令，并在 Windows CI 类型检查后、全量 Vitest 前增加平台安全门禁。
- 当前交付环境未安装依赖，Vitest、完整类型检查和 Windows 实机测试仍需在依赖完整的 Windows CI 上执行；详见 `docs/windows-integration-round47.md`。

## 第四十七轮前置：AI 插件工坊项目上下文同步

- 工坊工程上下文升级为 Schema v4，动态提供当前运行时插件的非敏感元数据（ID/名称/分类/来源/版本/状态/启用状态/任务数），不发送插件配置、路径、权限秘密或错误堆栈。
- 新增扫描覆盖共享契约知识片段，覆盖 TaskScanContext、ScanCoverage、ScanCompleteness、getScanCompleteness 及根目录状态语义。
- 工程计划与代码生成提示词同步 round46 项目基线，明确覆盖报告是插件自报证据、原生插件/Worker 不是安全沙箱，以及 Windows 实机/全量测试仍待验证。
- 清理插件生成规则要求逐根登记状态、显式报告排除和缺口，不得吞错或将未完成根标记为 scanned。
- 新增上下文脱敏、扫描知识检索和提示词回归测试。详见 `docs/ai-workshop-project-context-round47.md`。

## 第四十六轮：扫描覆盖体系全链路验证与安全回归

- 完整性读取器不再单独信任 `completeness.status`，交叉核验任务状态/数量、任务级与汇总错误、取消、截断及覆盖计数。
- 新格式报告声明完整时必须携带可对账的覆盖证据；状态明细与汇总不一致、任务数不一致或错误计数矛盾时 fail-closed。
- 内核与外部插件 Worker 的根状态采用单调缺口规则：最终 incomplete/inaccessible/unsupported 不会被后续 scanned/excluded 冲掉；新增显式 `phase='progress'` 过程态，避免依赖 reason 文本判断扫描是否仍在进行。
- 定时自动清理统一使用完整性读取器，避免直接信任报告状态字段。
- 历史扫描快照创建和比较时重新核验任务与覆盖证据；旧快照缺少覆盖证据时不作为权威完整结果比较。
- 新增完整性矛盾、根状态单调性、外部 Worker 和历史快照回归测试。详见 `docs/scan-coverage-regression-round46.md`。

## 第四十五轮：剩余非 AI 插件扫描覆盖证据接入

- 规则包、应用残留、注册表、启动项、失效快捷方式和回收站接入统一扫描根/排除/不完整证据。
- 规则模板无法展开、枚举/读取上限、解析失败、注册表回退缺少逐根证明、计划任务截断和 SID 无法确认均不再静默视为完整。
- 应用残留路径探测改为 `exists / missing / unknown` 三态；权限或 IO 错误不再误判为残留。
- 内核与外部插件 Worker 保持覆盖缺口单调性，避免同一路径后续成功报告掩盖先前失败；不可访问根保留独立状态。
- 公共遍历器逐文件 `lstat` 失败不再静默吞掉；目录体积统计把深度/条目限制纳入 `truncated`，并修正恰好达到上限时的误截断。
- 规则包扫描根改用 `lstat` 进行三态检查；回收站 `$R` 目录体积统计的错误与遍历限制纳入覆盖报告。
- 新增快捷方式缺失根和应用残留未知路径探测测试。详见 `docs/scan-coverage-round45.md`。


## 第四十三轮：统一扫描完整性契约（第一阶段）

- 新增统一扫描完整性状态与任务覆盖统计；任务调用 `addError()` 后标记为 `partial`，不再错误显示为 `ok`。
- 错误总数与最多保留 200 条的错误明细分离，避免错误明细达到上限后低估扫描问题。
- 定时自动清理优先消费统一完整性契约；旧版报告缺少关键字段时采用 fail-closed 兼容判断。
- 扫描结果页显示完整性状态、原因和真实错误总数。
- 新增完整性契约测试与改造边界文档。当前契约证明任务执行状态，不等同于所有插件扫描根目录已穷尽；逐插件覆盖根/主动排除报告仍需后续接入。详见 `docs/scan-completeness-round43.md`。

## 第四十二轮：非 AI 插件整体审视与定时清理安全加固

- 审查规则库、定时扫描、失效快捷方式、回收站、大文件、重复文件、空目录、应用残留、启动项和注册表问题十个非 AI 插件，并整理后续产品级缺口与优先级。
- 定时自动清理授权指纹扩展为绑定规则内容、任务描述/风险/目标、所属插件版本与插件配置；插件配置仅参与本地哈希，不进入日志或事件。
- 定时自动清理遇到扫描错误、结果截断、取消或任务未成功时 fail-closed，阻止清理部分扫描结果。
- 修正定时扫描插件清单描述，并在 UI 通知中明确区分扫描不完整导致的自动清理拦截。
- 新增授权指纹变化与不完整扫描阻断测试。详见 `docs/plugin-system-review-round42.md`。

## 第四十轮：双 AI 插件并行加固

- AI 清理顾问：模型建议标题、理由、任务标识和目标文本增加展示层凭据/本地路径脱敏；路径型目标不再直接展示。
- AI 插件工坊：静态 API 扫描屏蔽注释与普通字符串；导入提取剔除单行/块注释并保留模块字符串，降低注释示例导致的误报。
- 明确模板字符串采取保守扫描，且当前仍非完整 AST；静态检查不执行插件、不构成沙箱或安全认证。
- 新增两组测试与双插件加固说明。详见 `docs/ai-dual-track-hardening-round40.md`。


### Added
- AI 插件工坊增加本地静态安全检查报告：检查包内路径、重复文件、入口存在性、文件数量/大小、外部依赖声明、Node 内置模块及动态代码/文件系统/子进程/网络等敏感 API，并提供文件与行号证据。
- 静态报告明确区分阻断项与人工审查警告，且标明只做静态检查、不执行插件代码，不构成沙箱或运行时安全认证。

### Notes
- CodeMirror 6 暂不直接加入依赖：当前工作区无已安装依赖且 lockfile 未做受控更新，本轮先避免引入不完整依赖锁；现有编辑能力保持不变，编辑器适配层与正式编辑器接入留待依赖可验证时推进。

## 第三十七轮：AI 插件工坊 IDE 工作区

- 文件侧栏新增路径/内容搜索；当前文件 Diff 增加双栏与统一视图切换，并显示左右行号。
- 增加文件级恢复：修改文件恢复到当前审阅基线、新增文件移除、已删除文件逐项恢复；所有变更都会使旧校验失效并触发重新校验。
- 新增纯函数与测试，搜索仅作用于当前工作区，不执行插件代码。
- 明确当前编辑器仍为 textarea；未引入不安全的宿主进程插件执行器。真实隔离测试工作区留待后续独立进程与 OS 隔离方案。
- 详见 [第三十七轮 IDE 工作区改造](docs/ai-workshop-ide-workspace-round37.md)。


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

## 2026-12-13 — 第三十六轮：AI 插件工坊计划审阅工作区

- 新增独立 `ai/workshop/plan` RPC：工程计划生成与代码生成拆分，用户可在生成代码前查看并放弃计划。
- `ai/workshop/draft` 支持接收用户批准的计划；宿主重新校验传回计划，未提供计划的旧调用仍兼容自动规划。
- AI 插件工坊新增工程计划审阅对话框，展示插件类型、宿主服务、权限、依赖、文件树、扫描范围、风险和测试计划。
- 在现有文件级 Diff 基础上，增加 Manifest 服务/网络/子进程权限及依赖变更摘要。
- 新增第三十六轮技术文档，明确计划批准不等于安装授权，原生插件仍非沙箱。

## 2026-12-13 · 第三十九轮

- AI 清理顾问：新增宿主评估结果映射，AI 对单条规则漏答、受保护候选及非 safe 规则均 fail-closed，不再把漏答转换为默认勾选；整体请求异常仍遵循宿主既有启发式回退策略。
- AI 插件工坊：静态检查新增包内相对导入解析，识别缺失模块与越出插件目录的相对导入；报告仍明确标注 static-only，不执行插件代码。
- 修正 AI 插件工坊清单描述：两插件配置隔离，共享接口适配与模型能力；不再错误暗示复用同一 API 连接。

## 第四十一轮：双 AI 插件的输出边界与工程依赖图

- AI 清理顾问：将模型摘要、观察、根目录建议理由、选择理由和思维链纳入统一展示脱敏；补充 API 凭据字段与 URL token 参数识别，并限制脱敏函数最大输出长度。
- AI 插件工坊：在现有相对导入检查上建立入口可达模块图，提示未从 manifest.entry 静态导入链路到达的源码模块；该提示为信息级，不将合法动态加载误判为阻断。
- 新增脱敏和模块可达性测试；检查仍然是静态分析，不执行插件代码。

## 第四十四轮：扫描根目录与覆盖率证据

- 新增扫描覆盖契约，记录声明根目录、已扫描/不可访问/排除/不支持/未完成状态，以及主动排除样本与不完整原因。
- 扩展 TaskScanContext：插件可报告根目录状态、主动排除范围和无法自动发现的覆盖缺口。
- 清理引擎为未显式报告的声明根目录保留“未确认”状态，并将覆盖缺口纳入扫描完整性判断；未知范围不会默认为完整。
- 目录遍历器新增 onSkip 证据回调，明确报告符号链接跳过、深度限制和条目上限。
- 大文件、重复文件、空目录插件接入根目录状态与排除/限制报告。
- 扫描结果页展示根目录覆盖统计和主动排除样本。
- 新增覆盖缺口与主动排除语义测试。
- 外部插件 Worker 扫描结果改为结构化覆盖回传，宿主接收错误、根目录、排除与未完成证据；保留旧 `scan()` 数组调用兼容接口。
