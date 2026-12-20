# OS 级隔离生产运行时（v0.29.0）

> 状态：**已生产接入**——Windows 上外部 v2 `cleaner` / `widget` / `active` 插件默认在 **os-sandbox** 独立受限子进程中运行。v0.29.0 参照 DeepSeek Harness 的 `dsh-sandbox-windows-acl` / `dsh-win32-process` 成熟实现，加固 **写/删边界 + Job 资源/回收边界**：补上 `FILE_DELETE_CHILD` 环境性删除拒绝，并改为先挂起创建、进入 Job 后再恢复线程。**与 DSH Windows ACL 沙箱一致，它不是完整 OS 沙箱：读、网络、Node 子进程未隔离**；不替代签名/来源信任。v0.20.0 的可行性 spike 见 [os-isolation-spike.md](os-isolation-spike.md)。

## 1. 生效范围

| 插件类型 | 运行时 | OS 隔离？ |
| --- | --- | --- |
| 外部 v2 `cleaner` / `widget` / `active`（Windows） | **os-sandbox**：`os-sandbox-launcher.exe` → 受限令牌子进程（Node/Electron-as-Node） | ✅ 写/删边界 + Job 回收（含 DSH `FILE_DELETE_CHILD` 拒绝）；❌ 读/网络/子进程未隔离 |
| 同上，helper 不可用 / `CORDCLEAN_OS_SANDBOX=off` / 非 Windows | `worker_threads`（回退） | ❌ 非 OS 沙箱（runtime 字段为 `worker`） |
| 12 个可信内置 worker（A4+B4+C4） | `worker_threads` | ❌ 非 OS 沙箱（受信内置代码） |
| `desktop` / `integration` 外部包、旧式单文件 native | 宿主进程内 | ❌ 受信路径，完整 Node/Cordis 权限 |
| legacy worker 插件 | worker 线程 + JS 层能力守卫 | ❌ 线程内 JS 包装，非 OS 沙箱 |

只有 **外部 v2 `cleaner/widget/active`** 进入 os-sandbox；外部 cleaner 仍只支持 `scan` 候选，宿主清理引擎是唯一删除入口。可信内置、AI 插件、desktop/integration 不走此路径。

## 2. 策略与开关

每次启用外部 v2 插件时解析（`resolveOsSandboxPolicy()`）：

| `CORDCLEAN_OS_SANDBOX` | 行为 |
| --- | --- |
| 未设置（Windows 默认） | `auto`：helper 可用则 os-sandbox；helper 不存在/启动失败则记录警告并回退 `worker_threads` |
| `auto` | 同上 |
| `required` / `1` / `on` / `true` | 必须 os-sandbox；helper 缺失或启动失败 → 该插件启用失败（fail-closed，不回退 worker） |
| `off` / `0` / `false` / `disabled` | 强制 `worker_threads`（兼容/排障） |

- `CORDCLEAN_OS_SANDBOX_HELPER=<exe>`：显式 helper 路径（唯一候选；不存在即视为不可用，不会回退搜索其它路径）。
- 非 Windows 平台：`useSandbox=false`，保持 `worker_threads`（`required` 也会失败）。
- `runtime` 字段通过 `ctx.plugins.list()` / IPC 返回：os-sandbox 为 `os-sandbox`，回退为 `worker`；插件卡片显示“运行时：OS 沙箱（写/删边界）”及残余边界 tooltip。
- AI 工坊运行时测试器接受 `os-sandbox` 或 `worker` 并报告实际 runtime；`limits` 明确不是完整 OS 沙箱。

## 3. 架构

```
宿主进程（PluginManager / NativeWorkerProxy）
  │  createOsSandboxTransport → NativeWorkerProxy.createOnTransport(transport, options)
  │  stdio：换行分隔 v8.serialize base64（child stdin/stdout；stderr 收集诊断）
  ▼
os-sandbox-launcher.exe（C# 生产 helper；scripts/os-sandbox/OsSandboxLauncher.cs）
  │  --acl-grant/--acl-revoke <workDir> <capabilitySid>（ACL 生命周期）
  │  守护运行：CreateRestrictedToken(WRITE_RESTRICTED + restricting SIDs = Everyone + logon SID + 能力 SID)
  │           + Low IL + 令牌默认 DACL 能力 SID
  │           + Job Object(KILL_ON_JOB_CLOSE + 进程内存上限 256MB)
  │           + CreateProcessAsUserW / CreateProcessWithTokenW 以 CREATE_SUSPENDED 创建
  │           + AssignProcessToJobObject 成功后才 ResumeThread
  │           + 继承 stdio；父进程句柄监视 → 宿主死亡即 TerminateJobObject
  ▼
Node/Electron-as-Node 子进程（受限令牌 + Low IL）
  │  dataDir/os-sandbox/<safe-id>-<hash>/runtime/child-runtime.cjs（宿主写入的通用 worker 运行时 bootstrap）
  │  workerData 来自 runtime/worker-data.bin（v8.serialize），与 worker_threads 共用同一份 NativeWorker 脚本
  │  cwd = .../work；TEMP/TMP = .../work/temp；白名单环境变量（不含 API Key/Token/NODE_OPTIONS 等）
  └─ 外部 v2 插件代码（cleaner/widget/active）
```

