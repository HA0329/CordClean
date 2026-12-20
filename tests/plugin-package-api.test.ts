import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import { createHandlers, type HandlerMap, type ShellAdapter } from '@cordclean/host'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-pkg-api-'))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

const shell: ShellAdapter = { electron: false, async openPath() {}, async openDataDir() {} }

const CODE = `export const name = 'pkg-api-demo'
export const inject = ['cleaner']
export function apply(ctx) {
  ctx.effect(() => ctx.cleaner.define({
    id: 'pkg-api-task',
    name: 'API 包任务',
    category: 'system',
    risk: 'safe',
    targets: [],
    async scan(scanCtx) { scanCtx.emit({ path: 'C:/cordclean-test/api.log', size: 2 }) },
  }))
}
`

function makePackage(id: string, overrides: Record<string, unknown> = {}, code = CODE): string {
  const dir = path.join(root, 'sources', id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    path.join(dir, 'plugin.json'),
    JSON.stringify(
      {
        id,
        name: `API 插件包 ${id}`,
        version: '1.0.0',
        apiVersion: 2,
        engines: { cordclean: '>=0.5.0 <1.0.0' },
        kind: 'cleaner',
        entry: 'index.mjs',
        client: { mode: 'declarative' },
        permissions: { services: ['cleaner', 'ui'], fsRoots: [], network: false, subprocess: false },
        ...overrides,
      },
      null,
      2,
    ),
    'utf8',
  )
  writeFileSync(path.join(dir, 'index.mjs'), code, 'utf8')
  return dir
}

async function boot(name: string): Promise<{ app: App; handlers: HandlerMap }> {
  const dataDir = path.join(root, 'data', name)
  mkdirSync(dataDir, { recursive: true })
  const app = await createApp({ dataDir, manifest: [], logger: false })
  const handlers = createHandlers({ ctx: app.ctx, dataDir, version: app.version, bootMs: app.bootMs, shell })
  return { app, handlers }
}

