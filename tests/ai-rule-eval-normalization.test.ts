import { describe, expect, it } from 'vitest'
import { normalizeRuleEvalResults, normalizeRuleSuggestions, normalizeSuggestions, sanitizeAiDisplayText, toAiEvaluatorResult } from '@cordclean/plugin-ai'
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

  it('规则名称、分类标签和理由也会隐藏意外回显的凭据与本地路径', () => {
    const [suggestion] = normalizeRuleSuggestions([{
      name: '检查 C:\\Users\\alice\\secret',
      category: 'api_key=super-secret-value',
      categoryLabel: 'Bearer abcdefghijklmnop',
      risk: 'safe',
      target: { type: 'clear_dir', path: '%LOCALAPPDATA%/Example/Cache' },
      reason: '配置文件在 /home/alice/private/config.json',
    }])
    expect(suggestion.name).toContain('<本地路径>')
    expect(suggestion.category).toContain('<已隐藏>')
    expect(suggestion.categoryLabel).toContain('<已隐藏>')
    expect(suggestion.reason).toContain('<本地路径>')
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


describe('AI 评估器宿主映射', () => {
  it('模型漏项时 fail-closed，不把缺失结论转换为默认勾选', () => {
    expect(toAiEvaluatorResult({ risk: 'safe' })).toMatchObject({
      suggest: false,
      risk: 'safe',
      reason: 'AI 未给出该规则的结论，已关闭默认建议',
    })
  })

  it('受保护候选始终拒绝默认建议', () => {
    expect(toAiEvaluatorResult({ risk: 'safe', protected: true }, {
      suggest: true, risk: 'safe', reason: '模型认为安全',
    })).toMatchObject({ suggest: false, risk: 'safe' })
  })

  it('模型结论不能降低原规则风险，也不能让 caution 默认勾选', () => {
    expect(toAiEvaluatorResult({ risk: 'caution' }, {
      suggest: true, risk: 'safe', reason: '模型认为安全',
    })).toMatchObject({ suggest: false, risk: 'caution' })
  })
})


describe('AI 清理建议展示文本脱敏', () => {
  it('隐藏模型意外回显的 API 凭据和本地绝对路径', () => {
    expect(sanitizeAiDisplayText('请检查 C:\\Users\\alice\\AppData\\Local\\Cache', 200)).toContain('<本地路径>')
    expect(sanitizeAiDisplayText('C:\\Program Files\\Example\\Cache', 200)).toBe('<本地路径>')
    expect(sanitizeAiDisplayText('Bearer abcdefghijklmnop', 200)).toBe('Bearer <已隐藏>')
    expect(sanitizeAiDisplayText('key sk-abcdef1234567890', 200)).toContain('<已隐藏凭据>')
    expect(sanitizeAiDisplayText('api_key=super-secret-value', 200)).toContain('<已隐藏>')
    expect(sanitizeAiDisplayText('https://example.invalid/?token=super-secret-value', 200)).toContain('token=<已隐藏>')
    expect(sanitizeAiDisplayText('safe text', -1)).toBe('')
  })

  it('建议标题、理由和目标统一脱敏，路径目标不再展示', () => {
    const [item] = normalizeSuggestions([{
      title: '检查 C:\\Users\\alice\\secret',
      reason: 'Bearer abcdefghijklmnop',
      targets: ['C:\\Users\\alice\\Cache', '浏览器缓存'],
    }])
    expect(item.title).toContain('<本地路径>')
    expect(item.reason).toContain('<已隐藏>')
    expect(item.targets).toEqual(['浏览器缓存'])
  })
})
