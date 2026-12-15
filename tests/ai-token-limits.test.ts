import { describe, expect, it } from 'vitest'
import { jsonResponseLimit, normalizeConfig, streamResponseLimit } from '@cordclean/plugin-ai'
import { AI_INTERFACE_LIMITS } from '@cordclean/shared'
import { estimateTokens, fitContextSectionsToBudget } from '../packages/plugins/ai/src/service.ts'

describe('AI 输入/输出 token 容量', () => {
  it('默认输入 262144 / 输出 131072（面向更强模型的 v0.20.2 下限）', () => {
    const config = normalizeConfig({})
    expect(config.maxInputTokens).toBe(AI_INTERFACE_LIMITS.maxInputTokens.default)
    expect(config.maxInputTokens).toBe(262_144)
    expect(config.maxTokens).toBe(AI_INTERFACE_LIMITS.maxTokens.default)
    expect(config.maxTokens).toBe(131_072)
    expect(config.timeoutMs).toBe(300_000)
    expect(config.retries).toBe(2)
  })

  it('把用户设置的输入预算限制在 131072–4194304、输出预算限制在 131072–1048576', () => {
    expect(normalizeConfig({ maxInputTokens: 1, maxTokens: 1 })).toMatchObject({
      maxInputTokens: AI_INTERFACE_LIMITS.maxInputTokens.min,
      maxTokens: AI_INTERFACE_LIMITS.maxTokens.min,
    })
    expect(normalizeConfig({ maxInputTokens: 9_000_000, maxTokens: 9_000_000 })).toMatchObject({
      maxInputTokens: AI_INTERFACE_LIMITS.maxInputTokens.max,
      maxTokens: AI_INTERFACE_LIMITS.maxTokens.max,
    })
    expect(normalizeConfig({ maxInputTokens: 500_000, maxTokens: 600_000 })).toMatchObject({ maxInputTokens: 500_000, maxTokens: 600_000 })
    expect(normalizeConfig({ maxInputTokens: 180_000, maxTokens: 240_000 })).toMatchObject({ maxInputTokens: 180_000, maxTokens: 240_000 })
  })

  it('超时与重试上下限放宽：10s–30min / 0–10 次', () => {
    expect(normalizeConfig({ timeoutMs: 1, retries: -5 })).toMatchObject({ timeoutMs: 10_000, retries: 0 })
    expect(normalizeConfig({ timeoutMs: 9_000_000, retries: 99 })).toMatchObject({ timeoutMs: 1_800_000, retries: 10 })
    expect(normalizeConfig({ timeoutMs: 600_000, retries: 8 })).toMatchObject({ timeoutMs: 600_000, retries: 8 })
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

  it('流式/非流式响应字节上限随新 token 预算同步放宽', () => {
    // 131072 token 预算的流式响应至少 16MB；1M token 预算上限到 256MB，非流式上限 64MB。
    expect(streamResponseLimit(AI_INTERFACE_LIMITS.maxTokens.default)).toBeGreaterThanOrEqual(AI_INTERFACE_LIMITS.streamMaxBytes.min)
    expect(streamResponseLimit(1_048_576)).toBe(AI_INTERFACE_LIMITS.streamMaxBytes.max)
    expect(jsonResponseLimit(AI_INTERFACE_LIMITS.maxTokens.default)).toBeGreaterThanOrEqual(AI_INTERFACE_LIMITS.jsonMaxBytes.min)
    expect(jsonResponseLimit(5_000_000)).toBe(AI_INTERFACE_LIMITS.jsonMaxBytes.max)
  })
})
