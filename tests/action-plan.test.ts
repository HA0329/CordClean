import path from 'node:path'
import { rmSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import type { PluginManifestEntry } from '@cordclean/core'
import { defineCleanerPlugin } from '@cordclean/shared'
import { createSandbox } from './helpers.ts'

const sandbox = createSandbox()
const cleanDir = sandbox.dir('plan-temp')
const fileA = path.join(cleanDir, 'a.log')
const fileB = path.join(cleanDir, 'b.log')

const fakePlugin = defineCleanerPlugin({
  name: 'plan-fake',
  inject: ['cleaner', 'pathPolicy'],
  setup(ctx: any) {
    ctx.effect(() => ctx.pathPolicy.addRoot(cleanDir, 'plan-fake'))
    ctx.effect(() =>
      ctx.cleaner.define({
        id: 'plan-fake-files',
        name: '计划测试文件',
        category: 'disk',
        risk: 'safe',
        defaultSelected: true,
        async scan(scan: any) {
          scan.emit({ path: fileA, size: 12 })
          scan.emit({ path: fileB, size: 8 })
        },
      }),
    )
  },
})

const manifest: PluginManifestEntry[] = [
  {
    id: 'plan-fake',
    name: 'plan-fake',
    description: '计划测试插件',
    category: 'system',
    defaultEnabled: true,
    async load() {
      return { default: fakePlugin }
    },
  },
]

const app = await createApp({
  dataDir: sandbox.dataDir,
  logger: false,
  settingsOverrides: { clean: { mode: 'delete' } },
  manifest,
})

afterAll(async () => {
  await app.dispose()
  rmSync(sandbox.root, { recursive: true, force: true })
})

const sampleItems = () => [
  { id: 'plan-item-a', taskId: 'plan-fake-files', title: 'a.log', path: fileA, kind: 'file' as const, size: 12, risk: 'safe' as const, category: 'disk' as const },
  { id: 'plan-item-b', taskId: 'plan-fake-files', title: 'b.log', path: fileB, kind: 'file' as const, size: 8, risk: 'caution' as const, category: 'disk' as const },
]

describe('ActionPlan 统一计划/审批对象', () => {
  it('生成计划包含风险、预计体积与有效期，并过滤受保护项', () => {
    const plan = app.ctx.actionPlan.create({ itemIds: [], items: sampleItems(), sourcePlugin: 'ui' })
    expect(plan.status).toBe('ready')
    expect(plan.items).toHaveLength(2)
    expect(plan.estimatedBytes).toBe(20)
    expect(plan.risk).toBe('caution')
    expect(plan.expiresAt).toBeGreaterThan(plan.createdAt)
    expect(plan.requiresConfirmation).toBe(true)
    expect(plan.sourcePlugin).toBe('ui')
    const plan2 = app.ctx.actionPlan.create({
      itemIds: [],
      items: [...sampleItems(), { ...sampleItems()[0], id: 'protected-x', protected: true }],
    })
    expect(plan2.items.map((item) => item.id)).toEqual(['plan-item-a', 'plan-item-b'])
  })

  it('未确认的计划不能执行；确认后可消费，二次执行被拒', async () => {
    const plan = app.ctx.actionPlan.create({ itemIds: [], items: sampleItems(), dryRun: true })
    await expect(() => app.ctx.actionPlan.beginExecution(plan.id, { requireApproval: true })).toThrow(/尚未确认/)
    const approved = app.ctx.actionPlan.approve(plan.id)
    expect(approved.status).toBe('approved')
    expect(approved.approvedAt).toBeGreaterThan(0)
    const running = app.ctx.actionPlan.beginExecution(plan.id, { requireApproval: true })
    expect(running.status).toBe('executing')
    expect(() => app.ctx.actionPlan.beginExecution(plan.id)).toThrow(/正在执行/)
    app.ctx.actionPlan.finishExecution(plan.id, { status: 'completed', sessionId: 'c-test' })
    expect(app.ctx.actionPlan.get(plan.id)?.status).toBe('completed')
    expect(() => app.ctx.actionPlan.beginExecution(plan.id)).toThrow(/无法执行/)
  })

  it('过期计划不可确认/执行', () => {
    const plan = app.ctx.actionPlan.create({ itemIds: [], items: sampleItems(), ttlMs: 1000, dryRun: true })
    const realNow = Date.now
    try {
      Date.now = () => realNow() + 5_000
      expect(app.ctx.actionPlan.get(plan.id)?.status).toBe('expired')
      expect(() => app.ctx.actionPlan.approve(plan.id)).toThrow(/过期/)
      expect(() => app.ctx.actionPlan.beginExecution(plan.id)).toThrow(/过期/)
    } finally {
      Date.now = realNow
    }
  })

  it('真实扫描生成的计划经确认后由 Cleaner 执行（Windows 路径策略下）', async () => {
    if (process.platform !== 'win32') return
    const report = await app.ctx.cleaner.scan()
    const plan = app.ctx.actionPlan.create({ itemIds: report.items.map((item) => item.id), dryRun: true })
    await expect(app.ctx.cleaner.clean({ planId: plan.id })).rejects.toThrow(/尚未确认/)
    app.ctx.actionPlan.approve(plan.id)
    const cleaned = await app.ctx.cleaner.clean({ planId: plan.id })
    expect(cleaned.planId).toBe(plan.id)
    expect(cleaned.dryRun).toBe(true)
    expect(cleaned.cleaned).toBe(2)
    expect(app.ctx.actionPlan.get(plan.id)?.status).toBe('completed')
  })
})