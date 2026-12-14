# 贡献指南

感谢你愿意改进 CordClean。这个项目优先保证 **安全、可恢复、可测试**，其次才是功能数量。

> 当前版本：`0.11.0`（2026-12-14）· 测试基线：134 个测试文件 / 1137 个用例（Windows 串行全量实收；Linux 本地会跳过 5 个平台用例）· 发布约定见 [docs/release-process.md](docs/release-process.md)。

## 1. 开发环境

- Windows 10/11（主要目标平台；内核代码尽量保持跨平台可测）
- Node.js **22+**（`engines.node: >=22`）
- pnpm **12.14.0**（`packageManager` 固定版本，推荐用 corepack 自动切换）
- Windows 原生能力需要 **Visual Studio C++ Build Tools + Python**（node-gyp 编译 N-API 插件；只跑内核/界面可暂不编译）

```powershell
corepack enable
pnpm install

pnpm dev:web        # 浏览器外壳，默认 http://127.0.0.1:7801/
pnpm dev:desktop    # Electron 桌面外壳
```

首次安装会自动准备 Electron 镜像；如果网络受限，可先只跑 Web 外壳。原生插件不是启动必需：缺失时 ACL/独占句柄/回收站能力降级为纯 JS 路径，但涉及原生改动的 PR 必须在 Windows 上编译并运行 `pnpm test:windows`。

## 2. 提交前必须通过

```powershell
pnpm typecheck         # tsc
pnpm typecheck:ui      # vue-tsc
pnpm plugins:check     # 内置插件清单漂移
pnpm sdk:check         # SDK 生成物漂移（只检查，不改写）
pnpm test:plugins      # 清单生成/漂移回归
pnpm test:sdk          # SDK 生成器/基线/五态专项
pnpm test              # 全量（会先构建 UI）
pnpm build             # UI + 桌面主进程
```

涉及文档数字时再加：

```powershell
pnpm facts             # 重新生成 docs/project-facts.md / .json
pnpm docs:check        # 校验 README/架构/论文大纲/导师简报口径
```

按改动范围可以只先跑子集，但 PR 前建议跑全量：

```powershell
pnpm test:security  # 路径策略 / 补偿链 / 能力边界
pnpm test:ai        # AI 顾问、接口形态、上下文与选择
pnpm test:engine    # 扫描/清理引擎、规则、隔离区、撤销
pnpm test:api       # RPC、参数校验、API 流程
pnpm test:platform  # 插件运行时与外部插件
pnpm test:windows   # Windows 平台 / 原生 ACL / 独占句柄
```

测试默认使用临时数据目录（`CORDCLEAN_DATA`），不会碰真实清理历史。不要为了“让测试变绿”删除断言或跳过安全用例。

## 3. 目录结构

```text
apps/web                浏览器外壳（HTTP + WebSocket）
apps/desktop            Electron 外壳
packages/core           内核：Settings / System / PathPolicy / Compensate / TicketLedger / Quarantine / History / PluginManager
packages/core/manifest.ts  由信任清单生成的内置插件清单（勿手改）
packages/host           RPC、HTTP/WS、安装事务、AI 工坊宿主逻辑
packages/ui             Vue 3 + Element Plus 界面（shell/ 导航贡献表、plugin-nav 路由、PluginPageView 宿主、health-workflow / quit-confirmation 纯函数模型）
packages/shared         共享类型、RPC 契约、清理任务/插件契约、SDK 人工安全语义
packages/utils          工具层；native/windows-fs 为 N-API 原生插件
packages/plugins/*      内置插件（规则库、调度、AI 顾问、AI 工坊等 12 个）
scripts/plugins         内置插件信任清单 builtin-plugins.json + manifest 生成器
scripts/sdk             TypeChecker SDK 生成器 / 漂移检查
sdk/generated           SDK 声明、Schema、知识分块、项目基线（生成物）
tests                   Vitest 单元/集成/故障注入测试
docs                    架构、威胁模型、发布说明、验收记录
```

本项目的分层原则：**插件只产生清理候选，内核统一执行删除**。不要绕过 `ctx.compensate` + `ctx.executor` 直接操作文件系统。

## 4. 提交与 PR 规范

- 一个提交/PR 只做一件事；从 `main` 开分支，分支名建议 `feat/...`、`fix/...`、`docs/...`；
- 提交信息建议 `type(scope): subject`（中文或英文均可），例如 `fix(ai): 拦截过宽 AI 规则`；
- 新功能必须有测试；修复 bug 先写能复现的失败用例；
- 安全相关改动必须说明威胁场景、影响与新增校验；
- 不要提交 `node_modules/`、`dist/`、`.run/`、日志、临时数据、真实 API Key；
- 生成物（`packages/core/src/manifest.ts`、`sdk/generated/*`、`docs/project-facts.*`）必须用对应 `generate` 命令产生，不要手改；
- PR 描述至少包含：改了什么、为什么改、如何验证、是否有兼容性影响。

