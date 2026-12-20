# CordClean 插件包本地测试套件（testkit）

> 适用版本：v0.13.0 起。对应命令：`pnpm plugin:test <插件包目录> [更多目录...] [--json] [--no-stage]`。

testkit 给 v2 插件作者和 AI 工坊一个**安装前本地自检**入口：不执行插件代码、不安装依赖、不写入正式 `plugins/`，只用与宿主安装端相同的校验函数提前发现问题。

## 一、快速使用

在 CordClean 仓库根目录执行：

```powershell
pnpm plugin:test D:\path\to\my-plugin
```

多个目录：

```powershell
pnpm plugin:test .\plugin-a .\plugin-b
```

机器可读输出：

```powershell
pnpm plugin:test .\plugin-a --json
```

只做清单/源码检查、跳过暂存演练：

```powershell
pnpm plugin:test .\plugin-a --no-stage
```

退出码：`0` 通过；`1` 未通过；`2` 用法错误。报告会列出错误（✗）与警告（!），并在结尾说明工具边界。

## 二、检查内容

| 阶段 | 使用函数 | 说明 |
| --- | --- | --- |
| 清单与兼容性 | `inspectPluginPackage`（core）→ `validatePluginManifest` / 兼容检查 | `plugin.json` 必填字段、`apiVersion=2`、`engines.cordclean` 与当前宿主版本兼容、权限/服务/依赖、`client.nav` 合法性等 |
| 入口静态契约 | `inspectPluginPackage` → `checkPluginSource` | `apply(ctx)`、`name`、`inject` 声明、未声明依赖、禁止网络/子进程/直接删除/动态代码执行（v0.18.0 起含 `eval` / `new Function`）/框架内部包等 |
| 包内其他脚本 | `inspectPluginPackage` → `auditPluginPackageSources`（v0.14.0 起；helper 使用 `checkPluginSource(..., { entryShape: false })`） | 对全部 `.mjs/.js`（`client/` 下页面脚本除外）检查危险 API/import 画像与相对导入；避免入口合法但被引用的 helper 偷偷 `fetch` / `rmSync` / 未声明依赖等 |
| 相对导入 | `validatePluginRelativeImports` | 包内相对模块路径必须精确可解析（ESM 不自动补扩展名） |
| 包结构 | 遍历 + `lstat` | 拒绝符号链接/联接点；统计文件数与字节数（不跟随链接） |
| 暂存演练（默认开启） | `stagePluginPackage` | 真实复制到临时 `plugins/.staging` 等价目录，校验路径越界、文件数、总字节、深度、入口大小、复制后清单复核；完成后清理临时目录。**不调用 `prepareStaging`，不执行插件代码，不安装依赖** |

## 三、边界（重要）

- testkit 只做**静态检查与暂存演练**，不能替代运行时验证、沙箱、安全认证或安装授权；
- 通过 testkit 的插件仍要在宿主安装时经过：
  - 人工审阅权限与危险 API 命中；
  - 宿主安装事务（暂存 → 安装依赖（如声明）→ 提交）；
  - 运行时 Cordis 加载与服务能力检查；
- 不执行插件代码意味着运行期错误（如 `apply` 抛错、缺少服务、页面脚本错误）不会被 testkit 发现；
- 原生插件仍以宿主用户权限运行；Windows 外部 v2 cleaner/widget/active 自 v0.28.0 默认 os-sandbox 独立受限子进程（写/删 + Job 边界；v0.29.0 参照 DSH 加 world `FILE_DELETE_CHILD` 环境性删除拒绝与先挂起后入 Job；读/网络/子进程未隔离），不是完整 OS 沙箱；helper 不可用/off 回退 worker_threads；desktop/integration 与旧式 native 仍在宿主进程内。
- v0.18.0 起宿主在 `plugins/install*` 与 `ai/plugin/install` RPC 上强制权限确认，UI 工坊在本地静态报告 `blocked` 时禁用安装；这些是安装闸门，不改变 testkit 的静态性质，也不替代运行时隔离；
- CordClean **不提供**签名包、发布者信任或插件市场；testkit 不是这些能力的替代。
- v0.21.0 起 AI 工坊页面另提供**临时环境运行时测试器（MVP）**（v0.28.0 支持 os-sandbox）：针对 cleaner/widget/active 草稿，在临时数据目录 + 临时夹具中通过独立子进程 + 真实运行时（Windows 默认 os-sandbox，helper 不可用/off 回退 worker_threads）运行 install/enable/Config/只读 scan/UI/commands/disable/uninstall 并返回结构化报告；**testkit 仍是静态 + 暂存、不执行代码**；运行时测试器不执行 clean、不安装依赖、os-sandbox 仅写/删+Job 边界（不是完整 OS 沙箱/安全认证/安装授权），详见 [workshop-runtime-tester-2026-12-18.md](verification/workshop-runtime-tester-2026-12-18.md)。

## 四、从 AI 工坊到 testkit

AI 工坊生成的 v2 包可直接保存到任意目录后用 testkit 自检；生成草稿包含 `manifest.client.nav` 时，testkit 会一并展示入口元数据并验证其合法性。修复后回到工坊重新校验与安装即可。

## 五、实现位置

- `scripts/plugin-testkit.ts`：`runPluginTestkit()` / `formatPluginTestkitReport()`
- `scripts/plugin-testkit-cli.ts`：CLI 参数解析与退出码
- `tests/plugin-testkit.test.ts`：合法包、危险入口、包内其他脚本危险 API/断链相对导入、非法 nav/缺失入口、关闭暂存
- `package.json`：`plugin:test` 脚本
