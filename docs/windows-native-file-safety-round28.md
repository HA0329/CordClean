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
4. 在已打开句柄上比较签发票据中的 size 与 last-write timestamp。
5. 使用 `SetFileInformationByHandle(FileDispositionInfo)` 对该句柄标记删除，关闭句柄后由文件系统完成删除。

## 构建

仅在 Windows x64 开发机，安装匹配 Node/Electron ABI 的 Node.js 开发头文件、Python、Visual Studio C++ Build Tools 和 node-gyp 后，在仓库根目录执行：

```powershell
npx node-gyp rebuild --directory packages/utils/native/windows-fs
```

产物应为：`packages/utils/native/windows-fs/build/Release/cordclean_windows_fs.node`。Electron 使用不同 ABI 时，必须针对 Electron 目标 ABI 重新构建；不能把普通 Node ABI 二进制直接视为 Electron 可用。

## 安全边界

- 本轮未在当前 Linux 环境编译或运行 Windows C++ 模块。
- Node `Stats` 的 size/mtime 与 Win32 文件信息比较不是完整的 128 位文件 ID 校验；它是句柄锁定下的票据属性复核。
- 共享模式无法撤销已存在且允许写入的句柄；若该类句柄仍能写入，文件内容可能在比较后变化。执行前 Restart Manager 与 Node 复核仍然保留，但不是内核级强制冻结。
- 不支持目录、回收站、隔离移动、硬链接全链路核验、网络文件系统保证。
- 原生模块不存在时继续使用既有 Node 路径删除，行为与旧版本一致；诊断接口会报告 native capability unavailable。生产发布若要求句柄级删除，必须把正确 ABI 的 `.node` 文件纳入安装包并进行 Windows 实机测试。
- 本模块不提供沙箱，不约束 Cordis 插件的直接 Node 文件系统访问。

## 验证

当前轮次可执行跨平台 TypeScript 语法检查与非 Windows adapter smoke test。Windows 原生编译、竞态注入、杀毒软件/索引器/文件占用兼容性测试需在 Windows CI 与实机完成。
