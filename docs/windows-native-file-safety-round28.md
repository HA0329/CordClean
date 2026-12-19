# 第二十八轮：Windows 原生文件句柄安全层

## 本轮目标

为 Windows 普通文件永久删除增加可选原生句柄路径，降低 TypeScript `lstat(path)` 后再 `unlink(path)` 的路径替换竞态。此实现不是完整目录安全方案，也不覆盖回收站、隔离区和数据库压缩。

## 实现

- `packages/utils/native/windows-fs/windows_fs.cc`：Node-API 原生模块源码。
- `binding.gyp`：node-gyp 构建定义。
- `packages/utils/src/windows-native-fs.ts`：可选加载适配层；模块缺失时明确返回 unavailable。
- `ExecutorService.runOne()`：仅在 Windows、普通文件、`mode=delete`、`action=delete` 时尝试句柄删除。
- 原生调用一旦开始并返回失败，执行器不会退回路径删除；只有原生模块缺失时才沿用现有 Node 路径实现。

## 原生操作策略

1. `CreateFileW` 使用 `FILE_FLAG_OPEN_REPARSE_POINT`，不跟随重解析点。
2. 只允许普通文件，拒绝 reparse point 和目录。
3. 请求 `DELETE | FILE_READ_ATTRIBUTES`，共享模式仅 `FILE_SHARE_READ`，尽量阻止后续写入/删除/重命名打开。
4. 比较签发票据中的卷序列号、64 位文件索引、size 与 last-write timestamp；文件 ID 使用 BigInt 十进制字符串传递。
5. 从卷根目录逐层打开父目录句柄，拒绝重解析点，并在删除前复核父目录链身份；句柄在操作结束前保持打开。
6. 使用 `SetFileInformationByHandle(FileDispositionInfo)` 对已核验的文件句柄标记删除，关闭句柄后由文件系统完成删除。

## 构建

仅在 Windows x64 开发机，安装 Python、Visual Studio C++ Build Tools 后，在仓库根目录按目标运行时 ABI 构建。Vitest/Node 测试先用默认 Node ABI 构建；Electron 桌面发布必须使用锁文件中的 Electron 38.8.6 ABI 构建：

```powershell
pnpm dlx node-gyp rebuild --directory packages/utils/native/windows-fs --target=38.8.6 --dist-url=https://electronjs.org/headers
```

产物应为：`packages/utils/native/windows-fs/build/Release/cordclean_windows_fs.node`。Electron 使用不同 ABI 时，必须针对 Electron 目标 ABI 重新构建；不能把普通 Node ABI 二进制直接视为 Electron 可用。桌面构建脚本会把已构建的 Electron ABI 模块复制到 `apps/desktop/dist/native/windows-fs/`，主进程适配器会从该目录加载。CI 先构建 Node ABI 并执行原生集成测试，再重建 Electron ABI 并验证桌面产物。

## 安全边界

- 本轮未在当前 Linux 环境编译或运行 Windows C++ 模块。
- Node `Stats` 的 size/mtime 与 Win32 文件信息比较不是完整的 128 位文件 ID 校验；它是句柄锁定下的票据属性复核。
- 共享模式无法撤销已存在且允许写入的句柄；若该类句柄仍能写入，文件内容可能在比较后变化。执行前 Restart Manager 与 Node 复核仍然保留，但不是内核级强制冻结。
- 不支持目录、回收站、隔离移动、硬链接全链路核验、网络文件系统保证。
- 原生模块不存在时继续使用既有 Node 路径删除，行为与旧版本一致；诊断接口会报告 native capability unavailable。生产发布若要求句柄级删除，必须把正确 ABI 的 `.node` 文件纳入安装包并进行 Windows 实机测试。
- 本模块不提供沙箱，不约束 Cordis 插件的直接 Node 文件系统访问。

## 验证

当前轮次可执行跨平台 TypeScript 语法检查与非 Windows adapter smoke test。Windows 原生编译、竞态注入、杀毒软件/索引器/文件占用兼容性测试需在 Windows CI 与实机完成。


## 第二十九轮补充：精确文件 ID 与父目录链

- 原生删除接口现在要求卷序列号和 64 位文件索引；TypeScript 使用 `lstat(..., { bigint: true })` 取得十进制字符串，避免 64 位 ID 经 IEEE-754 number 丢失精度。
- 原生层打开从卷根目录到目标父目录的目录句柄，拒绝重解析点祖先，并在执行删除前再次打开父目录链核对卷序列号和文件索引。句柄在删除操作结束前保持打开。
- 当前实现明确只支持盘符绝对路径；UNC、无法安全打开的父目录及重解析点路径一律保守拒绝。
- CI 在 Windows runner 上通过 node-gyp 编译原生模块；Windows 专项测试覆盖文件 ID 匹配删除和文件 ID 不匹配时保留目标。
- 这仍不是基于 `NtCreateFile(RootDirectory=...)` 的真正句柄相对路径解析；祖先句柄链检查仍存在 Win32 路径解析语义边界，后续应进一步评估原生句柄相对打开方案。


## 第二十九轮后的第二十八轮补充与第三十轮能力收敛

原生模块 API v1 现在公开 `getCapabilities()`，由宿主读取真实模块能力，而不是仅根据文件存在与否推断能力。能力包括文件 ID 检查、父目录链复核、硬链接策略、目录删除和 UNC 支持范围。

对于 `nNumberOfLinks !== 1` 的普通文件，原生永久删除返回 `hardlink-refused`，不执行删除。该策略是保守保护：硬链接共享同一文件对象，不能将其当作普通独占文件处理。

Electron 构建时若本次未生成原生模块，会清除输出目录中可能残留的旧 `.node` 文件，避免把上一次构建产物误认为本次可用能力。原生模块存在但 API 不兼容时，适配层返回拒绝结果，不允许静默降级为路径删除。