### 3.1 协议与 worker 语义对齐

- `NATIVE_WORKER_RUNTIME_SCRIPT`（`packages/core/src/domains/kernel/native-worker-proxy.ts`）同一份运行时用于 `worker_threads` 与 os-sandbox：bootstrap 把 stdin/stdout 适配为 `parentPort`（`postMessage`/`on('message')`）。
- 插件 `console.log` / 直接写 stdout 被重定向到 stderr，不会污染 v8 行协议；stderr 环形缓冲用于崩溃诊断。
- `NativeWorkerProxy.createOnTransport()` 复用 init/task/UI/scan/事件/服务/生命周期协议；`ctx.cleaner.define`、`ctx.ui`、`ctx.pathPolicy` 等外部 v2 服务与 worker 完全相同；宿主仍是唯一删除入口。
- 支持取消（`scan-cancel` 等）、超时、崩溃 fatal、`dispose`、重载；`settings-changed`、`run-resolver`/`run-command` 等所有消息走同一传输。

### 3.2 每插件沙箱目录与 ACL 生命周期（DSH 式加固）

`osSandboxLayout(dataDir, pluginId)`：

```
dataDir/os-sandbox/<safe-plugin-id>-<sha1前8位>/
  runtime/child-runtime.cjs     宿主写入，子进程只读（Low IL 不能写 Medium 目录）
  runtime/worker-data.bin       workerData（v8.serialize）
  work/                         唯一被授予写能力的工作目录（能力 SID Modify，ContainerInherit|ObjectInherit）
    temp/                       子进程 TEMP/TMP（沙箱内可写）
```

- 能力 SID：由 `work` 规范路径（小写）SHA-256 派生 `S-1-4-<a>-<b>`（不授予真实账户；每插件工作目录一个）。
- **DSH 式授权（v0.29.0）**：helper `--acl-grant` 先幂等清除旧的该能力 SID 规则与旧的 world `FILE_DELETE_CHILD` 拒绝，再通过一次 `SetAccessControl` 写入：
  1. 能力 SID `Modify` 允许 ACE（`ContainerInherit | ObjectInherit`，传播到已有/新子项）；
  2. **world（Everyone / `S-1-1-0`）对 `FILE_DELETE_CHILD`（`0x40`、icacls 的 `DC`）的显式拒绝 ACE，仅 `ContainerInherit`**。删除文件时 Windows 既可能检查文件自身 `DELETE`，也可能凭父目录 `FILE_DELETE_CHILD` 放行；第二个路径不需要 restricting SID 副署。DSH 的后置拒绝使 **能力 ACE 的 `DELETE` 位成为 `work` 内删除授权的唯一来源**。仅容器继承：`FILE_DELETE_CHILD` 对文件无意义，若继承到文件会破坏 `FullControl` 打开。
  3. 随后宿主 `icacls work /setintegritylevel (OI)(CI)L` 设 Low 标签。两个调用之间尚未创建受限令牌/子进程，不存在可利用的策略窗口。
- **撤销**：helper `--acl-revoke` 只处理 `work` 根上的显式规则，移除该能力 SID 的 ACE 与上面这个 world 拒绝 ACE（继承 ACE 随父目录规则移除而清除）；宿主再 `icacls /setintegritylevel (OI)(CI)M` 恢复 Medium。`SandboxProcessTransport.terminate` 与子进程 `close` 时 best-effort 执行。
- 幂等：重复授权不产生重复 SID/deny 规则；重复撤销不报错。若 helper 在授权中已写入 ACE 而后置的 Low 标签设置失败，宿主会尝试撤销，避免半授权残留。
- 异常残留：若宿主被强杀，helper 监视父进程并终止 Job（`KILL_ON_JOB_CLOSE`）；ACL 可能残留在 `work`（能力 SID 是确定性的，无新令牌携带它前保持惰性）；下次启用时授权幂等覆盖并重新设 Low 标签。无独立 ACL 修复/诊断 CLI（运维仍可手工检查 `icacls dataDir/os-sandbox/.../work`；DSH 的 ACL 诊断技能不随本项目发布）。
- ACL 授予/撤销 helper 仅操作我们自己的 `dataDir/os-sandbox/.../work`，不会对扫描根或用户目录授予写权限（读取不需要 ACL；读未隔离）。

### 3.3 Job、回收与父进程死亡

