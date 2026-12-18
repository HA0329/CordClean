/**
 * 外部 v2 native 插件的 Worker-first 运行时（cleaner / widget / active）。
 *
 * 设计边界（v0.19.0）：
 * - 仅覆盖 dataDir/plugins 下的 v2 外部包中 kind ∈ cleaner/widget/active 的插件；
 *   内置插件、desktop/integration 以及旧式单文件 native 插件仍在宿主进程内加载。
 * - 插件代码运行在 worker_threads 中，通过 RPC façade（ctx.cleaner / ctx.ui /
 *   ctx.system / ctx.pathPolicy / 只读 settings）代理到宿主；任务注册、UI 解析器/
 *   命令注册、扫描事件与 UI 推送都由消息协议转发。
 * - 清理任务只支持 scan 候选（不提供 clean 回调）：文件/目录删除始终由宿主清理引擎、
 *   补偿链与执行器完成，宿主是唯一删除入口。
 * - **不是 OS 沙箱**：worker_threads 提供崩溃/资源/生命周期隔离与 JS 层消息边界，
 *   不是操作系统级文件/网络/进程隔离；插件代码仍在 Node 环境中运行，OS 级隔离是
 *   下一阶段（独立子进程 + Job Object/受限令牌/Low IL/ACL）的工作。
 */
import { Worker } from 'node:worker_threads'
import type {
  PluginKind,
  PluginUiContributions,
  TaskDefinition,
  TaskScanContext,
  TaskEnv,
} from '@cordclean/shared'
import { errorMessage } from '@cordclean/utils'
import { sanitizePluginEnv } from './external-proxy.ts'

/** 可序列化的任务元数据（scan/clean 回调留在 worker 内）。 */
export interface NativeWorkerTaskMeta {
  id: string
  name: string
  description?: string
  category: string
  risk: string
  icon?: string
  requiresAdmin?: boolean
  defaultSelected?: boolean
  targets?: string[]
  tips?: string[]
  estimatedMs?: number
}

export interface NativeWorkerMeta {
  name: string
  kind: string
  description?: string
  version?: string
  inject: string[]
  contributes?: PluginUiContributions | null
  configurable: boolean
  defaults: Record<string, unknown>
  config: Record<string, unknown>
}

export interface NativeWorkerEnvSnapshot {
  platform: string
  arch: string
  elevated: boolean
  username: string
  systemDrive: string
  windowsDir: string
  programFiles: string
  programFilesX86: string
  programData: string
  appData: string
  localAppData: string
  userProfile: string
  dataDir: string
  drives: string[]
  /** 白名单环境变量快照（不包含 API Key/Token/Secret）；只用于 env.get(name)。 */
  vars: Record<string, string>
}

export interface NativeWorkerUiNotification {
  title: string
  message?: string
  level?: 'info' | 'success' | 'warning' | 'error'
}

/** 宿主向 worker 运行时提供的注册/查询回调；返回 disposer 用于清理。 */
export interface NativeWorkerHostCallbacks {
  registerTask(meta: NativeWorkerTaskMeta): () => void
  registerResolver(pluginName: string, id: string, handler: (params?: Record<string, unknown>) => Promise<unknown>): () => void
  registerCommand(pluginName: string, id: string, handler: (params?: Record<string, unknown>) => Promise<unknown>): () => void
  emitUi(pluginName: string, event: string, payload?: unknown): void
  notifyUi(pluginName: string, notification: NativeWorkerUiNotification): void
  addRoot(target: string, source?: string): () => void
  systemCall(method: string, args: unknown[]): Promise<unknown>
  log(level: 'debug' | 'info' | 'warn' | 'error', message: string): void
  onFatal?(error: Error): void
}

export interface NativeWorkerSandboxOptions {
  /** 允许读取的根（Node 权限模型 --allow-fs-read）；未列出的路径读取会抛 ERR_ACCESS_DENIED */
  readRoots: string[]
  /** 允许写入的根（默认空 = 禁止写入） */
  writeRoots?: string[]
  /** 是否允许网络全局 API（默认 false：禁用 fetch/WebSocket 等全局） */
  allowNetwork?: boolean
  /** 是否允许 child_process（默认 false） */
  allowSubprocess?: boolean
  /** 是否允许再创建 worker_threads（默认 false） */
  allowWorkerThreads?: boolean
}

export interface NativeWorkerProxyOptions {
  pluginId: string
  manifestKind: string
  modulePath: string
  config: Record<string, unknown>
  env: NativeWorkerEnvSnapshot
  settings: Record<string, unknown>
  callbacks: NativeWorkerHostCallbacks
  initTimeoutMs?: number
  scanTimeoutMs?: number
  rpcTimeoutMs?: number
  resourceLimitsMb?: number
  /** 启用 Node 权限模型沙箱（跨平台）：限制文件读写、子进程/worker 创建并禁用网络全局 */
  sandbox?: NativeWorkerSandboxOptions
}

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

interface ActiveScan {
  scanCtx: TaskScanContext
}

