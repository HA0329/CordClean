/**
 * 插件作用域管理器：为每个插件 fiber 创建 PluginScope，并在 fiber 销毁时
 * 逆序回收其注册的清理任务、UI 贡献、清空白名单/辖区与自定义清理器。
 */
import type {
  CleanerLike,
  PluginKind,
  PluginScope,
  PluginScopeOptions,
  PluginScopeInfo,
  PluginUiContributions,
  TaskDefinition,
  UiContributionApi,
  UiResolveHandler,
} from '@cordclean/shared'

export interface PluginScopeHost {
  cleaner: CleanerLike
  ui: UiContributionApi
  pathPolicy: { addRoot(path: string, source?: string): () => void }
}

class PluginScopeImpl implements PluginScope {
  readonly pluginId: string
  private disposers: Array<{ label: string; fn: () => void }> = []
  private listeners: Array<() => void> = []
  private taskIds = new Set<string>()
  private _disposed = false
  private host: PluginScopeHost

  constructor(pluginId: string, host: PluginScopeHost) {
    this.pluginId = pluginId
    this.host = host
  }

  get disposed(): boolean {
    return this._disposed
  }

  cleaner = {
    define: (task: TaskDefinition, pluginId?: string): (() => void) => {
      this.assertAlive()
      const dispose = this.host.cleaner.define(task, pluginId ?? this.pluginId)
      const id = task.id
      this.taskIds.add(id)
      const wrapped = () => {
        this.taskIds.delete(id)
        dispose()
      }
      return this.track(wrapped, `cleaner.define:${id}`)
    },
  }

  ui = {
    register: (contributions: PluginUiContributions, kind?: PluginKind): (() => void) => {
      this.assertAlive()
      return this.track(this.host.ui.register(this.pluginId, contributions, kind), 'ui.register')
    },
    resolve: (id: string, handler: UiResolveHandler): (() => void) => {
      this.assertAlive()
      return this.track(this.host.ui.resolve(this.pluginId, id, handler), `ui.resolve:${id}`)
    },
    command: (id: string, handler: UiResolveHandler): (() => void) => {
      this.assertAlive()
      return this.track(this.host.ui.command(this.pluginId, id, handler), `ui.command:${id}`)
    },
    emit: (event: string, payload?: unknown): void => {
      this.assertAlive()
      this.host.ui.emit(this.pluginId, event, payload)
    },
    notify: (notification: { title: string; message?: string; level?: 'info' | 'success' | 'warning' | 'error' }): void => {
      this.assertAlive()
      this.host.ui.notify(this.pluginId, notification)
    },
  }

  pathPolicy = {
    addRoot: (target: string, source?: string): (() => void) => {
      this.assertAlive()
      return this.track(this.host.pathPolicy.addRoot(target, source ?? this.pluginId), `pathPolicy.addRoot:${target}`)
    },
  }

  track<T extends () => void>(disposer: T, label = 'custom'): T {
    if (typeof disposer !== 'function') return disposer
    if (this._disposed) {
      try {
        disposer()
      } catch {
        /* 作用域已销毁时立即回收，忽略清理异常 */
      }
      return disposer
    }
    const entry = { label, fn: disposer }
    this.disposers.push(entry)
    // 返回带自注销的包装函数：调用一次后从作用域移除，避免重复释放
    const once = (() => {
      const index = this.disposers.indexOf(entry)
      if (index >= 0) this.disposers.splice(index, 1)
      try {
        disposer()
      } catch {
        /* 忽略单个清理器异常，不阻断其它回收 */
      }
    }) as T
    entry.fn = once
    return once
  }

  onDispose(listener: () => void): () => void {
    if (this._disposed) {
      try {
        listener()
      } catch {
        /* 忽略 */
      }
      return () => {}
    }
    this.listeners.push(listener)
    return () => {
      const index = this.listeners.indexOf(listener)
      if (index >= 0) this.listeners.splice(index, 1)
    }
  }

  dispose(): void {
    if (this._disposed) return
    this._disposed = true
    const entries = this.disposers.splice(0).reverse()
    for (const entry of entries) {
      try {
        entry.fn()
      } catch {
        /* 单个清理器异常不阻断其它回收 */
      }
    }
    const listeners = this.listeners.splice(0)
    for (const listener of listeners) {
      try {
        listener()
      } catch {
        /* 忽略 */
      }
    }
    this.taskIds.clear()
  }

  info(): PluginScopeInfo {
    return {
      pluginId: this.pluginId,
      disposed: this._disposed,
      disposerCount: this.disposers.length,
      taskIds: [...this.taskIds],
    }
  }

  private assertAlive(): void {
    if (this._disposed) throw new Error(`插件作用域已销毁（${this.pluginId}），不能继续注册`)
  }
}

export class PluginScopeManager {
  private scopes = new Map<string, PluginScopeImpl[]>()

  constructor(private host: PluginScopeHost) {}

  /** 为某个插件创建新的作用域；同一插件可创建多个（如多次启用/子作用域） */
  create(ownerId: string, options: PluginScopeOptions = {}): PluginScope {
    const pluginId = String(options.pluginId ?? ownerId)
    const scope = new PluginScopeImpl(pluginId, this.host)
    const list = this.scopes.get(ownerId)
    if (list) list.push(scope)
    else this.scopes.set(ownerId, [scope])
    return scope
  }

  /** 销毁并移除某插件的全部作用域 */
  disposeOwner(ownerId: string): void {
    const list = this.scopes.get(ownerId)
    if (!list) return
    this.scopes.delete(ownerId)
    for (const scope of list.splice(0).reverse()) scope.dispose()
  }

  info(ownerId?: string): PluginScopeInfo[] {
    if (ownerId) {
      return (this.scopes.get(ownerId) ?? []).map((scope) => scope.info())
    }
    return [...this.scopes.values()].flat().map((scope) => scope.info())
  }
}
