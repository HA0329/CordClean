# 验证记录：v0.35.0 电脑信息 2.0 实时仪表盘

> 日期：2026-12-21 · 版本：0.35.0 · 插件：`system-info` 2.0.0 · 范围：实时运行时长/分层采样、info dashboard 契约、UiSlotOutlet 刷新调度、概览通栏布局、AI 提示词/知识同步；无新 RPC/权限/worker，无清理/沙箱行为改动。

## 1. 变更核对

- **共享契约** `packages/shared/src/plugin-api.ts`：`UiInfoTone`、`UiInfoUptime`、`UiInfoMetric`、`UiInfoDisk`、`UiInfoGroup`、`UiInfoDashboard`；`UiInfoCardValue` 新增可选 `dashboard?`、`updatedAt?`；`rows` 不变（≤24 行）。`UI_SLOT_NAMES` 仍 4、`UiCardContribution.type` 仍 5、RPC 仍 84。
- **插件** `packages/plugins/system-info/src/{index,cpu,hardware,network}.ts`：版本 2.0.0；`refreshMs: 2000`；`CpuUsageTracker` 总体/每核时间差分 + 最多 24 趋势；`probeHardware` 固定 PowerShell/CIM 查询（8s 超时、5 分钟成功缓存、10s 失败重试、后台填充）；`collectNetworkSummary`；`buildSystemInfoValue` 同时产出 `rows`、`dashboard`、`updatedAt`。
- **UI**：`UiSlotOutlet.vue` 引入 `ui-info-model.ts` 校验、`UiInfoDashboard.vue` 展示；增加 1 秒时钟、隐藏暂停/可见恢复、in-flight 防重、reloadSeq、失败保留旧值；`UiInfoDashboard.vue` 展示运行 Hero、KPI/进度条/趋势、磁盘条、四组档案、note；`OverviewView.vue` 改为 `overview.system` 通栏优先 + 磁盘卡通栏，轻量采样 2 秒；`utils/live-time.ts` 抽离走时与时间格式。
- **AI/文档**：`ai/src/draft.ts`、`ai-workshop/src/contract.ts`、`shared/src/ai-workshop.ts` 提示词/知识同步 info dashboard；README、architecture §15.3/§15.5、current-baseline §0/§1/§30、plugin-authoring §10.3、ui-design-system、ui-navigation、generic-plugin-framework、plugin-organization-evaluation、plugin-package-v2、known-issues、test-plan、ai-plugins-overview、ai-prompts 与本记录、`release-notes-v0.35.0.md`、CHANGELOG 更新。

## 2. 自动化测试

| 测试 | 结果 | 覆盖 |
|---|---|---|
| `tests/system-info-plugin.test.ts` | 2/2 | 默认启用 in-process widget、`overview.system`+`info`、`refreshMs=2000`、版本 2.0.0；resolver 的 rows 兼容标签与 dashboard（uptime 锚点、3 指标、磁盘、四组、note）；2.2s 后 uptime/updatedAt 递增、趋势新增采样；Windows 轮询等待硬件档案（显卡、缓存/频率、核/线程）；禁用撤回、重启用恢复 |
| `tests/system-info-telemetry.test.ts` | 6/6 | CPU 总体/每核 50%/10%/30% 合成差值；趋势上限 3 与首轮开机均值回退；计数器回退/空 CPU 不产生 NaN；硬件 JSON 归一化/去重/电池/中文 BOM/非法 JSON 降级；非虚拟 IPv4 优先、忽略回环/APIPA/内部地址 |
| `tests/ui-info.test.ts` | 7/7 | `liveUptimeSeconds` 含时钟回拨；`splitUptime` 天+HH:mm:ss；时钟/日期格式容错；rows 过滤/截断 24；dashboard 合法解析；百分比/容量夹紧、未知 tone 丢弃、数量/趋势截断；缺 uptime/metrics 回退 rows、无效输入不抛错 |
| `tests/ui-components.test.ts` | 8/8 | 原有包装器契约 + info dashboard 静态检查（asInfoRows 迁至 model、UiInfoDashboardView 引用、visibilitychange、1s 时钟、role=timer、role=meter、sys-spark） |
| 全量 Vitest | **157 文件通过；1283 passed / 5 skipped（1288 executed）** | 首轮曾因并行高负载下硬件探测 4s 超时导致 1 个断言失败；改为 8s 超时 + 失败 10s 重试 + 测试轮询至 15s 后，隔离与全量重跑通过（`.run/v035-full-test.log`）；facts 另计生成器测试 `sdk-generator` 1 文件 4 用例，得到 158 文件 / 1292 用例 |
| SDK/verify | **4 文件 24 用例通过** | `pnpm verify:checks`：facts 13 插件/38 任务/84 RPC/158 文件/1292 用例/395 规则；docs/docs:sync/sdk/plugins/product baseline/ui:layout 全部通过 |

