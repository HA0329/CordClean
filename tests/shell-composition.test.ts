import { describe, expect, it } from 'vitest'
import { CORE_SHELL_GROUPS, CORE_SHELL_PAGES } from '../packages/ui/src/shell/core-pages.ts'
import { composeShellNavigation, filterShellGroups, flattenShellAreas } from '../packages/ui/src/shell/compose-shell.ts'
import { buildPluginNavEntries, pluginPageRoute } from '../packages/ui/src/plugin-nav.ts'
import type { PluginRuntime } from '@cordclean/shared'

const plugins = [{
  id: 'external:demo',
  name: 'demo',
  enabled: true,
  description: '演示',
  manifest: {
    id: 'demo', name: '侧边栏插件', version: '0.10.0', apiVersion: 2, kind: 'integration', entry: 'index.mjs',
    engines: { cordclean: '>=0.8.0 <0.10.0' }, permissions: { services: [], network: false, subprocess: false },
    client: { mode: 'page', entry: 'client/index.html' },
  },
}] as unknown as PluginRuntime[]

describe('壳层导航贡献组合（v0.10.0）', () => {
  it('核心页面是一份内置 core-shell 贡献数据，7 个页面/6 个分组且顺序稳定', () => {
    expect(CORE_SHELL_GROUPS.map((g) => g.id)).toEqual(['start', 'cleanup', 'extend', 'assist', 'record', 'system'])
    expect(CORE_SHELL_PAGES.map((p) => p.id)).toEqual(['overview', 'clean', 'plugins', 'workshop', 'ai', 'history', 'settings'])
    for (const page of CORE_SHELL_PAGES) {
      expect(page.label.length).toBeGreaterThan(0)
      expect(page.icon.length).toBeGreaterThan(0)
      expect(page.description.length).toBeGreaterThan(0)
      expect(CORE_SHELL_GROUPS.some((g) => g.id === page.group)).toBe(true)
    }
    const model = composeShellNavigation(CORE_SHELL_GROUPS, CORE_SHELL_PAGES, [])
    expect(model).toHaveLength(6)
    expect(flattenShellAreas(model).every((area) => area.source === 'core')).toBe(true)
  })

  it('插件页面作为独立分组置顶，核心分组/页面保持不变', () => {
    const pluginEntries = buildPluginNavEntries(plugins, [])
    const model = composeShellNavigation(CORE_SHELL_GROUPS, CORE_SHELL_PAGES, pluginEntries)
    expect(model[0]).toMatchObject({ id: 'plugin-pages', label: '插件页面', collapsible: false })
    expect(model[0].areas[0]).toMatchObject({ label: '侧边栏插件', source: 'plugin', route: pluginPageRoute('external:demo') })
    expect(model).toHaveLength(7)
    expect(model.slice(1).map((g) => g.id)).toEqual(CORE_SHELL_GROUPS.map((g) => g.id))
    expect(model.slice(1).flatMap((g) => g.areas)).toHaveLength(7)
  })

  it('搜索同时匹配核心与插件页面，空分组自动省略', () => {
    const pluginEntries = buildPluginNavEntries(plugins, [])
    const model = composeShellNavigation(CORE_SHELL_GROUPS, CORE_SHELL_PAGES, pluginEntries)
    const matched = filterShellGroups(model, '侧边栏插件')
    expect(matched.map((g) => g.id)).toEqual(['plugin-pages'])
    expect(matched[0].areas[0].label).toBe('侧边栏插件')
    expect(filterShellGroups(model, '不存在的功能')).toEqual([])
    expect(filterShellGroups(model, '')).toBe(model)
  })
})
