# CordClean v0.34.0 发布说明

> 发布日期：2026-12-20 · 主题：**概览电脑信息增强，并拆分为独立内置插件 `system-info`**。新增 `overview.system` slot 与 `info` 键值网格渲染器；电脑信息卡从概览内嵌代码迁到可信 in-process widget 插件，可独立启停；信息更丰富且移到统计卡正下方。内置插件 12 → **13**（12 worker + 1 in-process），默认启用 8 → **9**；任务仍 38、RPC 仍 84、规则仍 395。无新权限、无清理/沙箱行为变更。

## 一、为什么改

原概览页的「系统信息」只是内嵌在 `OverviewView.vue` 的一个小卡，位于健康维护中心与插件卡片之后，首屏看不到；内容只有 OS/CPU/核心/主机名/用户/运行时长/Node/数据目录，缺 CPU 使用率、频率、内存明细、启动时间、时区、每磁盘可用量等。用户反馈“电脑信息有些少”，并建议拆为单独插件显示在概览里。v0.34.0 同时做三件事：**信息更丰富、位置更靠前、独立插件可启停**。

## 二、新内置插件 `system-info`（电脑信息）

- 包：`packages/plugins/system-info`（`@cordclean/plugin-system-info`，version 1.0.0），在 `scripts/plugins/builtin-plugins.json` 末尾登记、`runtime: "in-process"`、`defaultEnabled: true`、`category: "system"`；加入 `packages/core/package.json` 依赖与 `bundles/official` 成员（`bundle.json`/`cordis.patch.json` 13 个；locale 描述更新为 13 个插件）。
- 入口 `src/index.ts`：`name='system-info'`、`kind='widget'`、`inject=['ui','system']`；`contributes.slots` 使用 `slot:'overview.system'`、`id:'system-overview'`、`type:'info'`、`resolve:'system-overview'`、`refreshMs:15000`、`order:10`；`apply(ctx)` 用 `ctx.effect` 注册 `ctx.ui.register(name, contributes, kind)` 与 `ctx.ui.resolve(name,'system-overview', ...)`，禁用/重载/卸载自动撤回（Cordis fiber 生命周期）。只读 `ctx.system.info()/live()` 与 Node `os`，不清理、不联网、不写文件；没有 Config/UI 设置。
- 卡片标题「电脑信息」；内容：
  - 操作系统：`os.version()`（如 Windows 11 IoT Enterprise LTSC 2024），提示版本/架构；
  - 处理器：`info.cpuModel`，提示逻辑处理器数与基准频率（`os.cpus()[0].speed`）；
  - CPU 使用率：`os.cpus()` 累计时间聚合，首轮为开机以来均值，后续为 15 秒间隔差分（≥85% 警告色）；
  - 物理内存：已用/总计、占用率、可用；≥80% 警告、≥90% 危险色；
  - 系统启动：由 uptime 推算的本地日期时间 + 已运行时长；
  - 计算机名、当前用户 + 管理员/普通用户（管理员警告色）；
  - 时区 / 区域（`Intl.DateTimeFormat().resolvedOptions()`）；
  - 主机运行时：Node 版本 + Electron 版本或独立 Node 进程；
  - 数据目录（提示可在侧栏底部打开；侧栏入口保留）；
  - 每个固定磁盘：可用/总量 + 已用百分比（≥80% 警告、≥90% 危险色）。

## 三、概览 UI 与 slots 扩展

