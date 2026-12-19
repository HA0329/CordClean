/**
 * 构建可信内置插件的 Worker-first 自包含入口（v0.22.0）。
 *
 * 输入：scripts/plugins/builtin-plugins.json 中 `runtime: "worker"` 的内置插件；
 * 源入口：packages/plugins/<id>/src/worker-entry.ts；
 * 产物：schema 中声明的 `workerEntry`（当前为 builtin-workers/shortcuts.mjs）。
 *
 * 为什么提交生成物：CI 在单元测试前只构建 UI，不运行此脚本；开发/测试态默认会加载
 * 已提交的自包含 worker 入口。`--check` 由 `pnpm plugins:check` 调用，防止源码与产物漂移。
 */
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')
const config = JSON.parse(readFileSync(path.join(root, 'scripts', 'plugins', 'builtin-plugins.json'), 'utf8'))
const workers = (config.plugins ?? []).filter((plugin) => plugin.runtime === 'worker')
const allowedDir = path.join(root, 'builtin-workers')
let failures = 0

for (const plugin of workers) {
  if (!plugin.workerEntry || !/^builtin-workers\/[A-Za-z0-9._-]+\.mjs$/.test(plugin.workerEntry)) {
    console.error(`× ${plugin.id}: workerEntry 必须是 builtin-workers/<name>.mjs`)
    failures += 1
    continue
  }
  const entry = path.join(root, 'packages', 'plugins', plugin.id, 'src', 'worker-entry.ts')
  const outfile = path.join(root, plugin.workerEntry)
  if (!existsSync(entry)) {
    console.error(`× ${plugin.id}: 缺少 worker 源入口 packages/plugins/${plugin.id}/src/worker-entry.ts`)
    failures += 1
    continue
  }
  if (!outfile.startsWith(allowedDir + path.sep)) {
    console.error(`× ${plugin.id}: workerEntry 超出 builtin-workers 目录`)
    failures += 1
    continue
  }
  const result = await build({
    entryPoints: [entry],
    outfile,
    absWorkingDir: root,
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    logLevel: 'silent',
    legalComments: 'none',
    banner: {
      js: "import { createRequire as __cc_createRequire } from 'node:module';const require = __cc_createRequire(import.meta.url);",
    },
  })
  const text = result.outputFiles[0].text.replace(/\r\n/g, '\n')
  if (/from\s+['"]@cordclean\/|require\(\s*['"]@cordclean\//.test(text)) {
    console.error(`× ${plugin.id}: 产物仍引用 @cordclean/*，不是自包含 ESM`)
    failures += 1
    continue
  }
  const current = existsSync(outfile) ? readFileSync(outfile, 'utf8').replace(/\r\n/g, '\n') : ''
  if (check) {
    if (current !== text) {
      console.error(`× ${plugin.workerEntry} 与源码不一致（请运行 pnpm builtin-workers:generate）`)
      failures += 1
    } else {
      console.log(`✓ ${plugin.workerEntry} 与源码一致（${Buffer.byteLength(text, 'utf8')} bytes）`)
    }
  } else {
    mkdirSync(path.dirname(outfile), { recursive: true })
    writeFileSync(outfile, text, 'utf8')
    console.log(`builtin worker → ${path.relative(root, outfile)} (${Buffer.byteLength(text, 'utf8')} bytes)`)
  }
}

if (workers.length === 0) console.log('没有 runtime="worker" 的内置插件')
if (failures > 0) {
  console.error(`内置 worker 入口${check ? '校验' : '构建'}失败：${failures} 项`)
  process.exit(1)
}
if (!check && workers.length > 0) console.log(`内置 worker 入口构建完成：${workers.length} 个`)
