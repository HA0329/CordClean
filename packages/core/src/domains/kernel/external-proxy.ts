/**
 * 路线 3A：外部插件跨线程协议与代理。
 *
 * 安全边界（v0.15.0 起，如实说明，不要夸大）：
 * - worker 仍是**线程内故障隔离 + JS 层能力守卫**，不是操作系统安全沙箱：插件代码与内核同进程，
 *   运行在 worker 线程中；守卫无法防御原生扩展、Node 内部实现漏洞、CPU/内存耗尽或绕过 JS 层的攻击；
 * - `capabilities` 由 `worker-capability-guard.ts` 在运行时实际拦截：模块导入后、setup 前按声明更新策略，
 *   默认拒绝 fs/network/subprocess；fs 按 fsRoots + realpath 最近存在祖先校验并限制 fd，network 包装
 *   http/https/http2/net/tls/dgram/dns 与 fetch/WebSocket，subprocess 包装 child_process，禁用
 *   process.binding/dlopen 与 worker_threads.Worker；详见 docs/runtime-capability-guard.md；
 * - 该守卫**只覆盖 legacy worker 插件**（本文件 / installExternal）；v2 plugin.json 的 native Cordis
 *   包插件仍在宿主进程内加载，只有全包静态契约 + 启用前复核（v0.14），未 Worker 化、未经本守卫；
 * - 环境变量：只把白名单放进 `workerData.env`，并在 worker 启动时清理其 `process.env` 副本中的非白名单键；
 * - worker 内没有删除能力：只能回传候选，删除仍由主进程补偿链 + 执行器完成；
 * - 崩溃/超时只影响该插件 worker；这些边界不替代人工安装审阅，也不是安全认证或 OS 沙箱。
 *
 * 协议：
 *   describe  → { name, version, capabilities, tasks }
 *   scan      → 候选项 + 错误 + 覆盖范围证据（旧 scan() 调用仍只返回候选数组）
 *   configure → 重新校验配置并重跑 setup，返回新的任务元数据（不销毁 worker）
 */
import { Worker } from 'node:worker_threads'
import { WORKER_CAPABILITY_GUARD_SOURCE } from './worker-capability-guard.ts'

/**
 * 允许通过 `workerData.env` 暴露给插件上下文的环境变量（键名统一大写）。
 *
 * 仅覆盖插件定位系统目录 / 临时目录所需的最小集合；其它变量（尤其是凭据）一律不传。
 */
export const PLUGIN_ENV_ALLOWLIST = [
  'SYSTEMROOT',
  'WINDIR',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'PROGRAMFILES(X86)',
  'HOMEDRIVE',
  'HOMEPATH',
  'PUBLIC',
  'PATH',
  'COMSPEC',
  'PATHEXT',
] as const

/** 敏感变量模式：命中即丢弃（大小写不敏感） */
const PLUGIN_ENV_DENY_PATTERNS: RegExp[] = [
  /_API_KEY$/i,
  /_TOKEN$/i,
  /_SECRET$/i,
  /_PASSWORD$/i,
  /^DEEPSEEK_/i,
  /^OPENAI_/i,
  /^DASHSCOPE_/i,
]

/**
 * 构造传给插件 worker 的环境变量白名单。
 *
 * 输入默认为 `process.env`，返回的键统一为大写（worker 内 `workerData.env` 是普通对象，
 * 属性访问区分大小写；RUNTIME 里读取的是 `env.WINDIR` 等大写形态）。
 * 测试可显式传入模拟 env。
 */
export function sanitizePluginEnv(source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env): Record<string, string> {
  const allowed = new Map(PLUGIN_ENV_ALLOWLIST.map((key) => [key.toLowerCase(), key]))
  const result: Record<string, string> = {}
  for (const [rawKey, rawValue] of Object.entries(source)) {
    if (rawValue === undefined) continue
    if (PLUGIN_ENV_DENY_PATTERNS.some((pattern) => pattern.test(rawKey))) continue
    const canonical = allowed.get(rawKey.toLowerCase())
    if (!canonical) continue
    result[canonical] = rawValue
  }
  return result
}

export interface ExternalTaskMeta {
  id: string
  name: string
  category?: string
  risk?: string
  icon?: string
  defaultSelected?: boolean
  description?: string
  targets?: string[]
  hasClean?: boolean
}

