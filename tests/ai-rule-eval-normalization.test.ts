import { describe, expect, it } from 'vitest'
import { normalizeRuleEvalResults, normalizeRuleSuggestions, normalizeSuggestions } from '@cordclean/plugin-ai'
import type { RuleEvalInput } from '../packages/plugins/ai/src/service.ts'

const inputs: RuleEvalInput[] = [
  { ruleId: 'safe-rule', name: '安全缓存', category: 'cache', risk: 'safe', count: 2, bytes: 1024 },
  { ruleId: 'caution-rule', name: '谨慎数据', category: 'profile', risk: 'caution', count: 1, bytes: 2048 },
  { ruleId: 'risky-rule', name: '高风险数据', category: 'system', risk: 'risky', count: 1, bytes: 4096 },
]

describe('AI 规则评估结果归一化', () => {
  it('不允许模型降低规则声明的风险等级', () => {
    const result = normalizeRuleEvalResults(inputs, {
      items: [
        { ruleId: 'safe-rule', suggest: true, risk: 'safe', reason: '可清理' },
        { ruleId: 'caution-rule', suggest: true, risk: 'safe', reason: '模型认为安全' },
        { ruleId: 'risky-rule', suggest: true, risk: 'safe', reason: '模型认为安全' },
      ],
    })
    expect(result.get('safe-rule')).toMatchObject({ suggest: true, risk: 'safe' })
    expect(result.get('caution-rule')).toMatchObject({ suggest: false, risk: 'caution' })
    expect(result.get('risky-rule')).toMatchObject({ suggest: false, risk: 'risky' })
  })

  it('未知风险、缺失结论和重复结论均保守处理', () => {
    const result = normalizeRuleEvalResults(inputs, {
      items: [
        { ruleId: 'safe-rule', suggest: true, risk: 'unknown', reason: 'bad enum' },
        { ruleId: 'caution-rule', suggest: true, risk: 'safe' },
        { ruleId: 'caution-rule', suggest: true, risk: 'safe' },
        { ruleId: 'not-in-input', suggest: true, risk: 'safe' },
      ],
    })
    expect(result.get('safe-rule')).toMatchObject({ suggest: false, risk: 'caution' })
    expect(result.get('caution-rule')).toMatchObject({ suggest: false, risk: 'caution' })
    expect(result.get('risky-rule')).toMatchObject({ suggest: false, risk: 'risky' })
  })

  it('理由被限制长度，模型无法通过额外 ID 注入结论', () => {
    const result = normalizeRuleEvalResults(inputs.slice(0, 1), {
      items: [{ ruleId: 'safe-rule', suggest: true, risk: 'safe', reason: 'x'.repeat(500) }, { ruleId: 'other', suggest: true, risk: 'safe' }],
    })
    expect(result.get('safe-rule')?.reason).toHaveLength(120)
    expect(result.size).toBe(1)
  })
})


describe('AI 自定义规则建议归一化', () => {
  it('未知风险不再默认降为 safe，非法数值不会进入规则草稿', () => {
    const [suggestion] = normalizeRuleSuggestions([{
      name: '测试缓存',
      category: 'apps',
      risk: 'unexpected',
      target: {
        type: 'clear_dir',
        path: '%LOCALAPPDATA%/Example/Cache',
        olderThanDays: -4,
        minSizeMb: 'Infinity',
        maxDepth: 999,
      },
      reason: '仅测试',
    }])
    expect(suggestion.risk).toBe('caution')
    expect(suggestion.target).not.toHaveProperty('olderThanDays')
    expect(suggestion.target).not.toHaveProperty('minSizeMb')
    expect(suggestion.target).toHaveProperty('maxDepth', 64)
  })
})


describe('AI 清理建议字段边界', () => {
  it('无限/异常估算空间不会污染结果数据', () => {
    const [infinite, malformed] = normalizeSuggestions([
      { estimatedBytes: Number.POSITIVE_INFINITY, confidence: 4 },
      { estimatedBytes: 'not-a-number', confidence: -2 },
    ])
    expect(infinite.estimatedBytes).toBe(0)
    expect(infinite.confidence).toBe(1)
    expect(malformed.estimatedBytes).toBe(0)
    expect(malformed.confidence).toBe(0)
  })
})
