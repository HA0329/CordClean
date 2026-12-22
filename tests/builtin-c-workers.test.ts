/**
 * v0.25.0：C 类离开宿主进程的分阶段第一步——rule-pack 经显式 C 服务桥运行在可信内置 worker。
 * scheduler / ai / ai-workshop 仍待迁出（接口/审计后续阶段）；本测试锁定当前真实状态，不把“计划”写成“已完成”。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-builtin-c-workers-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('C 类离开宿主进程：rule-pack / scheduler / ai / ai-workshop worker + 显式 C 服务桥', () => {
  it('清单/产物：12 个可信内置 worker、4 个 workerCBridge、1 个 in-process 电脑信息；rule-pack/scheduler/ai/ai-workshop 均有 worker 产物', () => {
    const manifest = readFileSync(path.join(process.cwd(), 'packages/core/src/manifest.ts'), 'utf8')
    expect((manifest.match(/runtime: 'worker'/g) ?? []).length).toBe(12)
    expect((manifest.match(/workerCBridge: true/g) ?? []).length).toBe(4)
    expect((manifest.match(/runtime: 'in-process'/g) ?? []).length).toBe(1)
    expect(manifest).toContain("id: 'system-info'")
    expect((manifest.match(/trustTier: 'trusted-core'/g) ?? []).length).toBe(0)
    expect(manifest).toContain("workerEntry: 'builtin-workers/rule-pack.mjs',")
    expect(manifest).toContain("workerEntry: 'builtin-workers/scheduler.mjs',")
    expect(existsSync(path.join(process.cwd(), 'builtin-workers', 'rule-pack.mjs'))).toBe(true)
    for (const id of ['scheduler', 'ai', 'ai-workshop']) {
      expect(manifest).toContain(`workerEntry: 'builtin-workers/${id}.mjs'`)
      expect(existsSync(path.join(process.cwd(), 'builtin-workers', `${id}.mjs`))).toBe(true)
    }
  })

  it('rule-pack 默认启用后 active + worker，注册规则/任务；禁用后规则与任务回收，重新启用恢复', async () => {
    const app = await createApp({ dataDir: path.join(root, 'data-rule-pack'), logger: false })
    try {
      const before = app.ctx.plugins.list().find((item) => item.id === 'rule-pack')!
      expect(before.source).toBe('builtin')
      expect(before.runtime).toBe('worker')
      expect(before.status).toBe('active')
      expect(before.tasks.length).toBeGreaterThan(20)
      expect(app.ctx.rules.list().length).toBeGreaterThan(200)
      const tasks = app.ctx.cleaner.list()
      expect(tasks.length).toBe(38)
      // v0.36.2：worker 分类白名单必须保留 browser/privacy/dev，否则概览“隐私整理”无任务可扫。
      expect(tasks.filter((task) => task.category === 'browser')).toHaveLength(4)
      expect(tasks.filter((task) => task.category === 'privacy')).toHaveLength(1)
      expect(tasks.filter((task) => task.category === 'dev')).toHaveLength(2)
      expect(tasks.filter((task) => ['privacy', 'browser'].includes(task.category))).toHaveLength(5)
      expect(await app.ctx.plugins.defaults('rule-pack')).toMatchObject({ maxItemsPerCategory: 400, maxEntriesPerDir: 200000 })

      await app.ctx.plugins.disable('rule-pack')
      const disabled = app.ctx.plugins.list().find((item) => item.id === 'rule-pack')!
      expect(disabled.status).toBe('stopped')
      expect(disabled.tasks).toEqual([])
      expect(app.ctx.rules.list()).toEqual([])
      expect(app.ctx.cleaner.list().some((task) => task.id === 'rule-pack')).toBe(false)

      await app.ctx.plugins.enable('rule-pack')
      const enabled = app.ctx.plugins.list().find((item) => item.id === 'rule-pack')!
      expect(enabled.status).toBe('active')
      expect(enabled.runtime).toBe('worker')
      expect(enabled.tasks.length).toBeGreaterThan(20)
      expect(app.ctx.rules.list().length).toBeGreaterThan(200)
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('scheduler worker：async 事件桥授权 + 立即运行经宿主 cleaner.scan/clean 自动清理 safe 项', async () => {
    const app = await createApp({ dataDir: path.join(root, 'data-scheduler'), logger: false })
    try {
      await app.ctx.plugins.enable('scheduler')
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'scheduler')!
      expect(plugin.runtime).toBe('worker')
      expect(plugin.status).toBe('active')
      const dir = path.join(root, 'scheduler-fixture')
      mkdirSync(dir, { recursive: true })
      const target = path.join(dir, 'safe.tmp')
      writeFileSync(target, Buffer.alloc(64, 1))
      app.ctx.pathPolicy.addRoot(dir)
      app.ctx.recycleBin.setRunnerForTests(async (items) => ({ ok: items.map((item) => item.path), failed: [] }))
      app.ctx.cleaner.define({
        id: 'scheduler-worker-task', name: 'scheduler worker 测试', category: 'system', risk: 'safe', icon: '🧪', defaultSelected: true, targets: [dir],
        scan(scan) { scan.reportRoot(dir, 'scanned'); scan.emit({ path: target, kind: 'file', size: 64, risk: 'safe' }) },
      })
      const next = (await (app.ctx.plugins as any).dispatchWorkerEvent('scheduler', 'scheduler/authorize', [{ taskIds: ['scheduler-worker-task'] }])) as any
      expect(next?.plans?.[0]?.authorizedHash).toMatch(/^[0-9a-f]{16}$/)
      expect(next?.plans?.[0]?.mode).toBe('clean')
      await app.ctx.plugins.updateConfig('scheduler', next)
      const events: any[] = []
      ;(app.ctx as any).on('scheduler/scan', (payload: any) => events.push(payload))
      await (app.ctx.plugins as any).dispatchWorkerEvent('scheduler', 'scheduler/run', [undefined])
      for (let i = 0; i < 80; i++) {
        if (events.some((event) => event.autoCleaned)) break
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      expect(events.some((event) => event.autoCleaned === true)).toBe(true)
      expect(events.find((event) => event.autoCleaned === true)?.cleaned).toBe(1)
      const history = await app.ctx.history.list()
      expect(history[0]?.cleaned).toBe(1)
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('ai / ai-workshop worker：宿主 ctx.ai / ctx.aiWorkshop 服务代理可用，状态/上下文检查/模型兜底正常，禁用回收', async () => {
    const app = await createApp({ dataDir: path.join(root, 'data-ai'), logger: false })
    try {
      for (const id of ['ai', 'ai-workshop']) {
        await app.ctx.plugins.enable(id)
        const plugin = app.ctx.plugins.list().find((item) => item.id === id)!
        expect(plugin.runtime).toBe('worker')
        expect(plugin.status).toBe('active')
      }
      const ai: any = (app.ctx as any).ai
      const workshop: any = (app.ctx as any).aiWorkshop
      expect(ai).toBeTruthy()
      expect(workshop).toBeTruthy()
      const aiStatus = await ai.status()
      expect(aiStatus.available).toBe(true)
      expect(aiStatus.configured).toBe(false)
      expect(aiStatus.model).toBe('deepseek-flash')
      const workshopStatus = await workshop.status()
      expect(workshopStatus.available).toBe(true)
      expect(workshopStatus.configured).toBe(false)
      expect(workshopStatus.model).toBe('deepseek-flash')
      const models = await workshop.models(false)
      expect(models.source).toBe('fallback')
      expect(models.models.length).toBeGreaterThan(0)
      const contextCheck = await workshop.contextCheck('测试', 'auto')
      expect(contextCheck.canGenerate).toBe(true)
      expect(app.ctx.evaluator.strategies()).toContain('ai')

      await app.ctx.plugins.disable('ai-workshop')
      await app.ctx.plugins.disable('ai')
      expect(app.ctx.plugins.list().find((item) => item.id === 'ai-workshop')?.status).toBe('stopped')
      expect(app.ctx.plugins.list().find((item) => item.id === 'ai')?.status).toBe('stopped')
      expect(app.ctx.evaluator.strategies()).not.toContain('ai')
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('AI worker 环境凭据桥：仅信任清单 workerSecretEnv 允许的 AI Key 注入 worker env 快照（apiKeySource=env）', async () => {
    const previous = process.env.DEEPSEEK_API_KEY
    process.env.DEEPSEEK_API_KEY = 'sk-test-worker-env-only'
    const app = await createApp({
      dataDir: path.join(root, 'data-ai-env'),
      logger: false,
      settingsOverrides: {
        plugins: {
          ai: { enabled: false, config: { baseUrl: 'http://127.0.0.1:9', timeoutMs: 1000, retries: 0 } },
          'ai-workshop': { enabled: false, config: { baseUrl: 'http://127.0.0.1:9', timeoutMs: 1000, retries: 0 } },
        },
      },
    })
    try {
      await app.ctx.plugins.enable('ai-workshop')
      const ws = await (app.ctx as any).aiWorkshop.status()
      expect(ws.configured).toBe(true)
      expect(ws.apiKeySource).toBe('env')
      await app.ctx.plugins.enable('ai')
      const advisor = await (app.ctx as any).ai.status()
      expect(advisor.configured).toBe(true)
    } finally {
      await app.dispose()
      if (previous === undefined) delete process.env.DEEPSEEK_API_KEY
      else process.env.DEEPSEEK_API_KEY = previous
    }
  }, 30_000)

})