describe('v2 插件包 RPC', () => {
  it('inspect-package 返回清单、权限与空错误列表', async () => {
    const { app, handlers } = await boot('inspect')
    try {
      const review = await handlers['plugins/inspect-package']({ path: makePackage('pkg-api-demo') })
      expect(review.manifest?.id).toBe('pkg-api-demo')
      expect(review.manifest?.permissions.services).toEqual(['cleaner', 'ui'])
      expect(review.errors).toEqual([])
      expect(review.warnings).toEqual([])
      expect(review.installedVersion).toBeUndefined()
    } finally {
      await app.dispose()
    }
  })

  it('inspect-package 对非法清单返回错误而不是抛异常', async () => {
    const { app, handlers } = await boot('inspect-bad')
    try {
      const review = await handlers['plugins/inspect-package']({ path: makePackage('pkg-bad', { apiVersion: 1 }) })
      expect(review.errors.map((item) => item.code)).toContain('unsupported-api-version')
      expect(review.manifest).toBeUndefined()
    } finally {
      await app.dispose()
    }
  })

  it('inspect-package 对不兼容 engines 返回错误', async () => {
    const { app, handlers } = await boot('inspect-compat')
    try {
      const review = await handlers['plugins/inspect-package']({
        path: makePackage('pkg-future', { engines: { cordclean: '>=9.0.0 <10.0.0' } }),
      })
      expect(review.errors.map((item) => item.code)).toContain('engines-mismatch')
      expect(review.manifest?.id).toBe('pkg-future')
    } finally {
      await app.dispose()
    }
  })

  it('install-package 安装后可在 plugins/list 中看到', async () => {
    const { app, handlers } = await boot('install')
    try {
      const result = await handlers['plugins/install-package']({ path: makePackage('pkg-install'), acknowledgePermissions: true })
      expect(result.id).toBe('external:pkg-install')
      const list = await handlers['plugins/list'](undefined as never)
      const plugin = list.find((item) => item.id === 'external:pkg-install')
      expect(plugin).toBeDefined()
      expect(plugin!.manifest?.id).toBe('pkg-install')
      expect(plugin!.enabled).toBe(true)
    } finally {
      await app.dispose()
    }
  })

  it('install-package 拒绝不兼容插件与重复安装', async () => {
    const { app, handlers } = await boot('install-reject')
    try {
      await expect(
        handlers['plugins/install-package']({
          path: makePackage('pkg-incompatible', { engines: { cordclean: '>=9.0.0' } }),
          acknowledgePermissions: true,
        }),
      ).rejects.toBeDefined()

      const source = makePackage('pkg-twice')
      await handlers['plugins/install-package']({ path: source, acknowledgePermissions: true })
      await expect(handlers['plugins/install-package']({ path: source, acknowledgePermissions: true })).rejects.toBeDefined()
    } finally {
      await app.dispose()
    }
  })

  it('uninstall-package 卸载后列表消失，package-problems 可查询', async () => {
    const { app, handlers } = await boot('uninstall')
    try {
      expect(await handlers['plugins/package-problems'](undefined as never)).toEqual([])
      await handlers['plugins/install-package']({ path: makePackage('pkg-uninstall'), acknowledgePermissions: true })
      await handlers['plugins/uninstall-package']({ id: 'external:pkg-uninstall' })
      const list = await handlers['plugins/list'](undefined as never)
      expect(list.some((item) => item.id === 'external:pkg-uninstall')).toBe(false)
    } finally {
      await app.dispose()
    }
  })

  it('install-package 需要显式权限确认，未确认时不落盘', async () => {
    const { app, handlers } = await boot('install-ack')
    const source = makePackage('pkg-ack')
    try {
      await expect(
        (handlers['plugins/install-package'] as any)({ path: source }),
      ).rejects.toThrow(/权限|确认/)
      const list = await handlers['plugins/list'](undefined as never)
      expect(list.some((item) => item.id === 'external:pkg-ack')).toBe(false)
      expect(existsSync(path.join(root, 'data', 'install-ack', 'plugins', 'pkg-ack'))).toBe(false)
    } finally {
      await app.dispose()
    }
  })

  it('install-native 需要确认并先做静态校验，危险代码在 import 前被拒绝', async () => {
    const { app, handlers } = await boot('native-gate')
    const safeFile = path.join(root, 'sources', 'native-safe.mjs')
    const dangerFile = path.join(root, 'sources', 'native-danger.mjs')
    writeFileSync(
      safeFile,
      `export const name = 'native-safe'\nexport const description = 'gate test'\nexport function apply() {}\n`,
      'utf8',
    )
    ;(globalThis as any).__ccNativeGateExecuted = false
    writeFileSync(
      dangerFile,
      `import { rmSync } from 'node:fs'\nexport const name = 'native-danger'\nglobalThis.__ccNativeGateExecuted = true\nexport function apply() { rmSync('C:/cordclean-test/should-not-run') }\n`,
      'utf8',
    )
    try {
      await expect(
        (handlers['plugins/install-native'] as any)({ path: safeFile }),
      ).rejects.toThrow(/权限|确认/)
      await expect(
        handlers['plugins/install-native']({ path: dangerFile, acknowledgePermissions: true }),
      ).rejects.toThrow(/静态校验|禁止/)
      expect((globalThis as any).__ccNativeGateExecuted).toBe(false)
      expect((await handlers['plugins/list'](undefined as never)).some((item) => item.id === 'external:native-danger')).toBe(false)
      const installed = await handlers['plugins/install-native']({ path: safeFile, acknowledgePermissions: true })
      expect(installed.id).toBe('external:native-safe')
      await handlers['plugins/uninstall']({ id: 'external:native-safe' })
    } finally {
      await app.dispose()
    }
  })

  it('plugins/install 旧式 worker 入口同样需要确认并先做静态校验', async () => {
    const { app, handlers } = await boot('worker-gate')
    const safeFile = path.join(root, 'sources', 'worker-safe.mjs')
    const dangerFile = path.join(root, 'sources', 'worker-danger.mjs')
    writeFileSync(
      safeFile,
      `export default { name: 'worker-safe', capabilities: { fsRoots: [] }, setup() {} }\n`,
      'utf8',
    )
    writeFileSync(
      dangerFile,
      `export default { name: 'worker-danger', setup() { eval('1 + 1') } }\n`,
      'utf8',
    )
    try {
      await expect(
        (handlers['plugins/install'] as any)({ path: safeFile }),
      ).rejects.toThrow(/权限|确认/)
      await expect(
        handlers['plugins/install']({ path: dangerFile, acknowledgePermissions: true }),
      ).rejects.toThrow(/静态校验|禁止/)
      expect((await handlers['plugins/list'](undefined as never)).some((item) => item.id === 'external:worker-danger')).toBe(false)
      await handlers['plugins/install']({ path: safeFile, acknowledgePermissions: true })
      expect((await handlers['plugins/list'](undefined as never)).some((item) => item.id === 'external:worker-safe')).toBe(true)
      await handlers['plugins/uninstall']({ id: 'external:worker-safe' })
    } finally {
      await app.dispose()
    }
  })

  it('plugins/bundle 返回声明式官方 bundle 的 locale/icon/detail 元信息', async () => {
    const { app, handlers } = await boot('official-bundle')
    try {
      const zh = await handlers['plugins/bundle']({ language: 'zh-CN' })
      expect(zh.id).toBe('official')
      expect(zh.locale).toBe('zh-CN')
      expect(zh.title).toBe('CordClean 官方清理套件')
      expect(zh.pluginIds).toContain('rule-pack')
      expect(zh.pluginIds).toHaveLength(13)
      expect(zh.iconDataUrl).toMatch(/^data:image\/svg\+xml;base64,/)
      expect(zh.detail?.source).toBe('docs/DETAIL.zh-CN.md')
      expect(zh.detail?.content).toContain('声明式')
      const en = await handlers['plugins/bundle']({ language: 'en-US' })
      expect(en.locale).toBe('en-US')
      expect(en.title).toBe('CordClean official cleanup bundle')
      expect(en.detail?.content).toContain('Membership is declared')
      expect(en.availableLocales).toEqual(['en-US', 'zh-CN'])
    } finally {
      await app.dispose()
    }
  })
})
