# CordClean 插件开发规范

> 本文档定义「清理插件」的标准写法。新增一个清理能力 = 新增一个插件包；清理业务实现保持独立，但当前版本仍需在 `packages/core/src/manifest.ts` 登记懒加载入口与元数据。该清单装配耦合是后续动态发现改造的目标，不应误称为完全零内核改动。
>
> 外部插件（用户/AI 生成、以目录形式安装）的包结构与 `plugin.json` 清单见 [插件包规范 v2](./plugin-package-v2.md)。本文档描述的是仓库内置的 workspace 清理插件。

## 1. 目录结构

```
packages/plugins/<id>/
├── package.json          # name: @cordclean/plugin-<id>
└── src/index.ts          # 默认导出 defineCleanerPlugin({...})
```

`package.json` 模板（依赖固定为这三个，不要添加其它运行时依赖）：

```json
{
  "name": "@cordclean/plugin-<id>",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "dependencies": {
    "@cordclean/shared": "workspace:*",
    "@cordclean/utils": "workspace:*",
    "schemastery": "^3.18.0"
  }
}
```

## 2. 插件骨架

```ts
import Schema from 'schemastery'
import { defineCleanerPlugin } from '@cordclean/shared'
import { exists, walk, errorMessage } from '@cordclean/utils'

export interface MyConfig {
  enabledDir: boolean
}

const Config = Schema.object({
  enabledDir: Schema.boolean().default(true).description('界面上显示的配置说明'),
})

export default defineCleanerPlugin<MyConfig>({
  name: 'my-plugin',            // 必须与包 id 一致
  version: '1.0.0',
  description: '一句话描述',
  inject: ['cleaner', 'pathPolicy', 'system'],
  Config,
  setup(ctx, config) {
    const env = ctx.system.env

    // ① 声明清理辖区（安全阀）：只有这些目录下的路径才允许被删除
    ctx.effect(() => {
      const disposers = [ctx.pathPolicy.addRoot('C:\\some\\dir')]
      return () => disposers.forEach((dispose) => dispose())
    })

    // ② 注册清理任务（ctx.effect 保证插件卸载时自动注销）
    ctx.effect(() =>
      ctx.cleaner.define({
        id: 'my-task',
        name: '我的清理任务',
        description: '...',
        category: 'system',      // system | browser | privacy | disk | apps | startup | dev | ai
        risk: 'safe',            // safe | caution | risky
        icon: '🧹',              // emoji
        defaultSelected: true,
        targets: ['C:\\some\\dir'],
        tips: ['删除前会经过隔离区'],
        async scan(scan) {
          for await (const entry of walk('C:\\some\\dir', {
            signal: scan.signal,
            onError: (path, error) => scan.addError({ path, message: errorMessage(error) }),
          })) {
            if (entry.isDirectory) continue
            scan.emit({ path: entry.path, size: entry.size })
          }
        },
      }),
    )
  },
})
```

## 3. 扫描上下文 `scan`

| API | 说明 |
| --- | --- |
| `scan.signal` | `AbortSignal`，遍历时要传递给 `walk()` |
| `scan.emit(draft)` | 上报一个清理项（流式）。字段见下 |
| `scan.count('file'\|'directory', bytes?)` | 只计入统计、不产出清理项 |
| `scan.addError({ path, message, code? })` | 记录非致命错误（权限不足、文件占用） |
| `scan.throwIfAborted()` | 主动检查取消 |
| `scan.logger.info/warn/error` | 写日志（会自动带上任务前缀） |
| `scan.env` | 环境信息（见下） |
| `scan.pathPolicy` | `check(path)` / `isProtected(path)` |
| `scan.config` | 插件配置（一般直接用闭包里的 `config`） |

`draft` 字段：`path`（必填）、`size`、`risk`（覆盖任务默认风险）、`title`、`kind`（默认 `file`）、
`defaultSelected`、`note`（给用户看的提示）、`meta`（任意附加数据，供界面展示）。