const WORKER_SCRIPT = String.raw`
const { parentPort, workerData } = require('node:worker_threads')
const { pathToFileURL } = require('node:url')

const SUPPORTED_SERVICES = Array.isArray(workerData.supportedServices) ? workerData.supportedServices : []
const UNSUPPORTED_SERVICES = ['window', 'rules', 'evaluator', 'history', 'quarantine', 'compensate', 'executor', 'recycleBin', 'ai', 'aiContext', 'egress']
// P6 沙箱：网络权限默认关闭（Node 权限模型不覆盖网络，因此在这里移除网络全局作为第二道闸）
if (workerData.sandbox && workerData.sandbox.allowNetwork !== true) {
  for (const key of ['fetch', 'WebSocket', 'EventSource', 'XMLHttpRequest']) {
    try { Object.defineProperty(globalThis, key, { value: undefined, configurable: false, writable: false }) } catch {}
  }
}
const env = workerData.env || {}
const envVars = env.vars || {}
const settings = workerData.settings || {}
const state = {
  module: null,
  plugin: null,
  config: {},
  tasks: new Map(),
  effects: [],
  resolvers: new Map(),
  commands: new Map(),
  scans: new Map(),
  events: new Map(),
  disposed: false,
  seq: 0,
  pendingHost: new Map(),
  scoped: [],
}

function safeString(value) {
  if (typeof value === 'string') return value
  try { return JSON.stringify(value) } catch { return String(value) }
}
function log(level, args) {
  const list = Array.isArray(args) ? args : [args]
  try { parentPort.postMessage({ type: 'log', level, args: list.map(safeString) }) } catch {}
}
function post(message) {
  try { parentPort.postMessage(message) } catch (error) { /* worker 正在关闭 */ }
}
function envGet(name) {
  const key = String(name == null ? '' : name)
  if (Object.prototype.hasOwnProperty.call(envVars, key)) return envVars[key]
  const upper = key.toUpperCase()
  return Object.prototype.hasOwnProperty.call(envVars, upper) ? envVars[upper] : undefined
}
const taskEnv = {
  platform: env.platform,
  arch: env.arch,
  elevated: env.elevated === true,
  username: env.username,
  systemDrive: env.systemDrive,
  windowsDir: env.windowsDir,
  programFiles: env.programFiles,
  programFilesX86: env.programFilesX86,
  programData: env.programData,
  appData: env.appData,
  localAppData: env.localAppData,
  userProfile: env.userProfile,
  dataDir: env.dataDir,
  drives: Array.isArray(env.drives) ? env.drives.slice() : [],
  get: envGet,
}
function makeLogger() {
  return {
    debug: function (message) { log('debug', Array.prototype.slice.call(arguments)) },
    info: function (message) { log('info', Array.prototype.slice.call(arguments)) },
    warn: function (message) { log('warn', Array.prototype.slice.call(arguments)) },
    error: function (message) { log('error', Array.prototype.slice.call(arguments)) },
  }
}

function hostCall(method, args) {
  return new Promise(function (resolve, reject) {
    const id = 'h' + (++state.seq)
    const timer = setTimeout(function () {
      if (state.pendingHost.has(id)) {
        state.pendingHost.delete(id)
        reject(new Error('宿主调用超时：' + method))
      }
    }, 20000)
    state.pendingHost.set(id, {
      resolve: function (value) { clearTimeout(timer); resolve(value) },
      reject: function (error) { clearTimeout(timer); reject(error) },
    })
    post({ type: 'host-request', id, method, args: Array.isArray(args) ? args : [] })
  })
}

function makeEventBus() {
  return {
    on: function (event, listener) {
      const key = String(event)
      if (typeof listener !== 'function') return function () {}
      if (!state.events.has(key)) state.events.set(key, new Set())
      state.events.get(key).add(listener)
      return function () { const set = state.events.get(key); if (set) set.delete(listener) }
    },
    emit: function (event) {
      const key = String(event)
      const args = Array.prototype.slice.call(arguments, 1)
      const set = state.events.get(key)
      if (!set) return
      for (const listener of Array.from(set)) {
        try { listener.apply(null, args) } catch (error) { log('warn', ['插件事件监听器异常：' + safeString(error)]) }
      }
    },
  }
}

function makePathPolicy() {
  return {
    addRoot: function (target, source) {
      const value = String(target == null ? '' : target)
      if (!value) return function () {}
      post({ type: 'path-policy-add-root', target: value, source: source == null ? undefined : String(source) })
      let removed = false
      return function () {
        if (removed) return
        removed = true
        post({ type: 'path-policy-remove-root', target: value })
      }
    },
    addClearRoot: function () {
      log('warn', ['worker 外部插件不支持 addClearRoot（清空白名单），已忽略'])
      return function () {}
    },
    check: function () { return { allowed: true } },
    checkClear: function () { return { allowed: true } },
    isProtected: function () { return false },
    containsProtected: function () { return false },
    rootOf: function () { return undefined },
    roots: function () { return [] },
  }
}

function pickTaskMeta(definition) {
  const toList = function (value) { return Array.isArray(value) ? value.map(function (item) { return String(item) }) : [] }
  return {
    id: String(definition.id || ''),
    name: String(definition.name || definition.id || ''),
    description: definition.description == null ? undefined : String(definition.description),
    category: definition.category == null ? 'apps' : String(definition.category),
    risk: definition.risk == null ? 'caution' : String(definition.risk),
    icon: definition.icon == null ? undefined : String(definition.icon),
    requiresAdmin: definition.requiresAdmin === true,
    defaultSelected: definition.defaultSelected === true,
    targets: toList(definition.targets),
    tips: toList(definition.tips),
    estimatedMs: typeof definition.estimatedMs === 'number' && Number.isFinite(definition.estimatedMs) ? definition.estimatedMs : undefined,
  }
}

function makeCleaner() {
  return {
    define: function (definition) {
      if (!definition || typeof definition !== 'object') throw new Error('清理任务定义必须是对象')
      if (typeof definition.clean === 'function') {
        throw new Error('Worker 运行时的外部插件不支持自定义 clean；只允许 scan 候选，删除由宿主清理引擎执行')
      }
      if (typeof definition.scan !== 'function') throw new Error('清理任务必须提供 scan(scanCtx)')
      const id = String(definition.id || '')
      if (!id) throw new Error('清理任务必须声明 id')
      if (state.tasks.has(id)) throw new Error('清理任务 id 重复：' + id)
      state.tasks.set(id, definition)
      post({ type: 'task-defined', task: pickTaskMeta(definition) })
      let removed = false
      return function () {
        if (removed) return
        removed = true
        state.tasks.delete(id)
        post({ type: 'task-removed', taskId: id })
      }
    },
    list: function () {
      return Array.from(state.tasks.values()).map(pickTaskMeta)
    },
  }
}

function rememberUiHandler(kind, pluginName, id, handler) {
  if (typeof handler !== 'function') throw new Error('ctx.ui.' + kind + ' 需要 handler 函数')
  const name = String(pluginName == null ? '' : pluginName)
  const key = name + '\u0000' + String(id)
  const map = kind === 'resolve' ? state.resolvers : state.commands
  map.set(key, handler)
  post({ type: 'ui-registered', kind, pluginName: name, id: String(id) })
  let removed = false
  return function () {
    if (removed) return
    removed = true
    map.delete(key)
    post({ type: 'ui-unregistered', kind, pluginName: name, id: String(id) })
  }
}

function makeUi() {
  return {
    resolve: function (pluginName, id, handler) { return rememberUiHandler('resolve', pluginName, id, handler) },
    command: function (pluginName, id, handler) { return rememberUiHandler('command', pluginName, id, handler) },
    emit: function (pluginName, event, payload) {
      post({ type: 'ui-emit', pluginName: String(pluginName == null ? '' : pluginName), event: String(event == null ? '' : event), payload: payload })
    },
    notify: function (pluginName, notification) {
      const input = notification && typeof notification === 'object' ? notification : {}
      post({
        type: 'ui-notify',
        pluginName: String(pluginName == null ? '' : pluginName),
        notification: {
          title: String(input.title == null ? '' : input.title),
          message: input.message == null ? undefined : String(input.message),
          level: input.level == null ? 'info' : String(input.level),
        },
      })
    },
    register: function () { throw new Error('worker 外部插件请通过 export const contributes 声明 UI 贡献，不要调用 ctx.ui.register') },
  }
}

function makeSystem() {
  return {
    env: taskEnv,
    info: function () { return hostCall('system.info', []) },
    live: function () { return hostCall('system.live', []) },
    disks: function (force) { return hostCall('system.disks', [force === true]) },
    hotspots: function () { return hostCall('system.hotspots', []) },
    exists: function (target) { return hostCall('system.exists', [String(target == null ? '' : target)]) },
  }
}

function makeSettings() {
  return {
    file: settings.file,
    get: function () { return settings },
    patch: function () { throw new Error('worker 外部插件不支持修改宿主设置（settings.patch）') },
    set: function () { throw new Error('worker 外部插件不支持修改宿主设置（settings.set）') },
    onChange: function () { return function () {} },
  }
}

function makeCtx() {
  const bus = makeEventBus()
  const ctx = {
    logger: makeLogger(),
    effect: function (fn) {
      let cleanup = null
      let done = false
      const run = function () {
        if (done) return
        done = true
        if (typeof cleanup === 'function') {
          try { cleanup() } catch (error) { log('warn', ['effect disposer 异常：' + safeString(error)]) }
        }
      }
      const result = fn()
      if (typeof result === 'function') cleanup = result
      else if (result && typeof result.then === 'function') {
        result.then(function (disposer) { if (typeof disposer === 'function') cleanup = disposer }, function (error) { log('warn', ['异步 effect 失败：' + safeString(error)]) })
      }
      state.effects.push(run)
      return run
    },
    on: bus.on,
    emit: bus.emit,
    cleaner: makeCleaner(),
    ui: makeUi(),
    system: makeSystem(),
    settings: makeSettings(),
    pathPolicy: makePathPolicy(),
    pluginScope: function (options) {
      if (state.disposed) throw new Error('worker 已卸载，不能创建新的 pluginScope')
      const scopeId = String((options && options.pluginId) || (state.plugin && state.plugin.name) || (state.module && state.module.name) || workerData.pluginId || '')
      const disposers = []
      const track = function (fn) { if (typeof fn === 'function') disposers.push(fn); return fn }
      const scope = {
        pluginId: scopeId,
        disposed: false,
        cleaner: { define: function (task, pluginId) { const d = ctx.cleaner.define(task, pluginId || scopeId); return track(function () { try { d() } catch {} }) } },
        ui: {
          register: function (contributions, kind) { return track(ctx.ui.register(scopeId, contributions, kind)) },
          resolve: function (id, handler) { return track(ctx.ui.resolve(scopeId, id, handler)) },
          command: function (id, handler) { return track(ctx.ui.command(scopeId, id, handler)) },
          emit: function (event, payload) { ctx.ui.emit(scopeId, event, payload) },
          notify: function (notification) { ctx.ui.notify(scopeId, notification) },
        },
        pathPolicy: { addRoot: function (target, source) { return track(ctx.pathPolicy.addRoot(target, source || scopeId)) } },
        track: track,
        onDispose: function (fn) { track(fn); return function () {} },
        dispose: function () {
          if (scope.disposed) return
          scope.disposed = true
          for (const fn of disposers.splice(0).reverse()) { try { fn() } catch {} }
        },
      }
      state.scoped.push(scope)
      return scope
    },
    plugin: function () { throw new Error('worker 外部插件不支持 ctx.plugin(...) 嵌套插件') },
  }
  for (const service of UNSUPPORTED_SERVICES) {
    Object.defineProperty(ctx, service, {
      configurable: true,
      enumerable: false,
      get: function () {
        throw new Error('worker 运行时不支持 ctx.' + service + '；外部 cleaner/widget/active 插件仅可使用 cleaner/ui/system/pathPolicy/settings（只读）')
      },
    })
  }
  return ctx
}

function resolveConfig(raw) {
  const schema = (state.plugin && state.plugin.Config) || (state.module && state.module.Config)
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  if (!schema) return input
  try {
    if (typeof schema === 'function') {
      const value = schema(input)
      return value && typeof value === 'object' ? value : {}
    }
    if (schema['~standard'] && typeof schema['~standard'].validate === 'function') {
      const result = schema['~standard'].validate(input)
      if (result && result.issues && result.issues.length) {
        const detail = result.issues.map(function (issue) {
          const path = issue && issue.path && issue.path.length ? issue.path.join('.') + ': ' : ''
          return path + String(issue && issue.message ? issue.message : '配置不合法')
        }).join('；')
        throw new Error(detail)
      }
      return result && result.value && typeof result.value === 'object' ? result.value : input
    }
    return input
  } catch (error) {
    throw new Error('配置校验失败：' + safeString(error && error.message ? error.message : error))
  }
}

function defaultsOf() {
  try { return resolveConfig({}) } catch { return {} }
}

async function loadPlugin() {
  if (state.plugin) return state.plugin
  const url = pathToFileURL(workerData.modulePath).href + '?v=' + Date.now().toString(36)
  state.module = await import(url)
  const plugin = state.module.default || state.module
  if (!plugin || typeof plugin.apply !== 'function') throw new Error('worker 外部插件必须导出 apply(ctx)（原生 Cordis 契约）')
  const inject = Array.isArray(plugin.inject) ? plugin.inject.map(String) : []
  const unsupported = inject.filter(function (service) { return SUPPORTED_SERVICES.indexOf(service) === -1 && UNSUPPORTED_SERVICES.indexOf(service) !== -1 })
  if (unsupported.length) throw new Error('worker 运行时不支持服务：' + unsupported.join(', ') + '（仅支持 ' + SUPPORTED_SERVICES.join(', ') + '）')
  state.plugin = plugin
  return plugin
}

function buildMeta() {
  const plugin = state.plugin
  const rawContributes = plugin.contributes == null ? (state.module && state.module.contributes) : plugin.contributes
  let contributes = null
  if (rawContributes && typeof rawContributes === 'object') {
    try { contributes = JSON.parse(JSON.stringify(rawContributes)) } catch { contributes = null }
  }
  return {
    name: String(plugin.name || (state.module && state.module.name) || workerData.pluginId),
    kind: String(plugin.kind || workerData.manifestKind || 'cleaner'),
    description: plugin.description == null ? undefined : String(plugin.description),
    version: plugin.version == null ? undefined : String(plugin.version),
    inject: Array.isArray(plugin.inject) ? plugin.inject.map(String) : [],
    contributes: contributes,
    configurable: Boolean(plugin.Config || (state.module && state.module.Config)),
    defaults: defaultsOf(),
    config: state.config,
  }
}

function makeScanContext(scanId, controller) {
  const emitEvent = function (method, args) {
    post({ type: 'scan-event', scanId, method, args })
  }
  return {
    signal: controller.signal,
    config: state.config,
    logger: makeLogger(),
    pathPolicy: makePathPolicy(),
    env: taskEnv,
    emit: function (draft) { emitEvent('emit', [draft]) },
    count: function (kind, bytes, amount) { emitEvent('count', [kind, bytes == null ? 0 : bytes, amount == null ? 1 : amount]) },
    addError: function (error) {
      const input = error && typeof error === 'object' ? error : { path: '', message: String(error) }
      emitEvent('addError', [{ path: String(input.path == null ? '' : input.path), message: String(input.message == null ? '' : input.message), code: input.code == null ? undefined : String(input.code) }])
    },
    addErrorCount: function (count) { emitEvent('addErrorCount', [count]) },
    reportRoot: function (path, status, reason, phase) { emitEvent('reportRoot', [path, status, reason, phase]) },
    markExcluded: function (path, reason) { emitEvent('markExcluded', [path, reason]) },
    markExcludedCount: function (count) { emitEvent('markExcludedCount', [count]) },
    markIncomplete: function (reason, path) { emitEvent('markIncomplete', [reason, path]) },
    throwIfAborted: function () {
      if (controller.signal.aborted) {
        const error = new Error('扫描已取消')
        error.name = 'AbortError'
        throw error
      }
    },
  }
}

async function handleRequest(message) {
  const id = message.id
  try {
    if (message.type === 'init') {
      const plugin = await loadPlugin()
      state.config = resolveConfig(message.config)
      const ctx = makeCtx()
      const returned = await plugin.apply(ctx, state.config)
      if (typeof returned === 'function') { state.effects.push(returned) }
      post({ id, ok: true, value: buildMeta() })
      return
    }
    if (message.type === 'validate-config') {
      await loadPlugin()
      const validated = resolveConfig(message.config)
      post({ id, ok: true, value: validated })
      return
    }
    if (message.type === 'run-resolver' || message.type === 'run-command') {
      const kind = message.type === 'run-resolver' ? 'resolve' : 'command'
      const key = String(message.pluginName == null ? '' : message.pluginName) + '\u0000' + String(message.resolverId == null ? '' : message.resolverId)
      const handler = (kind === 'resolve' ? state.resolvers : state.commands).get(key)
      if (!handler) throw new Error('没有找到 worker 插件' + (kind === 'resolve' ? ' UI 解析器：' : '命令：') + key.replace('\u0000', '/'))
      const value = await handler(message.params)
      post({ id, ok: true, value })
      return
    }
    if (message.type === 'scan') {
      const task = state.tasks.get(String(message.taskId))
      if (!task) throw new Error('插件没有任务 ' + message.taskId)
      const scanId = String(message.scanId)
      const controller = new AbortController()
      state.scans.set(scanId, controller)
      try {
        const returned = await task.scan(makeScanContext(scanId, controller))
        if (Array.isArray(returned)) {
          for (const draft of returned) post({ type: 'scan-event', scanId, method: 'emit', args: [draft] })
        }
      } finally {
        state.scans.delete(scanId)
      }
      post({ id, ok: true, value: null })
      return
    }
    if (message.type === 'dispose') {
      if (!state.disposed) {
        state.disposed = true
        for (const scope of state.scoped.splice(0).reverse()) {
          try { scope.dispose() } catch (error) { log('warn', ['pluginScope dispose 异常：' + safeString(error)]) }
        }
        const effects = state.effects.slice().reverse()
        state.effects.length = 0
        for (const cleanup of effects) {
          try { cleanup() } catch (error) { log('warn', ['dispose cleanup 异常：' + safeString(error)]) }
        }
        state.tasks.clear()
        state.resolvers.clear()
        state.commands.clear()
      }
      post({ id, ok: true, value: null })
      return
    }
    throw new Error('未知指令：' + message.type)
  } catch (error) {
    const text = error && error.stack ? error.stack : String(error)
    try { post({ id, ok: false, error: text }) } catch {}
  }
}

parentPort.on('message', function (message) {
  if (!message || typeof message !== 'object') return
  if (message.type === 'host-response') {
    const pending = state.pendingHost.get(message.id)
    if (!pending) return
    state.pendingHost.delete(message.id)
    if (message.ok) pending.resolve(message.value)
    else pending.reject(new Error(String(message.error || '宿主调用失败')))
    return
  }
  if (message.type === 'scan-cancel') {
    const controller = state.scans.get(String(message.scanId))
    if (controller) controller.abort()
    return
  }
  if (message.type === 'host-request') {
    // 由宿主处理；worker 侧不会有 host-request 入站，忽略
    return
  }
  if (message && typeof message.id !== 'undefined') {
    void handleRequest(message)
    return
  }
  if (message.type === 'shutdown') {
    try { process.exit(0) } catch {}
  }
})
`

