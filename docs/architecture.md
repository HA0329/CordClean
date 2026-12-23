# CordClean 架构设计说明

> 本文档对应论文第 3 章（系统设计）与第 4 章（系统实现），包含分层结构、Cordis 的具体用法、
> 关键流程、安全模型与工程折中。所有结论均可在源码中找到对应实现。
>
> 事实基准：插件、任务、RPC、测试与规则数量以重新生成的 [项目事实表](project-facts.md) 为准。
> `pnpm facts` 可从当前源码与 Vitest 收集结果生成事实表；不要在本文复制维护数字。
> 安全边界与残余风险另见 [威胁模型与信任边界](threat-model.md)。

## 1. 设计目标与约束

| 目标 | 约束 / 落地方式 |
| --- | --- |
| G1 可扩展：新增清理能力不应改动内核 | 清理能力 = 独立 npm 包，通过 `ctx.cleaner.define()` 注册 |
| G2 可裁剪：用户能启停任意能力 | 插件管理器持久化 `enabled`，运行时 `ctx.plugin()` / `fiber.dispose()` |
| G3 可维护：每个能力独立配置、独立失败 | 每插件一个 Schemastery `Config`；加载异常被隔离为该插件 `error` 状态 |
| G4 可审计：用户数据删除都受同一套规则约束 | 用户数据统一经执行器删除；插件安装 staging、回收站 `$I` 元数据、移动/临时文件属于内部维护路径，边界见 [威胁模型](threat-model.md) |
| G5 端无关：桌面与浏览器共用一套实现 | 内核与界面通过 JSON-RPC 解耦，传输层可替换 |
| G6 安全优先：宁可少清理，不可误删 | 默认保守（高风险项默认不勾选、Program Files 只报告） |

**非目标**：不做跨平台（Windows 专用）、不做注册表全量扫描、不做常驻内存优化型服务。

## 2. 分层结构

```
shared（契约：纯类型/纯函数，零 Node 依赖）
  └─ utils（工具：路径、遍历、文件操作、命令、哈希）
       ├─ core（内核：Cordis 服务与引擎）
       │    └─ plugins/*（清理插件，反向只依赖 shared+utils）
       └─ host（传输：RPC 方法与 WebSocket 宿主）
            ├─ apps/web（HTTP + WS 外壳）
            └─ apps/desktop（Electron IPC 外壳）
ui（界面：只依赖 shared 的类型与 RPC 协议）
```

依赖方向严格单向，`plugins` 与 `core` 之间只有「运行时通过 ctx 拿能力」的关系，不存在 import 依赖，
插件实现不 import 内核，清理业务逻辑独立于引擎；但新增/移除内置插件仍需更新 `core/manifest.ts` 的动态 import 装配清单，并更新 workspace 依赖。这意味着当前实现达成了「业务实现解耦」，尚未达成「插件零内核登记的动态发现」。后者应作为插件平台后续改造目标。

## 3. Cordis 框架的使用方式

Cordis 提供 `Context`（依赖容器 / 服务注册表）、`Service`（具名能力）、`Fiber`（插件实例的生命周期）、
`ctx.effect()`（可回收副作用）。本系统的映射关系如下：

| Cordis 概念 | 在本系统中的用法 |
| --- | --- |
| `class X extends Service` | `SettingsService`、`SystemService`、`PathPolicyService`、`QuarantineService`、`HistoryService`、`CleanerService`、`PluginManagerService`、`AiService` |
| `static inject` | 声明服务依赖顺序，如 `PathPolicy` 依赖 `['settings','system']` |
| `ctx.plugin(plugin, config)` | 插件管理器装载清理插件；内核装配时装载各服务 |
| `ctx.effect(() => dispose)` | 插件在 `setup()` 中注册清理任务、声明清理辖区；插件卸载时框架自动回收 |
| `Config`（Schemastery） | 校验插件配置，同时用于「插件配置界面」的默认值推导 |
| `fiber.update(config)` | 修改插件配置后热重载；校验失败不会破坏运行中的实例 |
| `ctx.emit / ctx.on` | 进度与状态事件：`cleaner/scan-progress`、`cleaner/clean-done`、`plugins/changed` 等 |

### 3.1 为什么不直接 `new` 服务

`new SettingsService(ctx)` 也能工作（Service 构造函数会自注册），但无法获得：
- 依赖注入检查（`ctx.settings` 未 inject 就访问会抛错，避免启动期空指针）；
- 自动回收（fiber 卸载时服务与监听一起清理）；
- 生命周期状态（`ACTIVE/PENDING/FAILED` 可用于健康检查）。

因此内核统一用 `ctx.plugin(ServiceClass, config)` 装配。

### 3.2 任务归属的「差分」技巧

插件管理器需要知道「某个清理任务是哪个插件注册的」，以便停用插件后正确归类。
让插件自报 id 会引入耦合，因此采用：

```
before = new Set(ctx.cleaner.list().map(t => t.id))
fiber  = ctx.plugin(module, config); await fiber
after  = new Set(ctx.cleaner.list().map(t => t.id))
record.taskIds = [...after].filter(id => !before.has(id))
```

代价是**插件必须顺序加载**（并发加载会互相污染差分结果），换取插件零感知。
`packages/core/src/domains/kernel/plugins.ts` 中的 `loadAll()` 因此是串行的；13 个内置插件（12 worker + system-info）顺序加载的开销
相对完整启动（167.6 ms，含服务初始化，**v0.6.10 / 2026-11-23 快照，未在 <!--cc:releaseTag-->v0.36.2.5<!--/cc:releaseTag--> 重测**）很小，可接受。

## 4. 清理引擎设计（CleanerService）

### 4.1 任务模型

```ts
interface TaskDefinition {
  id, name, description, category, risk, icon, defaultSelected, targets, tips
  scan(ctx: TaskScanContext): Promise<CleanItemDraft[] | void> | CleanItemDraft[] | void
  clean?(items: CleanItem[], ctx: TaskCleanContext): Promise<CleanItemResult[]>   // 可选
}
```

- `scan` 负责「找出可清理项」，可流式 `ctx.emit()`，也可返回数组；
- `clean` 缺省时由引擎执行通用文件删除（受隔离区与路径策略约束），
  仅当清理对象是注册表 / 命令行等非文件对象时才由插件实现。

这个「默认实现 + 可选覆写」的设计让 90% 的文件类插件只需写 `scan`，而注册表类插件仍能实现安全备份。

### 4.2 扫描流程

```
scan(options)
 ├─ 组装任务列表（按 taskIds 过滤）
 ├─ 并发调度（settings.scan.concurrency，默认 3）
 │   └─ 每任务：
 │       ├─ 构造 TaskScanContext（signal / logger / pathPolicy / env / emit / count / addError）
 │       ├─ 调用 task.scan()
 │       └─ emit() → 规范化 → 路径策略校验 → 去重 → 入队
 ├─ 进度节流（120 ms）→ cleaner/scan-progress 事件
 └─ 汇总 ScanReport（排序、统计、错误截断 200 条）
```

关键实现细节：

1. **项规范化**：`id = sha1(taskId + path)`（FNV-1a 实现于 shared，保证浏览器与 Node 结果一致）；
   风险继承任务默认值，`protected` 由路径策略给出。
2. **去重**：以 `pathKey`（规范化+小写）为键，同一路径被多个任务发现时只保留一份并取较大体积，
   避免「重复计数」与「重复删除」。
3. **上限保护**：单任务 `maxItemsPerTask`（默认 2 万），超出标记 `truncated`；
   插件内部一般还会限制遍历条目上限。
4. **取消**：`AbortController` 贯穿 `walk` / 哈希 / 删除，取消后返回 `cancelled: true` 的半成品报告。

### 4.3 清理流程

```
clean({ items | itemIds, dryRun, forceQuarantine })
 ├─ 解析选中项（不信任界面回传，从最近一次扫描结果中按 id 查）
 ├─ 按 taskId 分组
 │   ├─ 有自定义 clean → 构造 TaskCleanContext（含 quarantineDir）
 │   └─ 无自定义 clean → deletePath() 并发池（上限 6）
 │        ├─ dryRun：只统计字节
 │        ├─ 二次策略校验（扫描→清理之间状态可能变化）
 │        ├─ risk != safe 且开启隔离区 → 移入隔离区
 │        └─ 否则 deletePath（不跟随链接、长路径、只读属性重试）
 └─ 汇总 CleanReport → 写历史（dryRun 不写）→ cleaner/clean-done
```

**为什么清理时要二次校验**：扫描与清理之间用户可能改了设置、插件配置或文件系统发生变化；
更重要的是**不信任界面回传的路径**（即使界面被篡改，也无法清理辖区外文件）。

### 4.4 通用文件删除的安全约束

`packages/utils/src/fs-ops.ts` 的 `deletePath()`：

