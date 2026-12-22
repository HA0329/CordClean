# CordClean v0.36.2 发布说明

> 发布日期：2026-12-22 · 主题：**全面质量与代码审计后的稳定性修复**。四个只读子审计（核心内核、前端、构建/启动、清理引擎）+ 主代理回归共确认 **22 项问题，修复 21 项，1 项列入下一版**。无新 RPC/权限/渲染类型/插件：RPC 仍 84、内置插件 13（12 worker + 1 in-process）、默认启用 9、任务 38、规则 395 不变；无新增 npm 依赖。

## 一、为什么发这个版本

1. **隐私整理灰掉**：概览“隐私整理”显示 0 个可用任务、按钮禁用，用户以为没有这个功能。实际规则库有浏览器缓存、数据库压缩、WebView2、使用痕迹等任务，但被后端错误归类了。
2. **v0.36.1 的启动回归**：v0.36.1 为解决 DSH 沙箱 Low 完整性标签导致的 esbuild 临时文件 `Access is denied`，把构建临时目录搬进了工作区 `.run/build-tmp`。实测在本机火绒实时扫描下，该目录里的 esbuild 临时文件会被短暂锁定，报 `The process cannot access the file because it is being used by another process`，一键启动仍然失败。这个方案已被撤回。
3. **全面质量审计**：对核心内核、清理安全链、规则引擎、前端状态与构建/启动脚本做只读审计并逐项验证，修复同类的边界缺陷。

## 二、启动与构建

- **恢复直接 Vite 构建**：根 `build:ui` 回到 `pnpm --filter @cordclean/ui build`，使用系统 `%TEMP%`，不再使用工作区临时目录（v0.36.1 的 `scripts/build-ui.ts` / `ui-build-env.ts` 与对应测试已删除）。当前工作区完整性标签已是 Medium（修复记录见 v0.36.1 与 README：全树复核无 Low）；如未来再次被 DSH 的 `workspace-write` 打 Low，按 README 的 `icacls "<仓库目录>" /setintegritylevel "(OI)(CI)M"` 恢复后再启动。
- **`start:desktop`/`dev:desktop` 不再漏构建**：两者改为执行完整 `pnpm build` / `pnpm build:desktop`（含 `build-os-sandbox.mjs`、12 个内置 worker、`build-desktop.mjs`），避免干净检出后桌面启动静默缺少 os-sandbox helper 而回退 worker_threads。
- **启动器预检失败可诊断**：`launch.mjs` 在隐藏模式的任何预检之前就打开 `.run/launch.log`，所有日志/失败原因落盘；`fail()` 立即以非零退出（不再继续打印“pnpm 就绪/正在启动”或被最终子进程退出码覆盖）；子进程 `error` 事件有处理；已有桌面实例时不再打开无用的浏览器 7801 地址。
- **状态与关闭**：`launch.mjs` 写 `.run/cordclean.mode`；`apps/desktop/src/main.ts` 在 `createWindow()` 成功后写 `.run/desktop-ready`、退出时清理。`status.mjs` 据此显示“正在启动（桌面版正在准备窗口）”→“运行中（桌面版）”，不再对桌面版探 HTTP /api/ping 而永久显示“正在启动”；`stop.mjs` 先通过 PowerShell/CIM 校验目标进程命令行确实属于当前仓库的 `scripts/launch.mjs`，只清理当前 `.run` 的 pid/mode/ready 文件，**移除按 7801 端口兜底强杀**，陈旧 PID 指向无关进程时拒绝终止并返回非零。
- **发布脚本防自删**：`package-release.mjs` 先取 `git ls-files`，并在任何 `rmSync` 前拒绝“目标目录等于或包含源仓库”的情况（例如仓库目录本身叫 `CordClean-v<version>` 并从父目录运行）；`--out` 缺参数时报错退出；正常仓库外输出不受影响。

## 三、隐私整理与 worker 任务分类

- 根因：`packages/core/src/domains/kernel/native-worker-proxy.ts` 的 `normalizeWorkerTaskDefinition` 用了手写分类白名单 `system/apps/startup/disk/ai`，漏了共享 `CategoryId` 中的 **`browser/privacy/dev`**。规则库 worker 注册的 5 个浏览器/隐私任务被强制改成 `apps`，所以系统维护虚增为 34、隐私整理恒为 0。
- 修复：分类集合改为 `Object.keys(CATEGORIES)`，全部 8 个 `CategoryId` 统一生效。`tests/worker-task-category.test.ts` 锁定全部类别保留 + 未知类别回退 `apps`/`caution`；`tests/builtin-c-workers.test.ts` 锁定真实规则库计数：browser 4 / privacy 1 / dev 2。
- 实机结果：概览四类恢复为 **系统维护 29 · 隐私整理 5 · 磁盘空间 3 · 启动与应用 1**（默认风险设置下；隐私整理 = 浏览器/网页缓存、浏览器数据库压缩、WebView2 嵌入式浏览器缓存、更多浏览器缓存、使用痕迹）。`scripts/e2e-ui.mjs` 新增断言，日志记录“隐私整理 5 个可用任务 · 扫描按钮可点击”。
- 高风险隐私项（Cookie/历史记录/密码/站点数据）仍遵循原设计默认关闭：设置 → 规则库 → “启用高风险分类”，再到插件页重载规则库后才会出现；它们仍是高风险、需逐项确认，不改变清理安全链。

