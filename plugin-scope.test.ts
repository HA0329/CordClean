import { rmSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import type { PluginManifestEntry } from '@cordclean/core'
import { defineCleanerPlugin } from '@cordclean/shared'
import { createSandbox } from './helpers.ts'

const sandbox = createSandbox()
const events: string[] = []

const scopedPlugin = defineCleanerPlugin({
  name: 'scope-demo',
  inject: ['cleaner', 'ui'],
  setup(ctx: any) {
    const scope = ctx.pluginScope({ pluginId: 'scope-demo' })
    scope.cleaner.define({
      id: 'scope-demo-task',
      name: '作用域任务',
      category: 'disk',
      risk: 'safe',
      async scan() {},
    })
    scope.ui.resolve('info', () => ({ ok: true }))
    scope.pathPolicy.addRoot('/tmp/scope-demo-root', 'scope-demo')
    scope.track(() => events.push('tracked-disposed'))
    scope.onDispose(() => events.push('scope-disposed'))
  },
})

const manifest: PluginManifestEntry[] = [
  {
    id: 'scope-demo',
    name: 'scope-demo',
    description: '作用域回收测试',
    category: 'system',
    defaultEnabled: false,
    async load() {
      return { default: scopedPlugin }
    },
  },
]

const app = await createApp({ dataDir: sandbox.dataDir, logger: false, manifest })

afterAll(async () => {
  await app.dispose()
  rmSync(sandbox.root, { recursive: true, force: true })
})

describe('ctx.pluginScope 作用域级回收', () => {
  it('作用域注册的任务/UI/辖区随插件停用自动回收，并可再次启用', async () => {
    await app.ctx.plugins.enable('scope-demo')
    expect(app.ctx.plugins.list().find((item) => item.id === 'scope-demo')?.status).toBe('active')
    expect(app.ctx.cleaner.list().some((task) => task.id === 'scope-demo-task')).toBe(true)
    expect(app.ctx.cleaner.list().find((task) => task.id === 'scope-demo-task')?.pluginId).toBe('scope-demo')
    expect(await app.ctx.ui.resolveValue('scope-demo', 'info')).toEqual({ ok: true })

    await app.ctx.plugins.disable('scope-demo')
    expect(app.ctx.cleaner.list().some((task) => task.id === 'scope-demo-task')).toBe(false)
    expect(events).toContain('tracked-disposed')
    expect(events).toContain('scope-disposed')
    await expect(app.ctx.ui.resolveValue('scope-demo', 'info')).rejects.toThrow()

    // 再次启用：任务 id 不冲突（作用域已回收）
    await app.ctx.plugins.enable('scope-demo')
    expect(app.ctx.cleaner.list().some((task) => task.id === 'scope-demo-task')).toBe(true)
    await app.ctx.plugins.disable('scope-demo')
    expect(app.ctx.cleaner.list().some((task) => task.id === 'scope-demo-task')).toBe(false)
  })
})