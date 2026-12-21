# 侧边栏与功能区域导航（基底设计 + 分区域升级清单）

> 目标：把「左侧功能区域」从一份写死在 `App.vue` 的数组，升级成**唯一事实来源、可测试、可扩展**的导航基底；
> 然后按区域逐个达标：好用、实用、方便未来改造、无安全风险、无 bug。
>
> 本文是这套基底的说明书，也是后续「每个功能区独立完成」的验收清单。

## 1. 设计原则

1. **单一事实来源**：区域、分组、图标、快捷键、标题全部来自 `packages/ui/src/navigation.ts`，
   `App.vue`、侧边栏组件、e2e 脚本、后续新页面都不再各自维护一份。
2. **不规则使用优先**：用户可能从搜索、键盘、深链接、浏览器前进/后退、扫描中途切页面等任何路径进来。
   所有入口统一经过 `resolvePage()`：未知页面回概览，非活动瞬态页回清理页，绝不白屏。
3. **进行中永远可见**：扫描/清理进行中时，侧边栏会多出「扫描进行中 / 清理进行中」入口，
   清理区域还有状态徽标；用户切走再切回不会丢失进度页。
4. **可测试**：导航模型是纯函数（无 DOM、无 localStorage 依赖），
   `tests/ui-navigation.test.ts` 覆盖解析、快捷键、过滤、偏好容错与徽标。
5. **安全边界不扩大**：侧边栏不引入 `v-html`、不拼 HTML、不请求网络；localStorage 只存折叠/分组/上次页面；
   CSP 与现有外壳配置不变。

## 2. 区域与分组

顺序即 `Alt+1` … `Alt+7` 的顺序。

| # | 区域 id | 标签 | 分组 | 图标 |
| --- | --- | --- | --- | --- |
| 1 | `overview` | 概览 | 开始 | home |
| 2 | `clean` | 扫描与清理 | 清理 | broom |
| 3 | `plugins` | 插件 | 扩展 | puzzle |
| 4 | `workshop` | AI 插件工坊 | 扩展 | flask |
| 5 | `ai` | AI 清理顾问 | 智能 | sparkles |
| 6 | `history` | 历史与隔离区 | 记录 | clock |
| 7 | `settings` | 设置 | 系统 | gear |

瞬态页（不是稳定区域，只在对应任务进行中出现）：

| 页面 id | 标签 | 父区域 | 进入条件 |
| --- | --- | --- | --- |
| `scanning` | 扫描进行中 | clean | `state.scanning === true` |
| `cleaning` | 清理进行中 | clean | `state.cleaning === true` |

## 3. 路由规则（Robustness）

- hash 是唯一深链接形式：`#overview`、`#clean` …… `#scanning` / `#cleaning`。
- 首次挂载：**hash 优先** → 其次 `cordclean.nav.lastPage` → 最后概览。
- 浏览器前进/后退监听 `hashchange`，与点击侧边栏走同一套 `resolvePage()`。
- 瞬态页深链接：任务不在进行中时自动回落到 `clean`，不会出现「进度页空转」。
- 每次页面变化：同步 hash、更新 `document.title`（`CordClean · 概览` 等）、记录 lastPage、内容区滚回顶部。

## 4. 交互规则

| 交互 | 行为 |
| --- | --- |
| 点击区域 | 切换页面，清理搜索词 |
| `Ctrl/Cmd + K` | 聚焦侧边栏搜索；折叠时自动展开 |
| 搜索框 `↓` / `↑` | 把焦点移到结果列表 |
| 搜索框 `Enter` | 打开第一个/高亮结果 |
| 搜索框 `Esc` | 清空搜索；再按失焦 |
| `Alt + 1..7` | 直接切换对应区域（不用 Ctrl+数字，避免和浏览器标签页冲突） |
| `Alt + ↑/↓` | 按区域顺序循环切换（纯键盘也能逛完） |
| `↑/↓/Home/End` | 在侧边栏按钮间移动焦点 |
| 折叠按钮 | 232px ↔ 68px 图标轨；折叠状态持久化 |
| 分组标题 | 折叠/展开分组（持久化；搜索时自动只显示命中分组） |