- helper 为每个插件子进程创建 Job：`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` + `JOB_OBJECT_LIMIT_PROCESS_MEMORY`（默认 256MB；`NativeWorkerProxy` 的 JS heap 限制仍是 192MB）。**v0.29.0：** 子进程以 `CREATE_SUSPENDED` 创建，成功 `AssignProcessToJobObject` 后才 `ResumeThread`（参照 DSH `spawnInheritedJobProcess` 的挂起创建生命周期），消除“创建后尚未入 Job 已经开始执行”的竞态。
- `dispose`/`disable`/卸载：宿主发送 `dispose` 请求 → 子进程清理 effect；超时后 transport 关闭 stdin、终止 helper；helper 的 Job 句柄关闭 → 整个 Job（含后代）被杀；随后宿主撤销 ACL。
- 父进程（宿主）死亡：helper 通过 `OpenProcess(SYNCHRONIZE)` + `WaitForMultipleObjects([child, parent])` 监视；父进程退出 → `TerminateJobObject(job,137)`，避免孤儿；子进程 stdin EOF 也会优雅退出。**该父死 watch 已实现，本轮未单独自动化/手工验收**（本轮验证只覆盖禁用回收、派生后代与 ACL/deny 生命周期）。helper 退出码：子进程退出码；父进程先退出为 137；helper 自身解析/启动错误写 stderr 并返回 111；`auto` 模式下宿主会回退 worker 并记录警告，`required` 模式启用失败。
- 后代进程：Node 子进程仍可创建（不受限），后代继承该受限令牌与 Job；v0.29.0 验收覆盖了插件以 `detached:true, stdio:'ignore'` 派生延迟写入子进程，禁用后该后代未写出 marker（Job 回收生效）。**受限令牌孙进程使用管道 stdio（Node `spawn` 默认 `pipe`）会因 Windows NAMED pipe 的 client 端访问检查失败而 `EPERM`**——这是 DSH 文档记录的已知平台边界，本轮未把 pipe 设计为可用功能；v2 外部插件静态契约本就不允许 `child_process`。

### 3.4 环境最小化

