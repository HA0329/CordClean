/** DSH 式 JSON bundle patch（v0.32.0）解析、校验与运行期用户 overlay 回归。 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import {
  parseBundlePatchDocument,
  resolveBundlePatchLayers,
  validateBundlePatchDocument,
  validatePluginBundleManifest,
  type BundlePatchDocument,
} from '@cordclean/shared'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-bundle-patch-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const trusted = [
  { id: 'alpha', packageName: '@cordclean/plugin-alpha' },
  { id: 'beta', packageName: '@cordclean/plugin-beta' },
  { id: 'gamma', packageName: '@cordclean/plugin-gamma' },
  { id: 'delta', packageName: '@cordclean/plugin-delta' },
]

const baseLayer: BundlePatchDocument = [{
  insert: [
    { id: 'alpha', name: '@cordclean/plugin-alpha' },
    { id: 'beta', name: '@cordclean/plugin-beta', disabled: true },
    { id: 'gamma', name: '@cordclean/plugin-gamma', config: { a: 1, b: 2 } },
  ],
}]

describe('bundle patch 校验与分层解析', () => {
  it('官方 bundle.json 引用 cordis.patch.json，patch 合法且成员/默认启用与内置清单一致', () => {
    const rootDir = process.cwd()
    const bundle = JSON.parse(readFileSync(path.join(rootDir, 'bundles/official/bundle.json'), 'utf8'))
    expect(validatePluginBundleManifest(bundle).ok).toBe(true)
    expect(bundle.patch).toBe('cordis.patch.json')
    const patchText = readFileSync(path.join(rootDir, 'bundles/official/cordis.patch.json'), 'utf8')
    const parsed = parseBundlePatchDocument(patchText)
    expect(parsed.ok).toBe(true)
    const builtin = JSON.parse(readFileSync(path.join(rootDir, 'scripts/plugins/builtin-plugins.json'), 'utf8'))
    const resolution = resolveBundlePatchLayers(
      builtin.plugins.map((plugin: { id: string; packageName: string }) => ({ id: plugin.id, packageName: plugin.packageName })),
      [parsed.entries!],
    )
    expect(resolution.errors).toEqual([])
    expect(resolution.rows.map((row) => row.id)).toEqual(bundle.plugins)
    expect(resolution.rows.map((row) => row.id)).toEqual(builtin.plugins.map((plugin: { id: string }) => plugin.id))
    expect(resolution.rows.filter((row) => row.disabled).map((row) => row.id)).toEqual(['scheduler', 'shortcuts', 'ai-workshop', 'ai'])
  })

  it('后层按 id 覆盖 disabled 与整块 config；未声明 config 的行保持前层 config', () => {
    const resolution = resolveBundlePatchLayers(trusted, [
      baseLayer,
      [
        { id: 'beta', disabled: false },
        { id: 'gamma', config: { b: 9 } },
      ],
      [{ id: 'alpha', config: { only: true } }],
    ])
    expect(resolution.errors).toEqual([])
    expect(resolution.rows.find((row) => row.id === 'beta')).toMatchObject({ disabled: false, name: '@cordclean/plugin-beta' })
    expect(resolution.rows.find((row) => row.id === 'gamma')?.config).toEqual({ b: 9 })
    expect(resolution.rows.find((row) => row.id === 'alpha')?.config).toEqual({ only: true })
    expect(resolution.rows.find((row) => row.id === 'alpha')?.sourceLayer).toBe(2)
  })

  it('拒绝未知受信插件、更新不存在的行、重复 insert、未知字段与 !!js 表达式', () => {
    expect(resolveBundlePatchLayers(trusted, [baseLayer, [{ id: 'delta', disabled: true }]]).errors.join('；')).toContain('不存在的行')
    expect(resolveBundlePatchLayers(trusted, [baseLayer, [{ id: 'missing', disabled: true }]]).errors.join('；')).toContain('未登记')
    expect(resolveBundlePatchLayers(trusted, [[{ insert: [{ id: 'alpha', name: '@cordclean/plugin-alpha' }] }], [{ insert: [{ id: 'alpha', name: '@cordclean/plugin-alpha' }] }]]).errors.join('；')).toContain('已存在')
    expect(resolveBundlePatchLayers(trusted, [[{ insert: [{ id: 'evil', name: 'evil' }] }]]).errors.join('；')).toContain('未登记')
    expect(resolveBundlePatchLayers(trusted, [baseLayer, [{ id: 'alpha', name: '@cordclean/plugin-beta' }]]).errors.join('；')).toContain('不一致')
    expect(validateBundlePatchDocument([{ id: 'alpha', unknown: true }]).ok).toBe(false)
    expect(validateBundlePatchDocument([{ id: 'alpha', disabled: 'yes' }]).ok).toBe(false)
    const js = validateBundlePatchDocument([{ id: 'alpha', config: { x: '!!js ctx.secret' } }])
    expect(js.ok).toBe(false)
    expect(js.errors.join('；')).toContain('!!js')
    expect(validateBundlePatchDocument({ insert: [] }).ok).toBe(false)
  })
})

describe('运行期用户 overlay：dataDir/bundle.patch.json', () => {
  it('用户层可禁用默认启用插件、覆盖 config；loadAll 生效且不写回用户设置', async () => {
    const dataDir = path.join(root, 'overlay')
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(path.join(dataDir, 'bundle.patch.json'), JSON.stringify([
      { id: 'recycle', disabled: true },
      { id: 'large-files', config: { thresholdMb: 7, limit: 12 } },
    ]), 'utf8')
    const app = await createApp({ dataDir, logger: false })
    try {
      const list = app.ctx.plugins.list()
      const recycle = list.find((plugin) => plugin.id === 'recycle')
      const largeFiles = list.find((plugin) => plugin.id === 'large-files')
      const scheduler = list.find((plugin) => plugin.id === 'scheduler')
      expect(recycle?.enabled).toBe(false)
      expect(scheduler?.enabled).toBe(false)
      expect(largeFiles?.enabled).toBe(true)
      expect(largeFiles?.config).toMatchObject({ thresholdMb: 7, limit: 12 })
      // settings 中没有被 patch 强制写入；用户后续在 UI/设置里保存的 config 仍然优先。
      expect(app.ctx.settings.get().plugins.recycle ?? undefined).toBeUndefined()
    } finally {
      await app.dispose()
    }
  })

  it('损坏/越权 overlay 不会让应用启动失败，仍按官方层默认值加载', async () => {
    const dataDir = path.join(root, 'overlay-invalid')
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(path.join(dataDir, 'bundle.patch.json'), JSON.stringify([
      { id: 'not-a-builtin', disabled: true },
      { id: 'recycle', config: { x: '!!js process.exit(1)' } },
    ]), 'utf8')
    const app = await createApp({ dataDir, logger: false })
    try {
      const recycle = app.ctx.plugins.list().find((plugin) => plugin.id === 'recycle')
      expect(recycle?.enabled).toBe(true)
    } finally {
      await app.dispose()
    }
  })
})
