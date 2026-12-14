import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
// Git 在 Windows 检出可能给文本带上 CRLF；manifest 的正则按 \n 写，先归一再判定。
const read = (file) => readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')
const manifest = read('packages/core/src/manifest.ts')
const errors = []
const warnings = []
const entries = [...manifest.matchAll(/^  \{\n([\s\S]*?)^  \},?$/gm)].map((match) => match[1])
const declared = new Map()
for (const block of entries) {
  const id = block.match(/\bid:\s*'([^']+)'/)?.[1]
  const version = block.match(/\bversion:\s*'([^']+)'/)?.[1]
  if (!id) continue
  if (declared.has(id)) errors.push(`manifest contains duplicate plugin id: ${id}`)
  declared.set(id, version ?? '')
}
const pluginDirs = readdirSync(path.join(root, 'packages/plugins'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
for (const id of pluginDirs) {
  const packageJson = JSON.parse(read(`packages/plugins/${id}/package.json`))
  const runtime = read(`packages/plugins/${id}/src/index.ts`).match(/\bversion:\s*'([^']+)'/)?.[1]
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

for (const warning of warnings) console.warn(`WARN ${warning}`)
for (const error of errors) console.error(`FAIL ${error}`)
if (errors.length) process.exitCode = 1
else console.log(`product baseline: ${pluginDirs.length} plugin packages, manifest versions and runtime versions consistent`)
