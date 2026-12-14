/**
 * 内置壳层页面元数据（纯数据，不含 Vue 组件，可被 Node 单测与 navigation 纯函数直接引用）。
 *
 * 原先位于 navigation.ts 的 NAV_GROUPS / NAV_AREAS 已迁到这里，作为「内置 core-shell 插件」
 * 的贡献数据；navigation.ts 仅 re-export 以保持原有 API 兼容。
 */
import type { NavArea, NavGroup } from '../navigation.ts'

/** 分组顺序即核心分组渲染顺序（插件页面分组由 composeShellNavigation 置于最前） */
export const CORE_SHELL_GROUPS: readonly NavGroup[] = [
  { id: 'start', label: '开始' },
  { id: 'cleanup', label: '清理' },
  { id: 'extend', label: '扩展' },
  { id: 'assist', label: '智能' },
  { id: 'record', label: '记录' },
  { id: 'system', label: '系统' },
]

/** 核心页面贡献元数据：顺序即 Alt+1..N 的顺序 */
export const CORE_SHELL_PAGES: readonly NavArea[] = [
  {
    id: 'overview',
    label: '概览',
    shortLabel: '概览',
    icon: 'home',
    group: 'start',
    keywords: ['首页', 'home', 'dashboard', '状态', '磁盘', '内存'],
    description: '系统体检、分类扫描、磁盘空间与恢复入口',
  },
  {
    id: 'clean',
    label: '扫描与清理',
    shortLabel: '清理',
    icon: 'broom',
    group: 'cleanup',
    keywords: ['清理', '扫描', '垃圾', '缓存', 'clean', 'scan'],
    description: '扫描可清理项、选择并执行清理',
  },
  {
    id: 'plugins',
    label: '插件',
    shortLabel: '插件',
    icon: 'puzzle',
    group: 'extend',
    keywords: ['插件', 'plugin', '扩展', '启用', '配置'],
    description: '启停内置插件、管理外部插件与插件包',
  },
  {
    id: 'workshop',
    label: 'AI 插件工坊',
    shortLabel: '工坊',
    icon: 'flask',
    group: 'extend',
    keywords: ['工坊', 'workshop', '生成', '插件包', 'ai'],
    description: '用 AI 生成插件包草稿，静态校验后安装',
  },
  {
    id: 'ai',
    label: 'AI 清理顾问',
    shortLabel: 'AI',
    icon: 'sparkles',
    group: 'assist',
    keywords: ['AI', '顾问', '建议', '模型', '清理建议'],
    description: '基于本机画像给出清理建议与规则草稿',
  },
  {
    id: 'history',
    label: '历史与隔离区',
    shortLabel: '历史',
    icon: 'clock',
    group: 'record',
    keywords: ['历史', '隔离区', '恢复', '撤销', '记录', 'history', 'quarantine'],
    description: '清理历史、隔离区恢复与撤销',
  },
  {
    id: 'settings',
    label: '设置',
    shortLabel: '设置',
    icon: 'gear',
    group: 'system',
    keywords: ['设置', '配置', 'settings', '主题', '清理模式'],
    description: '清理模式、隔离区、扫描范围与界面设置',
  },
]