| 情况 | 处理 |
| --- | --- |
| 符号链接 / NTFS 联接点 | 只删除链接本身（`unlink`/`rmdir`），绝不进入目标 |
| 目录 | 先 `lstat` 判断，`fs.rm({recursive})`；删除前统计字节用于报表 |
| 长路径 > 260 | 统一 `\\?\` 前缀 |
| 只读文件 | `chmod` 后重试（可配置重试次数） |
| 被占用（EBUSY/EPERM） | 抛出原始错误，引擎归类为「文件正被其它程序占用」并计入失败 |

## 5. 安全模型

### 5.1 六层删除安全链

删除不是一次 `fs.rm`，而是一条从“申请”到“审计”的链；任一层拒绝都会返回结构化原因，
不会静默失败。

| 层 | 实现 | 拦截的威胁 |
| --- | --- | --- |
| 1. 路径策略 | `PathPolicyService.check()` | 误删系统目录、越权删除（插件 bug）、驱动器根目录、尾点/短名写法绕过 |
| 2. 链接祖先检查 | `findLinkAncestor()` + 清理引擎 | 辖区内 junction 把删除引到辖区外（越界删除） |
| 3. 补偿链 | `CompensateService.issue()` 七步复核 + `CleanTicket`（nonce + 5 分钟 TTL + 一次性消费） | 未过策略、条件不成立、预览变化、批量超预算的删除请求 |
| 4. 执行器 | 用户数据唯一删除入口 + 内部维护路径受控通道 `deleteInternal()`（回收站 `$I/$R`、启动项、隔离区、日志、插件 staging）+ 逐项 `recheck()`（策略/存在性/签发后 size·mtime） | 伪造票据、类型不符的路径、扫描后已不存在的文件 |
| 5. 隔离区/回收站 | `QuarantineService` / 回收站逐项回执 | 用户误勾选高风险项、清理后想找回；可恢复副本与 manifest |
| 6. 审计 | 清理历史、报表、诊断日志 | “删了什么、为什么删、失败在哪一步”不可追溯 |

> 注册表类插件另有 `reg export` 备份：导出失败则放弃删除，作为插件内的附加保护。
> `CleanTicket` 已实现一次性消费（`nonce` + 5 分钟 TTL）与签发后 `size`/`mtimeMs` 复核，
> 回归用例见 `tests/safety-hardening.test.ts`；设计动机与残余风险见 [proposal-alignment.md](proposal-alignment.md) 的 D1。

### 5.2 路径策略判定顺序

```
check(path):
  1. 空路径 / 非绝对路径                → 拒绝
  2. 驱动器根目录（C:\）                → 拒绝（protected）
  3. 位于保护根内 / 是保护根的祖先       → 拒绝（protected，返回命中的保护根）
  4. 文件名在黑名单（pagefile.sys）      → 拒绝（name-denied）
  5. 不在任何「辖区」或用户扫描根内      → 拒绝（outside）
  6. 否则                               → 允许
```

「祖先检查」是容易遗漏的一点：如果只判断「路径是否在保护目录内」，那么删除 `C:\Windows`
这样的祖先目录仍会连带删除 `System32`。因此匹配时同时判断两个方向：

```ts
if (isUnder(root, path) || isUnder(path, root)) return root
```

### 5.3 路径规范化：三种「写法差异」绕过

字符串比较与文件系统语义并不等价，本系统针对三种写法做了规范化：

| 写法 | 文件系统语义 | 处理 |
| --- | --- | --- |
| `C:\Windows\System32.` | 忽略尾部 `.`，实际指向 `System32` | `canonicalizePath()` 逐段去掉尾部 `.`/空格 |
| `C:\PROGRA~1\...` | 8.3 短名，等价于 `Program Files` | 首次校验时解析保护目录短名并加入保护列表（模块级缓存） |
| `\\?\C:\Windows\...` | 长路径前缀 | `normalizePath()` 剥离前缀后再比较 |

### 5.4 链接祖先检查（切断越界删除）

路径策略只能判断**字符串**是否落在辖区内；若辖区目录里存在指向外部的联接点，
`辖区\link\file` 仍然「字符串合法」，但删除会命中真实外部文件。因此在删除前增加一道检查：

```
cleanOne(item):
  ...
  const link = await findLinkAncestor(item.path, policy.rootOf(item.path))
  if (link) return fail('路径包含联接点或符号链接，已拒绝')
```

`findLinkAncestor` 从父目录向上 lstat 到辖区根，命中链接即返回；
结果按「父目录 + 辖区」缓存，同一目录下的文件只需检查一次（实测不影响删除吞吐）。

### 5.5 辖区（allowRoot）机制的意义

传统清理工具的安全检查是「黑名单」：只要不在黑名单就允许删。本系统改为「白名单」：
插件必须在 `apply` 阶段声明「我只会清这些目录」，否则连自己扫描出来的文件也删不掉。

```ts
ctx.effect(() => {
  const disposers = sources().map(s => ctx.pathPolicy.addRoot(s.path, 'temp'))
  return () => disposers.forEach(d => d())      // 插件卸载时自动撤销辖区
})
```

好处：即使某个插件被恶意替换或写错路径，也只能影响它声明过的目录；且辖区随插件生命周期自动回收。

### 5.6 路径策略的性能设计

校验是万级 QPS 的热路径，最初实现为 166 µs/次，成为扫描瓶颈（详见 [缺陷记录](defect-log.md) D-10）。
优化后为 10.4 µs/次，做法有三点：

1. **前缀树**：保护目录按路径段建树，匹配复杂度从 O(N)（N=保护根数量）降到 O(路径深度≈5)；
2. **热状态对象**：Cordis 服务实例是代理，方法内每次 `this.x` 都有拦截开销（≈4 µs/次），
   因此把 `check()` 等热路径抽成「纯对象 + 模块级函数」，类方法只做一次委托；
3. **去掉重复读取**：设置里的自定义扫描根缓存为数组，订阅 `settings.onChange` 刷新；
   引擎在一次扫描/清理开始时缓存服务引用，而不是每项取一次。

## 6. 传输层与外壳

### 6.1 为什么用 JSON-RPC 而不是 Electron IPC 直连

若界面直接依赖 `ipcRenderer`，则无法在浏览器中运行，也无法用 `curl` 调试。
因此定义一层最小协议（`packages/shared/src/rpc.ts`）：

```ts
{ jsonrpc: '2.0', id, method, params }          // 请求
{ jsonrpc: '2.0', id, result | error }          // 响应
{ jsonrpc: '2.0', method, params }              // 事件通知（无 id）
```

服务端事件与内核事件一一映射（`scan/progress`、`clean/done`、`plugins/changed` …），
界面侧 `ApiTransport` 接口只有 `request()` 与 `on()` 两个方法，两种外壳各自实现即可。

### 6.2 双外壳对比

| | Web 外壳 | Electron 外壳 |
| --- | --- | --- |
| 传输 | WebSocket（`ws://127.0.0.1:7801/rpc`） | `ipcRenderer.invoke` + `webContents.send` |
| 鉴权 | 启动时 CSPRNG 随机 token（注入 `window.__CORDCLEAN__`），并校验 token + Host + Origin | 进程内 IPC，无需 token |
| 静态资源 | 由 `server.ts` 提供（带 SPA 回退） | `loadFile()` 加载本地构建产物 |
| 调试 | 浏览器 DevTools、`curl /api/rpc` | Electron DevTools |
| 打包 | 单进程 Node 服务 | 主进程 + 渲染进程 |

两者共用 `createHandlers()` 与同一份界面代码，差异只在 `ShellAdapter`（打开文件/目录的实现）。

### 6.3 安全考虑

- Web 外壳只监听 `127.0.0.1`，每次启动用 `crypto.randomBytes` 生成 CSPRNG 随机 token 并注入页面；
  `/api/rpc` 与 WebSocket 升级均校验 token，防止本机其它网页（CSRF/CSWSH）调用高权限清理接口；
- 所有 HTTP 请求先校验 **Host** 头（只允许 `127.0.0.1` / `localhost` / `[::1]`），阻断 **DNS rebinding**；
  WebSocket 额外校验 **Origin** 必须等于界面自身 origin（无 Origin 的原生客户端放行）；
- 畸形 URL/非法百分号编码返回 400 而不是抛未捕获异常；WebSocket `maxPayload` 限制 1 MB；
  静态资源保留「目录 + 分隔符」边界校验（修复前缀误判）；
- 桌面外壳用 `sandbox: true` + `contextIsolation: true` + `nodeIntegration: false`，preload 只暴露最小 IPC；
  禁止新窗口（`setWindowOpenHandler` → deny）、拦截非白名单导航，界面 `index.html` 带 CSP；
