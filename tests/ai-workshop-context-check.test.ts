import { describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import aiWorkshopPlugin from '@cordclean/plugin-ai-workshop'
import { createHandlers } from '@cordclean/host'
import type { SdkContextCheckReport } from '@cordclean/shared'
import { createSandbox, manifestOf } from './helpers.ts'
import path from 'node:path'
import { rmSync } from 'node:fs'

const sandbox = createSandbox()

async function boot(): Promise<App> {
  return createApp({
    dataDir: path.join(sandbox.dataDir, `ctx-${Date.now()}-${Math.random().toString(36).slice(2)}`),
    logger: false,
    loadPlugins: true,
    manifest: manifestOf([{ id: 'ai-workshop', plugin: aiWorkshopPlugin }]),
    settingsOverrides: {
      plugins: {
        'ai-workshop': {
          enabled: true,
          config: { apiKey: 'test-key', baseUrl: 'http://127.0.0.1:1', model: 'mock-model', timeoutMs: 100, retries: 0 },
        },
      },
    },
  })
}

function blockedReport(): SdkContextCheckReport {
  return {
    status: 'stale',
    projectVersion: '0.6.15',
    sdkVersion: 'sdk-stale',
    schemaVersion: 1,
    rulesVersion: 'round48.4',
    checkedAt: Date.now(),
    requiredTopics: ['scan'],
    requiredScope: ['cleanup-execution'],
    missing: [],
    conflicts: [],
    staleItems: ['source-stale-TaskScanContext'],
    restrictedScope: [],
    blockedCapabilities: ['cleanup-execution', 'code-generation'],
    issues: [{ id: 'source-stale', category: 'source', severity: 'blocking', message: '源码哈希过期，需重新生成 SDK' }],
    canGenerate: false,
  }
}

describe('48.5 AI 工坊生成前强制上下文检查', () => {
  it('RPC 可返回可信上下文检查结果，cleaner 当前源码为 complete', async () => {
    const app = await boot()
    try {
      const handlers = createHandlers({
        ctx: app.ctx,
        dataDir: app.dataDir,
        version: app.version,
        bootMs: app.bootMs,
        shell: { electron: false, async openPath() {}, async openDataDir() {} } as any,
      })
      const report = await handlers['ai/workshop/context-check']({ requirement: '写一个清理临时文件的插件', profile: 'cleaner' })
      expect(report.status).toBe('complete')
      expect(report.canGenerate).toBe(true)
      expect(report.requiredTopics).toContain('scan')
      expect(report.sdkVersion).toMatch(/^sdk-/)
    } finally {
      await app.dispose()
    }
  })

  it('后端 draftPlugin 在 AI 请求前 fail-closed，不能靠前端绕过', async () => {
    const app = await boot()
    try {
      const service = (app.ctx as any).aiWorkshop
      let networkCalls = 0
      const originalFetch = globalThis.fetch
      globalThis.fetch = (async () => { networkCalls++; throw new Error('should not fetch') }) as any
      service.contextCheck = () => blockedReport()
      try {
        await expect(service.draftPlugin('写一个清理临时文件的插件')).rejects.toThrow(/工程上下文检查未通过/)
        // 连已批准计划回传入口也要重新检查。
        await expect(service.draftPlugin('写一个清理临时文件的插件', 'cleaner', {
          schemaVersion: 1, summary: 'test', kind: 'cleaner', services: ['cleaner'],
          permissions: { network: false, subprocess: false }, dependencies: [],
          files: [{ path: 'index.mjs', purpose: '入口' }], scanScope: ['temp'], ui: 'none', risks: [], tests: [],
        })).rejects.toThrow(/工程上下文检查未通过/)
        await expect(service.planPlugin('写一个清理临时文件的插件')).rejects.toThrow(/工程上下文检查未通过/)
        await expect(service.repairFile({
          requirement: '修复清理插件', filePath: 'index.mjs', content: 'export const name = "x"', errors: [],
        })).rejects.toThrow(/工程上下文检查未通过/)
        expect(networkCalls).toBe(0)
      } finally {
        globalThis.fetch = originalFetch
      }
    } finally {
      await app.dispose()
    }
  })

  it('上下文 complete 后仍保留原有 API Key 检查（不把检查当授权）', async () => {
    const app = await boot()
    try {
      const service = (app.ctx as any).aiWorkshop
      service.contextCheck = () => ({
        ...blockedReport(),
        status: 'complete',
        canGenerate: true,
        blockedCapabilities: [],
        issues: [],
      })
      // complete 只代表上下文齐全，不代表 Key/安装/执行授权；没有 Key 仍应 AUTH。
      const originalResolve = service.resolveKey
      service.resolveKey = () => ''
      try {
        await expect(service.draftPlugin('写一个清理临时文件的插件')).rejects.toMatchObject({ code: 'AUTH' })
      } finally {
        service.resolveKey = originalResolve
      }
    } finally {
      await app.dispose()
    }
  })
})

// 避免 sandbox 残留污染后续测试文件（Vitest 文件级隔离）。
import { afterAll } from 'vitest'
afterAll(() => rmSync(sandbox.root, { recursive: true, force: true }))
