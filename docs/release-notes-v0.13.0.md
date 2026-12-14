# CordClean v0.13.0 发布说明

> 发布日期：2026-12-14  
> 主题：**插件包本地测试套件 testkit——插件作者的安装前自检工具**

本版落实上一轮列出的后续项：插件 testkit。签名包、发布者信任与插件市场按要求继续不做。

## 一、新增 `pnpm plugin:test`

```powershell
pnpm plugin:test <插件包目录> [更多目录...] [--json] [--no-stage]
```

- 退出码：0 通过 / 1 未通过 / 2 用法错误；
- `--json` 输出结构化报告（`PluginTestkitReport`）；
- `--no-stage` 只做清单/源码/相对导入检查，跳过暂存演练。

### 检查项（不执行插件代码、不安装依赖、不写入正式 plugins）

1. **清单与兼容性**：复用安装端 `inspectPluginPackage`（`validatePluginManifest` + semver 兼容 + 入口/`client.entry`/`configSchema` 存在性 + 入口体积/危险 API 静态契约）；
2. **入口静态契约**：`apply(ctx)`、`name`、`inject` 缺失、未声明依赖、禁止 `child_process` / 网络 / 直接删除 / 框架内部包等；
3. **包内全部 `.mjs/.js` 源码**（`client/` 页面脚本除外）：`checkPluginSource` 检查隐藏 helper 中的危险 API、未声明依赖、缺失 inject；
4. **相对导入解析**：`validatePluginRelativeImports`，ESM 相对路径必须精确匹配包内文件；
5. **包结构**：拒绝符号链接/联接点，扫描文件数与总字节；
6. **暂存演练**（默认）：调用 `stagePluginPackage` 复制到临时目录，验证真实复制、路径越界、文件数/总字节/深度/入口大小、复制后清单复核；完成后清理临时目录。**不调用 `prepareStaging`，不执行插件代码，不安装依赖，不落盘正式目录**。

### 报告示例

```text
CordClean plugin testkit · 宿主 0.13.0 · D:\path\to\plugin
插件：demo v1.0.0 · integration · client=client/index.html nav={"label":"CLI 演示","icon":"flask","order":3}
文件：3 个 · 547 字节
检查：manifest + compatibility + entry static contract / all package scripts static contract + relative imports / staging dry-run (copy/limits/path validation only)
结果：通过（可继续到宿主安装前人工审阅）
说明：本工具只做静态检查与暂存演练，不执行插件代码、不安装依赖；通过不等于运行时沙箱、安全认证或安装授权。
```

## 二、实现

| 文件 | 说明 |
| --- | --- |
| `scripts/plugin-testkit.ts` | `runPluginTestkit()`、`formatPluginTestkitReport()`、`PluginTestkitReport`；复用 `inspectPluginPackage` / `stagePluginPackage` / `checkPluginSource` / `validatePluginRelativeImports` |
| `scripts/plugin-testkit-cli.ts` | CLI 参数解析、多目录检查、`--json`、`--no-stage`、退出码 |
| `package.json` | 新增 `plugin:test` 脚本 |
| `tests/plugin-testkit.test.ts` | 4 个用例：合法 v2 包（含 client.nav）通过并暂存演练；危险入口被拒；入口合法但 helper 含未声明 fetch/断链相对导入被扫描出来；非法 nav/缺失入口、`--no-stage` 等价选项 |
| `docs/plugin-testkit.md` | 使用说明、检查项、边界声明 |

## 三、验证

| 项目 | 结果 |
| --- | --- |
| `tests/plugin-testkit.test.ts`（新增） | 4 用例通过 |
| `tests/plugin-nav-metadata.test.ts` | 3 用例通过（回归） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm plugin:test <临时的合法 v2 包>` | 通过：输出 client.nav 元数据、三项检查通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 知识分块 / 82 RPC，项目版本 0.13.0） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面正常；临时 v2 插件包侧边栏入口→主内容区 iframe→禁用移除回归通过；项目版本 0.13.0；扫描全链路通过，无 JS 异常 |
| 全量串行测试 | **135 文件：1135 通过 / 5 平台跳过（合计 1140 个执行用例）** |
| 事实表 | **136 文件 / 1144 用例 / 395 规则**（额外包含生成器配置的 4 个用例） |
| `pnpm test:sdk` | 4 文件 / 24 用例通过 |

## 四、边界与兼容性

- 仅新增开发工具脚本/文档/测试，不改插件运行时、安装事务、清理链、设置或 UI；版本保持兼容（0.13.0 仍在既有 `<1.0.0` engines 范围内）；
- testkit 的静态检查不等于运行时沙箱、安全认证或安装授权；最终安装仍需人工审阅与宿主校验；
- 不执行插件代码意味着 `apply` 运行期错误、服务缺失、页面脚本错误等不会被 testkit 发现；
- 签名包、发布者信任、插件市场仍不做。

## 五、后续方向

- 插件运行时能力代理（Worker 优先、fs/network/subprocess 实际拦截）；
- 声明式规则 schema 版本化与增量扫描索引。
