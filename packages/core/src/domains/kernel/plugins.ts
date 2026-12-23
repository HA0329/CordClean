/**
 * 插件管理器（内核服务）。
 *
 * 它把 Cordis 的 `ctx.plugin()` 包装成「可持久化、可热插拔、可容错」的插件单元：
 *
 * - **启停**：`enable()` 加载插件模块并启动 fiber，`disable()` 销毁 fiber；
 * - **热重载**：`reload()` = 销毁 + 重新加载，插件在重载时重新注册自己的清理任务；
 * - **配置持久化**：每个插件的 `enabled` 与 `config` 写入 settings.json；
 * - **故障隔离**：单个插件抛错只标记该插件为 error，不影响其它插件与内核；
 * - **任务归属**：通过「加载前后任务集合求差」自动把任务归属到插件，
 *   插件因此不需要知道自己的 id，也不需要修改内核代码。
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { ExternalPluginProxy } from './external-proxy.ts'
import {
  buildNativeWorkerData,
  NativeWorkerProxy,
  normalizeWorkerTaskDefinition,
  snapshotTaskEnv,
  type NativeWorkerHostCallbacks,
  type NativeWorkerMeta,
} from './native-worker-proxy.ts'
import { createOsSandboxTransport, resolveOsSandboxPolicy } from './os-sandbox.ts'
import { callRegistryBroker } from './registry-broker.ts'
import { auditPluginPackageSources } from './plugin-source-audit.ts'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Service, type Context, type Fiber } from 'cordis'
import {
  checkPluginManifestCompatibility,
  checkPluginSource,
  type CategoryId,
  type CleanerPluginModule,
  type PluginManagerLike,
  type PluginManifest,
  type PluginManifestIssue,
  type PluginPackageIssue,
  type PluginPackageReview,
  type PluginRuntimeInfo,
  type PluginDisplayInfo,
  PLUGIN_DISPLAY_DEFAULT_LOCALE,
} from '@cordclean/shared'
import { errorMessage, isAbsolutePath, isSubPath } from '@cordclean/utils'
import {
  PLUGIN_PACKAGES_DIR,
  pluginClientEntryRelative,
  readPluginIconDataUrl,
  scanPluginPackages,
  type PluginPackageScan,
  type ScannedPluginPackage,
} from './plugin-package.ts'
import { cleanupPluginStaging, inspectPluginPackage, installPluginPackage, removePluginPackage } from './plugin-installer.ts'
import { readPluginDisplayMeta } from './plugin-display.ts'

const AUTO_INJECT_SERVICES = new Set([
  'cleaner',
  'ui',
  'window',
  'settings',
  'system',
  'pathPolicy',
  'rules',
  'evaluator',
  'history',
  'quarantine',
  'compensate',
  'executor',
  'recycleBin',
  'ai',
  'aiContext',
  'egress',
])

/**
 * v0.19.0 Worker-first 范围：只覆盖外部 v2 包中的 cleaner/widget/active；
 * desktop/integration、内置插件与旧式单文件 native 插件继续在宿主进程内运行。
 */
const NATIVE_WORKER_KINDS = new Set(['cleaner', 'widget', 'active'])

function describeNativePlugin(plugin: any): string {
  const explicit = typeof plugin?.description === 'string' ? plugin.description.trim() : ''
  if (explicit) return explicit
  const kind = String(plugin?.kind ?? 'cleaner')
  const cards = Array.isArray(plugin?.contributes?.overviewCards) ? plugin.contributes.overviewCards.length : 0
  const commands = Array.isArray(plugin?.contributes?.commands) ? plugin.contributes.commands.length : 0
  if (kind === 'widget') {
    return cards > 0
      ? `AI 工坊 Widget 插件：贡献 ${cards} 张概览卡片${commands ? `、${commands} 个操作按钮` : '（自动刷新）'}`
      : 'AI 工坊 Widget 插件（未提供卡片说明）'
  }
  if (kind === 'active') return 'AI 工坊主动插件：启用后在后台运行'
  if (kind === 'desktop') return 'AI 工坊桌面插件：可打开悬浮窗/托盘'
  return 'AI 工坊原生插件'
}

/** 去掉注释与字符串字面量，避免把文档里的 ctx.ai 误当成硬依赖 */
function stripPluginLiterals(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n\r]*/g, ' ')
    .replace(/'(?:\\.|[^'\\])*'/g, '""')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/`(?:\\.|[^`\\])*`/g, '""')
}

/** 扫描源码里出现的核心服务访问；用于兼容旧 AI 工坊产物缺失 inject 的情况 */
function detectCtxServiceRefs(source: string): string[] {
  const found = new Set<string>()
  const re = /\bctx\.([A-Za-z_$][\w$]*)/g
  let match: RegExpExecArray | null
  while ((match = re.exec(stripPluginLiterals(source)))) {
    if (AUTO_INJECT_SERVICES.has(match[1])) found.add(match[1])
  }
  return [...found]
}

/** 插件清单项 */
export interface PluginManifestEntry {
  id: string
  name: string
  description: string
  category: CategoryId
  version?: string
  /** 默认是否启用 */
  defaultEnabled?: boolean
  /** v0.32.0：bundle patch 提供的整块 config（用户已保存的 settings.plugins[id].config 优先） */
  bundleConfig?: Record<string, unknown>
  /** v0.22.0：可信内置 Worker-first 元数据；worker = 随应用发布的自包含 worker 入口（非 OS 沙箱） */
  runtime?: 'worker' | 'os-sandbox' | 'in-process'
  workerEntry?: string
  workerKind?: 'cleaner' | 'widget' | 'active'
  workerServices?: string[]
  /** v0.23.0：仅可信内置 B 类 privileged worker 可声明；允许 custom clean + 宿主代理 deleteInternal */
  workerCustomClean?: boolean
  /** v0.23.0：C 类受信核心插件显式保持进程内的标记 */
  trustTier?: 'trusted-core' | 'privileged'
  /** v0.24.0：仅可信内置 B 类插件可声明；注册表/备份操作经宿主 broker 执行 */
  workerRegistryBroker?: boolean
  /** v0.25.0：可信内置 C 类 worker 的显式宿主服务桥（rules/evaluator/...）；按插件白名单授权 */
  workerCBridge?: boolean
  /** v0.26.0：仅可信内置 AI worker 显式允许的环境凭据名（注入 worker env 快照） */
  workerSecretEnv?: string[]
  /** 懒加载插件模块 */
  load(): Promise<{ default?: CleanerPluginModule } & Record<string, unknown>>
}

export interface PluginCapabilities {
  /** 允许清理/读取的根目录（绝对路径，最多 20 个） */
  fsRoots: string[]
  /** 是否允许发起网络请求（默认 false） */
  network?: boolean
  /** 是否允许起子进程（默认 false） */
  childProcess?: boolean
  /** 是否允许插件自定义清理（默认 false，需安装时显式授权） */
  customClean?: boolean
}

/** 安装前校验外部插件的能力声明与代码是否一致 */
export function validateCapabilities(plugin: any, code: string, allowCustomClean = false): PluginCapabilities {
  const caps = plugin?.capabilities
  if (!caps || typeof caps !== 'object') {
    throw new Error('外部插件必须在 defineCleanerPlugin({ capabilities: { fsRoots: [...] } }) 中声明能力')
  }
  const roots = Array.isArray(caps.fsRoots) ? caps.fsRoots.map(String) : []
  if (roots.length > 20) throw new Error('fsRoots 最多 20 个')
  for (const root of roots) {
    if (!/^[a-zA-Z]:[\\/]/.test(root) && !root.startsWith('\\\\')) throw new Error('fsRoots 必须是绝对路径：' + root)
    if (/^[a-zA-Z]:[\\/]?$/.test(root)) throw new Error('fsRoots 不能是盘符根：' + root)
    if (/^[a-zA-Z]:[\\/](Windows|Program Files|Program Files \(x86\))([\\/]|$)/i.test(root)) {
      throw new Error('fsRoots 不能包含系统目录：' + root)
    }
  }
  const network = caps.network === true
  const childProcess = caps.childProcess === true
  if (!network && /\b(fetch|axios|node:https?|XMLHttpRequest)\b/.test(code)) {
    throw new Error('代码包含网络请求，但未声明 network 能力')
  }
  if (!childProcess && /child_process|execSync|spawnSync/.test(code)) {
    throw new Error('代码包含子进程调用，但未声明 childProcess 能力')
  }
  return { fsRoots: roots, network, childProcess, customClean: caps.customClean === true && allowCustomClean === true }
}

interface RuntimeRecord {
  entry: PluginManifestEntry
  module?: CleanerPluginModule
  fiber?: Fiber
  status: 'active' | 'stopped' | 'error' | 'loading'
  error?: string
  errorStack?: string
  config: Record<string, any>
  taskIds: string[]
  /** 进行中的 enable；disable 必须等它结束再停用，避免停用后又被写回 active */
  enablePromise?: Promise<void>
  /** v0.19.0：外部 v2 cleaner/widget/active 的 worker 运行时（非 OS 沙箱） */
  workerRuntime?: NativeWorkerProxy
  workerMeta?: NativeWorkerMeta
  /** v0.36.2：停用后保留上次 worker 元数据里的默认值，避免 defaults() 回落到宿主进程 import */
  workerDefaults?: Record<string, any>
  /** v0.28.0：外部 v2 插件当前是否运行在 OS 沙箱子进程中（仅外部 cleaner/widget/active） */
  workerSandbox?: boolean
  /** v0.22.0：可信内置 worker 入口（随应用发布、不可通过 settings 篡改；可用 CORDCLEAN_BUILTIN_WORKER=0 回退进程内） */
  builtinWorker?: { entryPath: string; manifest: PluginManifest; allowCustomClean?: boolean; allowRegistryBroker?: boolean; allowCBridge?: boolean; secretEnv?: string[] }
  /** v0.25.0：可信内置 C 类 worker 在宿主侧登记的资源清理器（rules/evaluator 等） */
  workerCleanups?: Array<() => void>
  /** v0.26.0：可信内置 C 类 worker 的宿主事件处理器（async 事件桥） */
  workerEventHandlers?: Map<string, { event: string; handlerId: string; dispose: () => void }>
  /** v0.26.0：宿主为可信 C 类 worker 的 Service 注册的代理（ai / aiWorkshop）清理器 */
  workerServiceDisposers?: Map<string, () => void>
  /** v0.26.0：宿主 EvaluatorService 中由 worker 注册的评估策略清理器 */
  workerEvaluators?: Map<string, () => void>
}

