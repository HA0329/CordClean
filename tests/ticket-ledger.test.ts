import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import type { CleanItem } from '@cordclean/shared'
import { manifestOf } from './helpers.ts'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-ticket-ledger-'))
const apps: App[] = []

afterAll(async () => {
  for (const app of apps) await app.dispose().catch(() => {})
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

async function boot(dataDir: string): Promise<App> {
  const app = await createApp({ dataDir, logger: false, manifest: manifestOf([]) })
  apps.push(app)
  return app
}

function writeTarget(name: string, content: string): string {
  const target = path.join(root, name)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content)
  return target
}

function item(target: string, size: number): CleanItem {
  return {
    id: `ledger-${Math.random().toString(36).slice(2)}`,
    taskId: 'ledger-test',
    path: target,
    title: path.basename(target),
    kind: 'file',
    size,
    risk: 'safe',
    category: 'system',
    defaultSelected: true,
  }
}

describe('删除授权持久化账本（D1 跨重启防重放）', () => {
  it('进程重启后，同一张已消费票据仍被拒绝且文件不被删除', async () => {
    const dataDir = path.join(root, 'data-restart')
    const first = await boot(dataDir)
    const target = writeTarget('restart/a.bin', 'AAAA')
    first.ctx.pathPolicy.addRoot(root, 'ledger-test')
    const issued = await first.ctx.compensate.issue({ mode: 'delete', items: [item(target, 4)] })
    expect(issued.ticket).toBeDefined()
    expect(issued.stats.accepted).toBe(1)

    await first.ctx.executor.execute(issued.ticket)
    expect(existsSync(target)).toBe(false)
    expect(existsSync(path.join(dataDir, 'audit', 'ticket-consumed.jsonl'))).toBe(true)
    await first.dispose()

    // 新进程：同 dataDir、内存中没有旧 nonce；重新放回同路径文件尝试重放
    writeFileSync(target, 'BBBBBBBB')
    const second = await boot(dataDir)
    second.ctx.pathPolicy.addRoot(root, 'ledger-test')
    await expect(second.ctx.executor.execute(issued.ticket)).rejects.toThrow(/重放|持久化审计账本/)
    expect(existsSync(target)).toBe(true)
  })

  it('审计账本损坏时 fail-closed，拒绝执行新票据', async () => {
    const dataDir = path.join(root, 'data-corrupt')
    mkdirSync(path.join(dataDir, 'audit'), { recursive: true })
    writeFileSync(path.join(dataDir, 'audit', 'ticket-consumed.jsonl'), '{broken json}\n', 'utf8')
    const app = await boot(dataDir)
    const target = writeTarget('corrupt/a.bin', 'AAAA')
    app.ctx.pathPolicy.addRoot(root, 'ledger-test')
    const issued = await app.ctx.compensate.issue({ mode: 'delete', items: [item(target, 4)] })
    expect(issued.ticket).toBeDefined()
    await expect(app.ctx.executor.execute(issued.ticket)).rejects.toThrow(/审计账本|持久化/)
    expect(existsSync(target)).toBe(true)
  })
})