- `app/open-path` 改用 `explorer` 参数数组（不经 shell），消除路径拼接导致的命令注入面；
- 外部插件分两种加载路径：
  - **原生 Cordis 插件（P1 默认）**：由 `PluginManager.installNativePlugin()` 通过 `ctx.plugin()` 加载，拥有完整 ctx（服务/事件/UI/窗口），与内置插件同权；持久化 `externalPath`，重启自动加载；
  - **旧式 worker cleaner 插件（兼容）**：v0.15.0 起 worker 内由 `worker-capability-guard.ts` 做 JS 层运行时能力守卫（默认拒绝 fs/network/subprocess，按 `plugin.capabilities` 在 setup 前放行；fsRoots 做 realpath/fd 校验；包装网络/子进程 API；清理 worker `process.env` 副本）；不获得清空白名单（`addClearRoot`），`targets` 必须落在能力声明的 `fsRoots` 内，仅白名单环境变量经 `workerData.env` 暴露；详见 [runtime-capability-guard.md](runtime-capability-guard.md)。
- 原生插件贡献 UI 时，卡片由宿主固定组件渲染，自定义页面走 sandbox iframe；插件窗口是独立 BrowserWindow（`nodeIntegration=false`/`contextIsolation=true`/`sandbox=true`，禁止导航）。

> 完整威胁模型（谁在防谁、插件信任模型、TOCTOU 等残余风险）见 [威胁模型与信任边界](threat-model.md)。

### 6.4 插件信任边界（如实说明）

- **内置插件 = 可信代码**：与内核同进程，安全依赖路径策略/补偿链等约定，而非沙箱；
- **原生外部插件 = 可信代码**：通过 `ctx.plugin()` 加载，拥有完整 Cordis/Node 权限，可注册服务、UI、窗口；持久化后随启动自动加载；
- **旧式 worker 外部插件**：v0.15.0 起在 worker 线程内有 **JS 层运行时能力守卫**（`worker-capability-guard.ts`）：
  - 默认拒绝 fs/network/subprocess；模块导入完成后、setup 前按 `plugin.capabilities` 更新策略；
  - 包装 `fs/fs.promises` 路径 API（fsRoots 规范化 + realpath 最近存在祖先、双路径、fd 白名单）、
    `http/https/http2/net/tls/dgram/dns` 与 `fetch/WebSocket` 等网络入口、`child_process` 各入口；
    清理 worker `process.env` 副本中的非白名单键；禁用 `process.binding` / `dlopen` / `worker_threads.Worker`；
  - 仍**不是 OS 沙箱**：无法防御原生扩展、Node 内部实现漏洞、CPU/内存耗尽或绕过 JS 层的攻击；
  - **只覆盖 legacy worker 插件**：v2 `plugin.json` 的 native Cordis 包插件仍在宿主进程内加载，只有 v0.14.0
    全包服务端脚本静态契约（检查/暂存/启用前复核），没有 Worker 化、也未经本守卫；
- 插件 iframe 页面/BrowserWindow 只是 UI 隔离，不改变“native 插件代码本身拥有宿主权限”的事实；
- 因此本系统的安全目标是「能力收窄 + 故障隔离 + 风险提示 + 删除链唯一入口」，**不是**「不可信 native 插件沙箱」；
  v0.15 的 worker 守卫不能宣传为 native 插件隔离或 OS 沙箱。下一阶段基线见 [current-baseline.md](current-baseline.md)。

## 7. 界面实现

- Vue 3 `<script setup>` + 轻量响应式 store（`packages/ui/src/api/store.ts`），不引入 Pinia；
- 数据流单向：RPC 请求 → store → 视图；进度靠事件推送更新，不做轮询；
- 页面：概览 / 清理 / 插件 / 历史与隔离区 / AI 建议 / 设置，以及插件自带的「插件页面」（沙箱 iframe，见 §14）；
- 结果表格分页（默认 100 条/页，可选 200/500）以避免上万行渲染卡顿；分组总览按「分类 → 任务」聚合，只渲染任务级行；
- 通过 URL hash 同步页面，便于深链接与自动化截图。

## 8. 性能优化点

| 优化 | 位置 | 效果 |
| --- | --- | --- |
| 目录内批量并发 `lstat`（默认 24） | `utils/walk.ts` | 4000 文件遍历 0.15 s（含校验） |
| 路径策略前缀树 + 热状态对象 | `core/domains/safety/path-policy.ts` | 单次校验 166 µs → **10.4 µs** |
| 服务引用按会话缓存 | `core/domains/engine/cleaner.ts` | 避免每项都经 Cordis 代理取服务（省 ≈10 µs/项） |
| 链接祖先检查按目录缓存 | `core/domains/engine/cleaner.ts` | 同目录文件只检查一次，避免重复 lstat（删除吞吐见性能基准） |
| 8.3 短名懒解析 + 模块级缓存 | `core/short-names.ts` | 每次启动不再付 35 ms；多实例复用结果 |
| 任务级并发（默认 3） | `core/domains/engine/cleaner.ts` | <!--cc:tasks-->38<!--/cc:tasks--> 个任务并行调度，完整扫描耗时见性能基准 |
| 增量目录枚举索引（v0.15.0，rule-pack 内存 LRU 4096） | `utils/walk-index.ts` + `plugins/rule-pack` | 复用未变目录的直接子项列表（目录 mtime+ctime 失效）；逐文件仍 lstat；减少重复 readdir，不缓存清理结果/规则判断 |
| 进度事件 120 ms 节流 | `core/domains/engine/cleaner.ts` | 避免 IPC/WS 洪泛 |
| 插件懒加载（`import()`） | `core/manifest.ts` | 启动只加载启用的插件 |
| 重复文件三级筛选 | `plugins/duplicates` | 只对同尺寸+同前缀文件做全量哈希，实测 342 MB/s |
| 删除并发池（上限 6） | `core/domains/engine/cleaner.ts` | 2 031 文件/秒（4000 个文件 1.97 s；v0.6.10 快照） |
| 系统信息缓存（5 s / 10 s / 60 s） | `core/domains/engine/system.ts` | 界面刷新不重复探测磁盘 |

> 性能数字均在 `pnpm bench` 中可复现，原始表格见 [性能基准](benchmark.md)。
> 其中「路径策略」一项是自测阶段发现并优化的（详见 [缺陷记录](defect-log.md) D-10）。

## 9. 测试策略

| 层次 | 方式 | 覆盖 |
| --- | --- | --- |
| 单元 / 集成 | Vitest（规模以 [项目事实表](project-facts.md) 为准） | 路径策略与攻击面、文件系统安全、长路径/UNC、引擎、插件管理、外部插件边界、隔离区、设置/历史、Host/Origin 鉴权、RPC、AI、规则纯逻辑 |
| 设计属性 | `tests/e7-unload.test.ts` / `tests/e8-dependency.test.ts` | E7 卸载无残留；E8 provider/consumer 依赖挂起与自动恢复（见 [E7](experiments/e7-unload-residue.md) / [E8](experiments/e8-dependency-response.md)） |
| 插件审计 | `scripts/audit-plugins.ts` | <!--cc:plugins-->13<!--/cc:plugins--> 个内置插件真实扫描 + 清理项契约不变量（只读） |
| 插件自测 | `scripts/check-*.ts` | 现有插件的定向验证（只扫描，清理只用 dryRun） |
| 冒烟 | `scripts/smoke.ts` | 内核启动 + 全插件加载 + 扫描 |
| 端到端 | `scripts/e2e-ui.mjs` | 启动真实 Electron，CDP 点击 6 个页面、触发真实扫描、收集 JS 异常 |
| 性能 | `bench/scan.bench.ts` | 启动/扫描/删除/隔离/哈希/内存 |

安全类用例（`path-attack`、`fs-safety`、`paths-normalize`、`host-server`、`batch1-hardening`）覆盖：
尾点/尾空格、`..`、正斜杠与混合分隔符、`\\?\` 长路径前缀、UNC/设备路径 fail-closed、8.3 短名、
大小写混写、前缀相同的兄弟目录、辖区内 junction 穿透、Host/DNS rebinding、Origin 跨站、
畸形 URL、设置原型污染、`addClearRoot` 边界。

AI 插件的测试使用本地 HTTP Mock：验证请求体（隐私约束：不含路径与文件名）、
JSON 解析（含 ```json 围栏）、字段兜底（风险值非法时降级为 caution）、
接口 500、超时、非 JSON 输出、环境变量凭据。

自测阶段、各功能迭代与批次安全加固共发现并修复 **76 个缺陷**（D-01~D-76），
记录在 [缺陷记录](defect-log.md)。其中 D-01（越界删除）、D-10（路径校验性能）、
D-19（DNS rebinding/Origin）与 D-26（清空白名单放大）具有代表性，可作为论文第 6 章
「测试发现的问题与改进」的素材。

## 10. AI 插件设计（接口可演进）

