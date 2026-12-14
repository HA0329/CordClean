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
| 插件执行权限 | 内置插件与内核同进程；外部插件在 worker 中运行（**非安全沙箱**） |
| SDK 生成物与工坊上下文 | `sdk/generated/*` 决定模型看到的契约；生成物与源码不一致会生成过时合约 |
| 内置插件信任清单 | `scripts/plugins/builtin-plugins.json` 决定哪些包可被当作内置插件加载 |
| 删除授权账本 | `audit/ticket-consumed.jsonl` 记录已消费的一次性票据；损坏或不可写会影响删除放行 |
| 分析范围设置 | `analysis.roots` / `analysis.readOnlyRoots` 决定扫描范围与内置分析插件的清理辖区 |
| 插件页面内容 | v2 插件包 `client/` 页面或运行时 `contributes.pages[]` 的 HTML，运行在 iframe 中；被篡改可能伪造界面或诱导点击 |
| 宿主导航模型 | `shell/core-pages.ts` + `composeShellNavigation()` 决定侧边栏显示哪些页面；被插件污染会误导用户进入错误页面 |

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

### 3.2 外部插件：worker 仅故障隔离，不是安全沙箱

外部插件（安装到用户插件目录，`plugins/install`）通过 route 3A 的 worker 协议运行，但必须如实说明边界（见 `packages/core/src/domains/kernel/external-proxy.ts` 文件头注释）：

- worker 只提供**故障隔离**：崩溃/超时只影响该插件线程，不会拖垮主进程；
- 插件代码仍在同一进程内，可 `require('node:fs')`、`child_process`、读完整 `process.env` 与文件系统 —— **无法阻止恶意代码**；
- **能力声明（capabilities）只是安装时静态校验**，运行时并不强制：
  - `capabilities.fsRoots` 会校验任务的 `targets`，越界 target 的任务被跳过（不阻塞同插件合法任务）；
  - 外部插件**不会**获得 `addClearRoot`（清空白名单）授权，只能登记普通清理辖区（`addRoot`），辖区随插件卸载回收；
  - 仅 `PLUGIN_ENV_ALLOWLIST` 中的系统目录变量会经 `workerData.env` 暴露给插件上下文（`_API_KEY`/`_TOKEN`/`_SECRET`/`_PASSWORD`、`DEEPSEEK_*`、`OPENAI_*`、`DASHSCOPE_*` 一律过滤）——但插件若直接读 `process.env` 仍可看到全部变量；
  - worker 内**没有删除能力**：只能回传候选，删除由主进程补偿链 + 执行器完成。
- **安装即执行代码**：`plugins/install` / `plugins/install-native` 会在本机加载插件模块，安装不可信插件等同于允许其执行本机代码；界面会展示风险警告。
- **原生外部插件是完整 Cordis 插件**：通过 `ctx.plugin()` 加载，拥有完整 Node/Cordis 权限，可注册 UI、窗口、服务；插件 iframe 页面与独立 BrowserWindow 只是 UI 隔离，不是插件沙箱。
- **持久化外部插件会随启动自动加载**：外部插件路径记录在 `settings.plugins[id].externalPath`，应用启动时会自动重新执行其 `apply()`，等同于开机自启动代码；只应安装可信插件，不用时请卸载。
- **AI 工坊的第三方依赖**：允许插件声明 npm 依赖，用户确认后由宿主在插件目录执行 `npm install --ignore-scripts`（失败回落 pnpm），再加载插件。供应链风险由用户确认与版本锁定缓解，但**依赖包本身仍以完整 Node 权限运行**；禁用 lifecycle scripts 只能阻止安装期脚本，不能阻止包代码在 import 时执行。恶意依赖与恶意插件代码等价。

**残余风险**：恶意外部插件可以读取文件、发起网络请求、读取同进程内其它服务状态，甚至直接删除文件绕过补偿链。CordClean 的目标是「故障隔离 + 能力收窄 + 风险提示」，不是插件沙箱；生产使用应只安装签名/可信来源插件（签名校验尚未实现）。

### 3.3 SDK 工程上下文与原生插件（v0.7.0 / v0.7.1）

**SDK 上下文**：`sdk/generated/*` 只由 `scripts/sdk/whitelist.ts` 登记的源码符号生成，每个知识分块带源码路径与哈希；CI 用 `pnpm sdk:check` 比对生成物与源码，漂移即失败。工坊在计划生成、代码生成、计划回传、定点修复四个入口强制检查，五态中 `conflict` / `insufficient` / `stale` 一律禁止生成，cleaner 非 `complete` 禁止执行。

