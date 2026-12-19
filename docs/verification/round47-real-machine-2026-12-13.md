# Round47 Windows Integration Candidate 实机验证与修复记录（2026-12-13）

## 1. 被测版本

| 项目 | 值 |
| --- | --- |
| 来源包 | `CordClean-round47-windows-integration-candidate.zip` |
| 压缩包大小 | 9,157,689 bytes |
| SHA-256 | `7668C1B73CF941D08F71EFA693282F314A87ABCB819150A3A39106048166E0FC` |
| 解压源码 | `CordClean-main/`（554 个条目，486 个文件） |
| package.json 版本 | `0.6.15`（源码包未做发布版本号变更） |
| 运行时事实 | 12 插件 / 38 任务 / 81 RPC / 395 规则 |
| 测试规模 | 122 个测试文件，1074 个通过用例 + 5 个平台跳过用例 |

压缩包自带的说明明确记录“源码包创建时尚未执行 Windows 实机测试”，本次在本机完成依赖安装、全量测试、Electron UI 验收和隔离数据目录的真实 RPC 清理/隔离/恢复验证。

## 2. 验证环境

- Windows 11 `10.0.26100`，x64。
- Node.js `24.22.1`，pnpm `12.14.0`。
- **非管理员上下文**（`app/info.elevated === false`，Mandatory Label Medium）。
- 数据目录隔离：`candidate-round47/data-real`（未使用正式用户数据目录）。
- 未安装 Visual Studio C++ Build Tools / Windows SDK，因此本机无法编译 Node-API 原生扩展；原生句柄删除能力如实显示 `native-addon-unavailable`，相关 5 个原生用例按设计跳过。这是环境前置限制，不冒充为通过。

## 3. 修复的缺陷

### 3.1 清理链路（高优先级）

1. **补偿链双次 stat 误判所有 Windows 文件为“混合快照”**
   - 位置：`packages/core/src/domains/safety/compensate.ts`
   - 原因：`lstat()` 的 `mtimeMs` 含小数，而 `lstat(..., { bigint: true })` 的 `mtimeMs` 为整数毫秒；原代码要求严格相等。NTFS 100ns 时间精度导致几乎每个文件都 `changed`，`ticket` 无法签发，真实清理全部被跳过。
   - 修复：同一时间戳允许 ≤1ms 精度差，仍严格比较 dev/ino/size；身份不一致时继续拒绝。

2. **非递归目录删除使用 `fs.rm(..., { recursive: false })`，空目录也报 EISDIR**
   - 位置：`packages/utils/src/fs-ops.ts`
   - 原因：`fs.rm` 对目录不支持 `recursive:false`，导致 clear 后删除空目录永远失败。
   - 修复：非递归目录改用 `fs.rmdir`，仅删除空目录；保留只读属性清理与重试。

3. **智能部分清理把“保留非空目录”计为失败**
   - 位置：`packages/core/src/domains/safety/executor.ts`
   - 原因：`ENOTEMPTY` 被加入 `failed`，与 clear 语义（目录本身保留）冲突。
   - 修复：非空目录只记录 `directory-not-empty` 状态，不计入删除失败。

4. **Restart Manager 查询把长路径 base64 放入 PowerShell `-Command`，触发 AMSI AccessViolationException**
   - 位置：`packages/utils/src/restart-manager.ts`、`packages/core/src/domains/safety/executor.ts`
   - 现象：5001 文件目录约有 1/3 批次返回 unknown，无法完整清理；单文件清理还会因两次逐项查询 PowerShell 而拖到约 9 秒。
   - 修复：
     - 路径写入临时 JSON 文件，PowerShell 命令保持固定长度；
     - 执行器一次批量查询所有文件并在逐项复核中复用，避免每项启动 PowerShell；
     - 查询失败只读重试一次，超时放宽到 60s；
     - 5001 文件目录从约 200s/部分失败降到约 49s 全成功。

5. **强制隔离时报告 mode 仍显示 recycle**
   - 位置：`packages/core/src/domains/engine/cleaner.ts`
   - 现象：`clean/start` 使用 `forceQuarantine:true`，实际 `quarantined=1` 且隔离区有记录，但 `report.mode`/`clean-audit` 显示 `recycle`，审计语义错误。
   - 修复：实际使用 quarantine 批次时报告 `mode=quarantine`。

### 3.2 类型与插件

6. `cleaner/session-journal` 的 snapshot.kind 被推断为 `string`：补齐字面量联合。
7. `node:worker_threads` 的 `WorkerOptions` 不接受 `type: 'commonjs'`：移除非法字段。
8. AI 工坊工程计划校验中 `filter` 类型谓词返回 `string | false`：改为显式 `.length > 0`。
9. AI 工坊修改现有插件时 `PluginKind` 与 `'auto'` 的比较被 TypeScript 判为无交集：按运行期字符串处理，避免旧草稿/外部数据崩溃。
10. `leftovers` 插件缺失 `collectRootWithReg()` 与 `looksGarbled()`，reg.exe 回退路径无法编译：补齐实现。
11. `scheduler/scan` 新增的 `scanIncomplete` 未进入 RPC ServerEvent 类型：补齐 UI 类型。
12. `HistoryView.vue` 引用了未定义的 `alert-triangle` SectionIcon：改用已存在的 `alert` 图标。