export interface PluginManagerConfig {
  manifest: PluginManifestEntry[]
  /** 宿主版本，用于 v2 插件包的 engines/apiVersion 兼容检查 */
  appVersion?: string
}

/** 从 v2 清单的 kind 推断界面分类（清单暂不单独声明 category） */
function categoryOfManifest(manifest: PluginManifest): CategoryId {
  switch (manifest.kind) {
    case 'active':
      return 'system'
    case 'desktop':
      return 'apps'
    case 'widget':
      return 'apps'
    case 'integration':
      return 'apps'
    case 'cleaner':
      return 'apps'
    default:
      return 'apps'
  }
}

/** v2 插件包的运行时记录 id：与旧版 external:<name> 共用命名空间，避免与内置插件冲突 */
function packagePluginId(manifestId: string): string {
  return 'external:' + manifestId
}

/**
 * 定位随应用发布的可信内置 worker 入口。
 * - 桌面构建：apps/desktop/dist/builtin-workers/*.mjs（与 main.mjs 同级）；
 * - 开发/测试/Web：仓库根 builtin-workers/*.mjs。
 */
function resolveBuiltinWorkerEntry(relativePath: string): string | undefined {
  const relative = String(relativePath ?? '').replace(/\\/g, '/').replace(/^\/+/, '')
  if (!relative || relative.includes('..') || !relative.startsWith('builtin-workers/')) return undefined
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [
    path.join(here, relative),
    path.join(here, 'builtin-workers', path.basename(relative)),
    path.join(process.cwd(), relative),
    path.resolve(here, '..', '..', '..', '..', '..', relative),
  ]
  return candidates.find((candidate) => existsSync(candidate))
}

/** 可信内置 worker 的最小清单元数据（用于 NativeWorkerProxy 的 kind/inject 约束与 UI 信息，不当作外部安装包）。 */
function builtinWorkerManifest(entry: PluginManifestEntry, appVersion: string): PluginManifest {
  return {
    id: entry.id,
    name: entry.name,
    version: entry.version ?? '0.1.0',
    description: entry.description,
    apiVersion: 2,
    engines: { cordclean: `^${appVersion}` },
    kind: entry.workerKind ?? 'cleaner',
    entry: path.basename(entry.workerEntry ?? 'worker.mjs'),
    permissions: {
      services: [...(entry.workerServices ?? [])] as PluginManifest['permissions']['services'],
      fsRoots: [],
      network: false,
      subprocess: false,
    },
  }
}

/** cordis 的 FiberState.ACTIVE（const enum 在 isolatedModules 下不能直接引用，这里用等值常量） */
const FIBER_STATE_ACTIVE = 2
/** cordis 的 FiberState.PENDING：依赖服务暂不可用 */
const FIBER_STATE_PENDING = 0
/** cordis 的 FiberState.FAILED */
const FIBER_STATE_FAILED = 3
/** cordis 的 FiberState.DISPOSED / UNLOADING */
const FIBER_STATE_DISPOSED = 4
const FIBER_STATE_UNLOADING = 5

/** 从 Schemastery 风格的 Config 推导默认配置 */
export function defaultConfigOf(plugin: any): Record<string, any> {
  const schema = plugin?.Config
  if (!schema) return {}
  try {
    if (typeof schema === 'function') {
      const value = schema({})
      return value && typeof value === 'object' ? value : {}
    }
    const result = schema['~standard']?.validate({})
    if (result && !result.issues && result.value && typeof result.value === 'object') return result.value
  } catch {
    /* 默认值推导失败不应影响插件加载 */
  }
  return {}
}

export class PluginManagerService extends Service implements PluginManagerLike {
  static inject = ['cleaner', 'settings', 'ui', 'window', 'executor', 'system', 'pathPolicy', 'rules', 'evaluator', 'egress', 'aiContext']

  private records = new Map<string, RuntimeRecord>()
  private readonly appVersion: string
  /** 最近一次启动扫描 v2 插件包的结果（供管理页展示问题） */
  private packageScan?: PluginPackageScan

  constructor(ctx: Context, config: PluginManagerConfig) {
    super(ctx, 'plugins')
    this.appVersion = config.appVersion ?? '0.0.0'
    for (const entry of config.manifest) {
      const stored = ctx.settings.get().plugins[entry.id]
      const record: RuntimeRecord = {
        entry,
        status: 'stopped',
        config: stored?.config ?? {},
        taskIds: [],
      }
      if (entry.bundleConfig && Object.keys(entry.bundleConfig).length > 0) {
        ;(record as any).bundleConfig = entry.bundleConfig
      }
      if (entry.runtime === 'worker' && entry.workerEntry) {
        const entryPath = resolveBuiltinWorkerEntry(entry.workerEntry)
        if (entryPath) record.builtinWorker = { entryPath, manifest: builtinWorkerManifest(entry, this.appVersion), allowCustomClean: entry.workerCustomClean === true, allowRegistryBroker: entry.workerRegistryBroker === true, allowCBridge: entry.workerCBridge === true, secretEnv: Array.isArray(entry.workerSecretEnv) ? entry.workerSecretEnv.slice() : [] }
      }
      this.records.set(entry.id, record)
    }
    // 应用退出/服务卸载时终止全部 worker，避免后台线程残留；OS 级隔离见下一阶段。
    ctx.effect(() => () => this.disposeAllWorkerRuntimes())
    // v0.22.0：设置变化时向所有运行中的 worker 推送只读设置快照（不重启 worker）；
    // 使用 ctx.settings.onChange 的插件（如可信内置 large-files）据此热更新扫描范围/阈值。
    ctx.effect(() =>
      ctx.settings.onChange(() => {
        for (const record of this.records.values()) {
          const runtime = record.workerRuntime
          if (!runtime) continue
          try {
            runtime.updateSettings(this.workerSettings(record))
          } catch (error) {
            this.ctx.logger?.warn?.(`worker ${record.entry.id} 设置同步失败：${errorMessage(error)}`)
          }
        }
      }),
    )
  }

  /** 插件维护目录的统一删除出口（staging/已安装包目录都经执行器内部通道） */
  private async deleteInternalDir(target: string, reason: 'plugin-staging' | 'plugin-package'): Promise<void> {
    const result = await this.ctx.executor.deleteInternal(target, reason)
    if (!result.ok) throw new Error(result.error ?? '内部目录删除失败')
  }

  /** v2 插件包目录（dataDir/plugins） */
  private packagesDir(): string {
    return path.join(path.dirname(this.ctx.settings.file), PLUGIN_PACKAGES_DIR)
  }

  /** 启动时加载全部启用的插件（顺序加载，确保任务归属统计准确） */
  async loadAll(): Promise<void> {
    const settings = this.ctx.settings.get()
    for (const [id, record] of this.records) {
      const stored = settings.plugins[id]
      const enabled = stored?.enabled ?? record.entry.defaultEnabled ?? true
      if (!enabled) continue
      await this.enable(id)
    }
    // v2 插件包（目录 + plugin.json）先扫描登记，再处理旧版单文件外部插件
    await this.loadPackagePlugins()
    // 外部插件（含 AI 工坊生成的插件）在进程内安装，settings 里保存了路径；
    // 启动时按路径重新加载，让“装一次以后一直能用”成立。
    await this.loadPersistedExternalPlugins()
  }

  /** 扫描 dataDir/plugins 下的 v2 插件包并登记为 external 记录 */
  private async loadPackagePlugins(options: { autoEnable?: boolean } = {}): Promise<void> {
    const dir = this.packagesDir()
    await cleanupPluginStaging(dir, (target) => this.deleteInternalDir(target, 'plugin-staging')).catch(() => {})
    const scan = await scanPluginPackages(dir, { appVersion: this.appVersion })
    this.packageScan = scan
    for (const problem of scan.problems) {
      this.ctx.logger?.warn?.(
        `插件包 ${problem.target} 未加载：${problem.errors.map((item) => item.message).join('；')}`,
      )
    }
    for (const problem of scan.warnings) {
      this.ctx.logger?.warn?.(`插件包扫描警告：${problem.message}`)
    }
    for (const pkg of scan.packages) {
      let iconDataUrl: string | undefined
      if (pkg.iconPath) {
        const icon = await readPluginIconDataUrl(pkg.iconPath)
        if (icon.error) {
          this.ctx.logger?.warn?.(`插件包 ${pkg.manifest.id} 图标不可用：${icon.error.message}`)
        } else {
          iconDataUrl = icon.dataUrl
        }
      }
      const display = await readPluginDisplayMeta(pkg.dir, pkg.manifest, {
        language: PLUGIN_DISPLAY_DEFAULT_LOCALE,
        ...(iconDataUrl ? { iconDataUrl } : {}),
      })
      this.registerPackagePlugin(pkg, iconDataUrl, display)
      const id = packagePluginId(pkg.manifest.id)
      const stored = this.ctx.settings.get().plugins[id]
      if (options.autoEnable !== false && stored?.enabled !== false && this.records.has(id)) {
        await this.enable(id)
      }
    }
  }

