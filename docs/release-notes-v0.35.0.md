# CordClean v0.35.0 发布说明

> 发布日期：2026-12-21 · 主题：**电脑信息插件 2.0：从静态键值快照升级为实时电脑仪表盘**。`system-info` 升级到 2.0.0，保留原 `overview.system` + `type:"info"` 契约与 `rows` 兼容形状，新增可选受控 `dashboard`；修复数据陈旧与运行时长不走时问题；`UiSlotOutlet` 刷新/可见性/并发调度加固；概览布局调整。无新增 RPC（仍 **84**）、无新增权限或清理/沙箱边界变化；内置插件仍 **13（12 worker + 1 in-process）**、默认启用 **9**、清理任务 **38**、规则 **395**。

## 一、为什么改

v0.34.0 的「电脑信息」插件虽然拆成了独立插件，但仍是 15 秒刷新一次的键值快照：运行时长只在重新取数时变化；没有趋势/进度条；硬件信息只有逻辑核心数；`overview.system` 与磁盘卡并排在窄卡片内，960px 窗口尤其拥挤，超长字段频繁换行。

本次把 `system-info` 升级为 2.0：**运行时长每秒本地走时，CPU/内存/磁盘每 2 秒采样，硬件档案缓存 5 分钟**；页面变成一眼可读的仪表盘，同时补齐 CPU 各线程负载、缓存/频率、GPU、主板/机型、网络与主机进程信息。

## 二、变更内容

### 1. 秒级运行时长与分层刷新

- 插件输出 uptime 锚点 `{ seconds, collectedAt, bootAt }`；`UiInfoDashboard.vue` 用本地时钟每秒按 `uptime + elapsed` 推演，不额外请求宿主。采样后再校准，系统休眠/时钟回拨不会显示负数。
- resolver `refreshMs` 从 `15000` 改为 `2000`：CPU 使用率（`os.cpus()` 相邻时间片差值，总体 + 各线程）、内存占用、各磁盘 `statfs` 容量随每轮刷新；硬件档案只读探测走 5 分钟缓存。
- Hero 区域展示 `实时运行时长`（天 + `HH:mm:ss`）、`开机于 YYYY-MM-DD HH:mm:ss`、`每 2 秒自动采样 · 更新于 HH:mm:ss`；CPU/内存保留最多 24 次趋势柱，鼠标/读屏可用 `aria-label` 获取指标与磁盘进度。
- `UiSlotOutlet`：1 秒本地时钟只在组件挂载期间运行；页面隐藏暂停轮询、切回前台立即重新拉取并刷新；同卡 in-flight 去重；`reloadSeq` 防过期响应覆盖；成功后清除错误，失败保留上次数据并显示“读取失败，保留上次数据并在下次刷新时重试”。

### 2. 更强的数据与受控仪表盘契约

- 共享 `UiInfoCardValue` 新增可选 `dashboard` 与 `updatedAt`：
  - `uptime: { seconds, collectedAt, bootAt? }`
  - `metrics: [{ id, label, value, hint?, percent?, tone?, trend? }]`
  - `disks?: [{ mount, total, used, free, percent, system? }]`
  - `groups?: [{ title, rows }]`、`note?`
- 新增 `UiInfoUptime`、`UiInfoMetric`、`UiInfoDisk`、`UiInfoGroup`、`UiInfoTone` 等类型；`rows` 仍为旧式键值网格（≤24 行），未提供或 `dashboard` 不合法时自动回退。
- `UiInfoDashboard.vue` + `ui-info-model.ts`：解析器限制 ≤4 指标、≤24 个趋势点、≤8 个磁盘、≤4 个分组×8 行，长度上限、有限数值、百分比夹紧 0–100、tone 白名单；不注入 HTML/CSS/脚本，全部颜色/圆角/间距/动效使用语义 token，支持亮暗与 `prefers-reduced-motion`。
- 展示结构：实时运行 Hero；3 个 KPI（CPU 使用率、内存使用率、系统盘占用）配细进度条/趋势柱；磁盘容量条（系统盘标记）；「操作系统 / 硬件档案 / 网络连接 / 主机运行时」四组档案；底部采样说明。

### 3. `system-info` 2.0.0 数据源

- CPU：新增 `CpuUsageTracker`（相邻 `os.cpus()` 总体/每核时间差，首次/异常回退开机以来均值）；趋势上限 24；各线程百分比在「各线程负载」展示。
- 内存：每轮实时计算已用/可用/占用率；磁盘：每轮 `ctx.system.live()` 的 `statfs`，系统盘优先并支持多盘。
- Windows 硬件档案：固定、无用户输入的只读 PowerShell/CIM 命令（8 秒超时、`windowsHide`、64 KiB 输出上限、缺失/失败静默降级），后台填充且不阻塞首帧；获取物理核心/线程、最大频率、L2/L3、GPU、主板/机型与电池，成功缓存 5 分钟、失败 10 秒后重试。非 Windows 平台跳过。
- 网络：`os.networkInterfaces()` 选择非虚拟 IPv4、统计活跃接口（不联网、不执行命令）；运行时：Node/Electron/Chromium/V8、PID、常驻内存与数据目录。
- 主机运行时只读 `ctx.system.info()/live()`、Node `os`/`process` 与上述固定只读 CIM 查询；不清理、不联网、不写文件；禁用/重载/卸载随 Cordis fiber 自动撤回，不新增 worker 产物。

