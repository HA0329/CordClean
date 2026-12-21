import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import type { AiPluginDraft } from '@cordclean/shared'
import {
  createHandlers,
  normalizePluginId,
  synthesizePluginManifest,
  validateAiPluginPackage,
  writeAiPluginPackage,
  type HandlerMap,
  type ShellAdapter,
} from '@cordclean/host'
import { normalizePluginFiles, normalizePluginManifest } from '@cordclean/plugin-ai'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-ai-plugin-package-'))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

const shell: ShellAdapter = { electron: false, async openPath() {}, async openDataDir() {} }

const CODE = `export const name = 'ai-pkg-demo'
export const kind = 'cleaner'
export const inject = ['cleaner', 'system']
export function apply(ctx) {
  ctx.cleaner.define({
    id: 'ai-pkg-task',
    name: 'AI 包任务',
    category: 'apps',
    risk: 'safe',
    targets: [],
    scan(scan) { scan.emit({ path: 'C:/tmp/ai-pkg.log', size: 2 }) },
  })
}
`

function draft(overrides: Partial<AiPluginDraft> = {}): AiPluginDraft {
  return {
    name: 'ai-pkg-demo',
    code: CODE,
    notes: '',
    dependencies: {},
    mode: 'native',
    kind: 'cleaner',
    format: 'package',
    ...overrides,
  }
}

async function boot(name: string): Promise<{ app: App; handlers: HandlerMap; dataDir: string }> {
  const dataDir = path.join(root, name)
  const app = await createApp({ dataDir, manifest: [], logger: false })
  const handlers = createHandlers({ ctx: app.ctx, dataDir, version: app.version, bootMs: app.bootMs, shell })
  return { app, handlers, dataDir }
}