type OneWayMessage = Record<string, any>

/** worker 线程进程代理：管理协议、扫描事件、UI/任务注册的宿主侧生命周期。 */
export class NativeWorkerProxy {
  readonly worker: Worker
  private readonly options: NativeWorkerProxyOptions
  private readonly callbacks: NativeWorkerHostCallbacks
  private readonly pending = new Map<number, PendingRequest>()
  private readonly hostRequests = new Set<string>()
  private readonly activeScans = new Map<string, ActiveScan>()
  private readonly taskDisposers = new Map<string, () => void>()
  private readonly uiDisposers = new Map<string, () => void>()
  private readonly rootDisposers = new Map<string, Array<() => void>>()
  private readonly hostErrors: Error[] = []
  private seq = 0
  private closed = false
  private disposing = false
  private fatalReported = false
  private disposePromise?: Promise<void>
  private _meta?: NativeWorkerMeta

  private constructor(worker: Worker, options: NativeWorkerProxyOptions) {
    this.worker = worker
    this.options = options
    this.callbacks = options.callbacks
    worker.on('message', (message: OneWayMessage) => this.onMessage(message))
    worker.on('error', (error) => this.handleFatal(error instanceof Error ? error : new Error(String(error))))
    worker.on('exit', (code) => {
      if (this.disposing || this.closed) return
      this.handleFatal(new Error(`插件 worker 异常退出（code=${code}）`))
    })
  }

