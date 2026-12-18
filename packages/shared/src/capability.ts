/**
 * Capability Broker（能力代理）契约。
 *
 * 原则：默认拒绝、最小权限、宿主执行、可撤销、超时/资源限制。
 * - 插件清单里的 permissions 在注册时换算为 capability 授予表；
 * - 宿主在真实边界（worker 系统调用、扫描候选路径、UI 贡献）强制检查，而不是只做安装时展示；
 * - cleanup.execute 永不授予插件：删除只能由宿主 Cleaner → Compensator → Executor 执行。
 */
import type { PluginPermissions } from './plugin-manifest.ts'

export const PLUGIN_CAPABILITIES = [
  'system.read',
  'filesystem.read',
  'filesystem.scan',
  'cleanup.propose',
  'cleanup.execute',
  'registry.read',
  'registry.write',
  'network.request',
  'process.spawn',
  'ui.contribute',
] as const

export type PluginCapability = (typeof PLUGIN_CAPABILITIES)[number]

export interface CapabilityDecision {
  allowed: boolean
  capability: PluginCapability
  pluginId: string
  reason: string
  resource?: string
  at: number
}

export interface CapabilityGrant {
  pluginId: string
  capabilities: PluginCapability[]
  fsRoots: string[]
  source: 'manifest' | 'builtin'
}

export interface CapabilityBrokerLike {
  /** 登记/更新插件的授予表（来自其 manifest.permissions） */
  register(pluginId: string, permissions: PluginPermissions | undefined, options?: { builtin?: boolean }): CapabilityGrant
  unregister(pluginId: string): void
  grantOf(pluginId: string): CapabilityGrant | undefined
  list(): CapabilityGrant[]
  check(pluginId: string, capability: PluginCapability, resource?: string): CapabilityDecision
  assert(pluginId: string, capability: PluginCapability, resource?: string): void
  /** 最近的授权/拒绝审计记录（最多 500 条） */
  decisions(pluginId?: string): CapabilityDecision[]
}