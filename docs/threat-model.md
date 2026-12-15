# CordClean 威胁模型与信任边界

> 本文档如实描述 CordClean 的安全边界、已实现的防护与**已知残余风险**，供论文「系统安全分析」与答辩使用。
> 原则：不夸大防护范围 —— 哪些威胁被拦截、哪些不在范围内，都明确写出来。

## 1. 资产与攻击面

| 资产 | 说明 |
| --- | --- |
| 用户文件系统 | 清理工具会删除/移动文件，误删或越权删除是最高等级风险 |
| 隔离区与撤销凭据 | 误删后的恢复通道（`quarantine/manifest.jsonl`、`数据目录/.undo/last-clean.json`） |
| 注册表 | `startup` / `registry` / `leftovers` 会删除 Run/RunOnce、卸载项；删除前导出 `.reg` 备份 |
| AI API Key | 保存在数据目录 `config.json` 或环境变量 |
| 本机服务端口 | Web 外壳的 HTTP/WebSocket（默认 7801，仅回环） |
| 插件执行权限 | 内置与 native 外部插件同宿主进程；legacy worker 在线程内（均**非 OS 沙箱**） |

威胁来源按优先级：

1. **本机其它程序/用户**（同一 Windows 账户下的恶意网页、恶意软件、浏览器扩展）—— 主要威胁模型；
2. **插件本身**（第三方插件代码不可信）—— 安装即信任，见 §3；
3. **界面/传输层被篡改或跨站调用** —— 见 §2；
4. 其他低概率因素（磁盘/文件系统竞态、进程崩溃、日志泄露）。

不覆盖：拥有管理员权限的本机恶意程序、物理访问、操作系统级内核攻击、多用户会话隔离。

## 2. 本地服务的信任边界（Web 外壳）

浏览器版内核在 `apps/web` 中启动，只监听 `127.0.0.1`，接口为 HTTP 静态资源 + `/api/rpc`（curl 调试）+ `/rpc`（WebSocket JSON-RPC）。

| 威胁 | 已实现的防护 | 位置 |
| --- | --- | --- |
| 本机其它网页跨站调用高权限 RPC（CSWSH/CSRF） | 每次启动用 `crypto.randomBytes(24)` 生成随机 token（base64url），注入 `index.html`；`/api/rpc` 与 WebSocket 握手均校验 token；WS 还校验 **Origin** 必须等于界面自身 origin（`http://127.0.0.1:<port>` / `http://localhost:<port>`），无 Origin 的原生客户端（curl/脚本）允许 | `packages/host/src/server.ts` |
| **DNS rebinding**（恶意域名解析到 127.0.0.1 后读取页面内 token） | 所有 HTTP 请求（含静态资源）先校验 **Host** 头，只允许 `127.0.0.1` / `localhost` / `[::1]`（带端口时端口必须匹配），否则 403 | `packages/host/src/server.ts` `isAllowedHost()` |
| 未认证请求打崩服务 | 畸形百分号编码、非法 URL 返回 400 而不是抛未捕获异常；WS `maxPayload` 限制 1 MB | `packages/host/src/server.ts` |
| 静态资源目录穿越 | 解析后的路径必须以静态目录 + 分隔符为边界，否则 403 | `packages/host/src/server.ts` |
| XSS / 外部资源加载 | 界面 `index.html` 带 CSP（`default-src 'self'`、`object-src 'none'`、`base-uri 'none'`、`form-action 'none'`），`connect-src` 只允许自身与回环 WS/HTTP；渲染进程无 Node 集成 | `packages/ui/index.html`、`apps/desktop/src/main.ts` |

**已知残余风险**

