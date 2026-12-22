/**
 * 版本升级一条命令（v0.27.0 文档/工程效率反内卷）。
 *
 *   pnpm version:bump 0.27.0
 *   pnpm version:bump 0.36.2.4   # 可选第四段修订号
 *
 * 做四件事，避免每次发布手工改十几个文件：
 *   1) 更新根/workspace package.json、内核 APP_VERSION、workshop-runtime 测试里的 VERSION；
 *   2) 重新生成 facts（docs/project-facts.* + 派生 PROJECT_BASELINE）；
 *   3) 重新生成 SDK 与内置 worker 产物（版本/基线一并刷新）；
 *   4) docs:sync 更新当前口径文档的 <!--cc:version--> 等标记（计数也在同一步刷新）。
 *
 * 发布说明（release-notes）、CHANGELOG、验证记录仍由人写——它们是内容，不是可推导事实。
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const target = process.argv[2]?.trim()
if (!target || !/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(target)) {
  console.error('用法：pnpm version:bump <x.y.z | x.y.z.w>')
  process.exit(1)
}
const rootPkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
if (target === rootPkg.version) {
  console.error(`版本已经是 ${target}，无需升级`)
  process.exit(1)
}

const versionFiles = [
  'package.json',
  'apps/desktop/package.json',
  'apps/web/package.json',
  'packages/core/package.json',
  'packages/host/package.json',
  'packages/shared/package.json',
  'packages/ui/package.json',
  'packages/utils/package.json',
]
for (const relative of versionFiles) {
  const file = path.join(root, relative)
  const json = JSON.parse(readFileSync(file, 'utf8'))
  json.version = target
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n', 'utf8')
}

function replaceOne(relative, regex, replacement) {
  const file = path.join(root, relative)
  const original = readFileSync(file, 'utf8')
  if (!regex.test(original)) throw new Error(`${relative}: 未找到版本位置 ${regex}`)
  writeFileSync(file, original.replace(regex, replacement), 'utf8')
}
replaceOne('packages/core/src/kernel.ts', /export const APP_VERSION = '[^']+'/, `export const APP_VERSION = '${target}'`)
replaceOne('tests/workshop-runtime-test.test.ts', /const VERSION = '[^']+'/, `const VERSION = '${target}'`)

function run(label, args) {
  console.log(`\n[version:bump] ${label}: pnpm ${args.join(' ')}`)
  // Windows 下 .cmd 需经 cmd.exe；显式拼固定参数避免 Node 的 DEP0190（shell:true + args）警告
  const result = process.platform === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `pnpm ${args.join(' ')}`], { cwd: root, stdio: 'inherit' })
    : spawnSync('pnpm', args, { cwd: root, stdio: 'inherit' })
  if (result.status !== 0) {
    console.error(`[version:bump] 步骤失败：${label}（exit ${result.status ?? 'null'}）`)
    process.exit(result.status ?? 1)
  }
}

// 事实与派生基线必须先于 SDK / worker / 文档同步刷新
run('facts', ['facts'])
run('sdk', ['sdk:generate'])
run('builtin workers', ['plugins:generate'])
run('docs markers', ['docs:sync'])

console.log(`\nversion:bump 完成：${rootPkg.version} → ${target}`)
console.log('下一步：补 docs/release-notes-v' + target + '.md、CHANGELOG 条目，跑验证，再提交/打 tag。')
