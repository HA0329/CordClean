/**
 * v0.19.0 外部 native 插件 Worker-first 运行时验收：
 * - 外部 v2 cleaner / widget / active 在 worker_threads 中运行，通过 RPC façade 代理宿主服务；
 * - 清理只允许 scan 候选，删除由宿主清理引擎完成（宿主唯一删除入口）；
 * - desktop / integration 与内置插件保持宿主进程内；
 * - 配置校验/更新、UI 解析器/命令/事件通知、worker 崩溃隔离与停用清理。
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-native-worker-'))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

interface PackageOptions {
  id: string
  kind: 'cleaner' | 'widget' | 'active' | 'desktop' | 'integration'
  code: string
  permissions?: { services?: string[]; fsRoots?: string[]; network?: boolean; subprocess?: boolean }
  files?: Record<string, string>
}

function writePackage(dataDir: string, options: PackageOptions): string {
  const dir = path.join(dataDir, 'plugins', options.id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    path.join(dir, 'plugin.json'),
    JSON.stringify(
      {
        id: options.id,
        name: `Worker 测试 ${options.id}`,
        version: '1.0.0',
        description: 'native worker runtime test',
        apiVersion: 2,
        engines: { cordclean: '>=0.18.0 <1.0.0' },
        kind: options.kind,
        entry: 'index.mjs',
        client: { mode: 'declarative' },
        permissions: {
          services: options.permissions?.services ?? [],
          fsRoots: options.permissions?.fsRoots ?? [],
          network: options.permissions?.network ?? false,
          subprocess: options.permissions?.subprocess ?? false,
        },
      },
      null,
      2,
    ),
    'utf8',
  )
  writeFileSync(path.join(dir, 'index.mjs'), options.code, 'utf8')
  for (const [relative, content] of Object.entries(options.files ?? {})) {
    const target = path.join(dir, relative)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content, 'utf8')
  }
  return dir
}

async function boot(name: string, prepare: (dataDir: string) => void, extra: { settingsOverrides?: Record<string, unknown> } = {}): Promise<{ app: App; dataDir: string }> {
  const dataDir = path.join(root, name)
  mkdirSync(dataDir, { recursive: true })
  prepare(dataDir)
  const app = await createApp({ dataDir, manifest: [], logger: false, ...(extra.settingsOverrides ? { settingsOverrides: extra.settingsOverrides } : {}) } as any)
  return { app, dataDir }
}

async function waitFor<T>(description: string, fn: () => T | undefined, timeoutMs = 5000): Promise<T> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const value = fn()
    if (value !== undefined) return value
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  throw new Error(`等待超时：${description}`)
}

describe('外部 native 插件 Worker-first 运行时', () => {
  it('cleaner 在 worker 中 scan，删除仍由宿主清理引擎完成', async () => {
    const targetDir = path.join(root, 'clean-target')
    mkdirSync(targetDir, { recursive: true })
    const targetFile = path.join(targetDir, 'junk.log')
    writeFileSync(targetFile, 'hello', 'utf8')
    const code = `export const name = 'worker-cleaner'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system']
export function apply(ctx) {
  const root = ${JSON.stringify(targetDir)}
  ctx.effect(() => ctx.pathPolicy.addRoot(root))
  ctx.cleaner.define({
    id: 'worker-cleaner-task',
    name: 'Worker 清理任务',
    description: 'worker scan',
    category: 'system',
    risk: 'safe',
    targets: [root],
    async scan(scan) {
      scan.reportRoot(root, 'scanned')
      scan.emit({ path: ${JSON.stringify(targetFile)}, kind: 'file', size: 5 })
    },
  })
}
`
    const { app } = await boot('cleaner', (dataDir) => {
      writePackage(dataDir, {
        id: 'worker-cleaner',
        kind: 'cleaner',
        code,
        permissions: { services: ['cleaner', 'pathPolicy', 'system'], fsRoots: [targetDir] },
      })
    })
    try {
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'external:worker-cleaner')
      expect(plugin?.status).toBe('active')
      // v0.28.0：Windows 上 helper 可用时走 os-sandbox；helper 缺失/CI 无构建时回退 worker_threads
      expect(['worker', 'os-sandbox']).toContain(plugin?.runtime)
      expect(plugin?.taskCount).toBe(1)
      const task = app.ctx.cleaner.list().find((item) => item.id === 'worker-cleaner-task')
      expect(task?.pluginId).toBe('external:worker-cleaner')
      expect(task?.defaultSelected).toBe(true)

      const scan = await app.ctx.cleaner.scan({ taskIds: ['worker-cleaner-task'] })
      expect(scan.items).toHaveLength(1)
      expect(scan.items[0]?.path.toLowerCase()).toBe(path.resolve(targetFile).toLowerCase())
      expect(scan.items[0]?.protected).toBe(false)
      expect(scan.items[0]?.defaultSelected).toBe(true)
      expect(scan.items[0]?.size).toBe(5)
      expect(scan.stats.bytes).toBe(5)
      expect(scan.tasks[0]?.coverage?.scannedRoots).toBe(1)

      // 宿主是唯一删除入口：clean 走补偿链/隔离区，worker 只负责扫描。
      const clean = await app.ctx.cleaner.clean({ itemIds: scan.items.map((item) => item.id), forceQuarantine: true })
      expect(clean.cleaned).toBe(1)
      expect(clean.failed).toBe(0)
      expect(clean.freedBytes).toBe(0)
      expect(existsSync(targetFile)).toBe(false)
      expect((await app.ctx.quarantine.list()).some((record) => record.originalPath.toLowerCase() === path.resolve(targetFile).toLowerCase())).toBe(true)
    } finally {
      await app.dispose()
    }
  })

  it('已中止的 AbortSignal 不派发 worker 扫描：任务标记 cancelled 且不产出候选', async () => {
    const targetDir = path.join(root, 'preabort-target')
    mkdirSync(targetDir, { recursive: true })
    const targetFile = path.join(targetDir, 'preabort.tmp')
    writeFileSync(targetFile, 'x', 'utf8')
    const code = `export const name = 'worker-preabort'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy']
export function apply(ctx) {
  const root = ${JSON.stringify(targetDir)}
  ctx.effect(() => ctx.pathPolicy.addRoot(root))
  ctx.cleaner.define({
    id: 'worker-preabort-task', name: 'PreAbort', category: 'system', risk: 'safe',
    async scan(scan) {
      await new Promise((resolve) => setTimeout(resolve, 30))
      scan.throwIfAborted()
      scan.reportRoot(root, 'scanned')
      scan.emit({ path: ${JSON.stringify(targetFile)}, kind: 'file', size: 1 })
    },
  })
}
`
    const { app } = await boot('preabort', (dataDir) => {
      writePackage(dataDir, {
        id: 'worker-preabort',
        kind: 'cleaner',
        code,
        permissions: { services: ['cleaner', 'pathPolicy'], fsRoots: [targetDir] },
      })
    })
    try {
      const report = await app.ctx.cleaner.scan({ taskIds: ['worker-preabort-task'], signal: AbortSignal.abort() })
      expect(report.cancelled).toBe(true)
      expect(report.items).toEqual([])
      expect(report.tasks.find((task) => task.taskId === 'worker-preabort-task')?.status).toBe('cancelled')
    } finally {
      await app.dispose()
    }
  })

  it('widget 通过 RPC façade 提供 UI 解析器、命令、事件与通知，并在停用后清理', async () => {
    const code = `export const name = 'worker-widget'
export const kind = 'widget'
export const inject = ['ui', 'system']
export const contributes = {
  overviewCards: [{ id: 'card', title: 'Worker 卡片', type: 'text', resolve: 'card' }],
  statusItems: [{ id: 'status', label: '状态', resolve: 'status' }],
  commands: [{ id: 'ping', title: 'Ping', rpc: 'ping' }, { id: 'broadcast', title: '广播', rpc: 'broadcast' }, { id: 'fail', title: '失败', rpc: 'fail' }, { id: 'env', title: 'Env', rpc: 'env' }, { id: 'sysinfo', title: '系统信息', rpc: 'sysinfo' }],
}
export function apply(ctx) {
  ctx.effect(() => ctx.ui.resolve('worker-widget', 'card', () => ({ text: 'from-worker' })))
  ctx.effect(() => ctx.ui.resolve('worker-widget', 'status', () => 'ok'))
  ctx.effect(() => ctx.ui.command('worker-widget', 'ping', (params) => ({ ok: true, echo: params && params.value != null ? params.value : null })))
  ctx.effect(() => ctx.ui.command('worker-widget', 'broadcast', () => {
    ctx.ui.emit('worker-widget', 'tick', { n: 1 })
    ctx.ui.notify('worker-widget', { title: 'worker 通知', message: 'hello', level: 'success' })
    return { sent: true }
  }))
  ctx.effect(() => ctx.ui.command('worker-widget', 'fail', () => { throw new Error('worker command failed') }))
  ctx.effect(() => ctx.ui.command('worker-widget', 'env', () => ({ temp: ctx.system.env.get('TEMP'), profile: ctx.system.env.userProfile })))
  ctx.effect(() => ctx.ui.command('worker-widget', 'sysinfo', async () => { const info = await ctx.system.info(); return { platform: info.platform, arch: info.arch } }))
  ctx.effect(() => { const timer = setInterval(() => {}, 500); return () => clearInterval(timer) })
}
`
    const { app } = await boot('widget', (dataDir) => {
      writePackage(dataDir, { id: 'worker-widget', kind: 'widget', code, permissions: { services: ['ui', 'system'] } })
    })
    const uiEvents: any[] = []
    const notices: any[] = []
    app.ctx.on('plugin/ui-event' as any, (event: any) => uiEvents.push(event))
    app.ctx.on('plugin/notify' as any, (event: any) => notices.push(event))
    try {
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'external:worker-widget')
      expect(plugin?.status).toBe('active')
      expect(['worker', 'os-sandbox']).toContain(plugin?.runtime)
      const entry = app.ctx.ui.list().find((item) => item.pluginId === 'external:worker-widget')
      expect(entry?.contributions.overviewCards).toHaveLength(1)
      expect(entry?.contributions.overviewCards?.[0]?.title).toBe('Worker 卡片')
      await expect(app.ctx.ui.resolveValue('external:worker-widget', 'card')).resolves.toEqual({ text: 'from-worker' })
      await expect(app.ctx.ui.resolveValue('worker-widget', 'status')).resolves.toBe('ok')
      await expect(app.ctx.ui.runCommand('external:worker-widget', 'ping', { value: 7 })).resolves.toEqual({ ok: true, echo: 7 })
      await expect(app.ctx.ui.runCommand('external:worker-widget', 'broadcast')).resolves.toEqual({ sent: true })
      await expect(app.ctx.ui.runCommand('external:worker-widget', 'fail')).rejects.toThrow(/worker command failed/)
      const envResult = await app.ctx.ui.runCommand('external:worker-widget', 'env') as any
      expect(typeof envResult.temp).toBe('string')
      expect(envResult.temp.length).toBeGreaterThan(0)
      expect(envResult.profile).toBeTruthy()
      await expect(app.ctx.ui.runCommand('external:worker-widget', 'sysinfo')).resolves.toMatchObject({ platform: process.platform })
      // resolver/command 抛错不会杀死 worker 或改变插件状态
      expect(app.ctx.plugins.list().find((item) => item.id === 'external:worker-widget')?.status).toBe('active')
      await waitFor('worker UI 事件', () => {
        const event = uiEvents.find((item) => item.event === 'tick')
        if (!event) return undefined
        return { event }
      })
      expect(uiEvents.find((item) => item.event === 'tick')?.pluginId).toBe('external:worker-widget')
      expect(uiEvents.find((item) => item.event === 'tick')?.payload).toEqual({ n: 1 })
      expect(notices.find((item) => item.title === 'worker 通知')).toMatchObject({ message: 'hello', level: 'success' })

      await app.ctx.plugins.disable('external:worker-widget')
      expect(app.ctx.plugins.list().find((item) => item.id === 'external:worker-widget')?.status).toBe('stopped')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'external:worker-widget')).toBe(false)
      await expect(app.ctx.ui.resolveValue('external:worker-widget', 'card')).rejects.toThrow(/没有找到 UI 数据解析器/)
      await expect(app.ctx.ui.runCommand('external:worker-widget', 'ping')).rejects.toThrow(/没有找到插件命令/)
    } finally {
      await app.dispose()
    }
  })

  it('worker scan 可被宿主取消（scan.signal / throwIfAborted）', async () => {
    const code = `export const name = 'worker-cancel'
export const kind = 'cleaner'
export const inject = ['cleaner']
export function apply(ctx) {
  ctx.cleaner.define({
    id: 'worker-cancel-task',
    name: '取消测试',
    category: 'system',
    risk: 'safe',
    async scan(scan) {
      for (let i = 0; i < 400; i++) {
        scan.throwIfAborted()
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
    },
  })
}
`
    const { app } = await boot('cancel', (dataDir) => {
      writePackage(dataDir, { id: 'worker-cancel', kind: 'cleaner', code, permissions: { services: ['cleaner'] } })
    })
    try {
      const promise = app.ctx.cleaner.scan({ taskIds: ['worker-cancel-task'] })
      await new Promise((resolve) => setTimeout(resolve, 80))
      app.ctx.cleaner.cancelScan()
      const report = await promise
      expect(report.cancelled).toBe(true)
      expect(report.tasks[0]?.status).toBe('cancelled')
      // 取消只结束本次扫描，worker 与插件保持可用
      expect(app.ctx.plugins.list().find((item) => item.id === 'external:worker-cancel')?.status).toBe('active')
    } finally {
      await app.dispose()
    }
  })

  it('只隔离 cleaner/widget/active；desktop/integration 保持进程内，worker 拒绝自定义 clean', async () => {
    const integrationCode = `export const name = 'worker-integration'
export const kind = 'integration'
export const inject = []
export function apply() {}
`
    const desktopCode = `export const name = 'worker-desktop'
export const kind = 'desktop'
export const inject = []
export function apply() {}
`
    const customCleanCode = `export const name = 'worker-custom-clean'
export const kind = 'cleaner'
export const inject = ['cleaner']
export function apply(ctx) {
  ctx.cleaner.define({
    id: 'worker-custom-clean-task',
    name: '自定义清理',
    category: 'system',
    risk: 'caution',
    scan(scan) { scan.emit({ path: 'C:/nonexistent', kind: 'registry', size: 0 }) },
    async clean(items) { return items.map((item) => ({ itemId: item.id, path: item.path, ok: true, bytes: 0 })) },
  })
}
`
    const activeCode = `export const name = 'worker-active'
export const kind = 'active'
export const inject = ['ui']
export const contributes = { commands: [{ id: 'alive', title: 'Alive', rpc: 'alive' }] }
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command('worker-active', 'alive', () => ({ alive: true })))
  ctx.effect(() => { const timer = setInterval(() => {}, 500); return () => clearInterval(timer) })
}
`
    const { app } = await boot('selection', (dataDir) => {
      writePackage(dataDir, { id: 'worker-integration', kind: 'integration', code: integrationCode })
      writePackage(dataDir, { id: 'worker-desktop', kind: 'desktop', code: desktopCode })
      writePackage(dataDir, { id: 'worker-active', kind: 'active', code: activeCode, permissions: { services: ['ui'] } })
      writePackage(dataDir, { id: 'worker-custom-clean', kind: 'cleaner', code: customCleanCode, permissions: { services: ['cleaner'] } })
    })
    try {
      const list = app.ctx.plugins.list()
      const integration = list.find((item) => item.id === 'external:worker-integration')
      const desktop = list.find((item) => item.id === 'external:worker-desktop')
      const active = list.find((item) => item.id === 'external:worker-active')
      const customClean = list.find((item) => item.id === 'external:worker-custom-clean')
      expect(integration?.status).toBe('active')
      expect(integration?.runtime).toBe('in-process')
      expect(desktop?.status).toBe('active')
      expect(desktop?.runtime).toBe('in-process')
      expect(active?.status).toBe('active')
      expect(['worker', 'os-sandbox']).toContain(active?.runtime)
      await expect(app.ctx.ui.runCommand('external:worker-active', 'alive')).resolves.toEqual({ alive: true })
      // 自定义 clean 会绕过宿主唯一删除入口，worker 运行时在 define 阶段拒绝；
      // 启用失败被隔离为该插件 error，不影响宿主与其它插件。
      expect(customClean?.status).toBe('error')
      expect(customClean?.error ?? '').toContain('不支持自定义 clean')
      expect(app.ctx.cleaner.list().some((task) => task.id === 'worker-custom-clean-task')).toBe(false)
      expect(integration?.enabled).toBe(true)
    } finally {
      await app.dispose()
    }
  })

  it('配置校验/更新走 worker；非法配置被拒绝且旧 worker 保持运行', async () => {
    const code = `export const name = 'worker-config'
export const kind = 'widget'
export const inject = ['ui']
export const Config = (raw) => {
  if (raw && raw.bad === true) throw new Error('bad config')
  return { label: String((raw && raw.label) || 'default') }
}
export const contributes = {
  overviewCards: [{ id: 'label', title: 'Label', type: 'text', resolve: 'label' }],
  commands: [{ id: 'read', title: '读取', rpc: 'read' }],
}
export function apply(ctx, config) {
  ctx.effect(() => ctx.ui.resolve('worker-config', 'label', () => ({ text: config.label })))
  ctx.effect(() => ctx.ui.command('worker-config', 'read', () => ({ label: config.label })))
}
`
    const { app } = await boot('config', (dataDir) => {
      writePackage(dataDir, { id: 'worker-config', kind: 'widget', code, permissions: { services: ['ui'] } })
      writePackage(dataDir, {
        id: 'worker-cleaner-ok',
        kind: 'cleaner',
        code: `export const name = 'worker-cleaner-ok'
export const kind = 'cleaner'
export const inject = ['cleaner']
export function apply(ctx) {
  ctx.cleaner.define({ id: 'worker-cleaner-ok-task', name: 'OK', category: 'system', risk: 'safe', scan(scan) { scan.reportRoot('C:/tmp/worker-ok', 'scanned') } })
}
`,
        permissions: { services: ['cleaner'] },
      })
    })
    try {
      // cleaner-ok 在上面的启动中已验证；这里只需要 worker-config
      expect(app.ctx.plugins.list().find((item) => item.id === 'external:worker-cleaner-ok')?.status).toBe('active')
      const pluginId = 'external:worker-config'
      await expect(app.ctx.plugins.defaults(pluginId)).resolves.toEqual({ label: 'default' })
      await expect(app.ctx.ui.runCommand(pluginId, 'read')).resolves.toEqual({ label: 'default' })

      await app.ctx.plugins.updateConfig(pluginId, { label: 'beta' })
      expect(app.ctx.plugins.list().find((item) => item.id === pluginId)?.status).toBe('active')
      await expect(app.ctx.ui.runCommand(pluginId, 'read')).resolves.toEqual({ label: 'beta' })
      await expect(app.ctx.ui.resolveValue(pluginId, 'label')).resolves.toEqual({ text: 'beta' })

      await expect(app.ctx.plugins.updateConfig(pluginId, { bad: true })).rejects.toThrow(/配置校验失败|bad config/)
      expect(app.ctx.plugins.list().find((item) => item.id === pluginId)?.status).toBe('active')
      await expect(app.ctx.ui.runCommand(pluginId, 'read')).resolves.toEqual({ label: 'beta' })
    } finally {
      await app.dispose()
    }
  })

  it('worker 未捕获异常只让该插件进入 error，不拖垮宿主；应用退出会终止 worker', async () => {
    const code = `export const name = 'worker-crash'
export const kind = 'widget'
export const inject = ['ui']
export const contributes = { commands: [{ id: 'boom', title: 'Boom', rpc: 'boom' }] }
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command('worker-crash', 'boom', () => {
    setTimeout(() => { throw new Error('worker crash test') }, 20)
    return { scheduled: true }
  }))
}
`
    const { app } = await boot('crash', (dataDir) => {
      writePackage(dataDir, { id: 'worker-crash', kind: 'widget', code, permissions: { services: ['ui'] } })
    })
    try {
      const pluginId = 'external:worker-crash'
      expect(app.ctx.plugins.list().find((item) => item.id === pluginId)?.status).toBe('active')
      await expect(app.ctx.ui.runCommand(pluginId, 'boom')).resolves.toEqual({ scheduled: true })
      const failed = await waitFor('worker 崩溃后插件进入 error', () => {
        const plugin = app.ctx.plugins.list().find((item) => item.id === pluginId)
        return plugin && plugin.status === 'error' ? plugin : undefined
      })
      expect(failed.error ?? '').toContain('worker')
      expect(['worker', 'os-sandbox']).toContain(failed.runtime)
      // 宿主仍可正常响应
      const info = await app.ctx.system.info()
      expect(info.platform).toBeTruthy()
    } finally {
      await app.dispose()
    }
  })

  it('已停用的 v2 worker 包调用 defaults/updateConfig 不会在宿主进程 import 入口', async () => {
    const code = `globalThis.__ccHostImportCount = (globalThis.__ccHostImportCount ?? 0) + 1
export const name = 'worker-host-import'
export const kind = 'widget'
export const inject = ['ui']
export const contributes = { commands: [{ id: 'noop', title: '无操作', rpc: 'noop' }] }
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command('worker-host-import', 'noop', () => ({ ok: true })))
}
`
    const { app } = await boot('host-import-guard', (dataDir) => {
      writePackage(dataDir, { id: 'worker-host-import', kind: 'widget', code, permissions: { services: ['ui'] } })
    })
    ;(globalThis as any).__ccHostImportCount = 0
    try {
      const pluginId = 'external:worker-host-import'
      expect(app.ctx.plugins.list().find((item) => item.id === pluginId)?.status).toBe('active')
      expect((globalThis as any).__ccHostImportCount).toBe(0)

      await app.ctx.plugins.disable(pluginId)
      expect(app.ctx.plugins.list().find((item) => item.id === pluginId)?.status).toBe('stopped')
      await expect(app.ctx.plugins.defaults(pluginId)).resolves.toEqual({})
      await app.ctx.plugins.updateConfig(pluginId, { label: 'stopped-config' })
      expect((globalThis as any).__ccHostImportCount).toBe(0)
      expect(app.ctx.plugins.list().find((item) => item.id === pluginId)?.status).toBe('stopped')
    } finally {
      delete (globalThis as any).__ccHostImportCount
      await app.dispose()
    }
  })
})
