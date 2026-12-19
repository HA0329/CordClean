import { describe, expect, it } from 'vitest'
import { aiModelCapabilityAdvisories } from '../packages/ui/src/views/ai-view-model.ts'

describe('AI 模型能力提示', () => {
  it('明确不支持图片输入时提示用户移除截图或切换模型', () => {
    const hints = aiModelCapabilityAdvisories({
      model: { id: 'text-only', inputModalities: ['text'] },
      hasImage: true,
    })
    expect(hints.some((hint) => hint.tone === 'warning' && hint.message.includes('图片输入'))).toBe(true)
  })

  it('能力字段缺失时不假定模型支持视觉', () => {
    const hints = aiModelCapabilityAdvisories({ model: { id: 'unknown' }, hasImage: true })
    expect(hints).toHaveLength(1)
    expect(hints[0]?.tone).toBe('info')
  })

  it('把 medium 按当前接口映射语义视为 high', () => {
    const hints = aiModelCapabilityAdvisories({
      model: { id: 'reasoner', effortLevels: ['high'] },
      requestedEffort: 'medium',
    })
    expect(hints).toHaveLength(0)
  })

  it('输出 token 超过模型明确上限时警告，但不改写配置', () => {
    const hints = aiModelCapabilityAdvisories({
      model: { id: 'small', maxOutputTokens: 4096 },
      requestedMaxTokens: 8192,
    })
    expect(hints).toHaveLength(1)
    expect(hints[0]?.message).toContain('超过模型目录上限')
  })

  it('输入与输出预算超过模型上下文窗口时给出提示', () => {
    const hints = aiModelCapabilityAdvisories({
      model: { id: 'small-window', contextWindow: 100_000 },
      requestedMaxInputTokens: 60_000,
      requestedMaxTokens: 60_000,
    })
    expect(hints.some((hint) => hint.message.includes('上下文窗口'))).toBe(true)
  })

  it('模型不在目录中时明确能力未知', () => {
    expect(aiModelCapabilityAdvisories({ model: null })).toHaveLength(1)
  })
})