- **新 slot**：`UI_SLOT_NAMES` 增加 `overview.system`（共 4 个 list slots：`overview.cards`、`overview.banners`、`overview.system`、`plugins.header`）；`UI_SLOT_DEFINITIONS` 增加 `{ name:'overview.system', title:'电脑信息', description:'本机只读快照' }`。
- **新渲染类型**：`UiCardContribution.type` 与校验白名单增加 `info`（共 5 种：`metric/text/list/progress/info`）；新增共享类型 `UiInfoRow { label, value, hint?, tone?: default|good|warn|danger }` 与 `UiInfoCardValue { rows: UiInfoRow[] }`；`normalizeUiSlotContributions` 接受 `info`。
- **`UiSlotOutlet.vue`**：
  - 新增 `asInfoRows()`（最多 24 行；仅接受合法 label/value 字符串/数字；hint/tone 白名单；异常结构安全跳过）与 `ui-slot-info-grid` 两列键值网格；≤980px 单列，≤560px 调整文本宽度；
  - `info` 项不渲染插件名/嵌套边框/背景（`type-info` 占满整行），标题图标按 slot 取 `monitor`（`overview.system`）/`sparkles`（`overview.banners`）/其它 `puzzle`；`overview.system` 右侧显示“本机只读快照”不显示贡献数；fallback 在 resolver 未返回时显示“正在读取电脑信息…”，失败保留“读取失败，将在下次刷新重试”；
  - 原有 `metric/text/list/progress` 与旧 `overviewCards` 渲染、排序、resolve/fallback、定时刷新、禁用撤回保持不变。
- **`OverviewView.vue`**：移除旧内嵌「系统信息」卡及 `.info-grid/.info-row` 样式；新增 `<UiSlotOutlet slot="overview.system" />` 与磁盘卡并列；整块（磁盘 + 电脑信息）移到统计卡正下方，顺序变为：告警 → `overview.banners` → 4 统计卡 → **磁盘/电脑信息（`overview.system`）** → HealthWorkflowCenter → `overview.cards` → 最近清理。`system-info` 禁用时磁盘卡通过 `.overview-main-grid > :only-child { grid-column: 1 / -1 }` 占满整行。旧内嵌卡的「打开数据目录」按钮不再在卡内，但概览错误态/侧栏底部入口保留。
- **`scripts/check-ui-layout.mjs`**：更新响应式回归规则：Overview 检查 `.overview-main-grid > :only-child`，`UiSlotOutlet.vue` 检查 `@media (max-width: 980px)` 与 `.ui-slot-info-grid { grid-template-columns: minmax(0, 1fr)...`；检查页面 9 → 10。

## 四、清单/生成器与 AI 契约同步

- 生成器元数据：`generate-builtin-manifest.ts` 的 `runtimeVersion()`、`scripts/check-product-baseline.mjs` 与 `scripts/check-docs.mjs` 现在同时接受旧 `version: '...'` 与 `export const version = '...'`（新 in-process widget 直接导出）；`system-info/package.json` 添加与 core 一致的 `schemastery ^3.18.0` 声明。
- 内置清单/官方 bundle：13 个内置插件、默认启用 9 个；bundles official 13 成员（`system-info` 默认启用）；`plugins/bundle` 返回 13 个 `pluginIds`，`plugins/bundle` RPC 不变（84）。
- **AI 提示词/知识/工坊同步**：`PLUGIN_SYSTEM_PROMPT` 的 slots 扩为 4 锚点与 5 类型（info 数据形状 `{rows:[{label,value,hint?,tone?}]}`、≤24 行）；`WORKSHOP_PACKAGE_CONTRACT` 8.6、profile/规划 prompt、`buildPluginProjectBrief`、`WORKSHOP_KNOWLEDGE` 的 `plugin-ui-slots`（slot 数动态取 `UI_SLOT_NAMES.length`）、上下文 lifecycle/completed/knownLimits 与 v0.33 知识同步更新；`ai-workshop` 契约测试关键字改为四锚点+info；`ai-hardening` 检查新 prompt 标题/`overview.system`。未改顾问分析契约 v5、工坊上下文 schema 常量 6；无新 RPC。
- 当前文档更新：`README.md`（13 个内置、9 个默认启用、`system-info` 行、4 个 slots、info、bundle 13、架构图/验证）、`docs/current-baseline.md`（头部/§0/§1/§3/§4 + §28）、`docs/ai-plugins-overview.md`、`docs/ai-prompts.md`（v0.34 条目）、`docs/architecture.md`（§15.3/§15.4/§15.5）、`docs/known-issues.md`、`docs/plugin-authoring.md`（10.3）、`docs/plugin-package-v2.md`、`docs/generic-plugin-framework.md`、`docs/ui-navigation.md`、`docs/ui-design-system.md`、`docs/plugin-organization-evaluation.md`、`docs/plugin-usage.md`、`docs/test-plan.md`、`docs/native-worker-runtime.md`、`docs/runtime-capability-guard.md`、`docs/bundle-manifest.md`；新增本文与 [验证记录](verification/system-info-overview-2026-12-20.md)。历史 release notes/verification 保留原口径。

