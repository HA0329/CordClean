# CordClean · 基于 Cordis 插件架构的 Windows 安全清理工具

[![CI](https://github.com/HA0329/CordClean/actions/workflows/ci.yml/badge.svg)](https://github.com/HA0329/CordClean/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/HA0329/CordClean?include_prereleases&label=release)](https://github.com/HA0329/CordClean/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> 本科毕业设计项目《基于 Cordis 插件架构的 Windows 安全清理工具的设计与实现》配套系统。
>
> 本文中的“安全”指删除行为**可约束、可恢复、可审计**，不是杀毒/防护类安全软件。
> 项目数量与性能口径以 [项目事实表](docs/project-facts.md) 和 [性能基准](docs/benchmark.md) 为准；历史发布说明保留发布时的数字。
>
> 目标不是再做一款「CCleaner 克隆」，而是验证一件事：**把"清理能力"抽象成插件，用插件框架统一管理生命周期、依赖、配置与安全边界**，从而让工具可扩展、可裁剪、可审计。

当前版本 **`0.11.0`**（2026-12-14）。测试规模以 [项目事实表](docs/project-facts.md) 为准：12 个内置插件（8 个默认启用）· 38 个清理任务 · 82 个 RPC · 37 类 395 条规则 · 134 个测试文件 / 1137 个用例（Windows 串行全量实测；Linux 本地会跳过平台专属用例）。

更新记录：[CHANGELOG.md](CHANGELOG.md) · 发布约定：[docs/release-process.md](docs/release-process.md) · 贡献指南：[CONTRIBUTING.md](CONTRIBUTING.md) · 安全政策：[SECURITY.md](SECURITY.md)

## 1. v0.11.0 更新重点

v0.8.1 ～ v0.11.0 连续四个版本都在补同一件事的两个侧面：**插件能不能真正长到宿主外壳里**，以及**两个 AI 插件的全流程是否看得懂**。四个版本都没有改删除安全链、插件包协议与 RPC 契约。

| 版本 | 主题 | 关键变化 |
| --- | --- | --- |
| v0.11.0 | 两个 AI 插件全流程升级 | 共享 `AiFlowSteps.vue` 步骤条（顾问 4 步 / 工坊 5 步，含已完成/进行中/待办/错误与每步提示）；顾问状态栏显示提示词来源与上下文/截图摘要，结果新增四项概览与「查看上次结果」锚点；工坊审阅区新增草稿信息总览（文件与体积、类型与界面、权限声明、校验状态） |
| v0.10.0 | 壳层自托管 | 核心页元数据从 `navigation.ts` 迁到贡献表 `shell/core-pages.ts`（6 分组 / 7 页面），新增 `shell/core-shell.ts` 视图绑定与 `shell/compose-shell.ts` 统一组合模型；`SidebarNav.vue` 只渲染组合结果，核心与插件页面共用选中态、焦点与搜索路径 |
| v0.9.0 | 插件页面一等扩展点 | v2 插件包声明 `manifest.client = { mode: "page" }` 后，启用即在侧边栏「插件页面」分组出现入口，主内容区以 `sandbox="allow-scripts"` iframe 承载；路由 `#plugin-page/<pluginId>[/<pageId>]` 支持深链接/前进后退，禁用即移除；核心导航仍不可被插件修改 |
| v0.8.1 | AI 提示词与界面修复 | 顾问提示词契约升到 v3（只给建议、不声称已执行）；两个 AI 插件新增「自定义补充提示词」（只追加、不覆盖安全基线）；扫描结果按钮统一软按钮样式；新增 [提示词说明](docs/ai-prompts.md) |

上一版 v0.8.0 是**可信清理深化**：分析/清理分权（`analysis.readOnlyRoots`）、删除授权持久化账本（`audit/ticket-consumed.jsonl`，跨重启拒绝重放）、界面回归修复；详见 [v0.8.0 发布说明](docs/release-notes-v0.8.0.md)。

## 2. 核心特性

| 能力 | 说明 |
| --- | --- |
| 插件化清理 | 12 个内置插件（8 个默认启用）、默认 38 个清理任务，每个插件独立启停、独立配置、热重载 |
| 运行时插件管理 | 「插件」页面可启用/停用/热重载插件，配置写入 `config.json`，无需重启应用 |
| 通用插件框架 P1 | 外部插件可按原生 Cordis 插件加载，拥有完整 `ctx`；可贡献概览卡片、状态栏、命令、iframe 沙箱页面；主动事件/通知可实时刷新 UI；Electron 壳提供悬浮窗口/托盘；旧 worker cleaner 插件继续兼容 |
| 插件包 v2 | 外部插件升级为「目录 + `plugin.json` 清单」：`apiVersion`/`engines` 兼容检查、权限清单、staging → 校验 → 原子落盘/回滚安装事务、包内 `client/` 页面经 `cordclean-plugin://` 协议加载；旧单文件插件继续兼容 |
| 安全策略 | 六层删除安全链：路径策略 + 链接祖先 + 补偿链（`CleanTicket`，一次性 + TTL）+ 执行器复核（签发后 size/mtime、受保护目录扫描）+ 内部维护路径受控通道（`deleteInternal`）+ 隔离区/回收站 + 审计；注册表类插件额外 `reg export` 备份；本地服务随机 token + Host/Origin 校验（见 [威胁模型](docs/threat-model.md)） |
| 扫描/清理分离 | 先扫描出「可清理项」，用户勾选后再执行；支持 `dryRun` 预演；扫描与清理都有独立实时进度页，切换侧边栏不会中断 |
| 分析 / 清理分权 | 手动扫描根与只读分析根分离：AI 只把建议目录写入只读范围，不授予删除权限；内置分析插件只为手动根声明清理辖区（v0.8.0） |
| 插件页面（v0.9.0） | v2 插件包声明 `client.mode=page` 后，宿主侧边栏自动出现「插件页面」入口，主内容区以 `sandbox="allow-scripts"` iframe 承载；路由可深链接，禁用/卸载即移除，核心导航不可被插件替换 |
| 壳层自托管（v0.10.0） | 核心页元数据与视图绑定都改为贡献表（`shell/core-pages.ts` / `shell/core-shell.ts`），侧边栏只渲染 `composeShellNavigation()` 的统一结果，核心页与插件页共用选中态、键盘焦点与搜索 |
| AI 全流程步骤条（v0.11.0） | 两个 AI 页面共用 `AiFlowSteps.vue`：顾问 4 步、工坊 5 步，状态来自真实表单/结果；状态栏显示提示词来源与上下文摘要，结果/草稿各有四项信息总览 |
| 删除授权账本 | 一次性票据的消费记录 `fsync` 落盘到 `audit/ticket-consumed.jsonl`，进程重启后仍拒绝重放；账本不可用时 fail-closed（v0.8.0） |
| 定时任务 | 多计划定时扫描；每个任务可自定义名称、按间隔或每天固定时间运行；自动清理需授权，规则变化后授权失效；扫描不完整时自动阻止清理 |
| 扫描结果选择 v2 | 千条级结果按「分类 → 任务」聚合；安全项智能推荐，谨慎/高风险项显式确认；支持风险/大小/任务筛选、三态整组勾选、逐项明细 + 详情说明 + 打开位置、受保护只读视图、清理确认摘要 |
| 双外壳 | 同一内核与界面，可运行在浏览器（HTTP + WebSocket）或 Electron（IPC）中 |
| AI 顾问插件 | 把脱敏的本机画像交给 DeepSeek 等 OpenAI 兼容接口，产出结构化清理建议 |
| AI 插件工坊（独立插件） | 独立页面 + 独立插件：生成原生 Cordis 通用插件（cleaner/widget/active/desktop），**默认产出多文件 v2 插件包**（清单 + `index.mjs` + 可选 `client/` 页面 + 权限清单）；拥有独立 API 设置（Key / baseUrl / 接口形态 / 模型 / 思考等级 / JSON / extraBody），与 AI 建议互不影响；审阅页可增删改文件与清单后再安装；安装走 staging、原子落盘与回滚；模型输出不完整时自动修复清单/inject/commands 并给出 warning |
| 可维护性（v0.7.1） | 内置插件清单由信任清单生成并做 CI 漂移检查；关键模块开始按领域拆分，行为测试保持回归 |
| 可观测 | 扫描/清理进度事件、结构化日志、清理历史、失败归因 |
| 日志与诊断 | 统一 JSONL `cordclean.log`：内核/插件/RPC 同一文件、requestId 关联、失败/慢请求优先、参数摘要 + 脱敏、可配置轮转/保留、**重复日志合并**、**插件级日志级别**；界面支持筛选/搜索/暂停/自动刷新/**实时 tail**；支持 txt 与结构化 JSON 诊断导出 |

## 3. 技术栈

- **内核**：Node.js 22+ / TypeScript 5.9 / [Cordis](https://github.com/cordiverse/cordis) 4（`cordis@4.0.0-rc.12`）插件框架
- **配置校验**：Schemastery（Cordis 生态的 schema 库）+ zod（RPC 参数校验）
- **界面**：Vue 3 + Vite + Element Plus
- **传输层**：JSON-RPC 2.0（WebSocket / Electron IPC 双实现，`ApiMap` 共 82 个方法）
- **桌面外壳**：Electron 38（`sandbox: true` + `contextIsolation: true`）
- **Windows 原生**：N-API 插件 `packages/utils/native/windows-fs`（ACL 查询、独占句柄识别、回收站操作；缺失时降级为纯 JS 路径）
- **审计**：JSONL 清理历史 + `audit/ticket-consumed.jsonl` 删除授权账本（fsync 追加写）
- **测试**：Vitest（134 个测试文件 / 1137 个用例；Windows 平台专项 `test:windows`）
- **构建**：esbuild（主进程）+ Vite（界面）

## 4. 架构总览

```
┌──────────────────────────────────────────────────────────────────────┐
│                          外壳层（可替换）                             │
│   apps/web  ──────────────┐          ┌──────────────  apps/desktop   │
│   HTTP + WebSocket 服务    │          │   Electron 主进程 + preload    │
└───────────────────────────┼──────────┼───────────────────────────────┘
                            │ JSON-RPC │
┌───────────────────────────▼──────────▼───────────────────────────────┐
│                     传输层 packages/host                             │
│   api.ts：82 个 RPC 方法（与传输无关）   server.ts：静态资源 + WS      │
│   Host/Origin/token 校验、CSP 注入、WS 1MB 上限、畸形 URL → 400       │
└───────────────────────────┬──────────────────────────────────────────┘
                            │ 直接调用
┌───────────────────────────▼──────────────────────────────────────────┐
│         内核层 packages/core（含 TicketLedger 删除授权账本）         │
│  Settings  System  PathPolicy  Quarantine  History  Cleaner          │
│  PluginManager（用 ctx.plugin 装载所有清理插件）                     │
└───────────────────────────┬──────────────────────────────────────────┘
                            │ ctx.cleaner.define(...)
┌───────────────────────────▼──────────────────────────────────────────┐
│                  插件层 packages/plugins/*（12 个）                   │
│  rule-pack scheduler shortcuts recycle large-files duplicates        │
│  empty-dirs leftovers startup registry ai ai-workshop                │
└───────────────────────────┬──────────────────────────────────────────┘
                            │ 只依赖契约与工具
┌───────────────────────────▼──────────────────────────────────────────┐
│      契约 packages/shared（纯类型）  工具 packages/utils（含原生）    │
│      SDK 生成物 sdk/generated（声明 / Schema / 知识 / 基线）           │
└──────────────────────────────────────────────────────────────────────┘
```

关键设计点：**插件只依赖 `shared` + `utils`，不依赖内核实现**。插件看到的是 `ctx.cleaner` / `ctx.pathPolicy` 这样的能力契约（由 `declare module 'cordis'` 做类型增强），因此内核可以替换实现而不影响插件，插件也可以被内核在运行时装卸。插件的信任边界与残余风险见 [威胁模型](docs/threat-model.md)。v0.10.0 起，外壳侧的导航不再是 `App.vue` 里的静态表：核心页元数据、视图绑定与插件贡献统一由 `packages/ui/src/shell/*` 组合成一份导航模型，侧边栏只渲染结果，插件页面因此能和核心页并列。

## 5. 目录结构

```
.
├── apps/
│   ├── web/                  # Web 外壳：内核 + HTTP/WS 服务（回环监听 + token）
│   └── desktop/              # Electron 外壳：主进程 + preload（sandbox + CSP）
├── packages/
│   ├── shared/               # 契约层：类型、常量、纯函数、Context 类型增强
│   ├── utils/                # 工具层：路径、遍历、文件操作、命令、哈希
│   │   └── native/windows-fs # N-API Windows 原生插件（ACL / 句柄 / 回收站）
│   ├── core/                 # 内核：服务实现 + 插件管理器 + 生成的内置插件清单
│   ├── host/                 # 传输层：RPC 方法 + WebSocket/HTTP 宿主
│   ├── ui/                   # 界面：Vue 3 单页应用（shell/ 贡献表、plugin-nav 路由、PluginPageView 宿主）
│   └── plugins/              # 12 个清理插件（每个是一个独立包）
├── sdk/generated/            # SDK 声明 / JSON Schema / 知识分块 / 项目基线
├── scripts/
│   ├── plugins/              # 内置插件信任清单与 manifest 生成器
│   └── sdk/                  # TypeChecker SDK 生成器与漂移检查
├── tests/                    # Vitest 测试（134 个文件 / 1137 个用例，含故障注入）
├── bench/                    # 性能基准脚本
└── docs/                     # 架构、威胁模型、插件规范、验证记录、论文素材
```

## 6. 快速开始

**Windows 一键启动（推荐）**：双击仓库根目录的 `1-启动网页版-后台运行.bat`

- 自动检查 Node.js / pnpm；
- 依赖已安装 → **跳过 pnpm install**，直接启动浏览器版（约 1~2 秒）；
- 首次运行或依赖缺失 → 自动 `pnpm install`（已内置 Electron 国内镜像）；
- 想启动桌面版：双击 `4-启动桌面版-后台运行.bat`（或 `5-启动桌面版-显示控制台.bat`）。

手动方式：

```bash
pnpm install
pnpm start:web        # 浏览器外壳，默认 http://127.0.0.1:7801/
pnpm start:desktop    # Electron 桌面应用
```

开发与验证命令：

| 命令 | 作用 |
| --- | --- |
| `pnpm dev:web` / `pnpm dev:desktop` | 开发模式启动浏览器 / 桌面外壳 |
| `pnpm test` | 全量 Vitest（会先构建 UI） |
| `pnpm test:security` / `test:engine` / `test:ai` / `test:api` / `test:platform` | 按领域跑子集 |
| `pnpm test:windows` | Windows 平台与原生安全专项 |
| `pnpm test:sdk` | SDK 生成器 / 基线 / 五态 / 工坊闸门专项 |
| `pnpm test:plugins` | 内置插件清单生成与漂移回归 |
| `pnpm typecheck` / `pnpm typecheck:ui` | 内核 TS / Vue 模板类型检查 |
| `pnpm plugins:generate` / `pnpm plugins:check` | 生成 / 检查内置插件 manifest |
| `pnpm sdk:generate` / `pnpm sdk:check` | 生成 / 检查 SDK 声明、Schema、知识与基线 |
| `pnpm facts` / `pnpm docs:check` | 生成项目事实表 / 校验文档口径 |
| `pnpm build` / `pnpm build:desktop` | 构建 UI + 主进程 / 仅桌面产物 |
| `pnpm bench` / `pnpm bench:logging` | 性能基准（覆盖 benchmark.md）/ 日志基准 |
| `pnpm smoke` | 内核冒烟测试 |

端到端检查需要先构建桌面产物：

```bash
pnpm build:desktop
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

## 7. 内置插件

| 插件 | 任务 | 风险 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `rule-pack` | 规则库（默认 31 类 / 306 条规则任务；总库 37 类/395 条） | 安全~高风险 | 启用 | 数据驱动：catalog + extra 两套 JSON，新增清理域只需加数据（见 §7.2） |
| `scheduler` | —（定时扫描，不产生清理任务） | — | 禁用 | 多计划扫描并通知；每个任务可自定义名称；`clean` 模式需显式授权，授权与任务范围/模式绑定 |
| `shortcuts` | 失效快捷方式 | 高风险 | 禁用 | 纯二进制解析 `.lnk`，只清理目标不存在的死链 |
| `recycle` | 回收站 | 安全 | 启用 | 解析 `$I/$R` 结构，按原始路径展示 |
| `large-files` | 大文件 | 谨慎 | 启用 | 只报告，需手动勾选 |
| `duplicates` | 重复文件 | 谨慎 | 启用 | 体积 → 4KB 头部哈希 → 全量 SHA-256 三级策略 |
| `empty-dirs` | 空目录 | 安全 | 启用 | 跳过 junction/node_modules |
| `leftovers` | 应用残留 | 高风险 | 启用 | 注册表卸载项比对；目录类只提示 |
| `startup` | 启动项 | 谨慎 | 启用 | Run/RunOnce、启动文件夹、计划任务；删除前导出 `.reg`（需管理员） |
| `registry` | 注册表问题 | 高风险 | 启用 | 无效卸载项 / App Paths；删除前导出 `.reg`（需管理员） |
| `ai` | —（提供 `ctx.ai` 服务） | — | 禁用 | 三种接口形态、模型与推理等级可配置；默认禁用（见 §7.1） |
| `ai-workshop` | —（生成并安装插件） | — | 禁用 | AI 插件工坊：计划 → 代码 → 审阅 → 安装；生成前后强制 SDK 上下文检查（见 §8） |

> 默认启用 8 个插件（rule-pack + recycle/large-files/duplicates/empty-dirs/leftovers/startup/registry），
> 默认任务 38 个 = 规则库 31 + 插件 7；在设置里启用 `shortcuts` 后会多一个任务。

### 7.1 AI 顾问：接口可配置、可演进

大模型接口是最容易变的部分（DeepSeek 已把 `deepseek-chat` 换成 `deepseek-flash`，
并新增了思考模式 / 推理等级）。因此 AI 插件刻意不把任何接口细节写死：

> 官方当前请求 ID：`deepseek-flash`（实际由 **DeepSeek-V4.1-Flash-1017** 提供服务）与
> `deepseek-v4-pro`（DeepSeek-V4-Pro-0813）；旧 ID `deepseek-v4-flash` 等仍被接受但已退役。
> 插件会把有官方说明的旧 ID 迁移到稳定 ID；`/models` 的显示名/上下文/输出上限才是运行时依据，
> 未知模型名则原样保留。完整约定见 [AI 模型与接口兼容策略](docs/ai-model-compatibility.md)。

| 配置项 | 作用 |
| --- | --- |
| `apiShape` | `chat` / `messages` / `responses` 三种形态，分别对应 `/chat/completions`、`/anthropic/v1/messages`、`/responses` |
| `baseUrl` + `chatPath` + `modelsPath` | 地址与路径都可改；`messages` 形态会自动补 `/anthropic` 前缀 |
| `model` | 默认 `deepseek-flash`；自由文本，可手动输入任意模型名；界面「获取模型」从 `/models` 动态拉取候选（失败则用内置目录），并显示模型版本/上下文 |
| `reasoningEffort` | `auto/off/low/medium/high/max`，按形态映射：chat → `thinking`+`reasoning_effort`，messages → `output_config.effort`，responses → `reasoning.effort` |
| `jsonMode` | chat 用 `response_format`，responses 用 `text.format`，messages 用提示词约束 |
| `maxTokens` | 最大输出 token；默认 3000，按 `/models` 的 `max_output_tokens` 上限收敛，不再静默抬高 |
| `extraBody` | **逃生舱**：任意 JSON 深合并进请求体，可覆盖上述所有字段；厂商新增参数时改这里即可 |
| `extraHeaders` | 追加/覆盖请求头（代理、beta 开关、自定义鉴权） |
| `systemPrompt` | 覆盖内置提示词 |
| `timeoutMs` / `retries` | 超时与重试（仅对超时/429/5xx 退避重试） |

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

### 7.2 规则库：内容和代码分离

`rule-pack` 插件把 `packages/plugins/rule-pack/rules/` 下的规则自动变成清理任务：

- **来源**：从 [PC-Cleaner](https://github.com/HA0329/PC-Cleaner) **v0.9.11**（规则数据 0.9.9）导入，2026-11-24 参考 **v0.9.19** 扩充 10 条安全规则；两套数据文件：
  - `catalog.json`：**28 个分类 / 265 条规则**（原始导入 + v0.9.19 安全扩充；上游 `broken_shortcuts` 由 `shortcuts` 插件实现、`dev_purge` 依赖 `<CWD>` 语义未导入）；
  - `extra.json`：**9 个分类 / 130 条规则**（后续扩充）；
  - 合计 37 类 / 395 条（默认装载 31 类 / 306 条；同一目标可能被多个分类引用）。
- **默认装载**：非高风险、非 `deepOnly` 的规则默认生效，约 **31 类 / 306 条**；高风险分类（浏览器密码/Cookie、Windows.old、Downloads 大文件等）
  与 `deepOnly` 规则默认不装载，可在设置里打开；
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

## 8. SDK 工程上下文系统（第 48–49 轮）

AI 工坊生成插件时，模型依赖的 SDK 说明如果靠手写，会随源码演进而漂移：模型可能调用已删除的 API、传错参数，或按旧契约生成与当前宿主不兼容的代码。第 48 轮把「模型看到的 SDK 知识」改为**源码的确定性投影**，第 49 轮把覆盖扩展到 45 个公开类型。

### 8.1 流水线

```
scripts/sdk/whitelist.ts（显式登记 file + symbol + topic + risk + scopes）
        │
        ▼
TypeChecker 提取（类型闭包 / 签名 / JSDoc / 源码哈希）
        │  pnpm sdk:generate
        ▼
sdk/generated/{sdk.d.ts, schema.json, knowledge.json, baseline.json}
        │  pnpm sdk:check（CI 只检查、不改写）
        ▼
基线差异（types/rpc/manifest/permissions/execution/knowledge 六域）
        ▼
五态检查（complete / partial / stale / conflict / insufficient）
        ▼
AI 工坊四个强制入口 → 人工审批 → 静态检查 → 宿主复核 → 安装
```

生成器是纯离线工具：只读源码与白名单，不启动应用、不探测运行时，产物排序与序列化确定；时间戳只写入不参与比较的 `meta.json`。JSDoc 换行会归一化，避免 Windows CRLF 检出导致哈希漂移。

### 8.2 白名单与生成物

TypeScript 的 `export` 不等于公共 API。只有 `scripts/sdk/whitelist.ts` 登记的符号进入生成物，未登记的内部执行器、原生绑定结构、宿主实现不会公开。v0.7.1 首批扩展到 **45 个公开类型**，生成 45 个知识分块、82 个 RPC、16 个 Manifest 字段、4 个权限与 4 个执行契约，TypeScript 5.9.3 提取。每个知识分块带 `sourcePath` / `sourceHash` / `sdkVersion` / `schemaVersion`，模型引用知识时可回到具体源文件。

覆盖范围包括：路径策略、扫描/清理项、执行器、补偿/恢复、隔离区、插件生命周期与安装、事件/UI、RPC 错误码、Windows 原生能力、AI 工坊工程计划。v0.8.0 随票据账本同步了 `consume()` 的失败原因（新增 `ledger-unavailable`）；v0.9.0～v0.11.0 未改动公开契约，基线在 0.10.0 重新生成后保持 `sdk:check` 通过。

### 8.3 基线与五态

基线覆盖六个域：类型、RPC、Manifest、权限、执行契约、知识索引；差异类型为新增、删除、签名变化、源码变化、知识过期。五态按优先级判定：`conflict` > `insufficient` > `stale` > `partial` > `complete`。`conflict` / `insufficient` / `stale` 一律禁止代码生成；cleaner 在非 `complete` 状态下禁止 `cleanup-execution`。

### 8.4 闸门与边界

工坊的计划生成、代码生成、批准计划回传、定点修复四个入口都不能绕过检查；不通过时返回结构化 issue（category/severity/message），而不是让模型重试。上下文通过**不等于**安全授权：权限清单、人工审批、静态检查与执行器复核仍然保留。SDK 知识只覆盖白名单内的静态契约，动态行为与原生调用仍依赖 `test:windows` 与实机验证。

```bash
pnpm sdk:generate   # 从真实 TypeScript 源码生成 SDK 声明/Schema/知识/基线
pnpm sdk:check      # CI 漂移检查：只检查，不自动改写生成物
pnpm test:sdk       # 生成器/基线/五态/工坊闸门专项（4 文件 / 24 用例）
```

实现细节见 [第48轮 SDK 实现](docs/sdk-implementation-round48.md)、[第49轮工程加固](docs/engineering-hardening-round49.md)。

## 9. 安全设计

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
   - 容量与文件数上限、可配置保留天数；清单损坏/截断按 fail-closed 处理。
4. **注册表备份**（`startup` / `registry` / `leftovers` 插件）
   - 删除键/值之前先 `reg export` 到 `数据目录\backups\*.reg`，导出失败则放弃删除。
5. **本地服务与外壳**
   - Web 外壳只监听 `127.0.0.1`，每次启动生成 CSPRNG 随机 token（`crypto.randomBytes`），
     静态页面注入 token；`/api/rpc` 与 WebSocket 均校验 token，并校验 **Host**（阻断 DNS rebinding）
     与 **Origin**（阻断跨站页面拿 token 调用）、限制 WS 消息 ≤ 1 MB、非法 URL 返回 400 而不是崩溃；
   - Electron 外壳 `sandbox: true` + `contextIsolation: true` + `nodeIntegration: false`，preload 只暴露最小 IPC；
     禁止新窗口、非白名单导航被拦截，界面带 CSP；`app/open-path` 使用 `explorer` 参数数组，消除命令拼接注入。
6. **SDK 上下文与插件清单闸门**（v0.7.0 / v0.7.1）
   - 工坊四入口强制五态检查；`conflict` / `insufficient` / `stale` 禁止生成；
   - 内置插件只能来自 `scripts/plugins/builtin-plugins.json`；`plugins:check` 校验版本与清单漂移，目录扫描不会自动注册或执行；
   - 原生 `windows-fs` 与主进程同权限，只应从本仓库构建或官方发布包获取；缺失时功能降级，保护强度下降。

7. **删除授权消费账本**（v0.8.0，`packages/core/src/domains/safety/ticket-ledger.ts`）
   - 一次性票据消费记录追加写入 `dataDir/audit/ticket-consumed.jsonl`，写后 `fsync` 才报告消费成功；
   - 启动时加载历史记录，进程重启后同一 nonce 仍被拒绝；过期记录不再参与拒绝，由票据 TTL 负责；
   - 账本损坏/不可写时 fail-closed（`ledger-unavailable`），新票据也不能执行，原文件保留；
   - 只存 `nonce` / `ticketId` / `expiresAt` / `consumedAt`，不落盘待删除文件路径。
8. **分析范围与清理辖区分权**（v0.8.0）
   - `analysis.readOnlyRoots` 只读分析范围与 `analysis.roots` 手动扫描根分离；
   - AI 根建议只写只读范围，盘符根与 AppData/Desktop/Downloads/Windows/Program Files 等宽目录禁用并在提交时过滤；
   - 内置分析插件扫描 `roots + readOnlyRoots`，但只为 `roots` 声明清理辖区；仅有只读根时扫出的项在补偿链阶段被路径策略以 `outside` 拒绝。

此外：`walk` 默认不跟随链接；删除链接只删链接本身；长路径统一 `\\?\` 前缀；
文件被占用时记录失败而不是中断整个任务；同一清理项重复提交只执行一次；`clean/start` 只接受 `itemIds`，
不信任界面回传的清理项内容。

## 10. CI 门禁与测试

CI 在 **Windows runner** 上按真实目标平台执行，顺序为：

1. `pnpm install --frozen-lockfile`；
2. `node-gyp rebuild` 构建 Node ABI 的 `windows-fs` 原生插件，并断言产物存在；
3. `pnpm build:ui`；
4. `pnpm facts` → `pnpm docs:check`（文档数字/术语一致）；
5. `pnpm sdk:check` + `pnpm test:sdk`（SDK 生成物漂移与专项）；
6. `pnpm plugins:check`（内置插件清单漂移）；
7. `pnpm typecheck` + `pnpm typecheck:ui`；
8. `pnpm test:windows`（Windows 平台/原生安全门禁）；
9. `pnpm vitest run`（全量）；
10. 按 Electron ABI 重建原生插件 → `pnpm build:desktop`，断言打包产物包含 `.node`。

测试覆盖：

| 测试文件 | 关注点 |
| --- | --- |
| `path-policy` / `path-attack` / `paths-normalize` | 保护目录、辖区边界、14 种路径写法绕过、`\\?\` 长路径/UNC 规范化 |
| `fs-safety` / `windows-native-fs` | 联接点/符号链接、只读文件、长路径、中文/emoji 文件名、独占句柄、ACL |
| `engine` / `engine-robust` | 扫描/清理、取消、截断、去重、失败归因、自定义清理 |
| `plugins` / `plugins-robust` / `external-proxy` / `external-install` | 启停、热重载、配置校验、异常隔离、外部插件信任边界 |
| `builtin-manifest` | 内置插件清单生成一致性、版本校验、未登记目录拒绝、漂移检测不写回 |
| `fault-injection` | 十类系统级故障：崩溃、写入失败、磁盘不足、插件死循环/崩溃、票据重放、配置损坏、安装中断、文件替换、权限异常 |
| `ticket-ledger` | 跨重启重放拒绝、账本损坏/不可写时 fail-closed、原文件保留 |
| `analysis-root-separation` | 只读根不进入 `pathPolicy.roots()`/`rootOf()`、旧配置缺字段归一为空数组 |
| `health-workflow` / `quit-confirmation` | 系统体检任务计数、退出确认三态文案与 420px 紧凑宽度 |
| `plugin-nav` | 插件页面条目构建（v2 client 页面 / 运行时 pages）、路由编解码与非法路径、页面标题解析 |
| `shell-composition` | 核心页贡献完整性、插件分组置顶、搜索过滤空分组、统一 area 结构 |
| `quarantine` / `state` / `undo` | 隔离与恢复、设置边界、历史健壮性、撤销凭据 |
| `rpc` / `host-server` / `batch1-hardening` | 鉴权、错误码、超大请求体、目录穿越、Host/Origin、原型污染、clearRoot 边界 |
| `logging` | 统一日志文件、轮转/保留、脱敏、RPC 降噪策略、内核日志与诊断导出 |
| `ai` / `ai-robust` / `ai-shapes` | 三种接口形态、推理等级映射、extraBody 逃生舱、模型列表、探测、重试、隐私约束 |
| `ai-plugin-workshop` / `ai-workshop-plugin` | 工坊生成链路：清单字段修复、inject/commands 自动补全、多文件包、独立接口配置、真实模型生成-校验-安装-调用 |
| `plugin-v2-e2e` / `ai-plugin-package` | v2 安装事务生命周期、client 资源、AI 草稿包安装、失败回滚 |
| `rule-pack-evaluator` / `plugin-rules` | 规则评估与引擎 protected 语义对齐、回收站 `$I` 解析、注册表垃圾键判定 |
| `sdk-generator` / `sdk-baseline` / `sdk-context` | 白名单 TypeChecker 提取、确定性生成、六类基线差异、五态完整性检查 |
| `ai-workshop-context-check` | 工坊生成前强制上下文检查；RPC、批准计划/定点修复入口不可绕过 |

实测性能（**v0.6.10 快照，2026-11-23 重跑**，Windows 11 26100 · Ryzen 5 5600 · Node 24.22.1，详见 [性能基准](docs/benchmark.md)；v0.7.1 ～ v0.11.0 均未重跑 `pnpm bench`）：

| 指标 | 数值 |
| --- | --- |
| 内核启动（仅服务） | 6.5 ms |
| 完整启动（12 插件 / 38 任务） | 167.6 ms |
| 扫描吞吐（4000 文件 / 40 目录，0.16 s） | **25 786 文件/秒** |
| 删除吞吐（4000 文件，1.97 s） | **2 031 文件/秒** |
| 隔离区写入 | 1.95 ms/文件 |
| SHA-256 吞吐 | 342 MB/秒 |
| 常驻内存 RSS / 堆内存 | 132.6 MB / 12.4 MB |

测试规模以 [项目事实表](docs/project-facts.md) 为准：最近一次 Windows 串行全量实收 133 个测试文件 / 1128 个用例通过（5 个平台用例跳过，合计 1133 个执行用例；生成器 4 用例由 `test:sdk` 单独执行），事实表因此记为 134 个文件 / 1137 个用例。Linux 本地会跳过 5 个平台专属用例。`test:sdk` 4 文件 / 24 用例，`test:plugins` 4 用例（生成器测试单独运行，避免占用全量 worker）。

## 11. 界面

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

## 12. 扩展插件

### 12.1 内置插件

1. 复制 `packages/plugins/empty-dirs` 为 `packages/plugins/<id>`，改 `package.json` 的 `name`；
2. 按 [插件开发规范](docs/plugin-authoring.md) 实现 `src/index.ts`（`defineCleanerPlugin` + `ctx.cleaner.define`）；
3. 在 `scripts/plugins/builtin-plugins.json` **显式登记** id、包名、展示名、分类与默认启用状态；
4. 把包加入 `packages/core/package.json` 依赖；
5. 运行 `pnpm plugins:generate` 重新生成 `packages/core/src/manifest.ts`，再 `pnpm install && pnpm dev:web`。

目录扫描只用于发现未登记插件并报错，**不会自动注册或执行**——这是故意的信任控制。内核本身无需改动。

### 12.2 外部插件

外部插件按 [v2 插件包规范](docs/plugin-package-v2.md) 打包（`plugin.json` + `index.mjs` + 可选 `client/`），安装走 staging → 校验 → 原子落盘/回滚。第三方插件的信任边界与安装风险见 [威胁模型](docs/threat-model.md)：**安装外部插件等同于执行本机代码**，请只安装可信来源。

## 13. 文档索引

**事实与论文**

- [项目事实表](docs/project-facts.md) —— 插件/任务/RPC/测试/规则的唯一计数来源，`pnpm facts` 自动生成
- [开题报告对齐表](docs/proposal-alignment.md) —— 开题声明与代码/测试证据的逐条映射、术语统一与待补差异
- [论文写作大纲](docs/thesis-outline.md) —— 章节结构、图表清单、数据引用
- [导师简报](docs/mentor-brief/) —— 单文件离线 HTML，含系统截图与关键指标

**架构与安全**

- [架构设计](docs/architecture.md) —— 分层结构、Cordis 用法、清理引擎与安全模型，论文第 3、4 章可直接引用
- [威胁模型与信任边界](docs/threat-model.md) —— 本地服务鉴权、插件信任模型、SDK 上下文与已知残余风险
- [插件开发规范](docs/plugin-authoring.md)
- [v2 插件包规范](docs/plugin-package-v2.md) —— 目录 + `plugin.json`、权限与兼容检查、安装事务、`client/` 自定义协议、AI 工坊产出 v2 包
- [通用插件框架（P1 实施记录）](docs/generic-plugin-framework.md) —— 原生 Cordis 外部插件、`ctx.ui` 贡献、通用插件契约的当前进度

**插件与 SDK**

- [第48轮 SDK 工程上下文实现](docs/sdk-implementation-round48.md) —— TypeChecker SDK 生成、基线差异、五态检查、工坊强制闸门、CI 漂移门禁
- [第49轮工程加固](docs/engineering-hardening-round49.md) —— 插件清单自动生成、故障注入框架、SDK 覆盖扩展、渐进拆分
- [第48轮 SDK 自动同步设计](docs/sdk-auto-generation-design-round48.md) —— 设计目标、阶段划分与安全边界
- [内置插件独立验证记录](docs/plugin-audits.md) —— 12 个内置插件的真实扫描审计、独立契约测试与复现命令
- [AI 模型与接口兼容策略](docs/ai-model-compatibility.md) —— 官方模型 ID/版本对照、别名迁移、`/models` 元数据、未来接口变化应对清单
- [插件怎么用：被动插件、主动运行与持久化](docs/plugin-usage.md)
- [AI 提示词说明](docs/ai-prompts.md) —— 两个 AI 插件的提示词分层、自定义补充提示词边界与安全基线不可覆盖

**验证记录**

- [第48轮 SDK 上下文验收记录](docs/verification/round48-sdk-context-2026-12-13.md) —— 生成物、专项/全量测试、Electron 上下文检查与限制
- [实机全流程测试（2026-11-30）](docs/verification/real-machine-test-2026-11-30.md) —— 安装/升级、38 任务扫描、清理安全链、插件、AI、调度与破坏性场景矩阵与 8 个缺陷修复
- [真实用户走查（2026-10-31）](docs/verification/usability-walkthrough-2026-10-31.md) —— 全新配置下的扫描/选择/预演/清理/撤销/日志真实体验与问题清单
- [AI 建议与插件工坊深度验收（2026-10-31）](docs/verification/ai-workshop-deep-test-2026-10-31.md)
- [AI 真实模型深度测试记录（2026-11-24）](docs/verification/ai-deep-testing-2026-11-24.md) —— 顾问/工坊真实模型矩阵、缺陷 D1/D2 修复与局限
- [界面反馈修复记录（2026-12-14）](docs/verification/ui-feedback-fixes-2026-12-14.md) —— 任务卡片样式、退出确认三态与 420px 宽度、系统体检任务计数
- [PC-Cleaner v0.9.19 规则扩展记录](docs/verification/rule-pack-pc-v0919.md) —— 34 分类/300 目标差异、10 条新增规则、风险校正、扫描前后对比与未采纳项
- [PC-Cleaner 规则库同步验收](docs/verification/pc-cleaner-rules-sync-2026-10-28.md) —— 上游 0.9.11 对比、有意不导入项与保护网更新
- [规则库审计报告](docs/rules-report.md)
- [缺陷记录](docs/defect-log.md) —— 自测发现并修复的问题（含 1 个高危越界删除与批次1 安全加固）
- [已知问题](docs/known-issues.md) —— 环境相关问题的处置约定
- [测试设计](docs/test-plan.md) —— 测试分层、命令与已知缺口
- [E7 插件卸载无残留实验](docs/experiments/e7-unload-residue.md) / [E8 插件依赖响应实验](docs/experiments/e8-dependency-response.md)

**发布与运维**

- [更新日志](CHANGELOG.md) —— 每个版本的变更摘要与更新说明入口
- [发布流程](docs/release-process.md) —— 每次更新必须写说明、打 tag、确认 CI 的清单
- [v0.11.0 发布说明](docs/release-notes-v0.11.0.md) —— 两个 AI 插件全流程步骤条、提示词与输入状态、结果/草稿信息总览
- [v0.10.0 发布说明](docs/release-notes-v0.10.0.md) —— 壳层自托管：core-shell 贡献、统一 shell 组合模型
- [v0.9.0 发布说明](docs/release-notes-v0.9.0.md) —— 插件页面成为宿主侧边栏一等入口，主内容区沙箱宿主
- [v0.8.1 发布说明](docs/release-notes-v0.8.1.md) —— AI 提示词契约 v3、自定义补充提示词、扫描结果按钮样式
- [v0.8.0 发布说明](docs/release-notes-v0.8.0.md) —— 分析/清理分权、删除授权持久化账本、界面回归修复
- [v0.7.1 发布说明](docs/release-notes-v0.7.1.md) —— 第49轮工程加固
- [v0.7.0 发布说明](docs/release-notes-v0.7.0.md) —— 第48轮 SDK 工程上下文、扫描覆盖/Windows 集成
- [v0.6.17 发布说明](docs/release-notes-v0.6.17.md) / [v0.6.16](docs/release-notes-v0.6.16.md) / [v0.6.15](docs/release-notes-v0.6.15.md)
- [历史发布说明（v0.6.0 ～ v0.6.14）](docs/release-notes-v0.6.0.md) —— 入口见 [CHANGELOG](CHANGELOG.md)
- [日志系统设计](docs/logging.md) / [日志系统基准](docs/benchmark-logging.md)
- [依赖与升级策略](docs/dependency-policy.md) —— 版本锁定、已清理依赖、答辩后升级清单
- [性能基准](docs/benchmark.md) —— 当前仍为 v0.6.10 历史快照，v0.11.0 未重跑
- [扫描结果选择设计](docs/scan-selection-design.md) / [市面清理工具选择交互调研](docs/research/scan-selection-ux.md)
- [侧边栏与功能区域](docs/ui-navigation.md) —— 导航基底、扩展步骤与分区域升级清单

## 14. 已知限制

- 仅支持 Windows（路径策略、回收站解析、注册表操作均针对 Windows 实现）；
- 未做代码签名与安装包（可用 electron-builder 补充）；
- 计划任务类启动项只报告、不支持在本工具内禁用；
- `Program Files` 下的残留目录只提示、不允许删除（保守策略）；
- 扫描结果不持久化：重启应用后需要重新扫描才能继续清理；
- 8.3 短名解析依赖 `cmd.exe`，失败时静默降级（少一层保护，不影响主流程）；
- 原生 `windows-fs` 缺失时 ACL/独占句柄/回收站能力降级为纯 JS 路径，保护强度下降；
- 大型 View 只完成首批拆分，剩余拆分按行为回归测试逐步推进（见第49轮记录）；
- 删除授权账本按单实例运行，防跨重启重放，但不是多进程并发事务锁；数据目录同用户可写，无法防止同一用户的恶意本地篡改；
- AI 根建议只读化是兼容式分权：手动 `analysis.roots` 仍可让内置分析插件声明清理辖区，更强的“全部只读”需配套迁移与授权流程；
- 插件页面是 `sandbox="allow-scripts"` 的 iframe（无 `allow-same-origin`），插件只能通过 `cordclean/plugin-page` postMessage 桥与宿主通信；页面内的 DOM 与脚本对宿主不可见，反之亦然。核心导航（7 个页面）仍由宿主定义，插件只能新增自己的页面入口，不能替换或隐藏核心页；
- 「插件页面」入口只按插件启用状态出现：插件被停用后入口立即消失，停留在原路由时展示可恢复提示，不保留页面状态；
- AI 插件依赖外网 API，离线时不可用；API Key 以明文保存在本机 `config.json`；
- AI 工坊的生成质量受模型影响；生成包会做清单/inject/commands 自动修复，修复项会以校验 warning 展示；desktop 类型插件只能在 Electron 外壳中加载 `window` 服务；
- 安全模型的边界与残余风险（TOCTOU、同用户本地攻击、插件即可信代码等）见 [威胁模型](docs/threat-model.md)。

## 15. 启动脚本一览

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

## License

[MIT](LICENSE)
