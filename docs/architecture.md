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
       ├─ utils/native/windows-fs（N-API 原生插件：ACL/独占句柄/回收站）
       ├─ core（内核：Cordis 服务与引擎）
       │    └─ plugins/*（清理插件，反向只依赖 shared+utils）
       └─ host（传输：RPC 方法与 WebSocket 宿主）
            ├─ apps/web（HTTP + WS 外壳）
            └─ apps/desktop（Electron IPC 外壳）
sdk/generated（生成物：SDK 声明/JSON Schema/知识分块/项目基线）
ui（界面：只依赖 shared 的类型与 RPC 协议）
```

依赖方向严格单向，`plugins` 与 `core` 之间只有「运行时通过 ctx 拿能力」的关系，不存在 import 依赖，
插件实现不 import 内核，清理业务逻辑独立于引擎。v0.7.1 起，`core/manifest.ts` 不再手写：它由
`scripts/plugins/builtin-plugins.json` 信任清单与各插件包版本生成（`pnpm plugins:generate`），
CI 用 `plugins:check` 检查漂移。新增内置插件仍需在信任清单显式登记——这是故意的信任控制，
目录扫描只报未登记项，不会自动注册或执行。当前实现达成了「业务实现解耦」，尚未达成「任意目录自动发现的插件市场」。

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
`packages/core/src/domains/kernel/plugins.ts` 中的 `loadAll()` 因此是串行的；12 个插件顺序加载的开销
相对完整启动（见 [性能基准](benchmark.md) 的启动指标）很小，可接受。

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
  - **旧式 worker cleaner 插件（兼容）**：worker 只提供故障隔离，不获得清空白名单（`addClearRoot`），`targets` 必须落在能力声明的 `fsRoots` 内，仅白名单环境变量经 `workerData.env` 暴露；
- 原生插件贡献 UI 时，卡片由宿主固定组件渲染，自定义页面走 sandbox iframe；插件窗口是独立 BrowserWindow（`nodeIntegration=false`/`contextIsolation=true`/`sandbox=true`，禁止导航）。

> 完整威胁模型（谁在防谁、插件信任模型、TOCTOU 等残余风险）见 [威胁模型与信任边界](threat-model.md)。

### 6.4 插件信任边界（如实说明）

- **内置插件 = 可信代码**：与内核同进程，安全依赖路径策略/补偿链等约定，而非沙箱；
- **原生外部插件 = 可信代码**：通过 `ctx.plugin()` 加载，拥有完整 Cordis/Node 权限，可注册服务、UI、窗口；持久化后随启动自动加载；
- **旧式 worker 外部插件**：worker 只提供**故障隔离**（崩溃/超时不影响主线程），不是安全沙箱 ——
  插件仍可访问文件系统、`process.env` 与 `child_process`；能力声明只是安装时静态校验，运行时并不强制；
  安装外部插件等同于允许其执行本机代码，界面会给出风险警告；
- 插件 iframe 页面/BrowserWindow 只是 UI 隔离，不改变“插件代码本身是可信代码”的事实；
- 因此本系统的安全目标是「能力收窄 + 故障隔离 + 风险提示 + 删除链唯一入口」，不是「不可信插件沙箱」。

## 7. 界面实现

- Vue 3 `<script setup>` + 轻量响应式 store（`packages/ui/src/api/store.ts`），不引入 Pinia；
- 数据流单向：RPC 请求 → store → 视图；进度靠事件推送更新，不做轮询；
- 页面：概览 / 清理 / 插件 / 历史与隔离区 / AI 建议 / 设置；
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
| 任务级并发（默认 3） | `core/domains/engine/cleaner.ts` | 38 个任务并行调度，完整扫描耗时见性能基准 |
| 进度事件 120 ms 节流 | `core/domains/engine/cleaner.ts` | 避免 IPC/WS 洪泛 |
| 插件懒加载（`import()`） | `core/manifest.ts` | 启动只加载启用的插件 |
| 重复文件三级筛选 | `plugins/duplicates` | 只对同尺寸+同前缀文件做全量哈希，实测 342 MB/s |
| 删除并发池（上限 6） | `core/domains/engine/cleaner.ts` | 2 031 文件/秒（4000 个文件 1.97 s） |
| 系统信息缓存（5 s / 10 s / 60 s） | `core/domains/engine/system.ts` | 界面刷新不重复探测磁盘 |

> 性能数字均在 `pnpm bench` 中可复现，原始表格见 [性能基准](benchmark.md)。
> 其中「路径策略」一项是自测阶段发现并优化的（详见 [缺陷记录](defect-log.md) D-10）。

## 9. 测试策略

| 层次 | 方式 | 覆盖 |
| --- | --- | --- |
| 单元 / 集成 | Vitest（规模以 [项目事实表](project-facts.md) 为准） | 路径策略与攻击面、文件系统安全、长路径/UNC、引擎、插件管理、外部插件边界、隔离区、设置/历史、Host/Origin 鉴权、RPC、AI、规则纯逻辑 |
| 设计属性 | `tests/e7-unload.test.ts` / `tests/e8-dependency.test.ts` | E7 卸载无残留；E8 provider/consumer 依赖挂起与自动恢复（见 [E7](experiments/e7-unload-residue.md) / [E8](experiments/e8-dependency-response.md)） |
| SDK 基础设施 | `vitest.sdk.config.ts`（`pnpm test:sdk`） | 白名单 TypeChecker 提取、确定性生成、六域基线差异、五态完整性、工坊四入口闸门 |
| 内置插件清单 | `tests/builtin-manifest.test.ts`（`pnpm test:plugins`） | 信任清单生成一致性、版本校验、未登记目录拒绝、漂移检测不写回 |
| 故障注入 | `tests/fault-injection.test.ts` | 清理崩溃、隔离区写入失败、磁盘不足、插件死循环/崩溃、票据重放、配置损坏、安装中断、文件替换、权限异常 |
| 删除授权账本 | `tests/ticket-ledger.test.ts` | 跨重启重放拒绝、账本损坏/不可写 fail-closed、原文件保留 |
| 分析与清理分权 | `tests/analysis-root-separation.test.ts` | 只读根不进入 `pathPolicy.roots()`/`rootOf()`、旧配置缺字段归一 |
| 插件页面路由 | `tests/plugin-nav.test.ts` | v2 `client.mode=page` 与运行时 `contributes.pages[]` 条目构建、路由编解码、非法/越界路径拒绝、页面标题 |
| 壳层组合 | `tests/shell-composition.test.ts` | 核心页贡献完整性（6 分组 / 7 页面）、插件分组置顶、搜索过滤不产生空分组 |
| 插件审计 | `scripts/audit-plugins.ts` | 12 个内置插件真实扫描 + 清理项契约不变量（只读） |
| 插件自测 | `scripts/check-*.ts` | 现有插件的定向验证（只扫描，清理只用 dryRun） |
| 冒烟 | `scripts/smoke.ts` | 内核启动 + 全插件加载 + 扫描 |
| 端到端 | `scripts/e2e-ui.mjs` | 启动真实 Electron，CDP 点击 7 个页面、触发真实扫描、收集 JS 异常 |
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
  `effort.supported_levels` 等能力信息；失败时回落到内置目录（保证离线可用）。
- `probe()` 发一条最小请求（“回复 OK”），返回 HTTP 状态、耗时、模型原文，
  用于快速定位「Key 错 / 地址错 / 模型名错 / 参数不兼容」。
- 实测（2026-10，`deepseek-flash`）：probe 约 140~350 ms；
  完整分析 `effort=high` 约 7~8 s（输出 ~1370 token，其中思维链 ~850），
  `effort=off` 约 4 s（无思维链）—— 关闭思考能省一半时间，适合交互式场景。

### 10.4 两个实测踩到的坑

1. **`messages` 形态的路径拼接**：其 `baseUrl` 必须是 `.../anthropic`，
   但用户通常只填 `https://api.deepseek.com`，直接拼默认路径会得到
   `.../anthropic/anthropic/v1/messages` → 404。现在 `resolveChatUrl()`
   会把默认路径 `/v1/messages` 与缺省的 `/anthropic` 前缀自动对齐。
2. **延迟计时点**：非流式响应可能先回响应头、后回 body，
   若在 `fetch` 返回时计时，会把 8 秒的生成过程显示成 0.2 秒。
   `requestJson()` 改为读完 `response.text()` 再计时。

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

从 PC-Cleaner **v0.9.11**（规则数据 0.9.9）初始导入；2026-11-24 参考 **v0.9.19** 扩充 10 条安全规则并校正风险等级（见 [扩展记录](verification/rule-pack-pc-v0919.md)）。`catalog.json` 为 **28 个分类 / 265 条规则**，
`extra.json` 为 9 个分类 / 130 条规则，两套合计 37 类 / 395 条（默认装载 31 类 / 306 条）（同一目标可能被多个分类引用）。
7 种目标类型全部已实现，**不存在“未实现类型”**；`scripts/audit-rules.ts` 目前只审计 `catalog.json`
（报告见 [规则库审计报告](rules-report.md)）。默认装载非高风险、非 `deepOnly` 的规则，约 31 个分类 / 306 条规则（总库 37 类/395 条）。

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

v0.8.0 起，`consume()` 的“已消费”状态从进程内存升级为**持久化账本**：记录 `fsync` 到
`dataDir/audit/ticket-consumed.jsonl` 后才报告消费成功，进程重启后同一 nonce 仍被拒绝；
账本损坏或不可写时返回 `ledger-unavailable` 并拒绝执行（fail-closed）。实现见 §16.2。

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
| 令牌化唯一入口 | `CleanTicket` + `isCleanTicket()` + `executor.recheck()` + `TicketLedger`（跨重启消费账本） |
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

## 14. SDK 工程上下文生成（v0.7.0 / v0.7.1）

### 14.1 为什么需要

AI 工坊生成插件时，模型依赖的 SDK 说明如果靠手写，会随源码演进而漂移：模型可能调用已删除的 API、传错参数，或按旧契约生成与当前宿主不兼容的代码。第 48 轮把「模型看到的 SDK 知识」改为**源码的确定性投影**，并在生成前做一致性检查；第 49 轮把公开白名单从 10 个符号扩展到 45 个类型。

### 14.2 流水线

```
scripts/sdk/whitelist.ts（显式登记 file + symbol + topic + risk + scopes）
        │
        ▼
TypeChecker 提取（类型闭包 / 签名 / JSDoc / 源码哈希）
        │  pnpm sdk:generate
        ▼
sdk/generated/{sdk.d.ts, schema.json, knowledge.json, baseline.json}
        │  pnpm sdk:check（CI 只检查、不改写）
        ▼
基线差异（types/rpc/manifest/permissions/execution/knowledge 六域）
        ▼
五态检查（complete / partial / stale / conflict / insufficient）
        ▼
AI 工坊四个强制入口 → 人工审批 → 静态检查 → 宿主复核 → 安装
```

生成器是纯离线工具：只读源码与白名单，不启动应用、不探测运行时，产物排序与序列化确定；时间戳只写入不参与比较的 `meta.json`。JSDoc 换行会归一化，避免 Windows CRLF 检出导致哈希漂移。

### 14.3 白名单与生成物

TypeScript 的 `export` 不等于公共 API。只有 `scripts/sdk/whitelist.ts` 登记的符号进入生成物，未登记的内部执行器、原生绑定结构、宿主实现不会公开。v0.7.1 首批规模：**45 个知识分块、45 个公开类型、82 个 RPC、16 个 Manifest 字段、4 个权限、4 个执行契约**，TypeScript 5.9.3 提取。 v0.8.0 随删除授权账本重新生成基线（`consume()` 的返回原因新增 `ledger-unavailable`）；v0.9.0～v0.11.0 未改动公开契约（仍是 45 类型 / 45 知识分块 / 82 RPC / 16 字段 / 4 权限 / 4 执行契约），基线在 v0.10.0 重生成后 `sdk:check` 通过。每个知识分块带 `sourcePath` / `sourceHash` / `sdkVersion` / `schemaVersion`，模型引用知识时可回到具体源文件。

覆盖范围包括路径策略、扫描/清理项、执行器、补偿/恢复、隔离区、插件生命周期与安装、事件/UI、RPC 错误码、Windows 原生能力与 AI 工坊工程计划。人工安全语义维护在 `packages/shared/src/sdk-manual-safety.ts`（`round49.3`），与机器生成事实分文件、分版本。

### 14.4 基线与五态

基线覆盖六个域：类型、RPC、Manifest、权限、执行契约、知识索引；差异类型为新增、删除、签名变化、源码变化、知识过期。五态按优先级判定：`conflict` > `insufficient` > `stale` > `partial` > `complete`。`conflict` / `insufficient` / `stale` 一律禁止代码生成；cleaner 在非 `complete` 状态下禁止 `cleanup-execution`。

### 14.5 闸门与边界

工坊的计划生成、代码生成、批准计划回传、定点修复四个入口都不能绕过检查；不通过时返回结构化 issue（category/severity/message），而不是让模型重试。上下文通过**不等于**安全授权：权限清单、人工审批、静态检查与执行器复核仍然保留。SDK 知识只覆盖白名单内的静态契约，动态行为与原生调用仍依赖 `test:windows` 与实机验证。实现细节见 [第48轮实现](sdk-implementation-round48.md)、[第49轮工程加固](engineering-hardening-round49.md) 与 [验收记录](verification/round48-sdk-context-2026-12-13.md)。

## 15. 第49轮工程加固（v0.7.1）

### 15.1 内置插件清单生成

`packages/core/src/manifest.ts` 不再手写，而是由 `scripts/plugins/builtin-plugins.json` 信任清单 + 各插件 `package.json` + 入口 `version` 元数据生成。生成器校验重复 id、未登记目录、包名/版本/运行时版本不一致、未知分类与缺失入口；生成内容稳定（LF、无时间戳），只生成懒加载 `import()`。CI 在 SDK 门禁之后执行 `pnpm plugins:check`，只检查不写回。

边界：新增内置插件仍必须在信任清单显式登记；目录扫描只用于发现未登记目录并报错，不会自动注册或执行。这保留了“内置 = 可信代码”的信任模型。

### 15.2 系统级故障注入

测试专用 `tests/helpers/fault-injection.ts` 通过 `FaultInjector.fail(point, error, times)` / `delay(...)` 在真实边界对象（执行器、隔离区、Worker、安装事务）上注入故障，`wrapAsync` / `wrapSync` 绑定故障点，`restoreAll()` 保证用例隔离；生产代码不保留 `TEST_FAULT` 环境变量后门。

覆盖十类场景：清理中进程崩溃（journal interrupted，不确定项不自动重放）、隔离区写入失败（原文件保留）、磁盘空间不足（安全中止）、插件无限循环（Worker 超时终止）、插件进程崩溃（宿主继续）、票据重复提交（重放拒绝）、配置损坏（备份后回退默认）、安装/升级中断（staging 清理、不半安装）、文件被外部替换（执行前复核拒绝）、权限复核异常（fail-closed）。每个用例都断言故障确实触发（`firedCount`），避免“注入没生效但测试仍绿”。

### 15.3 渐进拆分

原则是先保留行为测试，再移动逻辑；原模块保留 re-export 或页面组合层，避免调用方同时改动。v0.7.1 完成首批：

- `packages/plugins/ai/src/service.ts`（1518 行）拆出 `response.ts` / `draft.ts` / `service-context.ts`，`service.ts` 约 779 行并 re-export 原公共 API；
- `AiWorkshopView.vue` 抽出上下文卡、计划弹窗、定点修复弹窗、准备项引导、设置抽屉 5 个组件；
- `ai-workshop-view-model.ts` 拆出 common / history / validation / analysis，主文件约 428 行；
- `CleanView` / `SettingsView` / `AiView` / `HistoryView` 各抽出任务选择、设置卡片、接口设置、恢复总览等首批组件。

剩余拆分按行为回归测试逐步推进，清单见 [第49轮工程加固](engineering-hardening-round49.md) 的“后续拆分清单”。类型检查、view-model 用例与 Electron E2E 保持通过。

## 16. 可信清理深化（v0.8.0）

v0.8.0 不增加规则数量，收紧三个边界：谁可以读（分析范围）、谁可以删（清理辖区）、删了怎么证明（授权消费账本）。

### 16.1 分析范围与清理辖区分权（D2）

**问题**：v0.7.x 中 AI 根建议直接写入 `analysis.roots`，而该字段同时被 `large-files` / `duplicates` / `empty-dirs` 当作可清理辖区。模型推荐的目录因此可能获得删除授权——这是「建议」越过「授权」的典型路径。

**实现**：设置结构拆成两个字段。

| 字段 | 写入方 | 扫描 | 清理辖区 |
| --- | --- | --- | --- |
| `analysis.roots` | 用户在设置页手动添加 | 是 | 内置分析插件可为它 `addRoot()` |
| `analysis.readOnlyRoots` | AI 根建议（v0.8.0 新增） | 是 | **不声明**，清理时被路径策略以 `outside` 拒绝 |

三个分析插件的公共逻辑：扫描范围取 `roots + readOnlyRoots`（都为空时回退用户主目录），但 `cleanupRoots()` 只从 `roots` 派生；仅有只读根时返回空数组，不注册任何清理辖区。AI 侧另有两道过滤：盘符根不可选；AppData / Desktop / Documents / Downloads / Windows / Program Files / ProgramData 等宽目录标记 `disabled` 并在提交时再次过滤。

设置页把「扫描范围」拆成两组显示，并在只读组旁注明“仅分析，不授予清理权限”；只读根可即时移除（`patchSettings({ analysis: { readOnlyRoots } })`）。旧配置缺该字段时归一为 `[]`，`analysis.roots` 行为不变——这是兼容式分权，不是“所有分析根一刀切只读”。

### 16.2 删除授权消费账本（D1）

**问题**：`CleanTicket` 已有一次性 nonce、5 分钟 TTL、执行前复核，但“已消费”记录只在进程内存。进程退出重启后，未过期票据的内存防重放记录消失，同一票据可以被再次执行。

**实现**（`packages/core/src/domains/safety/ticket-ledger.ts`）：

```
compensate.consume(ticket)
   │
   ├─ ledger.loadError? ──────────────► ledger-unavailable（fail-closed）
   ├─ nonce 已消费且未过期? ───────────► replay
   ├─ 追加 JSONL 到 dataDir/audit/ticket-consumed.jsonl
   │     writeSync → fsyncSync → closeSync
   ├─ 写失败? ────────────────────────► ledger-unavailable，不记内存、不报告成功
   └─ ok: true（先落盘，后删除）
```

设计要点：

- **落盘先于执行**：`fsync` 完成后才向执行器报告消费成功，避免“删了但审计没落盘”；
- **记录最小化**：只存 `nonce` / `ticketId` / `expiresAt` / `consumedAt`，不落盘待删除文件路径，降低审计文件本身的隐私风险；
- **启动即加载**：构造时读取历史记录，行结构不合法即整体标记不可用（不跳过坏行）；
- **过期不拒绝**：过期 nonce 从内存移除，拒绝交给票据 TTL，避免账本无限增长影响旧票据；
- **单实例边界**：桌面端按单实例运行；账本防跨重启重放，不是多进程并发事务锁，也不防同一用户对数据目录的恶意篡改。

`CompensateLike.consume()` 的失败原因因此新增 `ledger-unavailable`，SDK 生成物与基线同步重新生成。

### 16.3 交互回归模型（v0.8.0）

三个实机反馈的界面缺陷被抽成可测的纯函数/组件，而不是只改样式：

- `CleanTaskPicker.vue` 恢复拆分前的完整卡片样式（纵向布局、标题单行省略、描述两行截断、底部对齐），删除 `CleanView.vue` 中的重复 scoped 死样式；
- `packages/ui/src/quit-confirmation.ts`：按 `idle / scanning / cleaning` 生成标题、说明与按钮文案，空闲态不再警告“扫描或清理会被中断”；
- `packages/ui/src/components/health-workflow.ts`：内置任务 `pluginId='builtin'` 不再被 `plugin.id === task.pluginId` 误过滤，系统体检与维护卡片能正确计数并启用按钮；
- 全局 `.el-message-box` 宽度被收敛，确认框实测 420px（回归断言 ≤460px）。

对应测试：`tests/health-workflow.test.ts`、`tests/quit-confirmation.test.ts`、`ui-template-integrity` 的宽度断言与 Electron E2E 的退出确认断言。记录见 [界面反馈修复记录](verification/ui-feedback-fixes-2026-12-14.md)。

## 17. 插件页面与壳层自托管（v0.9.0 ～ v0.11.0）

v0.9.0～v0.11.0 解决的是同一类问题：**插件化此前只到业务逻辑，外壳仍由静态表决定**。三个版本分别改扩展点、改组合方式、改 AI 页面的信息结构，都不触碰删除安全链与插件包协议。

### 17.1 插件页面成为一等导航（v0.9.0）

入口有两个来源，最终都汇成一份条目列表：

| 来源 | 判定 | 入口标题 | 内容 |
| --- | --- | --- | --- |
| v2 插件包 | `manifest.client = { mode: "page", entry: "client/index.html" }` 且插件已启用 | `manifest.name` | `cordclean-plugin://<pluginId>/client/index.html` |
| 运行时贡献 | `contributes.pages[] = { id, title, mode: "iframe", html }` | `page.title` | 直接给出 html 字符串 |

路由与渲染：

```
#plugin-page/<encodedPluginId>[/<encodedPageId>]
        │  plugin-nav.ts（纯函数）
        ▼
pluginPageEntries(state.plugins, state.uiEntries)   → 侧边栏「插件页面」分组
        │
        ▼
PluginPageView.vue  iframe sandbox="allow-scripts"（无 allow-same-origin）
        │  postMessage: cordclean/plugin-page
        ▼
宿主只接受契约内 type，未知消息丢弃；不回传凭据
```

四条硬约束：

1. **核心导航不可被替换**：插件只能新增自己的页面入口，7 个核心页仍来自宿主的贡献表；
2. **生命周期绑定**：插件停用/卸载后条目立即消失；停留原路由时显示「插件已停用」的可恢复提示，不保留页面状态；
3. **隔离靠 sandbox**：iframe 无 `allow-same-origin`，读不到宿主 DOM/localStorage；页面内部可自建多 section 导航，但那是页面自己的事；
4. **路由可深链接**：`hash` 变化即导航，刷新可恢复，浏览器前进/后退与 `document.title` 同步更新。

### 17.2 壳层自托管（v0.10.0）

把「哪些页面存在」从组件里的静态表变成可组合的数据：

- `shell/core-pages.ts`：核心页贡献表（6 个分组 / 7 个页面），给出 id、标题、图标、分组与顺序；
- `shell/core-shell.ts`：核心视图绑定（`CORE_SHELL_VIEWS` / `resolveCoreShellView`），`App.vue` 不再持有 `views` 表；
- `shell/compose-shell.ts`：`composeShellNavigation()` 把核心贡献与插件页面合成一份导航模型；`filterShellGroups()` 做搜索过滤并丢弃空分组；`flattenShellAreas()` 统一 area 结构；
- `SidebarNav.vue` 退化为纯渲染：不再分别硬编码核心循环与插件循环，核心页与插件页共用选中态、键盘焦点、徽标与搜索路径；
- `navigation.ts` 保留 re-export，既有 API 与单测不用改。

这一步的意义不是「少写几个数组」，而是让「页面属于谁」变成可测试的数据：核心页少一个、插件分组顺序变化、搜索过滤出空分组，都会在 `shell-composition` 用例里红。

### 17.3 AI 页面的全流程可见（v0.11.0）

两个 AI 插件此前把状态散在状态栏、卡片与日志里，用户看不出「现在卡在哪一步」。v0.11.0 抽出共享组件 `AiFlowSteps.vue`：

| 页面 | 步骤 | 状态来源 |
| --- | --- | --- |
| AI 清理顾问 | 配置接口 → 准备输入 → 发起分析 → 审阅建议 | 接口启用/Key/隐私开关、上下文与截图数量、流式状态与错误、结果是否存在 |
| AI 插件工坊 | 启用与接口 → 描述需求 → 工程计划 → 生成与校验 → 人工审阅安装 | 启用与 Key、需求字数与插件类型、计划审阅状态、草稿与校验结果、安装闸门 |

- 四种状态（done / active / todo / error）由真实表单与结果推导，不是固定文案；当前步带 `aria-current="step"`；
- 响应式：宽屏横向、中屏两列换行、窄屏纵向；步骤说明在窄屏自动省略；
- 配套信息：顾问状态栏显示「提示词：默认安全基线 / 自定义 N 字」与「上下文 x/y · 截图 N 张」，结果卡片新增四项概览（清理建议 / 新规则建议 / 推荐清理项 / 扫描根建议）；工坊审阅区新增草稿总览（文件与体积、类型与界面、权限声明、校验状态）；
- 边界：这些总览都是**展示层摘要**，不构成执行或安装授权——清理仍要人工确认并走补偿链与执行器，安装仍要静态校验、人工确认与宿主安装事务。

对应记录见 [v0.9.0](release-notes-v0.9.0.md)、[v0.10.0](release-notes-v0.10.0.md)、[v0.11.0](release-notes-v0.11.0.md) 发布说明与 [提示词说明](ai-prompts.md)。