  /** 启动 worker、加载插件、执行 apply 并完成宿主侧注册。 */
  static async create(options: NativeWorkerProxyOptions): Promise<{ proxy: NativeWorkerProxy; meta: NativeWorkerMeta }> {
    const workerData = {
      pluginId: options.pluginId,
      manifestKind: options.manifestKind,
      modulePath: options.modulePath,
      env: options.env,
      settings: options.settings,
      supportedServices: ['cleaner', 'ui', 'system', 'pathPolicy', 'settings'],
      sandbox: options.sandbox ?? null,
    }
    const execArgv: string[] = []
    if (options.sandbox) {
      execArgv.push('--permission')
      for (const root of new Set(options.sandbox.readRoots.filter(Boolean))) execArgv.push(`--allow-fs-read=${root}`)
      for (const root of new Set((options.sandbox.writeRoots ?? []).filter(Boolean))) execArgv.push(`--allow-fs-write=${root}`)
      if (options.sandbox.allowSubprocess) execArgv.push('--allow-child-process')
      if (options.sandbox.allowWorkerThreads) execArgv.push('--allow-worker')
    }
    const worker = new Worker(WORKER_SCRIPT, {
      eval: true,
      workerData,
      execArgv,
      resourceLimits: { maxOldGenerationSizeMb: options.resourceLimitsMb ?? 192 },
    })
    worker.unref()
    const proxy = new NativeWorkerProxy(worker, options)
    try {
      const meta = (await proxy.request({ type: 'init', config: options.config ?? {} }, options.initTimeoutMs ?? 20_000)) as NativeWorkerMeta
      if (proxy.hostErrors.length > 0) {
        throw new Error('插件注册宿主资源失败：' + proxy.hostErrors.map((error) => errorMessage(error)).join('；'))
      }
      proxy._meta = meta
      return { proxy, meta }
    } catch (error) {
      await proxy.dispose().catch(() => {})
      throw error
    }
  }