describe('AI 工坊 → v2 插件包', () => {
  it('单文件草稿合成合法 v2 清单（服务从 inject 提取）', () => {
    const files = { 'index.mjs': CODE }
    const manifest = synthesizePluginManifest(draft(), '0.5.18', files)
    expect(manifest.id).toBe('ai-pkg-demo')
    expect(manifest.apiVersion).toBe(2)
    expect(manifest.engines.cordclean).toBe('^0.5.18')
    expect(manifest.permissions.services).toEqual(['cleaner', 'system'])
    expect(manifest.client?.mode).toBe('declarative')
  })

  it('files 含 client/index.html 时自动声明 page 客户端', () => {
    const files = { 'index.mjs': CODE, 'client/index.html': '<!doctype html><title>x</title>' }
    const manifest = synthesizePluginManifest(draft(), '0.5.18', files)
    expect(manifest.client?.mode).toBe('page')
    expect(manifest.client?.entry).toBe('client/index.html')
  })

  it('engines 不兼容时自动修正并给出 warning', async () => {
    const result = await validateAiPluginPackage(
      draft({
        manifest: {
          id: 'ai-pkg-demo',
          name: 'AI 包示例',
          version: '1.0.0',
          apiVersion: 2,
          engines: { cordclean: '>=1.0.0' },
          kind: 'cleaner',
          entry: 'index.mjs',
          permissions: { services: ['cleaner'], fsRoots: [], network: false, subprocess: false },
        },
        files: [{ path: 'index.mjs', content: CODE }],
      }),
      '0.6.7',
    )
    expect(result.manifest?.engines.cordclean).toBe('^0.6.7')
    expect(result.warnings.join(' ')).toContain('engines.cordclean')
  })

  it('保留合法的 contributes 预览，且校验规范化不改写传入草稿', async () => {
    const raw = draft({
      manifest: {
        id: 'ai-pkg-demo',
        name: 'AI 包示例',
        version: '1.0.0',
        apiVersion: 2,
        engines: { cordclean: '>=0.5.0' },
        kind: 'cleaner',
        entry: 'index.mjs',
        permissions: {
          services: ['cleaner', 'system', 'not-a-real-service'],
          fsRoots: ['../outside'],
          network: 'yes',
          subprocess: 0,
        },
        contributes: { slots: ['demo-slot'], commands: ['refresh'], unknown: ['x'] },
      } as any,
      files: [{ path: 'index.mjs', content: CODE }],
    })
    const before = JSON.stringify(raw)
    const result = await validateAiPluginPackage(raw, '0.5.18')
    expect(result.ok, JSON.stringify(result.errors)).toBe(true)
    expect(result.manifest?.contributes).toEqual({ slots: ['demo-slot'], commands: ['refresh'] })
    expect(result.manifest?.permissions).toMatchObject({ services: ['cleaner', 'system'], fsRoots: [], network: false, subprocess: false })
    expect(JSON.stringify(raw)).toBe(before)
  })

  it('安装前会检查所有 helper 模块语法，而不只检查入口', async () => {
    const result = await validateAiPluginPackage(
      draft({
        code: `import './lib/helper.mjs'\n${CODE}`,
        files: [
          { path: 'index.mjs', content: `import './lib/helper.mjs'\n${CODE}` },
          { path: 'lib/helper.mjs', content: 'export const broken = (' },
        ],
      }),
      '0.6.7',
    )
    expect(result.ok).toBe(false)
    expect(result.errors.join(' ')).toContain('文件语法错误 lib/helper.mjs')
  })

  it('安装前拒绝无法解析的包内相对 import', async () => {
    const result = await validateAiPluginPackage(
      draft({
        code: `import './lib/not-found.mjs'\n${CODE}`,
        files: [{ path: 'index.mjs', content: `import './lib/not-found.mjs'\n${CODE}` }],
      }),
      '0.6.7',
    )
    expect(result.ok).toBe(false)
    expect(result.errors.join(' ')).toContain('无法在插件包内解析')
  })

  it('client 页面使用错误 bridge 协议时校验失败', async () => {
    const badHtml = `<script>parent.postMessage({type:'cordclean/plugin-page',action:'resolve',requestId:'1'},'*')</script>`
    const result = await validateAiPluginPackage(
      draft({
        files: [
          { path: 'index.mjs', content: CODE },
          { path: 'client/index.html', content: badHtml },
        ],
      }),
      '0.6.7',
    )
    expect(result.ok).toBe(false)
    expect(result.errors.join(' ')).toContain('bridge')
  })

  it('非法插件名被规范化为合法 id', () => {
    expect(normalizePluginId('AI 插件！')).toBe('ai')
    expect(normalizePluginId('')).toBe('ai-plugin')
    expect(normalizePluginId('X'.repeat(100))).toBe('x'.repeat(40))
  })

  it('校验：合法单文件/多文件/带依赖通过，越界路径与坏清单被拒绝', async () => {
    const single = await validateAiPluginPackage(draft(), '0.5.18')
    expect(single.errors).toEqual([])
    expect(single.ok).toBe(true)
    expect(single.manifest?.id).toBe('ai-pkg-demo')

    const multi = await validateAiPluginPackage(
      draft({ files: [{ path: 'index.mjs', content: CODE }, { path: 'client/index.html', content: '<html></html>' }] }),
      '0.5.18',
    )
    expect(multi.errors).toEqual([])
    expect(multi.manifest?.client?.mode).toBe('page')

    const withDeps = await validateAiPluginPackage(draft({ dependencies: { 'is-number': '^7.0.0' } }), '0.5.18')
    expect(withDeps.ok).toBe(true)
    expect(withDeps.manifest?.dependencies).toEqual({ 'is-number': '^7.0.0' })
    expect((await validateAiPluginPackage(draft({ files: [{ path: '../evil.mjs', content: CODE }] }), '0.5.18')).ok).toBe(false)
    // AI 生成清单不完整/版本不匹配时会被自动补齐并提示，而不是直接判失败
    const repaired = await validateAiPluginPackage(draft({ manifest: { apiVersion: 1 } as any }), '0.5.18')
    expect(repaired.ok).toBe(true)
    expect(repaired.manifest?.apiVersion).toBe(2)
    expect(repaired.manifest?.engines.cordclean).toBe('^0.5.18')
    expect(repaired.warnings.some((warning) => warning.includes('修正') || warning.includes('补齐'))).toBe(true)
  })

  it('解析模型输出的 files / manifest', () => {
    expect(
      normalizePluginFiles([
        { path: 'index.mjs', content: 'x' },
        { path: '', content: 'y' },
        'bad',
      ]),
    ).toEqual([{ path: 'index.mjs', content: 'x' }])
    expect(normalizePluginManifest({ id: 'x' })).toEqual({ id: 'x' })
    expect(normalizePluginManifest('bad')).toBeUndefined()
  })

  it('RPC：校验 → 安装（要求权限确认）→ 插件出现在列表', async () => {
    const { app, handlers } = await boot('rpc')
    try {
      const validation = await handlers['ai/plugin/validate']({
        code: CODE,
        native: true,
        format: 'package',
      })
      expect(validation.ok).toBe(true)

      await expect(
        handlers['ai/plugin/install']({ name: 'ai-pkg-demo', code: CODE, format: 'package', native: true }),
      ).rejects.toThrow(/权限/)

      const result = await handlers['ai/plugin/install']({
        name: 'ai-pkg-demo',
        code: CODE,
        format: 'package',
        native: true,
        acknowledgePermissions: true,
      })
      expect(result.id).toBe('external:ai-pkg-demo')
      expect(result.manifest?.apiVersion).toBe(2)
      expect(existsSync(result.path)).toBe(true)
      const listed = app.ctx.plugins.list().find((item) => item.id === 'external:ai-pkg-demo')
      expect(listed?.manifest?.id).toBe('ai-pkg-demo')
      expect(app.ctx.cleaner.list().some((task) => task.id === 'ai-pkg-task')).toBe(true)

      await handlers['plugins/uninstall-package']({ id: 'external:ai-pkg-demo' })
      expect(app.ctx.plugins.list().some((item) => item.id === 'external:ai-pkg-demo')).toBe(false)
    } finally {
      await app.dispose()
    }
  })

  it('依赖的 AI 草稿：校验通过、安装需确认依赖、staging 钩子在包内安装 node_modules', async () => {
    const depCode = "import isNumber from 'is-number'\n" + CODE
    const deps = { 'is-number': '^7.0.0' }
    const { app, handlers, dataDir } = await boot('deps')
    try {
      const validation = await handlers['ai/plugin/validate']({
        code: depCode,
        dependencies: deps,
        format: 'package',
        native: true,
      })
      expect(validation.ok).toBe(true)

      await expect(
        handlers['ai/plugin/install']({
          name: 'ai-pkg-deps',
          code: depCode,
          dependencies: deps,
          format: 'package',
          native: true,
          acknowledgePermissions: true,
        }),
      ).rejects.toThrow(/依赖/)

      const pkgValidation = await validateAiPluginPackage(
        draft({ name: 'ai-pkg-deps', code: depCode, dependencies: deps }),
        app.version,
      )
      expect(pkgValidation.ok).toBe(true)
      const sourceDir = path.join(root, 'deps-src')
      await writeAiPluginPackage(sourceDir, pkgValidation)
      const installed = await app.ctx.plugins.installPackage!(sourceDir, {
        enable: false,
        prepareStaging: async (stagingDir) => {
          const depDir = path.join(stagingDir, 'node_modules', 'is-number')
          mkdirSync(depDir, { recursive: true })
          writeFileSync(path.join(depDir, 'package.json'), JSON.stringify({ name: 'is-number', version: '7.0.0' }))
          writeFileSync(path.join(depDir, 'index.js'), 'export default function () { return true }')
        },
      })
      expect(installed.manifest.dependencies).toEqual(deps)
      expect(existsSync(path.join(dataDir, 'plugins', installed.manifest.id, 'node_modules', 'is-number', 'index.js'))).toBe(true)
    } finally {
      await app.dispose()
    }
  })

  it('RPC：多文件包（含客户端页面）校验通过', async () => {
    const { app, handlers } = await boot('rpc-multi')
    try {
      const validation = await handlers['ai/plugin/validate']({
        code: CODE,
        native: true,
        format: 'package',
        files: [
          { path: 'index.mjs', content: CODE },
          { path: 'client/index.html', content: '<!doctype html><title>multi</title>' },
        ],
      })
      expect(validation.ok).toBe(true)
      expect(validation.errors).toEqual([])
    } finally {
      await app.dispose()
    }
  })
})
