/**
 * 插件 / bundle 展示元信息契约（v0.31.0）。
 *
 * 只描述展示数据与纯解析函数，不依赖 Node/DOM：
 * - icon：data URL（由宿主安全读取后传入，不内联进宿主 DOM）；
 * - locale：BCP 47 风格语言标签 + 回退链；
 * - detail：包内 Markdown 文档（由宿主读取并限制体积/越界，界面安全渲染）。
 */

export const PLUGIN_DISPLAY_DEFAULT_LOCALE = 'zh-CN'
export const PLUGIN_DISPLAY_LOCALE_FALLBACKS = ['en-US', 'en'] as const
/** 单个 locale JSON / 详情 Markdown 的体积上限（与宿主的读取器保持一致）。 */
export const PLUGIN_LOCALE_FILE_MAX_BYTES = 64 * 1024
export const PLUGIN_DETAIL_FILE_MAX_BYTES = 256 * 1024
export const PLUGIN_LOCALE_FILES_MAX = 16

export interface PluginDisplayIssue {
  code: string
  message: string
}

export interface PluginDetailDocument {
  /** 命中的语言标签（例如 zh-CN）。 */
  language: string
  /** 包内相对路径（例如 docs/DETAIL.zh-CN.md）。 */
  source: string
  /** UTF-8 Markdown 文本；界面必须作为文本安全渲染。 */
  content: string
}

/** 可以挂在 PluginInfo / PluginBundleInfo 上的展示元信息。 */
export interface PluginDisplayInfo {
  /** 实际采用的 locale（或 manifest 的默认语言）。 */
  locale: string
  /** 包内 `locale/*.json` 中实际发现的语言（排序）。 */
  availableLocales: string[]
  /** 本地化标题；缺省时调用方回退到 manifest.name。 */
  title?: string
  /** 本地化描述；缺省时调用方回退到 manifest.description。 */
  description?: string
  /** 品牌图标 data URL（与顶层 iconDataUrl 同源）。 */
  iconDataUrl?: string
  /** 详细介绍文档（可选，缺省不显示详情入口）。 */
  detail?: PluginDetailDocument
  /** 不阻塞加载的展示元信息诊断。 */
  diagnostics: PluginDisplayIssue[]
}

/** `locale/<lang>.json` 中可识别的 meta 字段。 */
export interface PluginLocaleMeta {
  title?: string
  description?: string
  /** 相对包根目录的 Markdown 路径（存在 locale 文件里时优先于 manifest.detail）。 */
  detail?: string
}

export interface PluginBundleLocaleSource {
  title: string
  description: string
  detail?: {
    source: string
    content: string
  }
}

/** 构建期内置 bundle 的已读取源数据（由生成脚本写入，不参与运行期文件读取）。 */
export interface PluginBundleSource {
  schemaVersion: 1
  id: string
  locale: string
  iconDataUrl?: string
  pluginIds: string[]
  locales: Record<string, PluginBundleLocaleSource>
  diagnostics?: string[]
}

export interface PluginBundleInfo extends PluginDisplayInfo {
  id: string
  pluginIds: string[]
}

/** 规范化语言标签：小写语言、首字母大写 script、地区大写；不接受路径/控制字符。 */
export function normalizeLanguageTag(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const raw = value.trim().replaceAll('_', '-')
  if (!raw || !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(raw)) return undefined
  const parts = raw.split('-')
  const language = parts[0]!.toLowerCase()
  const rest = parts.slice(1).map((part) => {
    if (part.length === 2) return part.toUpperCase()
    if (part.length === 4) return part[0]!.toUpperCase() + part.slice(1).toLowerCase()
    return part.toLowerCase()
  })
  return [language, ...rest].join('-')
}

/** 请求语言的查找链：zh-Hans-CN → zh-Hans → zh，最后补英文回退。 */
export function localeCandidates(language: unknown): string[] {
  const normalized = normalizeLanguageTag(language)
  if (!normalized) return []
  const parts = normalized.split('-')
  const chain: string[] = []
  while (parts.length > 0) {
    chain.push(parts.join('-'))
    parts.pop()
  }
  for (const fallback of PLUGIN_DISPLAY_LOCALE_FALLBACKS) {
    if (!chain.includes(fallback)) chain.push(fallback)
  }
  return chain
}