  /** 把扫描到的插件包注册为运行时记录（不启动） */
  private registerPackagePlugin(pkg: ScannedPluginPackage, iconDataUrl?: string, display?: PluginDisplayInfo): void {
    const id = packagePluginId(pkg.manifest.id)
    if (this.records.has(id)) {
      this.ctx.logger?.warn?.(`插件包 ${pkg.manifest.id} 与已登记插件 id 冲突，已跳过`)
      return
    }
    const manifest = pkg.manifest
    const stored = this.ctx.settings.get().plugins[id]
    const entry: PluginManifestEntry = {
      id,
      name: manifest.name,
      description: manifest.description ?? '外部插件包（v2 清单）',
      category: categoryOfManifest(manifest),
      version: manifest.version,
      defaultEnabled: true,
      load: async () => {
        const url =
          pathToFileURL(pkg.entryPath).href +
          '?v=' +
          Date.now().toString(36) +
          Math.random().toString(36).slice(2, 8)
        return (await import(url)) as Record<string, unknown>
      },
    }
    const record: RuntimeRecord = {
      entry,
      status: 'stopped',
      config: stored?.config ?? {},
      taskIds: [],
    }
    ;(record as any).externalPath = pkg.dir
    ;(record as any).externalType = 'package'
    ;(record as any).manifest = manifest
    ;(record as any).permissions = manifest.permissions
    ;(record as any).iconDataUrl = iconDataUrl
    ;(record as any).display = display
    ;(record as any).packageEntryPath = pkg.entryPath
    ;(record as any).clientEntryPath = pkg.clientEntryPath
    ;(record as any).capabilities = {
      fsRoots: manifest.permissions.fsRoots ?? [],
      network: manifest.permissions.network,
      childProcess: manifest.permissions.subprocess,
    }
    this.records.set(id, record)
  }

  private async loadPersistedExternalPlugins(): Promise<void> {
    const settings = this.ctx.settings.get()
    const dataDir = path.dirname(this.ctx.settings.file)
    for (const [id, stored] of Object.entries(settings.plugins ?? {})) {
      if (!id.startsWith('external:') || !stored) continue
      const isNative = (stored as any).externalType === 'native'
      if ((stored as any).externalType === 'package') continue
      if (!isNative && stored.enabled === false) continue
      if (this.records.has(id)) continue
      const name = id.slice('external:'.length)
      const safe = name.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'ai-plugin'
      const candidates = [
        stored.externalPath,
        path.join(dataDir, 'generated-plugins', `${safe}.mjs`),
        path.join(dataDir, 'generated-plugins', safe, 'plugin.mjs'),
      ].filter((item): item is string => typeof item === 'string' && item.length > 0)
      const file = candidates.find((candidate) => existsSync(candidate))
      if (!file) {
        this.ctx.logger?.warn?.(`外部插件 ${id} 的源文件已不存在，跳过自动加载`)
        continue
      }
      try {
        if (isNative) await this.installNativePlugin(file, { enable: stored.enabled !== false })
        else await this.installExternal(file)
      } catch (error) {
        this.ctx.logger?.warn?.(`外部插件 ${id} 自动加载失败：%s`, error instanceof Error ? error.message : String(error))
      }
    }
  }

  private emitChanged(): void {
    this.ctx.emit('plugins/changed')
  }

  list(): PluginRuntimeInfo[] {
    return [...this.records.values()].map((record) => {
      const descriptor = record.module
      const tasks = this.ctx.cleaner
        .list()
        .filter((task) => record.taskIds.includes(task.id))
        .map((task) => ({ id: task.id, name: task.name, risk: task.risk, description: task.description }))
      const externalType = (record as any).externalType as 'native' | 'worker' | 'package' | undefined
      const manifestKind = (record as any).manifest?.kind as string | undefined
      const builtinWorker = !externalType && Boolean(record.builtinWorker) && this.shouldUseNativeWorker(record)
      const runtime: PluginRuntimeInfo['runtime'] = externalType === 'worker'
        ? 'legacy-worker'
        : externalType === 'package' && manifestKind && NATIVE_WORKER_KINDS.has(manifestKind) && process.env.CORDCLEAN_NATIVE_WORKER !== '0'
          ? (record.workerSandbox === true ? 'os-sandbox' : 'worker')
          : builtinWorker
            ? 'worker'
            : 'in-process'
      return {
        id: record.entry.id,
        name: record.entry.name,
        description: record.entry.description,
        category: record.entry.category,
        source: record.entry.id.startsWith('external:') ? 'external' : 'builtin',
        version: record.entry.version ?? descriptor?.version ?? '0.1.0',
        taskCount: tasks.length,
        status: this.effectiveStatus(record),
        runtime,
        error: record.error,
        errorStack: record.errorStack,
        // suspended 仍是“已启用”：依赖恢复后会自动回来，不能把开关显示成关闭
        enabled: record.status === 'active' || record.status === 'loading',
        tasks,
        config: record.config,
        configurable: !!(descriptor?.Config || (record as any).workerMeta?.configurable),
        capabilities: (record as any).capabilities,
        manifest: (record as any).manifest,
        permissions: (record as any).permissions,
        iconDataUrl: (record as any).iconDataUrl,
        display: (record as any).display,
      }
    })
  }

  /**
   * 插件管理器的 status 不能只存 record.status：provider 被禁用时，
   * Cordis 会把 consumer fiber 自动置为 PENDING，但 consumer record 本身没有
   * 经过 disable()。这里以 fiber 的真实状态为准，避免 UI 把“等待依赖”显示成“运行中”。
   */
  private effectiveStatus(record: RuntimeRecord): PluginRuntimeInfo['status'] {
    const fiber = record.fiber
    if (!fiber) return record.status
    // error / loading 是管理器自己的瞬时状态，优先保留
    if (record.status === 'error' || record.status === 'loading' || record.status === 'stopped') return record.status
    const state = fiber.state as unknown as number
    if (state === FIBER_STATE_ACTIVE) return 'active'
    if (state === FIBER_STATE_PENDING) return 'suspended'
    if (state === FIBER_STATE_FAILED) return 'error'
    if (state === FIBER_STATE_DISPOSED || state === FIBER_STATE_UNLOADING) return 'stopped'
    return record.status
  }

  /** 加载插件模块（带缓存） */
  private async loadModule(record: RuntimeRecord): Promise<CleanerPluginModule> {
    if (this.shouldUseNativeWorker(record)) {
      throw new Error(`插件 ${record.entry.id} 必须通过 worker 运行，拒绝在宿主进程加载入口`)
    }
    if (record.module) return record.module
    const manifest = (record as any).manifest as PluginManifest | undefined
    if (manifest) {
      // 启用前再做一次兼容检查（安装后宿主升级/清单被手改都可能造成不兼容）
      const compatibility = checkPluginManifestCompatibility(manifest, { appVersion: this.appVersion })
      if (!compatibility.ok) {
        throw new Error(compatibility.errors.map((item) => item.message).join('；'))
      }
      // 入口源码静态契约复查：防止安装后文件被替换
      const entryPath = (record as any).packageEntryPath as string | undefined
      if (entryPath) {
        const source = await readFile(entryPath, 'utf8').catch(() => '')
        if (source) {
          const check = checkPluginSource(source, {
            mode: 'native',
            allowRelativeImports: true,
            dependencies: manifest.dependencies ?? {},
          })
          if (!check.ok) throw new Error('插件入口校验失败：' + check.errors.join('；'))
        }
      }
      // v0.14.0：启用前复核包内全部服务端脚本，防止安装后 helper 被替换绕过入口检查。
      const packageDir = (record as any).externalPath as string | undefined
      if (packageDir) {
        const sourceAudit = await auditPluginPackageSources(packageDir, manifest, { skipEntry: true })
        if (sourceAudit.errors.length > 0) {
          throw new Error('插件包脚本校验失败：' + sourceAudit.errors.map((item) => item.message).join('；'))
        }
        for (const warning of sourceAudit.warnings) this.ctx.logger?.warn?.(`插件 ${manifest.id}：${warning.message}`)
      }
    }
    const namespace = await record.entry.load()
    const plugin = (namespace.default ?? namespace) as CleanerPluginModule
    if (!plugin || typeof plugin.apply !== 'function') {
      throw new Error(`插件 ${record.entry.id} 没有导出 apply 函数`)
    }
    record.module = plugin
    return plugin
  }

  async enable(id: string): Promise<void> {
    const record = this.records.get(id)
    const idle = (record as any)?.idleTimer
    if (idle) { clearTimeout(idle); (record as any).idleTimer = undefined }
    if (!record) throw new Error(`插件不存在：${id}`)
    if (record.status === 'active') return
    if (record.status === 'loading') {
      if (record.enablePromise) return record.enablePromise
      return
    }

    record.status = 'loading'
    record.error = undefined
    record.errorStack = undefined
    this.emitChanged()

    const before = new Set(this.ctx.cleaner.list().map((task) => task.id))
    const promise = this.finishEnable(record, before)
    record.enablePromise = promise
    try {
      await promise
    } finally {
      if (record.enablePromise === promise) record.enablePromise = undefined
    }
  }