这不是安全审计，也不是权限授予：

- **知识正确 ≠ 代码安全**：上下文只证明“模型看到的知识与当前源码一致”，生成代码仍可能包含不安全逻辑；安装前必须人工审阅清单、入口与权限。
- **生成物仍可能被本机篡改**：同一用户可同时改源码与生成物；`sdk:check` 保证仓库内一致，不防本机已提权/同用户攻击。
- **模型可能按“合法但不安全”的示例生成**：例如申请过宽 `fsRoots` 或声明 `subprocess`；权限清单与安装确认是最后一道闸门。

**原生 `windows-fs` 插件**：`packages/utils/native/windows-fs` 以 N-API 编译为 `.node`，与主进程同权限，可实现 ACL 查询、独占句柄识别、回收站操作等 JS 难以可靠完成的能力。

- 原生代码是**受信任代码**：替换 `.node` 等同于替换内核能力，只应从本仓库构建或官方发布包获取；
- CI 在 Windows runner 上 `node-gyp rebuild` 并断言产物存在，Electron 打包前按 Electron ABI 重建并断言打包产物；
- 原生插件缺失时功能降级为纯 JS 路径，保护强度下降（见 [SECURITY.md](../SECURITY.md)）；发布包必须包含原生产物。

### 3.4 内置插件清单与故障注入（v0.7.1）

- 内置插件只能来自 `scripts/plugins/builtin-plugins.json`；`pnpm plugins:check` 校验信任清单、包版本与运行时版本一致，生成物漂移即 CI 失败；
- 目录扫描只报未登记项，**不会自动注册或执行**；把任意目录变成内置插件仍需显式登记并提交代码审阅；
- 故障注入框架只存在于 `tests/`，通过真实边界对象注入，不在生产代码留环境变量后门；故障用例同时断言“故障确实触发”和“未越过安全边界”；
- 残余风险：信任清单本身被本机篡改可让恶意包成为“内置插件”，这属于同用户/已提权攻击，不在防护范围内；插件仍与内核同进程，不是沙箱。

### 3.5 插件页面与宿主壳层（v0.9.0 / v0.10.0）

插件页面是「不可信 HTML 放在宿主窗口里」，因此按不可信内容对待，而不是当成宿主组件：

| 威胁 | 覆盖方式 |
| --- | --- |
| 插件页面读取宿主 DOM / localStorage / cookie | iframe 使用 `sandbox="allow-scripts"`，**不授予** `allow-same-origin`，页面处于不透明 origin，跨源读取直接被浏览器拒绝 |
| 插件页面伪造宿主 IPC / 直接调 RPC | 页面没有 preload 与 Node 集成，只能通过 `postMessage` 发送 `cordclean/plugin-page` 消息；宿主按契约校验 type，未知消息丢弃，且不回传 token、Key 或任意 RPC 结果 |
| 插件通过页面脚本修改核心导航 | 导航只由宿主侧的贡献表与 `composeShellNavigation()` 生成；`window.parent` 只能收消息，不能改宿主状态 |
| 插件停用后仍可通过旧路由访问页面 | 入口与页面都由 `state.plugins` 派生；停用后条目消失，原路由只显示可恢复提示，不保留页面上下文 |
| 深层链接注入非法 pluginId / pageId | `plugin-nav.ts` 对路径做编码/解码与白名单校验，非法或未注册的 id 返回空条目，不渲染 iframe |
| 导航条目被搜索/过滤逻辑打乱顺序欺骗用户 | 核心分组顺序固定、插件分组置顶规则固定，由 `shell-composition` 用例断言 |

**残余**：iframe 隔离的强度完全依赖 `sandbox` 属性——若未来放开 `allow-same-origin`、把页面改成宿主同源组件，或允许页面注入宿主 DOM，上述结论立即失效，必须重新做威胁建模。插件页面自身加载的远程资源（在插件声明 `network` 权限时）不受宿主审查，页面内容的可信度仍取决于插件作者。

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

### 4.1 分析范围与清理辖区分权（v0.8.0）