### 4. 概览布局与视觉

- `overview.system` 移到概览统计卡下方并占满整行；磁盘卡随后通栏，`system-info` 禁用时磁盘卡自然保留（`:only-child` 规则保留）。不再使用固定双列把高仪表盘压在窄列中。
- 旧式 `info rows` 网格保持原样（≤980px 单列），新增仪表盘 KPI 在 600px 视口仍三列等宽，分组在窄宽度自动降为 2 列/1 列；已更新 `ui-overview.png`、`ui-overview-mid.png`、`ui-overview-narrow.png`、`ui-overview-narrow-dark.png` 等截图。
- 概览宿主侧内存/磁盘轻量采样从 5 秒改为 2 秒，磁盘卡标题更新为“每 2 秒自动采样”，`overview-model.ts` 的 `liveUptimeSeconds` 抽到 `utils/live-time.ts` 并保留原导出路径。

### 5. 契约、提示词与文档

- `PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`WORKSHOP_KNOWLEDGE.plugin-ui-slots`、`buildWorkshopProfilePrompt`、`buildPluginProjectBrief` 补充 info 可选 `dashboard` 说明；规划上下文 completed 更新 `system-info` 2.0 事实。AI 清理顾问契约仍 v5、工坊上下文 schema 常量仍 6。
- 更新 README、`docs/architecture.md` §15.3/§15.5、`docs/current-baseline.md` §0/§1/§30、`docs/plugin-authoring.md` §10.3、`docs/ui-design-system.md`、`docs/ui-navigation.md`、`docs/generic-plugin-framework.md`、`docs/plugin-organization-evaluation.md`、`docs/plugin-package-v2.md`、`docs/known-issues.md`、`docs/test-plan.md`、`docs/ai-plugins-overview.md`、`docs/ai-prompts.md` 及对应验证记录。
- 内置清单/版本：`system-info` 2.0.0；`pnpm plugins:generate` 重生成内置 manifest 与 12 个 worker（内容哈希变化来自共享版本/提示词注入，无行为改动），`pnpm sdk:generate` 更新共享契约知识。

## 三、验证结果

- 全量 Vitest：**157 个测试文件通过；1283 passed / 5 skipped（1288 executed）**；facts 口径另含被全量套件排除的生成器测试 `sdk-generator` 1 文件 4 用例 → **158 文件 / 1292 用例**；13 插件 / 9 默认启用 / 38 任务 / 84 RPC / 395 规则。
- 新增/扩充测试：`tests/system-info-plugin.test.ts`（2，实时锚点/趋势/磁盘/分组/硬件/禁用撤回/重启用）、`tests/system-info-telemetry.test.ts`（6：CPU 差值/趋势上限/回退、硬件 JSON 解析、网络摘要）、`tests/ui-info.test.ts`（7：走时/拆分/时间格式、rows/dashboard 校验与回退）；`tests/ui-components.test.ts` 更新静态契约；SDK 4 文件 24 用例通过。
- `pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`（facts/docs/docs:sync/sdk/test:sdk/plugins/product baseline/ui:layout）全部通过。
- `pnpm build:ui`（1780 modules）与 `pnpm build:desktop`（main 2.5 MB、preload、workshop runtime child）通过。
- `node scripts/e2e-ui.mjs` 通过：7 页面渲染正常、14 个插件卡、工程上下文 0.35.0、无 JS 异常；实测概览运行时长 `0天06:43:21 → 0天06:43:23`，同步文案 `每 2 秒自动采样 · 更新于 23:57:25` 发生变化，且硬件档案（6 核 12 线程、RTX 3060）加载成功。
- `CORDCLEAN_E2E_HIDDEN=1 node scripts/e2e-layout-audit.mjs` 通过：35 个页面状态（7 页 × 亮/暗 × 1304/960/600）+ 宽/窄弹窗，无横向溢出、卡片 R20、弹窗 R28；新通栏布局与窄屏三列 KPI 目视确认。
- 验证证据与命令见 [docs/verification/system-info-2-overview-2026-12-21.md](verification/system-info-2-overview-2026-12-21.md)。

## 四、兼容性与已知边界

- `type:"info"` 的 `rows` 数据仍完全兼容；现有只提供 `rows` 的插件、旧 `overviewCards` 与 `ui-slots` 校验/API 不变。`dashboard` 是新增可选字段，非法/缺失自动回退。
- 无新 RPC、无新权限、无新 worker、无清理/沙箱边界改动；`system-info` 仍是可信 in-process widget（不是 worker/OS 沙箱）。Windows 硬件探测通过固定只读 PowerShell/CIM 命令读取，无用户输入；首帧不等待硬件，完成后下一轮自动补齐；非 Windows 或探测失败时只展示可用的系统指标/网络/运行时。
- 未采集温度、风扇、实时 GPU 利用率、磁盘介质与健康状态；磁盘容量是 `statfs` 文件系统可用量，不扫描目录占用；数据不是硬件传感器实时流。
- 内存/磁盘/CPU 为 2 秒级轮询，运行时长本地每秒推演；页面隐藏期间不轮询。AI 生成链路本轮只做提示词/知识/契约同步，未重新在线调用真实模型；运行时测试器仍只校验 info 的 `rows` 基础结构，dashboard 表单校验由 `tests/ui-info.test.ts` 覆盖，不宣称外部生成插件已实机验证。
