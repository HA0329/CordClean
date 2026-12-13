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
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const BUILTIN_CONFIG_FILE = 'scripts/plugins/builtin-plugins.json'
export const BUILTIN_MANIFEST_FILE = 'packages/core/src/manifest.ts'
const ALLOWED_CATEGORIES = new Set(['system', 'apps', 'startup', 'disk', 'ai'])

interface BuiltinPluginSource {
  id: string
  packageName: string
  name: string
  description: string
  category: string
  defaultEnabled: boolean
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
  return text.match(/\bversion:\s*'([^']+)'/)?.[1]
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

  const content = renderBuiltinManifest(plugins)
  return { ok: errors.length === 0, errors, plugins, content }
}

/** 生成 manifest.ts 的确定性内容（LF，无时间戳）。 */
export function renderBuiltinManifest(plugins: BuiltinManifestPlugin[]): string {
  const lines = [
    '/**',
    ' * 内置插件清单（自动生成，请勿手改）。',
    ' *',
    ' * 生成源：scripts/plugins/builtin-plugins.json',
    ' * 命令：pnpm plugins:generate',
    ' * 检查：pnpm plugins:check',
    ' */',
    "import type { PluginManifestEntry } from './domains/kernel/plugins.ts'",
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
    lines.push(`    load: () => import(${tsString(plugin.packageName)}),`)
    lines.push('  },')
  }
  lines.push(']')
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
