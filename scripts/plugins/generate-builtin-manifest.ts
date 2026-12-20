/**
 * 从显式信任清单生成内置插件 manifest.ts。
 *
 * 设计边界：
 * - 这里没有“扫描 packages/plugins 后自动执行”的逻辑；脚本只生成元数据，
 *   `packages/core/src/manifest.ts` 仍然只包含 `import()` 懒加载函数。
 * - 生成源 `scripts/plugins/builtin-plugins.json` 是人工维护的信任清单；
 *   新增内置插件必须显式登记，CI 不会自动把任意目录变成内置插件。
 * - `--check` 只比较，不写文件。
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  PLUGIN_DETAIL_FILE_MAX_BYTES,
  PLUGIN_DISPLAY_DEFAULT_LOCALE,
  PLUGIN_LOCALE_FILES_MAX,
  PLUGIN_LOCALE_FILE_MAX_BYTES,
  PLUGIN_SERVICES,
  normalizeLanguageTag,
  parseBundlePatchDocument,
  resolveBundlePatchLayers,
  validatePluginBundleManifest,
  validatePluginLocaleMeta,
  type BundlePatchDocument,
  type BundlePatchEntry,
  type PluginBundleLocaleSource,
  type PluginBundleSource,
} from '@cordclean/shared'

export const BUILTIN_CONFIG_FILE = 'scripts/plugins/builtin-plugins.json'
export const BUILTIN_MANIFEST_FILE = 'packages/core/src/manifest.ts'
export const BUILTIN_BUNDLE_FILE = 'bundles/official/bundle.json'
const ALLOWED_CATEGORIES = new Set(['system', 'apps', 'startup', 'disk', 'ai'])

interface BuiltinPluginSource {
  id: string
  packageName: string
  name: string
  description: string
  category: string
  defaultEnabled: boolean
  /** v0.22.0：可信内置插件的运行方式；worker = 随应用发布的自包含 worker 入口（非 OS 沙箱） */
  runtime?: 'worker' | 'in-process'
  /** runtime=worker 时需要：相对仓库根的自包含 ESM 产物路径（builtin-workers/*.mjs） */
  workerEntry?: string
  /** runtime=worker 时需要：worker 插件 kind（MVP 仅 cleaner） */
  workerKind?: 'cleaner' | 'widget' | 'active'
  /** runtime=worker 时需要：worker 插件 inject 的宿主服务（用于 manifest 权限展示） */
  workerServices?: string[]
  /** v0.23.0：仅可信内置 B 类 privileged worker 允许 custom clean；必须显式为 true */
  workerCustomClean?: boolean
  /** v0.24.0：仅可信内置 B 类注册表/备份 worker 允许宿主 broker；必须显式为 true */
  workerRegistryBroker?: boolean
  /** v0.25.0：可信内置 C 类 worker 的显式宿主服务桥（rules/evaluator/...） */
  workerCBridge?: boolean
  /** v0.26.0：仅可信内置 AI worker 显式允许的环境凭据名（从宿主进程环境注入 worker env 快照） */
  workerSecretEnv?: string[]
  /** v0.23.0：C 类保持受信任宿主进程内（trusted-core）的显式标记 */
  trustTier?: 'trusted-core' | 'privileged'
}

interface BuiltinPluginConfig {
  schemaVersion?: number
  plugins: BuiltinPluginSource[]
}

export interface BuiltinManifestPlugin extends BuiltinPluginSource {
  version: string
  packageDir: string
}

export interface BuiltinManifestBuild {
  ok: boolean
  errors: string[]
  plugins: BuiltinManifestPlugin[]
  bundle?: PluginBundleSource
  bundlePatch?: BundlePatchDocument
  content: string
}

export interface BuiltinManifestCheck extends BuiltinManifestBuild {
  drift: boolean
}

function normalizeNewlines(value: string): string {
  return value.replace(/\r\n/g, '\n')
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T
}