export interface ExternalDescribe {
  name: string
  version?: string
  description?: string
  capabilities?: { fsRoots: string[]; network?: boolean; childProcess?: boolean; customClean?: boolean }
  tasks: ExternalTaskMeta[]
}

export interface ExternalProxyOptions {
  timeoutMs?: number
  env?: Record<string, string>
}

const RUNTIME = String.raw`
const { parentPort, workerData } = require('node:worker_threads')
const { pathToFileURL } = require('node:url')

const MAX_ITEMS = 5000
const env = workerData.env || {}
/** 白名单键统一大写存储；按 Windows 习惯做大小写不敏感读取 */
const envGet = (name) => env[String(name).toUpperCase()] ?? undefined
const noop = () => {}
const state = { plugin: null, tasks: [], ctx: null, config: {} }
${WORKER_CAPABILITY_GUARD_SOURCE}

function makeScanContext(result) {
  return {
    emit(item) { if (result.items.length < MAX_ITEMS) result.items.push(item); else result.itemOutputTruncated = true },
    addError(error) { const key = String(error.code || '') + '|' + String(error.path || '') + '|' + String(error.message || ''); if (result.errorKeys.has(key)) return; result.errorKeys.add(key); if (result.errors.length < 200) result.errors.push(error); else result.errorsTruncated = true; result.errorCount++ },
    addErrorCount(count) { const n = Math.max(0, Math.trunc(Number(count) || 0)); result.errorCount += n; if (n) result.errorsTruncated = true },
    reportRoot(path, status, reason, phase = 'final') { const key = String(path || '').replace(/\\/g, '/').toLowerCase(); if (!key) return; if (!result.rootKeys.has(key)) { result.rootKeys.add(key); result.rootCount++ } const existing = result.rootRecords.get(key); const provisional = result.provisionalRootKeys.has(key); if (existing && !provisional) { if (result.incompleteRootKeys.has(key) && status !== 'incomplete') return; if (existing.status === 'inaccessible' && status !== 'inaccessible') return; if (existing.status === 'scanned' && status === 'excluded') return; if ((existing.status === 'unsupported' || existing.status === 'incomplete') && (status === 'scanned' || status === 'excluded')) return } if (phase === 'progress') result.provisionalRootKeys.add(key); else result.provisionalRootKeys.delete(key); if (status === 'incomplete' && phase !== 'progress') result.incompleteRootKeys.add(key); if (status === 'inaccessible' || status === 'unsupported') result.incompleteRootKeys.add(key); result.rootRecords.set(key, { path, status, reason }) },
    markExcluded(path, reason) { result.excludedCount++; if (result.excludedSamples.length < 200) result.excludedSamples.push({ path, reason }); else result.samplesTruncated = true },
    markExcludedCount(count) { const n = Math.max(0, Math.trunc(Number(count) || 0)); result.excludedCount += n; if (n) result.samplesTruncated = true },
    markIncomplete(reason, path) { if (result.incompleteReasons.length < 100) result.incompleteReasons.push({ reason, path }); else result.samplesTruncated = true; if (path) { const target = String(path).replace(/\\/g, '/').toLowerCase(); const ancestor = [...result.rootRecords.keys()].filter((key) => target === key || target.startsWith(key.endsWith('/') ? key : key + '/')).sort((a, b) => b.length - a.length)[0]; if (ancestor) { result.incompleteRootKeys.add(ancestor); result.provisionalRootKeys.delete(ancestor); const root = result.rootRecords.get(ancestor); result.rootRecords.set(ancestor, { ...root, status: root.status === 'inaccessible' ? 'inaccessible' : 'incomplete', reason }) } } },
    count(kind, bytes = 0, amount = 1) { const n = Math.max(0, Math.trunc(Number(amount) || 0)); if (kind === 'file') result.files += n; else result.dirs += n; result.bytes += Math.max(0, Number(bytes) || 0) },
    logger: { info: noop, warn: noop, debug: noop, error: noop },
    env: { get: envGet, userProfile: env.USERPROFILE, localAppData: env.LOCALAPPDATA, windowsDir: env.WINDIR, temp: env.TEMP },
    pathPolicy: { addRoot: noop, addClearRoot: noop, check: () => ({ allowed: true }), checkClear: () => ({ allowed: true }), containsProtected: () => false },
    signal: undefined,
    throwIfAborted: noop,
  }
}

function makeCtx() {
  return {
    logger: { info: noop, warn: noop, debug: noop, error: noop },
    cleaner: { define(definition) { state.tasks.push(definition); return noop }, list: () => state.tasks },
    pathPolicy: { addRoot: noop, addClearRoot: noop, check: () => ({ allowed: true }), checkClear: () => ({ allowed: true }), containsProtected: () => false },
    settings: { get: () => ({}) },
    system: { env: { get: envGet, userProfile: env.USERPROFILE, localAppData: env.LOCALAPPDATA, windowsDir: env.WINDIR, temp: env.TEMP } },
    effect: (fn) => { try { fn() } catch {}; return noop },
    on: () => noop,
    emit: noop,
  }
}

async function load() {
  if (state.plugin) return state
  const mod = await import(pathToFileURL(workerData.modulePath).href)
  const plugin = mod.default || mod
  if (!plugin || typeof plugin.setup !== 'function') throw new Error('插件缺少 setup()')
  state.plugin = plugin
  // v0.15.0：模块导入完成、setup 执行之前，按插件声明更新运行时能力策略（默认全拒绝）。
  applyRuntimeCapabilityPolicy(plugin.capabilities)
  state.ctx = makeCtx()
  state.config = typeof plugin.Config === 'function' ? plugin.Config({}) : {}
  await plugin.setup(state.ctx, state.config)
  return state
}

async function reapply(rawConfig) {
  await load()
  const plugin = state.plugin
  const next = typeof plugin.Config === 'function' ? plugin.Config(rawConfig || {}) : (rawConfig || {})
  state.tasks.length = 0
  state.config = next
  await plugin.setup(state.ctx, next)
  return state
}

function describe(state) {
  return {
    name: state.plugin.name,
    version: state.plugin.version,
    description: state.plugin.description,
    capabilities: state.plugin.capabilities,
    tasks: state.tasks.map((task) => ({
      id: task.id, name: task.name, category: task.category, risk: task.risk,
      icon: task.icon, defaultSelected: task.defaultSelected, description: task.description,
      targets: task.targets,
      hasClean: typeof task.clean === 'function',
    })),
  }
}

parentPort.on('message', async (message) => {
  try {
    if (message.type === 'describe') {
      const s = await load()
      parentPort.postMessage({ id: message.id, ok: true, value: describe(s) })
      return
    }
    if (message.type === 'configure') {
      const s = await reapply(message.config)
      parentPort.postMessage({ id: message.id, ok: true, value: describe(s) })
      return
    }
    if (message.type === 'clean') {
      const s = await load()
      if (!s.plugin.capabilities || s.plugin.capabilities.customClean !== true) throw new Error('插件未声明 customClean 能力')
      const task = s.tasks.find((item) => item.id === message.taskId)
      if (!task || typeof task.clean !== 'function') throw new Error('插件没有自定义清理 ' + message.taskId)
      const ctx = {
        mode: message.mode || 'delete',
        dryRun: message.dryRun === true,
        logger: { info: noop, warn: noop, debug: noop, error: noop },
        env: { get: envGet },
        pathPolicy: { addRoot: noop, addClearRoot: noop, check: () => ({ allowed: true }), checkClear: () => ({ allowed: true }), containsProtected: () => false },
        throwIfAborted: noop,
        signal: undefined,
      }
      const result = await task.clean(message.items || [], ctx)
      parentPort.postMessage({ id: message.id, ok: true, value: result })
      return
    }
    if (message.type === 'scan') {
      const s = await load()
      const task = s.tasks.find((item) => item.id === message.taskId)
      if (!task || typeof task.scan !== 'function') throw new Error('插件没有任务 ' + message.taskId)
      const result = { items: [], itemOutputTruncated: false, errors: [], errorKeys: new Set(), errorCount: 0, errorsTruncated: false, roots: [], rootKeys: new Set(), rootRecords: new Map(), incompleteRootKeys: new Set(), provisionalRootKeys: new Set(), rootCount: 0, excludedCount: 0, excludedSamples: [], incompleteReasons: [], samplesTruncated: false, files: 0, dirs: 0, bytes: 0 }
      await task.scan(makeScanContext(result))
      result.roots = [...result.rootRecords.values()].slice(0, 200)
      if (result.rootCount > result.roots.length) result.samplesTruncated = true
      delete result.errorKeys
      delete result.rootKeys
      delete result.rootRecords
      delete result.incompleteRootKeys
      delete result.provisionalRootKeys
      parentPort.postMessage({ id: message.id, ok: true, value: result })
      return
    }
    throw new Error('未知指令 ' + message.type)
  } catch (error) {
    parentPort.postMessage({ id: message.id, ok: false, error: String(error && error.stack ? error.stack : error) })
  }
})
`

