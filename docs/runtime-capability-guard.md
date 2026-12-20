# Worker 运行时能力守卫（v0.15.0）

> 适用：legacy worker 插件（`ExternalPluginProxy` / `PluginManager.installExternal`）。  
> **不是完整 Worker-first 迁移**：v2 `plugin.json` 的 `desktop/integration` 与旧式单文件 native 仍在宿主进程内加载，使用全包静态契约；外部 v2 `cleaner/widget/active` 自 v0.28.0 在 Windows 默认 os-sandbox（仅写/删+Job 边界，v0.29.0 参照 DSH 加 world `FILE_DELETE_CHILD` 删除拒绝与先挂起后入 Job；非完整 OS 沙箱），回退/其他平台为 `worker_threads`；它们没有经过本页的 JS 守卫。
>
> v0.19.0 更新（后续 v0.22.0–v0.24.0 扩展）：外部 v2 `cleaner/widget/active` 已迁到独立的 `worker_threads` + RPC façade 运行时，**v0.28.0 起 Windows 默认改为 os-sandbox 独立受限子进程（写/删+Job 边界；读/网络/子进程未隔离；helper 缺失/off 回退 worker_threads）**；该运行时**不使用本页的 `worker-capability-guard` JS 守卫**，os-sandbox 也不是完整 OS 沙箱。`desktop/integration` 与旧式单文件 native 插件仍在宿主进程内；A/B/C 类共 12 个可信内置 worker 在 `worker_threads` 中运行（B 类 custom clean 经宿主受控桥，`deleteInternal` 与注册表/备份经宿主受控 broker；C 类经显式 C 服务桥、async 事件桥与 Service 代理并由宿主审计）；v0.34.0 另有 1 个 in-process 可信内置 widget `system-info`（只读电脑信息，不清理/不联网/不写文件）。本页的守卫范围仍仅限 legacy worker 插件。

## 一、策略来源

worker 内插件对象声明的 `capabilities`：

```js
export default {
  name: 'my-plugin',
  capabilities: {
    fsRoots: ['%TEMP%/my-plugin'],
    network: false,
    childProcess: false,
    customClean: false,
  },
  setup(ctx) { /* ... */ },
}
```

- 模块导入与 `setup` 之前默认策略为**全部拒绝**（fsRoots 为空、network=false、childProcess=false）；
- 模块导入完成后、`setup` 执行之前读取 `plugin.capabilities` 并更新策略；
- 因此模块**顶层代码**里的文件/网络/子进程调用会被拒绝；需要这些能力的初始化逻辑请放到 `setup` 内；
- `%VAR%` 与 `~/` 按 worker 的白名单环境（仅目录/系统变量，不含 API Key/Token/Secret）展开；
- `fsRoots` 必须落在允许目录内；整盘符根与系统目录不会生效。

## 二、实际拦截范围（worker 内 JS 调用层）

| 能力 | 默认 | 拦截方式 |
| --- | --- | --- |
| 文件系统 | 拒绝（fsRoots 为空） | 在 worker 内包装 `node:fs` 与 `node:fs/promises` 的路径 API；按规范化 + realpath 最近存在祖先判断是否落在 `fsRoots`；拦截 `open/openSync` 获得的 fd 白名单与越界 fd 操作；`copyFile/rename/cp/link/symlink` 两个路径都检查 |
| 网络 | 拒绝 | 包装 `http/https/http2/net/tls/dgram/dns` 的请求/解析函数与 global `fetch` / `WebSocket` / `XMLHttpRequest` / `EventSource`；`network=true` 才放行 |
| 子进程 | 拒绝 | 包装 `node:child_process` 的 `exec/execFile/fork/spawn` 及 Sync 版本；`childProcess=true` 才放行 |
| 环境秘密 | 最小白名单 | 在 worker 启动时清理 `process.env` 中不在白名单的键（复制环境，不影响主进程） |
| 其他绕过面 | 限制 | `process.binding`、`process.dlopen` 抛能力错误；`node:worker_threads` 的 `Worker` 禁止（防止新线程逃逸守卫） |

拒绝错误形如：

```text
CAPABILITY_DENIED:fs: 路径不在允许目录内：...
CAPABILITY_DENIED:network: fetch
CAPABILITY_DENIED:subprocess: child_process#execSync
```

## 三、兼容行为

- Node 内部 ESM 解析器会调用 `fs.realpathSync` 解析插件模块；守卫仅对来自 `node:internal/modules` / `node:internal/process/esm_loader` 调用栈的 fs 调用放行，避免加载器自身被拦截；
- 合法插件在 `fsRoots` 内正常读取；声明 `network/childProcess=true` 的插件调用被放行（测试验证 `execFileSync(process.execPath, ...)` 可执行）；
- 未声明任何能力/未声明 `fsRoots` 的既有 worker 插件：如果它们没用到 fs/network/subprocess，行为不变；如果以前隐含依赖这些能力但没有声明，现在会收到 `CAPABILITY_DENIED`，应按实际需要显式声明。

## 四、安全边界（必须保留）

- **不是操作系统级沙箱**：守卫是 worker 线程内 JS API 包装，无法防御原生扩展、Node 内部实现漏洞、资源耗尽（CPU/内存）、或绕过 JS 层的攻击；
- **只覆盖 worker 插件**：native Cordis v2 包插件仍运行在宿主进程内，只用静态检查（v0.14.0）；没有实现 native 插件的 Worker-first 迁移或真正 OS 隔离；
- worker 线程本身仍共享进程资源；资源限制只有 `maxOldGenerationSizeMb: 128` 与超时终止；
- Manifest/插件声明的权限仍是“声明 + 审阅”模型，本守卫不替代人工安装审阅，也不是安全认证；
- 签名包、发布者信任、插件市场仍不做。
