#!/usr/bin/env tsx
/**
 * 插件包本地测试 CLI：
 *   pnpm plugin:test <插件包目录> [更多目录...] [--json] [--no-stage]
 */
import { formatPluginTestkitReport, runPluginTestkit } from './plugin-testkit.ts'

const rawArgs = process.argv.slice(2)
const json = rawArgs.includes('--json')
const stage = !rawArgs.includes('--no-stage')
const dirs = rawArgs.filter((arg) => !arg.startsWith('--'))

if (!dirs.length) {
  console.error('用法：pnpm plugin:test <插件包目录> [更多目录...] [--json] [--no-stage]')
  process.exit(2)
}

let allOk = true
const reports = []
for (const dir of dirs) {
  const report = await runPluginTestkit(dir, { stage })
  reports.push(report)
  allOk &&= report.ok
  if (!json) console.log(formatPluginTestkitReport(report))
}
if (json) console.log(JSON.stringify(dirs.length === 1 ? reports[0] : reports, null, 2))
process.exit(allOk ? 0 : 1)