## 5. 状态徽标

| 区域 | 徽标 | 来源 |
| --- | --- | --- |
| 清理 | 扫描中 / 清理中 | `state.scanning` / `state.cleaning` |
| 插件 | `N 异常` | `state.plugins[].status === 'error'` |
| 历史与隔离区 | 待恢复数量（>999 显示 999+） | `state.quarantineStats.count` |
| AI 清理顾问 | 未配置 | `state.aiStatus.configured` |

## 6. 持久化键

| key | 内容 | 容错 |
| --- | --- | --- |
| `cordclean.nav.collapsed` | `'1'` / `'0'` | 非法值按展开处理 |
| `cordclean.nav.groups` | `{"extend":false}` 等分组展开状态 | 坏 JSON/未知分组/非布尔值全部丢弃 |
| `cordclean.nav.lastPage` | 上次停留的稳定区 id | 非法值回概览 |
| `cordclean.theme` | 亮/暗主题（历史键） | 非法值按亮色 |

## 7. 新增一个功能区域（未来改造步骤）

1. `packages/ui/src/shell/core-pages.ts`：加核心页面元数据（id/title/icon/分组/order/关键词/说明）；`navigation.ts` 的 `NAV_AREAS` 由 core-pages 派生（v0.10.0 起，不再在 `App.vue` 维护 `views` 静态表）。
2. `packages/ui/src/components/icons/artwork.ts`：若用新图标，在 `ICON_ARTWORK` 加一条路径数组；`AppIcon` 与 sprite 自动生成 regular/medium 两个 symbol。若只是扩展插件页面入口可用图标，还需同步 `packages/shared/src/plugin-manifest.ts` 的 `PLUGIN_NAV_ICONS` 白名单。

> **图标规范（v0.30.0 统一）**：所有宿主界面图标统一通过 `components/icons/AppIcon.vue` 渲染；16×16 网格、`currentColor`、Regular 1px / Medium 1.3px（`non-scaling-stroke`）、默认 16px，详细契约见 [界面设计系统](ui-design-system.md)。**所有页面（含 AI 顾问/工坊）的 h1-h4 标题、顶栏状态/主题/退出按钮都不要再使用 emoji 当图标**；原生 ``<button>`` 必须显式 ``type="button"``（``el-form`` 内否则可能触发原生 submit）；体积展示统一用 ``@cordclean/shared`` 的 ``formatBytes``、时间统一 ``formatTime``。新增图标只在 `components/icons/artwork.ts` 的 `ICON_ARTWORK` 加路径；`tests/ui-icons.test.ts` 与 `tests/ui-template-integrity.test.ts` 会校验「图标定义存在」「无内联 SVG / 旧组件 / 散落 emoji」「模板引用的图标名都有定义」。
3. 新建 `views/XxxView.vue`，页面顶部统一使用 `cc-page-title > h1` 结构（e2e 依赖）。
4. `packages/ui/src/shell/core-shell.ts`：在 `CORE_SHELL_VIEWS` 绑定视图组件（`App.vue` 只通过 `resolveCoreShellView()` 解析，不维护静态 `views` 表）。
5. `scripts/e2e-ui.mjs` 的 `expected` 加 `{ page: 'xxx', title: '...' }`；`tests/ui-navigation.test.ts` 的覆盖数量会自动校验。
6. 运行：`pnpm typecheck:ui`、`pnpm exec vitest run tests/ui-navigation.test.ts`、`pnpm build:ui`、`node scripts/e2e-ui.mjs`。

## 8. 各功能区独立升级清单（长期任务）

> 每个区域独立完成，验收标准统一：
> **三态（空/加载/错误）齐全 + 鼠标/键盘混合操作可达 + 操作失败有明确原因 + 无 console 报错 + e2e 截图通过。**