规则：
- **单次扫描最多上报 `settings.scan.maxItemsPerTask` 项**（默认 20000），超出会被引擎截断，请在插件内做合理上限；
- 目录项也可以上报（`kind: 'directory'`），引擎会自动递归删除并检查是否包含受保护目录；
- 同一路径被多个任务上报时引擎会自动去重。

## 4. 自定义清理 `clean`（可选）

默认情况下引擎会自行删除 `kind` 为 `file` / `directory` 的项（并遵守隔离区与路径策略）。
当清理对象是**注册表项、命令行动作**等非文件对象时，必须实现 `clean`：

```ts
ctx.cleaner.define({
  id: 'my-registry-task',
  // ...
  scan(scan) {
    scan.emit({ path: 'HKEY_CURRENT_USER\\Software\\Foo\\Bar', kind: 'registry', size: 0, risk: 'caution' })
  },
  async clean(items, cleanCtx) {
    const results = []
    for (const item of items) {
      if (cleanCtx.dryRun) { results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 }); continue }
      if (cleanCtx.signal.aborted) break
      const ok = await regExport(item.path, `${cleanCtx.env.dataDir}\\backup\\x.reg`)   // 先备份
      results.push({ itemId: item.id, path: item.path, ok, bytes: 0, error: ok ? undefined : '导出备份失败' })
    }
    return results
  },
})
```

`cleanCtx` 提供 `signal`、`dryRun`、`mode`（`delete`/`quarantine`）、`quarantineDir`、`env`、`pathPolicy`、`throwIfAborted()`。
必须在 `dryRun` 时只统计不执行。

## 5. 环境对象 `ctx.system.env`

| 字段 | 说明 |
| --- | --- |
| `platform` / `arch` | `win32` / `x64` |
| `elevated` | 是否管理员权限 |
| `username` | 当前用户名 |
| `systemDrive` | `C:` |
| `windowsDir` | `C:\Windows` |
| `programFiles` / `programFilesX86` / `programData` | 对应系统目录 |
| `appData` / `localAppData` | `%APPDATA%` / `%LOCALAPPDATA%` |
| `userProfile` | 用户主目录 |
| `dataDir` | 应用数据目录（可写） |
| `drives` | 固定磁盘盘符数组，如 `['C:', 'D:']` |
| `get(name)` | 读取环境变量 |

## 6. 可用工具（`@cordclean/utils`）

```ts
import {
  // 路径
  normalizePath, pathKey, isSubPath, toLongPath, driveOf, parentPath, isAbsolutePath,
  // 遍历
  walk, folderSize, exists, safeStat, safeLstat,
  // 文件操作
  measurePath, inspectPath, deletePath, moveFile, describeDeleteError,
  // 异步
  mapLimit, Pool, sleep, errorMessage, errorCode,
  // 命令与注册表
  runCommand, powershell, reg, regQuery, regExport, regDeleteKey, regDeleteValue, regAddValue,
  parseRegValues, parseRegSubKeys,
  // 哈希
  sha256, hashFile,
} from '@cordclean/utils'
```

`@cordclean/shared` 还提供 `formatBytes`、`basename`、`hashString`、`itemId`、`maxRisk`、`CATEGORIES`、`RISK_META` 等纯函数与常量。

## 7. 安全红线（必须遵守）

1. **不要删除**：`System32`、`WinSxS`、`Program Files`、`ProgramData`、用户文档/桌面/图片/视频/音乐/下载、`AppData\Roaming`、回收站目录本身。这些路径由 `pathPolicy` 拦截，插件不要试图绕过。
2. **不要跟随符号链接/联接点**：`walk()` 默认跳过；自行遍历时也必须用 `lstat` 判断。
3. **不要递归删除未声明的目录**：只上报自己 `addRoot()` 过的目录下的内容。
4. **默认不勾选**：风险等级为 `caution` / `risky` 的项要设置 `defaultSelected: false`。
5. **需要管理员权限的操作**（清空回收站、写 HKLM、Prefetch）要在 `note` 中说明，并在 `env.elevated === false` 时降级处理而不是抛错。
6. **所有清理都必须幂等、可跳过**：文件被占用时返回失败而不是让整个任务崩溃。
7. **不要依赖「插件是沙箱」**：内置插件与内核同进程，属于受信任代码；原生外部插件通过 `ctx.plugin()` 加载，拥有完整 Cordis ctx（与内置同权）；只有旧式 worker cleaner 插件由 worker 做故障隔离，且不会获得清空白名单（`addClearRoot`），`targets` 必须落在能力声明的 `fsRoots` 内。
   安全边界与残余风险见 [威胁模型](threat-model.md) 与 [通用插件框架](generic-plugin-framework.md)。

