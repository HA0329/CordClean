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
  CleanItem,
  CleanItemResult,
  PluginKind,
  PluginUiContributions,
  TaskCleanContext,
  TaskDefinition,
  TaskScanContext,
  TaskEnv,
} from '@cordclean/shared'
import { CATEGORIES } from '@cordclean/shared'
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
  /** v0.23.0：可信内置 privileged worker 任务是否带自定义 clean（外部 worker 恒为 false） */
  hasClean?: boolean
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
  cleanTimeoutMs?: number
  serviceTimeoutMs?: number
  /** v0.23.0：仅可信内置 B 类 worker 显式开启；允许任务定义 custom clean 并由宿主代理 deleteInternal */
  allowCustomClean?: boolean
  /** v0.24.0：仅可信内置 B 类注册表/备份插件开启；worker 内 reg/powershell/ensureBackupDir 经宿主 broker 执行 */
  allowRegistryBroker?: boolean
  /** v0.25.0：可信内置 C 类 worker 的显式宿主服务桥（当前提供 rules/evaluator，按插件白名单授权） */
  allowCBridge?: boolean
  rpcTimeoutMs?: number
  resourceLimitsMb?: number
}

/** worker_threads 或 OS 沙箱子进程传输的公共接口（v0.28.0）。 */
export interface NativeWorkerTransport {
  /** 是否 OS 级隔离子进程（供 runtime 信息/诊断；worker_threads 为 false/undefined）。 */
  readonly sandboxed?: boolean
  on(event: 'message', listener: (message: Record<string, any>) => void): unknown
  on(event: 'error', listener: (error: Error) => void): unknown
  on(event: 'exit', listener: (code: number) => void): unknown
  postMessage(message: unknown): void
  terminate(): Promise<unknown>
  unref(): void
}

/** 生成 workerData（worker_threads 与 OS 沙箱子进程共用，保持两条运行时语义一致）。 */
export function buildNativeWorkerData(options: NativeWorkerProxyOptions): Record<string, unknown> {
  return {
    pluginId: options.pluginId,
    manifestKind: options.manifestKind,
    modulePath: options.modulePath,
    env: options.env,
    settings: options.settings,
    supportedServices: options.allowCBridge === true
      ? ['cleaner', 'ui', 'system', 'pathPolicy', 'settings', 'rules', 'evaluator', 'egress', 'aiContext']
      : ['cleaner', 'ui', 'system', 'pathPolicy', 'settings'],
    allowCustomClean: options.allowCustomClean === true,
    allowRegistryBroker: options.allowRegistryBroker === true,
    allowCBridge: options.allowCBridge === true,
  }
}

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

interface ActiveScan {
  scanCtx: TaskScanContext
}