`buildOsSandboxEnv()` 仅传系统/路径类白名单（`SystemRoot`、`WINDIR`、`SystemDrive`、`ComSpec`、`PATH`、`ProgramFiles*`、`APPDATA`、`LOCALAPPDATA`、`USERPROFILE` 等），**不继承** `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / 其它 Key、Token、Secret，也不继承 `NODE_OPTIONS`/`NODE_PATH`；`TEMP`/`TMP` 指向 `work/temp`（受限令牌不会像 AppContainer 一样被系统改写）；Electron 运行时添加 `ELECTRON_RUN_AS_NODE=1`。`workerData.env` 仍是宿主提供的净化快照（外部 v2 不获 AI secretEnv 白名单）。

## 4. 强制了什么、没有强制什么（必须如实）

### ✅ 强制（本机实测/自动化验收）

- **写/删边界**：仅 `work` 目录（含继承子文件）可写/删；outside 目录写/删返回 `EPERM`/`EACCES`，sentinel 保留；
- **DSH `FILE_DELETE_CHILD` 拒绝（v0.29.0）**：`work` 与已有子目录带有 world `(CI)(DENY)(DC)`；文件不继承该拒绝。构造一个文件移除能力 SID 的文件级 ACE 后，沙箱内 `unlink` 无法借父目录权限删除（`EPERM/EACCES`、文件保留）；正常拥有 `DELETE` 的 work 内文件仍可删除；
- **能力 SID ACL**：只给 `work` 授予该插件能力 SID Modify + Low 标签 + world 删除拒绝；重复授权/撤销幂等、撤销后 SID 与 deny 均消失；
- **Job 回收与挂起创建**：kill-on-close、进程内存上限设置；先挂起后入 Job 再恢复；禁用后遗留定时写入不生效；显式派生的分离后代也在 Job 内并被回收；
- **环境最小化**：API Key 不出现在沙箱子进程 env（自动化测试断言）；
- **协议/运行时兼容**：v2 cleaner/widget/active 的 scan/UI/command/config/disable/卸载/错误/cancel 与 worker 语义一致；Electron E2E 的临时 widget 实测 `runtime=os-sandbox`；
- **ACL 生命周期**：per-plugin 能力 SID 授权/撤销/幂等/重复授权不产生重复规则；禁用后 SID 与 deny 规则消失；
- **策略**：`required` 且 helper 缺失 → 启用失败；`auto` 且 helper 缺失 → 回退 worker。

### ❌ 未强制 / 残余边界

- **读未隔离**：子进程可读当前用户可读的任意文件（cleaner 本来就需要读扫描根；已知残余，不是读沙箱）；
- **网络未限制**：可发起网络连接；未做 AppContainer/WFP/代理隔离；
- **Node 子进程可创建**：未禁止子进程创建，后代继承 Job（已测分离后代被回收；管道 stdio 孙进程受上述 Windows NAMED pipe 限制，可能 `EPERM`）；未验证 Job breakaway/句柄继承攻击；
- **cmd.exe 等控制台工具**在受限令牌/Low IL 下可能失败（spike/DSH 已记录；外部 v2 不应依赖子进程）；
- **Everyone 可写对象/硬链接**：硬链接是文件对象别名，而授权 ACE 会传播到同一文件对象的安全描述符，因而同一对象可经外部别名写入；拒绝授权根内全部多链接文件不可行（pnpm 等正常使用硬链接）。Everyone 可写对象、ACL 可写路径、ACL 篡改、被 AppContainer 包 SID 标记的对象等残余未穷尽验收；
- **资源**：仅进程内存上限（已配置，未做超限压力验收）、无 CPU/IO/句柄/Job 总内存/磁盘写配额；
- **父进程死亡 watch**：已实现但本轮未单独自动化/手工验收（见 §3.3）；
- **helper 未签名**（源码随包、由构建脚本编译，运行时无签名校验/更新机制）；OS 隔离不解决发布者信任/签名/插件市场；
- **非 Windows / helper 缺失 / off**：回退 `worker_threads`（非 OS 沙箱），`required` 才 fail-closed；
- **desktop/integration**、旧式 native 仍进程内并拥有完整 Node/Cordis 权限；可信内置 12 worker 仍是 worker_threads；
- **这是 DSH 式“部分强制”——只覆盖写/删 + Job，不是完整 OS 沙箱/绝对安全**；不得把 os-sandbox 描述为“完整 OS 沙箱”。

## 5. 构建与测试

- 编译 helper：`node scripts/build-os-sandbox.mjs` / `pnpm os-sandbox:build` → `apps/desktop/dist/os-sandbox-launcher.exe`（需要 .NET Framework `csc.exe`；非 Windows/无 csc 时跳过并警告；`pnpm build` / `build:desktop` 会自动调用）。
- 测试：`pnpm exec vitest run tests/os-isolation-runtime.test.ts`（7 用例：helper ACL 幂等含 world deny、DSH 环境性删除拒绝、写/删边界+env+协议、Job 回收、挂起后入 Job 的分离后代回收、required fail-closed/auto fallback、cleaner scan/宿主删除）；`tests/os-isolation-spike.test.ts` 保留历史 spike 验收。
- 相关源码：`scripts/os-sandbox/OsSandboxLauncher.cs`、`scripts/build-os-sandbox.mjs`、`packages/core/src/domains/kernel/os-sandbox.ts`、`packages/core/src/domains/kernel/native-worker-proxy.ts`、`packages/core/src/domains/kernel/plugins.ts`、`packages/shared/src/services.ts`（runtime 类型）、`packages/shared/src/project-baseline.ts`（能力标记）、`plugins/ai-workshop` 运行时测试器。
- 验证记录：[os-isolation-production-2026-12-20.md](verification/os-isolation-production-2026-12-20.md)（v0.28.0 首轮）；[os-isolation-dsh-hardening-2026-12-20.md](verification/os-isolation-dsh-hardening-2026-12-20.md)（v0.29.0 本轮）。

## 6. 与 DSH 实现的关系

- 参照 `@deepseek-ai/dsh-sandbox-windows-acl` 与 `@deepseek-ai/dsh-win32-process`（本机安装版源码）：
  - `WRITE_RESTRICTED` 受限令牌，restricting SIDs 包含 Everyone + logon SID + 写能力 SID；Low IL；令牌默认 DACL 能力 SID；
  - 每次授权增加 world `FILE_DELETE_CHILD` 拒绝（ContainerInherit，仅目录），让能力 ACE 的 `DELETE` 位成为删除的唯一来源；
  - 子进程以 `CREATE_SUSPENDED` 创建、挂入 Job 后才恢复；Job `KILL_ON_JOB_CLOSE`；
  - 读/网络不在 DSH Windows ACL 后端约束范围内（DSH 文档明确为部分强制），CordClean 沿用同一诚实边界；
  - DSH 已知的受限孙进程 NAMED pipe stdio 限制、硬链接残留、Everyone 可写对象等边界在本页一并保留。
- 本轮曾试做 AppContainer 读/网络隔离，但在 Node 子进程创建/stdio 与 AppContainer 组合上遇到平台限制，并且 DSH 的成熟实现选择受限令牌方案；按用户决定回到 DSH 路线，不把“完整 OS 沙箱”作为已实现能力。
- 若未来要开放插件市场/不可信第三方代码分发/AI 自动安装，仍需补：读隔离、网络隔离（AppContainer/代理等）、签名/发布者信任、完整攻击验收与 ACL 诊断/修复；否则保持 curated/本地信任模型。
