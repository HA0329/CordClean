# 插件包规范 v2（`plugin.json`）

> 状态：**Step 1–6 已实现**——清单契约与校验、目录扫描、兼容性检查、安装事务、PluginManager 接入、管理面（RPC + 插件页审阅安装）、客户端资源加载、AI 工坊产出 v2 插件包，以及文档/测试/发布打包验收。
>
> 实现位置：
> - 契约与校验：`packages/shared/src/plugin-manifest.ts`
> - 目录扫描：`packages/core/src/domains/kernel/plugin-package.ts`
> - 安装事务：`packages/core/src/domains/kernel/plugin-installer.ts`
> - 生命周期接入：`packages/core/src/domains/kernel/plugins.ts`
> - 测试：`tests/plugin-manifest.test.ts`、`tests/plugin-package.test.ts`、`tests/plugin-installer.test.ts`、`tests/plugin-package-manager.test.ts`

## 1. 目标

v1 的外部插件是**单文件**（`<name>.mjs` 或 `<name>/plugin.mjs`），元数据靠模块导出推断。这带来四个限制：

1. 不能携带页面/样式/本地化/测试等资源（静态检查禁止相对 import）；
2. 安装前无法回答「它要什么权限、兼容哪个宿主版本、贡献了什么」；
3. 无法做版本升级/降级、兼容性拒绝与安装回滚；
4. AI 生成物只能是一个文件，无法长成真正的插件项目。

v2 把插件升级为**目录 + 清单**：`plugin.json` 是安装、启用、展示、审计的唯一事实来源；旧版单文件插件保留，扫描时合成为 apiVersion=1 的兼容清单。

## 2. 包目录结构

```
plugins/<id>/
  plugin.json          # 必需：清单
  index.mjs            # 默认入口（entry 可改）
  client/              # 可选：client.mode=page 的客户端资源
    index.html
  config.schema.json   # 可选：配置 schema（后续设置页自动渲染）
  icon.svg             # 可选：品牌图标（manifest.icon）
  locale/              # 可选：<lang>.json 的本地化 meta（title/description/detail）
    zh-CN.json
    en-US.json
  docs/                # 可选：详情 Markdown（locale meta.detail / manifest.detail）
    DETAIL.zh-CN.md
  README.md            # 可选
```

`plugins/` 位于用户数据目录（`dataDir/plugins`），启动时扫描。`.staging/` 与 `node_modules/` 目录会被扫描器忽略。

## 3. `plugin.json` 字段

### 必填

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 2–40 位小写字母/数字/连字符；建议与目录名一致 |
| `name` | string | 展示名，≤64 字符 |
| `version` | string | 严格 semver（`1.2.0`、`1.2.0-beta.1`） |
| `apiVersion` | number | 必须为 `2`（旧版单文件插件走兼容模式，不写清单） |
| `engines.cordclean` | string | 宿主版本范围，semver range，如 `>=0.16.0 <2.0.0` |
| `kind` | enum | `cleaner` / `widget` / `active` / `desktop` / `integration` |
| `entry` | string | 包内相对路径，`.mjs`/`.js`，不能指向 `client/` |
| `permissions` | object | 见第 4 节 |
| `permissions.services` | string[] | 需要注入的宿主服务（可为空数组） |
| `permissions.network` | boolean | 是否声明需要网络 |
| `permissions.subprocess` | boolean | 是否声明需要子进程 |

### 可选

