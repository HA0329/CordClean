# CordClean 第七轮：AI 插件工坊 Cordis 化与工程化改造

## 本轮基线

- 基线：`CordClean-main-quality-hardening-round6.zip`。
- 本轮没有回退到 v0.6.15，也没有覆盖 Round 6 的逐文件授权与审计改造。
- AI 工坊仍使用独立 `ai-workshop` Cordis 插件及独立 API 配置；没有把它并回 AI 清理顾问。

## 目标

把 AI 插件工坊从“输入一句话、返回代码、手动编辑”的薄生成器，推进为有明确 Cordis 插件类型、工程包结构、生成约束、逐文件校验和变更审阅的插件开发工作区。

## 改造内容

### 1. Cordis 生成蓝图

新增 `packages/shared/src/ai-workshop.ts`，提供六种生成目标：

- `auto`：模型按需求判断插件类型；
- `cleaner`：清理任务插件；
- `widget`：界面组件插件；
- `active`：后台服务插件；
- `desktop`：桌面扩展插件；
- `integration`：集成插件。

蓝图在 UI、RPC 和生成服务之间使用同一共享类型。用户明确选择类型时，模型输出的工具参数、`manifest.kind` 和入口 `export const kind` 必须一致；不一致会进入错误反馈重试，不会静默覆盖用户选择。

### 2. 明确 Cordis 工程架构

更新工坊项目上下文和生成提示词：

- 默认产物是原生 Cordis v2 多文件插件包，不再错误描述为“只能生成一个自包含 ESM 文件”；
- 入口使用 `name / kind / inject / contributes / apply(ctx)` 契约；
- 按需拆分 `lib/` 等 helper 模块，只有复杂 UI 才创建 `client/index.html`；
- `inject` 与 `manifest.permissions.services` 最小化且一致；
- resolver、command、事件监听和定时器必须由 `ctx.effect()` 管理生命周期；
- cleaner 只能扫描并 `scan.emit()`，不能直接删除、移动或改写用户文件；
- 默认不声明网络、子进程和第三方依赖；外部原生插件拥有宿主用户权限，不是安全沙箱。

### 3. 多文件包的统一静态检查

新增共享纯函数 `validatePluginRelativeImports()`：

- 生成端与宿主安装端共用；
- 对包内相对 import 做路径归一和越界检查；
- 必须写出完整扩展名并与包内文件路径精确一致；
- 不假设 Node ESM 会自动补 `.mjs` / `.js` 或 `/index`。

生成阶段和宿主安装前都会对所有 `.mjs` / `.js` 文件分别执行 Node `--check`，而不只检查入口文件。宿主校验并发上限为 4，避免大包同时启动过多子进程。

### 4. 审阅区改进

- 展示文件新增、修改、删除状态及数量；
- 保留 AI 原始生成快照作为比较基线；
- 用户编辑入口、helper、client 文件或清单后，旧校验请求立即失效；
- 通过整个草稿（代码、全部文件、清单、依赖）的指纹防止异步旧校验覆盖新编辑结果；
- 任意编辑都会清除“已阅读代码”和第三方依赖确认，要求重新审阅。

变更状态是审阅辅助，不替代宿主安装校验。

## 关键文件

- `packages/shared/src/ai-workshop.ts`
- `packages/shared/src/plugin-code.ts`
- `packages/plugins/ai-workshop/src/index.ts`
- `packages/plugins/ai-workshop/src/contract.ts`
- `packages/host/src/api.ts`
- `packages/host/src/validation.ts`
- `packages/host/src/plugin-workshop.ts`
- `packages/host/src/ai-plugin-package.ts`
- `packages/ui/src/api/store.ts`
- `packages/ui/src/views/AiWorkshopView.vue`
- `tests/ai-workshop-profile.test.ts`
- `tests/ai-workshop-contract.test.ts`
- `tests/ai-workshop-plugin.test.ts`
- `tests/ai-plugin-package.test.ts`

## Token 配置兼容

继续保留前轮设定：AI 工坊输入预算和输出上限默认 60,000 tokens，配置范围 60,000–320,000；实际请求仍受模型上下文窗口和输出能力约束。

## 验证

- TypeScript `transpileModule` 语法诊断：修改涉及的 16 个 TS/Vue 脚本文件通过。
- 完整 `tsc -p tsconfig.json --noEmit`：未完成，当前环境缺少 `@types/node`。
- Vitest：未运行，当前环境没有项目依赖 / pnpm。
- Vue 类型检查、Electron 构建：未运行。
- Windows 11 实机与真实模型端到端：未运行。

## 未解决边界

1. 原生 Cordis 插件仍以宿主用户权限运行；静态检查不是沙箱，也无法证明第三方代码无恶意行为。
2. 本轮改进了多文件语法和相对 import 检查，但尚未提供真正的独立插件运行时模拟器、断点调试器或热重载开发服务器。
3. UI 目前提供文件变更状态摘要，不是完整 IDE 级逐行 diff / 智能重构器。
4. 真实模型对六种蓝图的生成质量仍需使用实际供应商接口逐类型验收。
5. 第三方依赖仍需用户明确确认；禁用 lifecycle scripts 不等于依赖代码被沙箱化。

## 下一步建议

- 建立本地插件运行测试工作区：临时目录、加载、Cordis 服务契约测试、卸载清理；默认只运行用户明确确认的草稿。
- 做真正的逐行 diff、依赖树审阅、权限变化对比和安装前运行冒烟。
- 增加插件项目文件树、文件级错误定位、生成/修复/重试分阶段进度。
- 逐类型执行 cleaner/widget/active/desktop/integration 的真实模型验收，并对生成结果做安装、启停、卸载和重启恢复回归。
