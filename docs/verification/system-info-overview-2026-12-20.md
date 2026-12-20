# 验证记录：v0.34.0 概览电脑信息插件 system-info

> 日期：2026-12-20 · 版本：0.34.0 · 范围：概览电脑基础信息增强、独立内置插件 `system-info`、`overview.system` slot 与 `info` 键值渲染器、清单/生成器/测试/文档与 AI 提示词同步；未改清理/沙箱行为、无新 RPC。

## 1. 变更核对

- 新插件：`packages/plugins/system-info/{package.json,src/index.ts}`；in-process widget，`inject:['ui','system']`，默认启用、默认展示；`contributes.slots` 使用 `overview.system` + `type:'info'` + `resolve:'system-overview'` + `refreshMs:15000`。
- 共享：`UI_SLOT_NAMES` 增 `overview.system`（4 个）；`UiCardContribution.type` 增 `info`（5 种）；新增 `UiInfoRow`/`UiInfoCardValue`；`normalizeUiSlotContributions` 接受 info。
- UI：`UiSlotOutlet.vue` 新增 `asInfoRows`（≤24 行、白名单 tone、异常行跳过）与响应式两列键值网格；`overview.system` 标题/图标/计数/空态；`OverviewView.vue` 移除旧内嵌系统信息卡与 `.info-grid/.info-row`，将磁盘卡+`<UiSlotOutlet slot="overview.system" />` 移到统计卡正下方，`system-info` 缺失时磁盘卡单列占满。
- 注册：`scripts/plugins/builtin-plugins.json` 末尾 `system-info`（runtime in-process、defaultEnabled true）；`packages/core/package.json` 加依赖；`bundles/official/{bundle.json,cordis.patch.json,locale/*.json}` 13 成员/描述；`system-info/package.json` 加 `schemastery ^3.18.0`。
- 脚本：`generate-builtin-manifest.ts`、`check-product-baseline.mjs`、`check-docs.mjs` 支持 `export const version = '...'`；`check-ui-layout.mjs` 将 info 响应式规则改到 UiSlotOutlet 并保留 Overview 的只挂载子项规则。
- AI：`ai/src/draft.ts`、`ai-workshop/src/contract.ts`、`ai-workshop/src/index.ts`、`shared/src/ai-workshop.ts`、`ai/src/service-context.ts`、`tests/ai-hardening.test.ts`、`tests/ai-workshop-contract.test.ts`、`tests/ai-workshop-profile.test.ts` 同步 4 slots/5 types/info/`overview.system`/system-info 事实；顾问契约仍 v5、工坊上下文常量仍 6。
- 文档：`README.md`、`docs/current-baseline.md`（§28）、`docs/release-notes-v0.34.0.md`、`docs/ai-plugins-overview.md`、`docs/ai-prompts.md`、`docs/architecture.md`（§15.5）、`docs/known-issues.md`、`docs/plugin-authoring.md`、`docs/plugin-package-v2.md`、`docs/generic-plugin-framework.md`、`docs/ui-navigation.md`、`docs/ui-design-system.md`、`docs/plugin-organization-evaluation.md`、`docs/plugin-usage.md`、`docs/test-plan.md`、`docs/native-worker-runtime.md`、`docs/runtime-capability-guard.md`、`docs/bundle-manifest.md`、本文件。

## 2. 功能/契约测试

| 测试 | 结果 | 覆盖 |
|---|---|---|
| `tests/system-info-plugin.test.ts`（新增） | 2/2 | 默认启用、source builtin、runtime in-process、`overview.system` + type info + resolve + refreshMs；resolver 含 10+ 行（操作系统/处理器/CPU 使用率/物理内存/系统启动/计算机名/当前用户/时区/主机运行时/数据目录/磁盘），OS 为 Windows 类、内存/CPU hint、禁用后 UI 贡献消失、resolve 拒绝、重启用恢复 |
| `tests/ui-slots.test.ts` | 6/6 | `UI_SLOT_NAMES` 含 4 个锚点；新增 overview.system + info 归一化；未知/重复/非法字段拒绝保持 |
| `tests/ui-components.test.ts` | 7/7 | 新增 info 网格静态契约（asInfoRows、≤24 行、monitor 图标、overview.system 使用、旧内嵌 h3 已移除） |
| `tests/builtin-manifest.test.ts` | 4/4 | 13 插件/9 默认启用/顺序；bundle patch 13 成员；build/render 稳定 |
| `tests/builtin-a/b/c-workers.test.ts` | 7/7、4/4、5/5 | 12 worker 与 workerKind 保持；B/C 测试改为 12 worker + 1 in-process；worker 产物与源码一致 |
| `tests/plugin-display.test.ts` / `plugin-package-api.test.ts` / `plugin-v2-e2e.test.ts` | 9/9、10/10、4/4 | bundle 13 成员、RPC pluginIds 13、13 内置插件加载（含 system-info 默认启用） |
| `tests/ai-workshop-contract.test.ts` / `ai-workshop-profile.test.ts` / `ai-hardening.test.ts` | 26/26、4/4、33/33 | 4 slots、info、`overview.system`、system-info 知识/上下文与 prompt 文案；顾问 v5/上下文 6 不变 |