| 区域 | 本轮状态 | 待独立完成 |
| --- | --- | --- |
| 概览 | ✅ 已升级（2026-11-23） | 卡片标题图标统一为 AppIcon；完成：骨架屏/错误重试/有缓存时失败不白屏；快捷动作统一（刷新/复制摘要/一键扫描，不可用给原因）；磁盘 ≥90% 主动提醒并直达清理；最近清理摘要 + 空状态引导（一键扫描/去清理页）；自动采样只在窗口可见时进行、切回立即补采；系统摘要可一键复制 |
| 扫描与清理 | ✅ 已升级（2026-11-23） | 卡片标题图标统一为 AppIcon；完成：同一次扫描结果下离开再回来恢复筛选/选择/推荐策略（新扫描才重置，24h 过期）；空结果分型（无内容/仅受保护/被筛选藏掉）各有引导；清理确认补充预演说明与「取消不丢选择」；扫描中/清理中横幅与进度页入口保留 |
| 插件 | ✅ 已升级（2026-11-23） | 公共壳：搜索/状态筛选/批量启用停用重载/异常堆栈与重试/外部插件能力风险提示；12 个 worker 内置插件**逐个独立验证**（真实扫描审计 + 独立契约测试 + 单独提交，见 [plugin-audits.md](plugin-audits.md)）；v0.34.0 新增 in-process 电脑信息插件 `system-info`（`system-info-plugin` 测试 + 概览 e2e 截图）；``--clean`` 模式在审计沙箱内做**真实清理**（强制隔离区、不污染回收站、清理后复核消失） |
| AI 插件工坊 | ✅ 已升级（2026-11-23） | 准备状态引导（未启用/缺 Key/无模型/状态失败各有出口）；阶段化进度 + 结构化失败（截断/JSON/校验/凭据/超时/网络，稳定错误码优先、文案兜底）与可重试；本地草稿历史（容错、去重、上限）；安装前校验摘要按闸门归类 + 危险 API 命中；生成/安装/保存按钮禁用给原因，错误文本脱敏；「放弃生成」通过新增 ``ai/workshop/cancel`` 真正中断宿主 HTTP（SSE/JSON 均可取消），取消失败才退回「丢弃迟到结果」 |
| AI 清理顾问 | ✅ 已升级（2026-11-23） | 未配置/未启用/隐私关闭/缺模型/探测失败的引导态与一键出口；分析失败结构化分类（鉴权/超时/截断/JSON/视觉不支持/限流等）+ 重试 + 技术详情折叠；错误分类改为**稳定错误码优先**（`data.aiCode` / IPC `[CODE]` 前缀，文案仅兜底，厂商改文案不再漂移）；错误文本脱敏；流式输出在取消/失败时保留；按钮禁用给原因 |
| 历史与隔离区 | ✅ 已升级（2026-11-23） | 卡片标题图标统一为 AppIcon；历史筛选（任务/时间/结果类型/搜索）+ 排序 + 摘要；加载/空/筛选空三态；批量恢复/彻底删除/清空隔离区全部二次确认并写明可恢复边界；恢复逐条失败原因；历史↔隔离区关联与中断会话提示；修复旧实现把 API 失败当取消吞掉的问题；撤销上次清理的失败从「只报数量」升级为**逐条「原始路径 — 失败原因」**（宿主 clean/undo 返回 failures，界面列表展示） |
| 设置 | ✅ 已升级（2026-11-23） | 12 个分组标题图标改用 AppIcon 统一图标（替换 emoji，与侧边栏同一规范）；分组/设置项搜索（多关键词 AND、只看未保存分组、命中跳转、Esc 清空）；未保存修改提示（逐项旧值→新值、放弃修改二次确认）；保存失败结构化原因 + 重试；危险项内联风险说明（仅提示不放松限制）；**字段来源角标**（默认/已自定义/未保存，来自模型层）、**恢复默认预览**（明确会改哪些项、哪些不动）、**危险变更保存前二次确认**已接入模板 |

> 2026-12-20 补充（v0.31–v0.32）：所有业务模板统一使用 `components/ui/Cc*` 包装器（Button/Input/Select/Menu/Modal/Tooltip）；插件页顶部新增官方 bundle 只读概览（本地化标题、icon、locale、声明插件数、详情 R28 弹窗），插件卡使用 `display.title/description/iconDataUrl` 并可打开详情；具名 slots 输出见 §10。页面的 960/600px 是布局审计的 CDP Web viewport 模拟（桌面壳原生 `minWidth:1080`），不应当作原生窗口尺寸。