### 6.1 AI 插件工坊生成的原生 Cordis 插件契约

AI 工坊默认生成**原生 Cordis 通用插件**（P1 起），由 `PluginManager.installNativePlugin()` 通过 `ctx.plugin()` 加载：

- 入口是单文件 ESM：`export const name = "kebab-case"`、`export const kind = "cleaner|widget|active|desktop"`；
- 必须 `export function apply(ctx)`；按需声明 `export const inject = ["ui"]` / `["cleaner"]` / `["window"]`；
- 可通过 `export const contributes` 提供 `overviewCards`、`statusItems`、`commands`、`pages`；
- UI 数据用 `ctx.ui.resolve(name, id, fn)`，命令用 `ctx.ui.command(name, id, fn)`，主动事件用 `ctx.ui.emit/notify`；
- 需要第三方依赖时，生成结果带 `dependencies: { 包名: "semver" }`，安装到 `generated-plugins/<name>/node_modules`；
- 不能使用 `defineCleanerPlugin`，不能 import `@cordclean/*`、`@cordisjs/*` 或未在 `dependencies` 声明的包；
- 静态检查不通过时工坊会带着错误自动重试；安装前会再次校验并真实加载。

旧式零依赖 worker cleaner 契约仍兼容：`export default { name, version, capabilities, Config, setup }`，但新生成默认走原生契约。


AI 工坊生成的 v2 插件包可以包含多个入口/辅助模块。包内相对 `import` 必须写出完整扩展名并与包内文件路径精确一致（例如 `import { x } from './lib/x.mjs'`）；Node ESM 不会自动补 `.mjs`、`.js` 或 `/index`。入口和所有 helper 脚本都会在生成阶段及宿主安装前分别执行语法检查。所有注册、事件监听和定时器都应使用 `ctx.effect()` 管理生命周期。

> 安全提醒：原生插件拥有完整 Cordis/Node 权限；插件 iframe 页面与独立 BrowserWindow 只是 UI 隔离，不是插件沙箱。第三方 npm 包与插件拥有相同权限；禁用安装脚本只能阻止安装期脚本，不能阻止包代码在 import 时执行。请只安装你信任的依赖，见 [威胁模型](threat-model.md) §3.2。

**残留清理**：依赖安装、静态校验或插件加载任一步失败，宿主会卸载已部分注册的插件并删除本次生成的 `generated-plugins/<name>/`（含 `node_modules`）；卸载外部插件时也会删除对应文件/目录；原生插件路径持久化到 `settings.plugins[id].externalPath`，重启自动加载；启动时会清理没有持久化记录的工坊残留。npm/pnpm 自身的全局下载缓存不会删除——它是共享缓存，不属于某个插件。

校验规则在 `packages/shared/src/plugin-code.ts`（`mode: 'native' | 'worker'`），生成端、安装端、测试共用同一套。

## 8. 自测方式

新建 `scripts/check-<id>.ts`：

```ts
import os from 'node:os'
import path from 'node:path'
import { createApp } from '@cordclean/core'
import { formatBytes } from '@cordclean/shared'

const app = await createApp({ dataDir: path.join(os.tmpdir(), 'cc-' + Date.now()), logLevel: 'warn' })
const report = await app.ctx.cleaner.scan({ taskIds: ['<task-id>'] })
console.log('items', report.items.length, formatBytes(report.stats.bytes), 'errors', report.errors.slice(0, 3))
for (const item of report.items.slice(0, 5)) console.log(formatBytes(item.size), item.path)
await app.dispose()
```

执行：`pnpm exec tsx scripts/check-<id>.ts`