  get meta(): NativeWorkerMeta | undefined {
    return this._meta
  }

  /** 在当前 worker 中验证配置（不重启、不应用）；失败时抛出配置错误。 */
  async validateConfig(config: Record<string, unknown>): Promise<Record<string, unknown>> {
    const result = await this.request({ type: 'validate-config', config: config ?? {} }, this.options.rpcTimeoutMs ?? 15_000)
    return result && typeof result === 'object' && !Array.isArray(result) ? (result as Record<string, unknown>) : {}
  }

  /**
   * 在 worker 中执行任务的 scan，把流式事件映射到宿主 TaskScanContext。
   * 宿主清理引擎仍负责路径策略、去重、截断、覆盖完整性与删除链。
   */
  async scan(taskId: string, scanCtx: TaskScanContext): Promise<void> {
    if (this.closed) throw new Error('插件 worker 已卸载')
    const scanId = `ns${++this.seq}${Date.now().toString(36)}`
    const onAbort = () => {
      try { this.worker.postMessage({ type: 'scan-cancel', scanId }) } catch { /* worker 已关闭 */ }
    }
    if (scanCtx.signal.aborted) onAbort()
    else scanCtx.signal.addEventListener('abort', onAbort, { once: true })
    this.activeScans.set(scanId, { scanCtx })
    try {
      await this.request({ type: 'scan', taskId, scanId }, this.options.scanTimeoutMs ?? 120_000)
      if (scanCtx.signal.aborted) throw abortError()
    } catch (error) {
      if (scanCtx.signal.aborted) throw abortError()
      throw error
    } finally {
      scanCtx.signal.removeEventListener('abort', onAbort)
      this.activeScans.delete(scanId)
    }
  }

