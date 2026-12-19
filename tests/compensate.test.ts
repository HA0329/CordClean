/**
 * 补偿链与执行器测试：七步链、令牌、诚实计量、回收站回落。
 */
import { existsSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import { isCleanTicket } from '@cordclean/core'
import type { CleanItem } from '@cordclean/shared'
import { createSandbox, manifestOf } from './helpers.ts'

const sandbox = createSandbox()
const apps: App[] = []

afterAll(async () => {
  for (const app of apps) await app.dispose()
  rmSync(sandbox.root, { recursive: true, force: true })
})

async function boot(name: string, overrides: Record<string, unknown> = {}): Promise<App> {
  const app = await createApp({
    dataDir: path.join(sandbox.dataDir, name),
    logger: false,
    manifest: manifestOf([]),
    settingsOverrides: overrides,
  })
  apps.push(app)
  return app
}

function makeItem(target: string, size: number, patch: Partial<CleanItem> = {}): CleanItem {
  return {
    id: `item-${Math.random().toString(36).slice(2, 8)}`,
    taskId: 'test-task',
    path: target,
    title: path.basename(target),
    kind: 'file',
    size,
    risk: 'safe',
    category: 'system',
    defaultSelected: true,
    protected: false,
    ...patch,
  }
}

/**
 * `ctx.compensate.issue()` 在对外契约里返回 any；测试在这里补一个最小结构类型，
 * 让回调参数有明确类型（纯类型标注，不改变运行时语义）。
 */
interface IssueSummary {
  ticket?: unknown
  rejections: Array<{ itemId?: string; path?: string; reason: string; message?: string }>
  stats: { aborted: boolean }
}

function file(name: string, bytes: number): string {
  const target = path.join(sandbox.root, name)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, Buffer.alloc(bytes, 7))
  return target
}

describe('补偿链七步', () => {
  it('拒绝受保护路径与相对路径', async () => {
    const app = await boot('compensate-policy')
    const result: IssueSummary = await app.ctx.compensate.issue({
      mode: 'delete',
      items: [
        makeItem('C:\\Windows\\System32\\kernel32.dll', 10),
        makeItem('relative\\path.txt', 10),
      ],
    })
    expect(result.ticket).toBeUndefined()
    expect(result.rejections.map((item) => item.reason).sort()).toEqual(['normalize', 'protected'])
  })

  it('超出预算整批中止，不做任何删除', async () => {
    const app = await boot('compensate-budget', { clean: { budget: { maxFiles: 2, maxBytes: 1024 } } })
    const target = file('budget/a.bin', 10)
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const result: IssueSummary = await app.ctx.compensate.issue({
      mode: 'delete',
      items: [makeItem(target, 10), makeItem(target, 10), makeItem(target, 10)],
    })
    expect(result.ticket).toBeUndefined()
    expect(result.stats.aborted).toBe(true)
    expect(result.rejections.every((item) => item.reason === 'budget')).toBe(true)
  })

  it('预览不一致的项被跳过；比例超阈值整批中止', async () => {
    const app = await boot('compensate-preview')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('preview/a.bin', 100)

    // 单条体积变化 → 该项被跳过，其余仍可执行
    const single = await app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(target, 999)] })
    expect(single.ticket).toBeUndefined()
    expect(single.rejections[0].reason).toBe('changed')

    // 10 项里 2 项变化 → 20% > 5%，整批中止
    const items = Array.from({ length: 10 }, (_, index) => makeItem(target, index < 2 ? 999 : 100))
    const aborted: IssueSummary = await app.ctx.compensate.issue({ mode: 'delete', items })
    expect(aborted.ticket).toBeUndefined()
    expect(aborted.stats.aborted).toBe(true)
    expect(aborted.rejections.some((item) => item.reason === 'changed-ratio')).toBe(true)

    // 每一项都是真实体积 → 通过
    const ok = await app.ctx.compensate.issue({ mode: 'delete', items: Array.from({ length: 10 }, () => makeItem(target, 100)) })
    expect(ok.ticket).toBeDefined()
    expect(isCleanTicket(ok.ticket)).toBe(true)
  })

  it('目录票据冻结逐子项授权，且签发后新增文件不进入授权清单', async () => {
    const app = await boot('compensate-directory-manifest')
    const dir = path.join(sandbox.root, 'directory-manifest')
    mkdirSync(dir, { recursive: true })
    const first = path.join(dir, 'first.tmp')
    writeFileSync(first, 'first')
    app.ctx.pathPolicy.addRoot(dir)

    const issued = await app.ctx.compensate.issue({
      mode: 'delete',
      items: [makeItem(dir, 0, { kind: 'directory' })],
    })
    expect(issued.ticket).toBeDefined()
    const ticket = issued.ticket as any
    expect(ticket.items[0].children.map((child: any) => child.path)).toContain(first)
    expect(Object.isFrozen(ticket)).toBe(true)
    expect(Object.isFrozen(ticket.items)).toBe(true)
    expect(Object.isFrozen(ticket.items[0].children)).toBe(true)

    const late = path.join(dir, 'late.tmp')
    writeFileSync(late, 'late')
    expect(ticket.items[0].children.map((child: any) => child.path)).not.toContain(late)
  })

  it('扫描后被删除的目标标记为 vanished', async () => {
    const app = await boot('compensate-vanish')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('vanished/a.bin', 10)
    rmSync(target)
    const result = await app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(target, 10)] })
    expect(result.rejections[0].reason).toBe('vanished')
    expect(result.stats.vanished).toBe(1)
  })
})