| 字段 | 类型 | 说明 |
|---|---|---|
| `description` | string | ≤512 字符，插件页展示 |
| `icon` | string | v0.30.0：可选品牌图标，包内相对路径，`.svg`/`.png`/`.jpg`/`.jpeg`/`.webp`，建议 36×36 的 `icon.svg`；≤64 KiB，读取失败只产生诊断，不阻止加载（见 [界面设计系统 §6.3](ui-design-system.md#63-任务与插件图标)） |
| `locale` | string | v0.31.0：默认展示语言（BCP 47 风格，如 `zh-CN` / `en-US`）；可选，归一化后入库 |
| `detail` | string | v0.31.0：语言无关的备用详情 Markdown（包内相对路径，`.md`/`.markdown`）；`locale/<lang>.json` 的 `meta.detail` 优先 |
| `author` / `license` / `homepage` | string | 元信息；`homepage` 仅 http(s) |
| `client.mode` | enum | `none` / `declarative`（默认能力）/ `page` |
| `client.entry` | string | `page` 模式必填，必须在 `client/` 下，`.html/.htm/.js` |
| `client.nav` | object | v0.12.0：`page` 模式的宿主侧边栏入口元数据：`label`（1..24 字符，默认 `manifest.name`）、`icon`（`puzzle/home/broom/flask/sparkles/clock/gear/scan`，默认 `puzzle`）、`order`（-1000..1000 整数，较小者靠前，默认 0） |
| `configSchema` | string | 包内 `.json` 相对路径（当前用于声明/展示配置 schema；运行时默认值与校验由入口模块导出的 `Config` 提供，见 §3.1） |
| `contributes` | object | `tasks` / `overviewCards` / `slots` / `pages` / `statusItems` / `commands`，每项为 kebab-case id 数组（每类 ≤64）；`slots` 为 v0.32.0 的声明式 slot 预览 id，实际对象在入口模块 `export const contributes.slots` 中 |
| `dependencies` | object | 插件自己的 npm 依赖，名称 → semver 范围（沿用 `plugin-code.ts` 的校验：≤8 个、不能是路径/git/URL、不能依赖框架内部包） |

示例：

```json
{
  "id": "dev-cache",
  "name": "开发缓存清理",
  "version": "1.2.0",
  "description": "清理 npm/pnpm/yarn 缓存，只报告可恢复项",
  "icon": "./icon.svg",
  "locale": "zh-CN",
  "detail": "docs/DETAIL.zh-CN.md",
  "author": "CordClean",
  "license": "MIT",
  "apiVersion": 2,
  "engines": { "cordclean": ">=0.16.0 <2.0.0" },
  "kind": "cleaner",
  "entry": "index.mjs",
  "client": { "mode": "declarative" },
  "permissions": {
    "services": ["cleaner", "ui", "system"],
    "fsRoots": ["%LOCALAPPDATA%\\npm-cache", "%LOCALAPPDATA%\\pnpm\\store"],
    "network": false,
    "subprocess": false
  },
  "contributes": {
    "tasks": ["dev-cache"],
    "overviewCards": ["dev-cache-card"],
    "slots": ["dev-cache-hint"]
  }
}
```

## 3.1 模块契约（`apply` / `Config` / worker 子集）

入口模块导出 `name`、`kind`、`inject`、`apply(ctx, config)`，按需导出 `contributes` 与 `Config`：

- **运行时范围（v0.19.0+；v0.22.0 A 类、v0.23.0 B 类、v0.24.0 broker、v0.25.0–v0.26.0 C 类全部）**：外部 v2 `cleaner`/`widget`/`active` 在 `worker_threads` 中运行，支持 `cleaner`、`ui`、`system`、`pathPolicy` 与只读 `settings`（v0.22.0 起 `settings.onChange` 接收宿主快照推送）；`window`/`rules`/`evaluator`/`history`/`quarantine`/`compensate`/`executor`/`recycleBin`/`ai`/`aiContext`/`egress` 只属于 `desktop`/`integration` 或 C 类 trusted-core 内置插件。**A 类 4 个纯扫描（`shortcuts/large-files/duplicates/empty-dirs`，v0.22.0）与 B 类 4 个 privileged（`recycle/startup/registry/leftovers`，v0.23.0）可信内置插件使用同一 NativeWorkerProxy（可信内置 worker 包，不是外部安装包；B 类 custom clean 经宿主受控桥、deleteInternal 与注册表/备份经宿主受控 broker，v0.24.0）**；C 类 4 个已全部迁为可信内置 worker：`rule-pack`（v0.25.0）与 `scheduler`/`ai`/`ai-workshop`（v0.26.0）经显式 C 服务桥（rules/evaluator/cleaner/plugins/settings/egress/aiContext）、async 事件桥与 Service 代理（ctx.ai/ctx.aiWorkshop）运行并由宿主审计；**12 个可信内置 worker + v0.34.0 的 1 个 in-process 可信内置 widget `system-info`（只读电脑信息，经 `overview.system` 展示）**；`desktop`/`integration` 保持宿主进程内；
- **配置（`Config`）**：worker 插件推荐导出 `export function Config(raw) { const v = raw && typeof raw === 'object' ? raw : {}; return { /* 默认值 */, ...v } }`。宿主 `plugins/defaults` 调用它得到默认配置，插件页显示“支持配置”并可编辑 JSON；`plugins/config` 先调用 `Config` 校验/补默认值，再重启 worker 重新 `apply(ctx, config)`；`scan(scan)` 可通过 `scan.config` 读取。不导出 `Config` 的插件不可配置。`desktop`/`integration` 的 `Config` 需 Schemastery `~standard` 兼容（自动生成的插件可不导出）。
- **清理任务**：`kind=cleaner` 通过 `ctx.cleaner.define({..., scan})` 注册任务，只 `scan.emit` 候选；外部 worker 与 A 类只读 worker **不得提供 `clean` 回调**（worker 在 `define` 阶段拒绝）；仅信任清单 `workerCustomClean: true` 的可信内置 B 类 privileged worker 可在宿主受控 clean 桥下定义 `clean`，其中 `deleteInternal` 与注册表/备份操作仍须经宿主代理；
- **副作用**：解析器、命令、事件监听、定时器必须通过 `ctx.effect` 注册并在 dispose 清理；`worker` 内 `ctx.on/ctx.emit` 为插件本地事件总线，`ctx.ui.emit/notify` 转发到宿主；
- **声明式 UI / slots（v0.32.0；v0.34.0 扩展；v0.35.0 info dashboard；v0.36.0 cleaner 摘要）**：入口模块按需 `export const contributes = { overviewCards, slots, pages, statusItems, commands }`。`slots` 项为 `{ slot, id, type, title, description?, resolve?, fallback?, refreshMs?, unit?, max?, order? }`，slot 仅限宿主声明的 `overview.cards` / `overview.banners` / `overview.system` / `plugins.header`；`type` 支持 `metric/text/list/progress/info`（`info` 的数据为 `{ rows: [{ label, value, hint?, tone? }] }` 键值网格、≤24 行；可选 `dashboard` 承载受控的实时 uptime、metrics、disks、groups、note，结构非法时回退 rows）；`order` 为 -1000..1000 整数；同一插件同一 slot 的 id 不可重复，未知 slot/非法字段会使启用失败；带 `resolve` 用 `ctx.ui.resolve(name, id, fn)` 取数，省略 `resolve` 用 `fallback`；旧 `overviewCards` 兼容渲染在 `overview.cards`。内置 `system-info`（in-process widget，v2.0.0）是 `overview.system` + `info` 实时仪表盘的参考实现；可信内置 cleaner `large-files` 2.0（worker）是 cleaner 只读摘要 slots 的参考实现（概览 metric/list 卡片，进程内回退同样登记 contributes）。完整契约见 [插件开发规范 §10.3](plugin-authoring.md) 与 [插件组织评估](plugin-organization-evaluation.md)；
- **展示元数据（v0.31.0）**：manifest 可选 `icon` / `locale` / `detail`，包内可选 `locale/<lang>.json` 与详情 Markdown；读取结果通过 `PluginInfo.display` 暴露并在插件卡/详情弹窗展示；读取失败只产生诊断、不阻止加载；只用于展示，不是签名或可信证明。详见 [bundle 展示元信息](bundle-manifest.md) 与 [界面设计系统 §6.3](ui-design-system.md)；
- **bundle patch（v0.32.0）**：`bundles/official/cordis.patch.json` 只作用于受信内置插件行；外部 v2 插件包不是 patch 行，不能通过 patch 自动安装/授权/替换模块；详见 [bundle 展示元信息 §2.3](bundle-manifest.md) 与 [插件组织评估](plugin-organization-evaluation.md)；
- **生成器**：AI 工坊提示词/契约已教模型按上述子集生成多文件插件、`Config` 默认值、声明式 UI 与页面 bridge；详细示例见 [docs/ai-prompts.md](ai-prompts.md) 与 `packages/plugins/ai/src/draft.ts`。

## 4. 权限声明

- `services`：允许的宿主服务集合，与 `plugin-code.ts` 的 inject 白名单一致：`ui`、`cleaner`、`window`、`settings`、`system`、`pathPolicy`、`rules`、`evaluator`、`history`、`quarantine`、`compensate`、`executor`、`recycleBin`、`ai`、`aiContext`、`egress`。未知服务直接拒绝。
- `fsRoots`：worker/清理类插件的可访问目录根（绝对路径或 `%VAR%` 模板；≤20 项；拒绝盘符根与 `..`）。
- `client.nav`（`page` 模式可选，v0.12.0）：`label`（1..24 字符，默认 `manifest.name`）、`icon`（白名单 `puzzle/home/broom/flask/sparkles/clock/gear/scan`，默认 `puzzle`）、`order`（-1000..1000 整数，较小者靠前，默认 0）；非法值使清单校验失败，非 page 模式声明只警告并忽略。
- `network` / `subprocess`：v2 **默认 false**；声明为 `true` 时会进入权限审阅/管理页展示，安装事务必须要求用户显式确认（`acknowledgePermissions`）。静态源码契约仍禁止网络/子进程代码模式；是否允许由安装端与人工审阅共同决定。
- **安装入口闸门（v0.18.0）**：`plugins/install-package`、`plugins/install-native`、`plugins/install` 与 `ai/plugin/install` 在 RPC 层都要求 `acknowledgePermissions: true`（缺失时拒绝，不落盘/不 import）；UI 安装弹窗要求勾选审阅确认后才启用安装按钮。`plugins/install` 与 `plugins/install-native` 在 import 前还会执行与工坊同一套静态校验（旧式 worker 用 `worker` 契约，原生单文件用 `native` 契约），失败直接拒绝。`eval` / `new Function` 已纳入静态契约禁止项（v0.18.0）；静态契约仍是文本/形状检查，不是沙箱。
- 权限声明是**安装前审阅**与**管理页展示**的依据，**不是运行时强制**。v0.28.0 起，Windows 外部 v2 包中 `kind=cleaner/widget/active` 默认在 **os-sandbox** 独立受限子进程运行（写/删边界 + Job；v0.29.0 参照 DSH 增加 world `FILE_DELETE_CHILD` 环境性删除拒绝与先挂起后入 Job；读/网络/子进程未隔离；helper 不可用/off 回退 worker_threads）；通过 RPC façade 代理 `cleaner/ui/system/pathPolicy/只读 settings`；任务只支持 `scan` 候选，宿主是唯一删除入口；详见 [os-isolation-runtime.md](os-isolation-runtime.md)。`desktop/integration` 与旧式单文件 native 插件仍在宿主进程内并拥有完整宿主用户权限；worker_threads 不是 OS 沙箱；v0.15.0 运行时能力守卫只覆盖 legacy worker 插件；签名/发布者信任/市场未实现。

## 5. 兼容性

- 清单 `apiVersion` 必须等于宿主当前支持的 `PLUGIN_API_VERSION`（当前为 2）；
- `engines.cordclean` 在安装/启用时用 `checkPluginManifestCompatibility()` 对照宿主版本；
- 不兼容时拒绝加载并给出可读原因（例如 `插件 dev-cache 要求 CordClean >=2.0.0 <3.0.0，当前版本 0.16.0`）；
- 旧版单文件插件合成为 `apiVersion=1`、`engines=*`，不参与 v2 兼容检查。

## 6. 客户端资源（Step 4 已实现）

- `client.mode=none`：无界面；
- `client.mode=declarative`：只通过 `ctx.ui` 注册声明式贡献（现有能力）；
- `client.mode=page`：包内自带 `client/` 目录，宿主按两种外壳提供：

| 外壳 | 加载方式 | URL 形式 |
|---|---|---|
| Electron | 主进程注册 `cordclean-plugin://` 自定义协议（standard/secure/supportFetchAPI） | `cordclean-plugin://<pluginId>/<client 内相对路径>` |
| Web | 宿主 HTTP 静态路由 | `/plugin-assets/<pluginId>/<client 内相对路径>` |

实现要点：

- 解析入口 `resolvePluginClientAsset()`（`packages/core/src/domains/kernel/plugin-package.ts`）：校验插件 id → 读清单确认 `client.mode=page` → 解码路径并拒绝 `..`/反斜杠/控制字符 → realpath 必须仍在 `client/` 内 → 必须是文件；
- 响应头：`Content-Type`、`Content-Security-Policy`（清单未声明 `network` 时 `connect-src 'none'`）、`X-Content-Type-Options: nosniff`、`Cache-Control: no-cache`；
- UI：`plugins/client-url` RPC 按外壳返回 URL；插件页用 `sandbox="allow-scripts"` 的 iframe 打开，页面脚本通过 `postMessage` 与宿主通信；
- **v0.9.0 宿主侧边栏入口**：启用 `client.mode=page` 的 v2 插件包后，宿主自动在左侧边栏顶部新增独立「插件页面」分组（条目标题默认取 `manifest.name`；v0.12.0 起可用 `client.nav.label/icon/order` 自定义入口展示，仍只影响「插件页面」分组，不能修改核心导航）；点击在主内容区以 iframe 打开 `client/index.html`，路由为 `#plugin-page/<encoded-pluginId>`，支持 hash 深链接/刷新/前进后退。插件禁用或卸载时入口自动消失，停留路由显示可恢复提示。插件只能追加到该分组，不能修改/替换核心导航（概览/清理/插件/工坊/AI/历史/设置），不能注入宿主 DOM；运行时 `contributes.pages[]` 也会自动进入同一分组（标题取 `page.title`，路由 `#plugin-page/<pluginId>/<pageId>`）。
- 父页面 CSP `frame-src` 已加入 `cordclean-plugin:`；Electron 主进程在 app ready 前注册 scheme 权限，随后 `protocol.handle()` 提供资源。

## 7. 旧版单文件插件
- 扫描器把 `plugins/*.mjs|js` 记为 legacy 候选，用 `createLegacyPluginManifest()` 合成清单；
- `generated-plugins/` 下的 AI 工坊产物继续可用，Step 5 起工坊改为产出 v2 包（同时保留单文件快捷模式）；
- 旧插件在管理页标记为「兼容模式」，迁移时提示升级为包。

## 8. 安装事务（Step 2 已实现）

```
选择包目录
  → 读取并校验 plugin.json（语法 + 契约 + apiVersion/engines 兼容）
  → 静态检查入口源码（体积上限 + 不支持子进程/网络/直删/动态代码执行等）
  → v0.14.0：全包审计全部服务端 .mjs/.js（helper 用 entryShape:false 的通用危险 API/import 画像）与相对导入
  → 复制到 plugins/.staging/<id>-<ts>/（拒绝符号链接；限制文件数/体积/深度）
  → 复查暂存副本（清单 + 入口 + 全包审计）
  → 原子 rename 到 plugins/<id>/（同盘）
  → 任一步失败：清理暂存目录；升级失败恢复旧版本
```

要点：

- 已存在同 id 时默认拒绝（`already-installed`）；显式 `upgrade: true` 才替换，旧版本移到 `plugins/.trash/<id>-<ts>/`，可人工回滚；
- v0.18.0 起 `plugins/install-package` RPC 需要显式 `acknowledgePermissions: true`；UI 插件包弹窗在审阅后必须勾选确认，未勾选时安装按钮禁用。该确认是 RPC 层强制闸门，不是仅 UI 提示；
- v0.18.0 起 `plugins/install`（旧式 worker 单文件）与 `plugins/install-native`（原生 Cordis 单文件）RPC 同样强制确认，并在 `import()` 前用 `validatePluginCode` 执行静态校验；`install-native` 不接受绕过原生 Cordis 契约的单文件。内部可信调用（AI 工坊已校验路径、持久化自动重载）不经过该 RPC 包装；
- 卸载默认移入 `.trash`（`backup: false` 才直接删除）；
- **v0.19.0 Worker-first**：`kind=cleaner/widget/active` 的外部包启用时由 `NativeWorkerProxy` 在 worker_threads 中加载入口并执行 `apply(ctx)`；任务/UI 解析器/命令/`pathPolicy.addRoot` 由宿主按消息注册并随停用/卸载/崩溃回收。worker 任务只支持 `scan` 候选，**传入 `clean` 回调会在 `define` 阶段被拒绝**；文件/目录删除仍只走宿主清理引擎/补偿链/执行器。`kind=desktop/integration` 保持宿主进程内加载；配置更新会先在当前 worker 校验，再重启 worker 重新 `apply`；
- 启动时扫描 `dataDir/plugins` 并登记为 `external:<id>` 记录，按 settings 的 `enabled` 自动启用；
- v0.14.0 起启用/重载前除入口复查外，还会重新审计包内全部服务端脚本与相对导入（防止安装后 helper 被替换绕过）；这只属于 native 插件的静态边界，不是运行时沙箱；
- v0.13.0 起可用 `pnpm plugin:test <插件包目录>` 在安装前本地自检（静态审计 + 临时暂存演练；不执行代码、不安装依赖；`--no-stage` 可跳过暂存演练）；testkit 与安装端共用 `inspectPluginPackage`。详见 [plugin-testkit.md](plugin-testkit.md)；
- v0.21.0 起 AI 工坊提供**临时环境运行时测试器 MVP**（v0.28.0 支持 os-sandbox）：仅支持外部 v2 `cleaner/widget/active`，在临时数据目录 + 夹具中由独立子进程启动真实 worker（Windows 默认 os-sandbox，helper 不可用/off 回退 worker_threads），执行 install → enable → Config → 只读 scan → UI resolver/command → disable → uninstall；不调用 clean、不自动安装依赖；报告中的问题可按文件回喂 `repair-file`，经 Diff 预览确认后应用并重测；os-sandbox 只强制写/删+Job 边界（读/网络未隔离），不是完整 OS 沙箱；测试通过不等于安全认证或安装授权，详见 [workshop-runtime-tester-2026-12-18.md](verification/workshop-runtime-tester-2026-12-18.md)；
- 卸载/禁用会丢弃模块缓存；reload 会重新 import（生产 Node 用 `?v=` 缓存穿透，Vitest 的 Vite 模块缓存不穿透，仅测试环境差异）；
- 预留 `prepareStaging()` 钩子：Step 5 的依赖安装/冒烟测试在 stage 与 commit 之间执行。

`PluginManager` 对外新增（`ctx.plugins`）：

| 方法 | 作用 |
|---|---|
| `installPackage(sourceDir, { enable?, upgrade? })` | 安装 v2 插件包（校验 → 落盘 → 登记 → 启用） |
| `uninstallPackage(id)` | 停用 → 删除登记 → 目录移入 `.trash` |
| `packageProblems()` | 最近一次启动扫描发现的包问题（供管理页展示） |

安装日志与来源（本地导入 / AI 生成）写入 `plugins/.install-log.jsonl` 属于后续步骤（Step 5/6）。

### 管理面（Step 3 已实现）

RPC（`packages/shared/src/rpc.ts` + `packages/host/src/api.ts`）：

| 方法 | 作用 |
|---|---|
| `plugins/inspect-package` | 只读检查目录：清单、权限、警告、错误、已安装版本（不落盘） |
| `plugins/install-package` | 审阅通过后安装（stage → commit → 登记 → 启用） |
| `plugins/uninstall-package` | 卸载，目录移入 `.trash` |
| `plugins/package-problems` | 启动扫描发现的问题（管理页横幅） |

插件页（`packages/ui/src/views/PluginsView.vue`）：

- “安装插件包”按钮 → 输入目录 → 检查 → 展示名称/id/版本/类型/兼容范围/客户端模式/所需服务/可访问目录/网络与子进程；
- 存在错误时安装按钮禁用；警告（如声明网络/子进程）随审阅展示；
- 插件卡片展示“插件包 vX.Y.Z”和权限数量（悬停看服务列表）；
- 启动扫描失败时页面顶部显示“有插件包未能加载”横幅；
- 卸载 v2 插件包走 `uninstall-package`（保留 `.trash`），与旧工坊插件卸载区分。

兼容/权限/全包静态契约检查出现在：启动扫描、启用前（`loadModule`）、安装前（inspect/stage）、管理页展示与 `pnpm plugin:test`。
权限清单是**声明 + 审阅 + 展示**，不是运行时沙箱。v0.28.0 起 Windows 外部 v2 cleaner/widget/active 默认 os-sandbox 独立受限子进程（仅写/删+Job 边界；读/网络/子进程未隔离）；helper 不可用/off 回退 worker_threads（非 OS 沙箱）；desktop/integration 与旧式 native 仍在宿主进程内并拥有完整权限。v0.15.0 的 JS 层运行时能力守卫仅覆盖 legacy worker 插件；签名/发布者信任/插件市场仍未实现；见 [current-baseline.md](current-baseline.md) 与 [os-isolation-runtime.md](os-isolation-runtime.md)。

## 9. AI 工坊产出 v2 插件包（Step 5 已实现）

AI 工坊的产物从“单文件”升级为“v2 插件包”，但保留旧路径：

- **模型输出**：`emit_plugin` 工具新增可选 `manifest`（v2 清单）与 `files`（`[{path, content}]`，不含 `plugin.json`）。模型只给 `code` 也可以。
- **宿主归一化**（`packages/host/src/ai-plugin-package.ts`）：
  - 单文件草稿 → 自动合成清单：id 由 name 规范化，`apiVersion: 2`，`engines.cordclean: ^<当前版本>`，`kind` 取草稿，`entry: index.mjs`，权限服务从 `export const inject` 提取；
  - `files` 含 `client/index.html` → 自动声明 `client.mode=page`；
  - 校验：清单契约、文件路径安全（`/` 分隔、不越界）、单文件 ≤256 KB / 总数 ≤50 / 总体积 ≤4 MB、入口文件存在且通过静态契约、客户端页面存在、`plugin.json` 不允许出现在 files；
  - **依赖安装**：声明第三方依赖时，安装事务在 staging 内写入 `package.json` 并通过 `prepareStaging` 钩子执行 `npm/pnpm install --ignore-scripts`，把 `node_modules` 一起提交；用户必须先确认依赖清单。
- **安装**：写到 `dataDir/.ai-packages/<id>-<ts>/` → `PluginManager.installPackage()`（staging → commit → 登记 → 启用）→ 清理临时目录。安装前必须 `acknowledgePermissions: true`（UI 的“已阅读代码”勾选即视为权限确认）。
- **RPC**：`ai/plugin/validate` 与 `ai/plugin/install` 新增 `format` / `manifest` / `files` / `acknowledgePermissions`；结果增加 `manifest`。v0.18.0 起单文件兼容路径也强制 `acknowledgePermissions: true`（此前只对 package 路径强制），未确认时在写文件/导入前拒绝。
- **UI**：插件草稿审阅弹窗显示“v2 插件包 / id / 版本 / 兼容范围 / 权限服务 / 文件列表”，安装按钮复用安装事务；多文件包当前只支持编辑入口代码。v0.18.0 起 `installGate` 纳入本地静态安全检查结论：报告状态为 `blocked`（如发现 `eval`/子进程/直接写删等错误项）时禁用安装按钮并给出原因；`attention` 仅告警，需配合“已阅读清单与代码”确认。

## 10. 代码位置与后续路线

| 步骤 | 内容 | 状态 |
|---|---|---|
| 1 | 清单契约、校验器、目录扫描、兼容检查 | ✅ 已完成 |
| 2 | 安装事务 + PluginManager 接入（发现/启用/卸载） | ✅ 已完成 |
| 3 | 兼容/权限检查接入启动与启停、管理页展示与审阅安装 | ✅ 已完成 |
| 4 | 自定义协议 / HTTP 路由加载 `client/` 资源 | ✅ 已完成 |
| 5 | AI 工坊产出 v2 插件包 + 审阅 | ✅ 已完成 |
| 6 | UI、文档、测试、发布 | ✅ 已完成 |
| 7 | 入口元数据 `client.nav`、壳层统一贡献、全包静态契约、testkit、legacy worker 运行时守卫、安装 RPC 确认/静态闸门与安装前校验加固 | ✅ v0.9–v0.18（详见 [current-baseline.md](current-baseline.md)） |
| 7.1 | 外部 v2 `cleaner/widget/active` Worker-first（worker_threads + RPC façade、宿主唯一删除入口）；v0.19.0 当时 `desktop/integration` 与内置插件保持进程内（后续见 7.2/7.3） | ✅ v0.19.0（详见 [native-worker-runtime.md](native-worker-runtime.md)） |
| 7.2 | 可信内置 A 类 4 个纯扫描插件（shortcuts/large-files/duplicates/empty-dirs）Worker-first；settings 快照推送；`CORDCLEAN_BUILTIN_WORKER=0` 回退；产物 drift 门禁 | ✅ v0.22.0（详见 [native-worker-runtime.md](native-worker-runtime.md) §6、[builtin-a-workers-2026-12-19.md](verification/builtin-a-workers-2026-12-19.md)） |
| 7.3 | 可信内置 B 类 4 个 privileged 插件（recycle/startup/registry/leftovers）Worker-first；custom clean 宿主受控桥 + deleteInternal 代理；注册表/备份宿主 broker（v0.24.0）；C 类原 trusted-core 进程内状态已被 v0.25.0 推翻 | ✅ v0.23.0 / v0.24.0
| 7.4 | C 类迁出阶段 1：rule-pack 可信内置 worker + 显式 C 服务桥（rules/evaluator，workerCBridge 白名单）+ 宿主审计 | ✅ v0.25.0（详见 [native-worker-runtime.md](native-worker-runtime.md) §9、[c-worker-stage1-2026-12-19.md](verification/c-worker-stage1-2026-12-19.md)） |
| 7.5 | C 类全部迁出：scheduler/ai/ai-workshop worker + 服务/事件代理与审计；12 个内置 worker、0 个 in-process | ✅ v0.26.0（详见 [native-worker-runtime.md](native-worker-runtime.md) §10、[c-workers-complete-2026-12-19.md](verification/c-workers-complete-2026-12-19.md)） |
| 8 | 外部 cleaner/widget/active 的 **OS 级隔离**（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写/删边界） | ✅ v0.28.0 生产、v0.29.0 参照 DSH 加固（仅 Windows 外部 v2；world `FILE_DELETE_CHILD` 删除拒绝、先挂起后入 Job；默认 auto，required fail-closed，off/helper 缺失回退 worker_threads；读/网络/Node 子进程未隔离，不是完整 OS 沙箱；见 [os-isolation-runtime.md](os-isolation-runtime.md)） |

## 11. 验收记录（v0.6.0 历史快照）

- 自动化测试：**69 个文件 / 489 个用例全部通过**（新增 v2 相关 31+16+6+5+8+4 个用例，含端到端生命周期与旧版插件重启兼容）；
- 类型检查：`tsc -p tsconfig.json --noEmit`、`vue-tsc -p tsconfig.ui.json --noEmit` 均 0 错误；
- 构建：`pnpm build`（UI + Electron 主进程）成功；
- 发布包：`CordClean-v0.6.0/` + `CordClean-v0.6.0.zip`（源码 + 启动脚本 + 文档，不含 node_modules/dist）；
- Web 外壳冒烟：启动后 `/api/ping` 与 `app/info` 正常，插件页可加载 v2 管理 UI；
- 端到端：`tests/plugin-v2-e2e.test.ts` 走真实 HTTP RPC 覆盖 检查 → 安装 → client 资源 → 启停/重载 → 卸载、旧版单文件插件重启自动加载、AI 草稿包安装、13 个内置插件（12 worker + system-info）加载；
- 真实模型验收（2026-10-26）：cleaner / widget / active / 多文件 client 页面 4 类插件真实生成、安装、调用、卸载全部通过；desktop 草稿生成+校验通过（Web 外壳无 window 服务）；详见 [验收报告](verification/ai-workshop-live-test-2026-10-26.md)；
- 已知边界：Electron 自定义协议无法在无界面环境端到端验证（已验证编译与解析函数）；第三方依赖安装依赖网络与 npm/pnpm 可用性。
