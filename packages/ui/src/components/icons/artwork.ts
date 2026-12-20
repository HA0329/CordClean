/**
 * CordClean 图标图形唯一来源（16px 网格）。
 *
 * 设计参照 DSH 的产品图标规范：
 * - 极简几何线稿，默认继承 currentColor，不使用渐变/阴影/纹理；
 * - 16×16 视口，Regular 1px、Medium 1.3px，描边使用 non-scaling-stroke；
 * - 图形只保存路径；粗细微调走 `weight`，不在各调用方 CSS 里覆盖描边。
 *
 * 图标通过隐藏的 SVG symbol sprite（IconSprite）渲染，AppIcon 只引用 symbol。
 * 主题或后续扩展可以按 symbol id 替换图形，而无需改动业务组件。
 */
export const ICON_VIEW_BOX = 16
export const ICON_REGULAR_STROKE = 1
export const ICON_MEDIUM_STROKE = 1.3

export type IconWeight = 'regular' | 'medium'

/** 所有路径都在 16×16 画布内；只描边，点状细节用 `.01` 配合圆头线帽。 */
export const ICON_ARTWORK = {
  home: ['M2.25 7.75 8 2.75l5.75 5', 'M3.75 7v6.25h8.5V7', 'M6.75 13.25V9.5h2.5v3.75'],
  broom: ['M10 2.25 5.5 8.25', 'M3.5 8.75h5.5l1.5 5.5H2.25l1.25-5.5Z', 'M5.1 11.4h2.5'],
  puzzle: ['M6 3h2.35a1 1 0 0 1 0 2H9.35a1 1 0 0 1 0 2h.8v2.25a1 1 0 0 1-2 0V10H6.55a1 1 0 0 1 0 2H4.25V4a1 1 0 0 1 1-1H6Z'],
  flask: ['M5.75 2.25h4.5', 'M6.5 2.25v4L3.25 12.2a1.35 1.35 0 0 0 1.2 2.05h7.1a1.35 1.35 0 0 0 1.2-2.05L9.5 6.25v-4', 'M5 10.25h6'],
  sparkles: ['M8 1.9l1.15 3.1 3.1 1.15-3.1 1.15L8 10.4 6.85 7.3 3.75 6.15l3.1-1.15L8 1.9Z', 'M12.25 10.4l.6 1.45 1.45.6-1.45.6-.6 1.45-.6-1.45-1.45-.6 1.45-.6.6-1.45Z'],
  clock: ['M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Z', 'M8 4.8V8l2.15 1.3'],
  gear: ['M8 5.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z', 'M8 1.75v1.6', 'M8 12.65v1.6', 'M1.75 8h1.6', 'M12.65 8h1.6', 'M3.58 3.58l1.13 1.13', 'M11.29 11.29l1.13 1.13', 'M12.42 3.58l-1.13 1.13', 'M4.71 11.29l-1.13 1.13'],
  scan: ['M2.25 5.5V4A1.75 1.75 0 0 1 4 2.25h1.5', 'M10.5 2.25H12A1.75 1.75 0 0 1 13.75 4v1.5', 'M13.75 10.5V12A1.75 1.75 0 0 1 12 13.75h-1.5', 'M5.5 13.75H4A1.75 1.75 0 0 1 2.25 12v-1.5', 'M3 8h10'],
  disk: ['M2.25 3.25h11.5v3.5H2.25z', 'M2.25 9.25h11.5v3.5H2.25z', 'M4.5 5h.01', 'M4.5 11h.01', 'M9.75 5H11.5', 'M9.75 11H11.5'],
  monitor: ['M2.25 2.75h11.5v8H2.25z', 'M8 10.75v2.5', 'M5.5 13.25h5'],
  check: ['M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Z', 'M5.4 8.2l1.8 1.8 3.5-3.7'],
  shield: ['M8 2 12.5 3.75v3.65c0 3-2 5-4.5 6-2.5-1-4.5-3-4.5-6V3.75Z', 'M5.9 8l1.45 1.45 2.85-3'],
  alarm: ['M8 3.25a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z', 'M8 5.25v2.6l1.7 1.05', 'M3.75 2.75 5.1 4.1', 'M12.25 2.75 10.9 4.1'],
  bolt: ['M9.3 1.75 3.5 9h3.3l-.65 5.25L12.5 7H9.1l.2-5.25Z'],
  book: ['M3 3.25h5.5A2.25 2.25 0 0 1 10.75 5.5v8.25H5.25A2.25 2.25 0 0 1 3 11.5Z', 'M10.75 5.5h2.25v8.25h-2.25', 'M5.25 6.5h3', 'M5.25 8.75h3'],
  archive: ['M2.25 3.25h11.5v2.5H2.25z', 'M3.5 5.75v7h9v-7', 'M6.25 8.25h3.5'],
  lock: ['M3.25 7h9.5v6H3.25z', 'M5.25 7V5.25a2.75 2.75 0 0 1 5.5 0V7', 'M8 9.25v1.75'],
  folders: ['M4.25 4.25V2.75h3L8.5 4.25h4.25v7.5h-1.5', 'M1.75 5h3.75L6.75 6.75h7.5v6.5h-12.5Z'],
  toolbox: ['M2.25 5.5h11.5v7.5H2.25z', 'M5.75 5.5V3.75h4.5V5.5', 'M2.25 8.75h11.5', 'M6.5 8.75v1.5h3v-1.5'],
  health: ['M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Z', 'M8 5v6', 'M5 8h6'],
  receipt: ['M4 2.25h8v11.5l-1.85-1.25L8 13.75l-2.15-1.25L4 13.75Z', 'M6 5.25h4', 'M6 7.75h4', 'M6 10.25h2.5'],
  info: ['M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Z', 'M8 7.25v3.5', 'M8 5h.01'],
  alert: ['M7.15 2.35a1 1 0 0 1 1.7 0l5.1 9a1 1 0 0 1-.85 1.5H2.9a1 1 0 0 1-.85-1.5Z', 'M8 5.75v3.25', 'M8 11.35h.01'],
  search: ['M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z', 'M10.25 10.25 13.75 13.75'],
  image: ['M2.25 3h11.5v10H2.25z', 'M2.25 10.75l3.25-3.25 2.75 2.75 2-2 3.5 3.25', 'M10.75 5.75h.01'],
  brain: ['M8 4.25a2.1 2.1 0 0 0-3.95.85A2.1 2.1 0 0 0 2.6 8a2.15 2.15 0 0 0 1 3.65A2.2 2.2 0 0 0 8 12.75', 'M8 4.25a2.1 2.1 0 0 1 3.95.85A2.1 2.1 0 0 1 13.4 8a2.15 2.15 0 0 1-1 3.65A2.2 2.2 0 0 1 8 12.75', 'M8 4.25v8.5'],
  hourglass: ['M4 2.25h8', 'M4 13.75h8', 'M4.75 2.25c0 3.2 3.25 3.3 3.25 5.75S4.75 10.55 4.75 13.75', 'M11.25 2.25c0 3.2-3.25 3.3-3.25 5.75s3.25 2.55 3.25 5.75'],
  pin: ['M6.25 2.25h3.5l-.55 3.5 1.8 2.25H8.75v2.75L8 13.25l-.75-2.5V8H5l1.8-2.25Z'],
  folder: ['M1.75 3.25h4.25L7.4 4.75h6.85v7.75H1.75z'],
  sun: ['M8 4.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z', 'M8 1.5v1.5', 'M8 13v1.5', 'M1.5 8H3', 'M13 8h1.5', 'M3.4 3.4l1.05 1.05', 'M11.55 11.55l1.05 1.05', 'M12.6 3.4l-1.05 1.05', 'M4.45 11.55 3.4 12.6'],
  moon: ['M13.25 9.85A5.75 5.75 0 0 1 6.15 2.75a5.75 5.75 0 1 0 7.1 7.1Z'],
  power: ['M8 1.75v5.5', 'M4.4 4.35a5.25 5.25 0 1 0 7.2 0'],
  refresh: ['M3 8a5 5 0 0 1 8.55-3.55L13 6', 'M13 8a5 5 0 0 1-8.55 3.55L3 10', 'M13 2.5V6h-3.5', 'M3 13.5V10h3.5'],
  close: ['M3 3l10 10', 'M13 3 3 13'],
  stop: ['M4.25 4.25h7.5v7.5h-7.5z'],
  globe: ['M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Z', 'M2.25 8h11.5', 'M8 2.25c-3 3.2-3 8.3 0 11.5', 'M8 2.25c3 3.2 3 8.3 0 11.5'],
  apps: ['M2.5 2.5h4.1v4.1H2.5z', 'M9.4 2.5h4.1v4.1H9.4z', 'M2.5 9.4h4.1v4.1H2.5z', 'M9.4 9.4h4.1v4.1H9.4z'],
  rocket: ['M8 1.75c1.8 1.25 3.25 3.6 3.25 6.4 0 1.5-.4 2.9-1.15 4h-4.2c-.75-1.1-1.15-2.5-1.15-4 0-2.8 1.45-5.15 3.25-6.4Z', 'M8 4.5a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z', 'M4.8 7.4 2.75 9.25v2.25l2.5-1.1', 'M11.2 7.4l2.05 1.85v2.25l-2.5-1.1', 'M6.5 12.25c.4 1.3 1 2 1.5 2.75.5-.75 1.1-1.45 1.5-2.75'],
  code: ['M5.75 4.25 2.25 8l3.5 3.75', 'M10.25 4.25 13.75 8l-3.5 3.75', 'M9.25 2.25l-2.5 11.5'],
  robot: ['M3 5.25h10v7H3z', 'M8 2.25v3', 'M8 2h.01', 'M6 8h.01', 'M10 8h.01', 'M6 10.25h4'],
  package: ['M2.25 4.75 8 2l5.75 2.75v6.5L8 14l-5.75-2.75z', 'M2.25 4.75 8 7.5l5.75-2.75', 'M8 7.5V14'],
  trash: ['M2.75 4.25h10.5', 'M5.75 4.25V2.75h4.5v1.5', 'M4 4.25l.65 9h6.7l.65-9', 'M6.75 6.75v4', 'M9.25 6.75v4'],
  link: ['M6.6 6.9 4.9 8.6a2.3 2.3 0 0 0 3.25 3.25l1.7-1.7', 'M9.4 9.1l1.7-1.7a2.3 2.3 0 0 0-3.25-3.25L6.15 5.85', 'M6.5 9.5l3-3'],
  files: ['M5.75 2.25h4.1L12 4.4v7.35', 'M3.25 4h4.5L10.25 6.5v7.25H3.25z', 'M7.75 4v2.5h2.5', 'M5.25 9h2.75', 'M5.25 11h2.75'],
  duplicates: ['M5.75 3.25h6a1 1 0 0 1 1 1v6', 'M3.25 5.75a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z'],
  registry: ['M3.25 4.5a4.75 2 0 1 0 9.5 0 4.75 2 0 1 0-9.5 0Z', 'M3.25 4.5v7c0 1.1 2.13 2 4.75 2s4.75-.9 4.75-2v-7', 'M3.25 8c0 1.1 2.13 2 4.75 2s4.75-.9 4.75-2'],
  'chevron-down': ['M4.25 6.25 8 10l3.75-3.75'],
  'chevron-right': ['M6.25 4.25 10 8l-3.75 3.75'],
  minus: ['M3.25 8h9.5'],
} as const satisfies Record<string, readonly string[]>

