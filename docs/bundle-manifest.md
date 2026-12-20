# Bundle 展示元信息、声明式清单与 JSON bundle patch（v0.31.0 → v0.32.0）

> 展示信息与成员清单是数据；v0.32.0 起另有独立的 `cordis.patch.json`（DSH bundle patch 的 JSON 子集）决定内置行默认启用与 config。不引入 YAML/`!!js` 表达式、动态模块或 HMR；取舍见 [插件组织评估](plugin-organization-evaluation.md)。

## 1. 两种对象

| 对象 | 形态 | 负责 |
|---|---|---|
| 内置官方 bundle | `bundles/official/bundle.json` + `cordis.patch.json` + `locale/` + `icon.svg` + `docs/` | 用声明式 JSON 列出可信内置插件、展示元信息与 JSON bundle patch；由生成脚本编译进 `packages/core/src/manifest.ts` |
| 外部 v2 插件包 | `plugin.json` + 可选 `icon` / `locale` / `docs/` | 一个包一个 bundle；运行时从包目录读取展示元信息，不执行插件代码 |

两者最终都通过 `PluginDisplayInfo`/`PluginBundleInfo` 把 **icon**（data URL）、**locale**（解析出的语言）、**detail**（Markdown 文档）交给界面。

## 2. 声明式官方 bundle

`bundles/official/bundle.json`：