大模型接口是本系统里**变化最快**的外部依赖：DeepSeek 在 2026 年把 `deepseek-chat`
换成了 `deepseek-flash`，新增了思考模式开关（`thinking`）与推理等级（`reasoning_effort`），
并同时提供 OpenAI / Anthropic / Responses 三套兼容接口。
如果把这些写死在插件里，接口一改就得重新发版。

因此 AI 插件按「**稳定的业务逻辑 + 可替换的适配层 + 用户可改的配置**」三层来设计：

```
service.ts      业务：取画像 → 发请求 → 解析建议（不含任何厂商字段名）
  ├─ adapters.ts  形态适配：chat / messages / responses 的请求组装与响应解析
  ├─ http.ts      传输：超时、429/5xx 退避重试、错误归类（AUTH/RATE_LIMIT/TIMEOUT…）
  ├─ models.ts    模型发现：/models 动态拉取 + 内置目录兜底
  └─ config.ts    配置与参数映射：effort/jsonMode/paths/extraBody/extraHeaders
```

### 10.1 三种接口形态的字段映射

| 能力 | chat（OpenAI Chat） | messages（Anthropic） | responses（OpenAI Responses） |
| --- | --- | --- | --- |
| 端点 | `POST /chat/completions` | `POST /anthropic/v1/messages` | `POST /responses` |
| 鉴权 | `Authorization: Bearer` | `x-api-key` + `anthropic-version` | `Authorization: Bearer` |
| 系统提示 | `messages[0].role=system` | `system` 字段 | `instructions` |
| 输出上限 | `max_tokens` | `max_tokens` | `max_output_tokens` |
| JSON 输出 | `response_format:{type:'json_object'}` | 无原生支持 → 追加提示词 | `text.format:{type:'json_object'}` |
| 关闭思考 | `thinking:{type:'disabled'}` | `thinking:{type:'disabled'}` | `reasoning:{effort:'none'}` |
| 推理等级 | `reasoning_effort:low/high/max` | `output_config:{effort:...}` | `reasoning:{effort:...}` |
| 取文本 | `choices[0].message.content` | `content[].text`（拼 `type='text'`） | `output[].content[].text`（`type='output_text'`） |
| 取思维链 | `message.reasoning_content` | `content[].thinking` | `output[].content[].text`（`type='reasoning_text'`） |
| token 用量 | `usage.prompt_tokens/completion_tokens` | `usage.input_tokens/output_tokens` | `usage.input_tokens/output_tokens` |

`reasoningEffort` 在插件里抽象为 `auto/off/low/medium/high/max`（`medium` 映射为 `high`），
由 `applyEffort()` 按形态翻译成上表的具体字段 —— 换模型/换接口时业务代码不变。

### 10.2 配置即扩展点

| 变更类型 | 用户怎么做 | 需要改代码吗 |
| --- | --- | --- |
| 模型改名/新增模型 | 界面「获取模型」下拉选，或直接输入模型名 | 否 |
| 新增请求参数（如新的推理字段、缓存、工具） | 写进 `extraBody`（深合并、优先级最高） | 否 |
| 换网关/代理/自定义鉴权 | 改 `baseUrl` / `chatPath` / `extraHeaders` | 否 |
| 提示词调整 | 改 `systemPrompt` | 否 |
| 出现第四种接口形态 | 在 `adapters.ts` 增加一个分支（约 40 行） | 是 |

`extraBody` 的优先级高于插件生成的所有字段，因此厂商即使修改了默认行为，
用户也能在界面上直接覆盖，不需要等新版本。

### 10.3 模型发现与探测

- `GET {baseUrl}/models` 解析 `context_window`、`max_output_tokens`、`input_modalities`、
  `effort.supported_levels` 等能力信息；**2026-12-15 复验发现官方 `/models` 只返回 ID**，
  因此远端缺失字段由内置目录补齐（`mergeKnownModel`），远端显式能力优先；拉取失败回落到内置目录。
- `probe()` 发一条最小请求（“回复 OK”），返回 HTTP 状态、耗时、模型原文，
  用于快速定位「Key 错 / 地址错 / 模型名错 / 参数不兼容」。
- 实测（2026-10，`deepseek-flash`）：probe 约 140~350 ms；
  完整分析 `effort=high` 约 7~8 s（输出 ~1370 token，其中思维链 ~850），
  `effort=off` 约 4 s（无思维链）—— 关闭思考能省一半时间，适合交互式场景。
  2026-12 复验（V4.1 Flash，真实 Key）：probe 约 0.3–1.3 s；带完整画像的流式分析约 10–16 s
  （输出 1.8K–3.7K token，其中思维链 1.3K–3.1K）；工坊工程计划约 8–10 s，富插件生成约 40–110 s。

### 10.4 两个实测踩到的坑

1. **`messages` 形态的路径拼接**：其 `baseUrl` 必须是 `.../anthropic`，
   但用户通常只填 `https://api.deepseek.com`，直接拼默认路径会得到
   `.../anthropic/anthropic/v1/messages` → 404。现在 `resolveChatUrl()`
   会把默认路径 `/v1/messages` 与缺省的 `/anthropic` 前缀自动对齐。
2. **延迟计时点**：非流式响应可能先回响应头、后回 body，
   若在 `fetch` 返回时计时，会把 8 秒的生成过程显示成 0.2 秒。
   `requestJson()` 改为读完 `response.text()` 再计时。

### 10.5 2026-12-15 V4.1 Flash 适配记录

1. **`/models` 元数据缺失**：官方只返回 `{id, object, owned_by}`；旧逻辑用远端条目替换内置目录，
   导致 1M 上下文/393K 输出/视觉/推理等级丢失，模型状态与工坊上下文窗口退化为 128K。
   现 `mergeKnownModel()` 用内置目录补齐缺失字段、远端字段优先（`tests/ai-model-metadata.test.ts`）。
2. **模型版本写法**：`deepseek-v4.1-flash` 不是合法请求 ID（HTTP 400 列出 `deepseek-flash`/`deepseek-v4-pro`）；
   `LEGACY_MODEL_ALIASES` 增加 v4.1 常见写法，界面/日志提示迁移。
3. **SSE 字节上限与 usage**：token 级 SSE 的 JSON 框架使实际字节数远高于正文；按 `maxTokens*12` 限制
   会在长回答/长代码生成时误判超限并回退。现使用 `streamResponseLimit()`（8–64MB），chat 流式请求带
   `stream_options.include_usage`，解析 usage chunk，顾问流式分析 usage 不再为 0（`parseSseUsage`/`mergeUsage`）。
4. **工坊规划阶段**：`max_tokens` 原上限 4000 被 V4.1 Flash 思维链吃满 → “工程规划阶段输出被截断”；
   现预算 8K–32K，截断自动翻倍重试，校验/类型错误带反馈重试；`scanScope`/`risks`/`tests` 容忍字符串或对象数组；
   计划与草稿文件树比对忽略宿主生成的 `plugin.json`；草稿 `notes` 优先取工具参数 `notes`。
5. **生成能力与边界**：提示词/契约增补 worker 服务子集、`export function Config(raw)` 约定、禁止自定义
   `clean` 回调、丰富度要求；真实深度测试覆盖多文件 cleaner（Config + 覆盖证据 + 声明式 UI）、
   独立页面 widget、active 定时通知、modify/repair、危险能力请求的安全替代，详见
   `docs/verification/ai-deep-testing-2026-12-15.md`。
6. **配置上下限放宽（v0.20.2）**：面向未来更强模型，`packages/shared/src/ai-limits.ts` 成为唯一事实来源：
   输入预算 131,072–4,194,304（默认 262,144）、输出预算 131,072–1,048,576（默认 131,072）、
   超时 10s–30min（顾问默认 300s、工坊默认 600s）、重试 0–10（默认 2）、未知模型回退 1M/393K、
   流式响应上限 16–256MB、非流式 4–64MB；配置、服务收敛、工坊、UI 与脚本同步。配置预算不是模型真实能力，
   实际仍按 `/models`/内置目录的上下文与输出上限收敛。

### 10.6 2026-12-18 工坊运行时测试器 MVP（v0.21.0）

1. **契约与 RPC**：`packages/shared/src/workshop-runtime.ts` 定义 `WorkshopRuntimeTestReport` 与步骤/问题/日志结构；
   `ApiMap` 新增 `ai/workshop/runtime-test`（<!--cc:rpc-->84<!--/cc:rpc--> 个 RPC），宿主 `createHandlers` 校验草稿后调用
   `runWorkshopRuntimeTest()`。
