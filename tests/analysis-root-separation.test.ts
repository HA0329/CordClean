import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import { manifestOf } from './helpers.ts'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-root-scope-'))
const apps: Awaited<ReturnType<typeof createApp>>[] = []

afterAll(async () => {
  for (const app of apps) await app.dispose().catch(() => {})
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe('分析范围与清理辖区分权（v0.8.0 D2）', () => {
  it('readOnlyRoots 只进入分析范围，不注册为可清理辖区', async () => {
    const manualRoot = path.join(root, 'manual-root')
    const readOnlyRoot = path.join(root, 'readonly-root')
    mkdirSync(manualRoot, { recursive: true })
    mkdirSync(readOnlyRoot, { recursive: true })
    const app = await createApp({
      dataDir: path.join(root, 'data'),
      logger: false,
      manifest: manifestOf([]),
      settingsOverrides: { analysis: { roots: [manualRoot], readOnlyRoots: [readOnlyRoot] } },
    })
    apps.push(app)
    expect(app.ctx.settings.get().analysis.readOnlyRoots).toEqual([readOnlyRoot])
    expect(app.ctx.pathPolicy.check(path.join(readOnlyRoot, 'a.bin')).allowed).toBe(false)
    expect(app.ctx.pathPolicy.rootOf(path.join(readOnlyRoot, 'a.bin'))).toBeUndefined()
    // 既有手动根仍按原行为可被内置分析插件声明为清理范围
    expect(app.ctx.pathPolicy.check(path.join(manualRoot, 'a.bin')).allowed).toBe(true)
    expect(app.ctx.pathPolicy.rootOf(path.join(manualRoot, 'a.bin'))).toBeTruthy()
  })

  it('缺失 readOnlyRoots 的旧配置会归一为空数组', async () => {
    mkdirSync(path.join(root, 'legacy'), { recursive: true })
    const app = await createApp({ dataDir: path.join(root, 'legacy'), logger: false, manifest: manifestOf([]) })
    apps.push(app)
    expect(app.ctx.settings.get().analysis.readOnlyRoots).toEqual([])
  })
})