describe('执行器与诚实计量', () => {
  it('伪造令牌被拒绝', async () => {
    const app = await boot('executor-token')
    await expect(app.ctx.executor.execute({ items: [] } as any)).rejects.toThrow(/令牌/)
  })

  it('回收站：计入 recycledBytes，不计入 freedBytes', async () => {
    const app = await boot('executor-recycle')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('recycle/a.bin', 4096)
    app.ctx.recycleBin.setRunnerForTests(async (items) => ({ ok: items.map((item) => item.path), failed: [] }))

    const issued = await app.ctx.compensate.issue({ mode: 'recycle', items: [makeItem(target, 4096)] })
    const outcome = await app.ctx.executor.execute(issued.ticket)
    expect(outcome.results[0].ok).toBe(true)
    expect(outcome.recycledBytes).toBe(4096)
    expect(outcome.freedBytes).toBe(0)
    expect(existsSync(target)).toBe(true) // 假执行器不真的删
  })

  it('回收站失败项进入失败清单，不虚报释放量', async () => {
    const app = await boot('executor-recycle-fail')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('recycle-fail/a.bin', 2048)
    app.ctx.recycleBin.setRunnerForTests(async (items) => ({
      ok: [],
      failed: items.map((item) => ({ path: item.path, message: '拒绝访问' })),
    }))
    const issued = await app.ctx.compensate.issue({ mode: 'recycle', items: [makeItem(target, 2048)] })
    const outcome = await app.ctx.executor.execute(issued.ticket)
    expect(outcome.recycledBytes).toBe(0)
    expect(outcome.failed).toBe(1)
    expect(outcome.results[0].error).toContain('拒绝访问')
  })

  it('目录票据执行时只删除冻结清单，不删除签发后新增的文件', async () => {
    const app = await boot('executor-directory-manifest-race')
    const dir = path.join(sandbox.root, 'executor-directory-manifest-race')
    mkdirSync(dir, { recursive: true })
    const authorized = path.join(dir, 'authorized.tmp')
    writeFileSync(authorized, 'authorized')
    app.ctx.pathPolicy.addRoot(dir)
    const issued = await app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(dir, 0, { kind: 'directory' })] })
    expect(issued.ticket).toBeDefined()
    const ticket = issued.ticket as any
    expect(ticket.items[0].ctimeMs).toBeGreaterThan(0)
    expect(ticket.items[0].modeBits).toBeGreaterThan(0)
    const signedMtime = ticket.items[0].mtimeMs
    const late = path.join(dir, 'late.tmp')
    writeFileSync(late, 'not authorized')
    // 模拟目录在最终复核前发生了内容变化、但目录时间戳恢复到签发值的竞态窗口。
    const signedDate = new Date(signedMtime)
    utimesSync(dir, signedDate, signedDate)
    const outcome = await app.ctx.executor.execute(ticket)
    expect(existsSync(authorized)).toBe(false)
    expect(existsSync(late)).toBe(true)
    expect(existsSync(dir)).toBe(true)
    expect(outcome.results[0].ok).toBe(false)
  })

  it('永久删除：freedBytes 按实际体积计量', async () => {
    const app = await boot('executor-delete')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('delete/a.bin', 8192)
    const issued = await app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(target, 8192)] })
    const outcome = await app.ctx.executor.execute(issued.ticket)
    expect(outcome.freedBytes).toBe(8192)
    expect(outcome.recycledBytes).toBe(0)
    expect(existsSync(target)).toBe(false)
  })

  it('签发后文件元数据变化会在执行器最后复核时被拒绝', async () => {
    const app = await boot('executor-last-moment-recheck')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('last-moment/a.bin', 128)
    const issued = await app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(target, 128)] })
    expect(issued.ticket).toBeDefined()
    // 在签发后、执行前改变内容；即使路径仍存在，也不能沿用旧票据删除。
    writeFileSync(target, Buffer.alloc(256, 9))
    const outcome = await app.ctx.executor.execute(issued.ticket)
    expect(outcome.results[0]?.ok).toBe(false)
    expect(outcome.results[0]?.error).toMatch(/变化/)
    expect(existsSync(target)).toBe(true)
  })

  it('执行前已取消：返回 cancelled，不执行任何删除', async () => {
    const app = await boot('executor-abort')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('abort/a.bin', 4096)
    const issued = await app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(target, 4096)] })
    const controller = new AbortController()
    controller.abort()
    const outcome = await app.ctx.executor.execute(issued.ticket, { signal: controller.signal })
    expect(outcome.cancelled).toBe(true)
    expect(outcome.results).toHaveLength(0)
    expect(existsSync(target)).toBe(true)
  })

  it('隔离区：计入 quarantinedBytes 且可恢复', async () => {
    const app = await boot('executor-quarantine')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('quarantine/a.bin', 1024)
    const issued = await app.ctx.compensate.issue({ mode: 'quarantine', items: [makeItem(target, 1024)] })
    const session = app.ctx.quarantine.beginSession('test-session')
    const outcome = await app.ctx.executor.execute(issued.ticket, { session })
    await session.close()
    expect(outcome.quarantinedBytes).toBe(1024)
    expect(outcome.freedBytes).toBe(0)
    expect(existsSync(target)).toBe(false)
    const records = await app.ctx.quarantine.list()
    expect(records.length).toBeGreaterThan(0)
  })
})