## 3. 静态门禁/全量

- `pnpm typecheck`、`pnpm typecheck:ui`：通过。
- `pnpm verify:checks`：通过。facts：**13 插件 / 38 任务 / 84 RPC / 156 文件 / 1274 用例 / 395 规则**；docs:check、docs:sync:check（115 标记/16 文件）、sdk:check（45 知识分块/84 RPC/24 SDK 测试）、plugins:check（13 内置，12 worker 与源码一致；ai-workshop 671,852 bytes、ai 274,038 bytes）、product baseline（13 plugin packages）、ui:layout（10 页）均通过。
- 全量 Vitest：**155 个测试文件通过；1265 passed / 5 skipped（1270 executed）**（facts 另含 SDK 1 文件 4 用例 → 156 文件/1274 用例）。
- 首次 `verify` 失败定位与修复：check-docs 要求 system-info 声明 `schemastery`、旧正则不识别 `export const version`；提示词源码中 `v0.34.0` 硬编码触发当前版本禁令（改为无版本措辞并测试 `v0.33.0` 旧断言更新）；`check-ui-layout` 要求 Overview 的 `.info-grid` 规则已迁至 UiSlotOutlet（更新检查目标）。修复后复跑通过。

## 4. 构建与实机

- `pnpm build`：通过（UI Vite 1775 modules；desktop main/preload/workshop runtime child；os-sandbox helper；12 worker）。`system-info` 作为 in-process 源码插件被打包进 desktop main，不新增 worker 产物。
- `node scripts/e2e-ui.mjs`：通过；新增概览电脑信息插件断言（`overview.system` 文本含 操作系统/物理内存/CPU 使用率/系统启动/磁盘），`ui-overview.png` 截图已刷新；插件卡片日志 14（13 内置 + 1 外部 demo）；插件详情/slot 贡献/禁用移除/iframe/工程上下文 0.34.0/扫描/主题/侧栏均通过，无 JS 异常。
- `node scripts/e2e-layout-audit.mjs`（隐藏窗口，`CORDCLEAN_E2E_HIDDEN=1`）：**35 页面状态 + 宽/窄弹窗全部通过**（无横向溢出、卡片 R20、弹窗 R28、设置网格/侧栏断点正确）；新增电脑信息卡位于统计卡下方并随断点单列/换行，无溢出；`system-info` 禁用时的磁盘卡全宽规则由静态检查和 e2e 可选验证覆盖（实际默认启用时两列）。
- 截图证据：`docs/screenshots/ui-overview.png`（v0.34.0 宽屏，电脑信息卡在统计卡下方，含 OS/CPU/使用率/内存/启动/用户/时区/运行时/数据目录）、`ui-overview-mid.png`（960 Web viewport）、`ui-overview-narrow.png` / `ui-overview-narrow-dark.png`（600 Web viewport 亮/暗，卡片单列无溢出）；`ui-plugin-slot.png`、`ui-plugin-detail.png` 保持。

## 5. 未做/边界

- 未执行真实模型在线调用（本轮重点是 UI/内置插件与契约同步；AI 侧只更新 prompt/知识/测试，不重新验证线上生成遵循度）。
- 未在真实 Windows 之外平台验证 `os.version()` 文案；未采集物理核心数/GPU/温度/网络接口/每核使用率；CPU 使用率首轮为开机以来均值（非硬件传感器）。
- `system-info` 是受信任 in-process 组件（不是 worker/os-sandbox），只读、无网络/写文件；不改变 12 个 worker 的边界。
- 布局审计 960/600 是 CDP viewport 模拟（桌面壳 minWidth 1080），审计窗口在屏幕外透明渲染；非像素基线/高对比度测试。
