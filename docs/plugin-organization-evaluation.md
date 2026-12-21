# 插件组织：slots / bundle patch 评估与 v0.32.0 落地

> v0.31.0 曾评估“暂缓 DSH 式 slots / bundle patch”。用户指出“都是基于 Cordis，引入并不困难吧”——这个质疑是对的：**宿主侧挂载确实不难，之前的暂缓主要是优先级/范围取舍，不应被表述成技术不可行**。v0.32.0 已引入两者的声明式子集：具名 list slots 与 JSON bundle patch。本文记录落地范围、为什么比 DSH 简单版仍有限制，以及未来扩展边界。

## 1. 为什么基于 Cordis 就容易

- Cordis 的 `Service` / `ctx.plugin` / `inject` / `ctx.effect` 已经提供生命周期与依赖：slots 的“注册/释放”和 bundle patch 的“层叠后交给 PluginManager”都不需要新框架。
- CordClean 已有 `ctx.ui.register(pluginId, contributions)`、`ctx.ui.resolve()`、声明式卡片渲染与插件卸载清理；已有插件包启用/停用/配置持久化；已有 `BUILTIN_MANIFEST` 与 `bundles/official/bundle.json` 生成管线。
- 因此我们把 DSH 的思想落到 CordClean 现有契约上：**不引入 React 客户端包、不引入 YAML/表达式求值、不改插件 worker 沙箱**，只加纯 JSON/纯数据的声明与一个 Vue 渲染出口。

## 2. Slots（v0.32.0 已落地：具名声明式 list slots）

### 2.1 契约

- 共享定义 `UI_SLOT_NAMES` / `UI_SLOT_DEFINITIONS`：当前宿主声明 4 个 list slot（v0.32.0 为 3 个；v0.34.0 增加 `overview.system`）：
  - `overview.cards`：概览页插件卡片区（兼容旧 `overviewCards` 贡献）；
  - `overview.banners`：概览统计卡上方的扩展提示区；
  - `overview.system`：概览统计卡下方通栏的电脑信息区（内置 `system-info` in-process widget 插件通过 `type=info` 的受控仪表盘提供实时运行时长、CPU/内存/磁盘、趋势、硬件档案；`rows` 键值网格继续兼容；独立重复磁盘卡已由该设备区统一承载）；
  - `plugins.header`：插件页标题/操作区下方的扩展提示区。
- 插件（含外部 v2 worker 包）通过既有 `contributes.slots` / `ctx.ui.register({ slots })` 提交数组，字段：`slot`、`id`、`type`（`metric | text | list | progress | info`；v0.34.0 增加 `info` 键值网格，v0.35.0 起 info 数据可带可选的受控 `dashboard` 实时仪表盘结构）、`title`、`description?`、`resolve?`、`fallback?`、`refreshMs?`、`unit?`、`max?`、`order?`。
- `normalizeUiSlotContributions()` 实施“声明即认领”：
  - 只能提交宿主已声明的 slot；未知 slot 直接抛出并导致该插件启用失败；
  - 同一插件的同一 slot 内 `slot:id` 不可重复；非法 id、渲染类型、`order`（必须是 -1000..1000 整数）、空标题直接拒绝；
  - `order` 升序，同 order 按注册顺序；宿主 `UiSlotOutlet.vue` 统一通过现有 `ui/contributions` RPC 拉取、按需 `resolve`、fallback 与定时刷新。
- 旧 `overviewCards` 不需要迁移：`overview.cards` 出口同时渲染旧 `overviewCards` 与新 `slots` 贡献。
- v0.36.0：`defineCleanerPlugin({ contributes })` 保留并转发 `PluginUiContributions`，可信内置 worker cleaner（`large-files` 2.0）与进程内回退均可贡献只读概览摘要（metric/list）；`PluginManager` 对进程内模块的 contributes 统一登记，`PluginsView` 的“查看概览卡片”也统计 slots。清理职责与展示职责仍分离：摘要只读内存聚合，不参与删除授权，也不成为任意组件入口。
- 外部 worker 包：`export const contributes = { slots: [...] }` 经既有 worker 元数据桥传递；带静态 `fallback` 的 slot 不需要解析器，带 `resolve` 的按既有 `ctx.ui.resolve` 取数。e2e 的沙箱 widget 已验证贡献/渲染/禁用后移除。

### 2.2 与 DSH slots 的差异（有意不照搬）

- DSH 有 `single / list / keyed / chain / hoc` 与 Component Factory、React 组件注入、`SlotMap` 类型合并、store 席位、跨包 HMR；本版只实现**声明式 list slot + 固定渲染器**，没有任意 Vue/React 组件插槽。
- 这保证外部插件不能向宿主 Vue 应用注入任意组件/HTML；UI 内容仍是受控数据契约。若未来需要可信内置包贡献 Vue 组件，应另立“可信客户端模块 + slot 类型”边界，不能把 DSH React renderer 直接搬进来。

## 3. Bundle patch（v0.32.0 已落地：JSON patch 子集）

### 3.1 形态

- `bundles/official/bundle.json` 新增 `"patch": "cordis.patch.json"`；
- `bundles/official/cordis.patch.json` 是 DSH `cordis.patch.yml` 的 JSON 子集：顶层条目数组，支持 `{ "insert": [row...] }` 与按 id 更新的 `{ "id": ..., "name"?, "disabled"?, "config"? }`：
  - 行 `id` 必须是 `scripts/plugins/builtin-plugins.json` 中受信任的内置插件；`name` 如填写必须匹配该插件包名；
  - `config` 是**纯 JSON 对象**，整块替换（非深合并，遵循 DSH 语义）；只允许 JSON 数据，不含函数/表达式/`!!js`；
  - `disabled: true|false` 决定该行默认是否启用；官方 patch 12 行与内置清单一一对应，4 个默认禁用插件与既有 `defaultEnabled` 保持一致。
