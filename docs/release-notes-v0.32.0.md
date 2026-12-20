# CordClean v0.32.0 发布说明

> 发布日期：2026-12-20 · 主题：**基于 Cordis 落地 DSH 式声明式 slots 与 JSON bundle patch**。回应“都是基于 Cordis，引入并不困难”的反馈：修正 v0.31.0 把“暂缓”表述成偏技术困难的结论，实际补齐两者的轻量、可测试、可降级实现；仍不照搬 DSH 的 React 组件 slot 运行时、YAML/`!!js` 表达式与完整 HMR/monorepo。RPC 仍 84，无新权限，无清理/沙箱行为变更。

## 一、先承认：确实可行，v0.31.0 的评估需要修正

- v0.31.0 的 [插件组织评估](plugin-organization-evaluation.md) 将 slots / bundle patch 暂缓，容易让读者理解为“Cordis 基础上难做”。实际上 Cordis 的 `Service` / `ctx.plugin` / `ctx.effect` / 依赖注入已提供生命周期与挂载，CordClean 也已有 `ctx.ui`、声明式贡献、插件启用/配置/卸载与生成器，**宿主数据层并不困难**。
- 真正需要谨慎的是边界与语义：受信 id、未知/重复贡献、用户设置优先级、无 resolver 的静态 fallback、worker 贡献序列化、坏 overlay 不阻塞启动等。v0.32.0 已按这些边界落地最小可用子集，而非把“暂缓”当作“不能做”。

## 二、具名声明式 UI slots（已落地）

- 新增共享契约：`UI_SLOT_NAMES` / `UI_SLOT_DEFINITIONS` / `UiSlotContribution` / `normalizeUiSlotContributions()`：
  - 当前宿主声明 3 个 `list` slots：`overview.cards`（旧 `overviewCards` 兼容）、`overview.banners`（概览统计卡上方）、`plugins.header`（插件页标题/操作区下方）。
  - 插件通过既有 `contributes.slots`（worker 包模块导出）或 `ctx.ui.register({ slots })` 提交；字段 `slot/id/type/title/description/resolve/fallback/refreshMs/unit/max/order`；`type` 为 `metric/text/list/progress`；`order` 升序（-1000..1000 整数）。
  - 遵循“声明即认领”：未知 slot、重复 `slot:id`、空标题、非法 id/type/order 会抛错并使该插件启用失败；不再静默丢弃或渲染未知贡献。
- 新增 `UiSlotOutlet.vue` 统一渲染出口：通过既有 `ui/contributions` RPC 拉取、按 `order` 排序、按需 `ctx.ui.resolve` 取数、无 resolver 的静态 slot 直接使用 `fallback`（不制造解析器错误）、定时刷新、事件刷新。`PluginOverviewCards.vue` 已由它替代；旧 `overviewCards` 贡献继续渲染在 `overview.cards`。
- 生命周期沿用 Cordis/PluginManager：禁用/重载/卸载即注销该插件全部贡献；外部 os-sandbox v2 widget 的 `export const contributes = { slots: [...] }` 已通过 e2e 验证贡献、显示、禁用后移除；截图 `docs/screenshots/ui-plugin-slot.png`。
- 边界：这是**受控声明式数据槽**，不向宿主 Vue 应用注入任意 Vue/React 组件、HTML 或脚本；自定义复杂界面仍走沙箱 iframe。没有实现 DSH 的 `single/keyed/chain/hoc`、Component Factory、`SlotMap` 类型合并、store 席位或 React renderer。

## 三、JSON bundle patch（已落地）

- `bundles/official/bundle.json` 新增 `"patch": "cordis.patch.json"`；新增 `bundles/official/cordis.patch.json`（DSH `cordis.patch.yml` 的 JSON 子集）：
  - 顶层条目数组，支持 `{ "insert": [row...] }` 与按 `id` 更新 `{ "id", "name"?, "disabled"?, "config"? }`；`config` 是纯 JSON 对象、**整块替换**（非深合并，遵循 DSH 语义）。
  - 行 id 必须是 `builtin-plugins.json` 的受信内置插件；`name` 若填写必须等于该插件包名/id；官方 12 行与 `bundle.plugins` 一一对应，4 个默认禁用行（scheduler/shortcuts/ai-workshop/ai）与既有 `defaultEnabled` 一致。
  - 拒绝未知字段、重复 insert、非受信 id、`!!js`/函数/表达式文本；无 YAML 解析、无代码求值、无动态模块加载。