| 威胁 | 覆盖方式 |
| --- | --- |
| AI 建议的目录被当作删除授权 | AI 只写 `analysis.readOnlyRoots`；内置分析插件只为 `analysis.roots` 声明清理辖区，只读根扫出的项在补偿链阶段被路径策略以 `outside` 拒绝 |
| 模型建议加入过宽目录（盘符根、AppData、Downloads、Windows 等） | 盘符根不可选；宽目录标记 `disabled` 并在提交时二次过滤 |
| 用户误以为“分析过的目录就能删” | 设置页分两组显示扫描范围，只读组注明“仅分析，不授予清理权限”；确认弹窗同样说明 |

**残余**：这是兼容式分权，手动 `analysis.roots` 仍按既有行为授予清理辖区；用户手动把宽目录加入手动根，等于显式授权。

### 4.2 删除授权消费账本（v0.8.0）

| 威胁 | 覆盖方式 |
| --- | --- |
| 进程重启后重放未过期票据 | 消费记录 `fsync` 到 `audit/ticket-consumed.jsonl`，启动加载，已消费 nonce 仍拒绝 |
| 审计写入失败却继续删除 | 先落盘后执行；写入失败返回 `ledger-unavailable`，执行器拒绝执行，原文件保留 |
| 账本损坏被“跳过坏行”静默放行 | 任一行结构非法即整体标记不可用（fail-closed），不跳过坏行 |
| 账本泄露待删除文件信息 | 只记录 `nonce` / `ticketId` / `expiresAt` / `consumedAt`，不落盘路径 |

**残余**：账本按单实例设计，不是多进程并发事务锁；同一用户拥有数据目录写权限时可篡改或删除账本（相当于放弃跨重启保护），不在防护范围内。

**已知残余风险**

- **TOCTOU（检查与删除之间）**：路径策略、链接祖先检查与预览一致性都是在删除前读取；同用户恶意程序可在检查与 `fs.rm` 之间的窗口替换文件/目录或插入 junction。缓解：执行器删除前再次 `lstat`/复核链接祖先，窗口被压缩但不为零；无法在纯 Node 层完全消除（需要文件句柄/事务型删除）。
- **隔离区可被本机用户篡改**：`manifest.jsonl` 是普通文本，同用户可改恢复路径。已修：清单行做结构校验，`storedName` 必须是隔离区内的单层文件名（`purge` 不再被 `..`/绝对路径穿越，D-73），`restore` 校验原路径为绝对路径且不在隔离区内。仍存：`originalPath` 可被改成「当前允许清理范围内」的其它位置（D-75 已加策略校验，系统目录/辖区外一律拒绝）；清单 HMAC 签名仍未做。
- **撤销凭据**：`.undo/last-clean.json` 明文记录路径；同用户可读（本机同用户攻击面的一部分）。
- **AI Key 明文**：`config.json` 中 `apiKey` 明文（本机同用户可读）；环境变量方式同样明文。未做 DPAPI/凭据管理器加密。
- **删除授权账本**：`audit/ticket-consumed.jsonl` 是普通 JSONL，同用户可改/删；防的是意外重放与进程重启，不是本机恶意篡改。
- **插件页面隔离依赖 sandbox**：一旦放开 `allow-same-origin` 或把页面提升为宿主同源组件，iframe 边界即失效；插件页面内的脚本也可加载自身声明的远程资源，宿主不做内容审查。
- **日志/导出**：日志与 AI 脱敏画像不含路径/文件名，但清理历史、错误信息与导出文件可能包含本机路径。
- **规则库自身可被改**：`catalog.json`/`extra.json` 或用户自定义规则被本机用户修改后，可能产生新的清理目标（仍受路径策略/清空白名单/补偿链约束）。
- **回收站删除依赖系统脚本**：回收站批量删除由 PowerShell 脚本执行，虽用参数化/JSON 清单传递路径（无命令拼接），仍依赖系统 PowerShell 的可用性与正确性。
- **管理员权限**：需要管理员的清理（Prefetch、HKLM、系统日志）在非提权时降级/报错，但提权后误操作影响面更大。

## 5. 披露与负责任使用

- 本工具是本地个人项目，不提供远程服务、不上传文件（AI 功能只发送脱敏画像）；
- 发现安全问题请通过仓库 Issue/课程渠道反馈，不要直接公开可利用细节；
- 修改安全相关代码时务必运行 `pnpm test:security` 与 `tests/host-server.test.ts`、`tests/batch1-hardening.test.ts`、`tests/paths-normalize.test.ts` 回归。