2. **子进程与临时环境**：宿主在 `os.tmpdir()` 创建临时候选目录（经 `realpath` 规范化），写入通过
   `validateAiPluginPackage` 的草稿包与夹具（临时 `Temp`/`Roaming`/`Home`），启动独立子进程
   `workshop-runtime-child.ts`（桌面构建另产 `workshop-runtime-child.mjs`）。子进程以临时 dataDir +
   夹具启动最小内核（不加载内置插件），环境变量 `TEMP/TMP/TMPDIR/LOCALAPPDATA/APPDATA/USERPROFILE/HOME`
   指向夹具并剔除密钥/凭据；宿主 60s 硬超时后终止子进程，父进程和主 dataDir 不受插件影响。
3. **真实 worker 验证**：仅支持外部 v2 `cleaner/widget/active`（走真实 worker_threads）；依次执行安装、
   启用（必须 `active` 且 `runtime=worker`）、Config 默认值/热更新、任务注册、只读扫描（只调用 `scan`，
   **从不调用 `clean`**）、UI resolver、命令、禁用（状态停止且任务/UI 回收）、卸载（记录消失）。含第三方依赖、
   `desktop/integration` 或静态校验失败时返回 skipped/failed 报告；报告把临时路径脱敏为
   `<data>/<package>/<fixture>/<tmp>`，并按文件名/堆栈尽量把问题定位到草稿文件。
4. **日志驱动修复**：`AiWorkshopRuntimeReport.vue` 展示步骤/问题/脱敏日志；带 `file` 的问题可点击
   「用日志修复此文件」，`ai-workshop-runtime-repair.ts` 汇总静态校验错误 + 运行时错误 + 失败步骤/日志摘录，
   交给既有 `ai/workshop/repair-file`；模型输出仍先进入 Diff 预览，人工确认后才应用，应用后草稿指纹使旧报告
   自动失效并重新校验。提示词仅在 `buildWorkshopProfilePrompt` 增加运行时测试器提醒，契约/schema 不变。
5. **边界**：测试器是临时环境 smoke test，不是 OS 沙箱/安全认证/安装授权；worker_threads 仍共享宿主进程与
   Node；env 重定向引导扫描临时夹具，但不能禁止插件硬编码读取真实目录（只读）；MVP 不安装依赖、不删除。

### 10.7 2026-12-19 可信内置 A 类插件 Worker-first（v0.22.0）

1. **迁移范围**：仅 v0.20.2 评估的 A 类 4 个纯扫描插件 `shortcuts` / `large-files` / `duplicates` /
   `empty-dirs`；B 类（`recycle/startup/registry/leftovers`）与 C 类（`rule-pack/scheduler/ai/ai-workshop`）
   保持宿主进程内（共 8 个）。`source` 仍为 `builtin`、不可卸载；任务 id/风险/defaultSelected/生命周期不变。
2. **可信内置 worker 包**：每个 A 类插件 `src/worker-entry.ts` 复用原 setup/扫描逻辑（`large-files`/
   `duplicates`/`empty-dirs` 抽取 `setup*Plugin()` 与进程内入口共用）；`scripts/build-builtin-workers.mjs`
   用 esbuild 生成自包含 ESM `builtin-workers/<id>.mjs`（不残留 `@cordclean/*` 导入），提交产物并由
   `pnpm plugins:check` 检查 drift；`scripts/build-desktop.mjs` 复制到 `apps/desktop/dist/builtin-workers/`。
   `scripts/plugins/builtin-plugins.json` 显式登记 `runtime=worker` / `workerEntry` / `workerKind` /
   `workerServices`，生成到 `manifest.ts`（仍只有懒加载 import，不扫描目录、不执行代码）。
3. **加载与边界**：`PluginManagerService` 为 `runtime=worker` 的内置记录保存 `record.builtinWorker`，启用时走
   同一 `NativeWorkerProxy`（worker_threads + RPC façade）；任务以内置 id 注册、只支持 `scan` 候选，删除仍由
   宿主唯一入口执行；`CORDCLEAN_BUILTIN_WORKER=0` 或产物缺失时回退进程内；`CORDCLEAN_NATIVE_WORKER=0` 仍为
   外部 worker 的全局回退。**worker_threads 不是 OS 沙箱**；可信内置 worker 包不经过外部安装审批，但无删除权。
4. **设置快照推送**：`NativeWorkerProxy.updateSettings()` 发送 `settings-changed`；worker 内
   `ctx.settings.onChange` 真实可用，更新只读 `settings` 快照而不重启 worker；宿主 `PluginManagerService`
   订阅 `ctx.settings.onChange` 向所有运行中的 worker 广播 `workerSettings(record)`。`large-files`/
   `duplicates`/`empty-dirs` 继续在扫描开始时读取 `settings.analysis.*`/`scan.*`，设置变更后重新声明
   `pathPolicy` 辖区；`PUBLIC` 加入插件环境白名单。
5. **验证**：`tests/builtin-a-workers.test.ts` 7 用例（产物/manifest 元数据、4 插件夹具扫描、shortcuts 配置热更新、
   large-files 实时 settings 新根、回退开关）；既有 4 插件契约与 native worker 测试保持通过；
   [verification/builtin-a-workers-2026-12-19.md](verification/builtin-a-workers-2026-12-19.md)。

### 10.8 2026-12-19 B 类 privileged worker 与 C 类 trusted-core（v0.23.0）

- **B 类迁移**：`recycle/startup/registry/leftovers` 以薄 `worker-entry.ts` 复用原插件定义（含 Schemastery Config/自定义 clean），生成自包含 `builtin-workers/*.mjs`（8 个内置 worker 产物总量）；信任清单登记 `runtime=worker`、`workerCustomClean=true`。
- **受控 custom clean 桥**：`NativeWorkerProxy` 仅对 `allowCustomClean` 的可信内置 worker 接受 `ctx.cleaner.define({clean})`；宿主把 `clean(items, cleanCtx)` 经 `runtime.clean()` 发给 worker，支持取消（`clean-cancel`）；`cleanCtx.deleteInternal` 经 `hostCall(executor.deleteInternal)` 调用宿主执行器并校验 reason；`systemCallForWorker` 对非可信 worker 拒绝该方法；外部 worker 仍不可定义 clean。
- **B 类边界**：注册表/.reg 备份/计划任务/原生子进程等仍在可信内置插件代码中执行（worker_threads，非 OS 沙箱）；宿主仅代理 deleteInternal 与既有执行器安全链；不等同于把所有特权操作都 broker 化。
- **C 类收口**：`rule-pack/scheduler/ai/ai-workshop` 显式 `runtime: in-process` + `trustTier: trusted-core`、无 worker 产物；迁移它们需要把 rules/evaluator/plugins/settings 写/AI/窗口等高权限服务暴露给 worker，本轮明确不做并记录为架构决策；提示词事实同步为“8 个可信内置 worker（A+B），C4 与 desktop/integration 进程内”。
- **验证**：`tests/builtin-b-workers.test.ts` 4 用例（元数据/产物、B 生命周期、C 进程内、clean 桥 dry-run + deleteInternal 代理 + 未授权拒绝）；详见 [verification/builtin-bc-workers-2026-12-19.md](verification/builtin-bc-workers-2026-12-19.md)。

### 10.9 2026-12-19 B 类注册表/备份宿主 broker 与清理页“维护计划预览”（v0.24.0）

- **注册表/备份 broker**：`@cordclean/utils` 的 `reg`/`powershell`/`ensureBackupDir` 在 worker 内检测 `globalThis.__cordcleanRegistryBroker`（仅 `allowRegistryBroker` 的可信内置 B 类 worker 由 worker 脚本注入）→ `hostCall('broker.*')` → 宿主 `callRegistryBroker`。允许方法：`reg`（仅 query/export/delete/add，参数长度限制）、`powershell`（≤120k 字符）、`backup.ensureDir`（宿主 mkdir）；宿主 `systemCallForWorker` 对未授权 worker 拒绝；`deleteInternal` 仍由独立代理 + 宿主执行器校验。B 类注册表读取/导出/删除与备份目录创建由此离开 worker 本地子进程；`.reg` 导出文件在宿主写入；`runCommand`（如 schtasks）等非注册表命令仍由可信插件 worker 执行（非 OS 沙箱）。
- **维护计划预览**：`buildMaintenancePlanPreview({preflight,currentItems,selectedIds,dryRun,taskCount})` 生成只读摘要：操作数/预计释放/任务数/处理方式/项目构成/恢复性（回收站或隔离区可恢复，永久删除不可恢复）/风险计数/额外确认（永久删除、高风险、谨慎、强制隔离、回退、失效选择、扫描告警、仅预演）；`CleanView.vue` 展示只读卡片，`data-testid="maintenance-plan-preview"`；不新增 RPC、不改清理执行/选择/导航；E2E 在扫描默认推荐选择后校验字段。
- **测试**：`tests/clean-preflight.test.ts` 维护计划 2 用例；`tests/builtin-b-workers.test.ts` 注册表 broker/scan 用例；详见 [verification/maintenance-broker-2026-12-19.md](verification/maintenance-broker-2026-12-19.md)。