  private async finishEnable(record: RuntimeRecord, before: Set<string>): Promise<void> {
    const id = record.entry.id
    let fiber: Fiber | undefined
    try {
      await this.restoreLegacyProxyIfNeeded(record)
      if (this.shouldUseNativeWorker(record)) {
        await this.enableNativeWorker(record)
        record.status = 'active'
        this.persist(record, true)
        this.emitChanged()
        return
      }
      const plugin = await this.loadModule(record)
      if (!Object.keys(record.config).length) {
        // 兼容旧状态/异常启动：record 为空时优先从已持久化的 settings 恢复配置，
        // 而不是直接用默认值覆盖（否则 AI 工坊等插件的 API Key 会在启用时丢失）。
        const stored = this.ctx.settings.get().plugins[record.entry.id]?.config
        record.config = stored && Object.keys(stored).length
          ? stored
          : { ...defaultConfigOf(plugin), ...((record as any).bundleConfig ?? {}) }
      }
      fiber = this.ctx.plugin(plugin as any, record.config) as Fiber
      await fiber
      record.fiber = fiber
      record.status = (fiber.state as unknown as number) === FIBER_STATE_ACTIVE ? 'active' : 'stopped'
      const registered = new Set(this.ctx.cleaner.list().map((task) => task.id))
      record.taskIds = [...registered].filter((taskId) => !before.has(taskId))
      // v0.36.0：任意进程内插件模块（含可信内置 cleaner 的 CORDCLEAN_BUILTIN_WORKER=0 回退）声明的
      // contributes 都统一登记；若插件已在 apply 里自行 ctx.ui.register（如 system-info），则不重复登记。
      if ((plugin as any).contributes && this.ctx.ui) {
        const ownsUiEntry = this.ctx.ui.list().some((entry) => entry.pluginId === id)
        if (!ownsUiEntry) {
          ;(record as any).uiDispose = this.ctx.ui.register(
            id,
            (plugin as any).contributes,
            ((plugin as any).kind || (record as any).module?.kind || 'cleaner') as any,
          )
        }
      }
    } catch (error) {
      record.status = 'error'
      record.error = errorMessage(error)
      record.errorStack = error instanceof Error ? error.stack : undefined
      record.taskIds = []
      if ((record as any).workerRuntime || (record as any).workerMeta) {
        try {
          await this.stopNativeWorker(record)
        } catch {
          /* 启动失败后的 worker 清理失败不掩盖原始错误 */
        }
      }
      if (fiber) {
        try {
          await fiber.dispose()
        } catch {
          /* 启动失败的 fiber 销毁也可能抛错，忽略 */
        }
      }
      this.ctx.logger?.warn?.(`插件 ${id} 启动失败：%s`, record.error)
    }
    // 启动失败不应在下次启动时继续被当作 enabled；成功/停用才持久化启用状态
    this.persist(record, record.status === 'active')
    this.emitChanged()
  }

  /**
   * 旧式单文件外部插件停用超过 5 分钟后会释放 worker 代理（idle dispose）。
   * 重新启用时必须用安装时记录的源文件重建代理；否则 synthetic 任务仍引用已销毁 proxy，扫描报“插件已卸载”。
   */
  private async restoreLegacyProxyIfNeeded(record: RuntimeRecord): Promise<void> {
    if ((record as any).externalType !== 'worker' || (record as any).externalProxy) return
    const id = record.entry.id
    const source = String((record as any).externalPath ?? '')
    if (!source || !existsSync(source)) throw new Error(`外部插件源文件不存在，无法重新启用：${id}`)
    const { proxy, info } = await ExternalPluginProxy.create(source)
    try {
      const saved = this.ctx.settings.get().plugins?.[id]?.config ?? record.config
      if (saved && Object.keys(saved).length) {
        try {
          await proxy.configure(saved)
        } catch (error) {
          this.ctx.logger?.warn?.(
            `外部插件 ${id} 重新加载配置失败，将使用默认配置：%s`,
            error instanceof Error ? error.message : String(error),
          )
        }
      }
      if (info.name && record.entry.name && info.name !== record.entry.name && id !== `external:${info.name}`) {
        throw new Error(`外部插件源文件标识已变化（${record.entry.name} → ${info.name}），请卸载后重新安装`)
      }
      ;(record as any).externalProxy = proxy
    } catch (error) {
      await proxy.dispose().catch(() => {})
      throw error
    }
  }

  /**
   * v0.19.0：外部 v2 包中的 cleaner/widget/active 走 worker；
   * v0.22.0：显式标记 runtime=worker 的可信内置纯扫描插件也可走同一 NativeWorkerProxy；
   * 其余内置插件、desktop/integration 与旧式 native 留在进程内。
   */
  private shouldUseNativeWorker(record: RuntimeRecord): boolean {
    if (process.env.CORDCLEAN_NATIVE_WORKER === '0') return false
    if (record.builtinWorker) {
      if (process.env.CORDCLEAN_BUILTIN_WORKER === '0') return false
      return existsSync(record.builtinWorker.entryPath)
    }
    const manifest = (record as any).manifest as PluginManifest | undefined
    if ((record as any).externalType !== 'package' || !manifest) return false
    if (!NATIVE_WORKER_KINDS.has(manifest.kind)) return false
    return Boolean((record as any).packageEntryPath)
  }

  /** 传入 worker 的最小设置快照：只含非敏感段与本插件自己的配置，不包含其它插件/API Key。 */
  private workerSettings(record: RuntimeRecord): Record<string, unknown> {
    const s: any = this.ctx.settings.get()
    const config = record.config ?? {}
    return {
      file: (this.ctx.settings as any).file,
      ...(s.privacy ? { privacy: s.privacy } : {}),
      ...(s.quarantine ? { quarantine: s.quarantine } : {}),
      ...(s.scan ? { scan: s.scan } : {}),
      ...(s.clean ? { clean: s.clean } : {}),
      ...(s.analysis ? { analysis: s.analysis } : {}),
      ...(record.builtinWorker?.allowCBridge && s.scheduler ? { scheduler: s.scheduler } : {}),
      ...(s.rules
        ? {
            rules: {
              includeRisky: s.rules.includeRisky,
              includeDeep: s.rules.includeDeep,
              includeCustom: s.rules.includeCustom,
              custom: s.rules.custom,
            },
          }
        : {}),
      plugins: { [record.entry.id]: { enabled: true, config } },
    }
  }

  /** v0.25.0：显式宿主桥/受控操作的轻量审计（仅方法名、调用方与计数/参数形状，不记录规则正文/脚本） */
  private auditWorkerCall(record: RuntimeRecord | undefined, method: string, args: unknown[]): void {
    try {
      const id = record?.entry.id ?? 'unknown'
      let detail = ''
      if (method === 'c.rules.importRules') detail = `rules=${Array.isArray(args[0]) ? args[0].length : 0} roots=${Array.isArray(args[1]) ? args[1].length : 0}`
      else if (method === 'c.evaluator.evaluate') detail = `inputs=${Array.isArray(args[0]) ? args[0].length : 0}`
      else if (method === 'broker.reg') detail = `args=${Array.isArray(args[0]) ? args[0].length : 0}`
      else if (method === 'broker.powershell') detail = `scriptChars=${typeof args[0] === 'string' ? args[0].length : 0}`
      else if (method === 'executor.deleteInternal') detail = 'reason=' + String(args[1] ?? '')
      ;(this.ctx.logger as any)?.info?.(`[worker-audit] ${id} ${method}${detail ? ' ' + detail : ''}`)
    } catch { /* 审计失败不影响主流程 */ }
  }

