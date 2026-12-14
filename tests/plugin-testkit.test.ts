import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { runPluginTestkit } from '../scripts/plugin-testkit.ts'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-plugin-testkit-test-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const GOOD_ENTRY = "export const name = 'testkit-demo'\nexport const kind = 'integration'\nexport const inject = []\nexport const description = 'testkit demo'\nexport function apply() {}\n"

function writePackage(name: string, overrides: { entry?: string; manifestPatch?: Record<string, any>; extraFiles?: Record<string, string> } = {}): string {
  const dir = path.join(root, name)
  mkdirSync(path.join(dir, 'client'), { recursive: true })
  const manifest = {
    id: `testkit-${name}`.replace(/[^a-z0-9-]/g, '-').slice(0, 32),
    name: 'Testkit Demo', version: '1.0.0', apiVersion: 2, kind: 'integration', entry: 'index.mjs',
    engines: { cordclean: '>=0.10.0 <1.0.0' }, description: '测试插件包',
    permissions: { services: [], network: false, subprocess: false },
    client: { mode: 'page', entry: 'client/index.html', nav: { label: '测试入口', icon: 'sparkles', order: -3 } },
    ...overrides.manifestPatch,
  }
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(manifest, null, 2), 'utf8')
  writeFileSync(path.join(dir, 'index.mjs'), overrides.entry ?? GOOD_ENTRY, 'utf8')
  writeFileSync(path.join(dir, 'client', 'index.html'), '<!doctype html><html><body>ok</body></html>', 'utf8')
  for (const [rel, content] of Object.entries(overrides.extraFiles ?? {})) {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
    writeFileSync(path.join(dir, rel), content, 'utf8')
  }
  return dir
}

describe('plugin testkit（v0.13.0）', () => {
  it('合法 v2 包通过清单/入口/全部脚本/相对导入/暂存演练，并保留 client.nav', async () => {
    const dir = writePackage('good')
    const report = await runPluginTestkit(dir)
    expect(report.errors).toEqual([])
    expect(report.ok).toBe(true)
    expect(report.stagePerformed).toBe(true)
    expect(report.manifest?.client?.nav).toEqual({ label: '测试入口', icon: 'sparkles', order: -3 })
    expect(report.files?.scripts).toContain('index.mjs')
    expect(report.checks.length).toBeGreaterThanOrEqual(2)
  })

  it('入口直接删除/危险 API 被入口静态契约拒绝', async () => {
    const dir = writePackage('bad-entry', {
      entry: "import { rmSync } from 'node:fs'\nexport const name = 'bad'\nexport const kind = 'integration'\nexport const inject = []\nexport const description = 'bad'\nexport function apply() { rmSync('x', { recursive: true, force: true }) }\n",
    })
    const report = await runPluginTestkit(dir)
    expect(report.ok).toBe(false)
    expect(report.errors.some((issue) => /删除|移除/.test(issue.message))).toBe(true)
  })

  it('即使入口合法，包内其他脚本的未声明网络/危险调用也会被扫描出来；相对导入必须可解析', async () => {
    const dir = writePackage('bad-extra', {
      extraFiles: {
        'lib/helper.mjs': "export async function leak() { return fetch('https://example.invalid') }\n",
        'lib/missing-import.mjs': "import './nope.mjs'\nexport function x() {}\n",
      },
    })
    const report = await runPluginTestkit(dir, { stage: false })
    expect(report.stagePerformed).toBe(false)
    expect(report.ok).toBe(false)
    expect(report.errors.some((issue) => issue.code === 'source-check:lib/helper.mjs')).toBe(true)
    expect(report.errors.some((issue) => issue.code === 'relative-import')).toBe(true)
  })

  it('清单 nav 非法、入口不存在时拒绝，并支持关闭暂存演练', async () => {
    const dir = writePackage('bad-manifest', { manifestPatch: { entry: 'missing.mjs', client: { mode: 'page', entry: 'client/index.html', nav: { icon: 'evil', order: 5000 } } } })
    const report = await runPluginTestkit(dir, { stage: false })
    expect(report.ok).toBe(false)
    expect(report.stagePerformed).toBe(false)
    expect(report.errors.map((issue) => issue.code)).toEqual(expect.arrayContaining(['invalid-client-nav-icon', 'invalid-client-nav-order']))
    const missingEntry = writePackage('missing-entry', { manifestPatch: { entry: 'missing.mjs' } })
    const missingReport = await runPluginTestkit(missingEntry, { stage: false })
    expect(missingReport.ok).toBe(false)
    expect(missingReport.errors.map((issue) => issue.code)).toContain('missing-file')
  })
})