### 10.12 2026-12-20 外部 v2 的 OS 级隔离生产运行时（v0.28.0 起；v0.29.0 参照 DSH 加固）

- **范围**：仅 Windows 外部 v2 cleaner/widget/active；12 个可信内置 worker 仍 worker_threads，desktop/integration 与旧式 native 仍在宿主进程内。
- **传输**：新增 `packages/core/src/domains/kernel/os-sandbox.ts` 与 `scripts/os-sandbox/OsSandboxLauncher.cs`（编译为 `os-sandbox-launcher.exe`）；`NativeWorkerProxy.createOnTransport(transport, options)` 让同一份 NativeWorker 运行时既可跑 worker_threads，也可跑受限子进程（stdio 换行 v8 行协议适配 parentPort；插件 stdout 重定向 to stderr）。
- **边界**：受限令牌/Low IL/每插件能力 SID ACL 仅允许写/删 `dataDir/os-sandbox/<safe-id>-<hash>/work`；**v0.29.0 参照 DSH：world `FILE_DELETE_CHILD` 仅 `ContainerInherit` 拒绝（封死借父目录权限删除；无文件级 DELETE 授权时测到拒绝）、先 `CREATE_SUSPENDED` 创建后 `AssignProcessToJobObject` 再 `ResumeThread`**；Job kill-on-close + 256MB 进程内存上限；父进程死亡 helper 终止 Job（实现，未单独验收）；ACL 授权/撤销幂等（含 deny 规则）；子进程 env 白名单（不含 API Key/Token/NODE_OPTIONS）；`CORDCLEAN_OS_SANDBOX=auto|required|off`（Windows 默认 auto；required fail-closed；off/helper 缺失回退 worker_threads）。
- **残余**：读、网络、Node 子进程未隔离（子进程可创建，后代继承 Job；受限孙进程 NAMED pipe stdio 可能 EPERM）；cmd.exe 工具兼容性残差；无 CPU/IO/句柄配额；Job breakaway/ACL 篡改/Everyone/硬链接/ACL 可写路径等未穷尽安全验收；helper 未签名；**不是完整 OS 沙箱**。详见 [os-isolation-runtime.md](os-isolation-runtime.md)。
- **测试**：`tests/os-isolation-runtime.test.ts` 7 用例（v0.29.0 新增 DSH deny 与分离后代回收）；Electron E2E 临时外部 widget 实测 `runtime=os-sandbox`。

## 11. 规则库：让内容与代码分离

清理工具的规则会持续增长（新软件、新版本、新缓存目录），如果每个清理域都要写一个插件，
`src/plugins/` 迟早会变成第二个"规则地狱"。因此本系统在插件层之上再引入一层**规则库**：

```
catalog.json / 用户规则（数据）
        │  规则包插件 rule-pack 读取并校验
        ▼
  ctx.rules.register(ctx, rules)     ← 登记即副作用，归属规则包 fiber
        │  一个分类 = 一个清理任务（rule:<category>）
        ▼
  scan(rule) → 候选（clear_dir / glob / find_dirs …）
        │
        ▼
  ctx.evaluator.evaluate(candidates) → risk / suggest / reason
        │
        ▼
  内核：路径策略 → 清理引擎（清空/删除）
```

### 11.1 数据模型

一条规则由「分类 + 目标 + 风险 + 来源」组成，目标支持 **7 种全部已实现**的类型：

| 类型 | 语义 | 典型用法 |
| --- | --- | --- |
| `clear_dir` | 清空目录内容、保留目录 | `%TEMP%`、Chrome `Cache` |
| `delete_dir` | 删除目录本身 | 已知可整体删除的缓存目录 |
| `glob_files` | 按模式匹配文件 | `thumbcache_*.db` |
| `glob_dirs` | 按模式匹配目录 | `net_*`（微信多实例） |
| `files_by_rule` | 按大小/年龄筛选 | Downloads 中 180 天前的大文件 |
| `find_dirs` | 按目录名递归查找 | 散落的 `node_modules`/`dist` |
| `compact_db` | SQLite 数据库压缩（VACUUM，不删数据） | 浏览器 History/Favicons |

条件字段：`olderThanDays`、`minSizeMb`、`maxDepth`、`excludeDirs`、`deepOnly`、
`skipIfInUse`、`requiresAdmin`、`paths`/`bases`（多候选）。

### 11.2 安全上的三个决定

1. **辖区照旧**：规则包在 `setup` 里把每条规则的根目录登记进路径策略，
   未登记的路径内核仍然拒绝——规则是"申请"，不是"授权"；
2. **清空白名单**：`C:\Windows\System32\LogFiles` 这类目录受保护但内容可重建，
   用 `addClearRoot()` 只放行"清空内容"，目录本身仍不可删；
3. **默认收紧**：高风险分类（浏览器密码/Cookie、Windows.old、Downloads 大文件）
   与 `deep_only` 规则默认不装载，需在设置里显式打开。

### 11.3 与论文 v4.0 的对应

| 论文设计 | 本实现 |
| --- | --- |
| 5.2 规则契约（CleanRule/ScanTarget） | `packages/shared/src/rules.ts` |
| 6.2.1 规则注册归属申请者 | `ctx.rules.register(scope, rules)`，`scope.effect()` 注销 |
| 5.4 可替换评估器 | `ctx.evaluator`（heuristic 默认，可注册 AI 适配器） |
| 场景插件登记规则 | `rule-pack` 按分类登记规则并生成任务 |
| 新增清理域零改动 | 加一段 JSON 即可，内核/插件代码不变 |

### 11.4 已导入规模

从 PC-Cleaner **v0.9.11**（规则数据 0.9.9）初始导入；2026-11-24 参考 **v0.9.19** 扩充 10 条安全规则并校正风险等级（见 [扩展记录](verification/rule-pack-pc-v0919.md)）。`catalog.json` 为 **<!--cc:catalogCategories-->28<!--/cc:catalogCategories--> 个分类 / <!--cc:catalogRules-->265<!--/cc:catalogRules--> 条规则**，
`extra.json` 为 <!--cc:extraCategories-->9<!--/cc:extraCategories--> 个分类 / <!--cc:extraRules-->130<!--/cc:extraRules--> 条规则，两套合计 <!--cc:ruleCategories-->37<!--/cc:ruleCategories--> 类 / <!--cc:rules-->395<!--/cc:rules--> 条（默认装载 35 类 / 344 条）（同一目标可能被多个分类引用）。
7 种目标类型全部已实现，**不存在“未实现类型”**；`scripts/audit-rules.ts` 目前只审计 `catalog.json`
（报告见 [规则库审计报告](rules-report.md)）。默认装载以 `rules.includeDeep=false` 为准：标记 `target.deepOnly` 的 51 条不装载，其余 35 类 / 344 条生效（`office_caches`、`media_caches` 两类全为 `deepOnly`，整类不装载）；打开 `includeDeep` 后为 <!--cc:ruleCategories-->37<!--/cc:ruleCategories--> 类 / <!--cc:rules-->395<!--/cc:rules--> 条。风险等级只有 `safe`/`caution`/`risky`，无 `high`/`critical`，因此 `risky` 类（浏览器隐私、Windows.old、Downloads）**仍会装载**，只是不默认勾选。

## 12. 补偿链与唯一删除入口

删除不可回滚，框架的 effect 也救不了"已经删掉的文件"。因此本系统把删除前的检查
显式化为一条**补偿链**，并让执行器只接受过链令牌：

```
清理项 ──► compensate.issue()：①规范化 ②黑名单 ③白名单 ④条件/链接 ⑤预览一致性 ⑥预算 ⑦回收站
                              │ 通过 → CleanTicket（私有 brand，外部无法伪造）
                              ▼
                        executor.execute(ticket)
                              │ 逐项复核，不信任令牌内容
                              ├─ recycle   → PowerShell 批量 SendToRecycleBin
                              ├─ quarantine→ 隔离区（可恢复）
                              ├─ delete    → 永久删除
                              └─ compact   → SQLite VACUUM（不删数据）
```

> 内部维护路径（回收站 `$I/$R`、启动项快捷方式、隔离区、日志、插件 staging）不走补偿链，但也不再由插件直接 `fs.unlink`：执行器提供 `deleteInternal(path, reason)` 受控通道，按 reason 校验前缀后删除并记日志；`plugin-installer` 暂存/插件包、`mover` 删源也已接入（cleanup/deleteSource 回调，见 defect-log D-74/D-76）。

### 12.1 七步链的判定