export const NATIVE_WORKER_RUNTIME_SCRIPT = String.raw`
// v0.28.0：同一份运行时既用于 worker_threads（默认），也用于 OS 沙箱子进程（由 os-sandbox 注入 bootstrap）。
const __ccSandboxBootstrap = globalThis.__CORDCLEAN_SANDBOX_BOOTSTRAP__
const { parentPort, workerData } = __ccSandboxBootstrap || require('node:worker_threads')
const { pathToFileURL } = require('node:url')

const SUPPORTED_SERVICES = Array.isArray(workerData.supportedServices) ? workerData.supportedServices : []
const UNSUPPORTED_SERVICES = ['window', 'rules', 'evaluator', 'history', 'quarantine', 'compensate', 'executor', 'recycleBin', 'ai', 'aiContext', 'egress']
const env = workerData.env || {}
const envVars = env.vars || {}
let settings = workerData.settings || {}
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
  settingsListeners: [],
  cleans: new Map(),
  hostEventHandlers: new Map(),
  services: new Map(),
  evaluatorStrategies: new Map(),
  eventSeq: 0,
}

function safeString(value) {
  if (typeof value === 'string') return value
  try { return JSON.stringify(value) } catch { return String(value) }
}
function log(level, args) {
  const list = Array.isArray(args) ? args : [args]
  try {
    let index = 1
    const template = list.length ? String(list[0]) : ''
    let text = template.replace(/%(?:%|s|d|i|f|o|O|j)/g, function (token) {
      if (token === '%%') return '%'
      if (index >= list.length) return token
      const value = list[index++]
      if (token === '%d' || token === '%i') return String(Math.trunc(Number(value)))
      if (token === '%f') return String(Number(value))
      if (token === '%o' || token === '%O' || token === '%j') return safeString(value)
      return safeString(value)
    })
    if (index < list.length) text += ' ' + list.slice(index).map(function (value) { return safeString(value) }).join(' ')
    parentPort.postMessage({ type: 'log', level, args: [text] })
  } catch {}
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

function hostCall(method, args, timeoutMs) {
  return new Promise(function (resolve, reject) {
    const id = 'h' + (++state.seq)
    const wait = Number(timeoutMs) > 0 ? Number(timeoutMs) : 20000
    const timer = setTimeout(function () {
      if (state.pendingHost.has(id)) {
        state.pendingHost.delete(id)
        reject(new Error('宿主调用超时：' + method))
      }
    }, wait)
    state.pendingHost.set(id, {
      resolve: function (value) { clearTimeout(timer); resolve(value) },
      reject: function (error) { clearTimeout(timer); reject(error) },
    })
    post({ type: 'host-request', id, method, args: Array.isArray(args) ? args : [] })
  })
}

if (workerData.allowRegistryBroker === true) {
  globalThis.__cordcleanRegistryBroker = {
    call: function (method, args) {
      return hostCall('broker.' + String(method), Array.isArray(args) ? args : [])
    },
  }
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
    // 保留“未声明”语义，交给 CleanerService 按 risk 推导（与进程内任务一致）；
    // 只有显式 true/false 才固定默认勾选行为。
    defaultSelected: definition.defaultSelected === true ? true : definition.defaultSelected === false ? false : undefined,
    targets: toList(definition.targets),
    tips: toList(definition.tips),
    estimatedMs: typeof definition.estimatedMs === 'number' && Number.isFinite(definition.estimatedMs) ? definition.estimatedMs : undefined,
    hasClean: typeof definition.clean === 'function',
  }
}

function makeCleaner() {
  return {
    define: function (definition) {
      if (!definition || typeof definition !== 'object') throw new Error('清理任务定义必须是对象')
      if (typeof definition.clean === 'function' && workerData.allowCustomClean !== true) {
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
    onChange: function (listener) {
      if (typeof listener !== 'function') return function () {}
      state.settingsListeners.push(listener)
      let removed = false
      return function () {
        if (removed) return
        removed = true
        const index = state.settingsListeners.indexOf(listener)
        if (index >= 0) state.settingsListeners.splice(index, 1)
      }
    },
  }
}

function makeCBridge() {
  const call = function (method, args) { return hostCall('c.' + method, Array.isArray(args) ? args : []) }
  return {
    rules: {
      importRules: function (scope, rules, resolveRoots) {
        const roots = []
        if (typeof resolveRoots === 'function' && Array.isArray(rules)) {
          for (const rule of rules) {
            try { roots.push([String(rule && rule.id), Array.isArray(resolveRoots(rule)) ? resolveRoots(rule) : []]) }
            catch { roots.push([String(rule && rule.id), []]) }
          }
        }
        return call('rules.importRules', [rules, roots])
      },
      list: function () { return call('rules.list', []) },
    },
    evaluator: {
      evaluate: function (inputs) { return call('evaluator.evaluate', [inputs]) },
      register: function (strategy) {
        if (!strategy || typeof strategy !== 'object' || !strategy.id) throw new Error('评估策略必须提供 id')
        const id = String(strategy.id)
        state.evaluatorStrategies.set(id, strategy)
        void hostCall('c.evaluator.register', [id, String(strategy.name || id)]).catch(function (error) {
          log('warn', ['注册宿主评估策略失败：' + safeString(error)])
        })
        let removed = false
        return function () {
          if (removed) return
          removed = true
          state.evaluatorStrategies.delete(id)
          void hostCall('c.evaluator.unregister', [id]).catch(function () {})
        }
      },
      use: function (id) { return hostCall('c.evaluator.use', [String(id)]) },
    },
    settings: {
      set: function (path, value) { return call('settings.set', [String(path == null ? '' : path), value]) },
    },
    events: {
      on: function (event, listener) {
        if (typeof listener !== 'function') return function () {}
        const handlerId = 'e' + (++state.eventSeq)
        state.hostEventHandlers.set(handlerId, listener)
        void hostCall('c.event.on', [String(event == null ? '' : event), handlerId]).catch(function (error) {
          log('warn', ['事件桥注册失败：' + safeString(error)])
        })
        let removed = false
        return function () {
          if (removed) return
          removed = true
          state.hostEventHandlers.delete(handlerId)
          void hostCall('c.event.off', [handlerId]).catch(function () {})
        }
      },
      emit: function (event) {
        const args = Array.prototype.slice.call(arguments, 1)
        void hostCall('c.event.emit', [String(event == null ? '' : event), args]).catch(function (error) {
          log('warn', ['转发宿主事件失败：' + safeString(error)])
        })
      },
    },
    reflect: {
      provide: function (name, value) {
        const serviceName = String(name == null ? '' : name)
        const methods = []
        let proto = value
        while (proto && proto !== Object.prototype) {
          for (const key of Object.getOwnPropertyNames(proto)) {
            if (key === 'constructor' || key === 'ctx' || key === 'name') continue
            const descriptor = Object.getOwnPropertyDescriptor(proto, key)
            if (descriptor && typeof descriptor.value === 'function') methods.push(key)
          }
          proto = Object.getPrototypeOf(proto)
        }
        state.services.set(serviceName, value)
        void hostCall('c.service.provide', [serviceName, [...new Set(methods)]]).catch(function (error) {
          log('warn', ['注册宿主服务代理失败：' + safeString(error)])
        })
        return function () {
          state.services.delete(serviceName)
          void hostCall('c.service.unprovide', [serviceName]).catch(function () {})
        }
      },
    },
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
    plugin: function () { throw new Error('worker 外部插件不支持 ctx.plugin(...) 嵌套插件') },
  }
  if (workerData.allowCBridge === true) {
    const bridge = makeCBridge()
    ctx.rules = bridge.rules
    ctx.evaluator = bridge.evaluator
    ctx.plugins = { list: function () { return hostCall('c.plugins.list', []) } }
    ctx.settings.set = bridge.settings.set
    ctx.cleaner.list = function () { return hostCall('c.cleaner.list', []) }
    ctx.cleaner.has = function (taskId) { return hostCall('c.cleaner.has', [String(taskId == null ? '' : taskId)]) }
    ctx.cleaner.scan = function (options) {
      const input = options && typeof options === 'object' ? options : {}
      const plain = {}
      if (Array.isArray(input.taskIds)) plain.taskIds = input.taskIds.map(String)
      return hostCall('c.cleaner.scan', [plain], 300000)
    }
    ctx.cleaner.clean = function (options) {
      const input = options && typeof options === 'object' ? options : {}
      const plain = {}
      if (Array.isArray(input.items)) plain.items = input.items
      return hostCall('c.cleaner.clean', [plain], 300000)
    }
    ctx.cleaner.lastScan = function () { return hostCall('c.cleaner.lastScan', []) }
    ctx.on = bridge.events.on
    ctx.emit = bridge.events.emit
    ctx.reflect = bridge.reflect
    ctx.egress = { check: function (info) { return hostCall('c.egress.check', [info]) } }
    ctx.aiContext = {
      list: function () { return hostCall('c.aiContext.list', []) },
      collect: function (providers) { return hostCall('c.aiContext.collect', [providers], 300000) },
    }
  }
  for (const service of UNSUPPORTED_SERVICES) {
    if (workerData.allowCBridge === true && (service === 'rules' || service === 'evaluator' || service === 'egress' || service === 'aiContext')) continue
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

function makeCleanContext(controller, context) {
  const input = context && typeof context === 'object' ? context : {}
  const ctx = {
    signal: controller.signal,
    config: state.config,
    logger: makeLogger(),
    pathPolicy: makePathPolicy(),
    env: taskEnv,
    dryRun: input.dryRun === true,
    mode: input.mode === 'delete' ? 'delete' : 'quarantine',
    throwIfAborted: function () {
      if (controller.signal.aborted) {
        const error = new Error('清理已取消')
        error.name = 'AbortError'
        throw error
      }
    },
  }
  if (typeof input.quarantineDir === 'string' && input.quarantineDir) ctx.quarantineDir = input.quarantineDir
  if (workerData.allowCustomClean === true) {
    ctx.deleteInternal = function (target, reason) {
      return hostCall('executor.deleteInternal', [String(target == null ? '' : target), String(reason == null ? '' : reason)])
    }
  }
  return ctx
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
    if (message.type === 'run-event') {
      const handler = state.hostEventHandlers.get(String(message.handlerId || ''))
      if (!handler) throw new Error('没有找到 worker 事件处理器：' + String(message.handlerId || ''))
      const value = await handler.apply(null, Array.isArray(message.args) ? message.args : [])
      post({ id, ok: true, value: value === undefined ? null : value })
      return
    }
    if (message.type === 'run-service') {
      const service = state.services.get(String(message.serviceName || ''))
      if (!service) throw new Error('没有找到 worker 服务：' + String(message.serviceName || ''))
      const method = String(message.method || '')
      const fn = service[method]
      if (typeof fn !== 'function') throw new Error('服务不支持方法：' + String(message.serviceName || '') + '.' + method)
      const value = await fn.apply(service, Array.isArray(message.args) ? message.args : [])
      post({ id, ok: true, value: value === undefined ? null : value })
      return
    }
    if (message.type === 'run-evaluator') {
      const strategy = state.evaluatorStrategies.get(String(message.strategyId || ''))
      if (!strategy || typeof strategy.evaluate !== 'function') throw new Error('没有找到 worker 评估策略：' + String(message.strategyId || ''))
      const value = await strategy.evaluate(Array.isArray(message.inputs) ? message.inputs : [])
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
    if (message.type === 'clean') {
      if (workerData.allowCustomClean !== true) throw new Error('该 worker 插件不允许自定义 clean')
      const task = state.tasks.get(String(message.taskId))
      if (!task) throw new Error('插件没有任务 ' + message.taskId)
      if (typeof task.clean !== 'function') throw new Error('任务不支持自定义 clean：' + String(message.taskId))
      const cleanId = String(message.cleanId || '')
      const controller = new AbortController()
      state.cleans.set(cleanId, controller)
      try {
        const returned = await task.clean(Array.isArray(message.items) ? message.items : [], makeCleanContext(controller, message.context))
        post({ id, ok: true, value: returned == null ? [] : returned })
      } finally {
        state.cleans.delete(cleanId)
      }
      return
    }
    if (message.type === 'dispose') {
      if (!state.disposed) {
        state.disposed = true
        const effects = state.effects.slice().reverse()
        state.effects.length = 0
        for (const cleanup of effects) {
          try { cleanup() } catch (error) { log('warn', ['dispose cleanup 异常：' + safeString(error)]) }
        }
        state.tasks.clear()
        state.resolvers.clear()
        state.commands.clear()
        state.settingsListeners.length = 0
      }
      post({ id, ok: true, value: null })
      return
    }
    throw new Error('未知指令：' + message.type)
  } catch (error) {
    const text = error && error.stack ? error.stack : String(error)
    try { post({ id, ok: false, error: text, code: error && error.code ? String(error.code) : undefined, name: error && error.name ? String(error.name) : undefined }) } catch {}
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
  if (message.type === 'clean-cancel') {
    const controller = state.cleans.get(String(message.cleanId || ''))
    if (controller) controller.abort()
    return
  }
  if (message.type === 'settings-changed') {
    if (message.settings && typeof message.settings === 'object') settings = message.settings
    for (const listener of state.settingsListeners.slice()) {
      try { listener(settings) } catch (error) { log('warn', ['settings.onChange 监听器异常：' + safeString(error)]) }
    }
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
  readonly worker: NativeWorkerTransport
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

  private constructor(worker: NativeWorkerTransport, options: NativeWorkerProxyOptions) {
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
    const workerData = buildNativeWorkerData(options)
    const worker = new Worker(NATIVE_WORKER_RUNTIME_SCRIPT, {
      eval: true,
      workerData,
      resourceLimits: { maxOldGenerationSizeMb: options.resourceLimitsMb ?? 192 },
    })
    worker.unref()
    return NativeWorkerProxy.createOnTransport(worker as unknown as NativeWorkerTransport, options)
  }

  /** v0.28.0：在任意 NativeWorkerTransport（worker_threads / OS 沙箱子进程）上启动运行时并完成 init。 */
  static async createOnTransport(transport: NativeWorkerTransport, options: NativeWorkerProxyOptions): Promise<{ proxy: NativeWorkerProxy; meta: NativeWorkerMeta }> {
    const proxy = new NativeWorkerProxy(transport, options)
    try { transport.unref?.() } catch { /* 与 worker.unref 对齐：不阻止宿主退出 */ }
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
   * 推送宿主设置的只读快照更新（不重启 worker、不重新 apply）。
   * v0.22.0：供可信内置 A 类插件的 ctx.settings.onChange（如 large-files 重新声明扫描辖区）使用；
   * 外部 worker 插件同样可订阅，但只能看到 workerSettings() 过滤后的非敏感段 + 自身配置。
   */
  updateSettings(settings: Record<string, unknown>): void {
    if (this.closed || this.disposing) return
    try {
      this.worker.postMessage({ type: 'settings-changed', settings })
    } catch {
      /* worker 正在退出/已退出：由 exit/fatal 流程处理 */
    }
  }

  /** v0.26.0：可信内置 C 类 worker 的宿主→worker 事件调用（async；用于 scheduler 授权/运行等）。 */
  async runEvent(handlerId: string, args: unknown[] = []): Promise<unknown> {
    if (this.closed) throw new Error('插件 worker 已卸载')
    return this.request({ type: 'run-event', handlerId, args }, this.options.rpcTimeoutMs ?? 30_000)
  }

  /** v0.26.0：可信内置 C 类 worker 的宿主服务代理调用（AI/工坊 Service 的方法转发）。 */
  async callService(serviceName: string, method: string, args: unknown[] = []): Promise<unknown> {
    if (this.closed) throw new Error('插件 worker 已卸载')
    return this.request({ type: 'run-service', serviceName, method, args }, this.options.serviceTimeoutMs ?? 600_000)
  }

  /** v0.26.0：宿主 EvaluatorService 调用 worker 内注册的评估策略（AI evaluator）。 */
  async callEvaluator(strategyId: string, inputs: unknown[] = []): Promise<unknown> {
    if (this.closed) throw new Error('插件 worker 已卸载')
    return this.request({ type: 'run-evaluator', strategyId, inputs }, this.options.serviceTimeoutMs ?? 600_000)
  }

  /**
   * 在 worker 中执行任务的 scan，把流式事件映射到宿主 TaskScanContext。
   * 宿主清理引擎仍负责路径策略、去重、截断、覆盖完整性与删除链。
   */
  async scan(taskId: string, scanCtx: TaskScanContext): Promise<void> {
    if (this.closed) throw new Error('插件 worker 已卸载')
    // 已中止的信号必须在派发 scan 前直接取消：若先发 scan-cancel 再发 scan，worker 会忽略前者并完整扫描。
    if (scanCtx.signal.aborted) throw abortError()
    const scanId = `ns${++this.seq}${Date.now().toString(36)}`
    const onAbort = () => {
      try { this.worker.postMessage({ type: 'scan-cancel', scanId }) } catch { /* worker 已关闭 */ }
    }
    scanCtx.signal.addEventListener('abort', onAbort, { once: true })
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

  /**
   * v0.23.0：可信内置 B 类 worker 的自定义 clean 桥。
   * 仅当 options.allowCustomClean=true 时插件才能定义 clean；宿主执行器仍对 deleteInternal 做 reason/路径校验。
   */
  async clean(taskId: string, items: CleanItem[], cleanCtx: TaskCleanContext): Promise<CleanItemResult[]> {
    if (this.closed) throw new Error('插件 worker 已卸载')
    if (cleanCtx.signal.aborted) throw abortError()
    if (this.options.allowCustomClean !== true) throw new Error('该 worker 插件不允许自定义 clean')
    const cleanId = `nc${++this.seq}${Date.now().toString(36)}`
    const onAbort = () => {
      try { this.worker.postMessage({ type: 'clean-cancel', cleanId }) } catch { /* worker 已关闭 */ }
    }
    cleanCtx.signal.addEventListener('abort', onAbort, { once: true })
    try {
      const value = await this.request(
        {
          type: 'clean',
          taskId,
          cleanId,
          items,
          context: {
            dryRun: cleanCtx.dryRun === true,
            mode: cleanCtx.mode,
            ...(cleanCtx.quarantineDir ? { quarantineDir: cleanCtx.quarantineDir } : {}),
          },
        },
        this.options.cleanTimeoutMs ?? 120_000,
      )
      if (cleanCtx.signal.aborted) throw abortError()
      return Array.isArray(value) ? (value as CleanItemResult[]) : []
    } catch (error) {
      if (cleanCtx.signal.aborted) throw abortError()
      throw error
    } finally {
      cleanCtx.signal.removeEventListener('abort', onAbort)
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
      else {
        const workerError = new Error(String(message.error ?? '插件 worker 调用失败'))
        if (message.code) (workerError as any).code = String(message.code)
        if (message.name) workerError.name = String(message.name)
        pending.reject(workerError)
      }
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
export function normalizeWorkerTaskDefinition(
  meta: NativeWorkerTaskMeta,
  scan: (scanCtx: TaskScanContext) => Promise<void>,
  clean?: (items: CleanItem[], cleanCtx: TaskCleanContext) => Promise<CleanItemResult[]>,
): TaskDefinition {
  // 从共享分类表派生（v0.36.2）：此前手写白名单漏了 browser/privacy/dev，
  // 规则库 worker 的浏览器/隐私/开发任务因此被误归为 apps，导致概览“隐私整理”恒为空。
  const categories = new Set<string>(Object.keys(CATEGORIES))
  const risks = new Set(['safe', 'caution', 'risky'])
  return {
    id: meta.id,
    name: meta.name || meta.id,
    description: meta.description,
    category: (categories.has(meta.category) ? meta.category : 'apps') as TaskDefinition['category'],
    risk: (risks.has(meta.risk) ? meta.risk : 'caution') as TaskDefinition['risk'],
    ...(meta.icon ? { icon: meta.icon } : {}),
    ...(meta.requiresAdmin === true ? { requiresAdmin: true } : {}),
    ...(meta.defaultSelected === true ? { defaultSelected: true } : meta.defaultSelected === false ? { defaultSelected: false } : {}),
    targets: Array.isArray(meta.targets) ? meta.targets.map(String) : [],
    tips: Array.isArray(meta.tips) ? meta.tips.map(String) : [],
    ...(typeof meta.estimatedMs === 'number' ? { estimatedMs: meta.estimatedMs } : {}),
    scan,
    ...(clean ? { clean } : {}),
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
