/**
 * 声明式 bundle 清单（v0.31.0）。
 *
 * 一个 bundle 是用 JSON 声明的插件集合 + 展示元信息；它只引用已经登记的内置插件，
 * 不会让任意目录自动成为内置插件，也不执行清单中的任何代码。
 */
import { isSafeRelativePath } from './plugin-manifest.ts'
import { normalizeLanguageTag } from './plugin-display.ts'

export const PLUGIN_BUNDLE_MANIFEST_SCHEMA_VERSION = 1

export interface PluginBundleManifest {
  schemaVersion: 1
  id: string
  name?: string
  description?: string
  /** 相对 bundle 根目录的品牌图标（svg/png/jpg/jpeg/webp） */
  icon?: string
  /** 默认展示语言（例如 zh-CN）；翻译文件位于 locale/<lang>.json */
  locale?: string
  /** 语言无关的详情 Markdown 备用文件（相对 bundle 根目录） */
  detail?: string
  /** v0.32.0：可选的 Cordis JSON patch 文件（相对 bundle 根目录，`.json`） */
  patch?: string
  /** 声明式插件清单：引用已登记的内置插件 id */
  plugins: string[]
}

export interface PluginBundleManifestValidation {
  ok: boolean
  errors: string[]
  manifest?: PluginBundleManifest
}

const BUNDLE_ID_RE = /^(?=.{2,40}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/
const BUNDLE_KEYS = new Set(['schemaVersion', 'id', 'name', 'description', 'icon', 'locale', 'detail', 'patch', 'plugins'])

export function validatePluginBundleManifest(input: unknown): PluginBundleManifestValidation {
  const errors: string[] = []
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['bundle 清单必须是 JSON 对象'] }
  }
  const raw = input as Record<string, unknown>
  for (const key of Object.keys(raw)) {
    if (!BUNDLE_KEYS.has(key)) errors.push(`bundle 清单包含未知字段：${key}`)
  }
  if (raw.schemaVersion !== PLUGIN_BUNDLE_MANIFEST_SCHEMA_VERSION) {
    errors.push(`schemaVersion 必须为 ${PLUGIN_BUNDLE_MANIFEST_SCHEMA_VERSION}`)
  }
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!BUNDLE_ID_RE.test(id)) errors.push('id 必须是 2..40 位小写字母/数字/连字符')

  let name: string | undefined
  if (raw.name !== undefined) {
    name = typeof raw.name === 'string' ? raw.name.trim() : ''
    if (!name || name.length > 64) errors.push('name 必须是非空且不超过 64 字符的字符串')
  }
  let description: string | undefined
  if (raw.description !== undefined) {
    description = typeof raw.description === 'string' ? raw.description.trim() : ''
    if (!description || description.length > 512) errors.push('description 必须是非空且不超过 512 字符的字符串')
  }
  let icon: string | undefined
  if (raw.icon !== undefined) {
    if (typeof raw.icon !== 'string' || !isSafeRelativePath(raw.icon)) {
      errors.push('icon 必须是 bundle 目录内相对路径')
    } else if (!/\.(svg|png|jpe?g|webp)$/i.test(raw.icon.trim())) {
      errors.push('icon 必须是 .svg/.png/.jpg/.jpeg/.webp 文件')
    } else {
      icon = raw.icon.trim()
    }
  }
  let locale: string | undefined
  if (raw.locale !== undefined) {
    locale = normalizeLanguageTag(raw.locale)
    if (!locale) errors.push('locale 必须是合法的 BCP 47 风格语言标签，例如 zh-CN / en-US')
  }
  let detail: string | undefined
  if (raw.detail !== undefined) {
    if (typeof raw.detail !== 'string' || !isSafeRelativePath(raw.detail)) {
      errors.push('detail 必须是 bundle 目录内相对路径')
    } else if (!/\.(md|markdown)$/i.test(raw.detail.trim())) {
      errors.push('detail 必须是 .md/.markdown 文件')
    } else {
      detail = raw.detail.trim()
    }
  }
  let patch: string | undefined
  if (raw.patch !== undefined) {
    if (typeof raw.patch !== 'string' || !isSafeRelativePath(raw.patch)) {
      errors.push('patch 必须是 bundle 目录内相对路径')
    } else if (!/\.json$/i.test(raw.patch.trim())) {
      errors.push('patch 必须是 .json 文件')
    } else {
      patch = raw.patch.trim()
    }
  }

  let plugins: string[] | undefined
  if (!Array.isArray(raw.plugins) || raw.plugins.length === 0) {
    errors.push('plugins 必须是非空插件 id 数组')
  } else if (raw.plugins.length > 64) {
    errors.push('plugins 最多 64 项')
  } else {
    const seen = new Set<string>()
    plugins = []
    for (const item of raw.plugins) {
      const pluginId = typeof item === 'string' ? item.trim() : ''
      if (!BUNDLE_ID_RE.test(pluginId)) errors.push(`非法插件 id：${String(item)}`)
      else if (seen.has(pluginId)) errors.push(`重复插件 id：${pluginId}`)
      else {
        seen.add(pluginId)
        plugins.push(pluginId)
      }
    }
  }

  if (errors.length > 0 || !plugins) return { ok: false, errors }
  return {
    ok: true,
    errors,
    manifest: {
      schemaVersion: 1,
      id,
      ...(name ? { name } : {}),
      ...(description ? { description } : {}),
      ...(icon ? { icon } : {}),
      ...(locale ? { locale } : {}),
      ...(detail ? { detail } : {}),
      ...(patch ? { patch } : {}),
      plugins,
    },
  }
}
