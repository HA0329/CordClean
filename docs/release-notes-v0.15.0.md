# CordClean v0.15.0 发布说明

> 发布日期：2026-12-14  
> 主题：**三项收尾一次落地：Worker 运行时能力守卫、规则 schema v2、增量目录枚举索引**

本版把上一轮列出的三个主要方向都推进为可运行、可回归的实现；但必须如实说明边界：**没有**在这一次完成“所有 native 插件迁移到 Worker / OS 级沙箱”。下面分别列出完成内容与未完成边界。签名包、发布者信任与插件市场仍不做。

## 一、Worker 运行时能力守卫（实际拦截 fs / network / subprocess）

实现位置：

- `packages/core/src/domains/kernel/worker-capability-guard.ts`（内联进 `external-proxy.ts` 的 Worker RUNTIME）
- `external-proxy.ts` 的 `load()`：模块导入完成、`setup` 执行之前按 `plugin.capabilities` 更新策略

### 策略

- 默认全拒绝：`fsRoots=[]`、`network=false`、`childProcess=false`；
- 模块**顶层代码**执行时仍为默认拒绝；需要能力的初始化请放到 `setup`（`setup` 前已更新策略）；
- `%VAR%` / `~/` 按 worker 的允许环境展开；整盘符根和系统目录不会生效；
- `fsRoots` 用规范化 + realpath 最近存在祖先校验（防止允许目录内符号链接指向目录外）。

### 实际拦截点（worker 内 JS 调用层）

| 能力 | 拦截 |
| --- | --- |
| fs | 包装 `node:fs` 与 `node:fs/promises` 的路径 API；`open/openSync` 返回的 fd 进入白名单，越界 fd 操作拒绝；双路径操作（`copyFile/rename/cp/link/symlink`）两个路径都校验；`createReadStream/createWriteStream/watch` 等同样校验 |
| network | 包装 `http/https/http2/net/tls/dgram/dns` 的请求/解析函数；包装全局 `fetch` / `WebSocket` / `XMLHttpRequest` / `EventSource`；`network=true` 才放行 |
| subprocess | 包装 `node:child_process` 的 `exec/execFile/fork/spawn` 及 Sync 版本；`childProcess=true` 才放行 |
| 环境秘密 | worker 启动时删除 `process.env` 中不在白名单的键（worker 环境副本，不影响主进程） |
| 其他 | `process.binding` / `process.dlopen` 抛能力错误；`node:worker_threads` 的 `Worker` 禁止创建 |

拒绝错误形如 `CAPABILITY_DENIED:fs: ...` / `CAPABILITY_DENIED:network: fetch` / `CAPABILITY_DENIED:subprocess: child_process#execSync`。

Node ESM 解析器会调用 `fs.realpathSync` 解析插件模块；守卫只对 `node:internal/modules` / `node:internal/process/esm_loader` 调用栈的内部 fs 调用放行。

### 验证

`tests/worker-capability-guard.test.ts`（3 用例）：

1. 仅声明 `fsRoots`（允许目录）的插件：允许目录内 `readFileSync` 正常产出清理项；读允许目录外 → `CAPABILITY_DENIED:fs`；`fetch` → `CAPABILITY_DENIED:network`；`execSync` → `CAPABILITY_DENIED:subprocess`；
2. 声明 `network:true, childProcess:true` 后，`execFileSync(process.execPath, ...)` 不再被守卫拒绝（策略放行）；
3. `fsRoots:[]` 时任何 fs 读取默认被拒。

### 未完成边界（必须如实说明）

- **只覆盖 legacy worker 插件**（`ExternalPluginProxy` / `installExternal`）；v2 `plugin.json` native Cordis 包插件仍在宿主进程内加载，只有 v0.14.0 的全包静态契约 + 启用前复核，**没有**经过本守卫，也**没有**迁移到 Worker；
- 这是 worker 线程内 JS API 包装层，**不是操作系统沙箱**：不能防御原生扩展、Node 内部实现漏洞、CPU/内存耗尽或绕过 JS 层的攻击；worker 仍共享进程资源（只有 128MB old-space 限制和超时终止）；
- 不是所有 Node API 都逐一包装，属于默认拒绝 + 常见入口拦截；不要把它宣传成“绝对安全”；
- 因此“真正运行时能力代理（Worker 优先、实际拦截）”目前是**worker 运行时范围完成**，native 插件全量 Worker 化仍属后续大型架构工作。

## 二、声明式规则 schema 版本化

`packages/shared/src/rules.ts`：

