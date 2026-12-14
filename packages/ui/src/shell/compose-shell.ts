/**
 * 壳层导航组合模型（v0.10.0）。
 *
 * 输入：内置 core-shell 贡献 + 插件页面贡献（plugin-nav）。
 * 输出：统一的分组/页面视图，SidebarNav 只负责渲染，不再知道“核心/插件”的硬编码分支。
 *
 * 顺序约定：
 * - 插件页面分组固定在最前（非折叠）；
 * - 核心分组保持 core-shell 声明顺序；
 * - 搜索只过滤页面，不改变分组顺序；空分组自动省略。
 */
import type { AreaIcon, NavArea, NavGroup } from '../navigation.ts'
import type { PluginNavEntry } from '../plugin-nav.ts'

export const PLUGIN_PAGES_GROUP_ID = 'plugin-pages'
export const PLUGIN_PAGES_GROUP_LABEL = '插件页面'

export interface ShellAreaView {
  id: string
  label: string
  shortLabel: string
  icon: AreaIcon
  description: string
  keywords: string[]
  route: string
  source: 'core' | 'plugin'
  group: string
  pluginId?: string
  pageId?: string
}

export interface ShellGroupView {
  id: string
  label: string
  areas: ShellAreaView[]
  collapsible: boolean
}

/**
 * 组合侧边栏：插件页面分组 + 核心分组。
 * 核心页面来自 CORE_SHELL_PAGES，插件页面来自 PluginNavEntry；核心页面不能被插件替换。
 */
export function composeShellNavigation(
  coreGroups: readonly NavGroup[],
  coreAreas: readonly NavArea[],
  pluginEntries: readonly PluginNavEntry[],
): ShellGroupView[] {
  const groups: ShellGroupView[] = []
  if (pluginEntries.length) {
    groups.push({
      id: PLUGIN_PAGES_GROUP_ID,
      label: PLUGIN_PAGES_GROUP_LABEL,
      collapsible: false,
      areas: pluginEntries.map((entry) => ({
        id: entry.route,
        label: entry.label,
        shortLabel: entry.label,
        icon: entry.icon ?? 'puzzle',
        description: entry.description,
        keywords: ['插件', '插件页面', 'plugin', 'page', entry.label.toLowerCase()],
        route: entry.route,
        source: 'plugin',
        group: PLUGIN_PAGES_GROUP_ID,
        pluginId: entry.pluginId,
        ...(entry.pageId ? { pageId: entry.pageId } : {}),
      })),
    })
  }
  for (const group of coreGroups) {
    const areas: ShellAreaView[] = coreAreas
      .filter((area) => area.group === group.id)
      .map((area) => ({
        id: area.id,
        label: area.label,
        shortLabel: area.shortLabel,
        icon: area.icon,
        description: area.description,
        keywords: area.keywords,
        route: area.id,
        source: 'core',
        group: group.id,
      }))
    if (areas.length) groups.push({ id: group.id, label: group.label, collapsible: true, areas })
  }
  return groups
}

/** 搜索过滤；空查询返回原数组（避免无谓重建）。 */
export function filterShellGroups(groups: readonly ShellGroupView[], query: string | null | undefined): ShellGroupView[] {
  const needle = String(query ?? '').trim().toLowerCase()
  if (!needle) return groups as ShellGroupView[]
  const result: ShellGroupView[] = []
  for (const group of groups) {
    const areas = group.areas.filter((area) => {
      const haystack = [area.label, area.shortLabel, area.id, area.description, area.route, ...area.keywords].join(' ').toLowerCase()
      return haystack.includes(needle)
    })
    if (areas.length) result.push({ ...group, areas })
  }
  return result
}

/** 展平供键盘 Enter 选择、空状态判断使用。 */
export function flattenShellAreas(groups: readonly ShellGroupView[]): ShellAreaView[] {
  return groups.flatMap((group) => group.areas)
}
