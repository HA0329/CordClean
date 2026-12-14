import { describe, expect, it } from 'vitest'
import type { PluginRuntime, UiContributionEntry } from '@cordclean/shared'
import {
  PLUGIN_PAGE_ROUTE_PREFIX,
  buildPluginNavEntries,
  parsePluginPageRoute,
  pluginPageRoute,
  pluginPageTitle,
} from '../packages/ui/src/plugin-nav.ts'

const manifestPlugin = {
  id: 'external:demo-sidebar',
  name: 'demo-sidebar',
  enabled: true,
  description: '演示插件',
  manifest: {
    id: 'demo-sidebar',
    name: '演示侧边栏插件',
    version: '1.0.0',
    apiVersion: 2,
    description: '在宿主侧边栏中打开',
    engines: { cordclean: '>=0.8.0 <1.0.0' },
    kind: 'widget',
    entry: 'index.mjs',
    permissions: { services: ['ui'], network: false, subprocess: false },
    client: { mode: 'page', entry: 'client/index.html' },
  },
} as unknown as PluginRuntime

const disabledManifestPlugin = {
  id: 'external:disabled',
  name: 'disabled',
  enabled: false,
  manifest: { ...manifestPlugin.manifest, id: 'disabled', name: '已停用插件' },
} as unknown as PluginRuntime

const builtinRuntimePlugin = {
  id: 'native-widget',
  name: 'native-widget',
  enabled: true,
  description: '内置运行时页面',
} as unknown as PluginRuntime

const uiEntries = [
  {
    pluginId: 'native-widget',
    pluginName: '运行时组件',
    kind: 'widget',
    contributions: {
      pages: [{ id: 'report', title: '统计报表', mode: 'iframe', html: '<html><body>report</body></html>' }],
    },
  },
  {
    pluginId: 'external:disabled',
    pluginName: '已停用插件',
    kind: 'widget',
    contributions: { pages: [{ id: 'hidden', title: '不应展示', mode: 'iframe', html: '<html></html>' }] },
  },
] as unknown as UiContributionEntry[]

describe('插件页面侧边栏路由（v0.9.0）', () => {
  it('v2 插件包声明 client.mode=page 后进入宿主侧边栏「插件页面」分组', () => {
    const entries = buildPluginNavEntries([manifestPlugin], [])
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      source: 'manifest-client',
      pluginId: 'external:demo-sidebar',
      label: '演示侧边栏插件',
      route: pluginPageRoute('external:demo-sidebar'),
    })
    expect(entries[0].description).toContain('在宿主侧边栏中打开')
  })

  it('运行时 UI pages 贡献多个入口，标题取 page.title；禁用插件不展示', () => {
    const entries = buildPluginNavEntries([builtinRuntimePlugin, disabledManifestPlugin], uiEntries)
    expect(entries.map((entry) => entry.label)).toEqual(['统计报表'])
    expect(entries[0]).toMatchObject({ source: 'runtime-page', pluginId: 'native-widget', pageId: 'report' })
    expect(entries[0].route).toBe(pluginPageRoute('native-widget', 'report'))
  })

  it('路由对带冒号插件 id 与中文/空格 page id 可逆，非法路径被拒绝', () => {
    const route = pluginPageRoute('external:demo-sidebar', '每日 报表')
    expect(route.startsWith(PLUGIN_PAGE_ROUTE_PREFIX)).toBe(true)
    expect(parsePluginPageRoute('#' + route)).toEqual({ pluginId: 'external:demo-sidebar', pageId: '每日 报表' })
    expect(parsePluginPageRoute('plugin-page/demo')).toEqual({ pluginId: 'demo' })
    for (const bad of ['plugin-page/', 'plugin-page/a/b/c', 'plugin-page/../x', 'plugin-page/a%5Cb', 'other/a']) {
      expect(parsePluginPageRoute(bad)).toBeNull()
    }
  })

  it('页面标题从插件贡献元数据解析', () => {
    expect(pluginPageTitle(pluginPageRoute('external:demo-sidebar'), [manifestPlugin], uiEntries)).toBe('演示侧边栏插件')
    expect(pluginPageTitle(pluginPageRoute('native-widget', 'report'), [builtinRuntimePlugin], uiEntries)).toBe('统计报表')
    expect(pluginPageTitle('plugin-page/missing', [manifestPlugin], uiEntries)).toBe('插件页面')
    expect(pluginPageRoute('external:demo-sidebar')).not.toContain(' ')
  })
})