- `CURRENT_RULE_SCHEMA_VERSION = 2`、`SUPPORTED_RULE_SCHEMA_VERSIONS = [1, 2]`；
- `CleanRule.schemaVersion?`；新增 `normalizeRuleSchema(input, packSchemaVersion?)`：
  - 支持规则数组、`{ rules }`、`{ categories:[{ rules }] }`；
  - 未声明版本按 v1 兼容读取并迁移为 v2，不修改输入；
  - 不支持的版本/非整数 → `schemaVersion:0`、error issues、rules 为空；
  - 单条规则非法版本 → 该规则不进入 rules，并带 ruleId issue；
- `validateRules` 对非法 `rule.schemaVersion` 给 error；
- `RulesService.register` 为缺省版本补当前版本；`RulesService.importRules` 先归一化再校验，非法版本进入 rejected；
- 内置 `packages/plugins/rule-pack/rules/catalog.json` 与 `extra.json` 显式声明 `schemaVersion: 2`（`version: 1` 保持原规则内容版本含义）；规则包 setup 校验 `CATALOG` schema；规则映射带当前 schemaVersion；
- 新增 `tests/rule-schema.test.ts`（3 用例）：旧规则 v1→v2、v2 正常、非法版本拒绝、内置规则包声明。

边界：结构校验仍由 `validateRules` 负责；版本化不改变删除授权、路径策略、补偿链或规则安全审查。

## 三、增量目录枚举索引

- `packages/utils/src/walk-index.ts`：`createWalkIndex(maxDirectories=4096)`、`walkIndexKey`、`touchWalkIndexEntry`、`walkIndexStats`、`clearWalkIndex`；
- `packages/utils/src/walk.ts`：`WalkOptions.index?: WalkIndex`：
  - 只缓存「目录 → 直接子项列表」；按目录 `mtimeMs + ctimeMs` 判断是否可复用；
  - 每次遍历仍逐文件 `lstat` 获取最新 size/mtime；
  - 直接子项增删改名 → 目录时间戳变化 → 失效重新 `readdir`；
  - LRU 上限 4096 个目录；仅内存，不落盘；
  - 不传 index 时行为与旧版完全一致；
- `rule-pack` 插件持有一个模块级 `sharedWalkIndex`，`walkWithCoverage` 传入 `index: options.index ?? sharedWalkIndex`，跨规则/分类/扫描复用；
- 新增 `tests/walk-index.test.ts`（2 用例）：重复遍历命中缓存、文件大小最新、新增/删除直接子项失效、上限淘汰；不传 index 行为不变。

边界：只减少重复 `readdir`/目录 stat 比较，不缓存清理结果、规则判断或权限；正确性依赖文件系统更新目录 mtime/ctime；不改变扫描覆盖证据与后续清理安全链。

## 四、验证

| 项目 | 结果 |
| --- | --- |
| `tests/worker-capability-guard.test.ts`（新增） | 3 用例通过 |
| `tests/rule-schema.test.ts`（新增） | 3 用例通过 |
| `tests/walk-index.test.ts`（新增） | 2 用例通过 |
| `tests/rules.test.ts` / `rule-pack-evaluator.test.ts` / `external-proxy.test.ts` / `external-install.test.ts` / `plugin-workshop.test.ts` 等定向回归 | 通过 |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 知识分块 / 82 RPC，项目版本 0.15.0） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面正常；临时 v2 插件侧边栏入口→主内容区 iframe→禁用移除、扫描全链路（使用 rule-pack 索引）通过；项目版本 0.15.0，无 JS 异常 |
| 全量串行测试 | **139 文件：1146 通过 / 5 平台跳过（合计 1151 个执行用例）** |
| 事实表 | **140 文件 / 1155 用例 / 395 规则**（额外包含生成器配置的 4 个用例） |
| `pnpm test:sdk` | 4 文件 / 24 用例通过 |

## 五、兼容性

- 规则旧数据 v1 兼容迁移；内置规则数量/行为不变；
- worker 插件若以前隐含依赖 fs/network/subprocess 但未声明 capabilities，现在会被拒；需要按实际能力显式声明（这也是守卫生效的预期）；
- native v2 包插件行为不变（静态全包契约 + 启用前复核）；
- 扫描结果、清理授权与安全链不变。

## 六、后续未完成事项（不夸大）

- 真正的 Worker-first native 插件运行时（将 Cordis 服务能力经 RPC 代理到 worker，或采用子进程 + OS 权限约束）；
- 操作系统级沙箱（Job Object / AppContainer / 受限令牌等）与更强资源隔离；
- 持久化增量索引与跨进程失效策略；
- 签名包、发布者信任与插件市场。
