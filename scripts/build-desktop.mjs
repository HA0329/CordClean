/**
 * 桌面外壳构建脚本：用 esbuild 把主进程与 preload 各自打包成单文件。
 *
 * - main.mjs：ESM，externals 只保留 electron；
 * - preload.cjs：CJS（Electron 的 preload 仍要求 CommonJS）。
 */
import { build } from 'esbuild'
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entry = path.join(root, 'apps', 'desktop', 'src')
const outdir = path.join(root, 'apps', 'desktop', 'dist')

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  external: ['electron'],
  logLevel: 'info',
  sourcemap: false,
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
  },
}

await build({
  ...shared,
  entryPoints: [path.join(entry, 'main.ts')],
  outfile: path.join(outdir, 'main.mjs'),
  format: 'esm',
  banner: {
    js: "import { createRequire as __cc_createRequire } from 'node:module';const require = __cc_createRequire(import.meta.url);",
  },
})

await build({
  ...shared,
  entryPoints: [path.join(entry, 'preload.ts')],
  outfile: path.join(outdir, 'preload.cjs'),
  format: 'cjs',
})

// v0.21.0：AI 工坊运行时测试器子进程入口（Electron 以 ELECTRON_RUN_AS_NODE=1 或开发态 Node 运行）
await build({
  ...shared,
  entryPoints: [path.join(root, 'packages', 'host', 'src', 'workshop-runtime-child.ts')],
  outfile: path.join(outdir, 'workshop-runtime-child.mjs'),
  format: 'esm',
  banner: {
    js: "import { createRequire as __cc_createRequire } from 'node:module';const require = __cc_createRequire(import.meta.url);",
  },
})

// v0.22.0：可信内置 Worker-first 插件入口（自包含 ESM，运行时由 PluginManager 在 worker_threads 加载）。
// 桌面主进程入口位于 apps/desktop/dist/main.mjs，因此 worker 文件需放到其同级 builtin-workers/。
const builtinWorkersDir = path.join(root, 'builtin-workers')
if (existsSync(builtinWorkersDir)) {
  const targetDir = path.join(outdir, 'builtin-workers')
  mkdirSync(targetDir, { recursive: true })
  let copied = 0
  for (const file of readdirSync(builtinWorkersDir)) {
    if (!file.endsWith('.mjs')) continue
    copyFileSync(path.join(builtinWorkersDir, file), path.join(targetDir, file))
    copied += 1
  }
  if (copied > 0) console.log(`bundled builtin worker entries → ${targetDir} (${copied})`)
}

const nativeAddon = path.join(root, 'packages', 'utils', 'native', 'windows-fs', 'build', 'Release', 'cordclean_windows_fs.node')
if (process.platform === 'win32' && existsSync(nativeAddon)) {
  const nativeOut = path.join(outdir, 'native', 'windows-fs')
  mkdirSync(nativeOut, { recursive: true })
  copyFileSync(nativeAddon, path.join(nativeOut, 'cordclean_windows_fs.node'))
  console.log('bundled Windows native filesystem addon →', nativeOut)
} else if (process.platform === 'win32') {
  const staleAddon = path.join(outdir, 'native', 'windows-fs', 'cordclean_windows_fs.node')
  if (existsSync(staleAddon)) rmSync(staleAddon, { force: true })
  console.warn('Windows native filesystem addon not found; handle-delete capability will remain unavailable')
}

console.log('desktop build finished →', outdir)
