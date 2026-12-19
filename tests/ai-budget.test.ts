import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import aiPlugin from '@cordclean/plugin-ai'
import { estimateTokens, fitContextSectionsToBudget } from '../packages/plugins/ai/src/service.ts'
import { createSandbox, manifestOf } from './helpers.ts'

const sandbox = createSandbox()

describe('AI token 预算', () => {
  it('估算 token 并暴露模型上限', async () => {
    expect(estimateTokens('abcdefg')).toBe(2)
    const app = await createApp({
      dataDir: path.join(sandbox.dataDir, 'budget'),
      logger: false,
      loadPlugins: true,
      manifest: manifestOf([{ id: 'ai', plugin: aiPlugin }]),
      settingsOverrides: { plugins: { ai: { enabled: true, config: { apiKey: 'test', model: 'deepseek-flash', baseUrl: 'http://127.0.0.1:1' } } } },
    })
    try {
      const status = app.ctx.ai!.status()
      expect(status.contextWindow).toBe(1_048_576)
      expect(status.maxOutputTokens).toBe(393_216)
      expect(estimateTokens('x'.repeat(1000))).toBe(286)
      expect(estimateTokens('清理建议与系统缓存')).toBeGreaterThan(10)
    } finally {
      await app.dispose()
    }
  })

  it('先保留固定安全提示词，再按预算裁剪可选上下文', () => {
    const sections = [
      { id: 'apps', title: '软件清单', lines: ['软件 A：2 GB', '软件 B：1 GB'] },
      { id: 'hotspots', title: '磁盘热点', lines: ['临时缓存：500 MB', '浏览器缓存：300 MB'] },
    ]
    const result = fitContextSectionsToBudget(sections, '固定安全规则'.repeat(20), 250)
    expect(result.text).toContain('补充上下文')
    expect(result.estimatedTokens).toBeLessThanOrEqual(250)
    expect(result.usedProviderIds.length).toBeGreaterThan(0)
    const tiny = fitContextSectionsToBudget(sections, '固定安全规则'.repeat(20), 2)
    expect(tiny.usedProviderIds).toEqual([])
    expect(tiny.text).toBe('')
  })
})