  /** 请求 worker 运行 effect disposers 并终止线程；幂等。 */
  async dispose(): Promise<void> {
    if (this.disposePromise) return this.disposePromise
    this.disposePromise = (async () => {
      this.disposing = true
      try {
        await this.request({ type: 'dispose' }, 3_000)
      } catch {
        /* worker 可能已崩溃或已自行退出；继续清理宿主侧注册 */
      }
      this.closed = true
      this.cleanupHostRegistrations()
      this.rejectPending(new Error('插件 worker 已卸载'))
      try { await this.worker.terminate() } catch { /* 忽略重复终止 */ }
    })()
    return this.disposePromise
  }

  private post(message: Record<string, unknown>): void {
    if (this.closed) return
    try { this.worker.postMessage(message) } catch { /* worker 已关闭 */ }
  }

  private request(message: Record<string, unknown>, timeoutMs: number): Promise<unknown> {
    if (this.closed) return Promise.reject(new Error('插件 worker 已卸载'))
    const id = ++this.seq
    if (message.type === 'init') {
      // init 请求使用独立 id，避免与 host-request/host-response id 冲突
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`插件 worker 调用超时（${timeoutMs} ms）：${String(message.type)}`))
      }, timeoutMs)
      this.pending.set(id, { resolve, reject, timer })
      this.post({ id, ...message })
    })
  }

  private onMessage(message: OneWayMessage): void {
    if (!message || typeof message !== 'object') return
    if (typeof message.id === 'number' && message.type !== 'host-request' && Object.prototype.hasOwnProperty.call(message, 'ok')) {
      const pending = this.pending.get(message.id)
      if (!pending) return
      clearTimeout(pending.timer)
      this.pending.delete(message.id)
      if (message.ok) pending.resolve(message.value)
      else pending.reject(new Error(String(message.error ?? '插件 worker 调用失败')))
      return
    }
    switch (message.type) {
      case 'host-request':
        void this.handleHostRequest(message)
        return
      case 'scan-event':
        this.applyScanEvent(message)
        return
      case 'task-defined':
        this.handleTaskDefined(message.task)
        return
      case 'task-removed':
        this.disposeKey(this.taskDisposers, String(message.taskId ?? ''))
        return
      case 'ui-registered':
        this.handleUiRegistered(String(message.kind ?? ''), String(message.pluginName ?? ''), String(message.id ?? ''))
        return
      case 'ui-unregistered': {
        const key = `${String(message.kind ?? '')}|${String(message.pluginName ?? '')}|${String(message.id ?? '')}`
        this.disposeKey(this.uiDisposers, key)
        return
      }
      case 'ui-emit':
        try { this.callbacks.emitUi(String(message.pluginName ?? ''), String(message.event ?? ''), message.payload) } catch (error) { this.callbacks.log('warn', `UI 事件转发失败：${errorMessage(error)}`) }
        return
      case 'ui-notify':
        try {
          const note = message.notification && typeof message.notification === 'object' ? message.notification : {}
          this.callbacks.notifyUi(String(message.pluginName ?? ''), {
            title: String(note.title ?? ''),
            ...(note.message === undefined ? {} : { message: String(note.message) }),
            ...(note.level === undefined ? {} : { level: note.level as NativeWorkerUiNotification['level'] }),
          })
        } catch (error) { this.callbacks.log('warn', `UI 通知转发失败：${errorMessage(error)}`) }
        return
      case 'path-policy-add-root':
        this.addRoot(String(message.target ?? ''), message.source === undefined ? undefined : String(message.source))
        return
      case 'path-policy-remove-root':
        this.removeRoot(String(message.target ?? ''))
        return
      case 'log':
        try {
          const level = ['debug', 'info', 'warn', 'error'].includes(String(message.level)) ? message.level as 'debug' | 'info' | 'warn' | 'error' : 'info'
          const text = Array.isArray(message.args) ? message.args.map(String).join(' ') : String(message.args ?? '')
          this.callbacks.log(level, text)
        } catch { /* 日志失败不影响运行 */ }
        return
      default:
        return
    }
  }

  private async handleHostRequest(message: OneWayMessage): Promise<void> {
    if (message.id === undefined || message.id === null) return
    const id = String(message.id)
    if (this.hostRequests.has(id)) return
    this.hostRequests.add(id)
    try {
      const value = await this.callbacks.systemCall(String(message.method ?? ''), Array.isArray(message.args) ? message.args : [])
      this.post({ type: 'host-response', id, ok: true, value })
    } catch (error) {
      this.post({ type: 'host-response', id, ok: false, error: errorMessage(error) })
    } finally {
      this.hostRequests.delete(id)
    }
  }

  private applyScanEvent(message: OneWayMessage): void {
    const scan = this.activeScans.get(String(message.scanId ?? ''))
    if (!scan) return
    const method = String(message.method ?? '')
    const args = Array.isArray(message.args) ? message.args : []
    try {
      if (method === 'emit') scan.scanCtx.emit(args[0] as any)
      else if (method === 'count') scan.scanCtx.count(args[0] as any, args[1] as any, args[2] as any)
      else if (method === 'addError') scan.scanCtx.addError(args[0] as any)
      else if (method === 'addErrorCount') scan.scanCtx.addErrorCount(args[0] as any)
      else if (method === 'reportRoot') (scan.scanCtx as any).reportRoot?.(args[0], args[1], args[2], args[3])
      else if (method === 'markExcluded') (scan.scanCtx as any).markExcluded?.(args[0], args[1])
      else if (method === 'markExcludedCount') (scan.scanCtx as any).markExcludedCount?.(args[0])
      else if (method === 'markIncomplete') (scan.scanCtx as any).markIncomplete?.(args[0], args[1])
    } catch (error) {
      this.callbacks.log('warn', `扫描事件 ${method} 处理失败：${errorMessage(error)}`)
    }
  }

  private handleTaskDefined(raw: unknown): void {
    const meta = raw as NativeWorkerTaskMeta | undefined
    if (!meta || typeof meta.id !== 'string' || !meta.id) {
      this.hostErrors.push(new Error('插件返回了非法任务定义（缺少 id）'))
      return
    }
    if (this.taskDisposers.has(meta.id)) {
      this.hostErrors.push(new Error(`任务 id 重复：${meta.id}`))
      return
    }
    try {
      const dispose = this.callbacks.registerTask(meta)
      this.taskDisposers.set(meta.id, dispose)
    } catch (error) {
      this.hostErrors.push(error instanceof Error ? error : new Error(String(error)))
    }
  }

  private handleUiRegistered(kind: string, pluginName: string, id: string): void {
    if (kind !== 'resolve' && kind !== 'command') return
    if (!id) return
    const key = `${kind}|${pluginName}|${id}`
    if (this.uiDisposers.has(key)) return
    const handler = (params?: Record<string, unknown>) => this.request(
      { type: kind === 'resolve' ? 'run-resolver' : 'run-command', pluginName, resolverId: id, params },
      this.options.rpcTimeoutMs ?? 30_000,
    )
    try {
      const dispose = kind === 'resolve'
        ? this.callbacks.registerResolver(pluginName, id, handler)
        : this.callbacks.registerCommand(pluginName, id, handler)
      this.uiDisposers.set(key, dispose)
    } catch (error) {
      this.hostErrors.push(error instanceof Error ? error : new Error(String(error)))
    }
  }

  private addRoot(target: string, source?: string): void {
    if (!target) return
    try {
      const dispose = this.callbacks.addRoot(target, source)
      const list = this.rootDisposers.get(target) ?? []
      list.push(dispose)
      this.rootDisposers.set(target, list)
    } catch (error) {
      this.callbacks.log('warn', `pathPolicy.addRoot 失败：${errorMessage(error)}`)
    }
  }

  private removeRoot(target: string): void {
    const list = this.rootDisposers.get(target)
    if (!list || !list.length) return
    const dispose = list.pop()
    try { dispose?.() } catch { /* 忽略清理异常 */ }
    if (list.length) this.rootDisposers.set(target, list)
    else this.rootDisposers.delete(target)
  }

  private disposeKey(map: Map<string, () => void>, key: string): void {
    const dispose = map.get(key)
    if (!dispose) return
    map.delete(key)
    try { dispose() } catch { /* 忽略清理异常 */ }
  }

  private cleanupHostRegistrations(): void {
    for (const key of Array.from(this.taskDisposers.keys())) this.disposeKey(this.taskDisposers, key)
    for (const key of Array.from(this.uiDisposers.keys())) this.disposeKey(this.uiDisposers, key)
    for (const target of Array.from(this.rootDisposers.keys())) {
      const list = this.rootDisposers.get(target) ?? []
      this.rootDisposers.delete(target)
      for (const dispose of list.reverse()) {
        try { dispose() } catch { /* 忽略清理异常 */ }
      }
    }
  }

  private handleFatal(error: Error): void {
    if (this.disposing || this.closed || this.fatalReported) return
    this.fatalReported = true
    this.closed = true
    this.rejectPending(error)
    this.cleanupHostRegistrations()
    try { this.callbacks.onFatal?.(error) } catch { /* 忽略 */ }
  }

  private rejectPending(error: Error): void {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer)
      this.pending.delete(id)
      pending.reject(error)
    }
  }
}

