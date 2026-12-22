# CordClean v0.36.1 验证记录：Windows 一键启动构建 `Access is denied` 修复

> 日期：2026-12-22 · 版本：v0.36.1 · 范围：Windows 工作区 Low 完整性导致 esbuild 临时文件清理拒绝；环境修复 + 构建包装器 + 启动器弃用警告清理。
> 环境：Windows 11 · Node.js v24.24.0 · pnpm 12.14.0 · Vite 7.3.7（esbuild 0.28.2）· Electron 38.8.6。测试会话：当前 DSH 工具 shell 令牌 `0x3000`（High）；`explorer.exe`（PID 6340）令牌 `0x2000`（Medium），用其令牌启动子进程模拟普通双击。

## 1. 定位证据

| 项目 | 观察 |
| --- | --- |
| 工作区根 | `icacls` 末行 `Mandatory Label\Low Mandatory Level:(OI)(CI)(NW)` |
| 继承到依赖 | `node_modules/.pnpm/esbuild@0.28.2/.../@esbuild/win32-x64/esbuild.exe`、`esbuild@0.25.12`、`node_modules/.pnpm/electron@38.8.6/.../electron.exe`、DLL、`rollup.win32-x64-*.node` 均为 `Mandatory Label\Low Mandatory Level:(I)(NW)` |
| 失败特征 | Vite 已完成 `✓ 1780 modules transformed`，随后 `[vite:esbuild-transpile] remove ...\Temp\esbuild-<64hex>: Access is denied`，`esbuild@0.28.2/lib/main.js:1001` |
| 残留文件 | 失败后系统 `%TEMP%` 内有 `esbuild-6aa2c2e6...`（3,414,116 字节）；Manual remove 成功（当前 High 会话） |
| 代码机制 | esbuild JS 对 `input.length > 1 MiB` 的 transform 走 `fs.writeFile` 临时文件（`lib/main.js:1057–1059`）；Large transform 才触发，故不是每次构建都出现 |

### 受控复现（Medium 令牌 + 工作区 Low + esbuild Low）

1. 将工作区根与 `esbuild@0.28.2/esbuild.exe` 临时设置为 Low；以 Explorer 的 Medium 令牌执行修复前的 `pnpm --filter @cordclean/ui build`（直接 Vite，临时文件落系统 `%TEMP%`）。
2. 结果：`child exit=1`，与原日志完全一致：

```text
✓ 1780 modules transformed.
✗ Build failed in 6.64s
error during build:
[vite:esbuild-transpile] remove C:\Users\ADMINI~1.DES\AppData\Local\Temp\esbuild-6aa2c2e688e9bfc3bb8990c2c02d19a8e2fe4ffd838ec0a52f199f12c84e37bb: Access is denied.
```

- 日志：`.run/v0361-repro-medium-low.log`
- 残留临时文件 1 个 / 3,414,116 字节，随后清理。
- 对照组：仅 esbuild 为 Low、从 High 工具 shell 启动时，子进程令牌仍为 High，构建 exit 0；印证是“工作区标签 + 普通权限令牌”共同触发，而不是源码问题。

### 修复工作区标签后

- 执行 `icacls <工作区根> /setintegritylevel "(OI)(CI)M"`。
- `icacls <工作区根> /T /C /Q` 全树扫描：修复后即时 **104,135 个对象均为 `Medium Mandatory Level`**、`Low/Untrusted` 0 条；提交前含新增/重建产物再次复核 **104,268 个对象均为 Medium、0 个 Low**（`.run/v0361-integrity-final-summary.txt`）。
- 手动清理残留临时文件后重跑 `pnpm build:ui`：exit 0，Vite 1780 modules，6.86 s，产物哈希 `index-DTu1g3wD.js` / `index-BwIrUonb.css` 与修复前一致，确认未改 UI 逻辑。

## 2. 修复后的 Low 完整性回归

在临时把工作区根、`esbuild@0.28.2` 及 `.run/build-tmp` 标为 Low 后，用 Explorer Medium 令牌执行新的 `pnpm build:ui`（`.run/v0361-low-il-wrapper-success.log`）：

```text
$ tsx scripts/build-ui.ts
[build:ui] 工作区内临时目录：.run\build-tmp
vite v7.3.7 building client environment for production...
✓ 1780 modules transformed.
✓ built in 6.83s
child exit=0
root label restored: Mandatory Label\Medium Mandatory Level:(OI)(CI)(NW)
esbuild label restored: Mandatory Label\Medium Mandatory Level:(NW)
global temp leftover esbuild files=0
project tmp leftover esbuild files=0
```

测试后已恢复工作区根与 esbuild 为 Medium。

## 3. 启动器与真实启动

- **可见路径**（Explorer Medium 令牌运行 `node scripts/launch.mjs desktop`，输出 `.run/v0361-launcher-visible.log`）：
  - 输出完整启动横幅、`[1/3] Node.js v24.24.0 OK`、`[2/3] pnpm 就绪 OK`、`[3/3] 依赖已就绪，跳过 pnpm install`、`[build:ui] 工作区内临时目录：.run\build-tmp`、Vite `✓ built`、desktop main 2.5 MB；窗口约 9 秒后出现，标题 `CordClean · 扫描与清理`。
  - `Select-String -Pattern 'DeprecationWarning|DEP0190'` → **0**。
  - 通过 `node scripts/stop.mjs` 关闭后窗口消失、`.run/cordclean.pid` 清理。
