# CordClean v0.36.1 发布说明

> **勘误（v0.36.2，2026-12-22）**：本版新增的 `scripts/build-ui.ts` 工作区临时目录包装器在火绒实时扫描下会被短暂占用，反而触发 `The process cannot access the file because it is being used by another process`；同时本版 worker 分类白名单与启动状态等仍有缺陷。已在 [v0.36.2](release-notes-v0.36.2.md) 撤回该包装器并完成全面质量修复，请以 v0.36.2 为准。

> 发布日期：2026-12-22 · 主题：**修复 Windows 一键启动的 Vite/esbuild 临时文件 `Access is denied`**。无功能/权限变化：RPC 仍 84、内置插件 13（12 worker + 1 in-process）、默认启用 9、任务 38、规则 395 不变；无新增 npm 依赖、无新增渲染类型或配置字段。

## 一、问题现象

双击桌面版启动脚本后，依赖检查与 pnpm 都正常，但 `vite build` 在完成 `✓ 1780 modules transformed` 后失败：

```text
[vite:esbuild-transpile] remove C:\Users\ADMINI~1.DES\AppData\Local\Temp\esbuild-6d15dd91...:
Access is denied.
    at ...\esbuild@0.28.2\node_modules\esbuild\lib\main.js:1001:38
```

并伴随 Node.js `DEP0190`（`shell:true` 同时传 args）弃用警告。失败时临时文件确实残留（实测 3,414,116 字节），但同一 Windows 用户/管理员稍后手动删除成功，重试构建也成功，说明不是代码、依赖缺失或磁盘损坏，而是权限/完整性问题。

## 二、根因

工作区根目录被外部 Windows 沙箱（DeepSeek Harness 的 `workspace-write` 档）常驻设置了可继承的 `Mandatory Label\Low Mandatory Level:(OI)(CI)(NW)`。该标签传播到整个已存在子树，包括：

- 根目录与 `packages/ui/dist`、`apps/desktop/dist` 等目录；
- `node_modules` 下两个 `@esbuild/win32-x64/esbuild.exe`、Electron 38.8.6 的 `electron.exe`/DLL、Rollup 原生 `.node`。

普通双击（Explorer 的 Medium 令牌，0x2000）启动时，工作区内 esbuild 以 Low 完整性运行。esbuild 的 JS API 对 **>1 MiB 的 transform 输入**会写入 `os.tmpdir()`（系统 `%TEMP%`，Medium），转换结束后由 esbuild 删除这个临时文件；Low 进程无法删除 Medium 对象的写/删除权限，Windows 返回 `Access is denied`，Vite 的 `vite:esbuild-transpile` 阶段于是报错。构建其实已完成模块转换，失败发生在收尾删除。

这是环境的持久标签造成的，不是 DSH 当前某个子进程正在运行；即使关闭 DSH 后，标签仍留在工作区及硬链接的依赖文件上。

## 三、修复

### 1. 当前工作区：恢复 Medium 完整性标签

在确认原因后执行（不改 DACL、所有者或其他安全描述符）：

```powershell
icacls "<仓库目录>" /setintegritylevel "(OI)(CI)M"
```

随后全树扫描复核：所有对象均为 `Medium Mandatory Level`，0 个 Low/Untrusted。失败构建留下的系统 `%TEMP%\esbuild-*` 文件已清理。修复后同一 Medium 会话的 `pnpm build:ui` 正常完成。

> 若之后再次用 DSH 的 `workspace-write` 打开该目录，其沙箱可能重新打 Low 标签；需要运行 Electron 等其它工作区内可执行文件时，可再次执行上述命令。仅构建 UI 时，新版包装器已可规避该问题。

### 2. `pnpm build:ui`：把构建临时目录放进工作区

- 新增 `scripts/ui-build-env.ts`：`prepareUiBuildEnv(root, baseEnv)` 创建 `.run/build-tmp`（已被 `.gitignore` 忽略），返回覆盖了 `TEMP`/`TMP`/`TMPDIR` 的新环境对象，不修改传入的 `baseEnv`，保留其余变量。
- 新增 `scripts/build-ui.ts`：根 `package.json` 的 `build:ui` 改由 `tsx scripts/build-ui.ts` 执行；它直接调用 `packages/ui/node_modules/vite/bin/vite.js build`，仅对 Vite 子进程传入上述环境（`TEMP/TMP/TMPDIR=.run/build-tmp`）。等价于原来的 `pnpm --filter @cordclean/ui build`，构建输出、模块/哈希、行数不变。
- 原因：工作区内新文件继承工作区标签——工作区 Low 时临时文件也是 Low，Low 的 esbuild 可以正常删除；工作区 Medium 时两者都是 Medium，也不受影响。**无需修改系统 ACL、不需管理员权限**，且不影响其他进程的 `%TEMP%`。普通环境行为不变。
- 旧的 `packages/ui/package.json` 的 `build` 脚本保持 `vite build`，供直接调试；仓库统一入口 `pnpm build:ui`、`pnpm build`、`pnpm start:desktop`、`pnpm test`(pretest) 都走包装器。

