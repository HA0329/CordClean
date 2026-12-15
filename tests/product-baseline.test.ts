import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

// 通过真实 CLI 子进程测试，保证 `node scripts/check-product-baseline.mjs` 本身可用；
// 路径全部从测试文件位置推导，不写死仓库绝对路径。
const scriptPath = fileURLToPath(new URL('../scripts/check-product-baseline.mjs', import.meta.url))
const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

type Eol = '\n' | '\r\n'

interface PluginSpec {
  id: string
  packageVersion?: string
  manifestVersion?: string
  runtimeVersion?: string
  manifestEntry?: boolean
}

interface FixtureOptions {
  eol?: Eol
  plugins?: PluginSpec[]
  duplicateId?: string
  extraManifestEntry?: { id: string; version: string }
  authoring?: string
  benchmark?: string
}

const temporaryRoots: string[] = []
afterEach(() => {
  for (const dir of temporaryRoots.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const AUTHORING_OK = [
  '# 插件开发指南',
  '',
  '依赖模板：',
  '',
  '```json',
  '{ "dependencies": { "schemastery": "^3.18.0" } }',
  '```',
  '',
].join('\n')
const AUTHORING_OLD_PIN = [
  '# 插件开发指南',
  '',
  '依赖模板：',
  '',
  '```json',
  '{ "dependencies": { "schemastery": "^3.17.2" } }',
  '```',
  '',
].join('\n')
const BENCHMARK_OK = ['# 性能基准', '', '> 历史快照：2026/11/23 16:58:41；仅在发布时口径下有效。', ''].join('\n')
const BENCHMARK_WITHOUT_MARKER = ['# 性能基准', '', '> 当前口径：2026/11/23 16:58:41。', ''].join('\n')

const manifestBlock = (id: string, version: string) =>
  [
    '  {',
    `    id: '${id}',`,
    `    name: '${id}',`,
    `    version: '${version}',`,
    '    defaultEnabled: true,',
    `    load: () => import('@cordclean/plugin-${id}'),`,
    '  },',
  ].join('\n')

function manifestSource(plugins: PluginSpec[], options: FixtureOptions): string {
  const blocks = plugins
    .filter((plugin) => plugin.manifestEntry !== false)
    .map((plugin) => manifestBlock(plugin.id, plugin.manifestVersion ?? plugin.packageVersion ?? '1.0.0'))
  if (options.duplicateId) {
    const duplicated = plugins.find((plugin) => plugin.id === options.duplicateId)
    blocks.push(manifestBlock(options.duplicateId, duplicated?.manifestVersion ?? duplicated?.packageVersion ?? '1.0.0'))
  }
  if (options.extraManifestEntry) blocks.push(manifestBlock(options.extraManifestEntry.id, options.extraManifestEntry.version))
  return [
    "import type { PluginManifestEntry } from './domains/kernel/plugins.ts'",
    '',
    'export const BUILTIN_MANIFEST: PluginManifestEntry[] = [',
    ...blocks,
    ']',
    '',
  ].join('\n')
}

/** 在临时目录生成最小产品基线；eol 可把全部 fixture 文件写成 CRLF。 */
function writeFixture(options: FixtureOptions = {}): string {
  const eol = options.eol ?? '\n'
  const plugins = options.plugins ?? [
    { id: 'alpha', packageVersion: '1.0.0' },
    { id: 'beta', packageVersion: '2.0.0' },
  ]
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cc-product-baseline-'))
  temporaryRoots.push(dir)
  const write = (relative: string, content: string) => {
    const absolute = path.join(dir, relative)
    mkdirSync(path.dirname(absolute), { recursive: true })
    writeFileSync(absolute, eol === '\r\n' ? content.replace(/\r?\n/g, '\r\n') : content, 'utf8')
  }
  for (const plugin of plugins) {
    const packageVersion = plugin.packageVersion ?? '1.0.0'
    write(
      `packages/plugins/${plugin.id}/package.json`,
      `${JSON.stringify({ name: `@cordclean/plugin-${plugin.id}`, version: packageVersion }, null, 2)}\n`,
    )
    write(
      `packages/plugins/${plugin.id}/src/index.ts`,
      `export const meta = {\n  name: '@cordclean/plugin-${plugin.id}',\n  version: '${plugin.runtimeVersion ?? packageVersion}',\n}\n`,
    )
  }
  write('packages/core/src/manifest.ts', manifestSource(plugins, options))
  write('docs/plugin-authoring.md', options.authoring ?? AUTHORING_OK)
  write('docs/benchmark.md', options.benchmark ?? BENCHMARK_OK)
  return dir
}

function runCli(cwd: string) {
  const result = spawnSync(process.execPath, [scriptPath], { cwd, encoding: 'utf8' })
  if (result.error) throw result.error
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

describe('50.1 产品基线检查与 CRLF 回归', () => {
  it('LF 检出：manifest、package.json 与运行时版本一致时通过', () => {
    const dir = writeFixture()
    const result = runCli(dir)
    expect(result.status).toBe(0)
    expect(result.stderr).toBe('')
    expect(result.stdout).toContain('product baseline: 2 plugin packages, manifest versions and runtime versions consistent')
  })

  it('CRLF 检出：manifest.ts 全为 CRLF 时仍解析全部条目并通过（旧实现会全报 missing）', () => {
    const dir = writeFixture({ eol: '\r\n' })
    const manifest = readFileSync(path.join(dir, 'packages/core/src/manifest.ts'), 'utf8')
    // 确认 fixture 真的是纯 CRLF，避免测试假通过。
    expect(manifest.replace(/\r\n/g, '')).not.toContain('\n')
    expect(manifest.replace(/\r\n/g, '')).not.toContain('\r')
    expect(manifest).toContain("id: 'alpha',\r\n")
    const result = runCli(dir)
    expect(result.status).toBe(0)
    expect(result.stderr).toBe('')
    expect(result.stdout).toContain('product baseline: 2 plugin packages, manifest versions and runtime versions consistent')
  })

  it('manifest/package.json/运行时版本漂移以及缺失、多余清单项都会报 FAIL', () => {
    const dir = writeFixture({
      plugins: [
        { id: 'alpha', packageVersion: '1.0.0', manifestVersion: '1.1.0' },
        { id: 'beta', packageVersion: '2.0.0', runtimeVersion: '2.1.0' },
        { id: 'gamma', packageVersion: '3.0.0', manifestEntry: false },
      ],
      extraManifestEntry: { id: 'ghost', version: '9.9.9' },
    })
    const result = runCli(dir)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('FAIL alpha: manifest 1.1.0 != package.json 1.0.0')
    expect(result.stderr).toContain('FAIL beta: runtime 2.1.0 != package.json 2.0.0')
    expect(result.stderr).toContain('FAIL gamma: missing from core manifest')
    expect(result.stderr).toContain('FAIL ghost: manifest entry has no packages/plugins directory')
    expect(result.stdout).not.toContain('product baseline:')
  })

  it('重复插件 id 与目录/清单数量不一致都会报 FAIL', () => {
    const dir = writeFixture({ duplicateId: 'alpha', extraManifestEntry: { id: 'ghost', version: '9.9.9' } })
    const result = runCli(dir)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('FAIL manifest contains duplicate plugin id: alpha')
    expect(result.stderr).toContain('FAIL ghost: manifest entry has no packages/plugins directory')
    expect(result.stderr).toContain('FAIL plugin count mismatch: 2 package directories vs 3 manifest entries')
    expect(result.stdout).not.toContain('product baseline:')
  })

  it('authoring 模板回退到旧 schemastery 时失败，benchmark 缺历史快照标记时给 WARN', () => {
    const dir = writeFixture({ authoring: AUTHORING_OLD_PIN, benchmark: BENCHMARK_WITHOUT_MARKER })
    const result = runCli(dir)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('FAIL plugin-authoring template still pins schemastery ^3.17.2')
    expect(result.stderr).toContain('WARN benchmark.md should identify whether its measurements are historical or current')
    expect(result.stdout).not.toContain('product baseline:')
  })

  it('benchmark 缺历史快照标记只告警、不使门禁失败', () => {
    const dir = writeFixture({ benchmark: BENCHMARK_WITHOUT_MARKER })
    const result = runCli(dir)
    expect(result.status).toBe(0)
    expect(result.stderr).toContain('WARN benchmark.md should identify whether its measurements are historical or current')
    expect(result.stdout).toContain('product baseline: 2 plugin packages')
  })

  it('当前仓库工作区通过 CLI 检查（与 pnpm product:baseline:check 同口径）', () => {
    const result = runCli(repoRoot)
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('plugin packages, manifest versions and runtime versions consistent')
  })
})