## 3. 类型检查与构建

- `pnpm typecheck`：通过（`tsc -p tsconfig.json --noEmit`）。
- `pnpm typecheck:ui`：通过（`vue-tsc -p tsconfig.ui.json --noEmit`）。
- `pnpm build:ui`：通过，Vite 7.3.7 转换 1780 modules，输出 CSS 505.05 kB / JS 1504.02 kB。
- `pnpm build:desktop`：通过，os-sandbox 编译、12 个 worker 打包、`apps/desktop/dist/main.mjs` 2.5 MB、preload、workshop-runtime-child 1.6 MB。
- `pnpm version:bump 0.35.0`：facts 158 文件/1292 用例、SDK 5 个产物/45 知识分块/84 RPC、12 worker 与 115 处文档标记/16 文档同步；`system-info` 包版本 2.0.0。

## 4. 实机（Electron + CDP）

`node scripts/e2e-ui.mjs`（独立临时数据目录；真实 Electron 38）：

- 输出 `✓ 概览电脑信息插件 2.0：实时走时 0天06:43:21 → 0天06:43:23 · 每 2 秒自动采样 · 更新于 23:57:25`；证明运行时长在两次读取间增加 2 秒、同步文案随采样更新。
- 概览文本包含「实时运行时长 / CPU 使用率 / 内存使用率 / 系统盘 C: / 硬件档案 / 显卡 / 网络连接 / 主机运行时」；硬件档案加载到「6 核 12 线程」「NVIDIA GeForce RTX 3060」。
- 7 个核心页面渲染、退出确认、外部 os-sandbox widget、插件本地化/详情 R28、plugins.header slot、禁用移除、工程上下文 0.35.0、扫描全链路（46 项推荐、100 条明细/页）、主题切换、侧栏折叠/搜索/快捷键全部通过，无 JS 异常；插件卡片计数 14（13 内置 + 1 外部演示）。
- 截图更新：`docs/screenshots/ui-overview.png`（1304）、`ui-overview-mid.png`（960）、`ui-overview-narrow.png` / `ui-overview-narrow-dark.png`（600 亮/暗）；以及 E2E 自动更新的其他页面截图。

`CORDCLEAN_E2E_HIDDEN=1 node scripts/e2e-layout-audit.mjs --shots .run/layout-audit-v035-final`：

- 35 个页面状态（7 页 × 亮/暗 × 1304/960/600）+ 宽/窄弹窗全部通过；无横向溢出、卡片 R20、弹窗 R28；新通栏仪表盘与窄屏三列 KPI 无越界；截图目视确认亮/暗、960、600 布局。

## 5. 未做/边界

- 未重新在线调用真实模型：本轮只同步 AI 提示词/知识并跑 mocked/契约测试，不宣称外部生成插件已经实机验证；运行时测试器只检查 info 的 rows 基础结构，dashboard 由专门 UI 模型测试覆盖。
- 未采集温度、风扇、实时 GPU 利用率、磁盘介质/健康状态；Windows 硬件档案依赖系统自带 Windows PowerShell/CIM（不可用/超时则静默降级）；首帧后台探测，因此在极快截图场景可能先显示系统指标，下一轮（约 2 秒内）补齐硬件。
- CPU/内存/磁盘为 2 秒轮询；运行时长由本地时钟每秒推演；隐藏页面不轮询，切回立即补采。时钟回拨时 uptime 不倒退（按 0 增量处理）。
- 本轮未做真实 Windows 之外平台的硬件/CIM 文案验证（非 Windows 自动跳过硬件档案）；未做像素基线/高对比度测试。
