import { describe, expect, it } from 'vitest'
import { PLUGIN_NAV_ICONS, validatePluginManifest } from '@cordclean/shared'
import type { PluginRuntime, UiContributionEntry } from '@cordclean/shared'
import { buildPluginNavEntries, pluginPageRoute, pluginPageTitle } from '../packages/ui/src/plugin-nav.ts'
import { composeShellNavigation } from '../packages/ui/src/shell/compose-shell.ts'
import { CORE_SHELL_GROUPS, CORE_SHELL_PAGES } from '../packages/ui/src/shell/core-pages.ts'

const base = {
  id: 'nav-meta', name: '原始入口名', version: '1.0.0', apiVersion: 2,
  engines: { cordclean: '>=0.10.0 <1.0.0' }, kind: 'widget', entry: 'index.mjs',
  permissions: { services: [], network: false, subprocess: false },
  client: { mode: 'page', entry: 'client/index.html' },
}

function plugin(id: string, nav?: any): PluginRuntime {
  const manifest = validatePluginManifest({ ...base, id, name: `name-${id}`, client: { ...base.client, ...(nav ? { nav } : {}) } })
  expect(manifest.ok).toBe(true)
  return {
    id: `external:${id}`, name: id, enabled: true, description: 'desc',
    manifest: manifest.manifest,
  } as unknown as PluginRuntime
}

describe('插件页面入口元数据 client.nav（v0.12.0）', () => {
  it('合法 nav 通过清单校验并被保留；可用图标白名单与 UI 对齐', () => {
    const result = validatePluginManifest({ ...base, client: { ...base.client, nav: { label: '数据面板', icon: 'sparkles', order: -5 } } })
    expect(result.ok).toBe(true)
    expect(result.manifest?.client?.nav).toEqual({ label: '数据面板', icon: 'sparkles', order: -5 })
    expect([...PLUGIN_NAV_ICONS]).toEqual(['puzzle', 'home', 'broom', 'flask', 'sparkles', 'clock', 'gear', 'scan'])
  })

  it('非法 label/icon/order 被拒绝；非 page 模式声明 nav 仅警告并忽略', () => {
    for (const [nav, code] of [
      [{ label: 'x'.repeat(25) }, 'invalid-client-nav-label'],
      [{ label: '  ' }, 'invalid-client-nav-label'],
      [{ icon: 'evil' }, 'invalid-client-nav-icon'],
      [{ order: 1.5 }, 'invalid-client-nav-order'],
      [{ order: 1001 }, 'invalid-client-nav-order'],
      ['not-object', 'invalid-client-nav'],
    ] as const) {
      const result = validatePluginManifest({ ...base, client: { ...base.client, nav } })
      expect(result.ok).toBe(false)
      expect(result.errors.map((e) => e.code)).toContain(code)
    }
    const declarative = validatePluginManifest({ ...base, client: { mode: 'declarative', nav: { label: '不应生效' } } })
    expect(declarative.ok).toBe(true)
    expect(declarative.manifest?.client).toEqual({ mode: 'declarative' })
    expect(declarative.warnings.map((item) => item.code)).toContain('ignored-client-nav')
  })

  it('侧边栏按 order 稳定排序，使用 nav.label/icon；运行时页面的 icon/order 同样生效', () => {
    const plugins = [plugin('alpha', { label: 'A 面板', icon: 'sparkles', order: 10 }), plugin('beta', { label: 'B 面板', icon: 'clock', order: -5 })]
    const uiEntries = [{
      pluginId: 'external:alpha', pluginName: 'alpha', kind: 'widget',
      contributions: { pages: [{ id: 'report', title: '报表', icon: 'home', order: -10, mode: 'iframe', html: '<html></html>' }] },
    }, {
      pluginId: 'external:beta', pluginName: 'beta', kind: 'widget',
      contributions: { pages: [{ id: 'bad-icon', title: '坏图标降级', icon: 'nope', order: -7, mode: 'iframe', html: '<html></html>' }] },
    }] as unknown as UiContributionEntry[]

    const entries = buildPluginNavEntries(plugins, uiEntries)
    expect(entries.map((entry) => entry.label)).toEqual(['报表', '坏图标降级', 'B 面板', 'A 面板'])
    expect(entries.map((entry) => entry.icon)).toEqual(['home', undefined, 'clock', 'sparkles'])
    expect(entries.find((entry) => entry.label === 'A 面板')?.route).toBe(pluginPageRoute('external:alpha'))
    expect(pluginPageTitle(pluginPageRoute('external:alpha'), plugins, uiEntries)).toBe('A 面板')
    expect(pluginPageTitle(pluginPageRoute('external:alpha', 'report'), plugins, uiEntries)).toBe('报表')

    const model = composeShellNavigation(CORE_SHELL_GROUPS, CORE_SHELL_PAGES, entries)
    expect(model[0].id).toBe('plugin-pages')
    expect(model[0].areas.map((area) => area.icon)).toEqual(['home', 'puzzle', 'clock', 'sparkles'])
    expect(model.slice(1).flatMap((group) => group.areas)).toHaveLength(7)
  })
})