- **同账户本机进程**：token 在页面内联、进程内可读；同一 Windows 用户下的恶意程序可以读进程内存/环境变量/浏览器页面，或直接调用本机端口。token 只能挡住「其它网页/跨站请求」这一类，不防同用户本机恶意软件。
- **`CORDCLEAN_UI_DIR` 被篡改**：若使用者自己把静态目录指向恶意内容，注入的 token 会进入恶意页面（属于使用者自担的本地配置风险）。
- **端口被占用/明文 HTTP**：仅回环通信，无 TLS；本机抓包可见 RPC 内容（本地攻击面，不额外防护）。
- 浏览器扩展若已获得页面读取权限，可读取页面内 token 并调用本机服务；本模型不覆盖已提权/已获页面权限的扩展。

## 3. 插件信任模型

### 3.1 内置插件 = 可信代码

内置插件（`packages/plugins/*`）通过 `packages/core/src/manifest.ts` 的 `import()` 懒加载，**与内核运行在同一 Node 进程**，拥有完整 `require`/`process.env`/文件系统能力。它们与内核一样属于「受信任代码」，安全依靠：

- 路径策略的辖区（`addRoot`）与保护根：插件只能清理自己声明过的目录；
- 清空白名单（`addClearRoot`）限制：只允许清空内容、不允许删目录；批次1 起拒绝盘符根、保护根及其祖先；
- 补偿链 + 执行器复核：删除必须经七步补偿链与令牌，执行器逐项再校验；
- 单元测试与审计脚本（`scripts/audit-plugins.ts`、`scripts/audit-rules.ts`）。

**这不是沙箱**：恶意内置插件代码可以绕过全部约定直接 `fs.rm`。因此"插件安全"的前提是**插件代码可信**。

### 3.2 外部插件：v2 native 插件不是沙箱；legacy worker 仅有 JS 层运行时守卫（v0.15.0）

外部插件有两条加载路径，**边界不同，不能混为一谈**。完整基线见 [current-baseline.md](current-baseline.md)。

#### A. v2 `plugin.json` 原生 Cordis 包插件（AI 工坊默认产物）

- 通过 `PluginManager` / `ctx.plugin()` 在**宿主进程内**加载，拥有完整 Node/Cordis 权限，可注册 UI、窗口、服务；
- **没有运行时 fs/network/subprocess 强制隔离**。现有防线是：
  - 安装检查 / 暂存 / 启用前对包内**全部服务端 `.mjs/.js`**（排除 `client/`）执行静态契约与相对导入复核（v0.14.0，`auditPluginPackageSources`）；
  - v0.18.0：`plugins/install-package` / `ai/plugin/install` RPC 强制 `acknowledgePermissions: true`（UI 审阅勾选）；工坊本地静态报告 `blocked` 时安装按钮禁用；`eval` / `new Function` 纳入静态契约禁止项；
  - manifest 的 `permissions` 用于审阅/展示，`engines`/`apiVersion` 用于兼容校验；
  - 插件页面 iframe / 独立 BrowserWindow 只是 UI 隔离，不改变 native 插件主代码的权限；
  - 删除仍必须走主进程补偿链 + 执行器（native 插件若直接 `fs.rm` 属于恶意代码，不在静态禁止模式内也拦不住）；
- 静态契约仍是文本/形状检查（`eval`/`new Function` 已显式禁止），无法拦截字符串拼接、编码/动态生成代码等绕过；不要把它宣传为沙箱或安全认证；
- **持久化外部插件会随启动自动加载**：路径记录在 `settings.plugins[id].externalPath`，应用启动时会重新执行其 `apply()`；只应安装可信插件，不用时请卸载。

#### B. legacy worker cleaner 插件（`ExternalPluginProxy` / `installExternal`）

