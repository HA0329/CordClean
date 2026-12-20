/**
 * 通用插件扩展契约（P1）。
 *
 * 清理插件仍然使用 `ctx.cleaner.define()`；通用插件可以在 Cordis `apply(ctx)`
 * 里注册 UI 贡献、事件/RPC，并使用宿主服务。外部插件与内置插件使用同一套契约。
 */

export type PluginKind = 'cleaner' | 'widget' | 'active' | 'desktop' | 'integration'

/** 概览卡片：声明式组件，由宿主固定渲染，不让插件直接注入 DOM */
export interface UiCardContribution {
  id: string
  title: string
  description?: string
  /** metric/text/list/progress/info 由宿主渲染；未知类型会被忽略。info 用于键值网格（如电脑信息）。 */
  type: 'metric' | 'text' | 'list' | 'progress' | 'info'
  /** 数据来源：插件通过 ctx.ui.resolve 注册的取值函数 ID */
  resolve?: string
  /** 建议刷新间隔（毫秒），宿主会限制最小值 */
  refreshMs?: number
  /** 静态数据 fallback */
  fallback?: unknown
  /** 可选单位/最大值，用于 metric/progress */
  unit?: string
  max?: number
}

/** 信息卡的一行键值；tone 仅影响强调色。 */
export interface UiInfoRow {
  label: string
  value: string | number
  hint?: string
  tone?: 'default' | 'good' | 'warn' | 'danger'
}

/** type=info 的 resolver/fallback 数据形状。 */
export interface UiInfoCardValue {
  rows: UiInfoRow[]
}

/** v0.32.0：宿主已声明的具名 UI 插槽（声明式 list slots；不是任意 Vue/React 组件注入）。 */
export const UI_SLOT_NAMES = ['overview.cards', 'overview.banners', 'overview.system', 'plugins.header'] as const
export type UiSlotName = (typeof UI_SLOT_NAMES)[number]

export interface UiSlotDefinition {
  name: UiSlotName
  title: string
  description: string
}

export const UI_SLOT_DEFINITIONS: readonly UiSlotDefinition[] = [
  { name: 'overview.cards', title: '插件卡片', description: '由通用插件贡献' },
  { name: 'overview.banners', title: '扩展提示', description: '由概览插槽贡献' },
  { name: 'overview.system', title: '电脑信息', description: '本机只读快照' },
  { name: 'plugins.header', title: '插件页扩展', description: '由插件页插槽贡献' },
]

/** 向具名 list slot 贡献一项声明式内容；order 越小越靠前。 */
export interface UiSlotContribution extends UiCardContribution {
  slot: UiSlotName
  order?: number
}

const UI_CARD_TYPES = ['metric', 'text', 'list', 'progress', 'info'] as const
const UI_SLOT_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/

/**
 * 校验并归一化一个插件提交的 slot 列表（DSH 式“声明即认领”）：
 * 未知 slot、重复 slot:id、未知渲染类型、非法 order 或标题为空会直接抛错，
 * 由插件加载器记录为该插件的失败原因，而不是静默丢弃。
 */
export function normalizeUiSlotContributions(input: unknown, pluginId: string): UiSlotContribution[] {
  if (!Array.isArray(input)) throw new Error(`插件 ${pluginId} 的 slots 必须是数组`)
  const seen = new Set<string>()
  return input.map((raw, index) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error(`插件 ${pluginId} 的 slots[${index}] 必须是对象`)
    }
    const item = raw as Record<string, unknown>
    if (typeof item.slot !== 'string' || !(UI_SLOT_NAMES as readonly string[]).includes(item.slot)) {
      throw new Error(`插件 ${pluginId} 声明了未声明的 slot：${String(item.slot)}`)
    }
    if (typeof item.id !== 'string' || !UI_SLOT_ID_RE.test(item.id)) {
      throw new Error(`插件 ${pluginId} 的 slot 贡献 id 非法：${String(item.id)}`)
    }
    const key = `${item.slot}:${item.id}`
    if (seen.has(key)) throw new Error(`插件 ${pluginId} 的 slot 贡献重复：${key}`)
    seen.add(key)
    if (typeof item.title !== 'string' || !item.title.trim()) {
      throw new Error(`插件 ${pluginId} 的 slot 贡献 ${key} 缺少 title`)
    }
    if (typeof item.type !== 'string' || !(UI_CARD_TYPES as readonly string[]).includes(item.type)) {
      throw new Error(`插件 ${pluginId} 的 slot 贡献 ${key} 渲染类型非法：${String(item.type)}`)
    }
    if (item.order !== undefined && (typeof item.order !== 'number' || !Number.isInteger(item.order) || item.order < -1000 || item.order > 1000)) {
      throw new Error(`插件 ${pluginId} 的 slot 贡献 ${key} order 必须是 -1000..1000 的整数`)
    }
    return {
      ...(item as unknown as UiSlotContribution),
      slot: item.slot as UiSlotName,
      id: item.id,
      title: item.title.trim(),
    }
  })
}

