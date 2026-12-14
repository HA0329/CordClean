# CordClean v0.14.0 发布说明

> 发布日期：2026-12-14  
> 主题：**插件能力边界加固（阶段一）：全包服务端脚本静态契约在检查 / 暂存 / 启用时统一复核**

本版朝“运行时能力代理”方向迈出第一步，但**不是**完整 OS 沙箱：先堵住一个真实缺口——之前安装检查、暂存和启用只复核 `manifest.entry` 入口文件，入口 `import './lib/helper.mjs'` 的 helper 即使含未声明网络、子进程、直接删除等危险 API，也可能绕过入口检查。签名包、发布者信任与插件市场仍不做。

## 一、问题与修复

### 之前

- `inspectPluginPackage` / `stagePluginPackage` / `PluginManager.loadModule` 只读 `manifest.entry` 调 `checkPluginSource`；
- v2 包允许入口相对导入 helper，helper 文件不被检查；
- 安装后若 helper 被替换，启用时也不会发现。

### 现在

新增 `auditPluginPackageSources(packageDir, manifest)`（`packages/core/src/domains/kernel/plugin-source-audit.ts`）：

- 遍历包内全部 `.mjs/.js` 服务端脚本（排除 `client/` 页面脚本、`node_modules`、`.git`、`.staging`、`.trash`、符号链接）；
- 每个 helper 用 `checkPluginSource(content, { mode: 'native', allowRelativeImports: true, dependencies, entryShape: false })`：
  - 仍检查：禁止 `child_process` / 直接删除 / `process.exit` / 网络 / 框架内部包 / 未声明 npm 依赖 / `defineCleanerPlugin` 等；
  - 不要求 helper 像入口一样导出 `apply(ctx)` / `name` / `inject`；
  - 不重复提示“依赖已声明但当前文件没 import”（依赖通常由入口使用）；
- `validatePluginRelativeImports`：入口与 helper 的相对导入都必须精确可解析；
- 单脚本静态扫描上限 2MB（超过记警告并跳过；入口体积仍由安装端 512KB 上限约束）。

## 二、接入三个时机

| 时机 | 行为 |
| --- | --- |
| 检查（`inspectPluginPackage`） | helper 的错误/警告并入返回的 `PluginPackageReview`；管理页检查与 testkit 都能看到 |
| 暂存（`stagePluginPackage`） | 复制前审计一次（`package-source-check-failed`），复制后再审计暂存副本（`staged-source-check-failed`）；失败清理暂存目录 |
| 启用 / 重载（`PluginManager.loadModule`） | 每次加载外部 v2 包前复核 helper；发现危险变更拒绝启动并报“插件包脚本校验失败”，阻止安装后替换 helper 绕过入口检查 |

## 三、`checkPluginSource` 兼容扩展

新增可选 `entryShape?: boolean`（默认 `true`，既有调用行为不变）：

- `true`：保持原有入口契约检查（apply/name/inject、widget 命令提示、未使用依赖提示）；
- `false`：只做通用危险 API / import 画像 / 依赖声明校验，供 helper 模块使用。

## 四、验证

| 项目 | 结果 |
| --- | --- |
| `tests/plugin-source-audit.test.ts`（新增） | 3 用例通过：helper 含未声明 fetch → inspect 报告 `source-check:lib/helper.mjs`、stage 抛 `package-source-check-failed`；入口相对导入断链 → `relative-import`；合法 helper 无误报且 stage 通过 |
| `plugin-testkit.test.ts` / `plugin-installer.test.ts` / `plugin-v2-e2e.test.ts` / `ai-plugin-package.test.ts` | 全部通过（合法 helper 使用 `entryShape:false` 后无误报） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（项目版本 0.14.0） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面正常；临时 v2 插件侧边栏入口→iframe→禁用移除、扫描全链路通过，项目版本 0.14.0，无 JS 异常 |
| 全量串行测试 | **136 文件：1138 通过 / 5 平台跳过（合计 1143 个执行用例）** |
| 事实表 | **137 文件 / 1147 用例 / 395 规则**（额外包含生成器配置的 4 个用例） |
| `pnpm test:sdk` | 4 文件 / 24 用例通过 |

## 五、边界（重要，不要夸大）

- 这是**静态检查强化**，不是运行时 OS 沙箱；helper 仍可能通过字符串拼接、`eval`、动态计算、读取外部文件等方式绕过静态扫描；
- 未实现 fs / network / subprocess 的实际运行时拦截；native 插件仍以宿主用户权限运行；
- `client/` 页面脚本运行在宿主沙箱 iframe（`allow-scripts`），不走此服务端源码审计；
- 不改变插件 API、协议、版本范围与既有合法包行为；
- 通过检查不等于安全认证或安装授权；最终安装仍需人工审阅与宿主校验；
- 签名包、发布者信任、插件市场仍不做。

## 六、后续方向

- 运行时能力代理（Worker 优先、fs/network/subprocess 实际拦截）；
- 声明式规则 schema 版本化与增量扫描索引。
