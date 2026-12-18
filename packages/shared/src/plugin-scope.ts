/**
 * ctx.pluginScope：插件注册的作用域级回收。
 *
 * 插件（尤其是云同步/重载频繁的原生插件与动态生成的插件）通过
 * `ctx.pluginScope({ pluginId }).cleaner.define(...)` 注册任务/UI/辖区/自定义清理，
 * 作用域随插件 fiber 卸载自动回收，避免旧实现依赖「启用前后任务 id 集合差分」导致泄漏或误归属。
 */
import type { PluginKind, PluginUiContributions, UiResolveHandler } from './plugin-api.ts'
import type { TaskDefinition } from './task.ts'

export interface PluginScopeOptions {
  /** 默认取所属插件 id（由宿主注入）；显式传入时以传入值为准 */
  pluginId?: string
}

export interface PluginScope {
  readonly pluginId: string
  readonly disposed: boolean
  cleaner: {
    /** 在当前作用域内注册清理任务；作用域销毁时自动注销 */
    define(task: TaskDefinition, pluginId?: string): () => void
  }
  ui: {
    register(contributions: PluginUiContributions, kind?: PluginKind): () => void
    resolve(id: string, handler: UiResolveHandler): () => void
    command(id: string, handler: UiResolveHandler): () => void
    emit(event: string, payload?: unknown): void
    notify(notification: { title: string; message?: string; level?: 'info' | 'success' | 'warning' | 'error' }): void
  }
  pathPolicy: {
    addRoot(target: string, source?: string): () => void
  }
  /** 登记任意清理函数；作用域销毁时按登记逆序执行（幂等） */
  track<T extends () => void>(disposer: T): T
  onDispose(listener: () => void): () => void
  dispose(): void
}

export type PluginScopeFactory = (options?: PluginScopeOptions) => PluginScope

export interface PluginScopeInfo {
  pluginId: string
  disposed: boolean
  disposerCount: number
  taskIds: string[]
}