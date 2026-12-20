/**
 * 读取 v2 插件包的展示元信息：locale/<lang>.json 的 meta + 包内 Markdown detail。
 *
 * 所有文件读取都在包内 realpath 约束下进行；错误只形成展示诊断，不阻塞插件加载。
 */
import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  PLUGIN_DETAIL_FILE_MAX_BYTES,
  PLUGIN_DISPLAY_DEFAULT_LOCALE,
  PLUGIN_LOCALE_FILES_MAX,
  PLUGIN_LOCALE_FILE_MAX_BYTES,
  isSafeRelativePath,
  normalizeLanguageTag,
  pickPluginLocale,
  validatePluginLocaleMeta,
  type PluginDetailDocument,
  type PluginDisplayInfo,
  type PluginDisplayIssue,
  type PluginLocaleMeta,
  type PluginManifest,
} from '@cordclean/shared'

const DETAIL_EXT_RE = /\.(md|markdown)$/i

async function readFileInside(packageReal: string, relative: string, maxBytes: number): Promise<
  { file: string; size: number } | { error: string; code: string }
> {
  if (!isSafeRelativePath(relative)) return { error: '路径不是包内合法相对路径', code: 'invalid-path' }
  const candidate = path.resolve(packageReal, relative)
  const prefix = packageReal.endsWith(path.sep) ? packageReal : packageReal + path.sep
  if (candidate !== packageReal && !candidate.startsWith(prefix)) {
    return { error: '路径越出插件包目录', code: 'path-escape' }
  }
  let real: string
  try {
    real = await realpath(candidate)
  } catch {
    return { error: '文件不存在', code: 'missing-file' }
  }
  if (real !== packageReal && !real.startsWith(prefix)) {
    return { error: '路径经符号链接越出插件包目录', code: 'path-escape' }
  }
  let info
  try {
    info = await stat(real)
  } catch {
    return { error: '无法读取文件状态', code: 'missing-file' }
  }
  if (!info.isFile()) return { error: '路径不是普通文件', code: 'not-a-file' }
  if (info.size > maxBytes) {
    return { error: `文件超过 ${maxBytes} 字节上限`, code: 'too-large' }
  }
  return { file: real, size: info.size }
}

/**
 * 读取一个插件包的展示元信息（不激活/不执行插件代码）。
 * @param packageDir 包目录
 * @param manifest 已通过校验的清单
 * @param options 界面语言、图标 data URL
 */
export async function readPluginDisplayMeta(
  packageDir: string,
  manifest: Pick<PluginManifest, 'name' | 'description' | 'locale' | 'detail'>,
  options: { language?: string; iconDataUrl?: string } = {},
): Promise<PluginDisplayInfo> {
  const issues: PluginDisplayIssue[] = []
  const packageReal = await realpath(packageDir).catch(() => packageDir)
  const requested = options.language ?? PLUGIN_DISPLAY_DEFAULT_LOCALE
  const defaultLocale = normalizeLanguageTag(manifest.locale)
  const locales: Record<string, PluginLocaleMeta> = {}

  let entries: Array<{ name: string; isFile(): boolean }> = []
  try {
    entries = await readdir(path.join(packageReal, 'locale'), { withFileTypes: true })
  } catch {
    // locale/ 是可选目录：不存在时使用 manifest 文字回退，不产生诊断。
  }
  const files = entries
    .filter((entry) => entry.isFile() && /\.json$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name))
  if (files.length > PLUGIN_LOCALE_FILES_MAX) {
    issues.push({
      code: 'plugin-locale-too-many',
      message: `locale 文件超过 ${PLUGIN_LOCALE_FILES_MAX} 个，仅读取前 ${PLUGIN_LOCALE_FILES_MAX} 个`,
    })
  }

  for (const entry of files.slice(0, PLUGIN_LOCALE_FILES_MAX)) {
    const tag = normalizeLanguageTag(entry.name.replace(/\.json$/i, ''))
    if (!tag) {
      issues.push({ code: 'plugin-locale-invalid-name', message: `locale/${entry.name} 不是合法的语言文件名` })
      continue
    }
    if (Object.prototype.hasOwnProperty.call(locales, tag)) {
      issues.push({ code: 'plugin-locale-duplicate', message: `locale 语言重复：${tag}` })
      continue
    }
    const file = path.join(packageReal, 'locale', entry.name)
    try {
      const info = await stat(file)
      if (info.size > PLUGIN_LOCALE_FILE_MAX_BYTES) {
        issues.push({ code: 'plugin-locale-too-large', message: `locale/${entry.name} 超过 ${PLUGIN_LOCALE_FILE_MAX_BYTES} 字节上限` })
        continue
      }
      const parsed: unknown = JSON.parse(await readFile(file, 'utf8'))
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed) || !('meta' in parsed)) {
        issues.push({ code: 'plugin-locale-meta-missing', message: `locale/${entry.name} 缺少 meta 对象` })
        continue
      }
      const validated = validatePluginLocaleMeta((parsed as { meta?: unknown }).meta)
      for (const problem of validated.issues) {
        issues.push({ code: problem.code, message: `locale/${entry.name}：${problem.message}` })
      }
      const meta = validated.meta
      if (meta.detail && (!isSafeRelativePath(meta.detail) || !DETAIL_EXT_RE.test(meta.detail))) {
        issues.push({
          code: 'plugin-detail-invalid-path',
          message: `locale/${entry.name}：meta.detail 必须是包内 .md/.markdown 相对路径（已忽略该字段）`,
        })
        delete meta.detail
      }
      locales[tag] = meta
    } catch (error) {
      const message = error instanceof SyntaxError ? '不是合法 JSON' : (error as Error).message
      issues.push({ code: 'plugin-locale-invalid-json', message: `locale/${entry.name} ${message}` })
    }
  }

  const picked = pickPluginLocale(locales, requested, defaultLocale)
  const locale = picked?.key ?? defaultLocale ?? normalizeLanguageTag(requested) ?? PLUGIN_DISPLAY_DEFAULT_LOCALE
  const meta = picked?.meta ?? {}
  let detail: PluginDetailDocument | undefined
  const detailPath = meta.detail ?? manifest.detail

  if (detailPath) {
    if (!isSafeRelativePath(detailPath) || !DETAIL_EXT_RE.test(detailPath)) {
      issues.push({ code: 'plugin-detail-invalid-path', message: `detail 路径无效：${detailPath}` })
    } else {
      const resolved = await readFileInside(packageReal, detailPath, PLUGIN_DETAIL_FILE_MAX_BYTES)
      if ('error' in resolved) {
        issues.push({
          code: resolved.code === 'too-large' ? 'plugin-detail-too-large' : 'plugin-detail-unavailable',
          message: `detail 文档不可用（${detailPath}）：${resolved.error}`,
        })
      } else {
        try {
          detail = { language: locale, source: detailPath, content: await readFile(resolved.file, 'utf8') }
        } catch (error) {
          issues.push({ code: 'plugin-detail-unavailable', message: `无法读取 detail（${detailPath}）：${(error as Error).message}` })
        }
      }
    }
  }

  return {
    locale,
    availableLocales: Object.keys(locales).sort(),
    title: meta.title ?? manifest.name,
    description: meta.description ?? manifest.description ?? '',
    ...(options.iconDataUrl ? { iconDataUrl: options.iconDataUrl } : {}),
    ...(detail ? { detail } : {}),
    diagnostics: issues,
  }
}
