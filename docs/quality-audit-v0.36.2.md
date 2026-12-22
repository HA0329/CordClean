# CordClean v0.36.2 全面质量与代码审计报告

> 审计基准：提交 `2b5038a`（v0.36.1），审计日期 2026-12-22。方式：4 个只读子审计（核心内核/任务登记、前端状态/派生、构建/启动脚本、清理安全链/规则引擎）并行取证 + 主代理逐条复核/修复；子审计不写工作区，全部临时夹具放在 `%TEMP%` 并清理。
> 结果：**22 项确证发现，21 项已修复并有回归验证，1 项（legacy 外部插件 idle 后重新启用）明确遗留到下一版**。审计不替代完整安全认证；未覆盖所有 13 个内置插件的每个分支，也未重新在线调用真实 AI 模型。

## 一、修复总表

| 编号 | 级别 | 位置/问题 | 处理 |
| --- | --- | --- | --- |
| L-01 | 高（用户可见） | `native-worker-proxy.ts` 分类白名单漏 `browser/privacy/dev` → 隐私整理 0 任务/灰掉、系统维护虚增 | 已修：改为 `Object.keys(CATEGORIES)`；规则库计数 29/5/3/1；E2E 断言 |
| L-02 | 高（启动阻断） | v0.36.1 工作区临时目录包装器被火绒扫描占用 → `being used by another process` | 已修：撤回包装器，直接 Vite/系统 `%TEMP%`；文档勘误 |
| L-03 | 中 | `e2e-ui.mjs` 清理 localStorage 后未重载，历史侧边栏全折叠时误报 | 已修：清理后 `Page.reload` 重新挂载；复跑通过 |
| B-01 | 高 | `package-release.mjs` 目标=仓库本身时先 `rmSync` 会递归删源仓库 | 已修：先取 `git ls-files`，拒绝目标=仓库/包含仓库；新增夹具测试（2 项） |
| B-02 | 高 | `stop.mjs` 仅凭 PID/端口强杀；默认端口上的无关 Node 服务会被杀 | 已修：CIM 命令行归属校验 + 仅终止本仓库 launcher；删除端口兜底；新增 3 项安全测试 |
| B-03 | 中 | `status.mjs` 对桌面版探 HTTP 7801，永久显示“正在启动”；构建中状态也无区分 | 已修：`.run/cordclean.mode` + Electron `createWindow` 后 `.run/desktop-ready`；两阶段状态 |
| B-04 | 中 | 隐藏/后台模式把预检失败吞掉（无日志、父进程 0） | 已修主要面：日志从首行打开，fail 立即退出；日志可查。保留后台父进程不等待隐藏子进程的设计（见后） |
| B-05 | 中 | 官方 `start:desktop`/`dev:desktop` 跳过 OS 沙箱 helper/内置 worker 构建，干净检出会静默回退 worker_threads | 已修：改走完整 `pnpm build` / `pnpm build:desktop` |
| B-06 | 低 | `launch.mjs` 的 `fail()` 不中止，后续 exit 覆盖失败码；子进程 error 未处理 | 已修：`process.exit(1)` + child `error` 监听 + 失败路径日志测试 |
| C-01 | 中（隔离） | 停用/出错的 v2 worker 包 `defaults()`/`updateConfig()` 走 `loadModule` 在宿主 import 入口 | 已修：保留 worker 默认值、`loadModule` 对 worker 包 fail-closed、停用态 updateConfig 只保存不 import；新增宿主 import 计数测试 |
| C-02 | 中 | legacy 外部插件停用 >5 分钟 idle proxy dispose 后重新启用仍复用旧 synthetic → 扫描“插件已卸载” | **遗留**：涉及重建 legacy proxy/synthetic，列入下一版；写入 known-issues |
| C-03 | 中 | pre-aborted signal 先发 scan-cancel 后发 scan，worker 忽略 cancel 并完整扫描/返回候选 | 已修：scan/clean 入口先检查 aborted 并直接抛 AbortError；新增 pre-aborted 测试 |
| C-04 | 中低 | worker 任务未声明 `defaultSelected` 被折叠为 false，与进程内按 risk 推导不一致 | 已修：保留 undefined，宿主规范化不强制 false；扩充 native-worker 测试（safe 默认 true） |
| C-05 | 低 | legacy 外部插件 runtime 永远报 `in-process`，`legacy-worker` 不可达 | 已修：`installExternal` record 标记 `externalType:'worker'`；扩充 external-install 断言 |
| E-01 | 中（安全） | `action:'report'` 只在部分目标检查，find_dirs/files_by_rule/compact_db 仍产出删除/压缩项并可默认删除 | 已修：`scanRule` 入口统一短路，policies 报告 excluded、不产出草稿；新增 3 类 action 测试 |
| E-02 | 中（安全） | `analysis.roots` 构造/热更新绕过盘符根守卫，`C:\` 让整盘非保护路径成为可用辖区 | 已修：settings roots 复用 `isDriveRootKey` 过滤（构造/userRoots/刷新），设置 UI 也拒绝；新增构造+patch 测试 |
| E-03 | 中 | 被 `importRules` 安全拒绝的自定义规则仍被用于 addRoot/注册任务/扫描 | 已修：后续唯一来源改为 `imported.accepted`，全拒绝则跳过 category；新增被拒受保护规则测试 |
| U-01 | 中 | `init()` 重试重复挂监听、旧传输未关闭 → ai/stream 双写、通知双弹 | 已修：init 先 close 旧 transport；Electron `close()` 调用 preload 取消函数；新增 ui-transport 测试 |
| U-02 | 中 | “只看推荐”固定默认安全策略，不使用当前阈值/包含谨慎项，与推荐计数口径不一致 | 已修：按当前 `recommendedSet` 预过滤，并关闭 filterItems 内置默认策略判断 |
| U-03 | 中 | scan/start 失败前就清空 `state.scan`；clean/start 失败前清空 lastClean → 旧报告从界面消失 | 已修：保存旧值并在 false/异常分支回滚恢复 |
| U-04 | 低 | 概览“来自 N 个已启用插件”包含 0 任务的 system-info（9 vs 实际 8） | 已修：只数 `enabled && taskCount>0`；截图确认“来自 8 个已启用插件” |
| U-05 | 低 | 插件源码/配置弹窗异步回包不校验归属，旧响应覆盖新弹窗 | 已修：source/config 请求序号 + 当前 plugin 校验；过期响应丢弃 |

> 编号说明：L=主代理/用户反馈发现；B=build/launch 审计；C=core/kernel 审计；E=engine 审计；U=UI 审计。

## 二、重点问题的技术说明

### 1. 分类白名单（L-01）

`native-worker-proxy.ts` 曾写死 `new Set(['system','apps','startup','disk','ai'])`。规则库 31 个任务经 worker 注册时，`browser`（4 个）、`privacy`（1 个）、`dev`（2 个）被归一为 `apps`，导致概览按 category 派生的工作流失真：系统维护 34 + 隐私整理 0 + 磁盘 3 + 启动 1 = 38。改为从共享 `CATEGORIES` 取全集，并对未知类别仍回退 `apps`；`tests/worker-task-category.test.ts` 遍历 8 类 + 非法回退，`tests/builtin-c-workers.test.ts` 锁定真实计数。规则库 worker 任务本身没有减少，仍为 38。

### 2. 报告动作（E-01）

`scanRule` 的 `clear_dir` 与 `glob_*` 分支原本各自检查 `action:'report'`，但 `find_dirs`（无论 action 直接 push delete）、`files_by_rule`、`compact_db` 漏了。攻击面是导入/用户自定义规则（source user 时默认勾选；AI 时虽不默认勾选，手动选/调度器同样可删）。修复为在 `scanRule` 最前统一短路：对 roots 标记 excluded 后返回空，不产生任何可清理草稿；已验证 3 类目标扫描结果为空、夹具目录/文件保持存在。

### 3. 设置分析根与驱动器根（E-02）

`addRoot/addUserRoot` 本有 `/^[a-z]:\\?$/` 守卫，但构造器从 `analysis.roots` 直接写 `userRoots`、`refreshSettingsRoots` 直接写 `settingsRootKeys`，两条配置入口都没有过守卫；`C:\` 会让子树 lookup 始终命中，large-files/duplicates 又能接受盘符根做扫描，从而把整盘非保护路径变成可清理候选。修复为构造、热更新、设置 UI 三处都拒绝盘符根，并新增“构造 settingsOverrides + 运行期 patch”两条回归（rootOf 为空、check 不允许）。

### 4. 被拒规则仍生效（E-03）

`rule-pack` 调用 `importRules` 后只打印 rejected 日志，后续 addRoot/define/scan 仍用全量 `rules`。修复后使用 `imported.accepted` 贯穿三条路径，全部被拒时不注册 category。测试用“delete_dir 指向受保护系统目录”的规则验证任务不存在且辖区未登记。

### 5. 启动/关闭/发布脚本（B-01…B-06）

- `package-release.mjs` 在取文件列表前就删除目标目录；仓库目录名恰为 `CordClean-v<version>` 时目标等于源仓库，会删掉 `.git` 与脚本自身。修复：先 `git ls-files`、在任何删除前拒绝 target 为 repo 或 repo 的祖先；用临时 git 夹具实测（删前运行会毁库，修复后 exit≠0 且源码/.git/脚本保留）。
- `stop.mjs` 原来按端口兜底 `taskkill` 任意监听 7801 进程，且不校验 stale PID。修复：仅当 PowerShell/CIM 读到目标命令行同时包含当前仓库路径与 `scripts\launch.mjs` 才终止；删除端口兜底；读取并清理 mode/ready 文件；用无关监听器/陈旧 PID/真实 launcher 三个测试覆盖。
- 状态：桌面是 Electron IPC，不监听 7801，原 `status.mjs` 必然误报“正在启动”。现在 launcher 写 mode，Electron `createWindow` 成功后写 `desktop-ready`（退出清）；status 展示三态；`stop.mjs` 同步清理。实测启动约 11 秒后进入“运行中（桌面版）”。
- 隐藏模式：`openSync(logFile)` 移到最前面，`run()` 把 stdout/stderr 指向日志 fd，`fail` 写日志并 exit(1)；`--hide-after-start` 已有实例时不再 `openBrowser()`；`launch-script.test.ts` 用假 pnpm/corepack/npm 在 temp fixture 验证退出码 1、launch.log 含原因、无残留 PID。
- `start:desktop` 改为完整 `pnpm build`，`dev:desktop` 改为 `pnpm build:desktop`，确保 OS 沙箱 helper 与 12 个内置 worker 在任何官方桌面启动入口都会重建。依赖未改。

### 6. 内核/worker（C-01、C-03…C-05）

- 停用 v2 worker 后 `workerMeta`/`workerRuntime` 被清空，`defaults()`/`updateConfig()` 会退回 `loadModule` 在宿主 import；修复为缓存 `workerDefaults`、对 `shouldUseNativeWorker(record)` 的 record 在 `loadModule` 直接拒绝、停用态 updateConfig 只持久化并在下次启动 worker 时校验。测试用会递增宿主 `globalThis.__ccHostImportCount` 的 widget 包，disable 后调 defaults/updateConfig 计数仍为 0。
- pre-aborted：`scan`/`clean` 入口先 `if (signal.aborted) throw abortError()`，避免先发 cancel 被忽略、worker 完整执行并返回候选；新增 test 断言 `cancelled=true, items=[], taskStatus='cancelled'`。
- `defaultSelected`：`pickTaskMeta` 与 host 规范化只在显式 true/false 时保留布尔，否则省略；`CleanerService` 用 `risk==='safe'` 推导。原 worker cleaner 测试改成不写该字段并断言任务描述与清理项仍默认选中；明确 `false` 仍保留。
- legacy `installExternal` record 写入 `externalType:'worker'`，`plugins.list().runtime` 返回 `legacy-worker`；持久化/加载/禁用判断沿用既有分支。

### 7. 前端（U-01…U-05、L-03）

- `init()` 入口先 `state.transport?.close(); state.transport=undefined; state.error=undefined`；`createElectronTransport.close()` 调用 `bridge.onEvent` 返回的取消函数，WS 的 `close()` 仍 prevent 自动重连，从根上消除重试后旧/新事件双发。test 验证 Electron 取消订阅被调用。
- 推荐筛选：`filtered` 先按 `recommendedSet` 取源，再把 `filterItems` 的 `onlyRecommended` 置 false，保证“只看推荐”与横幅“推荐 N 项”同一策略（minSize/includeCaution）。
- 失败回滚：`runScanWith` 保存 previousScan，startScan false/catch 时恢复；`startClean` 保存 previousClean，catch 恢复，避免一次失败把上次报告清掉。
- 概览副标题改为 `plugin.enabled && (plugin.taskCount ?? plugin.tasks?.length ?? 0) > 0`，当前显示来自 8 个已启用插件。
- 插件源码/配置弹窗：`sourceRequestSeq`/`configRequestSeq` 每次打开递增；await 返回后比较序号（配置还比对当前 plugin.id），旧响应丢弃；sourceLoading 仅当前请求可关闭。
- E2E 重置：localStorage.removeItem 后仍在内存的 Vue preferences 不会自动回默认，改为 `Page.reload` 并等待 `.sidebar .nav` 重新挂载；此前历史 `nav.collapsed=1` 且六组全 false 导致侧边栏空、误报“缺少区域”。

## 三、审计覆盖与未覆盖

**检查范围**：`packages/core/src/domains/kernel/*`、`packages/shared/src/{index,task,rules,services}.ts`、`packages/core/src/domains/safety/*`、`rules/*`、`packages/plugins/{rule-pack,large-files,duplicates,...}`、`packages/ui/src` 的 store/health-workflow/Overview/Clean/Plugins/设置视图、`scripts/*` 与 `package.json`、README/发布说明。已抽查/复核：一次性令牌/重放/过期、签发后复核、链接祖先、目录冻结清单、保护目录、隔离区恢复、调度器授权指纹、worker `c.*` 桥白名单、UI v-html/iframe 沙箱（未发现新注入点）。

**未覆盖/未宣称**：未对 13 个内置插件做逐分支穷举；未重跑真实 DeepSeek API 调用（本轮无 AI prompt/RPC 变更）；未做第二轮全布局审计（本轮只跑 E2E 7 页与启动实机，UI 结构未改）；未建可重复的视觉像素回归；未审查第三方依赖供应链/CVE 数据库（依赖未改动）。

## 四、遗留与后续建议

1. **C-02 legacy 外部插件 idle 后重新启用**：停用 >5 分钟定时器 `proxy.dispose()` 并清 `externalProxy`，但 `record.module` 仍是闭包引用旧 proxy 的 synthetic；重新 enable 重跑旧 synthetic 的 apply，任务看似注册但 scan 调已卸载 proxy。需要把 `installExternal` 的 legacy record/proxy/synthetic 构建抽成可重建函数，或让 idle 释放后重新建 proxy；并加“>5 分钟 + reload + 5 分钟内重启用”三组测试。**当前版本未修复，已记入 known-issues。**
2. **后台模式父进程退出码**：`--detach`/`--hide-after-start` 派生子进程后立即退出 0 是后台启动设计；预检失败现在能在 `.run/launch.log` 看到，但父进程仍不等待结果。若要严格返回失败码，可增加启动握手文件并让外层等待有限时间。
3. **UI 状态单测**：U-01 已有传输取消单测，U-02/U-03/U-04/U-05 目前依赖 typecheck:ui + E2E 实机；建议后续把 recommended filter/rollback 逻辑抽成纯函数补组件级测试。
4. **停用 worker 配置校验**：updateConfig while stopped 为避免宿主 import 不再做 schema 校验，改为保存待 worker 下次启用校验；如需更强反馈，可在临时 worker 里校验而不在宿主 import。
5. 建议继续用 DSH `workspace-write` 向本仓库写入时注意其 Low 标签副作用：长期可把项目移出 workspace-write 或让宿主在进入前提示恢复 `icacls /setintegritylevel (OI)(CI)M`。
