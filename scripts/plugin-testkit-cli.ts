#!/usr/bin/env tsx
/**
 * 插件包本地测试 CLI：
 *   pnpm plugin:test <插件包目录> [更多目录...] [--json] [--no-stage] [--run]
 *
 * --run：在 Node 权限模型沙箱中真实执行插件（Plugin Test Runner），
 *        使用临时夹具目录作为假系统环境，不接触用户真实文件。
 */
import { formatPluginTestkitReport, runPluginTestkit } from './plugin-testkit.ts'
import { formatPluginRuntimeReport, runPluginRuntimeTest } from './plugin-test-runner.ts'

const rawArgs = process.argv.slice(2)
const json = rawArgs.includes('--json')
const stage = !rawArgs.includes('--no-stage')
const run = rawArgs.includes('--run')
const dirs = rawArgs.filter((arg) => !arg.startsWith('--'))

if (!dirs.length) {
  console.error('用法：pnpm plugin:test <插件包目录> [更多目录...] [--json] [--no-stage] [--run]')
  process.exit(2)
}

let allOk = true
const reports = []
for (const dir of dirs) {
  const report = await runPluginTestkit(dir, { stage })
  allOk &&= report.ok
  if (!json) console.log(formatPluginTestkitReport(report))
  if (run) {
    const runtime = await runPluginRuntimeTest(dir)
    allOk &&= runtime.ok
    if (!json) console.log(formatPluginRuntimeReport(runtime))
    reports.push({ testkit: report, runtime })
  } else {
    reports.push(report)
  }
}
if (json) console.log(JSON.stringify(dirs.length === 1 ? reports[0] : reports, null, 2))
process.exit(allOk ? 0 : 1)