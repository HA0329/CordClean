# CordClean · 基于 Cordis 插件架构的 Windows 安全清理工具

> 本科毕业设计项目《基于 Cordis 插件架构的 Windows 安全清理工具的设计与实现》配套系统。
>
> 本文中的“安全”指删除行为**可约束、可恢复、可审计**，不是杀毒/防护类安全软件。
> 项目数量与性能口径以 [项目事实表](docs/project-facts.md) 和 [性能基准](docs/benchmark.md) 为准；历史发布说明保留发布时的数字。
>
> 目标不是再做一款「CCleaner 克隆」，而是验证一件事：**把"清理能力"抽象成插件，用插件框架统一管理生命周期、依赖、配置与安全边界**，从而让工具可扩展、可裁剪、可审计。

<!--cc:latestReleaseBlock-->当前版本 `0.36.2.6`；最新发布：[v0.36.2.6 发布说明](docs/release-notes-v0.36.2.6.md)；完整历史摘要见 [CHANGELOG.md](CHANGELOG.md)。<!--/cc:latestReleaseBlock-->

更新记录：[CHANGELOG.md](CHANGELOG.md) · 发布约定：[docs/release-process.md](docs/release-process.md) · 贡献指南：[CONTRIBUTING.md](CONTRIBUTING.md) · 安全政策：[SECURITY.md](SECURITY.md)

## 快速开始

**Windows 一键启动（推荐）**：双击仓库根目录的 `1-启动网页版-后台运行.bat`

- 自动检查 Node.js / pnpm；
- 依赖已安装 → **跳过 pnpm install**，直接启动浏览器版（约 1~2 秒）；
- 首次运行或依赖缺失 → 自动 `pnpm install`（已内置 Electron 国内镜像）；
- 想启动桌面版：双击 `4-启动桌面版-后台运行.bat`（或 `5-启动桌面版-显示控制台.bat`）。

手动方式：

```bash
pnpm install
pnpm start:web        # 浏览器外壳
pnpm start:desktop    # Electron 桌面应用
```
## 1. 核心特性