> 注意：**只做扫描（scan）验证，不要在自测中执行真实的 `clean()`**，以免误删本机文件。
> 如需验证清理逻辑，请使用 `dryRun: true`。

## 9. 另一种扩展方式：加一条规则（不用写代码）

从规则库（`rule-pack`）引入起，清理能力有两种扩展粒度（当前规则库含 catalog <!--cc:catalogCategories-->28<!--/cc:catalogCategories--> 类 / <!--cc:catalogRules-->265<!--/cc:catalogRules--> 条 + extra <!--cc:extraCategories-->9<!--/cc:extraCategories--> 类 / <!--cc:extraRules-->130<!--/cc:extraRules--> 条，合计 <!--cc:ruleCategories-->37<!--/cc:ruleCategories--> 类 / <!--cc:rules-->395<!--/cc:rules--> 条；`includeDeep` 默认关闭时装载 35 类 / 344 条）：

| 方式 | 适用场景 | 成本 |
| --- | --- | --- |
| 写插件 | 需要自定义扫描/清理逻辑（回收站解析、重复文件、注册表、浏览器 profile） | 一个包 + 测试 |
| 加规则 | 只是"清某个目录/某类文件"，带条件（年龄/大小/深度） | 一段 JSON |

加规则的步骤：

1. 在 `packages/plugins/rule-pack/rules/catalog.json`（原始导入）或 `extra.json`（扩充）对应分类的 `rules` 数组里加一条：

```json
{
  "id": "system_temp-99",
  "name": "某软件缓存",
  "risk": "safe",
  "source": "builtin",
  "version": 1,
  "target": {
    "type": "clear_dir",
    "path": "%LOCALAPPDATA%/Vendor/App/Cache",
    "skipIfInUse": true
  }
}
```

2. 校验：`pnpm exec tsx scripts/audit-rules.ts`（结构错误、死目标、重复、被策略拦截都会报出来）；
3. 重启应用或热重载 `rule-pack`，界面上出现新的清理项。

注意事项：

- `clear_dir` 表示**清空内容、保留目录**；要删目录本身用 `delete_dir`；
- 位于受保护目录内部的目标（如 `C:\Windows\System32\LogFiles`）请用 `clear_dir`，
  规则包会自动登记"清空白名单"，目录本身仍然不可删；
- 高风险清理（浏览器 Cookie/密码、用户文档下的内容）请放到 `risky` 分类，
  它默认不装载，需要 `settings.rules.includeRisky = true`；
- 只想在"深度模式"生效的规则加 `"deepOnly": true`。

## 10. 让插件出现在宿主侧边栏（`client.nav`）

v0.12.0 起，插件可以在清单里声明导航入口，宿主据此在侧边栏生成「插件页面」分组；不需要改宿主代码。

```json
{
  "ui": {
    "pages": [{ "id": "dashboard", "title": "清理面板", "entry": "client/index.html" }],
    "nav": { "group": "插件页面", "label": "清理面板", "icon": "sparkle", "order": 30 }
  }
}
```