| 步骤 | 做了什么 | 失败结果 |
| --- | --- | --- |
| ① 规范化 | `normalizePath` + `canonicalizePath`，拒绝相对路径/盘符根 | `normalize` 拒绝 |
| ② 黑名单 | 路径策略（前缀树）判定受保护目录 | `protected` 拒绝 |
| ③ 白名单 | 必须命中插件登记的辖区；`action=clear` 走清空白名单 | `outside` 拒绝 |
| ④ 条件 | 只处理文件/目录；链接祖先检查阻断 junction 穿透；文件占用探测 | `in-use` / `protected` |
| ⑤ 预览一致性 | 文件大小与扫描时不一致 → 跳过；不一致比例 > 5% → 整批中止 | `changed` / `changed-ratio` |
| ⑥ 预算 | 单次 ≤ 5 万项 / 20 GB（可配置） | `budget` 整批拒绝 |
| ⑦ 回收站 | 按卷探测 `$Recycle.Bin`；不可用且允许回落 → 逐项改走隔离区 | `recycle-unavailable` |

令牌是模块私有 `Symbol` 标记的类实例：`isCleanTicket()` 做运行期身份校验，
类型标注挡不住 `any`，所以执行器在每次执行前还会逐项 `recheck()`（规范化 + 策略 + 存在性）。

### 12.2 诚实计量

| 指标 | 含义 | 计量方式 |
| --- | --- | --- |
| `freedBytes` | 真正从磁盘消失的字节 | 永久删除/清空后按实际删除量；VACUUM 按前后文件大小差 |
| `recycledBytes` | 进了回收站的字节 | 回收站回执成功的项按扫描体积累计（不虚报为释放） |
| `quarantinedBytes` | 进了隔离区的字节 | 隔离区移动成功的项 |
| `vanished` | 扫描后已不存在的项 | `stat` 失败，单独计数，不计入释放 |
| `skipped` | 条件不满足/预览变化被跳过的项 | 结构化拒绝原因 |

这解决了旧实现"用扫描体积当释放量"的虚报问题，也让界面能说清楚
"这 3 GB 是进了回收站，还是真的释放了"。

### 12.3 与论文 v4.0 的对应

| 论文 | 本实现 |
| --- | --- |
| 表 5-2 补偿链七步 | `packages/core/src/domains/safety/compensate.ts` |
| 令牌化唯一入口 | `CleanTicket` + `isCleanTicket()` + `executor.recheck()` |
| 回收站批量执行 | `domains/safety/recycle-bin.ts`（JSON 清单 + PowerShell 批量 + 逐项回执） |
| 诚实计量 | `CleanReport.recycledBytes / quarantinedBytes / vanished / skipped` |
| 高风险进隔离区 | `settings.clean.highRiskQuarantine`，引擎按风险拆两批执行 |
## 13. 工程折中与反思

1. **顺序加载插件**：为换取任务归属的零侵入，牺牲了并行加载速度（实测差异 < 20 ms，可接受）；
2. **不引入 ORM/数据库**：历史用 JSONL 追加写，隔离区用目录 + manifest，简单且可人工修复；
3. **保守策略**：`Program Files` 残留只报告不删除，牺牲一部分清理收益换取安全；
4. **AI 只做建议不做执行**：模型输出不直接触发删除，必须由用户勾选，避免「幻觉导致误删」；
5. **未做插件市场**：目前插件为内置包，`PluginManifestEntry` 已预留 `source: 'external'` 字段，
   后续可通过扫描插件目录加载第三方包（需配合签名校验）。

## 14. 插件页面与壳层自托管

### 14.1 插件页面的两个入口来源

- **清单 `ui.pages`**：插件包内声明页面（v0.7.0 起），宿主按 `id` 路由到 `#plugin/<plugin>/<page>`；
- **`client.nav` 入口元数据**（v0.12.0）：插件可声明侧边栏分组、`label`、`icon`、`order`，宿主只做排序、去重与启用态过滤，不在宿主代码里写死插件名。

四条硬约束：

1. 页面只在沙箱 iframe（`sandbox="allow-scripts"`，无 `allow-same-origin`）里渲染，页面拿不到宿主存储与 Node 能力；
2. 页面与宿主只走 `postMessage` 契约，宿主只认已登记 `resolverId` 与已知 `type`；
3. 深链接进入前校验插件 id、启用态与页面声明，任一不满足即回落默认页；
4. 插件停用/卸载后页面失效，不保留可继续调用的通道。

```
#plugin/<pluginId>/<pageId>
  → parsePluginPageRoute → 校验启用态/页面声明 → PluginPageView(iframe)
  → 页面 postMessage(cordclean/plugin-page) → 宿主 resolve → plugin-page-result
```

### 14.2 核心页面也走贡献：core-pages / core-shell / compose-shell

- `shell/core-pages.ts`：核心页面以数据形式声明（id/title/icon/分组/顺序），`NAV_AREAS` 由它派生，不再在 `App.vue` 里维护 `views` 映射；
- `shell/core-shell.ts`：`CORE_SHELL_VIEWS` 解析视图组件，`CORE_SHELL_PAGE_META` 提供标题与图标；
- `shell/compose-shell.ts`：`composeShellNavigation(核心分组, 核心页面, 插件入口)` 把两类来源合成一个导航模型，`filterShellGroups` 负责搜索过滤。

这样核心页面与插件页面在导航层是同一等公民：新增核心页只改数据，新增插件页只改插件清单。

### 14.3 AI 全流程步骤条的状态来源

`AiFlowSteps` 只负责呈现，状态全部来自真实流程：AI 顾问为「选择目标 → 采集上下文 → 调用模型 → 审阅建议 → 执行/回滚」，工坊为「描述需求 → 生成草稿 → 静态检查 → 安装/试运行」；`aria-current` 标记当前步，`is-done` / `is-error` 由 RPC 结果与静态检查报告驱动，不做假进度。

## 15. 2026-12-20 界面与插件组织收口（v0.30–v0.33）

### 15.1 界面：组件包装器与布局几何

- `packages/ui/src/components/ui/`：`CcButton/CcInput/CcSelect/CcMenu/CcModal/CcTooltip` 只包装 Element Plus 原语，透传 attrs/事件/v-model/插槽；业务模板不直接调用六个 Element 原语。`DetailMarkdown.vue` 用模板文本节点渲染标题/段落/列表/引用/代码等，不使用 `v-html`。
- 视觉 token 位于 `packages/ui/src/styles.css`：设置卡片 `.cc-card` 全断点 R20；模式弹窗 R28、`border:0` + `--cc-elevation-prominent`（0.5px 发丝线）；≤1200px 设置网格 2→1 列。`UiSlotOutlet.vue` 取代 `PluginOverviewCards.vue`。
- `scripts/e2e-layout-audit.mjs` 在真实 Electron 中跑 7 页 × 5 状态 = 35 个页面状态 + 宽/窄弹窗，断言无横向溢出、卡片 R20、弹窗 R28、设置列数/侧栏宽度。**960/600px 是 CDP viewport 模拟**；Electron 原生窗口 `minWidth:1080`。v0.31.1 起审计以 `CORDCLEAN_E2E_HIDDEN=1` 在屏幕外 `opacity:0` 渲染，不向桌面显示测试窗口，并清理 device metrics override。

### 15.2 Bundle 展示元数据与只读 RPC

- `bundles/official/bundle.json` 声明官方 bundle 展示与成员；`locale/<lang>.json`（最多 16×64KiB）和详情 Markdown（≤256KiB）由 `pnpm plugins:generate` 读取/校验并编译进 `BUILTIN_BUNDLE`。
- 外部 v2 `plugin.json` 可选 `icon`、`locale`、`detail`；`readPluginDisplayMeta()` 按 realpath 约束读取包内 locale/详情，回退链：请求语言前缀 → manifest 默认语言 → en-US/en → 任意可用 locale；缺字段回退 manifest；损坏/越界/缺失只产生 `display.diagnostics`、不阻止加载。
- `PluginInfo.display` 暴露 locale/availableLocales/title/description/iconDataUrl/detail/diagnostics；UI 插件卡本地化并展示详情 R28 弹窗；只读 `plugins/bundle` RPC（RPC 84）返回 `PluginBundleInfo`。展示元数据不是签名/信任证明。

### 15.3 声明式 list slots 与 JSON bundle patch

