/**
 * v0.27.0 文档单一来源标记工具（scripts/doc-markers.ts）的单元测试。
 * 真实文档同步的只读校验在 docs:sync:check（verify:checks 中），这里锁定纯函数语义。
 */
import { describe, expect, it } from 'vitest'
import { buildDocTokens, DOC_MARKER_RE, replaceDocMarkers, stripDocMarkers, type DocFactsShape } from '../scripts/doc-markers.ts'

const facts: DocFactsShape = {
  version: '1.2.3',
  plugins: { total: 12, defaultEnabled: 8 },
  tasks: 38,
  rpcMethods: 83,
  tests: { files: 147, cases: 1210 },
  rules: { totalCategories: 37, totalRules: 395, catalogCategories: 28, catalogRules: 265, extraCategories: 9, extraRules: 130 },
}

describe('文档单一来源标记', () => {
  it('buildDocTokens 从 package.json 版本 + facts 派生全部 token，版本不一致时报错', () => {
    const tokens = buildDocTokens('1.2.3', facts)
    expect(tokens.version).toBe('1.2.3')
    expect(tokens.releaseTag).toBe('v1.2.3')
    expect(tokens.versionCode).toBe('`1.2.3`')
    expect(tokens.catalogRules).toBe('265')
    expect(tokens.testCases).toBe('1210')
    expect(tokens.latestReleaseBlock).toContain('docs/release-notes-v1.2.3.md')
    expect(() => buildDocTokens('9.9.9', facts)).toThrow(/版本不一致/)
  })

  it('replaceDocMarkers 只改标记内部、支持 camelCase token、未知 token 报错并保持原文', () => {
    const input = '版本 <!--cc:releaseTag-->v0.1.0<!--/cc:releaseTag-->；测试 <!--cc:testCases-->1<!--/cc:testCases-->；未知 <!--cc:noSuchToken-->old<!--/cc:noSuchToken-->'
    const result = replaceDocMarkers(input, { releaseTag: 'v1.2.3', testCases: '1210' })
    expect(result.count).toBe(3)
    expect(result.text).toBe('版本 <!--cc:releaseTag-->v1.2.3<!--/cc:releaseTag-->；测试 <!--cc:testCases-->1210<!--/cc:testCases-->；未知 <!--cc:noSuchToken-->old<!--/cc:noSuchToken-->')
    expect(result.unknown).toEqual(['noSuchToken'])
    expect(result.used).toEqual(['releaseTag', 'testCases', 'noSuchToken'])
    expect(result.text.match(new RegExp(DOC_MARKER_RE.source, 'g'))?.length).toBe(3)
  })

  it('stripDocMarkers 还原渲染文本；重复同步幂等且不改标记外正文', () => {
    const tokens = buildDocTokens('1.2.3', facts)
    const raw = 'A <!--cc:plugins-->0<!--/cc:plugins--> 个插件 / <!--cc:versionCode-->`x`<!--/cc:versionCode-->'
    const first = replaceDocMarkers(raw, tokens)
    const second = replaceDocMarkers(first.text, tokens)
    expect(second.text).toBe(first.text)
    expect(stripDocMarkers(first.text)).toBe('A 12 个插件 / `1.2.3`')
    expect(stripDocMarkers('普通文本 <!-- 注释 --> 不变')).toBe('普通文本 <!-- 注释 --> 不变')
  })
})