## 9. 验证命令

```bash
pnpm typecheck:ui                                   # Vue 类型
pnpm exec vitest run tests/ui-navigation.test.ts    # 导航模型单测
pnpm build:ui                                       # 生产构建
node scripts/e2e-ui.mjs                             # Electron 真机点 7 个区域 + 真实扫描
pnpm exec tsx scripts/audit-plugin.ts <plugin-id>   # 单个内置插件真实扫描审计（只读）
pnpm exec tsx scripts/audit-plugin.ts <plugin-id> --clean  # 追加审计沙箱内真实清理验证（不碰用户数据）
pnpm exec vitest run tests/plugin-<id>-contract.test.ts  # 单个 worker 内置插件契约测试（12 个插件各自独立；system-info 另有 system-info-plugin 测试）
```

## 10. 插件展示与具名 slots（v0.31–v0.36）

- `packages/ui/src/components/UiSlotOutlet.vue` 是 `overview.cards`、`overview.banners`、`overview.system`、`plugins.header` 四个宿主 slot 的唯一渲染出口（替代旧 `PluginOverviewCards.vue`）；消费 `ui/contributions`，合并旧 `overviewCards` 与新 `contributes.slots`，按 `order` 升序、按需 `resolve`、fallback、定时刷新；隐藏页面时暂停轮询，切回前台立即补采，同卡请求不叠加。`overview.cards` 渲染在概览页插件卡片区（v0.36 起包含 `large-files` 2.0 的「大文件候选」metric 与「大文件占用焦点」list 只读摘要，扫描后显示，重载回到尚未扫描）；`overview.banners` 在概览统计卡上方；`overview.system` 在概览统计卡下方通栏，由内置插件 `system-info` 提供「电脑信息」实时仪表盘（`type=info` 的可选 `dashboard`：运行时长每秒本地走时、CPU/内存/磁盘每秒采样、趋势柱、磁盘容量条、系统/硬件/网络/运行时分组；合法 `rows` 仍可回退为≤24 行键值网格）；`plugins.header` 在插件页标题/操作区下方（e2e 截图 `docs/screenshots/ui-plugin-slot.png`）。
- **概览排版（v0.36.0）**：4 张统计卡（累计释放/已注册任务/磁盘可用/内存占用）在宽屏一行（≥1201px 4 列、960 2 列、600 1 列）；其下直接是通栏电脑信息仪表盘，独立「磁盘使用情况」卡已移除（仪表盘已含每盘容量条；磁盘总量/剩余不足 10% 告警仍保留在统计卡与顶部 alert，不依赖插件是否启用）；然后依次是系统体检维护 → 插件卡片（含大文件摘要）→ 最近清理。`PluginsView` 的“查看概览卡片”同时统计旧 `overviewCards` 与 `overview.*` slots，因此 `system-info`、`large-files` 都可从插件卡跳转至概览。
- 插件页顶部 bundle 概览：`bundles/official/bundle.json`（`plugins/bundle` RPC）提供官方 bundle 的本地化标题/描述/icon/locale/detail；插件卡显示本地化标题、描述、品牌图标、locale、诊断徽标与“详情”按钮；详情使用 `DetailMarkdown` 在 R28 `CcModal` 中安全渲染。
- 边界：slots 只承载受控声明式卡片（`metric/text/list/progress/info`），不注入任意 Vue/React 组件；info 的 `dashboard` 是受校验的结构化数据（无 HTML/CSS/脚本）。详见 [插件组织评估](plugin-organization-evaluation.md)、[bundle 展示元信息](bundle-manifest.md)、[界面设计系统](ui-design-system.md)。内置 `system-info` 是可信 in-process widget（只读 `ctx.system`/Node `os`/固定只读 Windows CIM 查询，不清理/不联网/不写文件），在插件页可独立启停；它不改变 12 个可信内置 worker 的运行时边界。