  private async systemCallForWorker(method: string, args: unknown[], allowDeleteInternal = false, allowRegistryBroker = false, allowCBridge = false, record?: RuntimeRecord): Promise<unknown> {
    if (method === 'executor.deleteInternal' || method.startsWith('broker.') || method.startsWith('c.')) this.auditWorkerCall(record, method, args)
    switch (method) {
      case 'system.info':
        return this.ctx.system.info()
      case 'system.live':
        return this.ctx.system.live()
      case 'system.disks':
        return this.ctx.system.disks()
      case 'system.hotspots':
        return this.ctx.system.hotspots()
      case 'system.exists': {
        const exists = (this.ctx.system as any).exists
        return typeof exists === 'function' ? exists.call(this.ctx.system, String(args[0] ?? '')) : false
      }
      case 'executor.deleteInternal': {
        if (!allowDeleteInternal) throw new Error('仅可信内置 B 类 worker 可调用 deleteInternal')
        return this.ctx.executor.deleteInternal(String(args[0] ?? ''), String(args[1] ?? '') as any)
      }
      case 'broker.reg':
      case 'broker.powershell':
      case 'broker.backup.ensureDir': {
        if (!allowRegistryBroker) throw new Error('仅可信内置 B 类注册表/备份插件可调用宿主 broker')
        return callRegistryBroker(method.slice('broker.'.length), args)
      }
      case 'c.rules.importRules': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主规则接口')
        const rules = Array.isArray(args[0]) ? args[0] : []
        const pairs = Array.isArray(args[1]) ? args[1] : []
        const roots = new Map<string, string[]>()
        for (const pair of pairs) if (Array.isArray(pair) && pair.length === 2) roots.set(String(pair[0]), Array.isArray(pair[1]) ? pair[1].map(String) : [])
        if (!record.workerCleanups) record.workerCleanups = []
        const scope = {
          fiber: { name: record.entry.id },
          effect: (fn: () => unknown) => {
            const dispose = fn()
            if (typeof dispose === 'function') record.workerCleanups!.push(dispose as () => void)
            return dispose
          },
          emit: (event: string, ...eventArgs: unknown[]) => (this.ctx as any).emit(event, ...eventArgs),
        } as any
        return this.ctx.rules.importRules(scope, rules, (rule: any) => roots.get(String(rule?.id)) ?? [])
      }
      case 'c.rules.list':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主规则接口')
        return this.ctx.rules.list()
      case 'c.evaluator.evaluate':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主评估接口')
        return this.ctx.evaluator.evaluate(Array.isArray(args[0]) ? args[0] : [])
      case 'c.cleaner.list':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 cleaner 接口')
        return this.ctx.cleaner.list()
      case 'c.cleaner.has':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 cleaner 接口')
        return typeof (this.ctx.cleaner as any).has === 'function' ? Boolean((this.ctx.cleaner as any).has(String(args[0] ?? ''))) : this.ctx.cleaner.list().some((task) => task.id === String(args[0] ?? ''))
      case 'c.cleaner.lastScan':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 cleaner 接口')
        return typeof (this.ctx.cleaner as any).lastScan === 'function' ? (this.ctx.cleaner as any).lastScan() : null
      case 'c.cleaner.scan': {
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 cleaner 接口')
        const input = args[0] && typeof args[0] === 'object' ? (args[0] as Record<string, unknown>) : {}
        const options: Record<string, unknown> = {}
        if (Array.isArray(input.taskIds)) options.taskIds = input.taskIds.map(String)
        return this.ctx.cleaner.scan(options as any)
      }
      case 'c.cleaner.clean': {
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 cleaner 接口')
        const input = args[0] && typeof args[0] === 'object' ? (args[0] as Record<string, unknown>) : {}
        return this.ctx.cleaner.clean({ items: Array.isArray(input.items) ? input.items : [] } as any)
      }
      case 'c.plugins.list':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主插件列表接口')
        return this.ctx.plugins.list()
      case 'c.settings.set': {
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可修改宿主设置')
        if (typeof (this.ctx.settings as any).set !== 'function') throw new Error('宿主设置服务不支持 set')
        ;(this.ctx.settings as any).set(String(args[0] ?? ''), args[1])
        return true
      }
      case 'c.event.emit': {
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可转发宿主事件')
        const eventArgs = Array.isArray(args[1]) ? args[1] : []
        ;(this.ctx as any).emit(String(args[0] ?? ''), ...eventArgs)
        return true
      }
      case 'c.event.on': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可注册宿主事件桥')
        const eventName = String(args[0] ?? '')
        const handlerId = String(args[1] ?? '')
        if (!eventName || !handlerId) throw new Error('事件桥注册缺少 event/handlerId')
        if (!record.workerEventHandlers) record.workerEventHandlers = new Map()
        if (record.workerEventHandlers.has(handlerId)) return true
        const listener = (...eventArgs: unknown[]) => {
          const runtimeNow = record.workerRuntime
          if (!runtimeNow) return
          const callback = eventArgs.find((value) => typeof value === 'function') as ((value: unknown) => void) | undefined
          const safeArgs = eventArgs.filter((value) => typeof value !== 'function')
          void runtimeNow.runEvent(handlerId, safeArgs).then((value) => {
            if (callback && value !== null && value !== undefined) {
              try { callback(value) } catch { /* 宿主回调异常不影响事件 */ }
            }
          }).catch((error) => {
            try { ;(this.ctx.logger as any)?.warn?.(`[${record.entry.id}] 事件处理器失败 ${eventName}：${errorMessage(error)}`) } catch { /* ignore */ }
          })
        }
        const off = (this.ctx as any).on(eventName, listener)
        record.workerEventHandlers.set(handlerId, { event: eventName, handlerId, dispose: typeof off === 'function' ? off : () => {} })
        return true
      }
      case 'c.event.off': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可注销宿主事件桥')
        const handlerId = String(args[0] ?? '')
        const entry = record.workerEventHandlers?.get(handlerId)
        if (entry) {
          record.workerEventHandlers!.delete(handlerId)
          try { entry.dispose() } catch { /* ignore */ }
        }
        return true
      }
      case 'c.service.provide': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可注册宿主服务代理')
        const serviceName = String(args[0] ?? '')
        const methods = Array.isArray(args[1]) ? args[1].map(String) : []
        if (!serviceName) throw new Error('服务代理缺少名称')
        if (!record.workerServiceDisposers) record.workerServiceDisposers = new Map()
        if (record.workerServiceDisposers.has(serviceName)) return true
        const proxy: Record<string, (...callArgs: unknown[]) => Promise<unknown>> = {}
        for (const method of methods) {
          if (!method || method === 'then') continue
          proxy[method] = (...callArgs: unknown[]) => {
            const runtimeNow = record.workerRuntime
            if (!runtimeNow) return Promise.reject(new Error(`插件 worker 未就绪：${record.entry.id}`))
            return runtimeNow.callService(serviceName, method, callArgs)
          }
        }
        const dispose = (this.ctx as any).reflect.provide(serviceName, proxy)
        record.workerServiceDisposers.set(serviceName, typeof dispose === 'function' ? dispose : () => {})
        return true
      }
      case 'c.service.unprovide': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可注销宿主服务代理')
        const serviceName = String(args[0] ?? '')
        const dispose = record.workerServiceDisposers?.get(serviceName)
        if (dispose) {
          record.workerServiceDisposers!.delete(serviceName)
          try { dispose() } catch { /* ignore */ }
        }
        return true
      }
      case 'c.egress.check':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 egress 接口')
        return await (this.ctx as any).egress.check(args[0])
      case 'c.aiContext.list':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 aiContext 接口')
        return (this.ctx as any).aiContext.list()
      case 'c.aiContext.collect':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可调用宿主 aiContext 接口')
        return await (this.ctx as any).aiContext.collect(args[0])
      case 'c.evaluator.register': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可注册宿主评估策略')
        const id = String(args[0] ?? '')
        const name = String(args[1] ?? id)
        if (!id) throw new Error('评估策略缺少 id')
        if (!record.workerEvaluators) record.workerEvaluators = new Map()
        if (record.workerEvaluators.has(id)) return true
        const dispose = this.ctx.evaluator.register({
          id,
          name,
          async evaluate(inputs: any[]) {
            const runtimeNow = record.workerRuntime
            if (!runtimeNow) throw new Error(`插件 worker 未就绪：${record.entry.id}`)
            return (await runtimeNow.callEvaluator(id, inputs)) as any
          },
        } as any)
        record.workerEvaluators.set(id, dispose)
        return true
      }
      case 'c.evaluator.unregister': {
        if (!allowCBridge || !record) throw new Error('仅获授权的可信内置 C 类 worker 可注销宿主评估策略')
        const id = String(args[0] ?? '')
        const dispose = record.workerEvaluators?.get(id)
        if (dispose) {
          record.workerEvaluators!.delete(id)
          try { dispose() } catch { /* ignore */ }
        }
        return true
      }
      case 'c.evaluator.use':
        if (!allowCBridge) throw new Error('仅获授权的可信内置 C 类 worker 可切换宿主评估策略')
        this.ctx.evaluator.use(String(args[0] ?? ''))
        return true
      default:
        throw new Error(`不支持的 worker 宿主调用：${method}`)
    }
  }

  /**
   * v0.26.0：宿主/UI 对可信 C 类 worker 事件处理器的 async 调用入口。
   * - worker 有该事件处理器：直接 await worker 返回值（用于 scheduler/authorize、scheduler/revoke 等跨线程回调）；
   * - in-process 插件：回退到宿主 ctx.emit(event, ...args, callback) 的同步返回值。
   */
  async dispatchWorkerEvent(pluginId: string, event: string, args: unknown[] = []): Promise<unknown> {
    const record = this.records.get(pluginId)
    if (!record) throw new Error(`插件不存在：${pluginId}`)
    const runtime = record.workerRuntime
    if (runtime) {
      const entry = [...(record.workerEventHandlers?.values() ?? [])].find((value) => value.event === event)
      if (!entry) throw new Error(`插件 ${pluginId} 未注册事件处理器：${event}`)
      return runtime.runEvent(entry.handlerId ?? '', args)
    }
    let result: unknown
    ;(this.ctx as any).emit(event, ...args, (value: unknown) => { result = value })
    return result
  }

  /**
   * 启动外部 native worker 插件：worker 内执行 apply(ctx)，宿主按消息注册任务/UI/解析器/命令/辖区；
   * 删除始终由宿主清理引擎执行（worker 任务只支持 scan，不支持自定义 clean）。
   */
  private async enableNativeWorker(record: RuntimeRecord): Promise<void> {
    const id = record.entry.id
    if (!Object.keys(record.config ?? {}).length) {
      // v0.26.0：worker 启用同样必须优先恢复已持久化配置（AI 工坊 API Key 等），不能直接用空配置覆盖
      const stored = this.ctx.settings.get().plugins[id]?.config
      if (stored && Object.keys(stored).length) record.config = stored
      else if ((record as any).bundleConfig && Object.keys((record as any).bundleConfig).length) {
        record.config = { ...(record as any).bundleConfig }
      }
    }
    const manifest = ((record as any).manifest as PluginManifest | undefined) ?? record.builtinWorker?.manifest
    const entryPath = ((record as any).packageEntryPath as string | undefined) ?? record.builtinWorker?.entryPath
    if (!manifest || !entryPath) throw new Error(`插件 ${id} 缺少 worker 清单或入口`)
    const allowCustomClean = Boolean(record.builtinWorker?.allowCustomClean)
    const allowRegistryBroker = Boolean(record.builtinWorker?.allowRegistryBroker)
    const allowCBridge = Boolean(record.builtinWorker?.allowCBridge)
    const taskIds: string[] = []
    record.taskIds = taskIds
    let runtime: NativeWorkerProxy | undefined
    const callbacks: NativeWorkerHostCallbacks = {
      registerTask: (meta) => {
        if (meta.hasClean && !allowCustomClean) throw new Error('worker 插件未获授权自定义 clean')
        const task = normalizeWorkerTaskDefinition(
          meta,
          async (scanCtx) => {
            if (!runtime) throw new Error('插件 worker 未就绪')
            await runtime.scan(meta.id, scanCtx)
          },
          meta.hasClean && allowCustomClean
            ? async (items, cleanCtx) => {
                if (!runtime) throw new Error('插件 worker 未就绪')
                return runtime.clean(meta.id, items, cleanCtx)
              }
            : undefined,
        )
        const disposeTask = this.ctx.cleaner.define(task, id)
        if (!taskIds.includes(meta.id)) taskIds.push(meta.id)
        return () => {
          try {
            disposeTask()
          } catch {
            /* 清理失败不阻塞停用 */
          }
          const index = taskIds.indexOf(meta.id)
          if (index >= 0) taskIds.splice(index, 1)
        }
      },
      registerResolver: (pluginName, resolverId, handler) => this.ctx.ui.resolve(pluginName, resolverId, handler),
      registerCommand: (pluginName, commandId, handler) => this.ctx.ui.command(pluginName, commandId, handler),
      emitUi: (pluginName, event, payload) => this.ctx.ui.emit(pluginName, event, payload),
      notifyUi: (pluginName, notification) => this.ctx.ui.notify(pluginName, notification),
      addRoot: (target, source) => this.ctx.pathPolicy.addRoot(target, source),
      systemCall: (method, args) => this.systemCallForWorker(method, args, allowCustomClean, allowRegistryBroker, allowCBridge, record),
      log: (level, message) => {
        try {
          ;(this.ctx.logger as any)?.[level]?.(`[${id}] ${message}`)
        } catch {
          /* 日志失败不影响插件 */
        }
      },
      onFatal: (error) => {
        void this.handleWorkerFatal(record, error)
      },
    }
    try {
      const workerEnv = snapshotTaskEnv(this.ctx.system.env)
      for (const name of record.builtinWorker?.secretEnv ?? []) {
        const value = process.env[name]
        if (typeof value === 'string' && value.length > 0) workerEnv.vars[name] = value
      }
      const workerOptions = {
        pluginId: id,
        manifestKind: manifest.kind,
        modulePath: entryPath,
        config: record.config ?? {},
        env: workerEnv,
        settings: this.workerSettings(record),
        callbacks,
        allowCustomClean,
        allowRegistryBroker,
        allowCBridge,
      }
      let created: { proxy: NativeWorkerProxy; meta: NativeWorkerMeta } | undefined
      let usedSandbox = false
      // v0.28.0：仅外部 v2 cleaner/widget/active（非可信内置）进入 OS 沙箱子进程；
      // 可信内置 worker / 旧式 worker / desktop/integration 保持原受信路径。
      const sandboxEligible = (record as any).externalType === 'package' && !record.builtinWorker && NATIVE_WORKER_KINDS.has(manifest.kind)
      if (sandboxEligible) {
        const policy = resolveOsSandboxPolicy()
        if (policy.mode === 'required' && !policy.useSandbox) {
          throw new Error(`OS 沙箱要求启用但不可用：${policy.reason}`)
        }
        if (policy.useSandbox && policy.helperPath) {
          try {
            const spawned = await createOsSandboxTransport({
              pluginId: id,
              helperPath: policy.helperPath,
              dataDir: this.ctx.system.env.dataDir,
              workerData: buildNativeWorkerData(workerOptions),
            })
            created = await NativeWorkerProxy.createOnTransport(spawned.transport, workerOptions)
            usedSandbox = true
          } catch (error) {
            if (policy.mode === 'required') throw error
            try { (this.ctx.logger as any)?.warn?.(`[${id}] OS 沙箱启动失败，回退 worker_threads：${errorMessage(error)}`) } catch { /* ignore */ }
            created = undefined
          }
        }
      }
      if (!created) created = await NativeWorkerProxy.create(workerOptions)
      runtime = created.proxy
      record.workerRuntime = runtime
      record.workerSandbox = usedSandbox
      record.workerMeta = created.meta
      record.workerDefaults = created.meta.defaults ?? {}
      record.module = {
        name: created.meta.name,
        version: created.meta.version,
        description: created.meta.description,
        kind: created.meta.kind,
        inject: created.meta.inject,
      } as any
      record.config =
        created.meta.config && typeof created.meta.config === 'object' && !Array.isArray(created.meta.config)
          ? created.meta.config
          : record.config
      record.taskIds = taskIds
      if (created.meta.contributes && this.ctx.ui) {
        ;(record as any).uiDispose = this.ctx.ui.register(id, created.meta.contributes, (created.meta.kind || manifest.kind) as any)
      }
      record.error = undefined
      record.errorStack = undefined
    } catch (error) {
      if (runtime) {
        try {
          await runtime.dispose()
        } catch {
          /* 忽略清理失败 */
        }
      }
      record.workerRuntime = undefined
      record.workerSandbox = undefined
      record.workerMeta = undefined
      record.module = undefined
      record.taskIds = []
      for (const cleanup of record.workerCleanups?.splice(0) ?? []) {
        try { cleanup() } catch { /* 清理失败不阻塞 */ }
      }
      for (const handler of record.workerEventHandlers?.values() ?? []) {
        try { handler.dispose() } catch { /* 清理失败不阻塞 */ }
      }
      record.workerEventHandlers?.clear()
      for (const dispose of record.workerServiceDisposers?.values() ?? []) { try { dispose() } catch { /* 清理失败不阻塞 */ } }
      record.workerServiceDisposers?.clear()
      for (const dispose of record.workerEvaluators?.values() ?? []) { try { dispose() } catch { /* 清理失败不阻塞 */ } }
      record.workerEvaluators?.clear()
      throw error
    }
  }

  /** 停止 worker 运行时并清理其宿主侧任务/UI/解析器/命令/辖区；幂等。 */
  private async stopNativeWorker(record: RuntimeRecord): Promise<void> {
    const runtime = record.workerRuntime
    record.workerRuntime = undefined
    record.workerSandbox = undefined
    if (runtime) {
      try {
        await runtime.dispose()
      } catch {
        /* worker 可能已崩溃/退出；继续清理宿主侧资源 */
      }
    }
    for (const cleanup of record.workerCleanups?.splice(0) ?? []) {
      try { cleanup() } catch { /* 清理失败不阻塞停用 */ }
    }
    for (const handler of record.workerEventHandlers?.values() ?? []) {
      try { handler.dispose() } catch { /* 清理失败不阻塞停用 */ }
    }
    record.workerEventHandlers?.clear()
      for (const dispose of record.workerServiceDisposers?.values() ?? []) { try { dispose() } catch { /* 清理失败不阻塞 */ } }
      record.workerServiceDisposers?.clear()
      for (const dispose of record.workerEvaluators?.values() ?? []) { try { dispose() } catch { /* 清理失败不阻塞 */ } }
      record.workerEvaluators?.clear()
    const uiDispose = (record as any).uiDispose as (() => void) | undefined
    if (uiDispose) {
      try {
        uiDispose()
      } catch {
        /* 忽略清理异常 */
      }
      ;(record as any).uiDispose = undefined
    }
    record.workerMeta = undefined
    record.module = undefined
    record.taskIds = []
  }

  /** worker 崩溃/异常退出：停止运行时、标记 error 并通知界面；不会自动重启（需用户重载/启用）。 */
  private async handleWorkerFatal(record: RuntimeRecord, error: Error): Promise<void> {
    if (!record.workerRuntime) return
    await this.stopNativeWorker(record)
    record.status = 'error'
    record.error = errorMessage(error)
    record.errorStack = error instanceof Error ? error.stack : undefined
    this.persist(record, false)
    this.emitChanged()
  }

  private async disposeAllWorkerRuntimes(): Promise<void> {
    const pending: Array<Promise<void>> = []
    for (const record of this.records.values()) {
      if (record.workerRuntime) pending.push(this.stopNativeWorker(record))
    }
    await Promise.all(pending)
  }

  /**
   * 安装「原生 Cordis 插件」（P1）：外部插件不再只能是 cleaner worker，
   * 而是像内置插件一样通过 ctx.plugin() 获得完整上下文（服务/事件/UI/RPC）。
   * 这是可信代码模型：安装确认后即执行，和 DeepSeek Harness 的插件模型一致。
   */
  async installNativePlugin(filePath: string, options: { enable?: boolean } = {}): Promise<{ id: string }> {
    const abs = path.resolve(filePath)
    if (!existsSync(abs)) throw new Error('插件文件不存在：' + abs)
    const namespace = await import(pathToFileURL(abs).href)
    const plugin: any = namespace.default ?? namespace
    if (!plugin || (typeof plugin.apply !== 'function' && typeof plugin.setup !== 'function' && typeof plugin !== 'function')) {
      throw new Error('原生插件必须导出 Cordis 插件（apply(ctx) 函数或含 apply 的对象）')
    }
    // 旧版 AI 工坊可能生成“只 inject ui、却访问 ctx.cleaner/system”的插件。
    // 严格校验会拦截新安装；这里对已生成文件做一次兼容补齐，避免用户升级后插件永久报错。
    let loadedPlugin = plugin
    if (plugin && typeof plugin === 'object' && typeof plugin.apply === 'function') {
      const source = await readFile(abs, 'utf8').catch(() => '')
      const declared = new Set<string>(
        Array.isArray(plugin.inject) ? plugin.inject.filter((item: unknown): item is string => typeof item === 'string') : [],
      )
      const missing = detectCtxServiceRefs(source).filter((service) => {
        if (declared.has(service)) return false
        // 只补当前已注册的服务；否则会把插件挂成永远 pending（例如 AI 插件默认停用时注入 ai）
        try {
          return (this.ctx as any)[service] != null
        } catch {
          return false
        }
      })
      if (missing.length) {
        loadedPlugin = { ...plugin, inject: [...declared, ...missing] }
        this.ctx.logger?.warn?.(
          `插件 ${String(plugin.name ?? path.basename(abs))} 未声明 inject: ${missing.join(', ')}；已按源码自动补齐（旧工坊产物兼容）`,
        )
      }
    }
    const name = String(plugin.name ?? namespace.name ?? path.basename(abs, path.extname(abs)))
    const id = 'external:' + name
    if (this.records.has(id)) throw new Error('同名插件已加载：' + id)
    const stored = this.ctx.settings.get().plugins[id]
    const entry: PluginManifestEntry = {
      id,
      name,
      description: describeNativePlugin(plugin),
      category: (plugin.category as CategoryId) ?? 'apps',
      version: String(plugin.version ?? '0.0.0'),
      defaultEnabled: true,
      load: async () => ({ default: loadedPlugin }),
    }
    const record: RuntimeRecord = {
      entry,
      module: loadedPlugin,
      status: 'stopped',
      config: stored?.config ?? {},
      taskIds: [],
    }
    ;(record as any).externalPath = abs
    ;(record as any).externalType = 'native'
    if (plugin.capabilities) (record as any).capabilities = plugin.capabilities
    this.records.set(id, record)
    if (options.enable === false) {
      this.persist(record, false)
      this.emitChanged()
    } else {
      await this.enable(id)
      this.emitChanged()
    }
    return { id }
  }

  /**
   * 安装本地插件：import 任意本地 .mjs/.js 模块，校验其导出后挂到运行时。
   * 路径会写入 settings.plugins[id].externalPath，下次启动自动重新加载；
   * 文件由宿主写入用户数据目录，不在本方法内复制或删除。
   */
  async installExternal(filePath: string, options: { allowCustomClean?: boolean } = {}): Promise<void> {
    const abs = path.resolve(filePath)
    if (!existsSync(abs)) throw new Error('插件文件不存在：' + abs)
    const code = await readFile(abs, 'utf8')
    const { proxy, info } = await ExternalPluginProxy.create(abs)
    // 外部插件生成器往往不知道当前用户的绝对路径，允许用 %TEMP%/%USERPROFILE% 等模板，
    // 安装时用真实环境展开，再做绝对路径与辖区校验。
    const env = process.env
    const expandPath = (value: unknown): string =>
      String(value ?? '').replace(/%([^%]+)%/g, (_, name: string) => {
        const key = String(name)
        const found = env[key] ?? env[key.toUpperCase()]
        return typeof found === 'string' && found.trim() ? found : `%${name}%`
      })
    const expandedInfo = {
      ...info,
      capabilities: info.capabilities
        ? { ...info.capabilities, fsRoots: (info.capabilities.fsRoots ?? []).map((root) => expandPath(root)) }
        : info.capabilities,
      tasks: info.tasks.map((task) => ({
        ...task,
        targets: (task.targets ?? []).map((target) => expandPath(target)),
      })),
    }
    let capabilities: PluginCapabilities
    try {
      capabilities = validateCapabilities({ capabilities: expandedInfo.capabilities }, code, options.allowCustomClean === true)
    } catch (error) {
      await proxy.dispose()
      throw error
    }
    const id = 'external:' + (expandedInfo.name || path.basename(abs, path.extname(abs)))
    if (this.records.has(id)) {
      await proxy.dispose()
      throw new Error('同名插件已加载：' + id)
    }
    // synthetic 任务在每次调用时取 record 的当前代理，支持 idle dispose 后的代理重建。
    let legacyRecord: RuntimeRecord | undefined
    const currentProxy = (): ExternalPluginProxy => {
      const active = (legacyRecord as any)?.externalProxy as ExternalPluginProxy | undefined
      if (!active) throw new Error('外部插件运行时代理不可用，请重新启用插件')
      return active
    }
    const synthetic: any = {
      name: expandedInfo.name,
      version: expandedInfo.version ?? '0.0.0',
      description: expandedInfo.description ?? '外部插件（worker 隔离）',
      capabilities,
      inject: ['cleaner', 'pathPolicy'],
      apply(ctx: any) {
        // 允许根必须随插件 fiber 回收，否则 disable/reload 后辖区残留到进程退出
        const rootDisposers: Array<() => void> = []
        ctx.effect(() => () => {
          for (const dispose of rootDisposers) {
            try {
              dispose()
            } catch {
              /* 单个根回收失败不影响其它根 */
            }
          }
          rootDisposers.length = 0
        })
        for (const task of expandedInfo.tasks) {
          const targets = (task.targets ?? []).filter(
            (target: unknown): target is string => typeof target === 'string' && target.trim().length > 0,
          )
          // 外部插件不得扩大清空白名单（addClearRoot 只给内置规则使用）；
          // target 还必须是绝对路径，且落在安装时声明的 capabilities.fsRoots 内，
          // 否则整个任务不注册（不阻塞该插件的其它任务）。
          const invalidTarget = targets.find((target) => {
            if (!isAbsolutePath(target)) return true
            return !capabilities.fsRoots.some((root) => isSubPath(root, target))
          })
          if (invalidTarget !== undefined) {
            ctx.logger?.warn?.(
              `外部插件 ${expandedInfo.name || id} 的任务 ${task.id || '(未命名)'} 已跳过：目标 ${invalidTarget} 不是绝对路径或不在能力声明的 fsRoots 内`,
            )
            continue
          }
          for (const target of targets) rootDisposers.push(ctx.pathPolicy.addRoot(target))
          ctx.effect(() =>
            ctx.cleaner.define({
              ...task,
              risk: task.risk ?? 'caution',
              category: task.category ?? 'apps',
              icon: task.icon ?? '🔌',
              defaultSelected: task.defaultSelected === true,
              targets: task.targets ?? [],
              ...(capabilities.customClean && task.hasClean ? {
                async clean(items: any[], cleanCtx: any) {
                  const result = await currentProxy().clean(task.id, items, { mode: cleanCtx?.mode, dryRun: cleanCtx?.dryRun })
                  return Array.isArray(result) ? result : []
                },
              } : {}),
              async scan(scanCtx: any) {
                const result = await currentProxy().scanWithCoverage(task.id)
                for (const error of result.errors) {
                  if (error && typeof error.message === 'string') scanCtx.addError({ path: typeof error.path === 'string' ? error.path : `task:${task.id}`, message: error.message, ...(typeof error.code === 'string' ? { code: error.code } : {}) })
                  else scanCtx.markIncomplete('外部插件返回了格式无效的错误记录')
                }
                if (result.errorCount > result.errors.length) scanCtx.addErrorCount(result.errorCount - result.errors.length)
                const validRootStatuses = new Set(['scanned', 'inaccessible', 'excluded', 'unsupported', 'incomplete'])
                for (const root of result.roots) {
                  if (root && typeof root.path === 'string' && validRootStatuses.has(root.status)) scanCtx.reportRoot(root.path, root.status, root.reason)
                  else scanCtx.markIncomplete('外部插件返回了格式无效的扫描根状态')
                }
                if (result.rootCount > result.roots.length) scanCtx.markIncomplete(`外部插件还有 ${result.rootCount - result.roots.length} 个扫描根未展示状态`)
                for (const excluded of result.excludedSamples) {
                  if (excluded && typeof excluded.path === 'string' && typeof excluded.reason === 'string') scanCtx.markExcluded(excluded.path, excluded.reason)
                  else scanCtx.markIncomplete('外部插件返回了格式无效的排除记录')
                }
                if (result.excludedCount > result.excludedSamples.length) scanCtx.markExcludedCount(result.excludedCount - result.excludedSamples.length)
                for (const incomplete of result.incompleteReasons) {
                  if (incomplete && typeof incomplete.reason === 'string') scanCtx.markIncomplete(incomplete.reason, typeof incomplete.path === 'string' ? incomplete.path : undefined)
                  else scanCtx.markIncomplete('外部插件返回了格式无效的覆盖缺口记录')
                }
                if (result.errorsTruncated) scanCtx.markIncomplete(`外部插件错误明细已截断（共 ${result.errorCount} 条错误）`)
                if (result.itemOutputTruncated) scanCtx.markIncomplete('外部插件清理项达到 worker 输出上限')
                if (result.files) scanCtx.count('file', result.bytes, result.files)
                if (result.dirs) scanCtx.count('directory', 0, result.dirs)
                for (const item of result.items) {
                  const target = String(item.path ?? '')
                  const check = target ? ctx.pathPolicy.check(target) : { allowed: false, reason: 'invalid-path' }
                  if (check.allowed) scanCtx.emit(item)
                  else {
                    scanCtx.addError({ path: target || `task:${task.id}`, message: '外部插件输出路径未通过宿主路径策略校验，结果已丢弃' })
                    scanCtx.markIncomplete('外部插件输出路径未通过宿主路径策略校验', target || undefined)
                  }
                }
              },
            }),
          )
        }
      },
    }
    const entry: PluginManifestEntry = {
      id,
      name: expandedInfo.name || id,
      description: expandedInfo.description ?? '外部插件（worker 隔离）',
      category: 'apps',
      version: expandedInfo.version ?? '0.0.0',
      defaultEnabled: true,
      load: async () => ({ default: synthetic }),
    }
    const storedConfig = this.ctx.settings.get().plugins[id]?.config
    if (storedConfig && Object.keys(storedConfig).length) {
      try {
        await proxy.configure(storedConfig)
      } catch (error) {
        this.ctx.logger?.warn?.(
          `外部插件 ${id} 应用已保存配置失败，将使用默认配置：%s`,
          error instanceof Error ? error.message : String(error),
        )
      }
    }
    legacyRecord = { entry, module: synthetic, status: 'stopped', config: storedConfig ?? {}, taskIds: [], externalPath: abs, externalType: 'worker', capabilities, externalProxy: proxy } as any
    this.records.set(id, legacyRecord!)
    await this.enable(id)
    this.emitChanged()
  }
  /** 卸载外部插件（内部插件只能停用，避免误删安装包） */
  async uninstallExternal(id: string): Promise<void> {
    if (!id.startsWith('external:')) throw new Error('内置插件只能停用，不能卸载')
    const record = this.records.get(id)
    if (!record) return
    const proxy = (record as any).externalProxy
    await this.disable(id)
    if (proxy) await proxy.dispose()
    this.records.delete(id)
    // 清掉持久化记录，避免下次启动再次尝试加载；文件由宿主 API 负责删除
    this.ctx.settings.patch({ plugins: { [id]: { enabled: false, config: {}, externalPath: '' } } })
    this.emitChanged()
  }

  /** 源码路径：内置插件返回 packages/plugins/<id>，外部插件返回安装时的绝对路径 */
  sourcePath(id: string): string | undefined {
    const record = this.records.get(id)
    if (!record) return undefined
    const external = (record as any).externalPath as string | undefined
    if (external) return external
    const dir = path.resolve('packages/plugins', id)
    return existsSync(dir) ? dir : undefined
  }

  /** 只读检查 v2 插件包目录（管理页审阅用，不落盘） */
  async inspectPackage(sourceDir: string): Promise<PluginPackageReview> {
    const review = await inspectPluginPackage({ sourceDir, appVersion: this.appVersion })
    if (review.manifest) {
      const record = this.records.get(packagePluginId(review.manifest.id))
      const installed = (record as any)?.manifest as PluginManifest | undefined
      if (installed) review.installedVersion = installed.version
    }
    return review
  }

  /**
   * 安装 v2 插件包：校验 → 暂存 → 原子落盘 → 登记 → （可选）启用。
   * 依赖安装与用户审阅由宿主层在调用前完成；这里只接受已就绪的目录。
   */
  async installPackage(
    sourceDir: string,
    options: {
      enable?: boolean
      upgrade?: boolean
      /** 暂存完成后的准备工作（例如在 staging 内安装 npm 依赖）；抛错即回滚 */
      prepareStaging?: (stagingDir: string, manifest: PluginManifest) => Promise<void>
    } = {},
  ): Promise<{ id: string; manifest: PluginManifest; warnings: PluginManifestIssue[] }> {
    const result = await installPluginPackage({
      pluginsDir: this.packagesDir(),
      sourceDir,
      appVersion: this.appVersion,
      upgrade: options.upgrade === true,
      prepareStaging: options.prepareStaging,
      // 暂存目录清理也走执行器内部通道（唯一删除入口）
      cleanup: (target) => this.deleteInternalDir(target, 'plugin-staging'),
    })
    const id = packagePluginId(result.id)
    const existing = this.records.get(id)
    if (existing) {
      await this.disable(id)
      this.records.delete(id)
    }
    await this.loadPackagePlugins({ autoEnable: options.enable !== false })
    if (!this.records.has(id)) {
      const problems = (this.packageScan?.problems ?? [])
        .map((problem) => problem.errors.map((item) => item.message).join('；'))
        .filter(Boolean)
        .join('；')
      throw new Error(`插件 ${result.id} 已落盘但未能登记为运行时插件${problems ? '：' + problems : ''}`)
    }
    if (options.enable !== false) await this.enable(id)
    this.emitChanged()
    return { id, manifest: result.manifest, warnings: result.warnings }
  }

  /** 卸载 v2 插件包：停用 → 删登记 → 目录移入 .trash（可回滚） */
  async uninstallPackage(id: string): Promise<void> {
    if (!id.startsWith('external:')) throw new Error('内置插件只能停用，不能卸载')
    const record = this.records.get(id)
    if (!record) throw new Error(`插件不存在：${id}`)
    const manifest = (record as any).manifest as PluginManifest | undefined
    if ((record as any).externalType !== 'package' || !manifest) throw new Error(`不是 v2 插件包：${id}`)
    await this.disable(id)
    this.records.delete(id)
    this.ctx.settings.patch({ plugins: { [id]: { enabled: false, config: {}, externalPath: '' } } })
    await removePluginPackage(this.packagesDir(), manifest.id, {
      cleanup: (target) => this.deleteInternalDir(target, 'plugin-package'),
    })
    this.emitChanged()
  }

  /** v2 插件包的客户端页面（client.mode=page 时存在） */
  clientPage(id: string): { pluginId: string; entry: string; network: boolean } | undefined {
    const record = this.records.get(id)
    if (!record || (record as any).externalType !== 'package') return undefined
    const manifest = (record as any).manifest as PluginManifest | undefined
    if (!manifest) return undefined
    const entry = pluginClientEntryRelative(manifest)
    if (!entry) return undefined
    return { pluginId: manifest.id, entry, network: manifest.permissions.network === true }
  }

  /** 最近一次启动扫描发现的插件包问题（安装/启用失败原因也在这里） */
  packageProblems(): PluginPackageIssue[] {
    return this.packageScan?.problems ?? []
  }

  async disable(id: string): Promise<void> {
    const record = this.records.get(id)
    if (!record) throw new Error(`插件不存在：${id}`)
    // 如果启动正在进行，先等它结束，否则 disable 后 in-flight enable 会把状态写回 active
    if (record.enablePromise) {
      try {
        await record.enablePromise
      } catch {
        /* 启动失败也会在 finishEnable 中落到 error 状态 */
      }
    }
    try {
      this.ctx.window.closeAll(id)
    } catch {}
    const uiDispose = (record as any).uiDispose as (() => void) | undefined
    if (uiDispose) {
      try {
        uiDispose()
      } catch {}
      ;(record as any).uiDispose = undefined
    }
    const fiber = record.fiber
    record.fiber = undefined
    // v2 插件包：丢弃模块缓存，下次 enable/reload 会带 cache-busting 重新 import
    if ((record as any).externalType === 'package') record.module = undefined
    record.status = 'stopped'
    record.taskIds = []
    record.error = undefined
    record.errorStack = undefined
    if (fiber) {
      try {
        await fiber.dispose()
      } catch (error) {
        record.error = errorMessage(error)
        record.status = 'error'
      }
    }
    if ((record as any).workerRuntime) {
      await this.stopNativeWorker(record)
    }
    this.persist(record, false)
    const proxy = (record as any).externalProxy
    if (proxy) {
      const configuredIdle = Number(process.env.CORDCLEAN_LEGACY_PROXY_IDLE_MS)
      const idleMs = Number.isFinite(configuredIdle) && configuredIdle > 0 ? configuredIdle : 5 * 60_000
      const timer = setTimeout(() => {
        void proxy.dispose()
        ;(record as any).externalProxy = undefined
      }, idleMs)
      ;(record as any).idleTimer = timer
      timer.unref?.()
    }
    this.emitChanged()
  }

  async reload(id: string): Promise<void> {
    const record = this.records.get(id)
    if (!record) throw new Error(`插件不存在：${id}`)
    const wasEnabled = record.status === 'active' || record.status === 'loading'
    await this.disable(id)
    if (wasEnabled) await this.enable(id)
  }

  async updateConfig(id: string, config: Record<string, any>): Promise<void> {
    const record = this.records.get(id)
    if (!record) throw new Error(`插件不存在：${id}`)
    // v0.19.0：worker 外部 native 插件先在当前 worker 校验配置，再重启 worker 重新 apply；
    // 校验失败时保留旧配置与旧 worker，不产生半更新状态。
    if ((record as any).workerRuntime) {
      const runtime = (record as any).workerRuntime as NativeWorkerProxy
      const validated = await runtime.validateConfig(config ?? {})
      const wasActive = record.status === 'active'
      if (!wasActive) {
        record.config = validated
        this.ctx.settings.patch({ plugins: { [id]: { config: record.config } } })
        this.emitChanged()
        return
      }
      await this.stopNativeWorker(record)
      record.config = validated
      this.ctx.settings.patch({ plugins: { [id]: { config: record.config } } })
      try {
        await this.enableNativeWorker(record)
        record.status = 'active'
        record.error = undefined
        record.errorStack = undefined
      } catch (error) {
        record.status = 'error'
        record.error = errorMessage(error)
        record.errorStack = error instanceof Error ? error.stack : undefined
      }
      this.persist(record, record.status === 'active')
      this.emitChanged()
      return
    }
    // 外部插件：把配置发给 worker 重新校验并重跑 setup，主进程任务保持不变
    const externalProxy = (record as any).externalProxy
    if (externalProxy) {
      await externalProxy.configure(config ?? {})
      record.config = config ?? {}
      this.ctx.settings.patch({ plugins: { [id]: { config: record.config } } })
      this.emitChanged()
      return
    }
    // 已停用/出错的 worker 插件当前没有运行时：不得为了让宿主校验配置而 import 插件入口。
    // 先保存配置，下次启用时由 worker 重新校验（失败会进入 error 状态，不会静默绕过隔离）。
    if (this.shouldUseNativeWorker(record)) {
      record.config = config ?? {}
      this.ctx.settings.patch({ plugins: { [id]: { config: record.config } } })
      this.emitChanged()
      return
    }
    // 先校验再落地：非法配置直接抛给调用方，运行中的插件保持原状
    const plugin = await this.loadModule(record)
    const validated = this.validateConfig(plugin, config ?? {})
    record.config = validated
    this.ctx.settings.patch({ plugins: { [id]: { config: record.config } } })
    if (record.status === 'active' && record.fiber) {
      try {
        record.fiber.update(record.config)
        await record.fiber
        record.error = undefined
        record.errorStack = undefined
      } catch (error) {
        record.status = 'error'
        record.error = errorMessage(error)
        record.errorStack = error instanceof Error ? error.stack : undefined
      }
    }
    this.emitChanged()
  }

  /** 用插件的 Schemastery 配置校验（无效时抛错，避免污染运行中的 fiber） */
  private validateConfig(plugin: any, config: Record<string, any>): Record<string, any> {
    const schema = plugin?.Config
    if (!schema?.['~standard']) return config
    const result = schema['~standard'].validate(config)
    if (result?.issues?.length) {
      const detail = result.issues
        .map((issue: any) => (issue.path?.length ? `${issue.path.join('.')}: ` : '') + issue.message)
        .join('；')
      throw new Error(`配置校验失败：${detail}`)
    }
    return (result?.value ?? config) as Record<string, any>
  }

  async defaults(id: string): Promise<Record<string, any>> {
    const record = this.records.get(id)
    if (!record) throw new Error(`插件不存在：${id}`)
    if ((record as any).workerMeta) {
      return { ...((record as any).workerMeta.defaults ?? {}) }
    }
    const cachedDefaults = (record as any).workerDefaults as Record<string, any> | undefined
    if (cachedDefaults) return { ...cachedDefaults }
    // worker 入口存在但当前未运行（已停用/出错）时返回空默认值，绝不在宿主进程 import 插件入口。
    if (this.shouldUseNativeWorker(record)) return {}
    try {
      const plugin = await this.loadModule(record)
      return defaultConfigOf(plugin)
    } catch {
      return {}
    }
  }

  private persist(record: RuntimeRecord, enabled: boolean): void {
    const externalPath = (record as any).externalPath as string | undefined
    const externalType = (record as any).externalType as 'native' | 'worker' | 'package' | undefined
    this.ctx.settings.patch({
      plugins: {
        [record.entry.id]: {
          enabled,
          config: record.config,
          ...(externalPath ? { externalPath } : {}),
          ...(externalType ? { externalType } : {}),
        },
      },
    })
  }

  /** 供 RPC 查询单个插件 */
  find(id: string): PluginRuntimeInfo | undefined {
    return this.list().find((item) => item.id === id)
  }
}