function abortError(): Error {
  const error = new Error('扫描已取消')
  error.name = 'AbortError'
  return error
}

/** 供管理器规范化任务定义（防止 worker 提供非法 category/risk）。 */
export function normalizeWorkerTaskDefinition(meta: NativeWorkerTaskMeta, scan: (scanCtx: TaskScanContext) => Promise<void>): TaskDefinition {
  const categories = new Set(['system', 'apps', 'startup', 'disk', 'ai'])
  const risks = new Set(['safe', 'caution', 'risky'])
  return {
    id: meta.id,
    name: meta.name || meta.id,
    description: meta.description,
    category: (categories.has(meta.category) ? meta.category : 'apps') as TaskDefinition['category'],
    risk: (risks.has(meta.risk) ? meta.risk : 'caution') as TaskDefinition['risk'],
    ...(meta.icon ? { icon: meta.icon } : {}),
    ...(meta.requiresAdmin === true ? { requiresAdmin: true } : {}),
    defaultSelected: meta.defaultSelected === true,
    targets: Array.isArray(meta.targets) ? meta.targets.map(String) : [],
    tips: Array.isArray(meta.tips) ? meta.tips.map(String) : [],
    ...(typeof meta.estimatedMs === 'number' ? { estimatedMs: meta.estimatedMs } : {}),
    scan,
  }
}

/** 构造传给 worker 的只读环境快照：TaskEnv 字段 + 白名单环境变量（不含 API Key/Token）。 */
export function snapshotTaskEnv(env: TaskEnv): NativeWorkerEnvSnapshot {
  return {
    platform: env.platform,
    arch: env.arch,
    elevated: env.elevated === true,
    username: env.username,
    systemDrive: env.systemDrive,
    windowsDir: env.windowsDir,
    programFiles: env.programFiles,
    programFilesX86: env.programFilesX86,
    programData: env.programData,
    appData: env.appData,
    localAppData: env.localAppData,
    userProfile: env.userProfile,
    dataDir: env.dataDir,
    drives: Array.isArray(env.drives) ? env.drives.slice() : [],
    vars: sanitizePluginEnv(process.env),
  }
}
