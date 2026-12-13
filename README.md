# CordClean · 基于 Cordis 插件架构的 Windows 安全清理工具

[![Windows CI](https://img.shields.io/github/actions/workflow/status/HA0329/CordClean/ci.yml?branch=main&label=Windows%20CI)](https://github.com/HA0329/CordClean/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/HA0329/CordClean?label=release)](https://github.com/HA0329/CordClean/releases)
[![License](https://img.shields.io/github/license/HA0329/CordClean)](LICENSE)

> 本科毕业设计项目《基于 Cordis 插件架构的 Windows 安全清理工具的设计与实现》配套系统。
>
> 本文中的“安全”指删除行为**可约束、可恢复、可审计**，不是杀毒/防护类安全软件。
> 项目数量与性能口径以 [项目事实表](docs/project-facts.md) 和 [性能基准](docs/benchmark.md) 为准；历史发布说明保留发布时的数字。
>
> 目标不是再做一款「CCleaner 克隆」，而是验证一件事：**把“清理能力”抽象成插件，用插件框架统一管理生命周期、依赖、配置与安全边界**，从而让工具可扩展、可裁剪、可审计。

当前版本 **`0.7.0`**（2026-12-13）。测试规模以 [项目事实表](docs/project-facts.md) 为准：12 个内置插件（8 个默认启用）· 38 个清理任务 · 82 个 RPC · 37 类 395 条规则 · 126 个测试文件 / 1102 个用例（Windows CI 实测；Linux 本地会跳过 12 个 Windows 专属用例）。

更新记录：[CHANGELOG.md](CHANGELOG.md) · 发布约定：[docs/release-process.md](docs/release-process.md) · 贡献指南：[CONTRIBUTING.md](CONTRIBUTING.md) · 安全政策：[SECURITY.md](SECURITY.md)

## 1. v0.7.0 更新重点

- **源码依据的 SDK 工程上下文系统（第 48 轮）**：从真实 TypeScript 源码生成 SDK 声明、Schema、知识分块与基线；AI 工坊在生成前必须通过 `sdk-context` 五态检查，源码/知识/人工安全约束任一漂移即拒绝生成或降级为受限生成。详见 [§8](#8-v070-核心源码依据的-sdk-工程上下文系统)。
- **Windows 平台集成测试进 CI**：原生 `windows-fs` 插件（node-gyp）在 CI 中构建并断言产物存在，`test:windows` 覆盖路径分隔符、注册表、ACL、独占句柄、回收站与 `%TEMP%` 展开。
- **真实清理链路修复**：独占句柄占用时判定为不可删且不误删、目录票据子项授权、隔离区恢复与撤销逐条原因、扫描不完整时自动阻止自动清理。
- **发布链加固**：Release 工作流在 runner 上显式配置 git 身份、tag 推送失败即中止，避免“工作流显示成功但 tag 不存在”。

## 2. 核心能力

| 能力 | 说明 |
| --- | --- |
| 插件化清理 | 12 个内置插件（8 个默认启用）、默认 38 个清理任务，每个插件独立启停、独立配置、热重载 |
| 运行时插件管理 | 「插件」页面可启用/停用/热重载插件，配置写入 `config.json`，无需重启应用 |
| 通用插件框架 P1 | 外部插件可按原生 Cordis 插件加载，拥有完整 `ctx`；可贡献概览卡片、状态栏、命令、iframe 沙箱页面；主动事件/通知可实时刷新 UI；Electron 壳提供悬浮窗口/托盘；旧 worker cleaner 插件继续兼容 |
| 插件包 v2 | 外部插件升级为「目录 + `plugin.json` 清单」：`apiVersion`/`engines` 兼容检查、权限清单、staging → 校验 → 原子落盘/回滚安装事务、包内 `client/` 页面经 `cordclean-plugin://` 协议加载；旧单文件插件继续兼容 |
| 安全策略 | 六层删除安全链：路径策略 + 链接祖先 + 补偿链（`CleanTicket`，一次性 + TTL）+ 执行器复核（签发后 size/mtime、受保护目录扫描）+ 内部维护路径受控通道（`deleteInternal`）+ 隔离区/回收站 + 审计；注册表类插件额外 `reg export` 备份；本地服务随机 token + Host/Origin 校验（见 [威胁模型](docs/threat-model.md)） |
| 扫描/清理分离 | 先扫描出「可清理项」，用户勾选后再执行；支持 `dryRun` 预演；扫描与清理都有独立实时进度页，切换侧边栏不会中断 |
| 定时任务 | 多计划定时扫描；每个任务可自定义名称、按间隔或每天固定时间运行；自动清理需授权，规则变化后授权失效；扫描不完整时自动阻止清理 |
| 扫描结果选择 v2 | 千条级结果按「分类 → 任务」聚合；安全项智能推荐，谨慎/高风险项显式确认；支持风险/大小/任务筛选、三态整组勾选、逐项明细 + 详情说明 + 打开位置、受保护只读视图、清理确认摘要 |
| 双外壳 | 同一内核与界面，可运行在浏览器（HTTP + WebSocket）或 Electron（IPC）中 |
| AI 顾问插件 | 把脱敏的本机画像交给 DeepSeek 等 OpenAI 兼容接口，产出结构化清理建议 |
| AI 插件工坊（独立插件） | 独立页面 + 独立插件：生成原生 Cordis 通用插件（cleaner/widget/active/desktop），**默认产出多文件 v2 插件包**；拥有独立 API 设置，与 AI 建议互不影响；审阅页可增删改文件与清单后再安装；安装走 staging、原子落盘与回滚 |
| SDK 工程上下文（v0.7.0） | 白名单 TypeChecker 提取 → 确定性生成 → 基线差异 → 五态检查 → 工坊四个入口强制闸门；CI 用 `sdk:check` 防漂移，生成物带 `sourcePath`/`sourceHash`/`sdkVersion`/`schemaVersion` |
| 可观测 | 扫描/清理进度事件、结构化日志、清理历史、失败归因 |
| 日志与诊断 | 统一 JSONL `cordclean.log`：内核/插件/RPC 同一文件、requestId 关联、失败/慢请求优先、参数摘要 + 脱敏、可配置轮转/保留、**重复日志合并**、**插件级日志级别**；界面支持筛选/搜索/暂停/自动刷新/**实时 tail**；支持 txt 与结构化 JSON 诊断导出 |

## 3. 技术栈

- **内核**：Node.js 22+ / TypeScript 5.9 / [Cordis](https://github.com/cordiverse/cordis) 4（`cordis@4.0.0-rc.12`）插件框架
- **配置校验**：Schemastery（Cordis 生态的 schema 库）+ zod（RPC 参数校验）
- **界面**：Vue 3 + Vite + Element Plus
- **传输层**：JSON-RPC 2.0（WebSocket / Electron IPC 双实现，`ApiMap` 共 82 个 RPC）
- **桌面外壳**：Electron 38（`sandbox: true` + `contextIsolation: true`）；原生能力经 `windows-fs` N-API 插件（node-gyp 构建）
- **测试**：Vitest（126 个测试文件 / 1102 个用例，测试规模以 [项目事实表](docs/project-facts.md) 为准）
- **构建**：esbuild（主进程）+ Vite（界面）

## 4. 架构总览

```
┌──────────────────────────────────────────────────────────────────────────┐
│                            外壳层（可替换）                               │
│   apps/web  ──────────────┐              ┌──────────────  apps/desktop    │
│   HTTP + WebSocket 服务    │              │  Electron 主进程 + preload      │
└───────────────────────────┼──────────────┼────────────────────────────────┘
                            │ JSON-RPC     │
┌───────────────────────────▼──────────────▼────────────────────────────────┐
│                         传输层 packages/host                              │
│   api.ts：82 个 RPC（与传输无关）      server.ts：静态资源 + WS            │
│   Host/Origin/token 校验、CSP 注入、WS 1MB 上限、畸形 URL → 400            │
└───────────────────────────┬───────────────────────────────────────────────┘
                            │ 直接调用
┌───────────────────────────▼───────────────────────────────────────────────┐
│                        内核层 packages/core                               │
│  Settings  System  PathPolicy  Quarantine  History  Cleaner               │
│  PluginManager（用 ctx.plugin 装载所有清理插件）                           │
└───────────────────────────┬───────────────────────────────────────────────┘
                            │ ctx.cleaner.define(...)
┌───────────────────────────▼───────────────────────────────────────────────┐
│                 插件层 packages/plugins/*（12 个）                         │
│  rule-pack scheduler shortcuts recycle large-files duplicates             │
│  empty-dirs leftovers startup registry ai-workshop ai                     │
└───────────────────────────┬───────────────────────────────────────────────┘
                            │ 只依赖契约与工具
┌───────────────────────────▼───────────────────────────────────────────────┐
│            契约 packages/shared（纯类型 + SDK 上下文）                     │
│            工具 packages/utils（文件/路径/哈希 + windows-fs 原生绑定）     │
└───────────────────────────┬───────────────────────────────────────────────┘
                            │ 生成物（离线、确定性）
┌───────────────────────────▼───────────────────────────────────────────────┐
│  SDK 流水线  scripts/sdk → sdk/generated                                  │
│  sdk.d.ts / schema.json / knowledge.json / baseline.json                  │
│  白名单提取 → 基线差异 → 五态检查 → 工坊四入口 → 人工审批 → 宿主复核       │
└───────────────────────────────────────────────────────────────────────────┘
```

关键设计点：**插件只依赖 `shared` + `utils`，不依赖内核实现**。插件看到的是 `ctx.cleaner` / `ctx.pathPolicy` 这样的能力契约（由 `declare module 'cordis'` 做类型增强），因此内核可以替换实现而不影响插件，插件也可以被内核在运行时装卸。插件的信任边界与残余风险见 [威胁模型](docs/threat-model.md)。

## 5. 目录结构

```
.
├── apps/
│   ├── web/                  # Web 外壳：内核 + HTTP/WS 服务（回环监听 + token）
│   └── desktop/              # Electron 外壳：主进程 + preload（sandbox + CSP）
├── packages/
│   ├── shared/               # 契约层：类型、常量、纯函数、Context 类型增强、SDK 上下文判定
│   ├── utils/                # 工具层：路径、遍历、文件操作、命令、哈希
│   │   └── native/windows-fs # N-API 原生插件：ACL/独占句柄/回收站等 Windows 能力
│   ├── core/                 # 内核：服务实现 + 插件管理器 + 内置插件清单
│   ├── host/                 # 传输层：RPC 方法 + WebSocket/HTTP 宿主
│   ├── ui/                   # 界面：Vue 3 单页应用（8 个主视图）
│   └── plugins/              # 12 个内置插件（每个是一个独立包）
├── sdk/
│   └── generated/            # 确定性生成物：sdk.d.ts / schema.json / knowledge.json / baseline.json
├── scripts/
│   ├── sdk/                  # SDK 生成器：whitelist / generate / cli / 产物读写
│   └── ...                   # 启动、冒烟、审计、Mock LLM、E2E、发布打包
├── tests/                    # Vitest 测试（126 个文件 / 1102 个用例，以事实表为准）
├── bench/                    # 性能基准脚本
└── docs/                     # 架构、威胁模型、插件规范、验证记录、论文素材
```

## 6. 快速开始

要求：Windows 10/11、Node.js ≥ 22、pnpm 12（`packageManager` 固定 `pnpm@12.14.0`，可用 corepack 自动切换）。

### 6.1 一键启动（推荐）

双击仓库根目录的 `1-启动网页版-后台运行.bat`：

- 自动检查 Node.js / pnpm；
- 依赖已安装 → **跳过 pnpm install**，直接启动浏览器版（约 1~2 秒）；
- 首次运行或依赖缺失 → 自动 `pnpm install`（已内置 Electron 国内镜像）；
- 想启动桌面版：双击 `4-启动桌面版-后台运行.bat`（或 `5-启动桌面版-显示控制台.bat`）。

### 6.2 手动方式

```bash
pnpm install

pnpm dev:web          # 浏览器外壳（开发调试），http://127.0.0.1:7801/
pnpm start:web        # 浏览器外壳（先构建 UI）
pnpm start:desktop    # Electron 桌面应用
```

### 6.3 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm test` | 全量单元/集成测试（会先构建 UI） |
| `pnpm test:windows` | Windows 平台集成（路径/注册表/ACL/独占句柄/回收站/`%TEMP%`） |
| `pnpm test:sdk` | SDK 生成器、基线、五态、工坊闸门专项 |
| `pnpm sdk:generate` | 从真实 TypeScript 源码生成 SDK 声明/Schema/知识/基线 |
| `pnpm sdk:check` | CI 漂移检查：只检查、不自动改写生成物 |
| `pnpm facts` | 重新生成 [项目事实表](docs/project-facts.md)（插件/任务/RPC/测试/规则计数） |
| `pnpm docs:check` | 文档口径检查（README、架构、论文大纲、测试设计、基准） |
| `pnpm typecheck` / `pnpm typecheck:ui` | TS 类型检查 / Vue 模板类型检查 |
| `pnpm bench` | 性能基准 → `docs/benchmark.md` + `docs/benchmark.json` |
| `pnpm smoke` | 内核冒烟测试 |
| `pnpm mock:llm` | 本地 Mock 大模型接口（7899 端口） |

端到端与审计：

```bash
pnpm build:desktop                     # 生成 apps/desktop/dist/main.mjs（e2e-ui.mjs 前置）
node scripts/e2e-ui.mjs                # Electron 界面端到端点检（CDP）
node scripts/verify-clean-ui.mjs       # 3000 条 mock 数据的清理页选择体验验收（无头 Edge，需先 build:ui）
pnpm exec tsx scripts/audit-plugins.ts # 内置插件真实扫描审计（只读）
pnpm exec tsx scripts/audit-rules.ts   # 规则库审计 → docs/rules-report.md
pnpm exec tsx scripts/dryrun-clean.ts  # 真实环境预演清理（不删除文件）
```

### 6.4 环境变量

| 变量 | 作用 |
| --- | --- |
| `CORDCLEAN_DATA` | 数据目录（默认 `%LOCALAPPDATA%\CordClean`） |
| `CORDCLEAN_PORT` | Web 外壳端口（默认 7801；仅监听回环地址） |
| `CORDCLEAN_LOG` | 日志等级 `debug/info/warn/error` |
| `CORDCLEAN_NO_OPEN` | 设为 `1` 时不自动打开浏览器 |
| `CORDCLEAN_UI_DIR` | 覆盖界面静态资源目录（默认 `packages/ui/dist`） |
| `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `DASHSCOPE_API_KEY` | AI 插件的 API Key（也可在插件配置里填） |

## 7. 内置插件（12 个）

| 插件 | 任务 | 风险 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `rule-pack` | 规则库（默认装载 31 类 / 306 条；总库 37 类 / 395 条） | 安全~高风险 | 开 | 数据驱动：catalog + extra 两套 JSON，新增清理域只需加数据（见 §7.2） |
| `scheduler` | —（定时扫描，不产生清理任务） | — | 关 | 多计划扫描并通知；`clean` 模式需显式授权，授权与任务范围/模式绑定 |
| `shortcuts` | 失效快捷方式 | 高风险 | 关 | 纯二进制解析 `.lnk`，只清理目标不存在的死链 |
| `recycle` | 回收站 | 安全 | 开 | 解析 `$I/$R` 结构，按原始路径展示 |
| `large-files` | 大文件 | 谨慎 | 开 | 只报告，需手动勾选 |
| `duplicates` | 重复文件 | 谨慎 | 开 | 体积 → 4KB 头部哈希 → 全量 SHA-256 三级策略，并校验哈希期间文件稳定性 |
| `empty-dirs` | 空目录 | 安全 | 开 | 跳过 junction/node_modules |
| `leftovers` | 应用残留 | 高风险 | 开 | 注册表卸载项比对；目录类只提示 |
| `startup` | 启动项 | 谨慎 | 开 | Run/RunOnce、启动文件夹、计划任务；删除前导出 `.reg`（需管理员） |
| `registry` | 注册表问题 | 高风险 | 开 | 无效卸载项 / App Paths；删除前导出 `.reg`（需管理员） |
| `ai-workshop` | AI 插件工坊 | — | 关 | 独立页面：描述需求 → 生成 v2 插件包 → 审阅 → 安装；生成前强制 SDK 上下文检查 |
| `ai` | AI 顾问 | — | 关 | 提供 `ctx.ai` 服务；三种接口形态、模型与推理等级可配置（见 §7.1） |

> 默认启用 8 个：`rule-pack` + `recycle`/`large-files`/`duplicates`/`empty-dirs`/`leftovers`/`startup`/`registry`。
> 默认任务 38 个 = 规则库 31 + 其余插件 7；启用 `shortcuts` 后会多一个任务。

### 7.1 AI 顾问：接口可配置、可演进

大模型接口是最容易变的部分（DeepSeek 已把 `deepseek-chat` 换成 `deepseek-flash`，并新增思考模式 / 推理等级）。AI 插件刻意不把接口细节写死：

> 官方当前请求 ID：`deepseek-flash`（实际由 **DeepSeek-V4.1-Flash-1017** 提供服务）与 `deepseek-v4-pro`（DeepSeek-V4-Pro-0813）；旧 ID 仍被接受但已退役。插件会把有官方说明的旧 ID 迁移到稳定 ID；`/models` 的显示名/上下文/输出上限才是运行时依据。完整约定见 [AI 模型与接口兼容策略](docs/ai-model-compatibility.md)。

| 配置项 | 作用 |
| --- | --- |
| `apiShape` | `chat` / `messages` / `responses` 三种形态 |
| `baseUrl` + `chatPath` + `modelsPath` | 地址与路径都可改；`messages` 形态自动补 `/anthropic` 前缀 |
| `model` | 默认 `deepseek-flash`；自由文本；界面「获取模型」从 `/models` 动态拉取候选并显示版本/上下文 |
| `reasoningEffort` | `auto/off/low/medium/high/max`，按形态映射到 `thinking` / `output_config.effort` / `reasoning.effort` |
| `jsonMode` | chat 用 `response_format`，responses 用 `text.format`，messages 用提示词约束 |
| `maxTokens` | 默认 3000，按 `/models` 的 `max_output_tokens` 收敛 |
| `extraBody` / `extraHeaders` | 逃生舱：任意 JSON 深合并、追加请求头，厂商新增参数无需改代码 |
| `systemPrompt` / `timeoutMs` / `retries` | 覆盖提示词、超时与退避重试（仅超时/429/5xx） |

配套能力：测试连接（`ai/probe`）、模型列表（`ai/models`）、思维链展示（统一解析 `reasoning_content`/`thinking`/`responses.reasoning`）、错误归类（`AUTH/RATE_LIMIT/SERVER/TIMEOUT/NETWORK/BAD_REQUEST`）。发送给模型的画像已脱敏（无路径、文件名、用户名），有单元测试断言；Key 以明文保存在数据目录 `config.json`，残余风险见 [威胁模型](docs/threat-model.md)。

### 7.2 规则库：内容和代码分离

`rule-pack` 把 `packages/plugins/rule-pack/rules/` 下的 JSON 自动变成清理任务：

- **来源**：从 [PC-Cleaner](https://github.com/HA0329/PC-Cleaner) v0.9.11（规则 0.9.9）导入，2026-11-24 参考 v0.9.19 扩充；
- **两套数据**：`catalog.json`（28 类 / 265 条）+ `extra.json`（9 类 / 130 条），合计 **37 类 / 395 条**；默认装载非高风险、非 `deepOnly` 的 **31 类 / 306 条**；
- **分类 → 任务**：一个分类一个任务（`rule:<category>`），风险取组内最高；
- **规则类型**：`clear_dir`、`delete_dir`、`glob_files`、`glob_dirs`、`files_by_rule`、`find_dirs`、`compact_db`（SQLite VACUUM，不删数据）；
- **清空白名单**：`C:\Windows\System32\LogFiles`、`%WINDIR%\Temp` 等「目录受保护但内容可清」目标通过 `pathPolicy.addClearRoot()` 登记；`addClearRoot` 拒绝盘符根、保护根及其祖先，外部插件不再获得清空白名单；
- **新增清理域**：加一段 JSON，或写进 `settings.rules.custom`，热重载即可生效，内核与其它插件零改动。

规则校验与覆盖率由 `scripts/audit-rules.ts` 输出到 [规则库审计报告](docs/rules-report.md)。

## 8. v0.7.0 核心：源码依据的 SDK 工程上下文系统

### 8.1 要解决的问题

AI 工坊生成插件时，模型以前只能看到少量手写 SDK 文档和项目说明。文档与源码一旦漂移，模型就会调用不存在的 API、传错参数，或生成与当前插件契约不兼容的代码，而且错误往往在安装/运行时才暴露。第 48 轮把「模型看到的 SDK 知识」变成**源码的确定性投影**，并在生成前做强制一致性检查。

### 8.2 流水线

```
TypeScript 源码
   │  scripts/sdk/whitelist.ts（显式登记：文件 + 符号 + 主题 + 风险 + 范围）
   ▼
TypeChecker 提取（类型/签名/JSDoc/源码哈希）
   │  pnpm sdk:generate（确定性、无随机、可复现）
   ▼
sdk/generated/
   ├── sdk.d.ts       公开类型声明（仅白名单符号）
   ├── schema.json    RPC/参数/权限的结构化 Schema
   ├── knowledge.json 知识分块（每块带 sourcePath/sourceHash/sdkVersion/schemaVersion）
   └── baseline.json  基线（types/rpc/manifest/permissions/execution/knowledge 六域）
   │  pnpm sdk:check（CI 只检查不改写）
   ▼
基线差异（added / removed / signature-changed / source-changed / knowledge-stale）
   ▼
五态检查（complete / partial / stale / conflict / insufficient）
   ▼
AI 工坊四个强制入口 → 人工审批 → 静态检查 → 宿主复核 → 安装
```

### 8.3 生成物与公开边界

- **白名单即公共 SDK**：TypeScript 的 `export` 不等于公共 API，只有 `scripts/sdk/whitelist.ts` 登记的符号才进入生成物；内部执行器、原生绑定结构不会公开。
- **首批规模**：10 个知识分块、10 个公开类型、82 个 RPC，TypeScript 5.9.3。
- **确定性**：生成器对 JSDoc 换行做归一化，避免 Windows CRLF 检出导致哈希漂移；同一源码在 Linux/Windows 上产出相同哈希。
- **可追溯**：每个知识块都带源码路径与哈希，模型引用知识时可回到具体源文件。

### 8.4 基线差异与五态

基线差异分六域：`types`、`rpc`、`manifest`、`permissions`、`execution`、`knowledge`；变化类型为新增、删除、签名变化、源码变化、知识过期。

五态按优先级判定（前者覆盖后者）：

| 状态 | 含义 | 允许的动作 |
| --- | --- | --- |
| `conflict` | 生成知识与人工安全约束/包内容冲突 | 禁止代码生成 |
| `insufficient` | 必需 API/RPC/权限/执行语义/知识缺失 | 禁止代码生成 |
| `stale` | 源码/项目/知识/包与基线不一致 | 禁止代码生成 |
| `partial` | 仅有警告（如 UI 知识缺失） | 可生成受限声明式 UI；cleaner 若有受限范围则禁止执行 |
| `complete` | 全部一致 | 正常生成 |

**Fail-closed**：cleaner 类型在非 `complete` 状态下禁止 `cleanup-execution`；`conflict`/`stale`/`insufficient` 一律禁止 `code-generation`。SDK 上下文通过**不等于**安全授权，安装与执行仍要经过权限清单、静态检查和宿主复核。

### 8.5 四个强制入口

以下入口都不能绕过上下文检查：计划生成、代码生成、批准计划回传、定点修复。检查不通过时返回结构化 issue（含 category/severity/message），而不是让模型“再试一次”。

### 8.6 CI 门禁与本地命令

```bash
pnpm sdk:generate   # 重新生成（改白名单/源码后）
pnpm sdk:check      # CI：生成物与源码不一致即失败
pnpm test:sdk       # 生成器/基线/五态/工坊闸门 23 个用例
```

CI 在 Windows runner 上依次执行 `sdk:check`、`test:sdk`，与 `docs:check`、`typecheck`、`test:windows`、全量 `test` 共同构成合并门禁。

### 8.7 边界

- 生成器只读源码与白名单，不做运行时探测；动态行为（如原生插件的实际系统调用）仍需 `test:windows` 与实机验证。
- 知识分块是“源码事实 + 人工安全说明”的组合，人工部分不因生成而自动更新，需随契约变更同步评审。
- 详见 [第48轮实现](docs/sdk-implementation-round48.md)、[验收记录](docs/verification/round48-sdk-context-2026-12-13.md)、[自动同步设计](docs/sdk-auto-generation-design-round48.md)。

## 9. 安全设计

详见 [威胁模型与信任边界](docs/threat-model.md)（含 DNS rebinding、插件信任模型与残余风险）。

1. **路径策略**（`packages/core/src/domains/safety/path-policy.ts`）
   - 保护根：Windows、Program Files、ProgramData、用户桌面/文档/图片/视频/音乐/下载、`AppData\Roaming`、恢复分区等；
   - 名称黑名单：`pagefile.sys`、`NTUSER.DAT` 等；
   - **辖区机制**：插件必须 `addRoot()` 声明清理范围，未声明的路径一律拒绝；
   - 拒绝驱动器根目录、拒绝「包含受保护目录」的祖先目录；
   - 清空白名单（`addClearRoot`）拒绝盘符根、保护根及其祖先；
   - 路径规范化：去掉尾部 `.` 与空格、处理 `\\?\` 长路径前缀与 UNC、把 **8.3 短名**（`PROGRA~1`）纳入保护；无法确定的设备/畸形 UNC 路径 fail-closed；
   - 保护目录用**前缀树**匹配，单次校验约 10 µs。
2. **链接祖先检查**（`packages/utils/src/fs-ops.ts` + 清理引擎）
   - 删除前从父目录向上检查到辖区根，**任一祖先为符号链接/联接点即拒绝**；执行器删除前再次复核。
3. **隔离区**（`packages/core/src/domains/safety/quarantine.ts`）
   - 谨慎/高风险项先移动到 `%LOCALAPPDATA%\CordClean\quarantine\<session>\`，记录 `manifest.jsonl`，支持一键恢复；
   - 容量与文件数上限、可配置保留天数。
4. **注册表备份**（`startup` / `registry` / `leftovers`）
   - 删除键/值之前先 `reg export` 到 `数据目录\backups\*.reg`，导出失败则放弃删除。
5. **本地服务与外壳**
   - Web 外壳只监听 `127.0.0.1`，每次启动生成 CSPRNG 随机 token，静态页面注入 token；`/api/rpc` 与 WebSocket 均校验 token，并校验 **Host**（阻断 DNS rebinding）与 **Origin**（阻断跨站调用）、限制 WS 消息 ≤ 1 MB、非法 URL 返回 400；
   - Electron 外壳 `sandbox: true` + `contextIsolation: true` + `nodeIntegration: false`，preload 只暴露最小 IPC；禁止新窗口、非白名单导航被拦截，界面带 CSP；`app/open-path` 使用 `explorer` 参数数组，消除命令拼接注入。
6. **SDK 上下文闸门**（v0.7.0）
   - 工坊生成前强制五态检查；`conflict`/`stale`/`insufficient` 禁止生成，cleaner 非 `complete` 禁止执行；
   - 上下文通过只表示“知识与源码一致”，不替代权限、审批与执行器复核。

此外：`walk` 默认不跟随链接；删除链接只删链接本身；长路径统一 `\\?\` 前缀；文件被占用时记录失败而不是中断整个任务；同一清理项重复提交只执行一次；`clean/start` 只接受 `itemIds`，不信任界面回传的清理项内容。

## 10. 测试、CI 与性能

### 10.1 CI 门禁

`.github/workflows/ci.yml` 在 Windows runner 上顺序执行，任一步失败即红：

| 步骤 | 内容 |
| --- | --- |
| 安装 | `pnpm install --frozen-lockfile` |
| 原生构建 | `node-gyp rebuild`（`packages/utils/native/windows-fs`），断言 `.node` 产物存在 |
| 构建 | `pnpm build:ui` |
| 事实与文档 | `pnpm facts` → `pnpm docs:check`（口径不一致即失败） |
| SDK | `pnpm sdk:check` → `pnpm test:sdk` |
| 类型 | `pnpm typecheck` → `pnpm typecheck:ui` |
| 平台 | `pnpm test:windows`（98 个用例） |
| 全量 | `pnpm test`（1102 个用例） |
| 桌面 | Electron ABI 重建原生插件 → `pnpm build:desktop` → 断言原生插件被打包 |

### 10.2 测试覆盖

| 测试文件 | 关注点 |
| --- | --- |
| `path-policy` / `path-attack` / `paths-normalize` | 保护目录、辖区边界、14 种路径写法绕过、`\\?\` 长路径/UNC 规范化 |
| `fs-safety` / `windows-native-fs` / `windows-platform-integration` | 联接点/符号链接、只读文件、ACL、独占句柄、回收站、长路径、中文/emoji 文件名 |
| `engine` / `engine-robust` / `scan-completeness` | 扫描/清理、取消、截断、去重、失败归因、扫描完整性 |
| `plugins` / `plugins-robust` / `external-proxy` / `external-install` | 启停、热重载、配置校验、异常隔离、外部插件信任边界 |
| `quarantine` / `state` / `undo` / `compensate` | 隔离与恢复、设置边界、历史健壮性、撤销凭据、补偿链 |
| `rpc` / `host-server` / `batch1-hardening` | 鉴权、错误码、超大请求体、目录穿越、Host/Origin、原型污染、clearRoot 边界 |
| `logging` | 统一日志文件、轮转/保留、脱敏、RPC 降噪、诊断导出 |
| `ai` / `ai-robust` / `ai-shapes` / `ai-context` | 三种接口形态、推理等级映射、extraBody、模型列表、探测、重试、隐私约束 |
| `ai-plugin-workshop` / `ai-workshop-plugin` | 工坊生成链路：清单修复、inject/commands 补全、多文件包、独立接口配置、真实模型生成-校验-安装-调用 |
| `plugin-v2-e2e` / `ai-plugin-package` | v2 安装事务生命周期、client 资源、AI 草稿包安装、失败回滚 |
| `rule-pack-evaluator` / `plugin-rules` | 规则评估与引擎 protected 语义对齐、回收站 `$I` 解析、注册表垃圾键判定 |
| `sdk-generator` / `sdk-baseline` / `sdk-context` | 第48轮：白名单 TypeChecker 提取、确定性生成、六域基线差异、五态完整性 |
| `ai-workshop-context-check` | 工坊生成前强制上下文检查；RPC、批准计划/定点修复入口不可绕过 |

### 10.3 性能

实测（2026-11-23 重跑，代码版本 **v0.6.10**；v0.7.0 未重跑基准，下表沿用该快照。Windows 11 26100 · Ryzen 5 5600 · Node 24.22.1，详见 [性能基准](docs/benchmark.md)）：

| 指标 | 数值 |
| --- | --- |
| 内核启动（仅服务） | 6.5 ms |
| 完整启动（12 插件 / 38 任务） | 167.6 ms |
| 扫描吞吐（4000 文件 / 40 目录，0.16 s） | **25 786 文件/秒** |
| 删除吞吐（4000 文件，1.97 s） | **2 031 文件/秒** |
| 隔离区写入 | 1.95 ms/文件 |
| SHA-256 吞吐 | 342 MB/秒 |
| 常驻内存 RSS / 堆内存 | 132.6 MB / 12.4 MB |

## 11. 界面

截图随仓库提交在 `docs/screenshots/`，由 `scripts/e2e-ui.mjs` 与 `scripts/verify-clean-ui.mjs` 生成（脚本会直接覆盖更新）。**如果 GitHub 页面里图片显示为空白，通常是图片 CDN（`raw.githubusercontent.com` / `camo.githubusercontent.com`）被网络拦截，不是文件缺失**：可直接打开对应文件查看，或使用 GitHub 加速/代理后刷新。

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

图片打不开时可直接点文件：[概览](docs/screenshots/ui-overview.png) · [清理结果](docs/screenshots/ui-clean-result.png) · [清理明细](docs/screenshots/ui-clean-items.png) · [插件管理](docs/screenshots/ui-plugins.png) · [历史](docs/screenshots/ui-history.png) · [AI](docs/screenshots/ui-ai.png) · [设置](docs/screenshots/ui-settings.png) · [暗色主题](docs/screenshots/ui-theme-dark.png)

## 12. 扩展一个新清理能力

**内置插件**：

1. 复制 `packages/plugins/empty-dirs` 为 `packages/plugins/<id>`，改 `package.json` 的 `name`；
2. 按 [插件开发规范](docs/plugin-authoring.md) 实现 `src/index.ts`（`defineCleanerPlugin` + `ctx.cleaner.define`）；
3. 在 `packages/core/src/manifest.ts` 增加一行清单，并把包加入 `packages/core/package.json` 依赖；
4. `pnpm install && pnpm dev:web`，插件即出现在「插件」页面。

**外部插件 / AI 生成插件**：

1. 按 [v2 插件包规范](docs/plugin-package-v2.md) 写 `plugin.json` + `index.mjs`，权限按最小集声明；
2. 若由 AI 工坊生成，先过 `sdk-context` 五态检查，再走 staging → 校验 → 原子落盘；
3. 安装后可在「插件」页启停、热重载；`cleaner` 类型只通过 `ctx.cleaner` 契约拿到能力。

内核无需改动 —— 这是本课题最核心的设计目标。第三方插件的信任边界见 [威胁模型](docs/threat-model.md)：**安装外部插件等同于执行本机代码**，请只安装可信来源。

## 13. 文档索引

**事实与总览**

- [项目事实表](docs/project-facts.md) —— 插件/任务/RPC/测试/规则的唯一计数来源，`pnpm facts` 自动生成
- [开题报告对齐表](docs/proposal-alignment.md) —— 开题声明与代码/测试证据的逐条映射
- [架构设计](docs/architecture.md) —— 分层结构、Cordis 用法、清理引擎与安全模型
- [威胁模型与信任边界](docs/threat-model.md) —— 本地服务鉴权、插件信任模型、残余风险
- [界面导航与功能区域](docs/ui-navigation.md) —— 分组/搜索/快捷键/深链接/状态徽标

**插件与 SDK**

- [插件开发规范](docs/plugin-authoring.md) · [v2 插件包规范](docs/plugin-package-v2.md)
- [通用插件框架（P1）](docs/generic-plugin-framework.md) · [插件怎么用](docs/plugin-usage.md)
- [第48轮 SDK 工程上下文实现](docs/sdk-implementation-round48.md)
- [第48轮 SDK 上下文验收记录](docs/verification/round48-sdk-context-2026-12-13.md)
- [第48轮 SDK 自动同步设计](docs/sdk-auto-generation-design-round48.md)
- [内置插件独立验证记录](docs/plugin-audits.md) · [规则库审计报告](docs/rules-report.md)

**AI**

- [AI 模型与接口兼容策略](docs/ai-model-compatibility.md)
- [AI 建议与插件工坊深度验收](docs/verification/ai-workshop-deep-test-2026-10-31.md)
- [AI 真实模型深度测试记录](docs/verification/ai-deep-testing-2026-11-24.md)

**验证与测试**

- [测试设计](docs/test-plan.md) —— 测试分层、命令与已知缺口
- [实机全流程测试（2026-11-30）](docs/verification/real-machine-test-2026-11-30.md)
- [第47轮实时机集成验收](docs/verification/round47-real-machine-2026-12-13.md)
- [真实用户走查（2026-10-31）](docs/verification/usability-walkthrough-2026-10-31.md)
- [安全与正确性复审](docs/verification/security-audit-2026-10-24.md) · [缺陷记录](docs/defect-log.md)
- [性能基准](docs/benchmark.md) · [日志系统基准](docs/benchmark-logging.md) · [日志设计](docs/logging.md)

**发布与论文**

- [发布流程](docs/release-process.md) · [更新日志](CHANGELOG.md)
- [v0.7.0 发布说明](docs/release-notes-v0.7.0.md) · [v0.6.17 发布说明](docs/release-notes-v0.6.17.md)
- [论文写作大纲](docs/thesis-outline.md) —— 章节结构、图表清单、数据引用
- [依赖与升级策略](docs/dependency-policy.md) · [已知问题](docs/known-issues.md)

## 14. 已知限制

- 仅支持 Windows（路径策略、回收站解析、注册表操作、原生 `windows-fs` 均针对 Windows 实现）；Linux/macOS 只能跑部分单测，不能运行完整功能。
- 未做代码签名与安装包（可用 electron-builder 补充）。
- 计划任务类启动项只报告、不支持在本工具内禁用。
- `Program Files` 下的残留目录只提示、不允许删除（保守策略）。
- 扫描结果不持久化：重启应用后需要重新扫描才能继续清理。
- 8.3 短名解析依赖 `cmd.exe`，失败时静默降级（少一层保护，不影响主流程）。
- 原生插件未构建时功能降级为纯 JS 路径（CI 会断言 `.node` 产物存在，发布包包含它）。
- AI 插件依赖外网 API，离线不可用；API Key 以明文保存在本机 `config.json`。
- AI 工坊生成质量受模型影响；修复项以校验 warning 展示；desktop 类型插件只能在 Electron 外壳中加载 `window` 服务。
- SDK 上下文只覆盖白名单内的静态契约；动态行为、原生调用与权限实际效果仍依赖平台测试与实机验证。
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

所有启动脚本都是 **Node 实现**（`scripts/launch.mjs` / `status.mjs` / `stop.mjs`），不依赖 PowerShell；依赖已安装时不会联网下载。界面右上角还有 ⏻ 电源按钮，可一键退出。

## 许可

MIT License，见 [LICENSE](LICENSE)。