function tsString(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

function runtimeVersion(file: string): string | undefined {
  const text = readFileSync(file, 'utf8')
  // 插件入口在 defineCleanerPlugin({ name, version, ... }) 中声明运行时版本。
  // 与 check-product-baseline 使用同一约定；找不到时由生成/检查失败，不静默忽略。
  return text.match(/\bversion:\s*'([^']+)'/)?.[1] ?? text.match(/export\s+const\s+version\s*=\s*'([^']+)'/)?.[1]
}

const BUNDLE_ICON_MIME: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

function bundleFile(bundleDir: string, relative: string): string | undefined {
  const root = path.resolve(bundleDir)
  const candidate = path.resolve(root, relative)
  return candidate === root || !candidate.startsWith(root + path.sep) ? undefined : candidate
}

/**
 * 读取声明式 bundle：bundle.json 提供成员/默认语言/图标/详情回退，
 * locale/*.json 提供本地化 meta。错误汇总到构建错误，缺省不写生成物。
 */
function buildBuiltinBundle(root: string, plugins: BuiltinManifestPlugin[]): { bundle?: PluginBundleSource; patch?: BundlePatchDocument; errors: string[] } {
  const errors: string[] = []
  const manifestPath = path.join(root, BUILTIN_BUNDLE_FILE)
  if (!existsSync(manifestPath)) {
    return { errors: [`缺少声明式 bundle 清单：${BUILTIN_BUNDLE_FILE}`] }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch (error) {
    return { errors: [`声明式 bundle 清单不是合法 JSON：${(error as Error).message}`] }
  }
  const validation = validatePluginBundleManifest(parsed)
  for (const error of validation.errors) errors.push(`${BUILTIN_BUNDLE_FILE}: ${error}`)
  const manifest = validation.manifest
  if (!manifest) return { errors }
  const bundleDir = path.dirname(manifestPath)
  const pluginIds = new Set(plugins.map((plugin) => plugin.id))
  for (const id of manifest.plugins) {
    if (!pluginIds.has(id)) errors.push(`${BUILTIN_BUNDLE_FILE}: 引用了未登记的内置插件 ${id}`)
  }
  if (manifest.id === 'official') {
    for (const id of pluginIds) {
      if (!manifest.plugins.includes(id)) errors.push(`${BUILTIN_BUNDLE_FILE}: 官方 bundle 缺少内置插件 ${id}`)
    }
  }

  let iconDataUrl: string | undefined
  if (manifest.icon) {
    const iconFile = bundleFile(bundleDir, manifest.icon)
    if (!iconFile) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: icon 路径越出 bundle 目录`)
    } else if (!existsSync(iconFile)) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: 找不到 icon 文件 ${manifest.icon}`)
    } else if (statSync(iconFile).size > 64 * 1024) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: icon 超过 64 KiB`)
    } else {
      const mime = BUNDLE_ICON_MIME[path.extname(iconFile).toLowerCase()]
      if (!mime) errors.push(`${BUILTIN_BUNDLE_FILE}: 不支持的 icon 类型 ${manifest.icon}`)
      else {
        const iconData = readFileSync(iconFile)
        const normalizedIcon = mime === 'image/svg+xml' ? Buffer.from(normalizeNewlines(iconData.toString('utf8')), 'utf8') : iconData
        iconDataUrl = `data:${mime};base64,${normalizedIcon.toString('base64')}`
      }
    }
  }

  const defaultLocale = manifest.locale ?? PLUGIN_DISPLAY_DEFAULT_LOCALE
  const localeDir = path.join(bundleDir, 'locale')
  let localeFiles: string[] = []
  try {
    localeFiles = readdirSync(localeDir).filter((name) => /\.json$/i.test(name)).sort()
  } catch {
    errors.push(`${BUILTIN_BUNDLE_FILE}: 缺少 locale 目录（${path.relative(root, localeDir)}）`)
  }
  if (localeFiles.length > PLUGIN_LOCALE_FILES_MAX) {
    errors.push(`${BUILTIN_BUNDLE_FILE}: locale 文件超过 ${PLUGIN_LOCALE_FILES_MAX} 个`)
  }
  const locales: Record<string, PluginBundleLocaleSource> = {}

  const readDetail = (language: string, relative: string | undefined): PluginBundleLocaleSource['detail'] => {
    if (!relative) return undefined
    const file = bundleFile(bundleDir, relative)
    if (!file || !/\.(md|markdown)$/i.test(relative)) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: ${language} 的 detail 路径无效：${relative}`)
      return undefined
    }
    if (!existsSync(file)) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: 找不到 ${language} 的 detail 文件 ${relative}`)
      return undefined
    }
    const size = statSync(file).size
    if (size > PLUGIN_DETAIL_FILE_MAX_BYTES) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: ${language} 的 detail 文件超过 ${PLUGIN_DETAIL_FILE_MAX_BYTES} 字节`)
      return undefined
    }
    return { source: relative, content: normalizeNewlines(readFileSync(file, 'utf8')) }
  }

  for (const name of localeFiles.slice(0, PLUGIN_LOCALE_FILES_MAX)) {
    const tag = normalizeLanguageTag(name.replace(/\.json$/i, ''))
    if (!tag) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: locale 文件名不是合法语言标签：${name}`)
      continue
    }
    if (Object.prototype.hasOwnProperty.call(locales, tag)) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: locale 语言重复：${tag}`)
      continue
    }
    const file = path.join(localeDir, name)
    if (statSync(file).size > PLUGIN_LOCALE_FILE_MAX_BYTES) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: locale/${name} 超过 ${PLUGIN_LOCALE_FILE_MAX_BYTES} 字节`)
      continue
    }
    let localeJson: unknown
    try {
      localeJson = JSON.parse(readFileSync(file, 'utf8'))
    } catch (error) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: locale/${name} 不是合法 JSON：${(error as Error).message}`)
      continue
    }
    if (localeJson === null || typeof localeJson !== 'object' || Array.isArray(localeJson) || !('meta' in localeJson)) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: locale/${name} 缺少 meta 对象`)
      continue
    }
    const metaValidation = validatePluginLocaleMeta((localeJson as { meta?: unknown }).meta)
    for (const issue of metaValidation.issues) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: locale/${name}: ${issue.message}`)
    }
    const meta = metaValidation.meta
    const title = meta.title ?? manifest.name ?? manifest.id
    const description = meta.description ?? manifest.description ?? ''
    if (!title) errors.push(`${BUILTIN_BUNDLE_FILE}: locale/${name} 缺少 title 且 bundle 未提供 name`)
    const detailPath = meta.detail ?? (tag === defaultLocale ? manifest.detail : undefined)
    const detail = readDetail(tag, detailPath)
    locales[tag] = {
      title,
      description,
      ...(detail ? { detail } : {}),
    }
  }
  if (Object.keys(locales).length === 0) errors.push(`${BUILTIN_BUNDLE_FILE}: 至少需要一个有效的 locale/<lang>.json`)

  let patch: BundlePatchDocument | undefined
  if (manifest.patch) {
    const patchFile = bundleFile(bundleDir, manifest.patch)
    if (!patchFile || !existsSync(patchFile)) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: 找不到 patch 文件 ${manifest.patch}`)
    } else if (statSync(patchFile).size > 128 * 1024) {
      errors.push(`${BUILTIN_BUNDLE_FILE}: patch 文件超过 128 KiB`)
    } else {
      const parsedPatch = parseBundlePatchDocument(readFileSync(patchFile, 'utf8'))
      if (!parsedPatch.ok || !parsedPatch.entries) {
        for (const issue of parsedPatch.errors) errors.push(`${BUILTIN_BUNDLE_FILE}/${manifest.patch}: ${issue}`)
      } else {
        const resolution = resolveBundlePatchLayers(
          plugins.map((plugin) => ({ id: plugin.id, packageName: plugin.packageName })),
          [parsedPatch.entries],
        )
        for (const issue of resolution.errors) errors.push(`${BUILTIN_BUNDLE_FILE}/${manifest.patch}: ${issue}`)
        const rowIds = resolution.rows.map((row) => row.id)
        for (const id of manifest.plugins) {
          if (!rowIds.includes(id)) errors.push(`${BUILTIN_BUNDLE_FILE}: patch 缺少 bundle.plugins 声明的行 ${id}`)
        }
        for (const id of rowIds) {
          if (!manifest.plugins.includes(id)) errors.push(`${BUILTIN_BUNDLE_FILE}: patch 行 ${id} 不在 bundle.plugins 声明中`)
        }
        patch = parsedPatch.entries
      }
    }
  }

  const bundle: PluginBundleSource = {
    schemaVersion: 1,
    id: manifest.id,
    locale: defaultLocale,
    ...(iconDataUrl ? { iconDataUrl } : {}),
    pluginIds: [...manifest.plugins],
    locales,
    diagnostics: [],
  }
  return { bundle, ...(patch ? { patch } : {}), errors }
}

/** 构建并校验；不写文件。 */
export function buildBuiltinManifest(root = process.cwd()): BuiltinManifestBuild {
  const errors: string[] = []
  const configFile = path.join(root, BUILTIN_CONFIG_FILE)
  if (!existsSync(configFile)) {
    return { ok: false, errors: [`缺少信任清单：${BUILTIN_CONFIG_FILE}`], plugins: [], content: '' }
  }
  const config = readJson<BuiltinPluginConfig>(configFile)
  if (config.schemaVersion !== 1) errors.push('builtin-plugins.json 的 schemaVersion 必须为 1')
  if (!Array.isArray(config.plugins)) errors.push('builtin-plugins.json 缺少 plugins 数组')

  const plugins: BuiltinManifestPlugin[] = []
  const ids = new Set<string>()
  const packageNames = new Set<string>()
  for (const item of config.plugins ?? []) {
    if (!item.id || !/^[a-z0-9][a-z0-9-]*$/.test(item.id)) {
      errors.push(`插件 id 非法：${String(item.id)}`)
      continue
    }
    if (ids.has(item.id)) errors.push(`重复插件 id：${item.id}`)
    ids.add(item.id)
    if (packageNames.has(item.packageName)) errors.push(`重复插件包名：${item.packageName}`)
    packageNames.add(item.packageName)
    if (!item.name?.trim()) errors.push(`${item.id}: name 不能为空`)
    if (!item.description?.trim()) errors.push(`${item.id}: description 不能为空`)
    if (!ALLOWED_CATEGORIES.has(item.category)) errors.push(`${item.id}: 未知 category ${String(item.category)}`)
    if (typeof item.defaultEnabled !== 'boolean') errors.push(`${item.id}: defaultEnabled 必须是布尔值`)
    if (item.runtime !== undefined) {
      if (item.runtime !== 'worker' && item.runtime !== 'in-process') {
        errors.push(`${item.id}: runtime 只能是 worker 或 in-process`)
      }
      if (item.runtime === 'worker') {
        if (typeof item.workerEntry !== 'string' || !/^builtin-workers\/[A-Za-z0-9._-]+\.mjs$/.test(item.workerEntry)) {
          errors.push(`${item.id}: runtime=worker 需要 workerEntry=builtin-workers/<name>.mjs`)
        }
        if (!item.workerKind || !['cleaner', 'widget', 'active'].includes(item.workerKind)) {
          errors.push(`${item.id}: runtime=worker 需要 workerKind ∈ cleaner/widget/active`)
        }
        if (!Array.isArray(item.workerServices) || item.workerServices.length === 0) {
          errors.push(`${item.id}: runtime=worker 需要非空 workerServices 数组`)
        } else if (item.workerServices.some((service) => typeof service !== 'string' || !(PLUGIN_SERVICES as readonly string[]).includes(service))) {
          errors.push(`${item.id}: workerServices 含未知服务`)
        }
        if (item.workerCustomClean !== undefined && typeof item.workerCustomClean !== 'boolean') {
          errors.push(`${item.id}: workerCustomClean 必须是布尔值`)
        }
        if (item.workerRegistryBroker !== undefined && typeof item.workerRegistryBroker !== 'boolean') {
          errors.push(`${item.id}: workerRegistryBroker 必须是布尔值`)
        }
        if (item.workerCBridge !== undefined && typeof item.workerCBridge !== 'boolean') {
          errors.push(`${item.id}: workerCBridge 必须是布尔值`)
        }
        if (item.workerSecretEnv !== undefined) {
          const allowedSecrets = ['DEEPSEEK_API_KEY', 'OPENAI_API_KEY', 'DASHSCOPE_API_KEY']
          if (!Array.isArray(item.workerSecretEnv) || item.workerSecretEnv.some((name) => typeof name !== 'string' || !allowedSecrets.includes(name))) {
            errors.push(`${item.id}: workerSecretEnv 只允许 ${allowedSecrets.join('/')}`)
          }
        }
        if (item.trustTier) errors.push(`${item.id}: runtime=worker 不应声明 trustTier`)
      } else if (item.workerEntry || item.workerKind || item.workerServices?.length) {
        errors.push(`${item.id}: runtime=in-process 不应声明 workerEntry/workerKind/workerServices`)
      } else if (item.workerCustomClean !== undefined) {
        errors.push(`${item.id}: runtime=in-process 不应声明 workerCustomClean`)
      } else if (item.workerRegistryBroker !== undefined) {
        errors.push(`${item.id}: runtime=in-process 不应声明 workerRegistryBroker`)
      } else if (item.workerCBridge !== undefined) {
        errors.push(`${item.id}: runtime=in-process 不应声明 workerCBridge`)
      } else if (item.workerSecretEnv !== undefined) {
        errors.push(`${item.id}: runtime=in-process 不应声明 workerSecretEnv`)
      }
      if (item.runtime === 'in-process' && item.trustTier && item.trustTier !== 'trusted-core') {
        errors.push(`${item.id}: in-process trustTier 只支持 trusted-core`)
      }
    } else if (item.workerEntry || item.workerKind || item.workerServices?.length) {
      errors.push(`${item.id}: 声明 workerEntry/workerKind/workerServices 时必须设置 runtime=worker`)
    } else if (item.workerCustomClean !== undefined) {
      errors.push(`${item.id}: 声明 workerCustomClean 时必须设置 runtime=worker`)
    } else if (item.workerRegistryBroker !== undefined) {
      errors.push(`${item.id}: 声明 workerRegistryBroker 时必须设置 runtime=worker`)
    } else if (item.workerCBridge !== undefined) {
      errors.push(`${item.id}: 声明 workerCBridge 时必须设置 runtime=worker`)
    } else if (item.workerSecretEnv !== undefined) {
      errors.push(`${item.id}: 声明 workerSecretEnv 时必须设置 runtime=worker`)
    } else if (item.trustTier) {
      errors.push(`${item.id}: 声明 trustTier 时必须设置 runtime=in-process`)
    }

    const packageDir = path.join(root, 'packages/plugins', item.id)
    const packageJsonFile = path.join(packageDir, 'package.json')
    const entryFile = path.join(packageDir, 'src/index.ts')
    if (!existsSync(packageJsonFile)) {
      errors.push(`${item.id}: 缺少 ${path.relative(root, packageJsonFile)}`)
      continue
    }
    if (!existsSync(entryFile)) {
      errors.push(`${item.id}: 缺少 ${path.relative(root, entryFile)}`)
      continue
    }
    const packageJson = readJson<{ name?: string; version?: string }>(packageJsonFile)
    if (packageJson.name !== item.packageName) {
      errors.push(`${item.id}: package.json name=${packageJson.name ?? '(missing)'}，期望 ${item.packageName}`)
    }
    if (!packageJson.version) {
      errors.push(`${item.id}: package.json 缺少 version`)
      continue
    }
    const runtime = runtimeVersion(entryFile)
    if (!runtime) {
      errors.push(`${item.id}: 入口未找到 name/version 元数据，无法校验运行时版本`)
      continue
    }
    if (runtime !== packageJson.version) {
      errors.push(`${item.id}: 运行时 version=${runtime} != package.json version=${packageJson.version}`)
    }
    plugins.push({
      ...item,
      packageDir: path.relative(root, packageDir).replace(/\\/g, '/'),
      version: packageJson.version,
    })
  }

  const pluginDirs = readdirSync(path.join(root, 'packages/plugins'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  for (const dir of pluginDirs) {
    if (!ids.has(dir)) errors.push(`插件目录未登记到信任清单：packages/plugins/${dir}`)
  }
  for (const id of ids) {
    if (!pluginDirs.includes(id)) errors.push(`信任清单中的插件没有目录：packages/plugins/${id}`)
  }

  const bundleBuild = buildBuiltinBundle(root, plugins)
  errors.push(...bundleBuild.errors)
  const content = renderBuiltinManifest(plugins, bundleBuild.bundle, bundleBuild.patch)
  return {
    ok: errors.length === 0,
    errors,
    plugins,
    ...(bundleBuild.bundle ? { bundle: bundleBuild.bundle } : {}),
    ...(bundleBuild.patch ? { bundlePatch: bundleBuild.patch } : {}),
    content,
  }
}

/** 生成 manifest.ts 的确定性内容（LF，无时间戳）。 */
export function renderBuiltinManifest(plugins: BuiltinManifestPlugin[], bundle?: PluginBundleSource, bundlePatch?: BundlePatchDocument): string {
  const lines = [
    '/**',
    ' * 内置插件清单（自动生成，请勿手改）。',
    ' *',
    ' * 生成源：scripts/plugins/builtin-plugins.json',
    ' * 命令：pnpm plugins:generate',
    ' * 检查：pnpm plugins:check',
    ' */',
    "import type { PluginManifestEntry } from './domains/kernel/plugins.ts'",
    ...(bundle ? ["import type { PluginBundleSource } from '@cordclean/shared'"] : []),
    ...(bundlePatch ? ["import type { BundlePatchEntry } from '@cordclean/shared'"] : []),
    '',
    'export const BUILTIN_MANIFEST: PluginManifestEntry[] = [',
  ]
  for (const plugin of plugins) {
    lines.push('  {')
    lines.push(`    id: ${tsString(plugin.id)},`)
    lines.push(`    name: ${tsString(plugin.name)},`)
    lines.push(`    description: ${tsString(plugin.description)},`)
    lines.push(`    category: ${tsString(plugin.category)},`)
    lines.push(`    version: ${tsString(plugin.version)},`)
    lines.push(`    defaultEnabled: ${plugin.defaultEnabled ? 'true' : 'false'},`)
    if (plugin.runtime) lines.push(`    runtime: ${tsString(plugin.runtime)},`)
    if (plugin.workerEntry) lines.push(`    workerEntry: ${tsString(plugin.workerEntry)},`)
    if (plugin.workerKind) lines.push(`    workerKind: ${tsString(plugin.workerKind)},`)
    if (plugin.workerServices?.length) lines.push(`    workerServices: [${plugin.workerServices.map(tsString).join(', ')}],`)
    if (plugin.workerCustomClean === true) lines.push('    workerCustomClean: true,')
    if (plugin.workerRegistryBroker === true) lines.push('    workerRegistryBroker: true,')
    if (plugin.workerCBridge === true) lines.push('    workerCBridge: true,')
    if (plugin.workerSecretEnv?.length) lines.push(`    workerSecretEnv: [${plugin.workerSecretEnv.map(tsString).join(', ')}],`)
    if (plugin.trustTier) lines.push(`    trustTier: ${tsString(plugin.trustTier)},`)
    lines.push(`    load: () => import(${tsString(plugin.packageName)}),`)
    lines.push('  },')
  }
  lines.push(']')
  if (bundle) {
    lines.push('')
    lines.push(`export const BUILTIN_BUNDLE: PluginBundleSource = ${JSON.stringify(bundle, null, 2)}`)
  }
  if (bundlePatch) {
    lines.push('')
    lines.push(`export const BUILTIN_BUNDLE_PATCH: BundlePatchEntry[] = ${JSON.stringify(bundlePatch, null, 2)}`)
  }
  lines.push('')
  return lines.join('\n')
}

/** 只检查生成物是否漂移，不写文件。 */
export function checkBuiltinManifest(
  root = process.cwd(),
  manifestFile = BUILTIN_MANIFEST_FILE,
): BuiltinManifestCheck {
  const build = buildBuiltinManifest(root)
  const output = path.isAbsolute(manifestFile) ? manifestFile : path.join(root, manifestFile)
  if (!existsSync(output)) {
    return { ...build, drift: true, errors: [...build.errors, `生成物缺失：${manifestFile}`] }
  }
  const actual = normalizeNewlines(readFileSync(output, 'utf8'))
  const drift = actual !== build.content
  const errors = [...build.errors]
  if (drift) errors.push(`生成物与信任清单/插件元数据不一致：${manifestFile}`)
  return { ...build, ok: build.ok && !drift, errors, drift }
}

/** 写生成物；校验失败时不写。 */
export function writeBuiltinManifest(root = process.cwd()): BuiltinManifestBuild {
  const build = buildBuiltinManifest(root)
  if (!build.ok) return build
  const output = path.join(root, BUILTIN_MANIFEST_FILE)
  writeFileSync(output, build.content, 'utf8')
  return build
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check')
  const result = check ? checkBuiltinManifest(process.cwd()) : writeBuiltinManifest(process.cwd())
  if (!result.ok) {
    console.error('内置插件清单校验失败：')
    for (const error of result.errors) console.error(`  - ${error}`)
    process.exitCode = 1
  } else {
    console.log(
      check
        ? `plugins:check 通过：${result.plugins.length} 个内置插件，版本与运行时元数据一致`
        : `plugins:generate 完成：${result.plugins.length} 个内置插件 -> ${BUILTIN_MANIFEST_FILE}`,
    )
  }
}