- `pnpm plugins:generate` 校验 patch（成员、受信 id、非法字段、重复 insert、表达式等）并生成 `BUILTIN_BUNDLE_PATCH` 到 `packages/core/src/manifest.ts`；`bundle.plugins` 与 patch 行必须互相覆盖、无遗漏/多余；`plugins:check` 会检测生成物漂移。
- 运行期 `resolveBuiltinBundleManifest(dataDir)`：官方层 + 可选 `dataDir/bundle.patch.json` 用户层 → `resolveBundlePatchLayers` → `effectiveManifest` → `PluginManagerService`。
  - 用户层可更新已有行的 `disabled` / `config`；不能插入未知 id（官方层已经覆盖全部受信内置行，重复 insert 也会报错）；
  - 默认启用状态由 patch 行决定；用户已保存的 `settings.plugins[id].enabled` / `.config` 仍然优先于 bundle 默认值（用户设置是最高优先级的“用户层”，不写入 settings 的 patch 只是默认值来源）；
  - `config` 在 in-process 插件启用时与 `defaultConfigOf(plugin)` 合并（用户保存的 config 存在时优先）；worker 插件把 patch config 交给其 `Config()` 补全默认值；
  - 损坏/越权/含 `!!js` 的用户 overlay：整层忽略并记录 warning，应用仍按官方层正常启动。
- **不支持**：YAML（只读 JSON）、`!!js` 表达式、`delete`/任意模块加载、多 profile 安装器、HMR 重组合/回滚、用户层覆盖受信模块名。bundle patch 只作用于受信任内置行；外部 v2 插件包继续走现有清单/安装/权限/沙箱流程，不被 patch 自动安装或授予权限。

### 3.2 与 DSH bundle patch 的差异

- DSH 的 profile 可叠多个安装的 bundle 包、动态 HMR 和 `!!js` 配置表达式；本版只有“编译进应用的官方层 + 数据目录一个 JSON overlay”，无运行时重组合。这是为 CordClean 单应用/固定受信内置集做的严格子集，不是无法实现，而是本阶段不需要且能避免表达式执行面。

## 4. 难度复盘

- **宿主/数据层：确实不困难**。共享纯函数 + 生成器 + 一个核心解析函数即可完成 patch；slots 也主要是共享类型、校验与一个 Vue 渲染组件，建立在现有 `ctx.ui`/RPC 上。
- **真正花心思的是边界**：slot 名必须由宿主声明、重复/未知贡献如何处理、旧 `overviewCards` 兼容、无 resolver 的静态 fallback 不制造无谓解析错误、worker 贡献序列化；patch 的受信 id 校验、config 整块替换、用户 settings 优先级、坏 overlay 不阻塞启动、生成物漂移检测。
- 因此之前的评估结论应修正为：**技术可行且已做；不照搬的是 DSH 的 React components/完整类型系统、YAML 表达式/HMR 与 monorepo 运行时**，不是“Cordis 基础上难做”。

## 5. 更新后的取舍矩阵

| 项 | v0.31.0 | v0.32.0 | 说明 |
|---|---|---|---|
| 具名声明式 list slots（v0.34 起 4 个宿主锚点，含 `overview.system`/`info`） | 暂缓 | ✅ 已实现 | `UI_SLOT_DEFINITIONS` + `contributes.slots` + `UiSlotOutlet`；旧 `overviewCards` 兼容；`system-info` 是 in-process 内置参考插件 |
| 任意 Vue/React 组件注入 / chain/hoc/factory | 暂缓 | ❌ 不引入 | 保持外部插件只能贡献受控数据；iframe 仍是自定义页面边界 |
| JSON bundle patch（insert/update、纯 JSON config、官方+用户层） | 暂缓 | ✅ 已实现 | `cordis.patch.json`、`BUILTIN_BUNDLE_PATCH`、`dataDir/bundle.patch.json` |
| YAML / `!!js` / 动态模块 / HMR 重组合 | 不引入 | ❌ 不引入 | 安全面与复杂度高，当前固定受信内置集不需要 |
| DSH monorepo 整套模式 | 不照搬 | 不照搬 | CordClean 保持单应用 + Cordis 内核 + Vue 控制台 |
| bundle icon/locale/detail + 只读 RPC | ✅ | ✅ 保持 | 见 [bundle 清单](bundle-manifest.md) |

## 6. 后续触发条件

1. 若可信内置客户端包需要替换整块 UI 区域/贡献可执行组件：设计可信客户端模块加载 + 组件级 slot 类型（先 Vue 组件，仍拒绝外部任意注入）。
2. 若需要多 bundle 安装/叠加、运行时启用/禁用/profile 切换：在现有 JSON patch 上扩展 `bundles` 列表与事务化重组合，仍不引入 YAML 表达式。
3. 若需要按 bundle 删除行/用户级删除：先补强受信行引用计数与回滚，再考虑 `delete` 操作。

## 7. 结论

v0.31.0 的“暂缓”是基于当时展示元信息优先级的保守选择，不应被理解为 Cordis 做不了。v0.32.0 已补齐 **声明式 list slots** 与 **JSON bundle patch** 的最小可用、可测试、可降级的实现；保留“不照搬 DSH 完整 React slot 运行时、YAML `!!js` 表达式与 monorepo”的边界。详见 [bundle 展示元信息](bundle-manifest.md) 与 [v0.32.0 发布说明](release-notes-v0.32.0.md)。
