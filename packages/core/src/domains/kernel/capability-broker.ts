/**
 * Capability BrokerService：把插件清单 permissions 换算为可执行能力授予，
 * 并在宿主边界（worker 系统调用 / 扫描候选 / 辖区登记 / UI 贡献）强制校验。
 *
 * 说明：进程内原生 Cordis 插件属于可信代码模型（安装确认后即执行），
 * Broker 对它仍会登记授予表并审计，但无法拦截其直接 import node:fs；
 * 对 v2 外部插件（worker 运行时）则是在宿主侧真实拦截。
 */
import { Service, type Context } from 'cordis'

import type {
  CapabilityBrokerLike,
  CapabilityDecision,
  CapabilityGrant,
  PluginCapability,
  PluginPermissions,
} from '@cordclean/shared'
import { PLUGIN_CAPABILITIES } from '@cordclean/shared'
import { isSubPath, normalizePath } from '@cordclean/utils'

const MAX_DECISIONS = 500
const NEVER_GRANTED: PluginCapability[] = ['cleanup.execute', 'registry.read', 'registry.write']

export class CapabilityBrokerService extends Service implements CapabilityBrokerLike {
  static inject = ['system']

  private grants = new Map<string, CapabilityGrant>()
  private audit: CapabilityDecision[] = []

  constructor(ctx: Context) {
    super(ctx, 'capabilities')
  }

  register(pluginId: string, permissions: PluginPermissions | undefined, options: { builtin?: boolean } = {}): CapabilityGrant {
    const id = String(pluginId)
    if (options.builtin) {
      const grant: CapabilityGrant = {
        pluginId: id,
        capabilities: [...PLUGIN_CAPABILITIES].filter((cap) => !NEVER_GRANTED.includes(cap)),
        fsRoots: [],
        source: 'builtin',
      }
      this.grants.set(id, grant)
      return grant
    }
    const services = Array.isArray(permissions?.services) ? permissions.services.map(String) : []
    const fsRoots = (Array.isArray(permissions?.fsRoots) ? permissions.fsRoots : [])
      .map((root) => this.expandRoot(String(root)))
      .filter((root) => root.length > 0)
    const capabilities = new Set<PluginCapability>()
    if (services.includes('system')) capabilities.add('system.read')
    if (services.includes('ui')) capabilities.add('ui.contribute')
    if (services.includes('cleaner')) capabilities.add('cleanup.propose')
    if (fsRoots.length > 0) {
      capabilities.add('filesystem.read')
      if (services.includes('cleaner') || services.includes('pathPolicy') || services.includes('active')) {
        capabilities.add('filesystem.scan')
      }
    }
    if (permissions?.network === true) capabilities.add('network.request')
    if (permissions?.subprocess === true) capabilities.add('process.spawn')
    for (const denied of NEVER_GRANTED) capabilities.delete(denied)
    const grant: CapabilityGrant = {
      pluginId: id,
      capabilities: [...capabilities].sort(),
      fsRoots,
      source: 'manifest',
    }
    this.grants.set(id, grant)
    return grant
  }

  unregister(pluginId: string): void {
    this.grants.delete(String(pluginId))
  }

  grantOf(pluginId: string): CapabilityGrant | undefined {
    return this.grants.get(String(pluginId))
  }

  list(): CapabilityGrant[] {
    return [...this.grants.values()].map((grant) => ({ ...grant, capabilities: [...grant.capabilities], fsRoots: [...grant.fsRoots] }))
  }

  check(pluginId: string, capability: PluginCapability, resource?: string): CapabilityDecision {
    const id = String(pluginId)
    const grant = this.grants.get(id)
    const base = { capability, pluginId: id, ...(resource ? { resource } : {}) }
    if (!grant) return this.record({ ...base, allowed: false, reason: '插件未注册能力授予表（默认拒绝）' })
    if (NEVER_GRANTED.includes(capability)) {
      return this.record({ ...base, allowed: false, reason: `${capability} 永不授予插件，只能由宿主内部执行` })
    }
    if (!grant.capabilities.includes(capability)) {
      return this.record({ ...base, allowed: false, reason: `未声明 ${capability} 能力` })
    }
    if ((capability === 'filesystem.scan' || capability === 'filesystem.read') && resource !== undefined) {
      if (!grant.fsRoots.length) {
        return this.record({ ...base, allowed: false, reason: '未声明 permissions.fsRoots（默认拒绝文件系统访问）' })
      }
      const target = this.normalizeForCompare(resource)
      const matched = grant.fsRoots.some((root) => isSubPath(this.normalizeForCompare(root), target))
      if (!matched) {
        return this.record({ ...base, allowed: false, reason: '路径不在 permissions.fsRoots 声明的辖区内' })
      }
    }
    return this.record({ ...base, allowed: true, reason: grant.source === 'builtin' ? '内置插件授予' : '已声明且落在授权范围内' })
  }

  assert(pluginId: string, capability: PluginCapability, resource?: string): void {
    const decision = this.check(pluginId, capability, resource)
    if (!decision.allowed) {
      throw new Error(`Capability Broker 拒绝 ${pluginId} 的 ${capability}${resource ? `（${resource}）` : ''}：${decision.reason}`)
    }
  }

  decisions(pluginId?: string): CapabilityDecision[] {
    const list = pluginId ? this.audit.filter((entry) => entry.pluginId === pluginId) : this.audit
    return list.slice()
  }

  private expandRoot(root: string): string {
    const env = this.ctx.system?.env
    const expanded = root.replace(/%([^%]+)%/g, (_, name: string) => {
      const found = env?.get?.(name) ?? process.env[name] ?? process.env[name.toUpperCase()]
      return typeof found === 'string' && found.trim() ? found : `%${name}%`
    })
    return normalizePath(expanded).replace(/[\\]+$/, '')
  }

  private normalizeForCompare(value: string): string {
    return normalizePath(value).replace(/[\\]+$/, '')
  }

  private record(decision: Omit<CapabilityDecision, 'at'>): CapabilityDecision {
    const entry = { ...decision, at: Date.now() }
    this.audit.push(entry)
    if (this.audit.length > MAX_DECISIONS) this.audit.splice(0, this.audit.length - MAX_DECISIONS)
    return entry
  }
}