```json
{
  "schemaVersion": 1,
  "id": "official",
  "name": "CordClean 官方清理套件",
  "description": "内置可信清理插件的声明式集合。",
  "icon": "icon.svg",
  "locale": "zh-CN",
  "detail": "docs/DETAIL.zh-CN.md",
  "plugins": ["rule-pack", "scheduler", "shortcuts", "recycle", "large-files", "duplicates", "empty-dirs", "leftovers", "startup", "registry", "ai-workshop", "ai"]
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `schemaVersion` | 是 | 必须为 `1` |
| `id` | 是 | 2..40 位小写字母/数字/连字符 |
| `name` / `description` | 否 | 缺省 locale 文案时的回退；≤64 / ≤512 字符 |
| `icon` | 否 | 相对 bundle 目录；`.svg/.png/.jpg/.jpeg/.webp`，≤64 KiB；生成时转 data URL |
| `locale` | 否 | 默认语言（BCP 47 风格，如 `zh-CN`）；缺省 zh-CN |
| `detail` | 否 | 默认语言的语言无关 Markdown 备用路径（相对 bundle 目录，`.md/.markdown`） |
| `patch` | 否 | v0.32.0：可选 Cordis JSON patch 路径（相对 bundle 目录，`.json`）；官方 bundle 指向 `cordis.patch.json` |
| `plugins` | 是 | 非空、去重、≤64 项的内置插件 id；只可引用 `scripts/plugins/builtin-plugins.json` 已登记的实现 |

成员约束由 `pnpm plugins:generate` 校验：未知插件 id 是错误；官方 bundle 必须覆盖全部已登记内置插件（目前 12 个），缺失/多余都会让生成失败。`plugins` 列表用于展示/成员声明，仍不安装、不授予权限、不改变运行时隔离；v0.32.0 起默认启用与 config 可由同 bundle 的 `cordis.patch.json` 声明（见 §2.3）。

### 2.1 locale 与详情

`bundles/official/locale/<lang>.json`：

```json
{
  "meta": {
    "title": "CordClean 官方清理套件",
    "description": "内置可信插件集合……",
    "detail": "docs/DETAIL.zh-CN.md"
  }
}
```

- 文件名必须是合法语言标签；最多 16 个文件，每个 ≤64 KiB。当前提供 `zh-CN.json` 与 `en-US.json`。
- `meta.title`（1..120 字符）、`meta.description`（1..512）、`meta.detail`（包内相对 Markdown 路径）无效时只丢弃该字段并记录生成错误/诊断。
- 详情 Markdown 必须位于 bundle 目录内、后缀 `.md/.markdown`、≤256 KiB；`meta.detail` 优先于清单 `detail`。
- 回退顺序：请求语言逐级前缀（`zh-Hans-CN → zh-Hans → zh`）→ bundle 默认语言 → 英文 `en-US/en` → 任意可用 locale。缺字段时回退 `bundle.json` 的 `name`/`description`。
- 构建产物 `BUILTIN_BUNDLE: PluginBundleSource` 内嵌图标 data URL、所有 locale 的文本与已读取的 detail 内容；`getBuiltinBundle(language)` 用共享纯函数 `resolvePluginBundle()` 解析，不在运行期读仓库文件。

### 2.2 RPC 与界面

- 新增只读 RPC **`plugins/bundle`**（入参 `{ language?: string }`，结果 `PluginBundleInfo`）；无新增权限、无写操作；RPC 总数 83 → **84**。
- `PluginBundleInfo` 字段：`id`、`pluginIds[]`、`locale`、`availableLocales[]`、`title?`、`description?`、`iconDataUrl?`、`detail?: { language, source, content }`、`diagnostics[]`。
- 插件页顶部渲染只读 bundle 概览：44px 品牌图标、本地化标题/描述、locale 与“13 个声明插件”标签（v0.34 起含 in-process `system-info`；12 worker + 1 widget）、`查看详情`；点击后在 `CcModal`（R28）中用安全的 `DetailMarkdown` 组件渲染 Markdown。
- `DetailMarkdown` 只解析标题、段落、列表、引用、代码围栏、行内代码与加粗；原始 HTML 当文本显示，不使用 `v-html`，不执行任何内容。

### 2.3 Cordis JSON bundle patch（v0.32.0）

`bundles/official/cordis.patch.json`（顶层条目数组，DSH `cordis.patch.yml` 的 JSON 子集）：

```json
[
  {
    "insert": [
      { "id": "rule-pack", "name": "@cordclean/plugin-rule-pack" },
      { "id": "scheduler", "name": "@cordclean/plugin-scheduler", "disabled": true }
    ]
  },
  { "id": "rule-pack", "config": { "someOption": true } }
]
```

- `insert` 创建受信任内置插件行；按 `id` 的条目只能更新已存在的行。`id` 必须来自 `builtin-plugins.json`；`name` 若填写必须等于对应插件的包名（或 id）。
- `disabled: true` 表示该行默认禁用，`false`/省略为默认启用；官方 patch 的 12 行必须与 `bundle.plugins` 一一对应，默认启用状态与既有 `defaultEnabled` 一致（4 个默认禁用：scheduler/shortcuts/ai-workshop/ai）。
- `config` 必须是纯 JSON 对象（≤64 KiB），**整块替换**而非深合并；拒绝 `!!js`/函数/表达式文本、未知字段。无 YAML、无代码求值、无任意模块加载。
- `pnpm plugins:generate` 校验后生成 `BUILTIN_BUNDLE_PATCH`（`packages/core/src/manifest.ts`）；`plugins:check` 比对生成物与源文件。`bundle.plugins` 与 patch 行互相覆盖，缺失/多余都会失败。
- 运行期 `resolveBuiltinBundleManifest(dataDir)` 依次应用官方层 + 可选用户层 `dataDir/bundle.patch.json`（同样 JSON 条目数组，按 id 更新 `disabled`/`config`），将结果转为 `PluginManifestEntry.defaultEnabled` / `bundleConfig` 交给 `PluginManagerService`。
- 用户已保存的 `settings.plugins[id].enabled` / `.config` 始终优先于 bundle 默认值；patch 不直接写入 settings。in-process 插件启用时 `defaultConfigOf(plugin)` 与 patch config 合并；worker 插件在 `Config()` 内补全缺省值。
- 损坏、越权或含 `!!js` 的用户 overlay 整层忽略并记录 warning，不阻止应用启动；官方层无效会让生成失败。
- 安全边界：patch 只能引用受信任内置插件行；不能安装外部包、不能授予权限、不能替换模块代码；外部 v2 插件包仍走原清单/安装/源码审阅/沙箱流程。

## 3. 外部 v2 插件包的展示元信息

`plugin.json` 在原有 `icon` 基础上新增：

```json
{
  "icon": "./icon.svg",
  "locale": "zh-CN",
  "detail": "docs/FALLBACK.md"
}
```

- `locale`：默认展示语言（BCP 47 风格），可选；经 `normalizeLanguageTag` 归一化，非法值属于清单错误。
- `detail`：语言无关的 Markdown 备用路径，包内相对路径、`.md/.markdown`；可选。
- 包内可选 `locale/<lang>.json`：`{ "meta": { "title": "...", "description": "...", "detail": "docs/DETAIL.md" } }`，优先级高于清单 `title`/`description`/`detail`。
- 读取由 `readPluginDisplayMeta(packageDir, manifest, { language, iconDataUrl })` 完成，全部文件经 realpath 约束在包目录内；locale ≤64 KiB/文件、最多 16 个；detail ≤256 KiB。读取失败（JSON 损坏、字段非法、路径越界/缺失/过大）只写入 `display.diagnostics[]`，**不阻止插件加载**，有效字段仍展示并用 manifest 回退。
- `PluginManager.list()` 返回的 `PluginRuntimeInfo` / RPC `PluginRuntime` 新增 `display?: PluginDisplayInfo`（顶层 `iconDataUrl` 保留兼容）。
- 插件卡使用 `display.title/description/iconDataUrl`；标题行追加解析出的 locale；有 `display.detail` 时在操作区出现“详情”按钮，打开同一个安全的 `CcModal` + `DetailMarkdown`；有展示诊断时显示“展示元数据 N 项提示”徽标，完整消息在 title 里。

## 4. 校验与测试

- `tests/plugin-display.test.ts`：语言标签/回退链、locale meta 校验、声明式清单校验、详情优先级/损坏降级/越界拒绝、内置 bundle 成员与双语解析。
- `tests/plugin-manifest.test.ts`：`locale` / `detail` 清单字段合法与非法值。
- `tests/plugin-package.test.ts` / `plugin-package-manager.test.ts`：包目录展示读取；启动扫描后 `display` 暴露；缺图标不阻塞。
- `tests/plugin-package-api.test.ts`：`plugins/bundle` RPC 返回 zh-CN / en-US 展示信息，R28 弹窗由 e2e-ui 验证。
- `tests/builtin-manifest.test.ts`：生成器稳定生成 `BUILTIN_BUNDLE`、locale、detail、icon，并与信任清单成员一致。
- `tests/bundle-patch.test.ts`：官方 patch 成员/默认启用、后层 disabled/config 整块覆盖、未知/未受信 id、重复 insert、`!!js` 拒绝、运行期 `bundle.patch.json` overlay 与坏 overlay 不阻塞。
- `tests/ui-slots.test.ts` / `tests/ui-components.test.ts`：具名 slot 契约、未知/重复贡献拒绝、旧 overviewCards 兼容与 `UiSlotOutlet` 静态契约。
- `tests/ui-components.test.ts` / `tests/ui-icons.test.ts`：`DetailMarkdown` 及模板不使用 `v-html`（详见 UI 文档）。

## 5. 安全边界与限制

- 这些数据都只用于展示；bundle 不是签名/可信证明，不代替 `builtin-plugins.json` 的显式信任清单、v2 清单校验、源码审计或运行隔离。
- 官方 bundle 支持 JSON patch（v0.32.0），但仍不引入 YAML/`!!js` 表达式、动态模块、HMR 重组合或任意目录扫描；修改清单/patch/文案后需 `pnpm plugins:generate` 重新生成并重启宿主。
- 用户层 `dataDir/bundle.patch.json` 为可选文件、无 UI 编辑入口；只支持按 id 更新已有受信内置行，不支持 delete、多 profile 或运行时热组合。
- 外部包 locale/detail 读取是同步包加载流程中的纯文件读取，不访问网络；后续若支持远程市场需另行设计离线/缓存/不可信内容限制。
- UI 目前固定请求 `zh-CN`；`availableLocales` 已返回，语言切换 UI 与对外语言设置未在本版实现。
