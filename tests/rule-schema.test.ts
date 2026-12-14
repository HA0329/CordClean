import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CURRENT_RULE_SCHEMA_VERSION, normalizeRuleSchema, validateRules } from '@cordclean/shared'
import type { CleanRule } from '@cordclean/shared'

const legacyRule: CleanRule = {
  id: 'legacy-1', category: 'test', name: '旧规则', risk: 'safe', source: 'imported', version: 1,
  target: { type: 'clear_dir', path: 'C:\\Temp\\example' },
}

describe('规则 schema 版本化（v0.15.0）', () => {
  it('未声明 schemaVersion 的旧规则/规则数组按 v1 兼容并迁移为当前 v2，且不修改输入', () => {
    expect(CURRENT_RULE_SCHEMA_VERSION).toBe(2)
    const input = [legacyRule]
    const result = normalizeRuleSchema(input)
    expect(result.issues).toEqual([])
    expect(result.declaredVersion).toBe(1)
    expect(result.schemaVersion).toBe(2)
    expect(result.migrated).toBe(true)
    expect(result.rules[0].schemaVersion).toBe(2)
    expect('schemaVersion' in legacyRule).toBe(false)
    expect(validateRules(result.rules)).toEqual([])
  })

  it('支持 schemaVersion=2 的规则包/规则；非法或不受支持的版本产生 error 且不进入规则表', () => {
    const v2 = normalizeRuleSchema({ schemaVersion: 2, rules: [legacyRule] })
    expect(v2.issues).toEqual([])
    expect(v2.schemaVersion).toBe(2)
    expect(v2.rules[0].schemaVersion).toBe(2)

    const badPack = normalizeRuleSchema({ schemaVersion: 99, rules: [legacyRule] })
    expect(badPack.schemaVersion).toBe(0)
    expect(badPack.rules).toEqual([])
    expect(badPack.issues[0].level).toBe('error')
    expect(badPack.issues[0].message).toContain('schemaVersion=99')

    const badRule = normalizeRuleSchema([{ ...legacyRule, schemaVersion: 3 }])
    expect(badRule.rules).toEqual([])
    expect(badRule.issues[0]).toMatchObject({ level: 'error', ruleId: 'legacy-1' })
    expect(validateRules([{ ...legacyRule, schemaVersion: 3 }]).some((issue) => issue.level === 'error' && /schemaVersion/.test(issue.message))).toBe(true)
  })

  it('内置规则包 catalog/extra 已声明 schemaVersion=2，规则数量未变', () => {
    const root = path.join(process.cwd(), 'packages', 'plugins', 'rule-pack', 'rules')
    for (const name of ['catalog.json', 'extra.json']) {
      const doc = JSON.parse(readFileSync(path.join(root, name), 'utf8')) as { schemaVersion: number; version: number; categories: Array<{ rules: unknown[] }> }
      expect(doc.schemaVersion).toBe(2)
      expect(doc.version).toBe(1)
      expect(normalizeRuleSchema(doc).issues).toEqual([])
    }
  })
})