## 四、审计修复清单（摘要）

完整 22 项见 [质量审计报告](quality-audit-v0.36.2.md)，这里列高价值项：

- **安全/规则**：`action:'report'` 的统一短路（此前 find_dirs/files_by_rule/compact_db 仍产出可清理项并被默认删除）；`analysis.roots` 构造与热更新不再绕过“盘符根不得成为辖区”守卫（设置 UI 也拒绝）；rule-pack 只使用 `importRules.accepted` 登记辖区/定义任务/扫描；禁用或出错的 v2 worker 包 `defaults()`/`updateConfig()` 不再于宿主进程 import 入口。
- **worker 一致性**：pre-aborted `AbortSignal` 在派发 scan/clean 前直接取消（不再先发 cancel 被忽略后完整扫描）；worker 任务省略 `defaultSelected` 保持未声明、由引擎按 risk 推导（与进程内一致）；legacy 外部插件 runtime 正确标为 `legacy-worker`。
- **前端**：`init()` 重试前关闭旧 transport（Electron `close()` 调用 preload 返回的取消订阅）避免重复事件；“只看推荐”按当前推荐集合而不是固定默认策略过滤；扫描/清理启动失败保留上一份报告；概览“来自 N 个已启用插件”不计 0 任务插件（当前为 8）；插件源码/配置弹窗用请求序号防止旧响应覆盖新弹窗；E2E 清理 localStorage 后 `Page.reload`，消除历史侧边栏折叠状态影响。
- **保留边界**：唯一遗留是 legacy 外部 `.mjs` 插件停用超过 5 分钟被 idle 释放后再启用会复用旧 proxy synthetic，扫描报“插件已卸载”；需要重建 proxy/synthetic，列入下一版并已写入 [known-issues](known-issues.md)。另：停用的 worker 包调用 `updateConfig()` 时只保存、不做 schema 校验（避免宿主 import），下次启用由 worker 校验；后台模式父进程仍不等待隐藏子进程启动结果，但失败原因会写入 `.run/launch.log`。

## 五、验证结果

- **自动化**：全量 Vitest **163 个测试文件通过；1303 passed / 5 skipped（1308 executed）**；facts 另计被全量排除的 `sdk-generator` → **164 文件 / 1312 用例**；`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`、`pnpm build` 全部通过。
- **E2E**：`node scripts/e2e-ui.mjs` 通过（7 页、扫描全链路、插件安装/禁用、工坊工程上下文 `0.36.2` 正常、隐私整理 5 个可用任务且按钮可点击、无 JS 异常）；日志 `.run/v0362-e2e-ui.log`。版本 bump 后必须先 `pnpm build` 重建 `apps/desktop/dist`，否则会因旧内核基线 0.36.1 与 UI/事实 0.36.2 不一致而在工程上下文检查处报 stale（本次已重建后通过）。
- **真实一键启动（Explorer Medium 令牌 + 隔离数据目录）**：约 11 秒出现 `CordClean` 窗口；启动期间 `status.mjs` 报“正在启动（桌面版正在准备窗口）”，窗口出现后报“运行中（桌面版）”；`node scripts/stop.mjs` 通过命令行身份校验成功关闭窗口并清理 pid/mode/ready 文件。
- **回归测试**：新增 `worker-task-category`(3)、`package-release`(2)、`stop-safety`(3)、`launch-script`(1)、`ui-transport`(1)；扩充 `rule-pack-evaluator`(+2)、`safety-hardening`(+1)、`native-worker-runtime`(+2 及 defaultSelected 断言)、`external-install`、`builtin-c-workers` 等。详细命令与日志见 [验证记录](verification/v0362-quality-audit-fixes-2026-12-22.md)。
- **截图**：E2E 临时截图不进入提交；保留原干净截图并将 `ui-overview*.png` 重新生成为 v0.36.2（38 任务 / 来自 8 个已启用插件）状态。

## 六、升级与兼容性

- 从 v0.36.1 / v0.36.0 升级：直接使用 v0.36.2 源码；无锁文件/依赖变更（`pnpm install` 可照常），**无需删除系统临时目录**。请务必不要再运行 v0.36.1 的工作区临时目录方案。
- 若工作区已被 DSH 重新标成 Low：执行 README 的 `icacls` 恢复命令即可（当前工作区已为 Medium、104,257 对象复核 Medium/0 Low；v0.36.2 之后新增文件继承 Medium）。
- 无新 RPC、权限、插件、任务、规则或 UI 行为改动；所有清理仍需走原有策略/补偿/执行/回收站或隔离区链路。发布物为源码包，未做代码签名/安装包；未推送远端。