export interface ExternalScanResult {
  items: Array<Record<string, unknown>>
  itemOutputTruncated: boolean
  errors: Array<{ path: string; message: string; code?: string }>
  errorCount: number
  errorsTruncated: boolean
  roots: Array<{ path: string; status: 'scanned' | 'inaccessible' | 'excluded' | 'unsupported' | 'incomplete'; reason?: string }>
  rootCount: number
  excludedCount: number
  excludedSamples: Array<{ path: string; reason: string }>
  incompleteReasons: Array<{ reason: string; path?: string }>
  samplesTruncated: boolean
  files: number
  dirs: number
  bytes: number
}

interface Pending {
  resolve: (value: any) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

export class ExternalPluginProxy {
  private worker: Worker
  private seq = 0
  private pending = new Map<number, Pending>()
  private closed = false

  private constructor(worker: Worker) {
    this.worker = worker
    worker.on('message', (message: any) => {
      const entry = this.pending.get(message.id)
      if (!entry) return
      clearTimeout(entry.timer)
      this.pending.delete(message.id)
      if (message.ok) entry.resolve(message.value)
      else entry.reject(new Error(message.error))
    })
    worker.on('error', (error) => this.failAll(error))
    worker.on('exit', (code) => {
      if (!this.closed && code !== 0) this.failAll(new Error(`插件 worker 异常退出（code=${code}）`))
    })
  }

