# 第四十七轮：Windows 扫描安全集成测试

## 目标与边界

本轮为 Windows/NTFS 专属行为建立独立测试门禁，重点验证扫描可观测性和原生删除保护。测试不得修改用户的真实计划任务或注册表数据；需要权限变更的 ACL 用例只在系统临时目录内创建拒绝规则，并在 `finally` 中移除。

## 测试覆盖

- `tests/windows-platform-integration.test.ts`
  - `whoami /user` 输出中的 Windows SID；
  - PowerShell UTF-8 中文输出；
  - `schtasks /Query` 只读查询；
  - `probeRegistryProblems({ includeHklm: false })` 不枚举 HKLM 根；
  - 临时目录 ACL 拒绝访问后，原始 `readdir`、公共 `walk()` 与 `folderSize()` 均能暴露权限错误，且测试文件在撤销 ACL 后仍存在。
- `tests/windows-native-fs.test.ts`
  - 原生文件句柄删除、文件身份不匹配、真实独占句柄占用、NTFS junction 父链拒绝和多硬链接拒绝。
- `tests/scheduler.test.ts`
  - 自动清理授权指纹、扫描不完整时阻断，以及执行结果回归。

非 Windows 平台会跳过依赖 Windows API、注册表、ACL 和 NTFS 的用例；这不等于 Windows 行为已验证。CI 的 `windows-latest` 作业才是这些用例的目标执行环境。

## 命令与 CI

本地运行：

```bash
pnpm test:windows
```

CI 在 UI 构建、项目事实、文档检查和类型检查之后，先执行 `pnpm test:windows` 专项门禁，再执行全量 Vitest。专项门禁失败时可先定位 Windows 平台安全回归，再查看全量测试结果。

## 验证状态

源码包创建时尚未执行 Windows 实机测试。当前执行环境未安装项目依赖（无 `node_modules`，且 pnpm 不可用），因此不能在此环境声称 Vitest、完整类型检查或 Electron 原生 ABI 构建通过。必须以 Windows CI 的实际结果作为平台集成验证证据。

## 已知边界

- ACL 用例需要当前 Windows runner 允许对临时目录调用 `icacls`；如果 runner 策略限制 ACL 修改，应视为环境前置失败，不得将其误判为扫描器通过。
- `whoami`、PowerShell、`schtasks` 和注册表探测依赖 runner 的系统组件。
- Windows CI 通过不构成对所有 NTFS 文件系统配置、第三方过滤驱动、网络卷或企业策略组合的穷尽证明。
- 原生扩展必须分别构建 Node 测试 ABI 与 Electron ABI；两者不能互相替代。
