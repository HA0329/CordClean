import { rmSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import aiWorkshopPlugin from '@cordclean/plugin-ai-workshop'
import { createHandlers, runWorkshopRuntimeTest } from '@cordclean/host'
import { validateParams } from '../packages/host/src/validation.ts'
import { createSandbox, manifestOf } from './helpers.ts'

const VERSION = '0.36.2.4'
const sandbox = createSandbox()
afterAll(() => rmSync(sandbox.root, { recursive: true, force: true }))

const CLEANER_CODE = `import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'

export const name = 'runtime-cleaner-demo'
export const kind = 'cleaner'
export const inject = ['cleaner', 'system', 'pathPolicy']

export function Config(input) {
  const raw = input && typeof input === 'object' ? input : {}
  return { threshold: Number(raw.threshold ?? 0), ...raw }
}

export function apply(ctx, config) {
  const root = ctx.system.env.get('TEMP') || path.join(ctx.system.env.localAppData, 'Temp')
  ctx.effect(() => ctx.pathPolicy.addRoot(root, 'runtime-cleaner-demo'))
  ctx.effect(() => ctx.cleaner.define({
    id: 'runtime-cleaner-demo-task',
    name: '运行时夹具扫描',
    category: 'temp',
    risk: 'caution',
    defaultSelected: false,
    targets: [root],
    async scan(scan) {
      const walk = async (dir) => {
        for (const entry of await readdir(dir)) {
          const full = path.join(dir, entry)
          const info = await stat(full)
          if (info.isDirectory()) await walk(full)
          else if (info.size >= Number(config.threshold || 0)) scan.emit({ path: full, kind: 'file', size: info.size })
        }
      }
      await walk(root)
      scan.reportRoot(root, 'scanned', undefined, 'final')
    },
  }))
}
`

const WIDGET_CODE = `export const name = 'runtime-widget-demo'
export const kind = 'widget'
export const inject = ['ui']
export const contributes = {
  overviewCards: [{ id: 'runtime-total', title: '运行时候选总量', type: 'metric', resolve: 'runtime-total' }],
  statusItems: [{ id: 'runtime-status', title: '运行时状态', resolve: 'runtime-status' }],
  commands: [{ id: 'refresh', title: '刷新' }, { id: 'show-summary', title: '摘要' }],
}

export function Config(input) {
  const raw = input && typeof input === 'object' ? input : {}
  return { prefix: String(raw.prefix ?? 'demo'), ...raw }
}

export function apply(ctx, config) {
  ctx.effect(() => ctx.ui.resolve(name, 'runtime-total', () => ({ value: 42, unit: 'MB', label: config.prefix })))
  ctx.effect(() => ctx.ui.resolve(name, 'runtime-status', () => ({ text: 'ready:' + config.prefix })))
  ctx.effect(() => ctx.ui.command(name, 'refresh', () => ({ refreshed: true, prefix: config.prefix })))
  ctx.effect(() => ctx.ui.command(name, 'show-summary', () => ({ summary: config.prefix })))
}
`

const SLOT_WIDGET_CODE = `export const name = 'runtime-slots-demo'
export const kind = 'widget'
export const inject = ['ui']
export const contributes = {
  slots: [
    { slot: 'overview.system', id: 'slot-snapshot', type: 'info', title: '电脑快照', resolve: 'slot-snapshot' },
    { slot: 'overview.cards', id: 'slot-score', type: 'metric', title: '健康分', resolve: 'slot-score' },
    { slot: 'overview.banners', id: 'slot-banner', type: 'text', title: '提示', resolve: 'slot-banner' },
    { slot: 'plugins.header', id: 'slot-note', type: 'text', title: '只读说明', fallback: '静止说明' },
  ],
  statusItems: [{ id: 'slot-status', label: '运行状态', resolve: 'slot-status' }],
  commands: [{ id: 'refresh', title: '刷新' }],
}

export function apply(ctx) {
  ctx.effect(() => ctx.ui.resolve(name, 'slot-snapshot', () => ({ rows: [{ label: '可用内存', value: '8 GB', tone: 'good' }] })))
  ctx.effect(() => ctx.ui.resolve(name, 'slot-score', () => ({ value: 92, unit: '分' })))
  ctx.effect(() => ctx.ui.resolve(name, 'slot-banner', () => ({ text: '状态平稳' })))
  ctx.effect(() => ctx.ui.resolve(name, 'slot-status', () => ({ text: '已就绪' })))
  ctx.effect(() => ctx.ui.command(name, 'refresh', () => ({ refreshed: true })))
}
`

const BROKEN_SCAN_CODE = `export const name = 'runtime-broken-scan'
export const kind = 'cleaner'
export const inject = ['cleaner']
export function apply(ctx) {
  ctx.effect(() => ctx.cleaner.define({
    id: 'runtime-broken-scan-task',
    name: '故意失败的扫描',
    category: 'temp',
    risk: 'caution',
    defaultSelected: false,
    targets: [],
    async scan() {
      throw new Error('scan exploded: deliberately broken cleaner')
    },
  }))
}
`

const BROKEN_APPLY_CODE = `export const name = 'runtime-broken-apply'
export const kind = 'widget'
export const inject = ['ui']
export function apply() {
  throw new Error('apply exploded: deliberately broken widget')
}
`

function draftOf(options: {
  name: string
  kind: string
  code: string
  files?: Array<{ path: string; content: string }>
  services?: string[]
  dependencies?: Record<string, string>
  manifest?: Record<string, unknown>
}): any {
  return {
    name: options.name,
    code: options.code,
    notes: 'runtime test fixture',
    dependencies: options.dependencies ?? {},
    mode: 'native',
    kind: options.kind,
    format: 'package',
    manifest: {
      id: options.name,
      name: options.name,
      version: '1.0.0',
      description: 'workshop runtime test fixture',
      apiVersion: 2,
      engines: { cordclean: `^${VERSION}` },
      kind: options.kind,
      entry: 'index.mjs',
      permissions: {
        services: options.services ?? (options.kind === 'cleaner' ? ['cleaner', 'system', 'pathPolicy'] : options.kind === 'widget' ? ['ui'] : []),
        fsRoots: [],
        network: false,
        subprocess: false,
      },
      ...(options.manifest ?? {}),
    },
    files: options.files ?? [{ path: 'index.mjs', content: options.code }],
  }
}

describe('AI 工坊运行时测试器（MVP）', () => {
  it('合格 cleaner 草稿：在临时数据目录 + 夹具中安装、启用 worker、只读扫描、禁用并卸载', async () => {
    const draft = draftOf({ name: 'runtime-cleaner-demo', kind: 'cleaner', code: CLEANER_CODE })
    const original = JSON.stringify(draft)
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status).toBe('passed')
    expect(report.ok).toBe(true)
    expect(report.kind).toBe('cleaner')
    expect(report.pluginId).toBe('runtime-cleaner-demo')
    expect(['worker', 'os-sandbox']).toContain(report.runtime)
    for (const id of ['install', 'enable', 'config', 'tasks', 'scan', 'disable', 'uninstall']) {
      const step = report.steps.find((item) => item.id === id)
      expect(step, `${id} step missing: ${JSON.stringify(report.steps)}`).toBeTruthy()
      expect(step?.status, `${id}: ${JSON.stringify(step)}`).toBe('passed')
    }
    const scan = report.steps.find((item) => item.id === 'scan')!
    expect(scan.detail).toContain('候选')
    expect(JSON.stringify(report)).not.toContain('cc-wr-')
    expect(JSON.stringify(report)).not.toContain('Administrator')
    expect(report.issues).toEqual([])
    expect(report.logs.join('\n')).not.toContain('runtime-cleaner-demo-task') // 只保留干净摘要，不泄漏夹具路径/堆栈
    expect(report.limits).toContain('不是 OS 沙箱')
    // 草稿只读：运行时测试不能修改传入草稿
    expect(JSON.stringify(draft)).toBe(original)
  }, 40_000)

  it('合格 widget 草稿：Config 热更新、UI resolver 与命令均在 worker 中执行', async () => {
    const draft = draftOf({ name: 'runtime-widget-demo', kind: 'widget', code: WIDGET_CODE })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status, JSON.stringify(report)).toBe('passed')
    expect(report.ok).toBe(true)
    const config = report.steps.find((item) => item.id === 'config')!
    expect(config.status).toBe('passed')
    expect(config.detail).toContain('prefix')
    const ui = report.steps.find((item) => item.id === 'ui')!
    expect(ui.status, JSON.stringify(report.issues)).toBe('passed')
    expect(ui.detail).toContain('2/2')
    const commands = report.steps.find((item) => item.id === 'commands')!
    expect(commands.status, JSON.stringify(report.issues)).toBe('passed')
    expect(commands.detail).toContain('2/2')
    expect(report.steps.find((item) => item.id === 'tasks')?.status).toBe('skipped')
    expect(report.steps.find((item) => item.id === 'uninstall')?.status).toBe('passed')
  }, 40_000)

  it('slots/info widget：运行时测试器同样解析声明式 slots 并校验 info 键值数据', async () => {
    const draft = draftOf({ name: 'runtime-slots-demo', kind: 'widget', code: SLOT_WIDGET_CODE })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status, JSON.stringify(report)).toBe('passed')
    expect(report.ok).toBe(true)
    const ui = report.steps.find((item) => item.id === 'ui')!
    expect(ui.status, JSON.stringify(report.issues)).toBe('passed')
    expect(ui.detail).toContain('4/4')
    const commands = report.steps.find((item) => item.id === 'commands')!
    expect(commands.status, JSON.stringify(report.issues)).toBe('passed')
    expect(commands.detail).toContain('1/1')
    expect(report.issues).toEqual([])
  }, 40_000)

  it('扫描抛错的 cleaner：生成失败报告、失败步骤带日志并尽量定位到文件', async () => {
    const draft = draftOf({ name: 'runtime-broken-scan', kind: 'cleaner', code: BROKEN_SCAN_CODE, services: ['cleaner'] })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status).toBe('failed')
    expect(report.ok).toBe(false)
    const scan = report.steps.find((item) => item.id === 'scan')
    expect(scan?.status, JSON.stringify(report)).toBe('failed')
    const issue = report.issues.find((item) => item.step === 'scan')
    expect(issue?.message).toContain('scan exploded')
    expect(issue?.file).toBe('index.mjs')
    expect(report.logs.some((line) => line.includes('scan exploded'))).toBe(true)
  }, 40_000)

  it('apply 抛错的 widget：启用失败被记录，不让宿主/RPC 崩溃', async () => {
    const draft = draftOf({ name: 'runtime-broken-apply', kind: 'widget', code: BROKEN_APPLY_CODE })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status).toBe('failed')
    expect(report.ok).toBe(false)
    expect(report.steps.some((step) => step.status === 'failed')).toBe(true)
    expect(report.issues.some((issue) => /apply exploded|启动失败|enable/.test(issue.message + issue.step))).toBe(true)
    // 无论失败在哪一步，临时安装都应尽力清理
    expect(report.steps.some((step) => step.id === 'uninstall' && step.status === 'passed')).toBe(true)
  }, 40_000)

  it('desktop/integration 不在 MVP 范围：skipped 并说明原因，不执行插件代码', async () => {
    const draft = draftOf({ name: 'runtime-desktop-demo', kind: 'desktop', code: 'export const name="runtime-desktop-demo"; export const kind="desktop"; export function apply(){}', services: [] })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status).toBe('skipped')
    expect(report.ok).toBe(false)
    expect(report.steps[0]?.status).toBe('skipped')
    expect(report.steps[0]?.detail).toContain('MVP')
    expect(report.issues[0]?.severity).toBe('warning')
    expect(report.durationMs).toBeLessThan(5_000)
  })

  it('未通过静态校验的草稿：report 返回 validate 失败，不启动子进程', async () => {
    const draft = draftOf({ name: 'runtime-invalid-draft', kind: 'cleaner', code: 'export function apply( {', services: ['cleaner'] })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status).toBe('failed')
    expect(report.ok).toBe(false)
    expect(report.steps[0]).toMatchObject({ id: 'validate', status: 'failed' })
    expect(report.issues.length).toBeGreaterThan(0)
    expect(report.durationMs).toBeLessThan(10_000)
  }, 20_000)

  it('声明第三方依赖时 skipped（MVP 不自动安装依赖，避免下载/执行依赖脚本）', async () => {
    const draft = draftOf({ name: 'runtime-with-deps', kind: 'widget', code: WIDGET_CODE, dependencies: { 'some-helper': '^1.0.0' } })
    const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
    expect(report.status).toBe('skipped')
    expect(report.steps[0]).toMatchObject({ id: 'dependencies', status: 'skipped' })
    expect(report.issues[0]?.message).toContain('some-helper')
  })

  it('RPC 契约：ai/workshop/runtime-test 接受合法草稿并返回报告；校验拒绝越界字段', async () => {
    const draft = draftOf({ name: 'runtime-rpc-demo', kind: 'cleaner', code: CLEANER_CODE })
    expect(validateParams('ai/workshop/runtime-test', { draft }).ok).toBe(true)
    expect(validateParams('ai/workshop/runtime-test', { draft: { ...draft, extra: 'not allowed' } }).ok).toBe(false)
    expect(validateParams('ai/workshop/runtime-test', {}).ok).toBe(false)

    const dataDir = path.join(sandbox.dataDir, 'runtime-rpc')
    const app = await createApp({
      dataDir,
      logger: false,
      manifest: manifestOf([{ id: 'ai-workshop', plugin: aiWorkshopPlugin }]),
      settingsOverrides: { plugins: { 'ai-workshop': { enabled: true, config: {} } } },
    })
    try {
      const handlers = createHandlers({
        ctx: app.ctx,
        dataDir: app.dataDir,
        version: app.version,
        bootMs: app.bootMs,
        shell: { electron: false, async openPath() {}, async openDataDir() {} } as any,
      })
      const report = await handlers['ai/workshop/runtime-test']({ draft })
      expect(report.status).toBe('passed')
      expect(report.ok).toBe(true)
      expect(report.pluginId).toBe('runtime-rpc-demo')
    } finally {
      await app.dispose()
    }
  }, 40_000)

  it('子进程环境不带入密钥环境变量（运行时测试不依赖、也不应泄露宿主 API Key）', async () => {
    const previous = process.env.DEEPSEEK_API_KEY
    process.env.DEEPSEEK_API_KEY = 'sk-should-not-leak-into-runtime-child'
    const code = `export const name='runtime-env-demo'
export const kind='widget'
export const inject=['ui','system']
export const contributes={commands:[{id:'env-check',title:'env-check'}]}
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command(name, 'env-check', () => {
    if (ctx.system.env.get('DEEPSEEK_API_KEY')) throw new Error('secret env leaked')
    return { clean: true }
  }))
}`
    try {
      // widget 使用 ui + system 服务才能访问 env；这里只验证 command 不抛错且报告通过
      const draft = draftOf({ name: 'runtime-env-demo', kind: 'widget', code, services: ['ui', 'system'] })
      const report = await runWorkshopRuntimeTest(draft, { appVersion: VERSION })
      expect(report.status, JSON.stringify(report)).toBe('passed')
      expect(report.logs.join('\n')).not.toContain('sk-should-not-leak-into-runtime-child')
    } finally {
      if (previous === undefined) delete process.env.DEEPSEEK_API_KEY
      else process.env.DEEPSEEK_API_KEY = previous
    }
  }, 40_000)
})
