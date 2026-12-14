/**
 * 宿主左侧「插件页面」分组与路由（v0.9.0）。
 *
 * 插件可以贡献自己的页面入口：
 * - v2 插件包：manifest.client = { mode: "page", entry: "client/index.html" }；
 *   启用后自动出现在宿主左侧「插件页面」分组，标题取 manifest.name。
 * - 运行时 UI 贡献：ctx.ui.register(name, { pages: [{ id, title, mode, html }] })；
 *   每个 page 出现在同一分组，标题取 page.title。
 *
 * 插件页面只追加到独立分组，不能修改/替换宿主核心导航（概览/清理/插件/工坊/AI/历史/设置）；
 * 禁用或卸载插件时对应入口自动消失。页面在 sandbox="allow-scripts" 的 iframe 中渲染。
 */
import type { PluginRuntime, UiContributionEntry } from '@cordclean/shared'

export const PLUGIN_PAGE_ROUTE_PREFIX = 'plugin-page/'
const MAX_PAGE_ID_LENGTH = 64
const MAX_TITLE_LENGTH = 48

export interface PluginPageRoute {
  pluginId: string
  pageId?: string
}

export interface PluginNavEntry {
  key: string
  route: string
  pluginId: string
  pageId?: string
  label: string
  description: string
  source: 'manifest-client' | 'runtime-page'
}

/** 构造插件页面路由（保留大小写；pluginId/pageId 以 URI 组件编码避免路径注入）。 */
export function pluginPageRoute(pluginId: string, pageId?: string): string {
  const encodedId = encodeURIComponent(String(pluginId ?? ''))
  return PLUGIN_PAGE_ROUTE_PREFIX + encodedId + (pageId ? '/' + encodeURIComponent(String(pageId)) : '')
}

/** 解析插件页面路由；非法/路径穿越形式返回 null（调用方回落普通页面）。 */
export function parsePluginPageRoute(value: string | null | undefined): PluginPageRoute | null {
  let raw = String(value ?? '').trim().replace(/^#/, '')
  if (!raw.startsWith(PLUGIN_PAGE_ROUTE_PREFIX)) return null
  raw = raw.slice(PLUGIN_PAGE_ROUTE_PREFIX.length)
  if (!raw || raw.includes('?') || raw.includes('\\') || raw.includes('..')) return null
  const parts = raw.split('/')
  if (parts.length > 2) return null
  try {
    const pluginId = decodeURIComponent(parts[0])
    const pageId = parts[1] !== undefined ? decodeURIComponent(parts[1]) : undefined
    if (!pluginId || pluginId.length > 128 || /[\\/\0]/.test(pluginId)) return null
    if (pageId !== undefined && (!pageId || pageId.length > MAX_PAGE_ID_LENGTH || /[\\/\0]/.test(pageId))) return null
    return pageId === undefined ? { pluginId } : { pluginId, pageId }
  } catch {
    return null
  }
}

function cleanTitle(value: unknown, fallback: string): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH)
  return text || fallback
}

/**
 * 从已启用插件与运行时 UI 贡献构建侧边栏条目。
 * 只读状态，不请求网络；纯函数便于单测。
 */
export function buildPluginNavEntries(
  plugins: ReadonlyArray<Pick<PluginRuntime, 'id' | 'name' | 'enabled' | 'description' | 'manifest'>>,
  uiEntries: ReadonlyArray<UiContributionEntry>,
): PluginNavEntry[] {
  const enabled = new Map(plugins.filter((plugin) => plugin.enabled).map((plugin) => [plugin.id, plugin]))
  const entries: PluginNavEntry[] = []
  const seenRoutes = new Set<string>()
  const push = (entry: PluginNavEntry): void => {
    if (seenRoutes.has(entry.route)) return
    seenRoutes.add(entry.route)
    entries.push(entry)
  }

  for (const plugin of enabled.values()) {
    const manifest = plugin.manifest
    if (manifest?.client?.mode !== 'page' || !manifest.client.entry) continue
    const label = cleanTitle(manifest.name, cleanTitle(plugin.name, plugin.id))
    const desc = cleanTitle(manifest.description ?? plugin.description, '')
    push({
      key: `manifest-client:${plugin.id}`,
      route: pluginPageRoute(plugin.id),
      pluginId: plugin.id,
      label,
      description: desc ? `插件页面 · ${desc}` : `打开插件「${label}」的独立页面`,
      source: 'manifest-client',
    })
  }

  for (const entry of uiEntries ?? []) {
    if (!enabled.has(entry.pluginId)) continue
    const pages = entry.contributions?.pages ?? []
    for (const page of pages) {
      if (!page || typeof page.id !== 'string' || !page.id.trim()) continue
      const pageId = page.id.trim()
      if (pageId.length > MAX_PAGE_ID_LENGTH || pageId.includes('/')) continue
      const owner = enabled.get(entry.pluginId)
      const fallback = cleanTitle(entry.pluginName, cleanTitle(owner?.name, entry.pluginId))
      const label = cleanTitle(page.title, fallback)
      push({
        key: `runtime-page:${entry.pluginId}:${pageId}`,
        route: pluginPageRoute(entry.pluginId, pageId),
        pluginId: entry.pluginId,
        pageId,
        label,
        description: `插件页面 · ${cleanTitle(entry.pluginName, entry.pluginId)} / ${label}`,
        source: 'runtime-page',
      })
    }
  }
  return entries
}

/** 当前路由的页面标题（App document.title 用）；找不到时返回“插件页面”。 */
export function pluginPageTitle(
  routeValue: string | null | undefined,
  plugins: ReadonlyArray<Pick<PluginRuntime, 'id' | 'name' | 'enabled' | 'description' | 'manifest'>>,
  uiEntries: ReadonlyArray<UiContributionEntry>,
): string {
  const route = parsePluginPageRoute(routeValue)
  if (!route) return '插件页面'
  const match = buildPluginNavEntries(plugins, uiEntries).find((entry) =>
    entry.pluginId === route.pluginId && (entry.pageId ?? undefined) === (route.pageId ?? undefined),
  )
  return match?.label ?? '插件页面'
}
