import { rmSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import { createSandbox } from './helpers.ts'

const sandbox = createSandbox()
const app = await createApp({ dataDir: sandbox.dataDir, logger: false, manifest: [] as any })

afterAll(async () => {
  await app.dispose()
  rmSync(sandbox.root, { recursive: true, force: true })
})

describe('Capability Broker', () => {
  it('默认拒绝：未登记插件不授予任何能力', () => {
    expect(app.ctx.capabilities.check('external:unknown', 'system.read').allowed).toBe(false)
  })

  it('按 manifest.permissions 换算授予，永不授予 cleanup.execute', () => {
    app.ctx.capabilities.register('external:demo', {
      services: ['cleaner', 'system', 'ui'],
      fsRoots: ['C:\\Temp\\demo'],
      network: true,
      subprocess: true,
    })
    const grant = app.ctx.capabilities.grantOf('external:demo')!
    expect(grant.capabilities).toContain('cleanup.propose')
    expect(grant.capabilities).toContain('system.read')
    expect(grant.capabilities).toContain('ui.contribute')
    expect(grant.capabilities).toContain('filesystem.scan')
    expect(grant.capabilities).toContain('network.request')
    expect(grant.capabilities).toContain('process.spawn')
    expect(grant.capabilities).not.toContain('cleanup.execute')
    expect(app.ctx.capabilities.check('external:demo', 'cleanup.execute').allowed).toBe(false)
  })

  it('文件系统能力按 fsRoots 辖区强制校验', () => {
    app.ctx.capabilities.register('external:fs', {
      services: ['cleaner', 'system'],
      fsRoots: ['C:\\Temp\\demo'],
      network: false,
      subprocess: false,
    })
    expect(app.ctx.capabilities.check('external:fs', 'filesystem.scan', 'C:\\Temp\\demo\\a.log').allowed).toBe(true)
    expect(app.ctx.capabilities.check('external:fs', 'filesystem.scan', 'C:\\Temp\\demo\\..\\other\\a.log').allowed).toBe(false)
    expect(app.ctx.capabilities.check('external:fs', 'filesystem.scan', 'C:\\Windows\\System32\\a.dll').allowed).toBe(false)
    expect(app.ctx.capabilities.check('external:fs', 'filesystem.scan', 'C:\\Temp\\demo2\\a.log').allowed).toBe(false)
    expect(() => app.ctx.capabilities.assert('external:fs', 'filesystem.scan', 'D:\\data\\a.log')).toThrow(/Capability Broker 拒绝/)
  })

  it('未声明 fsRoots 时拒绝文件扫描；未声明 ui/system 时拒绝对应能力', () => {
    app.ctx.capabilities.register('external:none', { services: ['cleaner'], fsRoots: [], network: false, subprocess: false })
    expect(app.ctx.capabilities.check('external:none', 'filesystem.scan', 'C:\\Temp\\a').allowed).toBe(false)
    expect(app.ctx.capabilities.check('external:none', 'ui.contribute').allowed).toBe(false)
    expect(app.ctx.capabilities.check('external:none', 'system.read').allowed).toBe(false)
  })

  it('记录授权/拒绝审计并可按插件过滤', () => {
    app.ctx.capabilities.register('external:audit', {
      services: ['system'],
      fsRoots: ['C:\\Temp\\audit'],
      network: false,
      subprocess: false,
    })
    app.ctx.capabilities.check('external:audit', 'system.read')
    app.ctx.capabilities.check('external:audit', 'filesystem.read', 'C:\\Windows\\win.ini')
    const decisions = app.ctx.capabilities.decisions('external:audit')
    expect(decisions.some((entry) => entry.allowed)).toBe(true)
    expect(decisions.some((entry) => !entry.allowed)).toBe(true)
  })
})
