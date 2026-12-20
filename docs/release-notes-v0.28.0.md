# CordClean v0.28.0 发布说明

> 发布日期：2026-12-20 · 主题：**OS 级隔离生产化**——Windows 外部 v2 `cleaner/widget/active` 默认运行在 **os-sandbox** 独立受限子进程：写/删边界 + Job 回收 + 生产 IPC/ACL 生命周期/策略/最小环境/运行时透明标签。**不是完整 OS 沙箱：读、网络、Node 子进程未隔离**；不替代签名/来源信任。无新 RPC（仍 83）。

## 一、这一版做了什么

把 v0.20.0 的可行性 spike 生产化为真正接入 `PluginManager` / `NativeWorkerProxy` 的外部 v2 插件运行时：

- **独立受限子进程**：`os-sandbox-launcher.exe`（`scripts/os-sandbox/OsSandboxLauncher.cs`，由 `scripts/build-os-sandbox.mjs` 用 .NET Framework `csc.exe` 编译，随 `pnpm build` / `build:desktop` 生成到 `apps/desktop/dist/`）创建受限令牌（`WRITE_RESTRICTED`；restricting SIDs = Everyone + logon SID + 每插件能力 SID）+ Low 完整性 + Job Object（`KILL_ON_JOB_CLOSE` + 进程内存上限 256MB），并用 `CreateProcessAsUserW` / `CreateProcessWithTokenW` 启动 Node/Electron-as-Node 子进程；任何启动失败都 fail-closed（不要回退到不受限 spawn）。
- **生产 IPC/运行时复用**：子进程通过 stdin/stdout 的换行分隔 `v8.serialize` 协议承载现有 `NativeWorkerProxy` 消息；bootstrap 把 stdio 适配成 `parentPort`，**与 worker_threads 使用同一份 NativeWorker 运行时**（任务注册、scan/UI/command/config/cancel/timeout/event/service 语义不变）；插件 `console.log`/直接 stdout 重定向到 stderr，避免污染协议；`NativeWorkerProxy.createOnTransport()` 可供任意传输复用。
- **每插件沙箱目录 + ACL 生命周期**：`dataDir/os-sandbox/<safe-id>-<hash>/`：`runtime/`（宿主写入、子进程只读）+ `work/`（唯一授予该插件能力 SID `Modify` + Low 标签的工作目录）+ `work/temp`（TEMP/TMP）。`grantOsSandboxAcl` 先移除旧 SID 规则再授权（幂等）；`revokeOsSandboxAcl` 移除 SID 并恢复 Medium 标签；禁用/退出/崩溃（transport close）best-effort 撤销；helper 监视父进程，宿主死亡时 `TerminateJobObject` 回收整个 Job；下一次启用幂等重授（覆盖异常残留）。
- **环境最小化**：子进程只继承系统/路径类 env 白名单；不继承 `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / 其它 Token/Secret、`NODE_OPTIONS` / `NODE_PATH`；`TEMP/TMP` 指向沙箱 `work/temp`；Electron 运行时加 `ELECTRON_RUN_AS_NODE=1`。workerData 仍是净化快照（外部 v2 不获 AI secretEnv）。
- **策略开关**：`CORDCLEAN_OS_SANDBOX`：未设置（Windows 默认 `auto`：helper 可用用 os-sandbox，否则回退 worker_threads）/`auto` / `required`（或 `1/on/true`：helper 缺失或启动失败 → 插件启用失败，fail-closed）/`off`（或 `0/false`：强制 worker_threads）；`CORDCLEAN_OS_SANDBOX_HELPER` 可指定 helper 路径（唯一候选）；非 Windows 保持 worker_threads。
- **可观察性**：`ctx.plugins.list()` / IPC 的 `runtime` 新增 `os-sandbox`；插件卡片显示“运行时：OS 沙箱（写/删边界）”并附 tooltip 说明残余边界；AI 工坊运行时测试器接受并报告实际 runtime（`os-sandbox` / `worker`），`limits` 同步为真实边界。
- **能力基线/提示词**：`PROJECT_BASELINE.capabilities` 更新为 `nativeRuntime=os-sandbox-external`、`nativeWorker.transport=os-sandbox`、`fallbackTransport=worker_threads`、`builtinInProcess=false`、`osSandbox={production,scope:'external-v2',enforced:[write-delete-acl,low-integrity,job-object,kill-on-close,process-memory-limit],notEnforced:[read,network,node-child-process],...}`；新增 `formatRuntimeBoundarySummary()` 作为提示词/文档的单一运行时边界摘要，注入 AI 顾问/工坊提示词与工程上下文（避免手写旧口径）；`docs:check` 校验这些能力标记与残余边界。

### 生效范围

| 插件 | 运行时 |
| --- | --- |
| 外部 v2 `cleaner/widget/active`（Windows） | **os-sandbox**（helper 可用且策略允许）；否则回退 `worker_threads` |
| 12 个可信内置 worker（A4+B4+C4） | `worker_threads`（不变；非 OS 沙箱） |
| `desktop`/`integration`、旧式单文件 native | 宿主进程内（不变） |
| legacy worker 插件 | worker_threads + JS 层能力守卫（不变） |

## 二、强制边界与残余边界（不夸大）

**已强制/实测**：

- 外部 v2 子进程只能写/删自己的 `work` 目录（`EPERM/EACCES` for outside 写/删；sentinel 保留）；ACL 能力 SID + Low 标签 + 受限令牌协同；
- ACL 授权/撤销幂等；禁用后 SID 规则撤销；崩溃/禁用后 Job kill-on-close 回收；
- 子进程 env 不含 API Key（自动化断言）；`console.log` 不破坏 IPC；
- v2 cleaner/widget/active 的 scan/UI/command/config/cancel/错误/disable/卸载语义与 worker 一致；Electron E2E 的临时外部 widget 实测 `runtime=os-sandbox`；
- `required` helper 缺失 fail-closed；`auto` helper 缺失回退 worker_threads；
- 外部 cleaner 仍只支持 scan 候选、宿主仍是唯一删除入口（OS 边界不改变删除链）。

**未强制/残余**：

- **读未隔离**（子进程可读当前用户可读文件）；**网络未限制**；**Node 子进程可创建**（继承 Job）；
- `cmd.exe` 等工具在受限令牌/Low IL 下可能失败（spike 已记录）；
- Everyone 可写对象/硬链接/ACL 可写路径/ACL 篡改、Job breakaway/句柄继承、CPU/IO/句柄/Job 总内存配额、内存上限压力、父进程死亡 watch 以外的逃逸测试未穷尽；无 `FILE_DELETE_CHILD` Deny；
- helper 未签名、无 helper 更新机制；签名/发布者信任/插件市场仍未实现；
- 非 Windows / helper 缺失 / off 回退 worker_threads（非 OS 沙箱）；
- desktop/integration/旧式 native 仍以完整宿主权限运行；12 个可信内置 worker 仍是 worker_threads；
- **不是完整 OS 沙箱，不替代签名/来源信任**；不得宣传为“绝对安全”。

详见 [docs/os-isolation-runtime.md](os-isolation-runtime.md) 与 [os-isolation-spike.md](os-isolation-spike.md)。

## 三、兼容性与升级注意

- 既有外部 v2 插件**无需修改代码/清单**即可继续使用；在 Windows 且 helper 存在时默认切换到 os-sandbox；`runtime` 从 `worker` 变为 `os-sandbox`（依赖精确 `runtime === 'worker'` 判断的测试/脚本需接受两者；已更新 `native-worker-runtime`、`workshop-runtime-test`、`e2e-ui` 与 UI 文案）。
- 若插件直接读取 `process.env` 的密钥/非白名单变量，在 os-sandbox 中不再可用（外部 v2 本来不应依赖；ctx.system.env 仍是净化快照）；需要受信 key 的 AI 内置插件不走 os-sandbox。
- 若插件依赖 `cmd.exe`/控制台子进程，可能在受限令牌下失败（应使用宿主 broker 或留在受信内置；外部 v2 静态契约本就禁止 child_process）。
- `CORDCLEAN_OS_SANDBOX=required` 可在 CI/部署强制 fail-closed；若 helper 未构建（`pnpm os-sandbox:build` / `pnpm build`）会启用失败而不是静默回退。
- OS 隔离不影响清理选择/确认/删除链/历史/隔离区；AI 工坊 runtime-test 可用 `os-sandbox` 或 `worker` 报告。
- v0.28.0 由 `pnpm version:bump 0.28.0` 升级，docs 标记自动更新（113 处标记/16 文档）；新增 5 个 OS 隔离运行时测试用例。

## 四、验证

- 新增 `tests/os-isolation-runtime.test.ts` **5/5 通过**：ACL 授权/撤销幂等；widget 在 os-sandbox 中 RPC/协议/env/写删边界；Job 回收（禁用后延迟写入不生效）；required missing fail-closed / auto fallback；外部 cleaner os-sandbox scan + 宿主清理。
- 既有 `tests/os-isolation-spike.test.ts` 历史 spike 仍通过；`tests/native-worker-runtime.test.ts`、`tests/workshop-runtime-test.test.ts` 等适配 `os-sandbox`/`worker` 双运行时并通过；
- Electron E2E：临时外部 v2 widget 实测 `runtime=os-sandbox`、侧边栏插件页面正常；7 页面/扫描全链路/0 JS 异常；
- 待最终回填：全量 vitest、verify:checks、typecheck/typecheck:ui、build、源码包（见验证记录）。

## 五、已知限制 / 下一步

- 当前边界是**写/删 + Job**，未做读/网络隔离；如要开放插件市场/不可信第三方分发/AI 自动安装，必须继续做：读隔离、网络隔离（AppContainer/WFP/代理）、签名/发布者信任/helper 签名更新、完整攻击验收（ACL 篡改/Job breakaway/资源耗尽/Everyone/硬链接）与 ACL 修复/诊断工具；
- 无 CPU/IO/句柄配额；helper 未签名；无独立审计存储（仍 `[worker-audit]`）；
- 当前只覆盖 Windows；非 Windows/回退仍 worker_threads（非 OS 沙箱）；
- v0.27.0 文档单一来源 + `version:bump` 的成果继续有效：本版计数（149 文件/1218 用例）与版本标记由脚本自动同步，无手工逐文档修订。
