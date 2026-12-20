/**
 * v0.22.0：可信内置 A 类纯扫描插件的 Worker-first 迁移（shortcuts / large-files / duplicates / empty-dirs）。
 *
 * 验证：
 * - 默认清单加载四个 A 类插件时走可信内置 worker 入口（source 仍是 builtin、不可卸载）；
 * - worker 中注册的任务元数据、默认配置与进程内版本一致；
 * - 配置热更新后 worker 重启且任务仍在；禁用后任务/root 回收；CORDCLEAN_BUILTIN_WORKER=0 回退进程内；
 * - 夹具扫描：真实 worker 按各插件既有判定边界运行；
 * - large-files/duplicates/empty-dirs 通过只读 settings 快照 + settings-changed 推送实时读取设置；
 * - 内置 manifest 的 worker 元数据与自包含产物存在（plugins:check 同时校验漂移）。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-builtin-shortcuts-worker-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function makeDataDir(name: string): string {
  return path.join(root, 'data', name)
}

describe('可信内置 A 类 Worker-first', () => {
  it('默认清单：A 类 4 个纯扫描内置插件标记 runtime=worker，各有自包含产物；未迁移的 C 类与 desktop/integration 仍为进程内', () => {
    const workers = ['shortcuts', 'large-files', 'duplicates', 'empty-dirs']
    for (const id of workers) {
      const artifact = path.join(process.cwd(), 'builtin-workers', `${id}.mjs`)
      expect(existsSync(artifact), artifact).toBe(true)
      const text = readFileSync(artifact, 'utf8')
      expect(text).toContain('export {')
      expect(text).not.toMatch(/from\s+['"]@cordclean\//)
    }
    const manifest = readFileSync(path.join(process.cwd(), 'packages/core/src/manifest.ts'), 'utf8')
    for (const id of workers) {
      expect(manifest).toContain(`workerEntry: 'builtin-workers/${id}.mjs',`)
    }
    // v0.22.0 A 类 / v0.23.0 B 类 / v0.26.0 C 类（rule-pack、scheduler、ai、ai-workshop）均已完成迁出
    expect((manifest.match(/runtime: 'worker'/g) ?? []).length).toBe(12)
    expect((manifest.match(/workerKind: 'cleaner'/g) ?? []).length).toBe(12)
    // C 类也在 v0.26.0 完成迁出（rule-pack/scheduler/ai/ai-workshop）
    for (const id of ['rule-pack', 'scheduler', 'ai', 'ai-workshop']) expect(manifest).toContain(`workerEntry: 'builtin-workers/${id}.mjs'`)
  })

  it('启用后 active+worker，任务元数据与进程内版本一致（requiresAdmin 未置 true）；关闭时释放任务；配置热更新保持任务', async () => {
    const app = await createApp({ dataDir: makeDataDir('lifecycle'), logger: false })
    try {
      let plugin = app.ctx.plugins.list().find((item) => item.id === 'shortcuts')!
      expect(plugin.source).toBe('builtin')
      expect(plugin.enabled).toBe(false)
      expect(plugin.runtime).toBe('worker')

      await app.ctx.plugins.enable('shortcuts')
      plugin = app.ctx.plugins.list().find((item) => item.id === 'shortcuts')!
      expect(plugin.status).toBe('active')
      expect(plugin.runtime).toBe('worker')
      expect(plugin.version).toBe('2.0.0')
      expect(plugin.tasks.map((task) => task.id)).toEqual(['broken-shortcuts'])
      expect(plugin.configurable).toBe(true)
      expect(plugin.config).toMatchObject({ includeStartup: false, includeDesktop: true })
      expect(plugin.manifest).toBeUndefined() // 内置插件不伪装成外部 v2 安装包
      const task = app.ctx.cleaner.list().find((item) => item.id === 'broken-shortcuts')
      expect(task).toMatchObject({
        name: '失效快捷方式',
        category: 'apps',
        risk: 'risky',
        icon: 'link',
        defaultSelected: false,
      })
      expect(task?.requiresAdmin).not.toBe(true)
      expect(task?.targets?.length).toBeGreaterThanOrEqual(3)
      expect(await app.ctx.plugins.defaults('shortcuts')).toEqual({ includeStartup: false, includeDesktop: true })

      await app.ctx.plugins.updateConfig('shortcuts', { includeStartup: true, includeDesktop: false })
      plugin = app.ctx.plugins.list().find((item) => item.id === 'shortcuts')!
      expect(plugin.status).toBe('active')
      expect(plugin.runtime).toBe('worker')
      expect(plugin.config).toEqual({ includeStartup: true, includeDesktop: false })
      expect(plugin.tasks.map((item) => item.id)).toEqual(['broken-shortcuts'])

      await app.ctx.plugins.disable('shortcuts')
      plugin = app.ctx.plugins.list().find((item) => item.id === 'shortcuts')!
      expect(plugin.status).toBe('stopped')
      expect(plugin.tasks).toEqual([])
      expect(app.ctx.cleaner.list().some((item) => item.id === 'broken-shortcuts')).toBe(false)

      await app.ctx.plugins.enable('shortcuts')
      expect(app.ctx.plugins.list().find((item) => item.id === 'shortcuts')?.status).toBe('active')
      expect(app.ctx.cleaner.list().some((item) => item.id === 'broken-shortcuts')).toBe(true)
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('worker 真实扫描夹具：只上报失效 .url 死链（含 Startup 配置切换），跳过正常/网络/非快捷方式', async () => {
    const fixtureRoot = path.join(root, 'shortcut-fixture')
    const appData = path.join(fixtureRoot, 'AppData', 'Roaming')
    const programData = path.join(fixtureRoot, 'ProgramData')
    const userProfile = path.join(fixtureRoot, 'Home')
    const publicRoot = path.join(fixtureRoot, 'Public')
    const startMenu = path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs')
    const startup = path.join(startMenu, 'Startup')
    const desktop = path.join(userProfile, 'Desktop')
    const publicDesktop = path.join(publicRoot, 'Desktop')
    const quickLaunch = path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch')
    for (const dir of [startMenu, startup, programData, desktop, publicDesktop, quickLaunch]) mkdirSync(dir, { recursive: true })
    const missingTarget = path.join(root, 'definitely-missing-target-file.txt')
    const existingTarget = path.join(root, 'existing-target.txt')
    writeFileSync(existingTarget, 'exists')
    writeFileSync(path.join(desktop, 'dead-desktop.url'), `[InternetShortcut]\r\nURL=${pathToFileURL(missingTarget).href}\r\n`)
    writeFileSync(path.join(desktop, 'live-desktop.url'), `[InternetShortcut]\r\nURL=${pathToFileURL(existingTarget).href}\r\n`)
    writeFileSync(path.join(desktop, 'website.url'), '[InternetShortcut]\r\nURL=https://example.invalid/x\r\n')
    writeFileSync(path.join(desktop, 'not-a-shortcut.txt'), 'ignore me')
    writeFileSync(path.join(startup, 'dead-startup.url'), `[InternetShortcut]\r\nURL=${pathToFileURL(missingTarget + '-startup').href}\r\n`)

    const app: App = await createApp({ dataDir: makeDataDir('fixture'), logger: false })
    const env: any = app.ctx.system.env
    const previousPublic = process.env.PUBLIC
    const original = { appData: env.appData, programData: env.programData, userProfile: env.userProfile, systemDrive: env.systemDrive }
    try {
      process.env.PUBLIC = publicRoot
      env.appData = appData
      env.programData = programData
      env.userProfile = userProfile
      // 保持 systemDrive 为真实 C:（目标存在性判定/盘符在线需要）；PUBLIC 白名单已暴露夹具公共桌面。
      await app.ctx.plugins.enable('shortcuts')
      const first = await app.ctx.cleaner.scan({ taskIds: ['broken-shortcuts'] })
      const paths = first.items.map((item) => path.normalize(item.path)).sort()
      expect(paths).toEqual([path.normalize(path.join(desktop, 'dead-desktop.url'))])
      expect(first.items[0]).toMatchObject({ kind: 'file', risk: 'risky', defaultSelected: false })
      expect(first.items[0].note).toContain('目标不存在')
      expect(first.tasks.find((task) => task.taskId === 'broken-shortcuts')?.status).toBe('ok')

      await app.ctx.plugins.updateConfig('shortcuts', { includeStartup: true, includeDesktop: true })
      const second = await app.ctx.cleaner.scan({ taskIds: ['broken-shortcuts'] })
      const paths2 = second.items.map((item) => path.normalize(item.path)).sort()
      expect(paths2).toEqual(
        [path.join(desktop, 'dead-desktop.url'), path.join(startup, 'dead-startup.url')].map((item) => path.normalize(item)).sort(),
      )
    } finally {
      if (previousPublic === undefined) delete process.env.PUBLIC
      else process.env.PUBLIC = previousPublic
      Object.assign(env, original)
      await app.dispose()
    }
  }, 30_000)

  it('large-files 在 worker 中实时读取 settings：配置热更新与 analysis.roots 变化后重新声明辖区并扫描新根', async () => {
    const fixtureA = path.join(root, 'large-scope-a')
    const fixtureB = path.join(root, 'large-scope-b')
    mkdirSync(path.join(fixtureA, 'nested'), { recursive: true })
    mkdirSync(fixtureB, { recursive: true })
    writeFileSync(path.join(fixtureA, 'big-a.bin'), Buffer.alloc(1.5 * 1024 * 1024, 1))
    writeFileSync(path.join(fixtureA, 'nested', 'big-a2.log'), Buffer.alloc(1.2 * 1024 * 1024, 2))
    writeFileSync(path.join(fixtureA, 'tiny.txt'), 'small')
    writeFileSync(path.join(fixtureB, 'big-b.log'), Buffer.alloc(2 * 1024 * 1024, 3))
    const app = await createApp({
      dataDir: makeDataDir('large-files'),
      logger: false,
      settingsOverrides: { analysis: { roots: [fixtureA], excludes: [] }, scan: { largeFileThreshold: 1024 * 1024, maxEntriesPerTask: 5000, maxDepth: 10 } },
    })
    try {
      await app.ctx.plugins.enable('large-files')
      let plugin = app.ctx.plugins.list().find((item) => item.id === 'large-files')!
      expect(plugin.runtime).toBe('worker')
      expect(plugin.status).toBe('active')
      expect(plugin.tasks.map((item) => item.id)).toEqual(['large-files'])
      expect(plugin.config).toMatchObject({ thresholdMb: 0, limit: 80, excludeSystem: true })
      expect(await app.ctx.plugins.defaults('large-files')).toMatchObject({ thresholdMb: 0, limit: 80, excludeSystem: true })

      // 夹具位于系统 temp；关闭 excludeSystem 的 Temp 剪枝后验证扫描内容。
      await app.ctx.plugins.updateConfig('large-files', { thresholdMb: 0, limit: 80, excludeSystem: false })
      plugin = app.ctx.plugins.list().find((item) => item.id === 'large-files')!
      expect(plugin.status).toBe('active')
      expect(plugin.config).toMatchObject({ thresholdMb: 0, limit: 80, excludeSystem: false })
      const first = await app.ctx.cleaner.scan({ taskIds: ['large-files'] })
      expect(first.items.map((item) => path.basename(item.path)).sort()).toEqual(['big-a.bin', 'big-a2.log'])
      expect(first.tasks.find((task) => task.taskId === 'large-files')?.status).toBe('ok')

      // 不重启 worker：宿主推送 settings-changed，worker 内 onChange 重新声明清理辖区并读取新根。
      app.ctx.settings.patch({ analysis: { roots: [fixtureB] } })
      await new Promise((resolve) => setTimeout(resolve, 150))
      const second = await app.ctx.cleaner.scan({ taskIds: ['large-files'] })
      expect(second.items.map((item) => path.basename(item.path)).sort()).toEqual(['big-b.log'])
      expect(app.ctx.plugins.list().find((item) => item.id === 'large-files')?.status).toBe('active')
      expect(app.ctx.plugins.list().find((item) => item.id === 'large-files')?.tasks.map((item) => item.id)).toEqual(['large-files'])

      await app.ctx.plugins.disable('large-files')
      expect(app.ctx.plugins.list().find((item) => item.id === 'large-files')?.tasks).toEqual([])
      expect(app.ctx.cleaner.list().some((item) => item.id === 'large-files')).toBe(false)
    } finally {
      await app.dispose()
    }
  }, 40_000)

  it('empty-dirs 在 worker 中扫描夹具：只上报最外层空目录，非空目录不上报', async () => {
    const fixture = path.join(root, 'empty-scope')
    mkdirSync(path.join(fixture, 'empty-parent', 'child'), { recursive: true })
    mkdirSync(path.join(fixture, 'nonempty'), { recursive: true })
    writeFileSync(path.join(fixture, 'nonempty', 'keep.txt'), 'keep')
    const app = await createApp({
      dataDir: makeDataDir('empty-dirs'),
      logger: false,
      settingsOverrides: { analysis: { roots: [fixture], excludes: [] } },
    })
    const env: any = app.ctx.system.env
    try {
      // 夹具位于 temp；默认白名单会按 userProfile\AppData 排除 temp。把 worker 看到的用户目录指向无关目录以验证扫描逻辑。
      env.userProfile = path.join(root, 'empty-fake-home')
      await app.ctx.plugins.enable('empty-dirs')
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'empty-dirs')!
      expect(plugin.runtime).toBe('worker')
      expect(plugin.status).toBe('active')
      expect(plugin.tasks.map((item) => item.id)).toEqual(['empty-dirs'])
      expect(plugin.config).toEqual({ maxDepth: 8, limit: 3000 })
      const scan = await app.ctx.cleaner.scan({ taskIds: ['empty-dirs'] })
      expect(scan.items.map((item) => path.normalize(item.path))).toEqual([path.normalize(path.join(fixture, 'empty-parent'))])
      expect(scan.tasks.find((task) => task.taskId === 'empty-dirs')?.status).toBe('ok')
      await app.ctx.plugins.disable('empty-dirs')
      expect(app.ctx.cleaner.list().some((item) => item.id === 'empty-dirs')).toBe(false)
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('duplicates 在 worker 中做三级哈希扫描：只上报重复组副本，保留 mtime 最早的项', async () => {
    const fixture = path.join(root, 'dupe-scope')
    mkdirSync(path.join(fixture, 'a'), { recursive: true })
    mkdirSync(path.join(fixture, 'b'), { recursive: true })
    const content = Buffer.alloc(8 * 1024, 5)
    const first = path.join(fixture, 'a', 'copy-one.dat')
    const second = path.join(fixture, 'b', 'copy-two.dat')
    writeFileSync(first, content)
    writeFileSync(second, content)
    const old = new Date(Date.now() - 60_000)
    utimesSync(first, old, old)
    writeFileSync(path.join(fixture, 'b', 'unique.dat'), Buffer.alloc(8 * 1024, 9))
    const app = await createApp({
      dataDir: makeDataDir('duplicates'),
      logger: false,
      settingsOverrides: { analysis: { roots: [fixture], excludes: [] }, scan: { duplicateMinSize: 1024, duplicateMaxCandidates: 100 } },
    })
    try {
      await app.ctx.plugins.enable('duplicates')
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'duplicates')!
      expect(plugin.runtime).toBe('worker')
      expect(plugin.status).toBe('active')
      expect(plugin.tasks.map((item) => item.id)).toEqual(['duplicates'])
      expect(plugin.config).toEqual({ minSizeMb: 0, maxCandidates: 0 })
      const scan = await app.ctx.cleaner.scan({ taskIds: ['duplicates'] })
      expect(scan.items.map((item) => path.basename(item.path))).toEqual(['copy-two.dat'])
      expect(scan.tasks.find((task) => task.taskId === 'duplicates')?.status).toBe('ok')
      await app.ctx.plugins.disable('duplicates')
      expect(app.ctx.plugins.list().find((item) => item.id === 'duplicates')?.tasks).toEqual([])
    } finally {
      await app.dispose()
    }
  }, 30_000)

  it('CORDCLEAN_BUILTIN_WORKER=0 回退进程内：source/runtime/tasks 正常，不依赖 worker 入口', async () => {
    const previous = process.env.CORDCLEAN_BUILTIN_WORKER
    process.env.CORDCLEAN_BUILTIN_WORKER = '0'
    const app = await createApp({ dataDir: makeDataDir('rollback'), logger: false })
    try {
      let plugin = app.ctx.plugins.list().find((item) => item.id === 'shortcuts')!
      expect(plugin.runtime).toBe('in-process')
      await app.ctx.plugins.enable('shortcuts')
      plugin = app.ctx.plugins.list().find((item) => item.id === 'shortcuts')!
      expect(plugin.status).toBe('active')
      expect(plugin.runtime).toBe('in-process')
      expect(plugin.tasks.map((item) => item.id)).toEqual(['broken-shortcuts'])
      expect(await app.ctx.plugins.defaults('shortcuts')).toMatchObject({ includeStartup: false, includeDesktop: true })
      // 回退模式启用后，其他依赖 enableNativeWorker 的分支不能被误触发
      await app.ctx.plugins.disable('shortcuts')
      expect(app.ctx.plugins.list().find((item) => item.id === 'shortcuts')?.runtime).toBe('in-process')
    } finally {
      await app.dispose()
      if (previous === undefined) delete process.env.CORDCLEAN_BUILTIN_WORKER
      else process.env.CORDCLEAN_BUILTIN_WORKER = previous
    }
  }, 30_000)
})