- worker 提供**线程内故障隔离**（崩溃/超时不影响主线程）；v0.15.0 起另有 `worker-capability-guard.ts` 的 **JS 层运行时能力守卫**：
  - 模块导入后、setup 前按 `plugin.capabilities` 更新策略；**默认拒绝 fs/network/subprocess**（模块顶层代码也在默认拒绝下执行）；
  - fs：包装 `fs` / `fs.promises` 路径 API，按 `fsRoots` 规范化 + realpath 最近存在祖先校验，`copyFile/rename/cp/link/symlink` 双路径校验，`open/openSync` fd 白名单；
  - network：包装 `http/https/http2/net/tls/dgram/dns` 与 global `fetch` / `WebSocket` / `XMLHttpRequest` / `EventSource`，仅 `network=true` 放行；
  - subprocess：包装 `child_process` 的 exec/spawn/fork 及 Sync 入口，仅 `childProcess=true` 放行；
  - 启动时清理 worker `process.env` 副本中不在白名单的键（主进程不受影响）；禁止 `process.binding`、`process.dlopen`、`worker_threads.Worker`；
  - 仍**不是 OS 沙箱**：无法防御原生扩展、Node 内部实现漏洞、CPU/内存耗尽或绕过 JS 层的攻击；不能宣传为 native 插件隔离；
- 即使有守卫，外部插件**不会**获得 `addClearRoot`（清空白名单），只能登记普通清理辖区（`addRoot`）；worker 内没有删除能力，只能回传候选，删除由主进程补偿链 + 执行器完成；
- v0.18.0：`plugins/install`（旧式 worker 单文件）与 `plugins/install-native`（原生 Cordis 单文件）RPC 在 `import()` 前执行与工坊同源的静态校验，并要求 `acknowledgePermissions: true`；但通过校验的代码仍在宿主进程/worker 内以完整权限运行；
- worker 只覆盖 legacy 插件，**不覆盖 v2 native 包插件**（它们走 A 路径）。

#### 共同风险与供应链

- **安装即执行代码**：`plugins/install` / `plugins/install-native` / `plugins/install-package` / `ai/plugin/install` 在静态校验与显式权限确认后仍会在本机加载插件模块；静态校验不是沙箱，安装不可信插件仍等同于允许其在当前用户权限下执行代码；界面会展示风险警告并要求审阅勾选；
- **AI 工坊第三方依赖**：允许插件声明 npm 依赖，用户确认后由宿主在插件目录执行 `npm install --ignore-scripts`（失败回落 pnpm），再加载插件。依赖包本身仍以完整 Node 权限运行；禁用 lifecycle scripts 只能阻止安装期脚本，不能阻止包代码在 import 时执行。恶意依赖与恶意插件代码等价；
- **签名包 / 发布者信任 / 插件市场尚未实现**。

**残余风险**：native 外部插件仍可读取文件、发起网络请求、读取同进程内其它服务状态，甚至直接删除文件绕过补偿链；legacy worker 插件虽受 v0.15 JS 守卫约束，但该守卫不是 OS 级隔离。v0.18.0 的安装确认、静态校验与 UI 静态闸门只提高「误装/明显危险代码」的门槛，不改变运行时权限模型。CordClean 当前目标是「删除链唯一入口 + 静态契约 + legacy worker JS 层收窄 + 故障隔离 + 风险提示 + 安装入口闸门」，**不是**「不可信 native 插件沙箱」。生产使用只应安装可信来源插件；下一阶段 native Worker-first 与 OS 隔离见 [current-baseline.md](current-baseline.md)。

### 3.3 插件页面与宿主外壳（v0.9.0 起）

- 插件页面在沙箱 iframe 内渲染（`sandbox="allow-scripts"`，**不给** `allow-same-origin`）：页面无法读取宿主 `localStorage`/Cookie、无法直接调用 RPC；
- 页面与宿主只通过 `postMessage` 契约通信，宿主只处理已知 `type` 与已登记 `resolverId`，其它消息一律丢弃；
- 深链接 `#plugin/<plugin>/<page>` 进入前校验插件启用态与页面声明，未启用即回落；
- 插件停用/卸载后，已打开页面在下次导航/刷新时失效。

**残余风险**：iframe 隔离的是 DOM 与存储，不改变插件服务端代码的 Node 权限；页面内嵌的远程内容仍可能被插件脚本读取；宿主 bridge 只做契约校验，不做页面行为审计。

## 4. 删除安全链与威胁覆盖