- `label`/`icon`/`order` 只影响展示，页面路由仍是 `#plugin/<pluginId>/<pageId>`；
- 图标名必须来自宿主的 `PLUGIN_NAV_ICONS` 白名单（`puzzle/home/broom/flask/sparkles/clock/gear/scan`），未定义的名字会被静态检查拦下；完整图标契约见 [界面设计系统](ui-design-system.md#6-图标系统)；
- 页面运行在沙箱 iframe 内，需要宿主数据时用 §7 的 bridge 契约，不要假设同源。

### 10.1 插件品牌图标（v0.30.0）

v2 插件包可以在 `plugin.json` 顶层声明一个可选的品牌图标；它与 `client.nav.icon`（侧边栏线性图标）是两套用途：

```json
{
  "id": "dev-cache",
  "icon": "./icon.svg"
}
```

- 推荐 36×36、透明底、自包含的 `icon.svg`；也支持 `.png` / `.jpg` / `.jpeg` / `.webp`，单个图标 ≤64 KiB。
- 宿主在扫描/加载包时把它读成 data URL，插件卡片左侧 36×36 品牌位通过 `<img>` 展示；不会把 SVG 注入宿主 DOM，也不影响未声明该字段的插件（按类别回退图标，最后回退 `puzzle`）。
- 路径必须是包内相对路径；越界路径/不支持的扩展名属于清单校验错误。文件缺失、无法读取或超限只记录 warning 诊断，不阻塞文字元数据与插件加载。
- 该字段只用于展示，不是签名、来源证明或可信声明；安装前仍需按 [v2 插件包规范](plugin-package-v2.md) 审阅权限与源码。

### 10.2 本地化文案与详情文档（v0.31.0）

插件包（bundle）可以把展示元信息做成只读数据，宿主读取时**不激活、不执行插件代码**：

```json
{
  "icon": "./icon.svg",
  "locale": "zh-CN",
  "detail": "docs/FALLBACK.md",
  "description": "manifest 里的默认描述"
}
```

```text
locale/zh-CN.json   { "meta": { "title": "开发缓存清理", "description": "…", "detail": "docs/DETAIL.zh-CN.md" } }
locale/en-US.json   { "meta": { "title": "Developer cache cleanup", "description": "…", "detail": "docs/DETAIL.en-US.md" } }
docs/DETAIL.zh-CN.md / docs/DETAIL.en-US.md
```

- `meta.title`（1..120 字符）、`meta.description`（1..512 字符）与 `meta.detail`（包内 `.md/.markdown` 路径）均为可选字段；某个字段无效只丢弃该字段并记录诊断，其他有效文本继续展示。
- 语言回退：请求语言逐级前缀 → 清单 `locale` 默认语言 → `en-US`/`en` → 任意可用 locale；缺 locale 时回退 `manifest.name` / `manifest.description`，缺 `meta.detail` 时回退 `manifest.detail`。
- `locale/` 最多 16 个 JSON，每个 ≤64 KiB；详情 Markdown ≤256 KiB，必须经 realpath 确认位于插件包内。读取失败（`plugin-locale-*` / `plugin-detail-*` 诊断）不阻止加载。
- 插件卡会使用本地化标题、描述与品牌图标；有详情时出现“详情”按钮，以无 `v-html` 的 `DetailMarkdown` 在 R28 弹窗内展示；有诊断时显示提示徽标。
- 契约细节与 RPC `plugins/bundle` 见 [bundle 展示元信息](bundle-manifest.md)。

### 10.3 声明式 slots 贡献（v0.32.0；v0.34.0 扩展 overview.system 与 info；v0.35.0 info dashboard；v0.36.0 cleaner 摘要）

宿主声明固定的 `list` slots，插件通过 `contributes.slots`（包模块导出，或原生插件 `ctx.ui.register`）向它们贡献声明式卡片；宿主用 `UiSlotOutlet.vue` 统一渲染：

| slot | 位置 | 渲染类型 |
|---|---|---|
| `overview.cards` | 概览页插件卡片区（兼容旧 `overviewCards`） | `metric` / `text` / `list` / `progress` / `info` |
| `overview.banners` | 概览统计卡上方的扩展提示区 | 同上 |
| `overview.system` | 概览统计卡下方通栏的「电脑信息」区；内置 `system-info` 插件（in-process widget，默认启用，独立启停）在此贡献实时仪表盘（v0.36 起独立的重复磁盘卡已移除，磁盘明细由该仪表盘统一承载） | 同上；`info` 为键值网格（≤24 行）或可选 dashboard |
| `plugins.header` | 插件页标题/操作区下方的扩展提示区 | 同上 |

```js
// index.mjs（worker 包静态 fallback；native 插件可在 apply 中 ctx.ui.resolve 取数）
export const contributes = {
  slots: [{
    slot: 'plugins.header', id: 'dev-cache-tip', type: 'text', title: '开发缓存提示',
    description: '来自 dev-cache 的提示', fallback: '缓存超过 500 MB 时建议清理', order: 20,
  }],
}
```

- `order` 越小越靠前（-1000..1000 整数）；同 order 按注册顺序。带 `resolve` 的项通过既有 `ctx.ui.resolve(pluginId, id)` 取数；省略 `resolve` 时使用 `fallback`，不请求解析器。
- `type='info'` 的 resolver/fallback 数据：`{ rows: [{ label, value, hint?, tone?: 'default'|'good'|'warn'|'danger' }], updatedAt?, dashboard? }`。`rows` 继续渲染为两列键值网格（≤24 行），适合电脑信息、环境摘要等只读快照。可选 `dashboard` 结构为 `{ uptime: { seconds, collectedAt, bootAt? }, metrics: [{ id, label, value, hint?, percent?, tone?, trend? }], disks?: [{ mount, total, used, free, percent, system? }], groups?: [{ title, rows }], note? }`：宿主按 uptime 锚点用本地时钟每秒走时、为 metrics/disks 绘制进度条、用 `trend` 画趋势柱、并展示分组档案与说明；`ui-info-model.ts` 会重新校验数量（≤4 指标、≤24 趋势点、≤8 磁盘、≤4 分组×8 行）、长度/tone/百分比范围，缺失或非法时安全回退 `rows`。
- 刷新建议：`refreshMs` 控制 resolver 轮询（最小 1 秒）；运行时长等可本地推演的数据用 `uptime` 锚点交宿主走时，不要为每秒走秒额外发 RPC。`UiSlotOutlet` 在页面隐藏时暂停轮询，切回前台立即补采，同一卡片不会叠加并发请求；失败保留上次成功数据并按周期重试。
- **清理插件也可贡献只读摘要（v0.36.0）**：内部插件使用 `defineCleanerPlugin({ name, setup, contributes, ... })`（或直接导出 `contributes`），在 `setup` 中用 `ctx.effect(() => ctx.ui.resolve(name, '同一个 resolve 值', fn))` 注册解析器；`inject` 需包含 `'ui'`。内置 `large-files` 2.0 是 worker cleaner 参考：扫描结束时在内存聚合候选数量、最大目录、文件类型、最大文件、较早文件与扫描状态，提供 `metric` + `list` 两个概览摘要卡片；禁用/重载自动撤回，worker 与 `CORDCLEAN_BUILTIN_WORKER=0` 进程内回退都登记同一 `contributes`。摘要不得成为绕过内核删除授权的入口；外部 AI 生成的 cleaner 同样可 `export const contributes`，但仅做只读摘要。
- 插件页“查看概览卡片”同时统计旧 `overviewCards` 与 `overview.*` 的 slots 贡献；未扫描/无数据时请返回可读占位文案或 fallback，不要返回空列表造成空白卡。
- 每个贡献必须有 `slot`、`id`、`type`、`title`；同一插件同一 slot 的 id 不可重复；未知 slot/非法字段会使该插件启用失败（宿主报错），不会静默渲染。
- 生命周期沿用 Cordis/PluginManager：禁用/卸载即移除该插件的所有 slot 贡献。旧 `overviewCards`/`statusItems` 不变。
- 这是受控数据契约，不是任意 Vue/React 组件注入；自定义复杂 UI 仍使用沙箱 iframe 页面（§10）。

### 10.4 声明式官方 bundle 与 JSON bundle patch（v0.32.0）

- 成员/展示信息由 `bundles/official/bundle.json` 声明；`cordis.patch.json` 是该 bundle 的 JSON patch（DSH 语义的声明式子集），`pnpm plugins:generate` 校验后生成 `BUILTIN_BUNDLE` 与 `BUILTIN_BUNDLE_PATCH`。
- 官方 patch 通过 `insert` 声明全部 13 个受信任内置行（12 worker + in-process `system-info`）、`disabled` 决定默认启用；运行期可叠加 `dataDir/bundle.patch.json` 用户层更新 `disabled`/`config`。`config` 为纯 JSON 整块替换；不支持 YAML/`!!js`/动态模块/HMR，也不能引用未受信插件。
- 用户已保存的 `settings.plugins[id]` 优先于 patch 默认值；坏 overlay 不阻塞启动。外部 v2 插件包不进入 bundle patch 自动安装/授权。
- 详见 [bundle 展示元信息](bundle-manifest.md)（§2.3）与 [插件组织评估](plugin-organization-evaluation.md)。
