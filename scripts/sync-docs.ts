/**
 * 同步当前口径文档里的 <!--cc:token-->…<!--/cc:token--> 自动派生值。
 *
 *   pnpm docs:sync          写入当前 facts/版本到标记内部
 *   pnpm docs:sync:check    只读校验（verify:checks 使用）
 *
 * 单一来源：package.json.version + docs/project-facts.json（由 pnpm facts 从源码生成）。
 * 历史快照（release notes / verification / CHANGELOG）不参与；不要给它们加 cc 标记。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { buildDocTokens, DOC_SYNC_FILES, replaceDocMarkers, type DocFactsShape } from './doc-markers.ts'

const root = process.cwd()
const checkMode = process.argv.includes('--check')

function readJson<T>(relative: string): T {
  return JSON.parse(readFileSync(path.join(root, relative), 'utf8')) as T
}

const pkg = readJson<{ version: string }>('package.json')
if (!existsSync(path.join(root, 'docs/project-facts.json'))) {
  console.error('docs:sync 缺少 docs/project-facts.json；请先运行 pnpm facts')
  process.exit(1)
}
const facts = readJson<DocFactsShape>('docs/project-facts.json')
let tokens: Record<string, string>
try {
  tokens = buildDocTokens(pkg.version, facts)
} catch (error) {
  console.error(String((error as Error)?.message ?? error))
  process.exit(1)
}

let markerCount = 0
let changedFiles = 0
const failures: string[] = []
const seenTokens = new Set<string>()

for (const relative of DOC_SYNC_FILES) {
  const file = path.join(root, relative)
  if (!existsSync(file)) {
    failures.push(`${relative}: 文件不存在（DOC_SYNC_FILES 清单过时）`)
    continue
  }
  const original = readFileSync(file, 'utf8')
  const result = replaceDocMarkers(original, tokens)
  markerCount += result.count
  for (const name of result.used) seenTokens.add(name)
  if (result.unknown.length) failures.push(`${relative}: 未知标记 ${result.unknown.join(', ')}（请在 doc-markers.ts 补 token）`)
  if (result.text !== original) {
    changedFiles += 1
    if (checkMode) failures.push(`${relative}: 自动标记内容已过期（${result.count} 处标记；运行 pnpm docs:sync）`)
    else writeFileSync(file, result.text, 'utf8')
  }
}

if (!markerCount && !failures.length) failures.push('未找到任何 cc 标记：DOC_SYNC_FILES 可能被误清空')

if (failures.length) {
  console.error(checkMode ? 'docs:sync:check 失败：' : 'docs:sync 失败：')
  for (const failure of failures) console.error('  - ' + failure)
  process.exit(1)
}

if (checkMode) {
  console.log(`docs:sync:check 通过：${markerCount} 处标记 / ${DOC_SYNC_FILES.length} 个当前口径文档与 package.json + facts 一致`)
} else {
  console.log(
    `docs:sync 完成：${changedFiles} 个文件已更新 / ${markerCount} 处标记 / ${DOC_SYNC_FILES.length} 个当前口径文档` +
      `（version=${pkg.version}；token: ${[...seenTokens].sort().join(', ')}）`,
  )
}