- **实际一键脚本**（Explorer Medium 令牌执行 `4-启动桌面版-后台运行.bat`，在 cmd 中把 `CORDCLEAN_DATA` 指向隔离目录 `%TEMP%\cc-v0361-launch-data`）：`child exit=0`；隔离目录生成 `config.json`/`logs`/`quarantine`，`.run/launch.log` 记录完整 UI 构建（约 6.8 s）、desktop 打包与“CordClean 内核启动完成，用时 755 ms，已加载 38 个清理任务”；`Get-Process electron` 中窗口标题 `CordClean · 扫描与清理`，约 11 秒出现。
- **关闭脚本**：Explorer Medium 令牌执行 `7-关闭CordClean.bat`，Electron 窗口与进程树关闭、`.run/cordclean.pid` 删除；脚本末尾 `pause` 为人工双击设计，自动验证在确认关闭后结束该暂停进程。

## 4. 代码与测试

新增/修改：

- `scripts/ui-build-env.ts`：`prepareUiBuildEnv(root, baseEnv)`（创建 `.run/build-tmp`，覆盖 `TEMP/TMP/TMPDIR`，保留其它 env，不修改传入对象）。
- `scripts/build-ui.ts`：根 `build:ui` 入口（`tsx`，直接 spawn Vite CLI，只向 Vite 子进程传项目内临时目录 env）。
- `scripts/launch.mjs`：统一 `ComSpec /d /s /c` 单字符串（POSIX `/bin/sh -c`）；去除 `shell: true` + args 的 DEP0190。
- `package.json`：`"build:ui": "tsx scripts/build-ui.ts"`，版本 0.36.1。
- `scripts/e2e-ui.mjs`：清理挂起偏好后 `Page.reload` 再等待挂载，修复本机历史侧边栏分组全折叠时测试误报。
- `tests/ui-build-env.test.ts`（3）：环境覆盖、幂等、根脚本接线。
- 版本/事实派生：`pnpm version:bump 0.36.1`（facts 160 文件 / 1300 用例、SDK 重新生成、12 worker 重建、docs:sync 16 文档/115 处标记）。

最终门禁结果：

| 命令 | 结果 | 证据 |
| --- | --- | --- |
| `pnpm exec vitest run tests/ui-build-env.test.ts` | 1 文件 / 3 用例通过 | 本次会话输出 |
| `pnpm typecheck` | exit 0 | `.run/v0361-typecheck.log` |
| `pnpm typecheck:ui` | exit 0 | `.run/v0361-typecheck-ui.log` |
| `pnpm test` （含 pretest `pnpm build:ui`） | **159 文件通过；1291 passed / 5 skipped（1296 executed）** | `.run/v0361-full-test.log` |
| `pnpm verify:checks` | 通过 | `.run/v0361-verify-checks.log` |
| `pnpm build` | 通过（UI 1780 modules + desktop 产物） | `.run/v0361-build.log` |
| `node scripts/e2e-ui.mjs` | 通过（7 页，无 JS 异常；修复偏好隔离后复跑） | `.run/v0361-e2e-ui.log` |

facts：**160 个测试文件 / 1300 用例**（含全量排除的 `sdk-generator` 1 文件 4 用例）；13 插件 / 9 默认启用 / 38 任务 / 84 RPC / 395 规则；SDK 4 文件 / 24 用例通过。

E2E 备注：首两次运行在“IPC 通道可用：true / 侧边栏：（空）/ 缺少区域：overview”处失败。只读检查发现 `%APPDATA%\Electron\Local Storage` 中历史偏好为 `cordclean.nav.collapsed=1`、`cordclean.nav.groups` 六个分组全为 `false`；e2e 原本在 Vue 挂载后才 `removeItem`，既不更新已初始化的响应式状态，也没有重新加载。改为清理后 `Page.reload` 并等待 `.sidebar .nav` 重新挂载，第三次运行完整通过（7 页/扫描全链路/插件/退出框/侧边栏折叠搜索/快捷键）。该问题属于 E2E 对本机 Electron 共享 profile 的依赖，与本次源码构建修复无关；e2e 运行产生的截图改动不进入提交，保留原先干净截图。

## 5. 结论

- 原报错已稳定复现并修复；普通环境与再次 Low 标签的模拟环境均可完成 `pnpm build:ui`，实际双击/Medium 令牌启动可打开桌面窗口，且不再打印 DEP0190。
- 改动不触及清理/权限/RPC/插件/UI 逻辑；清理与业务安全链保持原有测试覆盖。
- 已知环境注意：若 DSH 以后再次以 `workspace-write` 打开该目录并重新打 Low 标签，UI 构建仍可成功，但 Electron 的其它写盘行为可能需要把工作区标签再次设为 Medium；步骤见发布说明。