- **slots**：共享 `UI_SLOT_NAMES`（`overview.cards`、`overview.banners`、`overview.system`、`plugins.header`，v0.34.0 新增 `overview.system`）、`UI_SLOT_DEFINITIONS`、`UiSlotContribution`、`normalizeUiSlotContributions()`；`UiContributionService.register()` 校验并保存 `contributions.slots`；`UiSlotOutlet.vue` 通过既有 `ui/contributions` RPC 拉取，合并旧 `overviewCards` 与新 slots，按 `order` 升序、按需 `ctx.ui.resolve`、fallback、定时刷新（后台暂停轮询、切回立即补采、同卡不叠加并发；v0.35.0 起每秒本地时钟驱动 uptime 走时与信息更新时刻）；类型支持 `metric/text/list/progress/info`。info 的 `rows` 继续按两列键值网格渲染（≤24 行、异常行安全跳过）；可选 `dashboard` 经 `ui-info-model.ts` 校验后由 `UiInfoDashboard.vue` 渲染运行时长、进度条、趋势柱、磁盘容量条和分组档案，非法结构安全回退 rows。v0.36.0 起 `defineCleanerPlugin({ contributes })` 保留共享 `PluginUiContributions`，worker 插件可从入口导出 `contributes`（`large-files` 2.0 首例），进程内回退/原生加载在 `PluginManager.finishEnable()` 中统一登记，已在 apply 内自行 `ctx.ui.register` 的插件不重复登记；`PluginsView.cardsFor()` 同时统计旧 `overviewCards` 与 `overview.*` slots，插件卡可跳到概览查看声明式卡片。禁用/重载/卸载随插件贡献自动注销。只承载受控声明式卡片，不注入任意 Vue/React 组件或 HTML。
- **bundle patch**：`bundles/official/cordis.patch.json`（顶层条目数组，`insert` 行 + 按 id 更新 `disabled/config`）由 `bundle.json.patch` 引用；`scripts/plugins/generate-builtin-manifest.ts` 用共享 `parseBundlePatchDocument`/`resolveBundlePatchLayers` 校验受信 id/成员/纯 JSON config 并输出 `BUILTIN_BUNDLE_PATCH`；`core/domains/kernel/bundle-patch.ts` 的 `resolveBuiltinBundleManifest(dataDir)` 依次应用官方层 + 可选 `dataDir/bundle.patch.json` 用户层，映射为 `PluginManifestEntry.defaultEnabled`/`bundleConfig`，用户已保存 settings 优先；无效/含 `!!js` 用户层整层忽略并告警，不阻止启动。无 YAML/表达式/动态模块/HMR/delete/多 profile；外部 v2 包不是 patch 行。

### 15.4 AI 双插件提示词/知识同步（v0.33.0）

- `PLUGIN_SYSTEM_PROMPT`（`plugins/ai/src/draft.ts`，顾问插件生成与工坊共用）与 `buildPluginProjectBrief()`（`ai/src/service-context.ts`）新增 slots 与展示元数据契约；`WORKSHOP_PACKAGE_CONTRACT` 新增 2.1（icon/locale/detail、locale 文件/详情上限/回退）与 8.6（slots 字段、当时三锚点／v0.34 起四锚点含 `overview.system`、order/resolve/fallback、校验失败/兼容）；`buildWorkshopProfilePrompt()` 与工坊规划 prompt 同步；`WORKSHOP_KNOWLEDGE` 新增 `plugin-ui-slots`、`plugin-display-metadata`、`bundle-patch` 知识片段并更新 `manifest-v2`/`plugin-ui-api`；`prepareWorkshopDraft()` 保留合法 `icon/locale/detail` 与 `contributes.slots` 预览 id，非法/缺失文件以 repair 移除。顾问分析契约 v5、工坊上下文 schema 常量 6 不变。详见 [ai-plugins-overview.md](ai-plugins-overview.md) 与 [ai-prompts.md](ai-prompts.md)。

### 15.5 电脑信息独立插件与实时仪表盘（v0.34.0；v0.35.0 升级 2.0）

- `packages/plugins/system-info/` 是可信 in-process widget，`inject:['ui','system']`，在 `apply` 中通过 `ctx.effect` 注册 `ctx.ui.register('system-info', contributes, 'widget')` 和 `ctx.ui.resolve('system-info','system-overview', ...)`；`contributes.slots` 使用 `overview.system` + `type:'info'` + `refreshMs:1000`（v0.36.0 起每秒采样），并在 `overview.system` 可选 `dashboard` 字段中输出结构化仪表盘数据，同时保留 `rows`（≤24 行）兼容旧式网格。
- 数据采集：CPU 使用率由 `os.cpus()` 总体与每核时间差计算（插件启用先记基线），保留最多 24 次总体趋势并在硬件档案中展示各线程负载；内存占用每轮实时计算；磁盘容量来自 `ctx.system.live()` 的 `statfs`；运行时长以 `{ seconds, collectedAt, bootAt }` 传给宿主，由本地时钟每秒外推、不额外发 RPC；Windows 硬件档案（物理核心/线程、L2/L3 缓存、GPU、主板/整机、电池）经固定只读 PowerShell/CIM 命令采集（8 秒超时），成功缓存 5 分钟、失败 10 秒后重试且不阻塞首帧；网络摘要来自 `os.networkInterfaces()`（不联网）；主机运行时/PID/RSS 来自 `process`。卡片只读 `ctx.system.info()/live()`、Node `os` 与上述固定只读 CIM 查询，不清理、不联网、不写文件；禁用/重载/卸载自动撤回贡献。
- 概览模板（v0.36.0 起）：4 张统计卡在宽屏一行（`overview-stats`：≥1201px 4 列、≤1200px 2 列、≤820px 1 列）；`overview.system` 通栏紧随其后并同时承载完整磁盘容量条，独立的「磁盘使用情况」卡已移除（磁盘总量/可用与 ≥90% 告警仍由统计卡 + 顶部 alert 保留，`system-info` 插件禁用也不会丢失磁盘告警）；顺序为告警/banners → 4 统计卡 → 电脑信息仪表盘 → HealthWorkflowCenter → 插件卡片（含 large-files 2.0 摘要）→ 最近清理。`UiSlotOutlet` 对 info 不渲染插件名/嵌套边框，标题图标 `monitor`、右侧显示“实时状态与设备档案”不计贡献数；`UiInfoDashboard.vue` 的 KPI/分组网格在窄宽度自动降列；旧式 `rows` 网格继续支持 ≤980px 单列。
- 插件/清单/契约：插件版本 2.0.0；内置插件仍 13（12 worker + 1 in-process）、默认启用 9，`bundles/official` 13 成员；无新 RPC（84），4 个 slot 锚点与 5 种类型不变。`UiInfoCardValue` 新增可选 `dashboard`（`UiInfoUptime`/`UiInfoMetric`/`UiInfoDisk`/`UiInfoGroup`）与 `updatedAt`；`ui-info-model.ts` 限制 ≤4 指标、≤24 趋势点、≤8 磁盘、≤4 分组×8 行、长度/tone/百分比范围，异常回退 rows。详见 [v0.35.0 发布说明](release-notes-v0.35.0.md)。

### 15.6 大文件扫描 2.0：可信 worker cleaner 的声明式摘要（v0.36.0）

- **共享契约**：`CleanerPluginModule/Options` 新增可选 `contributes?: PluginUiContributions`，`defineCleanerPlugin()` 原样转发；`PluginManager.finishEnable()` 对进程内插件模块的 `contributes` 统一登记（外部 native/package 与 `CORDCLEAN_BUILTIN_WORKER=0` 回退同一入口；已自行 `ctx.ui.register` 的插件跳过）。这样“清理插件”也可以在不改变删除安全链的前提下贡献只读 UI。
- **大文件扫描 2.0.0**：`packages/plugins/large-files/src/insights.ts` 在 Top-N 最小堆之外累计候选总字节、目录分布（按扫描根最近两级）、扩展名、最大文件、>1 年/≤30 天年龄桶、扫描状态；`index.ts` 在每次成功 scan 末尾把快照存入 worker 内存并通过 `ctx.effect(() => ctx.ui.resolve(...))` 注册 `large-files-insight-count`（metric）与 `large-files-insight-focus`（list）两个 resolver；`large-files` 3 类 worker 入口导出同一 `contributes`；`inject` 与清单 `workerServices` 增加 `ui`。摘要只在本次运行有效，worker 重载/重启/禁用后回到“尚未扫描”，不写盘、不联网、不参与删除授权。
- **状态与 UI**：`PluginsView` 的“查看概览卡片”计数包含 `overview.*` slots；概览「插件卡片」展示“大文件候选（3 个 · 3.8 MB）”与“大文件占用焦点（目录/类型/最大文件/较早文件/扫描状态，≤8 行）”，未扫描时显示明确引导。`HealthWorkflowCenter` 去掉额外上下 margin，与页面节奏一致。
- **AI/文档**：`PLUGIN_SYSTEM_PROMPT`、`WORKSHOP_PACKAGE_CONTRACT` 8.6、`buildPluginProjectBrief`、`WORKSHOP_KNOWLEDGE.plugin-ui-slots` 与 `buildWorkshopProfilePrompt()` 明确 cleaner 可以贡献只读摘要 slots；`completed` 上下文加入大文件 2.0 与概览排版事实；新增 [AI 工坊微型 Agent 演进设想](ai-workshop-micro-agent.md)（仅设计、不实现、不新增 RPC/权限）。详见 [v0.36.0 发布说明](release-notes-v0.36.0.md)。
