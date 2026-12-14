# CordClean v0.12.0 发布说明

> 发布日期：2026-12-14  
> 主题：**插件页面入口元数据 `client.nav`——让插件自定义宿主侧边栏「插件页面」入口的标题、图标与顺序**

本版落实上一轮列出的后续项之一：插件页面入口元数据。签名包、发布者信任与插件市场按要求继续不做。

## 一、新增 `manifest.client.nav`

v2 插件包 `client.mode=page` 时可声明：

```json
{
  "client": {
    "mode": "page",
    "entry": "client/index.html",
    "nav": { "label": "数据面板", "icon": "sparkles", "order": -10 }
  }
}
```

| 字段 | 规则 | 默认 |
| --- | --- | --- |
| `label` | 1..24 字符的非空字符串（前后空白会 trim） | `manifest.name` |
| `icon` | 仅限 `puzzle` / `home` / `broom` / `flask` / `sparkles` / `clock` / `gear` / `scan` | `puzzle` |
| `order` | -1000..1000 的整数，较小者靠前；相同 order 保持贡献声明顺序 | `0` |

校验行为：

- `client.nav` 非对象、label 超长/为空、icon 不在白名单、order 非整数/越界 → 清单校验错误，安装/加载被拒绝；
- `client.nav` 含未知字段 → 仅警告；
- 非 `page` 模式声明 nav → `ignored-client-nav` 警告，不生效；
- 未声明 nav 的现有插件完全兼容，默认行为与 v0.11.0 相同。

## 二、运行时 UI pages 也支持元数据

`UiPageContribution` 在已有 `icon` 基础上新增可选 `order`：

```ts
export const contributes = {
  pages: [{ id: 'report', title: '统计报表', mode: 'iframe', icon: 'clock', order: 5, html: '...' }],
}
```

- 入口标题取 `page.title`；图标/排序同样走白名单与范围归一化（非法值忽略，回退 puzzle / 0）；
- 运行时 pages 与 v2 `client.mode=page` 入口在同一个「插件页面」分组内统一按 order 稳定排序；
- `composeShellNavigation` 使用贡献 icon 渲染 SidebarNav（之前固定 puzzle）。

## 三、实现位置

| 文件 | 变更 |
| --- | --- |
| `packages/shared/src/plugin-manifest.ts` | 新增 `PLUGIN_NAV_ICONS` / `PluginNavIcon` / `PluginClientNav`；`PluginClientDeclaration.nav?`；`validatePluginManifest` 校验与归一化 |
| `packages/shared/src/plugin-api.ts` | `UiPageContribution.order?`（icon 已有，补充说明） |
| `packages/ui/src/plugin-nav.ts` | 读取 `client.nav` 与运行时 page 的 icon/order；label 优先 nav.label；白名单图标；稳定排序；`pluginPageTitle` 同步 |
| `packages/ui/src/shell/compose-shell.ts` | 侧边栏 area 图标使用贡献 icon，回退 puzzle |
| `packages/plugins/ai/src/draft.ts` | 修复 `client.entry` 时保留 `client.nav`；提示词增加 nav 元数据说明 |
| `packages/plugins/ai-workshop/src/contract.ts` / `index.ts` | `prepareWorkshopDraft` 保留 `client.nav`；包契约/规划提示词指导生成 `client.nav` |
| `packages/plugins/ai/src/profile.ts` 未改；`packages/shared/src/ai-workshop.ts` | widget profile 指引同步提到可选 client.nav |

## 四、验证

| 项目 | 结果 |
| --- | --- |
| `tests/plugin-nav-metadata.test.ts`（新增） | 3 用例通过：合法 nav 保留、非法 label/icon/order 拒绝、非 page 警告忽略、order 稳定排序、nav.label/icon、运行时 page icon/order |
| `plugin-nav` / `shell-composition` / `plugin-manifest` / `ai-hardening` / `ai-workshop-contract` / `ui-template-integrity` | 通过（含新增 client.nav 提示词断言） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 知识分块 / 82 RPC，项目版本 0.12.0） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面正常；临时 v2 插件包（带 client.mode=page）→宿主侧边栏「插件页面」入口→主内容区 iframe→禁用后移除；项目版本 0.12.0；扫描全链路通过，无 JS 异常 |
| 全量串行测试 | **134 文件：1131 通过 / 5 平台跳过（合计 1136 个执行用例）** |
| 事实表 | **135 文件 / 1140 用例 / 395 规则**（额外包含生成器配置的 4 个用例） |
| `pnpm test:sdk` | 4 文件 / 24 用例通过 |

## 五、兼容性与边界

- 既有 v2 插件包无需修改；不声明 `client.nav` 时保持 `manifest.name / puzzle / 0`，全部既有插件包（`engines.cordclean` 含 `<1.0.0`）仍兼容；
- `client.nav` 仅影响「插件页面」分组内的展示（标题/图标/顺序），**不能修改、替换或注入宿主核心导航**；
- 不改变插件权限语义：权限仍为审阅/声明层，native 插件仍以宿主用户权限运行，不是 OS 沙箱；
- 签名包、发布者信任、插件市场仍不做；
- 插件页面图标白名单与 UI 侧 `AreaIcon` 对齐；如需新图标，需要同时在宿主壳层增加受控图标并扩展白名单，插件不能注入任意 SVG/HTML 到侧边栏。

## 六、后续方向

- 插件运行时能力代理（Worker 优先、fs/network/subprocess 实际拦截）与插件 testkit；
- 声明式规则 schema 版本化与增量扫描索引。
