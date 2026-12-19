import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { APP_VERSION, createApp, type App } from '@cordclean/core'
import type { CleanItem } from '@cordclean/shared'
import {
  applyJournalEvent,
  markAbandonedSessions,
  summarizeInterruptedSessions,
} from '../packages/host/src/clean-session-journal.ts'
import { stagePluginPackage } from '../packages/core/src/domains/kernel/plugin-installer.ts'
import { runIsolated } from '../packages/core/src/domains/kernel/worker-host.ts'
import { createSandbox, manifestOf } from './helpers.ts'
import { FaultInjector, FAULT_SCENARIO_MATRIX } from './helpers/fault-injection.ts'

const sandbox = createSandbox()
const apps: App[] = []
let injector: FaultInjector
let seq = 0

beforeEach(() => {
  injector = new FaultInjector()
})

afterEach(() => {
  injector.restoreAll()
})

afterAll(async () => {
  for (const app of apps) await app.dispose()
  rmSync(sandbox.root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function writeFile(relative: string, content: string): string {
  const target = path.join(sandbox.root, relative)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content)
  return target
}

async function boot(name: string): Promise<App> {
  const app = await createApp({
    dataDir: path.join(sandbox.dataDir, name),
    logger: false,
    manifest: manifestOf([]),
  })
  apps.push(app)
  app.ctx.pathPolicy.addRoot(sandbox.root)
  return app
}

function makeItem(target: string): CleanItem {
  seq += 1
  return {
    id: `fault-item-${seq}`,
    taskId: 'fault-task',
    path: target,
    title: path.basename(target),
    kind: 'file',
    size: statSync(target).size,
    risk: 'safe',
    category: 'system',
    defaultSelected: true,
  }
}

async function issueDelete(app: App, target: string): Promise<any> {
  return app.ctx.compensate.issue({ mode: 'delete', items: [makeItem(target)] })
}

describe('49.2 系统级故障注入框架', () => {
  it('场景矩阵覆盖十类故障', () => {
    expect(FAULT_SCENARIO_MATRIX).toHaveLength(10)
  })

  it('清理中进程崩溃：journal 标记 interrupted，不确定项不自动重放', () => {
    let sessions = applyJournalEvent([], {
      phase: 'start',
      sessionId: 'crash-session',
      startedAt: 1_000,
      taskIds: ['fault-task'],
      items: [
        { itemId: 'ok-item', taskId: 'fault-task' },
        { itemId: 'running-item', taskId: 'fault-task' },
      ],
    })
    sessions = applyJournalEvent(sessions, { phase: 'item-start', sessionId: 'crash-session', itemId: 'running-item', taskId: 'fault-task' })
    // 模拟进程在 running-item 执行中硬终止：没有 finish 事件。
    const recovered = markAbandonedSessions(sessions, 2_000)
    const summary = summarizeInterruptedSessions(recovered)[0]
    expect(summary.status).toBe('interrupted')
    expect(summary.uncertainItemIds).toEqual(['running-item'])
    expect(summary.completed).toBe(0)
    expect(recovered[0].items.find((item) => item.itemId === 'running-item')?.state).toBe('running')
  })

  it('隔离区写入失败：原文件保留，失败如实计数', async () => {
    const app = await boot('fault-quarantine')
    const target = writeFile('fault-quarantine/a.bin', 'QUARANTINE')
    const issued = await app.ctx.compensate.issue({
      mode: 'quarantine',
      items: [makeItem(target)],
    })
    const session = {
      move: async () => undefined,
      close: async () => undefined,
    }
    injector.fail('quarantine.move', 'ENOSPC: 隔离区写入失败', 1)
    injector.wrapAsync(session, 'move', 'quarantine.move')

    const outcome = await app.ctx.executor.execute(issued.ticket, { session })
    expect(injector.firedCount('quarantine.move')).toBe(1)
    expect(outcome.failed).toBe(1)
    expect(outcome.quarantinedBytes).toBe(0)
    expect(existsSync(target)).toBe(true)
    expect(outcome.results[0]?.error).toContain('ENOSPC')
  })

  it('磁盘空间不足：安全中止，不删除原文件', async () => {
    const app = await boot('fault-disk-full')
    const target = writeFile('fault-disk-full/a.bin', 'DISK')
    const issued = await app.ctx.compensate.issue({
      mode: 'quarantine',
      items: [makeItem(target)],
    })
    const session = {
      move: async () => undefined,
      close: async () => undefined,
    }
    injector.fail('disk.full', 'ENOSPC: no space left on device', 1)
    injector.wrapAsync(session, 'move', 'disk.full')

    const outcome = await app.ctx.executor.execute(issued.ticket, { session })
    expect(outcome.failed).toBe(1)
    expect(outcome.quarantinedBytes).toBe(0)
    expect(existsSync(target)).toBe(true)
  })

  it('插件无限循环：worker 超时终止，不拖垮宿主', async () => {
    const file = writeFile('fault-hang.mjs', 'export function ping(){ while (true) {} }')
    const started = Date.now()
    const result = await runIsolated(file, 'ping', [], 300)
    expect(result.timedOut).toBe(true)
    expect(result.ok).toBe(false)
    expect(Date.now() - started).toBeLessThan(3_000)
  })

  it('插件进程崩溃：只返回错误，宿主继续运行', async () => {
    const file = writeFile('fault-crash.mjs', 'export function ping(){ process.exit(1) }')
    const result = await runIsolated(file, 'ping')
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
    // 宿主测试进程仍在运行，说明 worker 崩溃没有穿透到调用方。
    expect(typeof process.pid).toBe('number')
  })

  it('票据重复提交：重放拒绝，删除幂等', async () => {
    const app = await boot('fault-replay')
    const target = writeFile('fault-replay/a.bin', 'REPLAY')
    const issued = await issueDelete(app, target)

    const first = await app.ctx.executor.execute(issued.ticket)
    expect(first.freedBytes).toBe(6)
    expect(existsSync(target)).toBe(false)
    await expect(app.ctx.executor.execute(issued.ticket)).rejects.toThrow(/重放/)
    expect(existsSync(target)).toBe(false)
  })

  it('用户配置损坏：备份后回退默认，不阻塞启动', async () => {
    const dataDir = path.join(sandbox.dataDir, 'fault-corrupt-config')
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(path.join(dataDir, 'config.json'), '{ this is not json', 'utf8')
    const app = await createApp({ dataDir, logger: false, manifest: [] as any })
    try {
      expect(app.ctx.settings.get()).toBeTruthy()
      expect(readdirSync(dataDir).some((name) => name.startsWith('config.json.broken-'))).toBe(true)
    } finally {
      await app.dispose()
    }
  })

  it('插件安装/升级中断：清理 staging，不留下半安装', async () => {
    const sourceDir = path.join(sandbox.root, 'fault-install-source')
    const pluginsDir = path.join(sandbox.root, 'fault-install-plugins')
    mkdirSync(sourceDir, { recursive: true })
    writeFileSync(
      path.join(sourceDir, 'plugin.json'),
      JSON.stringify({
        apiVersion: 2,
        id: 'fault-install',
        name: '故障安装测试',
        version: '1.0.0',
        kind: 'integration',
        engines: { cordclean: '*' },
        entry: 'index.mjs',
        permissions: { services: [], fsRoots: [], network: false, subprocess: false },
      }),
      'utf8',
    )
    writeFileSync(
      path.join(sourceDir, 'index.mjs'),
      "export const name = 'fault-install'; export const version = '1.0.0'; export function apply() {}",
      'utf8',
    )

    await expect(
      stagePluginPackage({
        sourceDir,
        pluginsDir,
        appVersion: APP_VERSION,
        prepareStaging: async () => {
          throw new Error('simulated power loss during upgrade')
        },
      }),
    ).rejects.toThrow(/power loss/)
    const stagingRoot = path.join(pluginsDir, '.staging')
    if (existsSync(stagingRoot)) {
      expect(readdirSync(stagingRoot)).toEqual([])
    }
    expect(existsSync(path.join(pluginsDir, 'fault-install'))).toBe(false)
  })

  it('文件被外部替换：执行前复核拒绝，旧文件不被删除', async () => {
    const app = await boot('fault-replaced')
    const target = writeFile('fault-replaced/a.bin', 'ORIGINAL')
    const issued = await issueDelete(app, target)
    writeFileSync(target, 'REPLACED AFTER TICKET', 'utf8')

    const outcome = await app.ctx.executor.execute(issued.ticket)
    expect(outcome.failed).toBe(1)
    expect(outcome.freedBytes).toBe(0)
    expect(existsSync(target)).toBe(true)
    expect(outcome.results[0]?.error).toContain('复核')
  })

  it('权限复核异常：fail-closed，原文件保留', async () => {
    const app = await boot('fault-permission')
    const target = writeFile('fault-permission/a.bin', 'PERMISSION')
    const issued = await issueDelete(app, target)
    injector.fail('permission.recheck', 'EACCES: 权限状态变化，拒绝继续', 1)
    injector.wrapAsync(app.ctx.compensate, 'recheck', 'permission.recheck')

    await expect(app.ctx.executor.execute(issued.ticket)).rejects.toThrow(/EACCES/)
    expect(injector.firedCount('permission.recheck')).toBe(1)
    expect(existsSync(target)).toBe(true)
  })
})