### 3.3 AI 工坊与 AI 顾问

13. 新工程计划阶段导致旧测试 mock 首次请求返回代码而非计划：更新 mock，按“规划请求/生成请求”分别响应；旧测试期望的提示词短语补齐。
14. AI 上下文预算对单行做 500 字符硬截断，导致长上下文预算永远用不满：移除单行硬截断，仍由整体预算兜底。
15. AI 取消由底层 `system.hotspots` 以普通 Error 抛出，未映射为稳定 CANCELLED：统一包装为 `AiError('请求已取消','CANCELLED')`。
16. 工坊提示词恢复/补充“能力与证据边界”“不可信数据”“静态检查不等于沙箱”等安全基线，并默认检索扫描覆盖契约。
17. 双栏 Diff 在空文件/替换行场景的增删顺序与空行显示修正。

### 3.4 测试与 E2E 可靠性

18. 5001 文件安全测试、调度补跑、AI 并发取消等真实内核用例在慢机/全量并行下的等待时间过于固定：调整测试等待上限；产品代码侧同时优化 RM 批量查询。
19. Electron E2E 的概览页标题仍期望旧文案“概览”，实际 UI 为“系统体检”：修正脚本选择器。
20. 旧测试夹具问题：只读计划任务测试误用受保护的 BitLocker 系统任务、回收站孤立项测试未标记 `$I` 存在、清理 preflight 测试漏传完整列表等，按真实契约修正夹具。

## 4. 验证结果

### 4.1 全量自动化

| 命令 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `pnpm typecheck:ui` | 通过 |
| `pnpm test` | **122/122 文件通过，1074 通过 / 5 跳过 / 0 失败** |
| `pnpm test:windows` | **8/8 文件通过，93 通过 / 5 跳过** |
| `pnpm build` | 通过（UI + Electron 主进程/preload；本机无原生 Addon，构建脚本已明确告警） |
| `pnpm docs:check` | 通过（12 插件 / 38 任务 / 81 RPC / 122 文件 / 1074 用例 / 395 规则） |
| `pnpm ui:layout:check` | 通过（9 个页面） |
| `pnpm product:baseline:check` | 通过（12 个插件包版本一致） |

### 4.2 Electron UI E2E

`node scripts/e2e-ui.mjs` 通过：

- 7 个页面渲染正常：系统体检、扫描与清理、插件、AI 插件工坊、AI 清理顾问、历史与隔离区、设置；
- 侧边栏折叠/展开、搜索、快捷键、主题切换正常；
- 真实扫描完成，结果页、分组/明细切换、详情抽屉、错误详情正常；
- 无 JS 异常 / console.error。

证据：`docs/screenshots/ui-*.png`、`docs/verification/evidence/round47/electron-e2e.log`。

### 4.3 真实 RPC 实机验证（隔离数据目录，非管理员）

`16/16` 通过：

- 启动：v0.6.15，web 外壳，`bootMs=349`，数据目录隔离，`elevated=false`；
- 加载：38 任务、12 插件（8 启用）、31 个规则任务；
- 非管理员 startup 扫描：5 项、0 错误、5 项 `requiresAdmin`、9 声明根/8 扫描根、completeness=partial；
- 全任务扫描：482 项、6,521,964,327 bytes、43 条权限/IO 错误、8.9s、38 任务、325 声明根/84 扫描根/6 不可访问/23 未完成，未崩溃；
- 临时目录 fixture：`rule:system_temp` 命中 → 清理 1 项并隔离 → 隔离记录存在 → 恢复 1 项且内容一致；
- 清理报告 `mode=quarantine`，审计报告、历史、历史会话、恢复列表、撤销状态、隔离统计均可读取。

证据：`docs/verification/evidence/round47/rmtest-round47.json`、`web-ui-overview-final.png`、`native-status.json`。

## 5. 已知限制与未覆盖项

- **原生 Windows 句柄删除未在本机编译/验证**：未安装 MSVC Build Tools；`windowsNativeFsStatus()` 返回 `available:false / native-addon-unavailable`，5 个原生句柄/硬链接/独占句柄/junction 用例按设计跳过。UI/测试均如实显示，不宣称已通过。
- **管理员路径未验证**：当前会话为非管理员；提权后的启动项/系统目录/注册表 HKLM 行为未在本轮执行，相关 `requiresAdmin` 标记与既有测试保留。
- **未重复真实 AI 模型联调**：本轮未提供真实 API Key；AI 相关逻辑由 mock/单元测试覆盖，未声称真实模型/真实网络已验证。
- 扫描覆盖是插件自报证据，内核交叉核验结构与任务状态，但不构成全盘文件系统穷尽证明；非管理员的 43 条错误属于权限拒绝范围，需在管理员上下文单独复核。
- 源码包版本仍为 `0.6.15`；本轮未做版本号变更或发布，不把候选包当作已发布 0.6.16/0.6.17。

## 6. 本机版本处理

- 新源码/安装目录：`candidate-round47/CordClean-main`。
- 已删除旧版本目录/归档：`CordClean-v0.6.15`、`CordClean-v0.6.15.zip`、`CordClean-v0.6.16.zip`、`rmtest-2026-12-12`、`rmtest-2026-11-30`。
- 新候选 zip 保留在 `CordClean-round47-windows-integration-candidate.zip`，便于复核。
