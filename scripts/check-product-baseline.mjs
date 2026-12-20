/**
 * 产品基线一致性门禁（静态检查，不执行插件代码、不写任何文件）：
 *   1. packages/plugins/* 与 packages/core/src/manifest.ts 的插件 id 一一对应且不重复；
 *   2. manifest 版本、package.json 版本与插件入口运行时版本字面量三者一致；
 *   3. docs/plugin-authoring.md 不再固定旧版 schemastery 依赖；
 *   4. docs/benchmark.md 标明其测量结果是历史快照还是当前口径（仅告警）。
 *
 * 用法：node scripts/check-product-baseline.mjs
 *
 * 注意：Windows 检出/编辑器可能把 manifest.ts 写成 CRLF。旧实现直接用
 * `/^  \{\n...^  \},?$/gm` 匹配，CRLF 下行尾不匹配，导致 12 个插件全部被误报
 * “missing from core manifest”。这里统一先规范化换行再解析；
 * tests/product-baseline.test.ts 会用 LF/CRLF fixture 做回归。
 */
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 统一换行为 LF，避免 CRLF 检出导致按行首/行尾锚定的多行正则失配。 */
export function normalizeNewlines(text) {
  return text.replace(/\r\n?/g, '\n')
}

const MANIFEST_ENTRY_PATTERN = /^  \{\n([\s\S]*?)^  \},?$/gm

/**
 * 核对产品基线。返回错误/告警列表供 CLI 与测试复用。
 *
 * @param {string} [root] 仓库根目录，默认 process.cwd()
 * @returns {{ ok: boolean, errors: string[], warnings: string[], pluginCount: number, manifestEntryCount: number }}
 */
export function checkProductBaseline(root = process.cwd()) {
  const errors = []
  const warnings = []
  const read = (file) => normalizeNewlines(readFileSync(path.join(root, file), 'utf8'))

  const manifest = read('packages/core/src/manifest.ts')
  const entries = [...manifest.matchAll(MANIFEST_ENTRY_PATTERN)].map((match) => match[1])
  const declared = new Map()
  for (const block of entries) {
    const id = block.match(/\bid:\s*'([^']+)'/)?.[1]
    const version = block.match(/\bversion:\s*'([^']+)'/)?.[1]
    if (!id) continue
    if (declared.has(id)) errors.push(`manifest contains duplicate plugin id: ${id}`)
    declared.set(id, version ?? '')
  }

  const pluginDirs = readdirSync(path.join(root, 'packages/plugins'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  for (const id of pluginDirs) {
    const packageJson = JSON.parse(read(`packages/plugins/${id}/package.json`))
  const runtimeMatch = read(`packages/plugins/${id}/src/index.ts`).match(/\bversion:\s*'([^']+)'|export\s+const\s+version\s*=\s*'([^']+)'/)
  const runtime = runtimeMatch?.[1] ?? runtimeMatch?.[2]
    const manifestVersion = declared.get(id)
    if (!manifestVersion) errors.push(`${id}: missing from core manifest`)
    if (manifestVersion && manifestVersion !== packageJson.version) errors.push(`${id}: manifest ${manifestVersion} != package.json ${packageJson.version}`)
    if (runtime && runtime !== packageJson.version) errors.push(`${id}: runtime ${runtime} != package.json ${packageJson.version}`)
    if (!runtime) warnings.push(`${id}: runtime version literal not found; verify plugin metadata manually`)
  }
  for (const id of declared.keys()) if (!pluginDirs.includes(id)) errors.push(`${id}: manifest entry has no packages/plugins directory`)
  if (pluginDirs.length !== declared.size) errors.push(`plugin count mismatch: ${pluginDirs.length} package directories vs ${declared.size} manifest entries`)

  const authoring = read('docs/plugin-authoring.md')
  if (authoring.includes('schemastery": "^3.17.2"')) errors.push('plugin-authoring template still pins schemastery ^3.17.2')
  const benchmark = read('docs/benchmark.md')
  if (!benchmark.includes('历史快照')) warnings.push('benchmark.md should identify whether its measurements are historical or current')

  return { ok: errors.length === 0, errors, warnings, pluginCount: pluginDirs.length, manifestEntryCount: entries.length }
}

function isCliEntry() {
  const entry = process.argv[1]
  if (!entry) return false
  const invoked = path.resolve(entry)
  const current = fileURLToPath(import.meta.url)
  try {
    const invokedReal = realpathSync(invoked)
    const currentReal = realpathSync(current)
    return process.platform === 'win32' ? invokedReal.toLowerCase() === currentReal.toLowerCase() : invokedReal === currentReal
  } catch {
    return process.platform === 'win32' ? invoked.toLowerCase() === current.toLowerCase() : invoked === current
  }
}

if (isCliEntry()) {
  const result = checkProductBaseline(process.cwd())
  for (const warning of result.warnings) console.warn(`WARN ${warning}`)
  for (const error of result.errors) console.error(`FAIL ${error}`)
  if (!result.ok) process.exitCode = 1
  else console.log(`product baseline: ${result.pluginCount} plugin packages, manifest versions and runtime versions consistent`)
}
