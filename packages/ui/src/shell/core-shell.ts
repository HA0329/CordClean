/**
 * CordClean 内置壳层插件贡献（v0.10.0 “壳层自托管”）。
 *
 * 页面元数据在 shell/core-pages.ts（纯数据，navigation 与 compose 可直接使用）；
 * 本文件把宿主可信 Vue 组件绑定到同一组页面贡献，替代原先 App.vue 的静态 views 表。
 *
 * 边界：核心页面仍由宿主可信代码实现，不从外部插件包加载；插件页面通过
 * composeShellNavigation 追加到独立「插件页面」分组，不能替换核心导航。
 */
import type { Component } from 'vue'
import type { PageId } from '../navigation.ts'
import { CORE_SHELL_GROUPS, CORE_SHELL_PAGES as CORE_SHELL_PAGE_META } from './core-pages.ts'
import OverviewView from '../views/OverviewView.vue'
import CleanView from '../views/CleanView.vue'
import PluginsView from '../views/PluginsView.vue'
import AiWorkshopView from '../views/AiWorkshopView.vue'
import AiView from '../views/AiView.vue'
import HistoryView from '../views/HistoryView.vue'
import SettingsView from '../views/SettingsView.vue'
import CleaningView from '../views/CleaningView.vue'
import ScanningView from '../views/ScanningView.vue'

export { CORE_SHELL_GROUPS, CORE_SHELL_PAGES } from './core-pages.ts'

/** 宿主可信视图映射（含不进侧边栏的瞬态进度视图）；由内置壳层贡献统一提供。 */
export const CORE_SHELL_VIEWS: Readonly<Record<PageId, Component>> = {
  overview: OverviewView,
  clean: CleanView,
  plugins: PluginsView,
  workshop: AiWorkshopView,
  ai: AiView,
  history: HistoryView,
  settings: SettingsView,
  cleaning: CleaningView,
  scanning: ScanningView,
}

export function resolveCoreShellView(pageId: string | null | undefined): Component | undefined {
  return CORE_SHELL_VIEWS[pageId as PageId]
}

export const CORE_SHELL_PLUGIN = {
  id: 'core-shell',
  name: 'CordClean 核心壳层',
  version: '0.10.0',
  groups: CORE_SHELL_GROUPS,
  pages: CORE_SHELL_PAGE_META,
  views: CORE_SHELL_VIEWS,
} as const
