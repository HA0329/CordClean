import { describe, expect, it } from 'vitest'
import { normalizeConfig } from '@cordclean/plugin-ai'
import { estimateTokens, fitContextSectionsToBudget } from '../packages/plugins/ai/src/service.ts'

describe('AI 输入/输出 token 容量', () => {
  it('默认输入与输出预算均为 60000', () => {
    const config = normalizeConfig({})
    expect(config.maxInputTokens).toBe(60_000)
    expect(config.maxTokens).toBe(60_000)
  })

  it('把用户设置的输入/输出预算限制在 60000 到 320000', () => {
    expect(normalizeConfig({ maxInputTokens: 1, maxTokens: 1 })).toMatchObject({ maxInputTokens: 60_000, maxTokens: 60_000 })
    expect(normalizeConfig({ maxInputTokens: 900_000, maxTokens: 900_000 })).toMatchObject({ maxInputTokens: 320_000, maxTokens: 320_000 })
    expect(normalizeConfig({ maxInputTokens: 180_000, maxTokens: 240_000 })).toMatchObject({ maxInputTokens: 180_000, maxTokens: 240_000 })
  })

  it('长上下文预算按用户设置裁剪可选上下文，而不是固定 64K', () => {
    const sections = [{ id: 'long', title: '长上下文', lines: ['x'.repeat(120_000)] }]
    const result = fitContextSectionsToBudget(sections, 'fixed', 100_000)
    expect(result.estimatedTokens).toBeLessThanOrEqual(100_000)
    expect(result.estimatedTokens).toBeGreaterThan(30_000)
  })

  it('中日韩字符按保守比例估算', () => {
    expect(estimateTokens('清理建议与系统缓存')).toBeGreaterThan(10)
  })
})
