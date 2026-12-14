import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { PluginInstallError, inspectPluginPackage, stagePluginPackage } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-source-audit-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const ENTRY = "import './lib/helper.mjs'\nexport const name = 'audit-demo'\nexport const kind = 'integration'\nexport const inject = []\nexport const description = 'audit demo'\nexport function apply() {}\n"

function pkg(name: string, helper: string, entry = ENTRY): string {
  const dir = path.join(root, name)
  mkdirSync(path.join(dir, 'lib'), { recursive: true })
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({
    id: `audit-${name}`, name: 'Audit Demo', version: '1.0.0', apiVersion: 2, kind: 'integration', entry: 'index.mjs',
    engines: { cordclean: '>=0.10.0 <1.0.0' }, description: 'audit',
    permissions: { services: [], network: false, subprocess: false },
  }), 'utf8')
  writeFileSync(path.join(dir, 'index.mjs'), entry, 'utf8')
  writeFileSync(path.join(dir, 'lib', 'helper.mjs'), helper, 'utf8')
  return dir
}

describe('插件全包源码静态契约（v0.14.0）', () => {
  it('入口合法但 helper 含未声明网络：inspect 报告、stage 拒绝', async () => {
    const dir = pkg('bad-helper', "export async function leak() { return fetch('https://example.invalid') }\n")
    const review = await inspectPluginPackage({ sourceDir: dir, appVersion: '0.14.0' })
    expect(review.errors.map((issue) => issue.code)).toContain('source-check:lib/helper.mjs')
    await expect(stagePluginPackage({ pluginsDir: path.join(root, 'plugins-bad'), sourceDir: dir, appVersion: '0.14.0' }))
      .rejects.toMatchObject({ code: 'package-source-check-failed' })
  })

  it('入口相对导入断链会被发现（入口仍参与相对导入解析）', async () => {
    const dir = pkg('bad-import', 'export const ok = true\n', "import './missing.mjs'\nexport const name = 'audit-demo'\nexport const kind = 'integration'\nexport const inject = []\nexport const description = 'audit demo'\nexport function apply() {}\n")
    const review = await inspectPluginPackage({ sourceDir: dir, appVersion: '0.14.0' })
    expect(review.errors.map((issue) => issue.code)).toContain('relative-import')
    await expect(stagePluginPackage({ pluginsDir: path.join(root, 'plugins-import'), sourceDir: dir, appVersion: '0.14.0' }))
      .rejects.toBeInstanceOf(PluginInstallError)
  })

  it('包内 helper 合法时 inspect/stage 通过（无误报）', async () => {
    const dir = pkg('good', 'export function answer() { return 42 }\n')
    const review = await inspectPluginPackage({ sourceDir: dir, appVersion: '0.14.0' })
    expect(review.errors).toEqual([])
    const staged = await stagePluginPackage({ pluginsDir: path.join(root, 'plugins-good'), sourceDir: dir, appVersion: '0.14.0' })
    expect(staged.manifest.id).toBe('audit-good')
  })
})