删除路径：`扫描 → 用户选择 → clean/start(itemIds) → 补偿链七步 → 执行器 recheck → 隔离区/回收站/永久删除`。

| 威胁 | 覆盖方式 |
| --- | --- |
| 界面被篡改、回传任意路径 | `clean/start` 只接受 `itemIds`，从最近一次扫描结果按 id 解析，不信任回传内容 |
| 插件越权删未声明目录 | 辖区白名单（`addRoot`）+ 路径策略判定 |
| 误删系统/用户重要目录 | 保护根 + 名称黑名单 + 拒绝盘符根/保护根祖先 + 尾点/短名/长路径/UNC 规范化（fail-closed） |
| 辖区内 junction/symlink 穿透 | 扫描期标记 + 执行前链接祖先复核 + `findLinkAncestor` |
| 清理过程中文件被改/删（预览失真） | 预览一致性检查（大小/存在性；不一致比例 > 5% 整批中止） |
| 一次性清空范围过大 | 预算上限 + 高风险默认不勾选 + 高风险项强制隔离 + 确认摘要 |
| 计划任务被静默用于自动删除 | `clean` 模式需显式授权；授权指纹绑定 `taskIds`/`mode`/`everyMinutes`；`revoke` 清空计划授权 |
| 撤销/恢复被误触发 | 只有隔离区项显示为可撤销；全部恢复成功后才清空撤销凭据 |
| 设置被原型链污染 | `settings` 拒绝 `__proto__`/`prototype`/`constructor` 与未知段，异常段自愈 |

**已知残余风险**

- **TOCTOU（检查与删除之间）**：路径策略、链接祖先检查与预览一致性都是在删除前读取；同用户恶意程序可在检查与 `fs.rm` 之间的窗口替换文件/目录或插入 junction。缓解：执行器删除前再次 `lstat`/复核链接祖先，窗口被压缩但不为零；无法在纯 Node 层完全消除（需要文件句柄/事务型删除）。
- **隔离区可被本机用户篡改**：`manifest.jsonl` 是普通文本，同用户可改恢复路径。已修：清单行做结构校验，`storedName` 必须是隔离区内的单层文件名（`purge` 不再被 `..`/绝对路径穿越，D-73），`restore` 校验原路径为绝对路径且不在隔离区内。仍存：`originalPath` 可被改成「当前允许清理范围内」的其它位置（D-75 已加策略校验，系统目录/辖区外一律拒绝）；清单 HMAC 签名仍未做。
- **撤销凭据**：`.undo/last-clean.json` 明文记录路径；同用户可读（本机同用户攻击面的一部分）。
- **AI Key 明文**：`config.json` 中 `apiKey` 明文（本机同用户可读）；环境变量方式同样明文。未做 DPAPI/凭据管理器加密。
- **日志/导出**：日志与 AI 脱敏画像不含路径/文件名，但清理历史、错误信息与导出文件可能包含本机路径。
- **规则库自身可被改**：`catalog.json`/`extra.json` 或用户自定义规则被本机用户修改后，可能产生新的清理目标（仍受路径策略/清空白名单/补偿链约束）。
- **回收站删除依赖系统脚本**：回收站批量删除由 PowerShell 脚本执行，虽用参数化/JSON 清单传递路径（无命令拼接），仍依赖系统 PowerShell 的可用性与正确性。
- **管理员权限**：需要管理员的清理（Prefetch、HKLM、系统日志）在非提权时降级/报错，但提权后误操作影响面更大。

## 5. 披露与负责任使用

- 本工具是本地个人项目，不提供远程服务、不上传文件（AI 功能只发送脱敏画像）；
- 发现安全问题请通过仓库 Issue/课程渠道反馈，不要直接公开可利用细节；
- 修改安全相关代码时务必运行 `pnpm test:security` 与 `tests/host-server.test.ts`、`tests/batch1-hardening.test.ts`、`tests/paths-normalize.test.ts` 回归。
