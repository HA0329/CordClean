# CordClean v0.36.2.4 发布说明

> 发布日期：2026-12-22 · 主题：**四段修订号发布与宿主版本兼容**。本版基于 v0.36.2 与测试脚本提交 `a611265`，只做版本号升级和四段版本比较适配；清理逻辑、RPC、权限、UI 与安全边界不变。RPC 仍 **84**、内置插件 **13**（12 worker + 1 in-process，默认启用 9）、任务 **38**、规则 **395**，无新增或升级依赖。

## 一、发布内容

### 1. 版本号统一为 0.36.2.4

- `pnpm version:bump 0.36.2.4` 已支持可选第四段修订号（`x.y.z.w`），并完成本次自动升级：根及 7 个 workspace `package.json`、内核 `APP_VERSION`、工坊运行时测试 `VERSION` 一致为 `0.36.2.4`。
- 同一次升级刷新 `docs/project-facts.*`、派生 `PROJECT_BASELINE`、SDK（5 个内容产物 / 45 个知识分块 / 84 个 RPC）、12 个内置 worker 产物，以及 16 个当前口径文档的 115 处自动标记；`README.md` 的“当前版本/最新发布”入口指向本说明。
- 事实表更新为 **164 个测试文件 / 1314 个用例**；新增的 2 条用例均用于四段版本校验。

### 2. 四段宿主版本兼容

- 共享版本解析器 `packages/shared/src/plugin-manifest.ts` 的 `parseVersion` / `compareVersions` / `satisfiesVersionRange` 支持可选第四段数字修订号（缺省按 0 处理），比较时纳入 `revision`；版本范围比较符与 `^`/`~` 也接受四段版本。既有三段版本语义不变。
- `0.36.2.4` 可被宿主识别，不再产生 `invalid-app-version` 警告；AI 工坊按当前宿主合成的 `engines.cordclean: ^0.36.2.4` 是合法范围，并能与当前宿主正确匹配。
- 兼容关系已由测试锁定：`0.36.2.4` 满足 `^0.36.2.4`、`^0.36.2` 与 `>=0.36.2 <0.37.0`；`0.36.2.3` 不满足 `^0.36.2.4`；`0.36.2.5` 满足 `^0.36.2.4`。
- 新增 `tests/plugin-manifest.test.ts` 中 2 条回归用例：四段版本范围/修订号比较，以及四段宿主清单兼容性检查。

### 3. 发布文档

- 同步 `CHANGELOG.md`、`docs/release-process.md` 与 `CONTRIBUTING.md` 的四段修订号说明；保留 v0.36.2 及更早的历史发布说明、验证记录原文。
- 生成可分发源码 zip：`CordClean-v0.36.2.4-source.zip`（仓库外上级目录），包含当前提交跟踪的全部源码、测试、文档、启动脚本与项目介绍页，不含 `node_modules`、构建产物和 `.git`。

## 二、验证结果

| 检查 | 结果 |
| --- | --- |
| 四段版本定向回归（plugin-manifest / ai-plugin-package / ai-workshop-contract / workshop-runtime-test / package-release） | 5 文件通过，**81 passed**（版本升级并重新生成产物后执行；随后新增的第 2 条兼容用例已由下方全量套件覆盖） |
| `pnpm test`（含 `pretest` 的 UI 构建） | **163 文件通过；1305 passed / 5 skipped（1310 executed）** |
| `pnpm typecheck` / `pnpm typecheck:ui` | 均 exit 0 |
| `pnpm verify:checks` | 通过：facts / docs / docs 标记 / SDK（4 文件 24 用例）/ plugins / product baseline / UI layout，均一致（`.run/v03624-verify-checks-r2.log`） |
| `pnpm build` | 通过：UI 1780 个模块；桌面主进程、preload、运行时测试子进程、12 个内置 worker 与 OS 沙箱 helper 均重建成功（`.run/v03624-build.log`） |
| 四段版本运行时冒烟（`.run/verify-v03624.ts`） | `APP_VERSION=0.36.2.4`；工坊校验通过，生成的 `engines.cordclean=^0.36.2.4`；兼容性检查 `ok=true` 且无警告；`0.36.2.3` 被 `^0.36.2.4` 拒绝，旧范围 `^0.36.2` 仍接受当前版本（`.run/v03624-runtime-smoke.log`） |
| 源码包检查 | 发布目录含 **767 个文件 / 17.88 MB**（含项目介绍页），压缩为 `CordClean-v0.36.2.4-source.zip`；解压后中文启动脚本与介绍页文件名可读、`package.json` 为 `0.36.2.4`、发布说明与四段版本源码均在包内，无 `.git` 与 `node_modules` |

本地验证日志位于 `.run/v03624-*.log`（仅本地，不进入源码包）。

## 三、升级与兼容性

- 从 v0.36.2 升级：直接使用 v0.36.2.4 源码；无需删除数据目录，无设置、规则、插件包或依赖变更。首次运行仍需按 README 安装依赖并启动。
- 插件作者：`engines.cordclean` 可继续使用三段版本范围（如 `^0.36.0`、`>=0.36.0 <0.37.0`），也可声明四段修订号（如 `^0.36.2.4`）；`*` 等既有写法保持原语义。
- 发布物仍为**源码压缩包**，不是签名安装程序；未推送到 GitHub、未创建 GitHub Release。

## 四、已知限制

- `0.36.2.4` 是本项目采用的**四段修订号**，不是 SemVer 2.0.0 标准三段格式；项目内清单校验与工具链已适配，但外部通用 semver 工具可能拒绝或规范化该字符串，因此不要把本项目作为 npm 包发布或直接用外部 semver 工具处理版本。
- 继承 v0.36.2 的遗留边界：legacy 外部 `.mjs` 插件停用超过 5 分钟被 idle 释放后再启用仍可能报“插件已卸载”；完整清单见 [known-issues.md](known-issues.md) 与 [v0.36.2 发布说明](release-notes-v0.36.2.md)。
- 本版未改动清理引擎或 UI，也没有重新进行真实 API 的 AI 生成实测；上一轮真实 API 结果见 [v0.36.2 深度测试记录](verification/v0363-deep-test-2026-12-22.md)。本次针对版本升级的校验、构建与打包验证见上表。