## 五、验证（最终）

- facts：**13 插件 / 38 任务 / 84 RPC / 156 文件 / 1274 用例 / 395 规则**（默认启用 9 个）。
- 定向：`system-info-plugin` **2/2**（默认启用、runtime in-process、`overview.system`+`info` 贡献、resolver 行内容、禁用撤回/重启用恢复）；`ui-slots` **6/6**（含 info/overview.system）、`ui-components` **7/7**（含 info 网格静态契约、旧内嵌卡移除、overview.system 使用）；相关 builtin/plugin/AI 共 121 测试通过（含更新的 manifest 13/9、bundle 13、worker count）。
- 全量 `pnpm exec vitest run`：**155 个测试文件通过；1265 passed / 5 skipped（1270 executed）**（facts 另含 SDK 1 文件 4 用例 → 156 文件/1274 用例）。
- `pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`、`pnpm build` 通过（13 个内置插件校验通过；`plugins:check` 13 内置/12 worker 与源码一致；`ui:layout:check` 10 页）。
- `node scripts/e2e-ui.mjs` 通过：新增“✓ 概览电脑信息插件（system-info）”验证 `overview.system` 含 操作系统/物理内存/CPU 使用率/系统启动/磁盘；`ui-overview.png` 截图更新（电脑信息移至统计卡下方）；插件卡数量日志 14（13 内置 + 1 临时 demo）；既有 slots/本地化详情/iframe/工程上下文 0.34.0/扫描/主题/侧栏全部通过。
- `node scripts/e2e-layout-audit.mjs`（隐藏窗口）：35 页面状态 + 宽/窄弹窗通过；新增电脑信息卡在宽/中/窄与暗色下均在统计卡下方、无溢出、R20；磁盘卡在 system-info 禁用时占满整行的规则已静态覆盖（`.overview-main-grid > :only-child`）。
- 未执行真实模型在线调用；本轮无新增 AI 线上行为断言，仅契约/知识/提示词同步。

## 六、兼容性与边界

- 升级后新增内置插件 `system-info` 默认启用（把原有内嵌系统信息替换为独立插件）；用户可在插件页禁用它，概览仍保留磁盘卡与其它页面。偏好/数据不迁移；旧 12 个 worker 不变、`CORDCLEAN_BUILTIN_WORKER=0` 只回退这 12 个；system-info 始终 in-process、不可卸载。
- 无新 RPC（仍 84）、无新权限；`PluginUiContributions` 仅新增可选 `info` 类型与 `overview.system` slot，旧 `overviewCards`/slots/插件不改可继续使用。`PluginContributions.slots` 预览校验、展示元数据等保持。
- `system-info` 是可信 in-process widget（不是 worker/os-sandbox）：只读系统信息，不清理/不联网/不写文件；不是插件隔离机制的突破。
- 信息边界：不采集硬件传感器/物理核心数/主板/GPU/温度/网络接口；CPU 使用率为聚合逻辑核估算（首轮开机均值）；磁盘容量来自 `statfs` 不含目录占用；刷新 15 秒；无配置 UI；Windows 以外 `os.version()` 可能为内核串。
- 历史 `release-notes-v0.32.0.md`/`v0.33.0.md` 仍记录当时的 3 slots/4 类型/12 插件事实；当前口径以本文、`current-baseline.md`、`project-facts.md` 为准。