describe('清理引擎接入', () => {
  it('默认回收站模式：报告区分 recycled / freed，并写入历史', async () => {
    const app = await boot('clean-recycle')
    const dir = path.join(sandbox.root, 'clean-recycle')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'a.bin'), Buffer.alloc(3000, 3))
    writeFileSync(path.join(dir, 'b.bin'), Buffer.alloc(2000, 4))
    app.ctx.pathPolicy.addRoot(dir)
    app.ctx.recycleBin.setRunnerForTests(async (items) => ({ ok: items.map((item) => item.path), failed: [] }))

    app.ctx.cleaner.define({
      id: 'recycle-task',
      name: '回收站测试',
      category: 'system',
      risk: 'safe',
      icon: '🧪',
      defaultSelected: true,
      targets: [dir],
      async scan(scan) {
        scan.emit({ path: path.join(dir, 'a.bin'), kind: 'file', size: 3000 })
        scan.emit({ path: path.join(dir, 'b.bin'), kind: 'file', size: 2000 })
      },
    })

    const report = await app.ctx.cleaner.scan({ taskIds: ['recycle-task'] })
    expect(report.items).toHaveLength(2)
    const cleaned = await app.ctx.cleaner.clean({ items: report.items })
    expect(cleaned.mode).toBe('recycle')
    expect(cleaned.recycledBytes).toBe(5000)
    expect(cleaned.freedBytes).toBe(0)
    expect(cleaned.cleaned).toBe(2)

    const history = await app.ctx.history.list()
    expect(history[0]).toMatchObject({ recycledBytes: 5000, freedBytes: 0 })
  })

  it('永久删除模式：freed 计入，文件消失', async () => {
    const app = await boot('clean-delete', { clean: { mode: 'delete' } })
    const dir = path.join(sandbox.root, 'clean-delete')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'a.bin'), Buffer.alloc(1234, 5))
    app.ctx.pathPolicy.addRoot(dir)
    app.ctx.cleaner.define({
      id: 'delete-task',
      name: '永久删除测试',
      category: 'system',
      risk: 'safe',
      icon: '🧪',
      defaultSelected: true,
      targets: [dir],
      async scan(scan) {
        scan.emit({ path: path.join(dir, 'a.bin'), kind: 'file', size: 1234 })
      },
    })
    const report = await app.ctx.cleaner.scan({ taskIds: ['delete-task'] })
    const cleaned = await app.ctx.cleaner.clean({ items: report.items })
    expect(cleaned.mode).toBe('delete')
    expect(cleaned.freedBytes).toBe(1234)
    expect(cleaned.recycledBytes).toBe(0)
    expect(existsSync(path.join(dir, 'a.bin'))).toBe(false)
  })

  it('关闭隔离区时不再强制隔离，模式安全回退到回收站', async () => {
    const app = await boot('clean-quarantine-disabled', {
      clean: { mode: 'quarantine', highRiskQuarantine: true },
      quarantine: { enabled: false },
    })
    const dir = path.join(sandbox.root, 'clean-quarantine-disabled')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'a.bin'), Buffer.alloc(256, 6))
    app.ctx.pathPolicy.addRoot(dir)
    let recycleCalls = 0
    app.ctx.recycleBin.setRunnerForTests(async (items) => {
      recycleCalls++
      return { ok: items.map((item) => item.path), failed: [] }
    })
    app.ctx.cleaner.define({
      id: 'q-disabled-task',
      name: '关闭隔离区测试',
      category: 'system',
      risk: 'risky',
      icon: '🧪',
      defaultSelected: true,
      targets: [dir],
      async scan(scan) {
        scan.emit({ path: path.join(dir, 'a.bin'), kind: 'file', size: 256 })
      },
    })
    const report = await app.ctx.cleaner.scan({ taskIds: ['q-disabled-task'] })
    const cleaned = await app.ctx.cleaner.clean({ items: report.items })
    expect(cleaned.mode).toBe('recycle')
    expect(cleaned.quarantined).toBe(0)
    expect(recycleCalls).toBe(1)
    expect(await app.ctx.quarantine.list()).toHaveLength(0)
  })
})

describe('S5 预览一致性（mtime）与 S7 回收站拒绝', () => {
  it('mtime 变化超过 2 秒的项被跳过', async () => {
    const app = await boot('compensate-mtime')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    const target = file('mtime/a.bin', 128)
    const item = makeItem(target, 128)
    item.mtimeMs = Date.now() - 60_000
    const result = await app.ctx.compensate.issue({ mode: 'delete', items: [item] })
    expect(result.ticket).toBeUndefined()
    expect(result.rejections[0].reason).toBe('changed')
  })

  it('回收站不可用且未允许回落时明确拒绝，不静默永久删除', async () => {
    const app = await boot('compensate-recycle-unavailable')
    app.ctx.pathPolicy.addRoot(sandbox.root)
    app.ctx.recycleBin.setAvailableForTests(false)
    const target = file('unavailable/a.bin', 64)
    const result = await app.ctx.compensate.issue({ mode: 'recycle', items: [makeItem(target, 64)] })
    expect(result.ticket).toBeUndefined()
    expect(result.rejections[0].reason).toBe('recycle-unavailable')
    expect(existsSync(target)).toBe(true)
  })
})
