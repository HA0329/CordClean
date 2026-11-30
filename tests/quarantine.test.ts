import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import { createSandbox } from './helpers.ts'

const sandbox = createSandbox()
const app = await createApp({ dataDir: sandbox.dataDir, logger: false, loadPlugins: false })
// 恢复目标必须落在当前允许清理范围内（与删除同一套策略）
app.ctx.pathPolicy.addRoot(sandbox.root)

afterAll(async () => {
  await app.dispose()
  rmSync(sandbox.root, { recursive: true, force: true })
})

describe('隔离区', () => {
  it('移入隔离区后原文件消失，可完整恢复', async () => {
    const source = sandbox.file('quarantine/a.txt', 'hello-cordclean')
    const session = app.ctx.quarantine.beginSession('session-1')
    await session.move(source, 'temp', 16)
    await session.close()

    expect(existsSync(source)).toBe(false)
    const list = await app.ctx.quarantine.list()
    expect(list).toHaveLength(1)
    expect(list[0].originalPath).toBe(source)
    expect(list[0].taskId).toBe('temp')

    const result = await app.ctx.quarantine.restore([list[0].id])
    expect(result.restored).toBe(1)
    expect(result.failed).toHaveLength(0)
    expect(readFileSync(source, 'utf8')).toBe('hello-cordclean')
    expect(await app.ctx.quarantine.list()).toHaveLength(0)
  })

  it('原路径被占用时恢复失败并给出原因', async () => {
    const source = sandbox.file('quarantine/b.txt', 'b-content')
    const session = app.ctx.quarantine.beginSession('session-2')
    await session.move(source, 'temp', 9)
    // 占用原路径
    const { writeFileSync } = await import('node:fs')
    writeFileSync(source, 'occupied')
    const list = await app.ctx.quarantine.list()
    const result = await app.ctx.quarantine.restore([list[0].id])
    expect(result.restored).toBe(0)
    expect(result.failed[0].message).toContain('已存在')
  })

  it('恢复 id 不能穿越隔离区删除任意目录', async () => {
    const victim = path.join(sandbox.root, 'victim-outside-quarantine')
    mkdirSync(victim, { recursive: true })
    writeFileSync(path.join(victim, 'keep.txt'), 'must-survive')
    const relative = path.relative(app.ctx.quarantine.directory, victim).replace(/\\/g, '/')
    const result = await app.ctx.quarantine.restore([`${relative}/0001_any`])
    expect(result.restored).toBe(0)
    expect(result.failed.length).toBeGreaterThan(0)
    expect(existsSync(path.join(victim, 'keep.txt'))).toBe(true)
  })

  it('彻底删除隔离项后不可恢复', async () => {
    const source = sandbox.file('quarantine/c.txt', 'c-content')
    const session = app.ctx.quarantine.beginSession('session-3')
    await session.move(source, 'temp', 9)
    // 上一用例恢复失败的那一项仍在隔离区中，这里一并清除
    const before = await app.ctx.quarantine.list()
    expect(before.length).toBeGreaterThanOrEqual(1)
    const removed = await app.ctx.quarantine.purge(before.map((item) => item.id))
    expect(removed).toBe(before.length)
    expect(await app.ctx.quarantine.list()).toHaveLength(0)
    expect(existsSync(source)).toBe(false)
  })

  it('隔离区容量上限生效', async () => {
    app.ctx.settings.patch({ quarantine: { maxFiles: 0 } })
    const source = sandbox.file('quarantine/d.txt', 'd')
    const session = app.ctx.quarantine.beginSession('session-4')
    await expect(session.move(source, 'temp', 1)).rejects.toThrow(/上限/)
    expect(existsSync(source)).toBe(true)
    app.ctx.settings.patch({ quarantine: { maxFiles: 20000 } })
  })

  it('隔离目录位于数据目录下', () => {
    expect(app.ctx.quarantine.directory.startsWith(path.resolve(sandbox.dataDir))).toBe(true)
  })

  it('清单被篡改：purge 不删除隔离区外的文件（相对路径穿越）', async () => {
    const victimDir = path.join(sandbox.root, 'victim-purge')
    mkdirSync(victimDir, { recursive: true })
    const victim = path.join(victimDir, 'keep.txt')
    writeFileSync(victim, 'must-survive')

    const source = sandbox.file('quarantine/e.txt', 'e-content')
    const session = app.ctx.quarantine.beginSession('session-5')
    const record = await session.move(source, 'temp', 9)
    const manifest = path.join(app.ctx.quarantine.directory, 'session-5', 'manifest.jsonl')
    writeFileSync(manifest, JSON.stringify({ ...record, storedName: '..\\..\\victim-purge\\keep.txt' }) + '\n')

    const removed = await app.ctx.quarantine.purge()
    expect(removed).toBe(0)
    expect(existsSync(victim)).toBe(true)
    // 非法记录被丢弃，不再出现在列表里
    expect(await app.ctx.quarantine.list()).toHaveLength(0)
  })

  it('清单被篡改：绝对路径 storedName 不会删除任意文件', async () => {
    const victim = sandbox.file('victim-abs/keep.txt', 'must-survive')
    const source = sandbox.file('quarantine/f.txt', 'f-content')
    const session = app.ctx.quarantine.beginSession('session-6')
    const record = await session.move(source, 'temp', 9)
    const manifest = path.join(app.ctx.quarantine.directory, 'session-6', 'manifest.jsonl')
    writeFileSync(manifest, JSON.stringify({ ...record, storedName: victim }) + '\n')

    const removed = await app.ctx.quarantine.purge()
    expect(removed).toBe(0)
    expect(existsSync(victim)).toBe(true)
  })

  it('清单被篡改：restore 拒绝受保护系统目录目标', async () => {
    const source = sandbox.file('quarantine/h.txt', 'h-content')
    const session = app.ctx.quarantine.beginSession('session-8')
    const record = await session.move(source, 'temp', 9)
    const manifest = path.join(app.ctx.quarantine.directory, 'session-8', 'manifest.jsonl')
    const target = path.join(app.ctx.system.env.windowsDir, 'System32', 'cordclean-probe.dll')
    writeFileSync(manifest, JSON.stringify({ ...record, originalPath: target }) + '\n')

    const result = await app.ctx.quarantine.restore([record.id])
    expect(result.restored).toBe(0)
    expect(result.failed[0].message).toContain('允许清理范围')
    expect(existsSync(target)).toBe(false)
  })

  it('清单被截断：restore 不会递归删除同会话清单外隔离文件', async () => {
    const s1 = sandbox.file('quarantine/trunc-a.txt', 'aaa')
    const s2 = sandbox.file('quarantine/trunc-b.txt', 'bbb')
    const session = app.ctx.quarantine.beginSession('session-trunc')
    const r1 = await session.move(s1, 'temp', 3)
    const r2 = await session.move(s2, 'temp', 3)
    const dir = path.join(app.ctx.quarantine.directory, 'session-trunc')
    const manifest = path.join(dir, 'manifest.jsonl')
    // 模拟截断：只保留第一条记录，第二条成为“清单外文件”
    writeFileSync(manifest, JSON.stringify(r1) + '\n')
    const result = await app.ctx.quarantine.restore([r1.id])
    expect(result.restored).toBe(1)
    expect((await app.ctx.quarantine.list()).some((item) => item.id === r1.id)).toBe(false)
    // 会话目录与第二条隔离文件必须保留，不能被整目录递归删除
    expect(existsSync(path.join(dir, r2.storedName))).toBe(true)
    rmSync(dir, { recursive: true, force: true })
  })

  it('manifest 被替换成目录时 list/purge 降级而不抛错', async () => {
    const dir = path.join(app.ctx.quarantine.directory, 'session-broken-manifest')
    mkdirSync(path.join(dir, 'manifest.jsonl'), { recursive: true })
    writeFileSync(path.join(dir, 'manifest.jsonl', 'child'), 'x')
    const list = await app.ctx.quarantine.list()
    expect(Array.isArray(list)).toBe(true)
    const removed = await app.ctx.quarantine.purge(['session-broken-manifest/0001_any'])
    expect(removed).toBe(0)
    rmSync(dir, { recursive: true, force: true })
  })

  it('清单重复条目：purge 按真实文件数计数，不重复计数', async () => {
    const source = sandbox.file('quarantine/dup.txt', 'dup')
    const session = app.ctx.quarantine.beginSession('session-dup')
    const record = await session.move(source, 'temp', 3)
    const dir = path.join(app.ctx.quarantine.directory, 'session-dup')
    const manifest = path.join(dir, 'manifest.jsonl')
    writeFileSync(manifest, Array.from({ length: 5 }, () => JSON.stringify(record)).join('\n') + '\n')
    const removed = await app.ctx.quarantine.purge([record.id])
    expect(removed).toBe(1)
    rmSync(dir, { recursive: true, force: true })
  })
  it('清单被篡改：恢复目标必须是绝对路径且不在隔离区内', async () => {
    const source = sandbox.file('quarantine/i.txt', 'i-content')
    const session = app.ctx.quarantine.beginSession('session-9')
    const record = await session.move(source, 'temp', 9)
    const manifest = path.join(app.ctx.quarantine.directory, 'session-9', 'manifest.jsonl')

    writeFileSync(manifest, JSON.stringify({ ...record, originalPath: 'relative\\i.txt' }) + '\n')
    let result = await app.ctx.quarantine.restore([record.id])
    expect(result.restored).toBe(0)
    expect(result.failed[0].message).toContain('恢复目标')

    writeFileSync(
      manifest,
      JSON.stringify({ ...record, originalPath: path.join(app.ctx.quarantine.directory, 'escape.txt') }) + '\n',
    )
    result = await app.ctx.quarantine.restore([record.id])
    expect(result.restored).toBe(0)
    expect(result.failed[0].message).toContain('恢复目标')
  })
})