| 能力 | 说明 |
| --- | --- |
| 插件化清理 | <!--cc:plugins-->13<!--/cc:plugins--> 个内置插件（<!--cc:defaultEnabledPlugins-->9<!--/cc:defaultEnabledPlugins--> 个默认启用）、默认 <!--cc:tasks-->41<!--/cc:tasks--> 个清理任务，每个插件独立启停、独立配置、热重载 |
| 运行时插件管理 | 「插件」页面可启用/停用/热重载插件，配置写入 `config.json`，无需重启应用 |
| 通用插件框架 / 声明式 UI 扩展 | 外部插件可按原生 Cordis 插件加载，拥有完整 `ctx`；可贡献概览卡片、具名 list slots（`overview.cards` / `overview.banners` / `overview.system` / `plugins.header`）、状态栏、命令、iframe 沙箱页面；slots 支持 `metric/text/list/progress/info`（info 支持键值网格与可选受控 dashboard：实时 uptime、进度条/趋势、磁盘与分组；非法回退 rows）；v0.36 起内置 cleaner 也可通过 `defineCleanerPlugin({ contributes })` + `ctx.ui.resolve` 贡献只读摘要卡（large-files 2.0 示例），进程内回退同样登记 contributes；`manifest.icon/locale/detail` + `locale/<lang>.json` + 详情 Markdown 提供本地化展示元信息（仅展示、读取失败只产生诊断）；主动事件/通知可实时刷新 UI；Electron 壳提供悬浮窗口/托盘；旧 worker cleaner 插件继续兼容 |
| 外部 v2 运行时（v0.19.0 worker → v0.28.0 os-sandbox → v0.29.0 参照 DSH 加固） | Windows 上 `cleaner/widget/active` 默认在 **os-sandbox** 独立受限子进程运行（`os-sandbox-launcher.exe` + 受限令牌/Low IL/能力 SID ACL 写/删边界 + **v0.29.0：world `FILE_DELETE_CHILD` 环境性删除拒绝、先挂起创建后入 Job** + Job kill-on-close/256MB；`CORDCLEAN_OS_SANDBOX=auto|required|off`；helper 缺失/off 回退 `worker_threads`）；RPC façade 代理 cleaner/ui/system/pathPolicy/只读 settings；任务只支持 scan 候选、宿主是唯一删除入口；**读、网络、Node 子进程未隔离，不是完整 OS 沙箱**；`desktop/integration` 与旧式 native 仍宿主进程内；12 个可信内置 worker 仍 `worker_threads` |
| Windows OS 级隔离生产运行时（v0.28.0 起；v0.29.0 参照 DSH 加固，有限边界） | 外部 v2 cleaner/widget/active 默认 os-sandbox：独立受限子进程 + Job Object（kill-on-close、256MB 进程内存上限）+ `WRITE_RESTRICTED` 受限令牌/Low IL/每插件能力 SID ACL **写/删边界**；v0.29.0 移植 DSH 的 world（Everyone）`FILE_DELETE_CHILD` 仅目录继承拒绝（能力 ACE 的 DELETE 位成为 work 内删除唯一来源）、先 `CREATE_SUSPENDED` 创建后入 Job 再恢复；ACL 授权/撤销幂等（含 deny 规则）、最小环境变量（不含 API Key）、Job 回收、required fail-closed/auto 回退、父进程死亡 watch 已实现；**读/网络/Node 子进程未隔离**，`cmd.exe` 工具有兼容性残差；不是完整 OS 沙箱；历史 spike 见 [os-isolation-spike.md](docs/os-isolation-spike.md)，生产说明见 [os-isolation-runtime.md](docs/os-isolation-runtime.md) |
| 插件安全边界（如实说明） | 外部 v2 cleaner/widget/active 在 Windows 默认走 **os-sandbox**（仅写/删 + Job 边界；v0.29.0 参照 DSH 加固删除链路与创建顺序；读/网络/子进程未隔离；helper 不可用/off 回退 worker_threads，非 OS 沙箱）；12 个可信内置 worker 仍 worker_threads；desktop/integration、旧式单文件 native 插件仍在宿主进程内运行；全包静态契约 + 安装 RPC 权限确认/单文件静态校验 + testkit + UI 静态报告 `blocked` 闸门；legacy worker 插件另有 v0.15 JS 层守卫；`eval`/`new Function` 已禁止；签名包/市场不做。详见 [当前基线](docs/current-baseline.md)、[威胁模型](docs/threat-model.md)、[os-sandbox 运行时说明](docs/os-isolation-runtime.md) 与 [Worker 运行时说明](docs/native-worker-runtime.md) |
| 插件包 v2 | 外部插件升级为「目录 + `plugin.json` 清单」：`apiVersion`/`engines` 兼容检查、权限清单、staging → 校验 → 原子落盘/回滚安装事务、包内 `client/` 页面经 `cordclean-plugin://` 协议加载；旧单文件插件继续兼容 |
| bundle 元信息与插件组织（v0.31–v0.32，v0.34–v0.35 扩展） | 插件卡本地化标题/描述/icon/locale/诊断徽标与 R28 详情弹窗（`DetailMarkdown` 无 v-html）；官方 `bundles/official/{bundle.json,icon.svg,locale/,docs/}` 生成 `BUILTIN_BUNDLE` 并新增只读 `plugins/bundle`；`bundles/official/cordis.patch.json`（`BUILTIN_BUNDLE_PATCH`）+ 可选用户层 `dataDir/bundle.patch.json`（仅受信内置行、纯 JSON、config 整块替换；无 YAML/`!!js`/HMR）；宿主声明 4 个 list slots（v0.34 新增 `overview.system` 与 `info`；v0.35 起 info 支持实时仪表盘 dashboard 与旧式 rows 网格），`UiSlotOutlet.vue` 统一渲染，旧 `overviewCards` 兼容；隐藏页面暂停轮询、切回立即补采 |
| 界面基础与组件包装器（v0.30–v0.31） | DSH 风格语义 token/亮暗主题/0.5px 发丝线/统一 AppIcon；业务模板统一 `CcButton/CcInput/CcSelect/CcMenu/CcModal/CcTooltip` 包装器；设置卡片 R20、模式弹窗 R28；`DetailMarkdown` 安全详情；布局审计 7 页 × 5 状态 = 35 页面状态 + 宽/窄弹窗（960/600 为 CDP viewport 模拟，桌面壳 `minWidth:1080`；审计窗口屏外透明渲染，不显示黑块） |
| 工程门禁 | `pnpm facts:check` 只读校验 facts/派生基线/测试计数；`docs:check` 校验版本/计数/规则口径/提示词基线/当前文档；`sdk:check`、`plugins:check`、`product:baseline:check`、`ui:layout:check`、类型检查、全量测试与桌面构建纳入 CI；`pnpm verify:checks` 本地一键静态门禁 |
| 安全策略 | 六层删除安全链：路径策略 + 链接祖先 + 补偿链（`CleanTicket`，一次性 + TTL）+ 执行器复核（签发后 size/mtime、受保护目录扫描）+ 内部维护路径受控通道（`deleteInternal`）+ 隔离区/回收站 + 审计；注册表类插件额外 `reg export` 备份；本地服务随机 token + Host/Origin 校验（见 [威胁模型](docs/threat-model.md)） |
| 扫描/清理分离 | 先扫描出「可清理项」，用户勾选后再执行；支持 `dryRun` 预演；扫描与清理都有独立实时进度页，切换侧边栏不会中断 |
| 定时任务 | 多计划定时扫描；每个任务可自定义名称、按间隔或每天固定时间运行；自动清理需授权，规则变化后授权失效 |
| 扫描结果选择 v2 | 千条级结果按「分类 → 任务」聚合；安全项智能推荐，谨慎/高风险项显式确认；支持风险/大小/任务筛选、三态整组勾选、逐项明细 + 详情说明 + 打开位置、受保护只读视图、清理确认摘要；不可逆项独立二次确认，下载目录 / `Windows.old` / `MEMORY.DMP` 仅只读报告，启动项优先 `StartupApproved` 禁用（可恢复），清理页附系统工具只读引导与清理前后系统盘可用空间对比 |
| 双外壳 | 同一内核与界面，可运行在浏览器（HTTP + WebSocket）或 Electron（IPC）中 |
| AI 顾问插件 | 把脱敏的本机画像交给 DeepSeek 等 OpenAI 兼容接口，产出结构化清理建议 |
| AI 插件工坊（独立插件） | 独立页面 + 独立插件：生成原生 Cordis 通用插件（cleaner/widget/active/desktop/integration），**默认产出多文件 v2 插件包**（清单 + `index.mjs` + 可选 `lib/`、`client/` 页面、`locale/`、`docs/`、icon + 权限清单）；拥有独立 API 设置（Key / baseUrl / 接口形态 / 模型 / 思考等级 / JSON / extraBody），与 AI 建议互不影响；v0.33–v0.34 提示词/知识已同步声明式 slots（`overview.cards`/`overview.banners`/`overview.system`/`plugins.header`，支持 metric/text/list/progress/info）与可选展示元数据 icon/locale/detail；审阅页可增删改文件与清单后再安装；安装走 staging、原子落盘与回滚；模型输出不完整时自动修复清单/inject/commands/slots 预览/展示字段并给出 warning；v0.21.0 起提供**临时环境运行时测试器 MVP**（清理/组件/后台插件在临时数据与夹具中真实 worker 运行，按问题文件用日志驱动 AI 定点修复并经 Diff 预览确认） |
| 可观测 | 扫描/清理进度事件、结构化日志、清理历史、失败归因 |
| 日志与诊断 | 统一 JSONL `cordclean.log`：内核/插件/RPC 同一文件、requestId 关联、失败/慢请求优先、参数摘要 + 脱敏、可配置轮转/保留、**重复日志合并**、**插件级日志级别**；界面支持筛选/搜索/暂停/自动刷新/**实时 tail**；支持 txt 与结构化 JSON 诊断导出 |

## 2. 技术栈

- **内核**：Node.js 22+ / TypeScript / [Cordis](https://github.com/cordiverse/cordis) 4（`cordis@4.0.0-rc.12`）插件框架
- **配置校验**：Schemastery（Cordis 生态的 schema 库）+ zod（RPC 参数校验）
- **界面**：Vue 3 + Vite + Element Plus
- **传输层**：JSON-RPC 2.0（WebSocket / Electron IPC 双实现，`ApiMap` 共 <!--cc:rpc-->84<!--/cc:rpc--> 个方法，计数以 [项目事实表](docs/project-facts.md) 为准）
- **桌面外壳**：Electron 38（`sandbox: true` + `contextIsolation: true`）
- **测试**：Vitest（测试规模以 [项目事实表](docs/project-facts.md) 为准）
- **构建**：esbuild（主进程）+ Vite（界面）

## 3. 架构总览

```
┌──────────────────────────────────────────────────────────────────────┐
│                          外壳层（可替换）                             │
│   apps/web  ──────────────┐          ┌──────────────  apps/desktop   │
│   HTTP + WebSocket 服务    │          │   Electron 主进程 + preload    │
└───────────────────────────┼──────────┼───────────────────────────────┘
                            │ JSON-RPC │
┌───────────────────────────▼──────────▼───────────────────────────────┐
│                     传输层 packages/host                             │
│   api.ts：<!--cc:rpc-->84<!--/cc:rpc--> 个 RPC 方法（与传输无关）   server.ts：静态资源 + WS      │
│   Host/Origin/token 校验、CSP 注入、WS 1MB 上限、畸形 URL → 400       │
└───────────────────────────┬──────────────────────────────────────────┘
                            │ 直接调用
┌───────────────────────────▼──────────────────────────────────────────┐
│                       内核层 packages/core                           │
│  Settings  System  PathPolicy  Quarantine  History  Cleaner         │
│  PluginManager / UiContribution / Slots 渲染 / Bundle patch          │
└───────────────────────────┬──────────────────────────────────────────┘
                            │ ctx.cleaner.define(...)
┌───────────────────────────▼──────────────────────────────────────────┐
│                  插件层 packages/plugins/*（13 个）                   │
│  rule-pack scheduler shortcuts recycle large-files duplicates        │
│  empty-dirs leftovers startup registry ai ai-workshop system-info    │
└───────────────────────────┬──────────────────────────────────────────┘
                            │ 只依赖契约与工具
┌───────────────────────────▼──────────────────────────────────────────┐
│  契约 packages/shared（类型/纯函数）  数据 bundles/official  工具 packages/utils │
└──────────────────────────────────────────────────────────────────────┘
```

关键设计点：**插件只依赖 `shared` + `utils`，不依赖内核实现**。插件看到的是 `ctx.cleaner` / `ctx.pathPolicy` 这样的能力契约（由 `declare module 'cordis'` 做类型增强），因此内核可以替换实现而不影响插件，插件也可以被内核在运行时装卸。插件的信任边界与残余风险见 [威胁模型](docs/threat-model.md)。

## 4. 目录结构

```
.
├── apps/
│   ├── web/                  # Web 外壳：内核 + HTTP/WS 服务（回环监听 + token）
│   └── desktop/              # Electron 外壳：主进程 + preload（sandbox + CSP）
├── packages/
│   ├── shared/               # 契约层：类型、常量、纯函数、Context 类型增强
│   ├── utils/                # 工具层：路径、遍历、文件操作、命令、哈希
│   ├── core/                 # 内核：服务实现 + 插件管理器 + 内置插件清单
│   ├── host/                 # 传输层：RPC 方法 + WebSocket/HTTP 宿主
│   ├── ui/                   # 界面：Vue 3 单页应用
│   └── plugins/              # 13 个可信内置插件（12 worker + 1 个 in-process 电脑信息 widget；各自独立包）
├── tests/                    # Vitest 测试（规模以项目事实表为准）
├── bench/                    # 性能基准脚本
├── scripts/                  # 构建、冒烟测试、插件自测、Mock LLM、真实模型验证、用户场景矩阵、E2E
└── docs/                     # 架构、威胁模型、插件规范、验证记录、论文素材
```

## 5. 快速开始

要求：Windows 10/11、Node.js ≥ 22、pnpm 12（`packageManager` 固定 `pnpm@12.14.0`，可用 corepack 自动切换）。

```bash
pnpm install

# 方式一：浏览器外壳（推荐开发调试）
pnpm dev:web          # 打开 http://127.0.0.1:7801/

# 方式二：Electron 桌面应用
pnpm start:desktop

# 其它命令
pnpm test             # 单元/集成测试（会先构建 UI）
pnpm typecheck        # 类型检查（tsc，覆盖 packages/apps/bench/tests 的 TS 源码）
pnpm typecheck:ui     # Vue 模板类型检查（vue-tsc）
pnpm bench            # 性能基准（输出 docs/benchmark.md + docs/benchmark.json）
pnpm smoke            # 内核冒烟测试
pnpm mock:llm         # 本地 Mock 大模型接口（7899 端口）
```

端到端检查需要先构建桌面产物：

```bash
pnpm build:desktop    # 生成 apps/desktop/dist/main.mjs（e2e-ui.mjs 的前置）
node scripts/e2e-ui.mjs
pnpm exec tsx scripts/audit-plugins.ts   # 内置插件真实扫描审计（只读）
node scripts/verify-clean-ui.mjs         # 3000 条 mock 数据的清理页选择体验验收（无头 Edge，需先 build:ui）
```

环境变量：

| 变量 | 作用 |
| --- | --- |
| `CORDCLEAN_DATA` | 数据目录（默认 `%LOCALAPPDATA%\CordClean`） |
| `CORDCLEAN_PORT` | Web 外壳端口（默认 7801；仅监听回环地址） |
| `CORDCLEAN_LOG` | 日志等级 `debug/info/warn/error` |
| `CORDCLEAN_NO_OPEN` | 设为 `1` 时不自动打开浏览器 |
| `CORDCLEAN_UI_DIR` | 覆盖界面静态资源目录（默认 `packages/ui/dist`） |
| `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `DASHSCOPE_API_KEY` | AI 插件的 API Key（也可在插件配置里填） |

### Windows 构建报 `Access is denied`？

v0.36.2 撤回了 v0.36.1 的“把构建临时目录搬进工作区”方案（实测会被火绒实时扫描短暂占用，报 `The process cannot access the file because it is being used by another process`）；根 `pnpm build:ui` 已恢复直接调用 Vite、使用系统 `%TEMP%`。若构建日志出现 `[vite:esbuild-transpile] remove ...esbuild-...: Access is denied`，通常不是代码或依赖损坏，而是工作区被外部 Windows 沙箱（如 DSH 的 `workspace-write` 档）常驻标记为 Low 完整性：工作区内的 `esbuild.exe` 以 Low 运行，无法删除系统 `%TEMP%`（Medium）里由 >1 MiB transform 产生的临时文件。退出占用该目录的进程后，可用 `icacls "<仓库目录>" /setintegritylevel "(OI)(CI)M"` 把工作区标签恢复为 Medium（不改所有者或访问控制列表）；若之后再次被沙箱重新打标，重复执行即可。详见 [v0.36.2 发布说明](docs/release-notes-v0.36.2.md) 与 [质量审计报告](docs/quality-audit-v0.36.2.md)。

## 6. 内置插件

| 插件 | 任务 | 风险 | 说明 |
| --- | --- | --- | --- |
| `system-info` | —（in-process widget，v2.0.0） | — | v0.35.0 起概览「电脑信息」实时仪表盘；v0.36.0 起 CPU/内存/磁盘采样间隔统一为每秒：运行时长本地每秒走时，KPI/趋势/磁盘容量条每秒刷新，系统/硬件/网络/运行时分组（Windows 物理核心/缓存/GPU/主板/电池档案 5 分钟缓存）；保留 rows 兼容；默认启用，独立启停，不清理/不联网/不写文件 |
| `rule-pack` | 规则库（总库 40 类 / 448 条；默认装载 38 类 / 397 条，见 §6.2） | 安全~高风险 | 数据驱动：catalog + extra 两套 JSON，新增清理域只需加数据（见 §6.2）；新增 NVIDIA/AMD 驱动安装缓存、WorkBuddy / CodeBuddy / 豆包 / Trae / Claude / Cursor / Windsurf 缓存与日志任务；`downloads`/`windows_old` 为只读报告，系统临时目录规则带占用跳过标记 |
| `scheduler` | —（定时扫描，不产生清理任务） | — | 多计划扫描并通知；每个任务可自定义名称；默认禁用，`clean` 模式需显式授权，授权与任务范围/模式绑定 |
| `shortcuts` | 失效快捷方式 | 高风险 | 纯二进制解析 `.lnk`，只清理目标不存在的死链；默认禁用 |
| `recycle` | 回收站 | 高风险（默认不选、不可恢复） | 解析 `$I/$R` 结构，按原始路径展示；不进入推荐/全选，清理前需勾选不可恢复确认 |
| `large-files` | 大文件（v2.0.0） | 谨慎 | 只报告，需手动勾选；扫描后额外汇总最大目录/文件类型/最大文件/较早文件，并通过声明式 worker UI 贡献「大文件候选」metric + 「大文件占用焦点」list 概览卡片（本次运行内有效，重载重置） |
| `duplicates` | 重复文件 | 谨慎 | 体积 → 4KB 头部哈希 → 全量 SHA-256 三级策略 |
| `empty-dirs` | 空目录 | 安全 | 跳过 junction/node_modules |
| `leftovers` | 应用残留 | 高风险 | 注册表卸载项比对；目录类只提示 |
| `startup` | 启动项 | 谨慎 | Run/RunOnce、启动文件夹、计划任务；HKCU Run / 用户启动文件夹用 `StartupApproved` 禁用（可恢复），计划任务用 `/DISABLE` 禁用；HKLM / 公共启动文件夹删除前导出 `.reg` 备份（需管理员）；安全/OEM/输入法/云同步给出建议保留提示 |
| `registry` | 注册表问题 | 高风险 | 无效卸载项 / App Paths；删除前导出 `.reg`（需管理员） |
| `ai` | —（提供 `ctx.ai` 服务） | — | 三种接口形态、模型与推理等级可配置；默认禁用（见 §6.1） |
| `ai-workshop` | —（提供 `ctx.aiWorkshop` 服务） | — | 独立 API 配置、规划/生成/审阅/运行时测试器；生成 v2 插件包（含 slots/icon/locale/detail/info dashboard 契约）；默认禁用（见 §6.1、[AI 插件总览](docs/ai-plugins-overview.md)）；微型 Agent 演进仅见设计设想，尚未实现 |

> 默认启用 9 个插件（system-info + rule-pack + recycle/large-files/duplicates/empty-dirs/leftovers/startup/registry），
> 默认任务 41 个（`rule-pack` 按分类注册任务，其余来自各插件；精确构成以 [项目事实表](docs/project-facts.md) 为准）；
> 在设置里启用 `shortcuts` 后会多一个任务。
>
> **当前新架构（v0.28.0 起；v0.29.0 参照 DSH 加固写/删边界；v0.34.0 增加 in-process 电脑信息 widget；v0.35.0 升级 2.0 实时仪表盘；v0.36.0 cleaner 声明式摘要与概览排版收口）**：
> **A/B/C 12 个可信内置 worker**均在 `worker_threads` 中运行：A 类纯扫描（`shortcuts`/`large-files`/`duplicates`/`empty-dirs`）；B 类 privileged（`recycle`/`startup`/`registry`/`leftovers`，custom clean 经宿主受控桥、`deleteInternal` 与注册表/备份经宿主 broker）；C 类（`rule-pack`/`scheduler`/`ai`/`ai-workshop`，经显式服务桥/async 事件桥/Service 代理，宿主审计 `[worker-audit]`）；其中 `large-files` 2.0 在 A 类 worker 内用 `defineCleanerPlugin` 的 `contributes` + `ctx.ui.resolve` 注册概览只读摘要（`CORDCLEAN_BUILTIN_WORKER=0` 回退时由 PluginManager 统一登记同一份 contributes）；另有 **1 个 in-process 可信内置 widget `system-info`**（v2.0.0；只读 `ctx.system`/Node os/固定只读 Windows CIM 硬件档案，通过 `overview.system` slot 展示实时电脑仪表盘；不清理/不联网/不写文件，可信非沙箱）；
> **外部 v2 `cleaner/widget/active`**：Windows 默认进入 **os-sandbox** 独立受限子进程（受限令牌/Low IL/每插件能力 SID ACL 写/删边界 + world `FILE_DELETE_CHILD` 拒绝 + 先挂起后入 Job + Job kill-on-close/256MB；`CORDCLEAN_OS_SANDBOX=auto|required|off`，helper 缺失/off 回退 `worker_threads`）；**读、网络、Node 子进程未隔离，不是完整 OS 沙箱**；`desktop/integration` 与旧式 native 仍宿主进程内；
> `source` 仍为 `builtin`、不可卸载；设置 `CORDCLEAN_BUILTIN_WORKER=0` 可回退 12 个内置 worker 到进程内（`system-info` 始终 in-process）。详见 [os-isolation-runtime.md](docs/os-isolation-runtime.md) 与
> [native-worker-runtime.md](docs/native-worker-runtime.md) §6–§11 与 [v0.26.0 验证记录](docs/verification/c-workers-complete-2026-12-19.md)。

### 6.1 AI 顾问：接口可配置、可演进

> 两个 AI 插件的当前职责、独立配置、提示词/知识契约、v0.30–v0.33 新能力与边界，统一见 [AI 双插件现状总览](docs/ai-plugins-overview.md)；提示词修改方式见 [AI 提示词说明](docs/ai-prompts.md)。

大模型接口是最容易变的部分（DeepSeek 已把 `deepseek-chat` 换成 `deepseek-flash`，
并新增了思考模式 / 推理等级）。因此 AI 插件刻意不把任何接口细节写死：

> 官方当前请求 ID：`deepseek-flash`（实际由 **DeepSeek-V4.1-Flash-1017** 提供服务）与
> `deepseek-v4-pro`（DeepSeek-V4-Pro-0813）；旧 ID `deepseek-v4-flash` 等仍被接受但已退役。
> v0.20.1 实测：`deepseek-v4.1-flash` 等“版本写法”会被官方 400 拒绝，插件会归一化为稳定 ID；
> 官方 `/models` 只返回 ID，插件用内置目录补齐 1M 上下文/393K 输出/视觉/推理等级（代理显式字段优先），
> 未知模型名原样保留。chat 流式请求带 `stream_options.include_usage` 并把 usage 回填到分析结果；
> 工坊规划输出预算 8K–32K、截断自动重试。完整约定见 [AI 模型与接口兼容策略](docs/ai-model-compatibility.md)
> 与 [AI 深度测试记录（2026-12-15）](docs/verification/ai-deep-testing-2026-12-15.md)。

| 配置项 | 作用 |
| --- | --- |
| `apiShape` | `chat` / `messages` / `responses` 三种形态，分别对应 `/chat/completions`、`/anthropic/v1/messages`、`/responses` |
| `baseUrl` + `chatPath` + `modelsPath` | 地址与路径都可改；`messages` 形态会自动补 `/anthropic` 前缀 |
| `model` | 默认 `deepseek-flash`；自由文本，可手动输入任意模型名；界面「获取模型」从 `/models` 动态拉取候选（失败则用内置目录），并显示模型版本/上下文 |
| `reasoningEffort` | `auto/off/low/medium/high/max`，按形态映射：chat → `thinking`+`reasoning_effort`，messages → `output_config.effort`，responses → `reasoning.effort` |
| `jsonMode` | chat 用 `response_format`，responses 用 `text.format`，messages 用提示词约束 |
| `maxTokens` | 最大输出 token（含思维链）；v0.20.2 起默认 131072、范围 131072–1048576，按 `/models`/内置目录的 `max_output_tokens` 收敛（V4.1 Flash 393216） |
| `maxInputTokens` / `timeoutMs` / `retries` | 输入预算 131072–4194304（默认 262144）；超时 10s–30min（顾问默认 300s、工坊默认 600s）；重试 0–10（默认 2）；详见 [AI 模型兼容策略 §6](docs/ai-model-compatibility.md) |
| `extraBody` | **逃生舱**：任意 JSON 深合并进请求体，可覆盖上述所有字段；厂商新增参数时改这里即可 |
| `extraHeaders` | 追加/覆盖请求头（代理、beta 开关、自定义鉴权） |
| `systemPrompt` | 用户补充提示词：追加在内置安全基线之后（不覆盖安全规则/JSON 契约；两个插件各自独立） |

配套能力：

- **测试连接**（`ai/probe`）：发一条最小请求，返回耗时、HTTP 状态与模型回复，用于排查 Key/地址/模型/参数组合；
- **模型列表**（`ai/models`）：解析 `context_window`、`max_output_tokens`、`input_modalities`、`effort.supported_levels` 等能力信息；
- **思维链展示**：把 `reasoning_content` / `thinking` / `responses.reasoning` 统一解析出来，界面可折叠查看；
- **错误归类**：`AUTH / RATE_LIMIT / SERVER / TIMEOUT / NETWORK / BAD_REQUEST`，消息里保留 HTTP 状态码与厂商原始说明。

实测（`deepseek-flash`，真实 Key，2026-10）：

| 场景 | 耗时 | 输出 token | 思维链 token |
| --- | --- | --- | --- |
| chat + effort=high | 7.0 ~ 8.1 s | ~1370 | ~820 |
| chat + effort=off | 4.0 ~ 4.1 s | ~485 | 0 |
| messages + effort=high | 7.9 s | ~1400 | ~900 |
| responses + effort=high | 7.7 s | ~1370 | ~880 |

> Key 支持配置里填写，或使用环境变量 `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `DASHSCOPE_API_KEY`；
> 发送给模型的画像已脱敏（无路径、文件名、用户名），有单元测试断言；
> Key 以明文保存在数据目录 `config.json`（本机同用户可读），残余风险见 [威胁模型](docs/threat-model.md)。

### 6.2 规则库：内容和代码分离

`rule-pack` 插件把 `packages/plugins/rule-pack/rules/` 下的规则自动变成清理任务：

- **来源**：从 [PC-Cleaner](https://github.com/HA0329/PC-Cleaner) **v0.9.11**（规则数据 0.9.9）导入，2026-11-24 参考 **v0.9.19** 扩充 10 条安全规则；两套数据文件：
  - `catalog.json`：**<!--cc:catalogCategories-->31<!--/cc:catalogCategories--> 个分类 / <!--cc:catalogRules-->318<!--/cc:catalogRules--> 条规则**（原始导入 + v0.9.19 安全扩充；上游 `broken_shortcuts` 由 `shortcuts` 插件实现、`dev_purge` 依赖 `<CWD>` 语义未导入）；
  - `extra.json`：**<!--cc:extraCategories-->9<!--/cc:extraCategories--> 个分类 / <!--cc:extraRules-->130<!--/cc:extraRules--> 条规则**（后续扩充）；
  - 合计 <!--cc:ruleCategories-->40<!--/cc:ruleCategories--> 类 / <!--cc:rules-->448<!--/cc:rules--> 条（默认装载 38 类 / 397 条，见下一条；同一目标可能被多个分类引用）。
- **默认装载**：`rules.includeDeep` 默认为 `false`，标记 `target.deepOnly` 的 51 条规则不装载，其余 **38 类 / 397 条**生效
  （`office_caches`、`media_caches` 两类规则全为 `deepOnly`，整类不装载）；在设置里打开 `includeDeep` 后为 40 类 / 448 条；
- **默认勾选**：任务是否在界面里预选由 `risk === 'safe'` 且无需管理员决定（当前 16 类 / 178 条）；`risky` 类（浏览器密码/Cookie、Windows.old、Downloads 大文件等）
  **仍会装载并出现在任务列表**，只是不预选，需要手动勾选——「装载」与「预选」是两件事，不要混用；
- **分类 → 任务**：一个分类一个任务（`rule:<category>`），风险取组内最高；
- **规则 → 扫描**：支持 7 种已实现类型：`clear_dir`（清空内容）、`delete_dir`、`glob_files`、`glob_dirs`、
  `files_by_rule`（按大小/年龄）、`find_dirs`（按目录名递归找）、`compact_db`（SQLite VACUUM，不删数据）；
- **清空白名单**：`C:\Windows\System32\LogFiles`、`%WINDIR%\Temp` 这类「目录受保护但内容可清」
  的目标通过 `pathPolicy.addClearRoot()` 登记，只允许清空内容、不允许删除目录本身；
  批次1 起 `addClearRoot` 会拒绝盘符根、保护根及其祖先，且外部插件不再获得清空白名单；
- **新增清理域**：在 `catalog.json` / `extra.json` 加一段 JSON，或写进用户规则（`settings.rules.custom`），
  重启/热重载插件即可生效，内核与其它插件零改动。

PC-Cleaner v0.9.11 的即时通讯数据保护（`WeChat Files` / `Tencent Files` 等按完整路径段拦截）已同步到路径策略；2026-11-24 又参考 v0.9.19 做差异扩展与风险校正，详见 [规则库同步验收](docs/verification/pc-cleaner-rules-sync-2026-10-28.md) 与 [v0.9.19 扩展记录](docs/verification/rule-pack-pc-v0919.md)。

规则校验与覆盖率由 `scripts/audit-rules.ts` 输出到 [规则库审计报告](docs/rules-report.md)：
结构错误、暂未实现的类型、死目标、重复目标、被路径策略拦截的目标都会列出来。

## 7. 安全设计

详见 [威胁模型与信任边界](docs/threat-model.md)（含 DNS rebinding、插件信任模型与残余风险）。

1. **路径策略**（`packages/core/src/domains/safety/path-policy.ts`）
   - 保护根：Windows、Program Files、ProgramData、用户桌面/文档/图片/视频/音乐/下载、`AppData\Roaming`、恢复分区等；
   - 名称黑名单：`pagefile.sys`、`NTUSER.DAT` 等；
   - **辖区机制**：插件必须 `addRoot()` 声明自己的清理范围，未声明的路径一律拒绝；
   - 拒绝驱动器根目录、拒绝「包含受保护目录」的祖先目录；
   - 清空白名单（`addClearRoot`）拒绝盘符根、保护根及其祖先，避免放大清空范围；
   - 路径规范化：去掉 Windows 会静默忽略的尾部 `.` 与空格，处理 `\\?\` 长路径前缀与 UNC，并把 **8.3 短名**（`PROGRA~1`）一并纳入保护，避免写法差异造成绕过；无法确定的设备/畸形 UNC 路径 fail-closed；
   - 保护目录用**前缀树**匹配，单次校验约 10 µs。
2. **链接祖先检查**（`packages/utils/src/fs-ops.ts` + 清理引擎）
   - 删除前从父目录向上检查到辖区根，**任一祖先为符号链接/联接点即拒绝**，杜绝「辖区内的 junction 把删除引到辖区外」；执行器在真正删除前会再次复核。
3. **隔离区**（`packages/core/src/domains/safety/quarantine.ts`）
   - 谨慎/高风险项先移动到 `%LOCALAPPDATA%\CordClean\quarantine\<session>\`，记录 `manifest.jsonl`，支持一键恢复；
   - 容量与文件数上限、可配置保留天数。
4. **注册表备份**（`startup` / `registry` / `leftovers` 插件）
   - 删除键/值之前先 `reg export` 到 `数据目录\backups\*.reg`，导出失败则放弃删除。
5. **本地服务与外壳**
   - Web 外壳只监听 `127.0.0.1`，每次启动生成 CSPRNG 随机 token（`crypto.randomBytes`），
     静态页面注入 token；`/api/rpc` 与 WebSocket 均校验 token，并校验 **Host**（阻断 DNS rebinding）
     与 **Origin**（阻断跨站页面拿 token 调用）、限制 WS 消息 ≤ 1 MB、非法 URL 返回 400 而不是崩溃；
   - Electron 外壳 `sandbox: true` + `contextIsolation: true` + `nodeIntegration: false`，preload 只暴露最小 IPC；
     禁止新窗口、非白名单导航被拦截，界面带 CSP；`app/open-path` 使用 `explorer` 参数数组，消除命令拼接注入。

此外：`walk` 默认不跟随链接；删除链接只删链接本身；长路径统一 `\\?\` 前缀；
文件被占用时记录失败而不是中断整个任务；同一清理项重复提交只执行一次；`clean/start` 只接受 `itemIds`，
不信任界面回传的清理项内容。

## 8. 测试与性能

```bash
pnpm test          # 运行当前仓库收集到的全部用例
pnpm facts:check   # 只读校验 facts/派生基线/测试计数是否与源码一致（CI 用这个，不写文件）
pnpm test:sdk      # 第48轮 SDK 生成器/基线/五态/工坊闸门专项
pnpm sdk:generate  # 从真实 TypeScript 源码生成 SDK 声明/Schema/知识/基线
pnpm sdk:check     # CI 漂移检查：只检查，不自动改写生成物
pnpm plugins:generate  # 由显式信任清单生成内置插件 manifest
pnpm plugins:check     # CI 检查插件清单/版本/运行时一致性
pnpm product:baseline:check  # 插件目录/manifest/运行时版本一致性（兼容 LF/CRLF）
pnpm ui:layout:check         # 关键页面响应式回归规则与 style 结构检查
pnpm verify:checks           # 本地一键静态门禁：facts/docs/sdk/plugins/product/ui 检查
pnpm test:plugins      # 内置插件清单生成与漂移回归
pnpm bench         # 性能基准 → docs/benchmark.md + docs/benchmark.json
pnpm smoke         # 内核冒烟
pnpm exec tsx scripts/audit-plugins.ts   # 内置插件的真实扫描审计（只读）
pnpm exec tsx scripts/audit-rules.ts     # 规则库审计（校验/死目标/拦截/重复）→ docs/rules-report.md
pnpm exec tsx scripts/import-rules.ts    # 从 PC-Cleaner 重新导入规则目录
pnpm exec tsx scripts/dryrun-clean.ts    # 真实环境预演清理验证（不删除文件）
$env:DEEPSEEK_API_KEY='sk-...'; pnpm exec tsx scripts/ai-live-test.ts   # AI 插件真实接口联调（三形态）
$env:DEEPSEEK_API_KEY='sk-...'; pnpm exec tsx scripts/ai-live-verify.ts # AI 消费链路真实回归（16 项，Key 不落盘）
$env:DEEPSEEK_API_KEY='sk-...'; pnpm exec tsx scripts/ai-deep-test.ts   # AI 顾问+工坊深度测试（丰富生成/边界/安装运行）
pnpm build:desktop && node scripts/e2e-ui.mjs   # Electron 界面端到端点检（CDP）
node scripts/verify-clean-ui.mjs         # 3000 条 mock 数据的清理页选择体验验收（无头 Edge）
```

测试覆盖：

| 测试文件 | 关注点 |
| --- | --- |
| `path-policy` / `path-attack` / `paths-normalize` | 保护目录、辖区边界、14 种路径写法绕过、`\\?\` 长路径/UNC 规范化 |
| `fs-safety` | 联接点/符号链接、只读文件、长路径、中文/emoji 文件名 |
| `engine` / `engine-robust` | 扫描/清理、取消、截断、去重、失败归因、自定义清理 |
| `plugins` / `plugins-robust` / `external-proxy` / `external-install` | 启停、热重载、配置校验、异常隔离、外部插件信任边界 |
| `quarantine` / `state` / `undo` | 隔离与恢复、设置边界、历史健壮性、撤销凭据 |
| `rpc` / `host-server` / `batch1-hardening` | 鉴权、错误码、超大请求体、目录穿越、Host/Origin、原型污染、clearRoot 边界 |
| `logging` | 统一日志文件、轮转/保留、脱敏、RPC 降噪策略、内核日志与诊断导出 |
| `ai` / `ai-robust` / `ai-shapes` | 三种接口形态、推理等级映射、extraBody 逃生舱、模型列表、探测、重试、隐私约束 |
| `ai-plugin-workshop` / `ai-workshop-plugin` | 工坊生成链路：清单字段修复、inject/commands 自动补全、多文件包、独立接口配置、真实模型生成-校验-安装-调用 |
| `plugin-v2-e2e` / `ai-plugin-package` | v2 安装事务生命周期、client 资源、AI 草稿包安装、失败回滚 |
| `rule-pack-evaluator` / `plugin-rules` | 规则评估与引擎 protected 语义对齐、回收站 `$I` 解析、注册表垃圾键判定 |
| `sdk-generator` / `sdk-baseline` / `sdk-context` | 第48轮：白名单 TypeChecker 提取、确定性生成、六类基线差异、五态完整性检查 |
| `ai-workshop-context-check` | 工坊生成前强制上下文检查；RPC、批准计划/定点修复入口不可绕过 |

实测（Windows 11 26100 · Ryzen 5 5600 · Node 24.22.1；**快照生成于 2026-11-23、代码版本 v0.6.10、commit 08507de，尚未在 <!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag--> 重测**，引用时须同时标注版本，详见 [性能基准](docs/benchmark.md)）：

| 指标 | 数值 |
| --- | --- |
| 内核启动（仅服务） | 6.5 ms |
| 完整启动（12 插件 / 38 任务） | 167.6 ms |
| 扫描吞吐（4000 文件 / 40 目录，0.16 s） | **25 786 文件/秒** |
| 删除吞吐（4000 文件，1.97 s） | **2 031 文件/秒** |
| 隔离区写入 | 1.95 ms/文件 |
| SHA-256 吞吐 | 342 MB/秒 |
| 常驻内存 RSS / 堆内存 | 132.6 MB / 12.4 MB |

## 9. 界面

截图已随仓库提交在 `docs/screenshots/`，由 `scripts/e2e-ui.mjs` 与 `scripts/verify-clean-ui.mjs`
生成（脚本会直接覆盖更新）。**如果 GitHub 页面里图片显示为空白，通常是图片 CDN
（`raw.githubusercontent.com` / `camo.githubusercontent.com`）被网络拦截，不是文件缺失**：
可直接打开对应文件查看，或使用 GitHub 加速/代理后再刷新。

| 概览 | 清理（v2 分组总览） |
| --- | --- |
| ![概览](docs/screenshots/ui-overview.png) | ![清理](docs/screenshots/ui-clean-result.png) |

| 逐项明细 | 插件管理 |
| --- | --- |
| ![清理明细](docs/screenshots/ui-clean-items.png) | ![插件管理](docs/screenshots/ui-plugins.png) |

| 历史与隔离区 | AI 建议 |
| --- | --- |
| ![历史](docs/screenshots/ui-history.png) | ![AI](docs/screenshots/ui-ai.png) |

| 设置 | 暗色主题 |
| --- | --- |
| ![设置](docs/screenshots/ui-settings.png) | ![暗色](docs/screenshots/ui-theme-dark.png) |

图片打不开时可直接点文件： [概览](docs/screenshots/ui-overview.png) ·
[清理结果](docs/screenshots/ui-clean-result.png) · [清理明细](docs/screenshots/ui-clean-items.png) ·
[插件管理](docs/screenshots/ui-plugins.png) · [历史](docs/screenshots/ui-history.png) ·
[AI](docs/screenshots/ui-ai.png) · [设置](docs/screenshots/ui-settings.png) ·
[暗色主题](docs/screenshots/ui-theme-dark.png)

## 10. 扩展一个新清理能力

1. 复制 `packages/plugins/empty-dirs` 为 `packages/plugins/<id>`，改 `package.json` 的 `name`；
2. 按 [插件开发规范](docs/plugin-authoring.md) 实现 `src/index.ts`（`defineCleanerPlugin` + `ctx.cleaner.define`）；
3. 在 `packages/core/src/manifest.ts` 增加一行清单，并把包加入 `packages/core/package.json` 依赖；
4. `pnpm install && pnpm dev:web`，插件即出现在「插件」页面。

内核无需任何改动 —— 这是本课题最核心的设计目标。第三方插件的信任边界与安装风险见
[威胁模型](docs/threat-model.md)：**安装外部插件等同于执行本机代码**，请只安装可信来源。

## 11. 文档索引

- [项目事实表](docs/project-facts.md) —— 插件/任务/RPC/测试/规则的唯一计数来源，`pnpm facts` 自动生成
- [开题报告对齐表](docs/proposal-alignment.md) —— 开题声明与代码/测试证据的逐条映射、术语统一与待补差异
- [侧边栏与功能区域](docs/ui-navigation.md) —— 导航基底（分组/搜索/快捷键/深链接/状态徽标）、扩展步骤与分区域升级清单
- [界面设计系统](docs/ui-design-system.md) —— DSH 风格基础层：语义 token、扁平表面/发丝线/elevation、圆角阶梯、排版与统一图标系统（含插件品牌图标）
- [bundle 展示元信息、声明式清单与 JSON bundle patch](docs/bundle-manifest.md) —— v0.31–v0.32：icon / locale / detail、`bundles/official/bundle.json`、只读 `plugins/bundle`、安全 Markdown 详情、`cordis.patch.json` 与用户层 `bundle.patch.json`
- [插件组织评估](docs/plugin-organization-evaluation.md) —— 基于 Cordis 的声明式 list slots（v0.34 起 4 个宿主锚点，含 `overview.system`/`info`；v0.35 起 info 支持实时仪表盘；v0.36 起 cleaner 也可贡献只读摘要）与 JSON bundle patch 落地复盘、边界与后续扩展条件
- [AI 双插件现状总览](docs/ai-plugins-overview.md) —— AI 清理顾问与 AI 插件工坊的职责、独立配置、提示词/知识契约、v0.30–v0.36 新能力与 slots/info dashboard/cleaner 摘要扩展、边界与验证入口
- [AI 工坊微型 Agent 演进设想](docs/ai-workshop-micro-agent.md) —— 仅设计未实现：插件工坊受限工具循环、只读维护助手、隔离测试与补丁审批所需架构/安全边界
- [v0.36.0 发布说明](docs/release-notes-v0.36.0.md) —— 概览排版收口（4 统计卡一行、移除重复磁盘卡）与大文件扫描 2.0（worker cleaner 声明式概览摘要）
- [v0.35.0 发布说明](docs/release-notes-v0.35.0.md) —— 电脑信息插件 2.0：秒级运行时长、2 秒采样与趋势、硬件/网络/运行时档案、info 仪表盘与刷新调度修复
- [v0.34.0 发布说明](docs/release-notes-v0.34.0.md) —— 概览电脑信息增强并拆分为独立内置插件 `system-info`；新增 `overview.system` slot 与 `info` 键值渲染器
- [v0.33.0 发布说明](docs/release-notes-v0.33.0.md) —— 全面文档同步，重点 AI 提示词/知识/工坊上下文与插件展示/slots 契约
- [v0.32.0 发布说明](docs/release-notes-v0.32.0.md) —— 声明式 list slots 与 JSON bundle patch
- [v0.31.1 发布说明](docs/release-notes-v0.31.1.md) —— 布局审计测试窗口黑块假象修正（隐藏审计窗口/清理 viewport 模拟）
- [v0.31.0 发布说明](docs/release-notes-v0.31.0.md) —— Vue 包装器、设置卡片 R20/模式弹窗 R28/0.5px、35 状态布局审计、bundle icon/locale/detail 展示元信息
- [内置插件独立验证记录](docs/plugin-audits.md) —— 12 个 worker 内置插件的真实扫描审计、独立契约测试与复现命令；system-info 另有 v0.35 电脑信息 2.0 测试与实时仪表盘截图；large-files 2.0 的设备级夹具/UI 摘要测试见 v0.36 验证记录
- [架构设计](docs/architecture.md) —— 分层结构、Cordis 用法、清理引擎与安全模型，论文第 3、4 章可直接引用
- [第48轮 SDK 工程上下文实现](docs/sdk-implementation-round48.md) —— TypeChecker SDK 生成、基线差异、五态检查、工坊强制闸门、CI 漂移门禁
- [第48轮 SDK 上下文验收记录](docs/verification/round48-sdk-context-2026-12-13.md) —— 生成物、专项/全量测试、Electron 上下文检查与限制
- [第49轮工程加固](docs/engineering-hardening-round49.md) —— 插件清单自动生成、故障注入框架、SDK 覆盖扩展、渐进拆分
- [第48轮 SDK 自动同步设计](docs/sdk-auto-generation-design-round48.md) —— 设计目标、阶段划分与安全边界
- [威胁模型与信任边界](docs/threat-model.md) —— 本地服务鉴权、插件信任模型、已知残余风险
- [插件开发规范](docs/plugin-authoring.md)
- [v2 插件包规范](docs/plugin-package-v2.md) —— 目录 + `plugin.json`、权限与兼容检查、安装事务、`client/` 自定义协议、AI 工坊产出 v2 包
- [更新日志](CHANGELOG.md) —— 每个版本的变更摘要与更新说明入口
- [PC-Cleaner v0.9.19 规则扩展记录](docs/verification/rule-pack-pc-v0919.md) —— 34 分类/300 目标差异、10 条新增规则、风险校正、扫描前后对比与未采纳项
- [PC-Cleaner 规则库同步验收](docs/verification/pc-cleaner-rules-sync-2026-10-28.md) —— 上游 0.9.11 对比、有意不导入项与保护网更新
- [实机全流程测试（2026-11-30）](docs/verification/real-machine-test-2026-11-30.md) —— 安装/升级、38 任务扫描、清理安全链、插件、AI、调度与破坏性场景矩阵与 8 个缺陷修复
- [真实用户走查（2026-10-31）](docs/verification/usability-walkthrough-2026-10-31.md) —— 全新配置下的扫描/选择/预演/清理/撤销/日志真实体验与问题清单
- [AI 建议与插件工坊深度验收（2026-10-31）](docs/verification/ai-workshop-deep-test-2026-10-31.md) —— 真实模型分析/直答/截图、工坊生成与安装、客户端页面 bridge 验收
- [发布流程](docs/release-process.md) —— 每次更新必须写说明、打 tag、确认 CI 的清单
- [文档单一来源与工程效率](docs/doc-single-source.md) —— `<!--cc:token-->` 自动标记、`docs:sync`、`pnpm version:bump`：一次改源，多处文档自动同步
- [当前基线（<!--cc:releaseTag-->v0.36.2.6<!--/cc:releaseTag-->）](docs/current-baseline.md) —— 截至当前版本的统一现状：能力矩阵、信任/运行时边界、AI 提示词口径、v0.29–v0.33 变更摘要与文件地图
- [v0.26.2 发布说明](docs/release-notes-v0.26.2.md) —— 全量 UI 按键/交互审计修复（AI 状态刷新、恢复默认）
- [v0.26.2 验证记录（2026-12-19）](docs/verification/ui-full-audit-2026-12-19.md) —— 真实 Electron 46/46 + 清理页 mock 25/25 + 基础 E2E
- [v0.26.1 发布说明](docs/release-notes-v0.26.1.md) —— 真实模型深度测试修复（AI worker env 凭据桥）
- [v0.26.1 验证记录（2026-12-19）](docs/verification/ai-deep-test-2026-12-19.md) —— 两个 AI 插件实机深度测试 28/28 + live verify 16/16
- [v0.26.0 发布说明](docs/release-notes-v0.26.0.md) —— C 类全部迁出宿主进程（scheduler/ai/ai-workshop worker、服务/事件代理与审计）
- [v0.26.0 验证记录（2026-12-19）](docs/verification/c-workers-complete-2026-12-19.md) —— C 类 4 个 worker、AI Service 代理、事件桥、全量验证
- [v0.25.0 发布说明](docs/release-notes-v0.25.0.md) —— C 类迁出进程阶段 1：rule-pack worker + 显式 C 服务桥/审计
- [v0.25.0 验证记录（2026-12-19）](docs/verification/c-worker-stage1-2026-12-19.md) —— rule-pack worker、C 服务桥、审计与清理回收验证
- [v0.24.1 发布说明](docs/release-notes-v0.24.1.md) —— AI 提示词与全局文档同步（B broker / C trusted-core / 8 worker 口径）
- [v0.24.1 验证记录（2026-12-19）](docs/verification/prompt-docs-sync-2026-12-19.md) —— 提示词事实同步、文档口径检查与相关测试
- [v0.24.0 发布说明](docs/release-notes-v0.24.0.md) —— B 类注册表/备份宿主 broker 化 + 清理页只读“维护计划预览”
- [v0.24.0 验证记录（2026-12-19）](docs/verification/maintenance-broker-2026-12-19.md) —— broker 边界、维护计划预览测试、构建与 E2E
- [v0.23.0 发布说明](docs/release-notes-v0.23.0.md) —— B 类 privileged worker（受控 custom clean 桥/deleteInternal 代理）与 C 类 trusted-core 进程内收口
- [内置 B/C 类验证记录（2026-12-19）](docs/verification/builtin-bc-workers-2026-12-19.md) —— B 类迁移/clean 桥、C 类进程内元数据、测试与构建验证
- [v0.22.0 发布说明](docs/release-notes-v0.22.0.md) —— 可信内置插件 Worker-first（shortcuts/large-files/duplicates/empty-dirs）、settings.onChange 快照推送、回滚开关与产物漂移门禁
- [内置 A 类插件 Worker-first 验证记录（2026-12-19）](docs/verification/builtin-a-workers-2026-12-19.md) —— 迁移范围、夹具扫描、回退开关、构建产物与全量验证
- [v0.21.0 发布说明](docs/release-notes-v0.21.0.md) —— AI 工坊运行时测试器 MVP（临时夹具/独立子进程/真实 worker/逐步报告）与日志驱动修复闭环
- [工坊运行时测试器验证记录（2026-12-18）](docs/verification/workshop-runtime-tester-2026-12-18.md) —— 运行时测试器 MVP 的用例矩阵、边界、脱敏与桌面子进程打包验证
- [v0.20.2 发布说明](docs/release-notes-v0.20.2.md) —— AI 接口配置上下限放宽（token/超时/重试/模型回退/响应上限）与内置插件升级改造评估
- [内置插件升级改造可行性评估](docs/builtin-plugin-upgrade-assessment.md) —— 12 个内置插件逐项分级（A 类可 Worker-first / B 类需宿主清理代理 / C 类保持进程内）与分阶段路线
- [项目设计建议评审（2026-12-18）](docs/design-review-2026-12-18.md) —— 对《项目设计建议.pdf》的逐项评审：公开仓库与本地基线差异、可吸收建议、需打问号的部分与落地优先级
- [v0.20.1 发布说明](docs/release-notes-v0.20.1.md) —— AI 双插件 V4.1 Flash 接口修复（元数据合并/别名/流式 usage/规划重试）、工坊丰富度与边界提示词、真实深度测试结果
- [v0.20.0 发布说明](docs/release-notes-v0.20.0.md) —— Windows OS 级隔离可行性 spike（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界）；实测结果与残余边界；未接入生产
- [OS 级隔离可行性 spike 报告](docs/os-isolation-spike.md) —— DSH 对比、机制、实测写/读/网络/进程残余、可行性与生产化建议；复现入口 [spike/os-isolation/README.md](spike/os-isolation/README.md)
- [v0.19.0 发布说明](docs/release-notes-v0.19.0.md) —— 外部 v2 cleaner/widget/active Worker-first（worker_threads + RPC façade、宿主唯一删除入口、拒绝自定义 clean）；desktop/integration 与内置进程内；worker 非 OS 沙箱
- [外部 native 插件 Worker 运行时](docs/native-worker-runtime.md) —— 覆盖范围、RPC façade、宿主权威与删除链、协议与明确边界
- [v0.18.0 发布说明](docs/release-notes-v0.18.0.md) —— 安装入口闸门（RPC 权限确认/单文件静态校验/UI 审阅勾选/工坊静态报告闸门）+ 自动化校验加固（facts:check、product baseline、docs:check 规则数口径，修复 271→265 文案漂移）
- [v0.17.0 发布说明](docs/release-notes-v0.17.0.md) —— 自动派生项目基线 + docs:check 覆盖提示词/工坊上下文（`PROJECT_BASELINE`、提示词契约 v5、工坊上下文 schema v5）
- [v0.16.0 发布说明](docs/release-notes-v0.16.0.md) —— 大架构前置基线同步：提示词契约 v4、工坊上下文/文档/导师简报/测试口径对齐最新版本
- [Worker 运行时能力守卫](docs/runtime-capability-guard.md) —— legacy worker 插件的 fs/network/subprocess JS 层实际拦截范围与边界
- [规则 schema v2 与增量目录索引](docs/rule-schema-and-scan-index.md) —— 规则版本归一化/迁移、walk index 正确性边界
- [插件包 testkit](docs/plugin-testkit.md) —— `pnpm plugin:test <目录>` 静态自检与暂存演练
- [v0.15.0 发布说明](docs/release-notes-v0.15.0.md) —— Worker 运行时能力守卫、规则 schema v2、增量目录枚举索引（含明确安全与覆盖边界）
- [v0.14.0 发布说明](docs/release-notes-v0.14.0.md) —— 插件能力边界加固（阶段一）：全包服务端脚本静态契约在检查/暂存/启用时统一复核
- [v0.13.0 发布说明](docs/release-notes-v0.13.0.md) —— 插件包本地测试套件 testkit：一键自检清单/入口/全部脚本/相对导入/暂存演练
- [v0.12.0 发布说明](docs/release-notes-v0.12.0.md) —— 插件页面入口元数据 `client.nav`（label/icon/order）、运行时 UI page 的 icon/order 与排序稳定化
- [v0.11.0 发布说明](docs/release-notes-v0.11.0.md) —— 两个 AI 插件全流程体验升级：统一流程步骤、输入/提示词状态、分析结果与草稿权限/校验总览
- [v0.10.0 发布说明](docs/release-notes-v0.10.0.md) —— 壳层自托管：core-shell 贡献、统一 shell 导航模型、插件页面并列与核心页面收拢
- [v0.9.0 发布说明](docs/release-notes-v0.9.0.md) —— 宿主左侧边栏「插件页面」分组、插件主内容区沙箱宿主、路由/生命周期/提示词联动
- [v0.8.1 发布说明](docs/release-notes-v0.8.1.md) —— AI 清理顾问/工坊提示词优化、自定义补充提示词、明细/详情按钮 UI
- [AI 提示词与手动修改说明](docs/ai-prompts.md) —— 两个 AI 插件的提示词分层、编辑/清空入口与安全边界
- [v0.8.0 发布说明](docs/release-notes-v0.8.0.md) —— 可信清理深化：只读分析范围与清理辖区分权、删除授权持久化账本、设置/扫描页交互优化
- [v0.7.1 发布说明](docs/release-notes-v0.7.1.md) —— 第49轮工程加固：插件清单自动生成、故障注入框架、SDK 覆盖扩展、渐进拆分
- [v0.7.0 发布说明](docs/release-notes-v0.7.0.md) —— 第48轮 SDK 工程上下文系统、扫描覆盖/Windows 集成、实机清理链路修复
- [v0.6.17 发布说明](docs/release-notes-v0.6.17.md) —— Restart Manager、目录票据子项授权、AI 预算与工坊 v2 多文件包
- [v0.6.16 发布说明](docs/release-notes-v0.6.16.md) —— 规则库 395 条、删除安全链与 AI 规则评估加固
- [v0.6.15 发布说明](docs/release-notes-v0.6.15.md) —— AI 两插件真实模型深度测试修复 D1/D2；发布后规则库参考 PC-Cleaner v0.9.19 扩展
- [v0.6.14 发布说明](docs/release-notes-v0.6.14.md) —— 修复 v0.6.13 CI 红：文档计数、AI 流式超时/截断/取消回退与隐式扫描可取消限时
- [v0.6.13 发布说明](docs/release-notes-v0.6.13.md) —— 真实用户模拟 + 真实模型全链路验证补做与配置文案修复
- [v0.6.12 发布说明](docs/release-notes-v0.6.12.md) —— AI 两插件加固 + 12 个内置插件整改收口、规则 385 条
- [AI 真实模型深度测试记录（2026-11-24）](docs/verification/ai-deep-testing-2026-11-24.md) —— 顾问/工坊真实模型矩阵、缺陷 D1/D2 修复与局限
- [已知问题](docs/known-issues.md) —— 当前能力边界与机制限制
- [v0.6.11 发布说明](docs/release-notes-v0.6.11.md) —— 侧边栏与 7 区独立升级、12 插件逐个验证、工坊真实取消、AI 稳定错误码、撤销逐条原因、UI 规范统一
- [v0.6.10 发布说明](docs/release-notes-v0.6.10.md) —— 插件依赖挂起状态同步（suspended）、E7/E8 实验材料
- [v0.6.9 发布说明](docs/release-notes-v0.6.9.md) —— 旧 client 页面兼容、AI 产物过滤、工坊真实流式进度、Key 状态复核
- [v0.6.8 发布说明](docs/release-notes-v0.6.8.md) —— P0 AI 规则安全门、client bridge 校验、engines/扫描根/流式修复
- [v0.6.7 发布说明](docs/release-notes-v0.6.7.md) —— %TEMP% 逐条拆分、任务级批量操作
- [v0.6.6 发布说明](docs/release-notes-v0.6.6.md) —— P2 体验修复：数字对账/任务筛选/历史明细/AI 入口/日志日期
- [v0.6.5 发布说明](docs/release-notes-v0.6.5.md) —— 真实用户走查 P1 修复：结果定位/撤销状态/预演继续/默认推荐
- [v0.6.4 发布说明](docs/release-notes-v0.6.4.md) —— PC-Cleaner 规则库同步、即时通讯/开发环境保护网
- [v0.6.3 发布说明](docs/release-notes-v0.6.3.md) —— Phase 3：重复日志合并、插件级日志级别、结构化诊断导出
- [v0.6.2 发布说明](docs/release-notes-v0.6.2.md) —— Phase 2：结构化 JSONL、运行时日志配置、实时 tail 与 requestId
- [v0.6.1 发布说明](docs/release-notes-v0.6.1.md) —— 统一日志系统、RPC 降噪、日志查看器与性能基准
- [日志系统设计](docs/logging.md) —— 统一日志文件、轮转/保留、脱敏、RPC 日志策略与基准
- [日志系统基准](docs/benchmark-logging.md) —— 缓冲写入/读取/脱敏/RPC 摘要性能
- [v0.6.0 发布说明](docs/release-notes-v0.6.0.md) —— 插件系统 v2、独立 AI 插件工坊、真实模型验收与升级注意事项
- [AI 插件工坊真实模型验收（2026-10-26）](docs/verification/ai-workshop-live-test-2026-10-26.md) —— cleaner/widget/active/多文件页面插件生成、安装、调用与卸载记录
- [通用插件框架（P1 实施记录）](docs/generic-plugin-framework.md) —— 原生 Cordis 外部插件、`ctx.ui` 贡献、通用插件契约的当前进度
- [插件怎么用：被动插件、主动运行与持久化](docs/plugin-usage.md) —— 安装后如何扫描、如何加入定时任务、为什么没有后台常驻插件
- [AI 模型与接口兼容策略](docs/ai-model-compatibility.md) —— 官方模型 ID/版本对照、V4.1 别名迁移、`/models` 元数据合并、流式 usage/字节上限、工坊规划预算、未来接口变化应对清单
- [AI 双插件深度测试（2026-12-15）](docs/verification/ai-deep-testing-2026-12-15.md) —— V4.1 Flash 真实接口复验、工坊丰富生成（cleaner/widget/active/modify/repair）与能力边界、生成插件真实安装运行记录
- [扫描结果选择设计](docs/scan-selection-design.md) —— 分组/推荐/风险分层/批量选择/详情说明
- [市面清理工具选择交互调研](docs/research/scan-selection-ux.md) —— 11 个产品的横向对比与可借鉴模式
- [v2 选择体验验收报告](docs/verification/scan-selection-verify.md) —— 验收时的 289 条单测、真实 E2E、3000 条数据的语义与性能验收（历史快照；当前全量 468 条单测）
- [全项目复审（2026-10-24）](docs/verification/project-review-2026-10-24.md) —— 概览实时性、轻量 system/live 采样、插件/AI 工坊与文档一致性复核
- [安全与正确性复审（2026-10-24 追加）](docs/verification/security-audit-2026-10-24.md) —— 隔离区恢复穿越、取消清理、inject 兼容、插件启停竞态等修复
- [测试设计](docs/test-plan.md) —— 测试分层、命令与已知缺口
- [E7 插件卸载无残留实验](docs/experiments/e7-unload-residue.md) —— 正例/阴性对照设计、指标与实测数据（论文设计属性验证）
- [E8 插件依赖响应实验](docs/experiments/e8-dependency-response.md) —— provider/consumer、自动挂起与恢复、状态迁移数据
- [规则库审计报告](docs/rules-report.md)
- [依赖与升级策略](docs/dependency-policy.md) —— 版本锁定、已清理依赖、答辩后升级清单
- [论文写作大纲](docs/thesis-outline.md) —— 章节结构、图表清单、数据引用
- [缺陷记录](docs/defect-log.md) —— 自测发现并修复的问题（含 1 个高危越界删除与批次1 安全加固）
- [性能基准](docs/benchmark.md)

## 12. 已知限制

- 仅支持 Windows（路径策略、回收站解析、注册表操作均针对 Windows 实现）；
- 未做代码签名与安装包（可用 electron-builder 补充）；
- 启动项以禁用为主：HKCU Run / 用户启动文件夹走 `StartupApproved` 禁用，计划任务走 `/DISABLE`，均可在任务管理器或 `schtasks /ENABLE` 恢复；HKLM / 公共启动文件夹仍删除并保留 `.reg` 备份；
- `Program Files` 下的残留目录只提示、不允许删除（保守策略）；
- 扫描结果不持久化：重启应用后需要重新扫描才能继续清理；
- 8.3 短名解析依赖 `cmd.exe`，失败时静默降级（少一层保护，不影响主流程）。
- AI 插件依赖外网 API，离线时不可用；API Key 以明文保存在本机 `config.json`。
- AI 工坊的生成质量受模型影响；生成包会做清单/inject/commands 自动修复，修复项会以校验 warning 展示；desktop 类型插件只能在 Electron 外壳中加载 `window` 服务。
- 安全模型的边界与残余风险（TOCTOU、同用户本地攻击、插件即可信代码等）见 [威胁模型](docs/threat-model.md)。

## 启动脚本一览

| 双击 | 作用 | 窗口 |
| --- | --- | --- |
| `1-启动网页版-后台运行.bat` | 浏览器版（默认） | 最小化，任务栏有图标 |
| `2-启动网页版-显示控制台.bat` | 浏览器版，显示实时日志 | 前台控制台 |
| `3-启动网页版-完全隐藏.bat` | 浏览器版，无窗口常驻 | 无 |
| `4-启动桌面版-后台运行.bat` | Electron 桌面版 | 最小化 |
| `5-启动桌面版-显示控制台.bat` | 桌面版，显示构建/运行日志 | 前台控制台 |
| `6-查看运行状态.bat` | 查看 运行中 / 正在启动 / 未运行 | 前台，按任意键关闭 |
| `7-关闭CordClean.bat` | 结束 CordClean 全部进程（网页/桌面通用） | 前台，按任意键关闭 |

所有启动脚本都是 **Node 实现**（`scripts/launch.mjs` / `status.mjs` / `stop.mjs`），不依赖 PowerShell；
依赖已安装时不会联网下载。界面右上角还有 ⏻ 电源按钮，可一键退出。

## 13. 许可

本项目采用 **PolyForm Noncommercial License 1.0.0**，仅允许非商业用途（包括个人学习、研究、教学、公益等）。任何商业使用、商业产品集成、付费分发或企业内部商业用途，均需事先取得作者书面授权。

- 许可全文：[LICENSE](LICENSE)
- 说明：此前已按 MIT License 发布的版本仍适用当时的 MIT 许可；自本次许可变更起，主分支及后续版本适用 PolyForm Noncommercial License 1.0.0。