### 代码风格

- TypeScript strict；公共 API 和 RPC 参数保持显式类型；
- 避免无必要的 `any`；确实需要的边界处请注释原因；
- 用户可见文案使用中文；错误信息要能指导用户下一步；
- 涉及文件删除、注册表、AI 规则、插件安装的代码，可读性优先于“巧妙”；
- 不要引入隐式后台网络请求、遥测或自动更新。

## 5. 新增清理能力

优先新增 **规则数据**，而不是写新插件：

1. 修改 `packages/plugins/rule-pack/rules/catalog.json` / `extra.json`；
2. 确认目标是「可重建缓存」，不是用户数据、文档、聊天记录或配置；
3. 使用受支持的目标类型（`clear_dir` / `glob_dirs` 等），路径尽量使用 `%ENV%` 变量；
4. 选择合适的 `risk` 和 `note`，说明可能影响；
5. 运行审计与只读预演：

```powershell
pnpm exec tsx scripts/audit-rules.ts     # 输出 docs/rules-report.md
pnpm exec tsx scripts/dryrun-clean.ts    # 真实环境预演，不删除文件
```

6. 需要时补 `tests/rules.test.ts` / `tests/path-policy.test.ts` 用例。

规则会经过安全策略过滤；受保护目录、盘符根、过宽目录会被拒绝。不要通过 `exclude` 绕过安全边界。

## 6. 写插件

外部插件包使用 v2 目录结构：`plugin.json` + `index.mjs`（+ 可选 `client/`）。完整规范见 [docs/plugin-package-v2.md](docs/plugin-package-v2.md)。

最低要求：

- 只通过 `ctx.cleaner.define` 注册任务，`scan` 只 `emit` 候选，不直接删除文件；
- 最小权限：只声明需要的 `permissions.services`、`fsRoots`、`network`、`subprocess`；
- 路径来自配置或 `ctx.system.env`，不得硬编码用户名；
- 不阻塞内核：扫描/清理中的耗时逻辑要响应取消信号；
- client 页面若需要宿主数据，必须使用宿主 bridge 契约：
  `window.parent.postMessage({ type: 'cordclean/plugin-page', method: 'resolve', id, resolverId, params }, '*')`
  并监听 `cordclean/plugin-page-result`；旧协议只是运行期兼容，不应在新插件中使用；
- 插件安装走 staging → 校验 → 原子落盘/回滚；不要手写安装流程。

### 新增内置插件

内置插件不能靠目录扫描自动注册。必须：

1. 在 `scripts/plugins/builtin-plugins.json` 登记 id / packageName / 展示名 / 描述 / 分类 / 默认启用状态；
2. 把包加入 `packages/core/package.json` 的 workspace 依赖；
3. 运行 `pnpm plugins:generate` 生成 `packages/core/src/manifest.ts`；
4. 运行 `pnpm plugins:check` 与 `pnpm test:plugins`。

版本必须同时满足：插件 `package.json`、入口 `version` 元数据、信任清单与生成物一致；重复 id、未登记目录、未知分类都会被生成器拒绝。

### 关于权限清单

`permissions` 用于审阅、静态校验和用户知情，**不是沙箱**。插件运行在宿主 Node 进程中，拥有完整权限；安装前必须审阅源码，只安装可信插件。

### AI 工坊生成的插件

AI 生成的插件同样是第三方代码，不能因为“是本地生成的”就跳过审阅。安装前请检查清单、文件、权限和 bridge 实现。工坊在计划生成、代码生成、计划回传、定点修复四个入口强制 SDK 上下文检查；不要通过修改前端或直接调用 RPC 绕过。

## 7. 修改公开契约 / SDK

`export` 不等于公共 API：只有 `scripts/sdk/whitelist.ts` 登记的符号会进入 SDK 知识、声明与基线。

改动顺序：

1. 先改 `scripts/sdk/whitelist.ts`（file + symbol + topic + risk + scopes），再改源码；
2. `pnpm sdk:generate` 重新生成 `sdk/generated/{sdk.d.ts, schema.json, knowledge.json, baseline.json}`；
3. `pnpm sdk:check` 必须无漂移；`pnpm test:sdk` 覆盖生成器、六域基线、五态与工坊闸门；
4. PR 说明：新增/删除/签名变化/权限扩大/执行契约变化的影响，以及是否需要人工审批；
5. 人工安全语义在 `packages/shared/src/sdk-manual-safety.ts` 维护，当前版本 `round49.3`；机器生成事实与人工规则不得混写。