/** 插件页面：声明式或 iframe 沙箱 */
export interface UiPageContribution {
  id: string
  title: string
  /** 可选：宿主侧边栏「插件页面」分组图标（puzzle/home/broom/flask/sparkles/clock/gear/scan，默认 puzzle） */
  icon?: string
  /** 可选：宿主侧边栏「插件页面」分组排序权重（整数 -1000..1000，较小者靠前；默认 0） */
  order?: number
  /** declarative=宿主固定组件；iframe=插件资源页面 */
  mode: 'declarative' | 'iframe'
  /** iframe 模式下由宿主从插件目录安全解析的入口文件（预留） */
  entry?: string
  /**
   * iframe 模式的自包含 HTML。宿主用 sandbox="allow-scripts" 的 data URL 加载，
   * 不注入主渲染进程；页内脚本通过 postMessage 与宿主通信。
   */
  html?: string
}

export interface UiStatusItemContribution {
  id: string
  label: string
  resolve?: string
  tone?: 'neutral' | 'success' | 'warning' | 'danger'
}

export interface UiCommandContribution {
  id: string
  title: string
  /** 插件自定义 RPC 方法名（宿主校验白名单/参数） */
  rpc?: string
}

/** 一个插件贡献的 UI 集合 */
export interface PluginUiContributions {
  overviewCards?: UiCardContribution[]
  /** v0.32.0：向宿主具名 list slot 贡献声明式卡片（见 UI_SLOT_DEFINITIONS） */
  slots?: UiSlotContribution[]
  pages?: UiPageContribution[]
  statusItems?: UiStatusItemContribution[]
  commands?: UiCommandContribution[]
}

/** UI 服务中登记的贡献（带来源插件） */
export interface UiContributionEntry {
  pluginId: string
  pluginName: string
  kind: PluginKind
  contributions: PluginUiContributions
}

/** 插件数据解析函数：返回声明式 UI 需要的数据 */
export type UiResolveHandler = (params?: Record<string, unknown>) => unknown | Promise<unknown>

/** 由内核提供的 ctx.ui 服务 */
export interface UiContributionApi {
  /** 注册本插件的 UI 贡献；返回注销函数（建议放在 ctx.effect 中） */
  register(pluginId: string, contributions: PluginUiContributions, kind?: PluginKind): () => void
  /** 注册一个数据解析函数，供声明式卡片/状态项使用 */
  resolve(pluginId: string, id: string, handler: UiResolveHandler): () => void
  /** 注册一个命令处理函数（对应 contributes.commands） */
  command(pluginId: string, id: string, handler: UiResolveHandler): () => void
  /** 执行插件命令（供宿主 RPC 调用） */
  runCommand(pluginId: string, id: string, params?: Record<string, unknown>): Promise<unknown>
  /** 列出全部贡献 */
  list(): UiContributionEntry[]
  /** 读取一个 resolve 的数据（供宿主 RPC 调用） */
  resolveValue(pluginId: string, id: string, params?: Record<string, unknown>): Promise<unknown>
  /** 清空某个插件的贡献（禁用/卸载时调用） */
  clear(pluginId: string): void
  /** 主动推送 UI 事件（active 插件用它通知界面刷新） */
  emit(pluginId: string, event: string, payload?: unknown): void
  /** 主动弹通知（宿主负责限频/展示） */
  notify(
    pluginId: string,
    notification: { title: string; message?: string; level?: 'info' | 'success' | 'warning' | 'error' },
  ): void
}

/** 客户端收到的插件 UI 事件 */
export interface PluginUiEvent {
  pluginId: string
  event: string
  payload?: unknown
  at: number
}

/** 客户端收到的插件通知 */
export interface PluginNotifyEvent {
  pluginId: string
  title: string
  message?: string
  level: 'info' | 'success' | 'warning' | 'error'
  at: number
}

export interface PluginWindowOptions {
  /** 插件内唯一窗口 id */
  id: string
  /** 自包含 HTML；脚本在隔离的 BrowserWindow 中运行 */
  html: string
  title?: string
  width?: number
  height?: number
  x?: number
  y?: number
  transparent?: boolean
  alwaysOnTop?: boolean
  resizable?: boolean
  skipTaskbar?: boolean
  /** 鼠标穿透（桌宠/悬浮球常用） */
  clickThrough?: boolean
}

export interface PluginTrayItem {
  id: string
  label: string
}

export interface PluginTrayOptions {
  tooltip?: string
  /** data:image/png;base64,...；不传则使用空图标 */
  iconDataUrl?: string
  items: PluginTrayItem[]
  onSelect?: (itemId: string) => void
}

/** 宿主窗口能力：浏览器壳不可用；Electron 壳提供 BrowserWindow/Tray */
export interface PluginWindowApi {
  readonly available: boolean
  open(pluginId: string, options: PluginWindowOptions): Promise<{ id: string }>
  close(pluginId: string, windowId: string): void
  closeAll(pluginId: string): void
  createTray(pluginId: string, options: PluginTrayOptions): () => void
}

declare module 'cordis' {
  interface Events {
    'plugin/ui-event'(event: PluginUiEvent): void
    'plugin/notify'(event: PluginNotifyEvent): void
  }
}