export type IconName = keyof typeof ICON_ARTWORK

export const ICON_NAMES = Object.keys(ICON_ARTWORK) as IconName[]

export function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ICON_ARTWORK, value)
}

export function iconSymbolId(name: IconName, weight: IconWeight = 'regular'): string {
  return `cc-icon-${name}-${weight}`
}

export function iconStrokeWidth(weight: IconWeight): number {
  return weight === 'medium' ? ICON_MEDIUM_STROKE : ICON_REGULAR_STROKE
}

/** 兼容内置任务历史上用 emoji 表示图标的数据；新代码应直接使用 IconName。 */
const LEGACY_ICON_MAP: Readonly<Record<string, IconName>> = {
  '🧹': 'broom',
  '🧪': 'flask',
  '✅': 'check',
  '⏹': 'stop',
  '✨': 'sparkles',
  '⚠️': 'alert',
  '⚠': 'alert',
  '🛡️': 'shield',
  '🔍': 'search',
  '⏳': 'hourglass',
  '🧩': 'puzzle',
  '🧬': 'duplicates',
  '🔗': 'link',
  '🗑️': 'trash',
  '🗂️': 'files',
  '🗃️': 'registry',
  '📁': 'folder',
  '📦': 'package',
  '🌐': 'globe',
  '💾': 'disk',
  '💽': 'disk',
  '🛠️': 'toolbox',
  '🧰': 'toolbox',
  '🚀': 'rocket',
  '🤖': 'robot',
  '🕵️': 'shield',
  '🧠': 'brain',
  '🔒': 'lock',
  '✓': 'check',
  '✕': 'close',
  '✗': 'close',
  '!': 'alert',
  '–': 'minus',
  '—': 'minus',
}

/**
 * 把任务/插件元数据中的图标值规范为内置图标名。
 * 未知值（例如第三方插件的 emoji）回退到调用方给出的语义默认值，避免渲染立方体占位符。
 */
export function resolveIconName(value: unknown, fallback: IconName = 'broom'): IconName {
  if (isIconName(value)) return value
  if (typeof value === 'string') {
    const normalized = value.trim()
    if (isIconName(normalized)) return normalized
    if (LEGACY_ICON_MAP[normalized]) return LEGACY_ICON_MAP[normalized]
  }
  return fallback
}