**上下文通过 ≠ 授权**。扩大 SDK 覆盖不会让 AI 自动获得新的宿主权限；权限清单、人工审批、静态检查与执行器复核仍然保留。

## 8. 故障注入测试

系统级故障用 `tests/helpers/fault-injection.ts` 在真实边界对象上注入，不往生产代码加 `TEST_FAULT` 后门：

- `FaultInjector.fail(point, error, times)` / `delay(...)`，`wrapAsync` / `wrapSync` 绑定边界；
- 每个用例必须断言故障确实触发（`firedCount`），并验证 fail-closed 或安全恢复；
- 覆盖清理崩溃、隔离区写入失败、磁盘不足、插件死循环/崩溃、票据重放、配置损坏、安装中断、文件替换、权限异常；
- 用例结束调用 `restoreAll()` 保证隔离。

## 9. AI 相关改动

- 不要把 API Key 写入代码、测试、日志、截图或提交历史；本地调试用环境变量或临时数据目录；
- 修改 AI prompt、上下文采集、规则建议、推荐选择时，至少补 mocked 测试；涉及真实接口行为变化时，用 `scripts/ai-live-test.ts` 在本地验证，不要提交密钥；
- AI 规则必须经过安全门（宽目录拦截、默认不选中、用户确认），不得为了“方便”放宽；
- AI 推荐不能直接执行删除：必须走选择、确认、补偿链、隔离区/回收站；
- 新增 AI 输出字段时，考虑旧模型/旧接口的缺省与失败路径。

## 10. 安全相关改动

删除逻辑、路径策略、注册表、插件加载、本地 HTTP/WS、密钥、原生 `.node` 与日志相关 PR：

1. 先阅读 [docs/threat-model.md](docs/threat-model.md) 和 [SECURITY.md](SECURITY.md)；
2. PR 中写清：会误删/泄露什么、现有防护为什么不够、新增校验点、回滚/恢复路径；
3. 补安全测试（`tests/path-policy.test.ts`、`tests/path-attack.test.ts`、`tests/fs-safety.test.ts`、`tests/compensate.test.ts`、`tests/ticket-ledger.test.ts`、`tests/analysis-root-separation.test.ts`、`tests/plugin-nav.test.ts`、`tests/windows-native-fs.test.ts` 等）；
4. 涉及删除票据/账本时注意：消费记录会写入 `dataDir/audit/ticket-consumed.jsonl` 并 `fsync`，账本损坏或不可写必须 fail-closed（`ledger-unavailable`），不得静默放行；
5. 涉及扫描范围时区分 `analysis.roots`（可被内置分析插件声明清理辖区）与 `analysis.readOnlyRoots`（仅分析、不授予删除），不要让 AI 建议写入前者；
6. 涉及插件页面（`client.mode=page`、`contributes.pages`）时：页面只运行在不带 `allow-same-origin` 的 `sandbox="allow-scripts"` iframe 内，只能通过 `cordclean/plugin-page` postMessage 桥通信，不得注入宿主 DOM、不得读写宿主 localStorage、不得修改核心导航；
7. 涉及原生插件时在 Windows 上跑 `pnpm test:windows`，并确认 `pnpm build:desktop` 打包了 `.node`；
8. 发现可利用漏洞不要开公开 issue，按 [SECURITY.md](SECURITY.md) 私下报告。

## 11. 文档与发布

- 用户可见行为变化：更新 README、相关 docs 与本版本发布说明；
- 数字只从 [项目事实表](docs/project-facts.md) 引用；改完源码先 `pnpm facts`，再 `pnpm docs:check`；
- 历史快照（`release-notes-*`、`verification/*`、`defect-log.md`）不回改正文，只更新明确标注的“当前口径”行；
- 性能引用必须带快照日期、代码版本与环境；v0.11.0 未重跑 `pnpm bench`，当前 benchmark 仍是 v0.6.10 快照；
- 发布流程见 [docs/release-process.md](docs/release-process.md)；
- 每个版本至少包含：CHANGELOG、发布说明、测试结果、发布包与安装说明；
- 不把“未验证”“看起来应该可以”写进发布说明；真实测试结果与实际命令要一致。

## 12. 行为准则

保持友善、就事论事，针对代码和设计讨论，不针对个人。安全边界有分歧时，以 **默认拒绝、可恢复优先、可审计** 为准。

## 13. 许可

提交即表示你同意以本项目的 [MIT License](LICENSE) 授权你的贡献。项目不要求签署 CLA。
