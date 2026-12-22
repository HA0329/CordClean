# CordClean v0.36.2 验证记录：全面质量审计修复

> 日期：2026-12-22 · 版本：v0.36.2（基线 2b5038a / v0.36.1） · 环境：Windows 11、Node v24.24.0、pnpm 12.14.0、Vite 7.3.7（esbuild 0.28.2）、Electron 38.8.6；安全软件：火绒（HipsDaemon）；DSH 工具 shell 为 High 令牌，`explorer.exe` PID 6340 为 Medium 令牌（0x2000），一键启动验证使用后者模拟普通双击。
> 完整审计条目与未修遗留见 [质量审计报告](../quality-audit-v0.36.2.md)；用户可见摘要见 [发布说明](../release-notes-v0.36.2.md)。

## 1. 构建与启动回归修复

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| v0.36.1 包装器复现 | 包装器把临时文件写到 `.run/build-tmp` 后，被火绒扫描占用，报 `The process cannot access the file because it is being used by another process`（不是 Access denied）；撤回包装器后 `pnpm build:ui` 直接 Vite 通过 | `.run/launch.log`（v0.36.1）、`.run/v0362-direct-build.log` |
| 当前工作区完整性 | `.run/v0362-integrity-final-summary.txt` 记录 104,257 个对象 Medium、0 个 Low；本轮新增文件继承 Medium | `.run/v0362-integrity-final-summary.txt`、`icacls .` |
| 普通权限真实启动 | Explorer Medium 令牌 + 隔离 `CORDCLEAN_DATA`（`%TEMP%\\cc-v0362-launch-data2`）执行实际 `4-启动桌面版-后台运行.bat`：约 11 秒出现 `CordClean` 桌面窗口（标题随上次页面变化为 AI 插件工坊），`.run/launch.log` 记录“内核启动完成 767 ms，38 个清理任务” | 本次会话真实执行输出；`.run/launch.log` |
| 状态两阶段 | 构建期间 `node scripts/status.mjs` → `状态：正在启动（桌面版正在准备窗口；进程在）`；窗口出现后 → `状态：运行中（桌面版）`；`.run/desktop-ready` 写入 Electron PID | 本次会话执行输出 |
| 安全关闭 | `node scripts/stop.mjs` 校验命令行归属后输出“CordClean 已关闭：pid … 桌面窗口应已关闭。”，exit 0；2 秒后无 Electron 窗口，pid/mode/ready 文件均清理 | 本次会话执行输出 |
| stop 安全测试 | `tests/stop-safety.test.ts` 3 项通过：无关 7801 同类端口监听不被杀；陈旧 PID 指向无关进程拒绝强杀并 exit 1；PID 属于当前目录 dummy launch.mjs 时正常终止 | `.run/v0362-stop-test.log` |
| package-release 测试 | `tests/package-release.test.ts` 2 项通过：目标=源仓库时拒绝并保留 `.git`/脚本/README；仓库外 `--out` 正常生成 | `.run/v0362-package-release-test.log` |
| 隐藏模式失败日志 | `tests/launch-script.test.ts` 通过：假 pnpm/corepack/npm + `--hidden`，exit 1、`.run/launch.log` 含 `pnpm 不可用`、无“pnpm 就绪”、无残留 pid | `.run/v0362-launch-test.log` |

## 2. 隐私整理与 worker 回归

修复前后使用带真实内置 manifest 的 `createApp`（临时数据目录，默认风险策略）扫描任务并映射体检分类：

| 分类 | 修复前 | 修复后 |
| --- | --- | --- |
| 系统维护 | 34 | **29** |
| 隐私整理 | 0（按钮禁用） | **5**（rule:extra_browsers、rule:web_cache、rule:database_compact、rule:webview2_caches、rule:usage_traces） |
| 磁盘空间 | 3 | 3 |
| 启动与应用 | 1 | 1 |
| 合计 | 38 | 38 |