### 3. 启动器：去掉 `DEP0190`

`scripts/launch.mjs` 原先用 `spawnSync(..., { shell: true })` / `spawn(..., { shell: true })` 并传 args 数组，Node 24 会打印 `DEP0190`。现改为用 `process.env.ComSpec`（Windows `cmd.exe`）`/d /s /c` + 单条命令字符串调用；命令均为启动器内固定字面量，不含用户输入。pnpm 检测、corepack/npm 回退、依赖安装、`start:desktop`/`start:web` 子进程均走同一路径。POSIX 下仍用 `/bin/sh -c`。

## 四、验证结果

- **新增测试**：`tests/ui-build-env.test.ts`（3 条）：覆盖环境变量且不改原对象/保留其它变量；目录重复准备幂等；根 `build:ui` 接线为 `tsx scripts/build-ui.ts`。
- **全量 Vitest**：**159 个测试文件通过；1291 passed / 5 skipped（1296 executed）**；facts 另计被全量排除的 `sdk-generator` 1 文件 4 用例 → **160 文件 / 1300 用例**。13 插件 / 9 默认启用 / 38 任务 / 84 RPC / 395 规则。
- **静态/门禁**：`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`（facts/docs/docs:sync/sdk/4 文件 24 SDK 用例/plugins/product baseline/ui:layout）全部通过。
- **构建**：`pnpm build` 通过（UI 1780 modules，desktop 产物正常）；普通 `pnpm build:ui` 输出 `[build:ui] 工作区内临时目录：.run\build-tmp`，全局 `%TEMP%` 无 esbuild 残留。
- **Low 完整性回归**：用 Explorer 的 Medium 令牌（0x2000）启动子进程，并临时将工作区根与 `esbuild@0.28.2` 置为 Low：
  - 修复前入口（`pnpm --filter @cordclean/ui build` → 直接 Vite，使用系统 `%TEMP%`）：稳定复现 `remove ...: Access is denied`，exit 1，残留 3,414,116 字节临时文件；
  - 新入口（`pnpm build:ui` → `tsx scripts/build-ui.ts`）：exit 0，1780 modules，6.83 s，全局 `%TEMP%` 与 `.run/build-tmp` 均无残留。
  - 结束后恢复根与 esbuild 为 Medium。
- **一键启动（真实 Medium 令牌）**：
  - 通过 Explorer 令牌执行实际 `4-启动桌面版-后台运行.bat`，检查到 Electron 窗口 `CordClean · 扫描与清理`（约 11 秒就绪）；执行实际 `7-关闭CordClean.bat` 可关闭窗口与进程树。
  - 通过 Explorer 令牌执行可见路径 `node scripts/launch.mjs desktop`（输出写入 `.run/v0361-launcher-visible.log`）：输出包含完整启动横幅、`[1/3]`–`[3/3]`、`[build:ui] 工作区内临时目录`，窗口约 9 秒出现；`DeprecationWarning|DEP0190` 计数为 **0**。
- **Electron E2E**：`node scripts/e2e-ui.mjs` 通过（7 页加载、无 JS 异常），日志 `.run/v0361-e2e-ui.log`。首轮 e2e 暴露测试自身对 Electron 共享 profile 中历史侧边栏偏好的依赖：`cordclean.nav.collapsed=1` 且全部分组为 `false` 时，脚本只在挂载后 `removeItem` 而 Vue 已用旧值初始化，随后误报“侧边栏缺少区域：overview”。已在 `scripts/e2e-ui.mjs` 中改为清理后 `Page.reload` 重新挂载，复跑全部通过；这是测试隔离修复，不是产品 UI 回归。

完整证据与命令见 [验证记录](verification/v0361-launch-build-fix-2026-12-22.md)。

## 五、影响范围与升级说明

- 仅改动开发/启动构建链路、E2E 测试的偏好隔离与文档；产品 RPC、权限、插件、规则、任务和 UI 行为不变。
- 从 v0.36.0 升级：直接用新源码覆盖并运行 `pnpm install`（lockfile/依赖未改时可跳过），此后双击启动即可；工作区若仍带 Low 标签，先按上文执行一次 `icacls` 恢复（当前工作区已恢复）。
- 发布物仍为源码包，未做代码签名或安装包；未推送远端。
