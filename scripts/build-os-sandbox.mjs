/**
 * 编译 OS 级隔离生产启动器（scripts/os-sandbox/OsSandboxLauncher.cs → 原生 exe）。
 *
 *   node scripts/build-os-sandbox.mjs
 *   pnpm os-sandbox:build
 *
 * 输出 apps/desktop/dist/os-sandbox-launcher.exe；构建 build:desktop 时自动调用。
 * 仅 Windows 目标；无 csc 的环境打印警告并跳过（运行时会按策略回退 worker，见 docs/os-isolation-runtime.md）。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'scripts', 'os-sandbox', 'OsSandboxLauncher.cs')
const outdir = path.join(root, 'apps', 'desktop', 'dist')
const output = path.join(outdir, 'os-sandbox-launcher.exe')

if (process.platform !== 'win32') {
  console.log('os-sandbox: 非 Windows 平台，跳过原生启动器编译（运行时保持 worker_threads）')
  process.exit(0)
}

const candidates = [
  path.join(process.env.WINDIR ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
  path.join(process.env.WINDIR ?? 'C:\\Windows', 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
]
const csc = candidates.find((candidate) => existsSync(candidate))
if (!csc) {
  console.warn('os-sandbox: 未找到 .NET Framework csc.exe，跳过启动器编译；运行时将回退 worker_threads（CORDCLEAN_OS_SANDBOX=required 会失败）')
  process.exit(0)
}
if (!existsSync(source)) {
  console.error('os-sandbox: 缺少源码 ' + source)
  process.exit(1)
}
mkdirSync(outdir, { recursive: true })
const args = ['/nologo', '/optimize+', '/target:exe', `/out:${output}`, source]
const result = spawnSync(csc, args, { cwd: root, encoding: 'utf8', windowsHide: true })
if (result.status !== 0) {
  console.error(result.stdout || '')
  console.error(result.stderr || '')
  console.error(`os-sandbox: csc 编译失败（exit ${result.status ?? 'null'}）`)
  process.exit(1)
}
console.log(`os-sandbox: 编译完成 → ${path.relative(root, output)} (${statSync(output).size} bytes)`)