- 生成器 `pnpm plugins:generate` 校验并生成 `BUILTIN_BUNDLE_PATCH` 到 `packages/core/src/manifest.ts`；`plugins:check` 校验生成物漂移与成员一致性。
- 运行期 `resolveBuiltinBundleManifest(dataDir)`：**官方层 → 可选用户层 `dataDir/bundle.patch.json`** → `resolveBundlePatchLayers` → 有效 `PluginManifestEntry`（`defaultEnabled` + `bundleConfig`）→ `PluginManagerService`。
  - 用户层可按 id 更新合法内置行的 `disabled` / `config`；不能 insert 未知行、不能替换模块/授予权限。
  - 用户已保存的 `settings.plugins[id].enabled/config` 始终优先于 patch 默认值（patch 不写 settings）；in-process 插件的 patch config 与 `defaultConfigOf(plugin)` 合并；worker 插件的 patch config 交由 `Config()` 补全。
  - 无效/损坏/越权用户 overlay 整层忽略并记录 warning，应用仍按官方层启动；官方层错误会使生成失败。
- 边界：不含 DSH 的 profile 多 bundle 安装、`delete`、`!!js` 表达式、HMR 重组合/回滚、任意目录扫描。外部 v2 插件包继续走现有清单/安装/审阅/沙箱流程，不进入 bundle patch 自动安装或授权。

## 四、测试、文档与验证（最终）

- 新增 `tests/ui-slots.test.ts`（5）与 `tests/bundle-patch.test.ts`（5）；`tests/ui-components.test.ts` 新增 slot 出口断言（6）；`tests/builtin-manifest.test.ts` 扩展官方 patch 断言（4）；`tests/bundle-patch.test.ts` 覆盖运行期禁用/配置 overlay 与坏 overlay 不阻塞。
- 全量 Vitest：**154 个测试文件通过；1257 passed / 5 skipped（1262 executed）**；facts：**155 文件 / 1266 用例 / 12 插件 / 38 任务 / 84 RPC / 395 规则**（另 1 文件 4 用例为 SDK 测试）。
- `pnpm typecheck` / `pnpm typecheck:ui` / `pnpm verify:checks` / `pnpm build` 通过（首轮 build 与全量测试并行时 os-sandbox helper 被测试进程占用导致 csc 写锁，等待测试结束后重跑 build 即通过；非代码缺陷）。
- `node scripts/e2e-ui.mjs`：通过；新增断言“声明式 slot：插件页扩展 … 1 项”“插件页插槽演示 e2e-sidebar … plugins.header …”，禁用插件后 slot 移除；正常扫描/主题/侧栏/插件详情等既有流程保持通过；工程上下文 = complete（项目 0.32.0）。
- `node scripts/e2e-layout-audit.mjs` 隐藏窗口回归：35 页面状态 + 宽/窄弹窗全部通过（0 违规）；无新增默认 slot 内容影响正常页面。审计窗口仍为 `CORDCLEAN_E2E_HIDDEN=1` 屏外透明渲染，不显示黑块（v0.31.1 修正保持）。
- 文档更新：[插件组织评估](plugin-organization-evaluation.md) 重写为“落地复盘 + 边界”；[bundle 展示元信息 §2.3](bundle-manifest.md) 增加 JSON patch 契约；[插件开发规范 §10.3/10.4](plugin-authoring.md) 增加 slots 与 bundle patch 作者说明；[界面设计系统](ui-design-system.md)、[测试设计](test-plan.md)、README 索引与自动派生 facts/SDK/文档标记同步。

## 五、兼容性与升级

- 旧 `overviewCards` / `statusItems` / commands / pages 贡献不需要修改；`overview.cards` slot 同时渲染两者；仅当插件声明了 `slots` 时新增校验，未知/重复会报错（这是有意的契约收紧）。
- 新增 `PluginUiContributions.slots?` 与 `UiSlotContribution` 类型；无新 RPC（仍 84）、无新增权限、无清理/沙箱/规则行为变更。
- 默认官方 patch 解析结果（8 个默认启用 / 4 个默认禁用）与 v0.31.1 一致，用户设置优先；可选 `dataDir/bundle.patch.json` 无需迁移，未提供时行为不变。
- 版本：0.31.1 → **0.32.0**；本轮提交/标签/源码包见交付记录。

## 六、已知边界与后续

- slots 只覆盖声明式 list + 四种既有卡片渲染器；不提供任意组件注入或 React renderer。后续可信客户端组件 slot 需单独立项（类型系统、build 产物、错误边界、权限审阅）。
- bundle patch 是 JSON 子集，无 YAML/`!!js`/多 profile/HMR/回滚/delete，也没有编辑 `bundle.patch.json` 的 UI；用户层是可选数据文件。
- 外部 v2 插件目前仅能通过 `contributes.slots` 做受控数据贡献；插件不能自定义宿主 slot 定义（宿主固定 3 个锚点）。
- 若要向完整 DSH 组合演进，优先顺序建议：多 bundle 的只读/安装——JSON patch 的 delete/引用校验——HMR 事务重组合——可信组件级 slot；始终不要照搬 DSH monorepo 整套前端栈。
