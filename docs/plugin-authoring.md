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
3. **不要递归删除未声明的目录**：只上报自己 `addRoot()` 过的目录下的内容。v0.8.0 起分析类插件还要区分根来源：扫描可用 `analysis.roots + analysis.readOnlyRoots`，但**只能为 `analysis.roots` 声明清理辖区**；只读分析根下的项由路径策略以 `outside` 拒绝（参考 `large-files` / `duplicates` / `empty-dirs` 的 `cleanupRoots()`）。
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

### 7.1 让插件出现在宿主侧边栏（v0.9.0 起）

插件页面是一等导航参与者，有两种声明方式，效果都是「启用后在侧边栏『插件页面』分组出现入口，点击在主内容区打开」：

| 方式 | 声明 | 入口标题 |
| --- | --- | --- |
| v2 插件包页面 | `plugin.json` 里 `client: { "mode": "page", "entry": "client/index.html" }` | `manifest.name` |
| 运行时贡献 | `export const contributes = { pages: [{ id, title, mode: "iframe", html }] }` | `page.title` |

约束（越界会被宿主拒绝或直接不渲染）：

1. 页面运行在 `sandbox="allow-scripts"` 的 iframe 内，**没有** `allow-same-origin`：读不到宿主 DOM/localStorage/cookie，也不能直接调 RPC；
2. 与宿主通信只走 `postMessage` 的 `cordclean/plugin-page` 消息，type 必须在契约内，未知消息会被丢弃；
3. 只能新增自己的页面入口，**不能注册、修改、隐藏或重排核心导航**（概览 / 扫描与清理 / 插件 / AI 插件工坊 / AI 清理顾问 / 历史与隔离区 / 设置）；需要多 section 导航时在页面内部自己实现；
4. 插件停用/卸载后入口立即消失，原路由只显示「插件已停用」的可恢复提示，不保留页面状态；
5. 页面内不要假设自己能拿到宿主的样式或组件：Element Plus 的样式不会注入 iframe，请自带样式。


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

从规则库（`rule-pack`）引入起，清理能力有两种扩展粒度（当前规则库含 catalog 28 类 / 265 条 + extra 9 类 / 130 条，合计 37 类 / 395 条，默认装载约 31 类 / 306 条）：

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
