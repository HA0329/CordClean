import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import schedulerPlugin from '@cordclean/plugin-scheduler'
import { createHandlers, type ShellAdapter } from '@cordclean/host'
import { createSandbox, manifestOf } from './helpers.ts'

const sandbox = createSandbox()
afterAll(() => {
  /* sandbox 位于系统临时目录，由测试运行器环境负责回收 */
})

const shell: ShellAdapter = {
  electron: false,
  async openPath() {},
  async openDataDir() {},
}

async function boot(name: string) {
  const app = await createApp({
    dataDir: path.join(sandbox.dataDir, name),
    logger: false,
    loadPlugins: true,
    manifest: manifestOf([{ id: 'scheduler', plugin: schedulerPlugin }]),
    settingsOverrides: {
      plugins: { scheduler: { enabled: true, config: { enabled: true, everyMinutes: 15, mode: 'scan', taskIds: [] } } },
    },
  })
  const handlers = createHandlers({ ctx: app.ctx, dataDir: app.dataDir, version: app.version, bootMs: app.bootMs, shell })
  return { app, handlers }
}

describe('调度器 RPC 契约', () => {
  it('授权 RPC 返回实际计划的指纹，而不是顶层空串', async () => {
    const { app, handlers } = await boot('scheduler-api-authorize')
    try {
      const result = await handlers['scheduler/authorize']({ planId: 'default', everyMinutes: 15, taskIds: [] })
      expect(result.hash).toMatch(/^[0-9a-f]{16}$/)
      const config = app.ctx.plugins.list().find((plugin) => plugin.id === 'scheduler')?.config as any
      const plan = config.plans.find((item: any) => item.id === 'default')
      expect(result.hash).toBe(plan.authorizedHash)
    } finally {
      await app.dispose()
    }
  })

  it('插件停用时立即运行明确失败，不能返回假成功', async () => {
    const { app, handlers } = await boot('scheduler-api-disabled')
    try {
      await app.ctx.plugins.disable('scheduler')
      await expect(handlers['scheduler/run']({ planId: 'default' })).rejects.toThrow(/启用.*定时扫描/)
      await expect(handlers['scheduler/authorize']({ planId: 'default' })).rejects.toThrow(/启用.*定时扫描/)
    } finally {
      await app.dispose()
    }
  })

  it('启用状态的立即运行 RPC 正常受理', async () => {
    const { app, handlers } = await boot('scheduler-api-run')
    try {
      await expect(handlers['scheduler/run']({ planId: 'default' })).resolves.toEqual({ ok: true })
    } finally {
      await app.dispose()
    }
  })
})
