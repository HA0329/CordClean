/**
 * v0.23.0：B 类 trusted privileged worker 迁移 + C 类 trusted-core 进程内收口。
 * - B: recycle/startup/registry/leftovers 具备 custom clean，经宿主受控 clean 桥 + deleteInternal 代理；
 * - C: rule-pack/scheduler/ai/ai-workshop 也已在 v0.26.0 迁为可信内置 worker（见 builtin-c-workers.test.ts）。
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import { NativeWorkerProxy } from '../packages/core/src/domains/kernel/native-worker-proxy.ts'
import { callRegistryBroker } from '../packages/core/src/domains/kernel/registry-broker.ts'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-builtin-b-workers-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const B_PLUGINS = ['recycle', 'startup', 'registry', 'leftovers'] as const

describe('可信内置 B 类 privileged worker（C 类迁移见 builtin-c-workers）', () => {
  it('清单/产物：12 个可信内置 worker（A4+B4+C4）+ 1 个 in-process 电脑信息，B 显式 workerCustomClean；无 trusted-core 残留', () => {
    const manifest = readFileSync(path.join(process.cwd(), 'packages/core/src/manifest.ts'), 'utf8')
    expect((manifest.match(/runtime: 'worker'/g) ?? []).length).toBe(12)
    expect((manifest.match(/workerKind: 'cleaner'/g) ?? []).length).toBe(12)
    expect((manifest.match(/workerCustomClean: true/g) ?? []).length).toBe(4)
    expect((manifest.match(/workerRegistryBroker: true/g) ?? []).length).toBe(3)
    expect((manifest.match(/runtime: 'in-process'/g) ?? []).length).toBe(1)
    expect(manifest).toContain("id: 'system-info'")
    expect((manifest.match(/trustTier: 'trusted-core'/g) ?? []).length).toBe(0)
    for (const id of B_PLUGINS) {
      expect(existsSync(path.join(process.cwd(), 'builtin-workers', `${id}.mjs`)), id).toBe(true)
      expect(manifest).toContain(`workerEntry: 'builtin-workers/${id}.mjs',`)
    }
  })

  it('B 类默认启用后均为 active + worker，任务 id 不变；禁用后任务与清理器记录回收', async () => {
    const app = await createApp({ dataDir: path.join(root, 'data-lifecycle'), logger: false })
    try {
      for (const id of B_PLUGINS) {
        const plugin = app.ctx.plugins.list().find((item) => item.id === id)!
        expect(plugin.source).toBe('builtin')
        expect(plugin.runtime).toBe('worker')
        expect(plugin.status).toBe('active')
        expect(plugin.tasks.map((task) => task.id)).toEqual([id])
        expect(plugin.manifest).toBeUndefined()
        expect(app.ctx.cleaner.list().some((task) => task.id === id)).toBe(true)
      }
      // 配置默认值来自原 Schemastery Config（worker resolveConfig 支持标准 schema）
      expect(await app.ctx.plugins.defaults('recycle')).toMatchObject({ includeOtherUsers: false })
      await app.ctx.plugins.disable('recycle')
      expect(app.ctx.plugins.list().find((item) => item.id === 'recycle')?.tasks).toEqual([])
      expect(app.ctx.cleaner.list().some((task) => task.id === 'recycle')).toBe(false)
      await app.ctx.plugins.enable('recycle')
      expect(app.ctx.plugins.list().find((item) => item.id === 'recycle')?.status).toBe('active')
      expect(app.ctx.plugins.list().find((item) => item.id === 'recycle')?.runtime).toBe('worker')
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('宿主注册表/备份 broker：backup.ensureDir 在宿主创建目录；非法 reg 子命令/未知方法被拒绝', async () => {
    const backupDir = path.join(root, 'broker-backup', 'nested')
    expect(existsSync(backupDir)).toBe(false)
    await expect(callRegistryBroker('backup.ensureDir', [backupDir])).resolves.toBe(true)
    expect(existsSync(backupDir)).toBe(true)
    await expect(callRegistryBroker('reg', [['rm', 'HKCU\\Software\\Test'], {}])).rejects.toThrow(/不允许的 reg 子命令/)
    await expect(callRegistryBroker('powershell', [''])).rejects.toThrow(/参数 script/)
    await expect(callRegistryBroker('unknown', [])).rejects.toThrow(/不支持的方法/)
  })

  it('可信 worker custom clean 桥：allowCustomClean 才可定义 clean；deleteInternal 代理到宿主并返回 CleanItemResult', async () => {
    const modulePath = path.join(root, 'clean-probe.mjs')
    writeFileSync(
      modulePath,
      `export const name = 'clean-probe'
export const kind = 'cleaner'
export function apply(ctx) {
  ctx.effect(() => ctx.cleaner.define({
    id: 'clean-probe-task',
    name: 'clean probe',
    category: 'temp',
    risk: 'caution',
    defaultSelected: false,
    scan() {},
    async clean(items, cleanCtx) {
      const results = []
      for (const item of items) {
        if (cleanCtx.dryRun) { results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0, dryRun: true }); continue }
        const removed = await cleanCtx.deleteInternal(item.path, 'plugin-staging')
        results.push({ itemId: item.id, path: item.path, ok: removed.ok, bytes: removed.bytes, dryRun: false })
      }
      return results
    },
  }))
}
`,
      'utf8',
    )
    const calls: Array<{ method: string; args: unknown[] }> = []
    const envSnapshot: any = {
      platform: process.platform, arch: process.arch, elevated: false, username: 'tester', systemDrive: 'C:', windowsDir: 'C:\\Windows',
      programFiles: 'C:\\Program Files', programFilesX86: 'C:\\Program Files (x86)', programData: 'C:\\ProgramData', appData: path.join(root, 'roaming'),
      localAppData: path.join(root, 'local'), userProfile: path.join(root, 'home'), dataDir: path.join(root, 'data-proxy'), drives: ['C:'], vars: {},
    }
    const makeCallbacks = (): any => ({
      registerTask: () => () => {},
      registerResolver: () => () => {},
      registerCommand: () => () => {},
      emitUi: () => {},
      notifyUi: () => {},
      addRoot: () => () => {},
      systemCall: async (method: string, args: unknown[]) => {
        calls.push({ method, args })
        if (method === 'executor.deleteInternal') return { ok: true, bytes: 7 }
        throw new Error('unexpected host call ' + method)
      },
      log: () => {},
    })
    const common = { pluginId: 'clean-probe', manifestKind: 'cleaner', modulePath, config: {}, env: envSnapshot, settings: {} }
    const ctx: any = {
      signal: new AbortController().signal,
      mode: 'delete',
      logger: { debug() {}, info() {}, warn() {}, error() {} },
      env: envSnapshot,
      pathPolicy: { check: () => ({ allowed: true }), isProtected: () => false, containsProtected: () => false, rootOf: () => undefined },
      throwIfAborted() {},
    }
    const trusted = await NativeWorkerProxy.create({ ...common, callbacks: makeCallbacks(), allowCustomClean: true })
    try {
      expect(trusted.proxy.meta?.defaults).toBeDefined()
      const dry = await trusted.proxy.clean('clean-probe-task', [{ id: 'i1', path: 'C:/fixture/a.txt', size: 7 }] as any, { ...ctx, dryRun: true })
      expect(dry).toEqual([{ itemId: 'i1', path: 'C:/fixture/a.txt', ok: true, bytes: 0, dryRun: true }])
      expect(calls).toHaveLength(0)
      const actual = await trusted.proxy.clean('clean-probe-task', [{ id: 'i2', path: 'C:/fixture/b.txt', size: 7 }] as any, { ...ctx, dryRun: false })
      expect(actual).toEqual([{ itemId: 'i2', path: 'C:/fixture/b.txt', ok: true, bytes: 7, dryRun: false }])
      expect(calls).toEqual([{ method: 'executor.deleteInternal', args: ['C:/fixture/b.txt', 'plugin-staging'] }])
    } finally {
      await trusted.proxy.dispose()
    }
    // 外部/未授权 worker 仍然不能定义自定义 clean
    await expect(NativeWorkerProxy.create({ ...common, callbacks: makeCallbacks(), allowCustomClean: false })).rejects.toThrow(/自定义 clean|不支持自定义 clean/)
  }, 30_000)
})