/**
 * 从本地化表中选一个语言：请求链 → 默认语言链 → 英文 → 任意可用项。
 * 返回实际命中的 key（便于界面显示 locale 标签）。
 */
export function pickPluginLocale<T>(
  locales: Readonly<Record<string, T>>,
  requested?: unknown,
  defaultLocale?: unknown,
): { key: string; meta: T } | undefined {
  const keys = Object.keys(locales)
  if (keys.length === 0) return undefined
  const prefixChain = (value: unknown): string[] => {
    const normalized = normalizeLanguageTag(value)
    if (!normalized) return []
    const parts = normalized.split('-')
    const chain: string[] = []
    while (parts.length > 0) {
      chain.push(parts.join('-'))
      parts.pop()
    }
    return chain
  }
  const order: string[] = []
  const push = (values: readonly string[]): void => {
    for (const value of values) if (!order.includes(value)) order.push(value)
  }
  // 先精确匹配请求语言的各级前缀，再试 bundle 声明的默认语言，最后才是英文。
  push(prefixChain(requested))
  push(prefixChain(defaultLocale))
  push(PLUGIN_DISPLAY_LOCALE_FALLBACKS)
  for (const key of order) {
    if (Object.prototype.hasOwnProperty.call(locales, key)) return { key, meta: locales[key]! }
  }
  // locale 文件名也可能存了未规范化的变体；按大小写不敏感归一后兜底匹配。
  const folded = new Map(keys.map((key) => [key.toLowerCase(), key]))
  for (const key of order) {
    const actual = folded.get(key.toLowerCase())
    if (actual) return { key: actual, meta: locales[actual]! }
  }
  const first = keys.slice().sort()[0]!
  return { key: first, meta: locales[first]! }
}

/**
 * 校验一个 locale JSON 的 `meta` 对象。无效字段只丢失自身，不让整个插件不可用。
 */
export function validatePluginLocaleMeta(input: unknown): { meta: PluginLocaleMeta; issues: PluginDisplayIssue[] } {
  const issues: PluginDisplayIssue[] = []
  const meta: PluginLocaleMeta = {}
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    issues.push({ code: 'locale-meta-invalid', message: 'locale 文件缺少对象形式的 meta' })
    return { meta, issues }
  }
  const raw = input as Record<string, unknown>
  if (raw.title !== undefined) {
    const title = typeof raw.title === 'string' ? raw.title.trim() : ''
    if (!title || title.length > 120) {
      issues.push({ code: 'locale-title-invalid', message: 'meta.title 必须是 1..120 字符的非空字符串' })
    } else {
      meta.title = title
    }
  }
  if (raw.description !== undefined) {
    const description = typeof raw.description === 'string' ? raw.description.trim() : ''
    if (!description || description.length > 512) {
      issues.push({ code: 'locale-description-invalid', message: 'meta.description 必须是 1..512 字符的非空字符串' })
    } else {
      meta.description = description
    }
  }
  if (raw.detail !== undefined) {
    const detail = typeof raw.detail === 'string' ? raw.detail.trim() : ''
    if (!detail || detail.length > 240) {
      issues.push({ code: 'locale-detail-invalid', message: 'meta.detail 必须是非空且不超过 240 字符的字符串' })
    } else {
      meta.detail = detail
    }
  }
  return { meta, issues }
}

/** 把构建期 bundle 源数据解析为当前语言的只读展示对象。 */
export function resolvePluginBundle(
  source: PluginBundleSource,
  language: unknown = PLUGIN_DISPLAY_DEFAULT_LOCALE,
): PluginBundleInfo {
  const picked = pickPluginLocale(source.locales, language, source.locale)
  const locale = picked?.key ?? normalizeLanguageTag(source.locale) ?? PLUGIN_DISPLAY_DEFAULT_LOCALE
  const meta = picked?.meta
  return {
    id: source.id,
    pluginIds: [...source.pluginIds],
    locale,
    availableLocales: Object.keys(source.locales).sort(),
    ...(meta?.title ? { title: meta.title } : {}),
    ...(meta?.description ? { description: meta.description } : {}),
    ...(source.iconDataUrl ? { iconDataUrl: source.iconDataUrl } : {}),
    ...(meta?.detail
      ? { detail: { language: locale, source: meta.detail.source, content: meta.detail.content } }
      : {}),
    diagnostics: (source.diagnostics ?? []).map((message) => ({ code: 'bundle-diagnostic', message })),
  }
}