- `tests/worker-task-category.test.ts` 3 项通过（全部分类保留、非法回退、defaultSelected 缺省）；`tests/builtin-c-workers.test.ts` 5 项通过（rule-pack 实际注册 browser 4 / privacy 1 / dev 2）。
- Electron E2E 实机断言：`✓ 系统体检分类：隐私整理 5 个可用任务 · 扫描按钮可点击`（`.run/v0362-e2e-ui.log`）。
- 高风险隐私项仍默认关闭，本次未改变 `includeRisky`/`includeDeep` 默认值或清理授权。

## 3. 安全/引擎/内核回归

| 测试/命令 | 结果 | 证据 |
| --- | --- | --- |
| `tests/rule-pack-evaluator.test.ts` | 10 项通过：新增 report 规则 3 类目标扫描为空且夹具仍在；被 importRules 拒绝的受保护规则不注册任务/辖区 | `.run/v0362-engine-tests.log` |
| `tests/safety-hardening.test.ts` | 11 项通过：新增 settingsOverrides `analysis.roots:C:\\` 与 patch 到 `D:\\` 后 rootOf 为 undefined、check 不允许 | `.run/v0362-engine-tests.log` |
| `tests/native-worker-runtime.test.ts` | 8 项通过：停用 v2 worker 后 defaults/updateConfig 宿主 import 计数 0；pre-aborted scan 返回 cancelled、items=[]、task cancelled；默认勾选在未声明 defaultSelected 时仍为 true；worker 取消/崩溃/配置原用例通过 | `.run/v0362-core-tests.log` |
| `tests/external-install.test.ts` | 2 项通过：legacy 安装后 runtime=legacy-worker，扫描/更新/重载/卸载正常 | `.run/v0362-core-tests.log` |
| `tests/ui-transport.test.ts` + UI 模型 | `ui-transport`(1)、health-workflow(3)、clean-view-model(12)、overview-model(13)、plugins-view-model(17)、ui-template-integrity(16) 共 62 项通过 | `.run/v0362-ui-tests.log` |

## 4. 最终全量门禁

| 命令 | 结果 | 日志 |
| --- | --- | --- |
| `pnpm typecheck` | exit 0 | `.run/v0362-typecheck.log` |
| `pnpm typecheck:ui` | exit 0 | `.run/v0362-typecheck-ui.log` |
| `pnpm test`（含 pretest `pnpm build:ui`） | **163 文件通过；1303 passed / 5 skipped（1308 executed）** | `.run/v0362-full-test.log` |
| `pnpm verify:checks` | exit 0（facts/docs/docs:sync/sdk/plugins/product baseline/ui layout） | `.run/v0362-verify-checks.log` |
| `pnpm build` | exit 0：UI 1780 modules、os-sandbox helper、12 worker、desktop main 2.6 MB | `.run/v0362-build.log` |
| `node scripts/e2e-ui.mjs` | exit 0：7 页、扫描全链路、工坊工程上下文 complete（规则 round49.3、项目 0.36.2）、隐私整理 5 个可用任务可点击、0 JS 异常 | `.run/v0362-e2e-ui.log` |

- facts：**164 文件 / 1312 用例**（全量 163 文件 + 被套件排除的 sdk-generator；13 插件 / 9 默认启用 / 38 任务 / 84 RPC / 395 规则）。
- 说明：版本 bump 到 0.36.2 后 E2E 首次运行曾在“工程上下文检查结果”超时，调试卡片显示“项目 0.36.2 与 SDK 基线 0.36.1 不一致”；原因是 `apps/desktop/dist` 仍是旧构建，执行 `pnpm build` 重建后通过。`start:desktop` 已改为完整 `pnpm build`，正常启动路径不会再使用旧桌面产物。
- 截图：E2E 产生的临时截图已 `git restore`；`.run/capture-doc-shots.mjs` 重新生成 `docs/screenshots/ui-overview*.png`（v0.36.2：38 任务、来自 8 个已启用插件、隐私整理已修复后的归类）。E2E/捕获未把带个人路径的临时画面纳入提交。
- 本轮没有重跑 35 状态布局审计（未改页面结构，只改状态逻辑）；没有调用真实 AI API（未改提示词/模型调用）；没有推送远端。