  static async create(
    modulePath: string,
    options: ExternalProxyOptions = {},
  ): Promise<{ proxy: ExternalPluginProxy; info: ExternalDescribe }> {
    const worker = new Worker(RUNTIME, {
      eval: true,
      workerData: { modulePath, env: sanitizePluginEnv(options.env ?? process.env) },
      resourceLimits: { maxOldGenerationSizeMb: 128 },
    })
    const proxy = new ExternalPluginProxy(worker)
    const info = (await proxy.call({ type: 'describe' }, options.timeoutMs ?? 15_000)) as ExternalDescribe
    return { proxy, info }
  }

  private call(message: Record<string, unknown>, timeoutMs: number): Promise<unknown> {
    if (this.closed) return Promise.reject(new Error('插件已卸载'))
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`插件调用超时（${timeoutMs} ms）`))
      }, timeoutMs)
      this.pending.set(id, { resolve, reject, timer })
      this.worker.postMessage({ id, ...message })
    })
  }

  scanWithCoverage(taskId: string, timeoutMs = 60_000): Promise<ExternalScanResult> {
    return this.call({ type: 'scan', taskId }, timeoutMs) as Promise<ExternalScanResult>
  }

  /** 兼容旧调用方：仅返回清理项数组。内核注册的扫描任务应使用 scanWithCoverage。 */
  async scan(taskId: string, timeoutMs = 60_000): Promise<Array<Record<string, unknown>>> {
    return (await this.scanWithCoverage(taskId, timeoutMs)).items
  }

  /** 执行插件自定义清理（仅声明并获批 customClean 的插件可用） */
  clean(taskId: string, items: Array<Record<string, unknown>>, options: { mode?: string; dryRun?: boolean } = {}, timeoutMs = 60_000): Promise<unknown> {
    return this.call({ type: 'clean', taskId, items, mode: options.mode, dryRun: options.dryRun }, timeoutMs)
  }

  /** 热更新配置：worker 内重新校验并重跑 setup，不销毁 worker */
  configure(config: Record<string, unknown>, timeoutMs = 15_000): Promise<ExternalDescribe> {
    return this.call({ type: 'configure', config }, timeoutMs) as Promise<ExternalDescribe>
  }

  private failAll(error: Error): void {
    if (this.closed) return
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer)
      entry.reject(error)
    }
    this.pending.clear()
  }

  async dispose(): Promise<void> {
    this.closed = true
    await this.worker.terminate()
  }
}
