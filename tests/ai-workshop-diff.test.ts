import { describe, expect, it } from 'vitest'
import { buildLineDiff } from '../packages/ui/src/views/ai-workshop-view-model.ts'

describe('AI workshop line diff', () => {
  it('marks inserted and removed lines', () => {
    const rows = buildLineDiff('alpha\nremove\nomega', 'alpha\nadd\nomega')
    expect(rows.some((row) => row.kind === 'remove' && row.line === 'remove')).toBe(true)
    expect(rows.some((row) => row.kind === 'add' && row.line === 'add')).toBe(true)
    expect(rows.filter((row) => row.kind === 'same').map((row) => row.line)).toEqual(['alpha', 'omega'])
  })
  it('handles empty and identical files', () => {
    expect(buildLineDiff('', '')).toHaveLength(1)
    expect(buildLineDiff('a\nb', 'a\nb').every((row) => row.kind === 'same')).toBe(true)
  })
  it('uses bounded fallback for large files', () => {
    const before = Array.from({ length: 600 }, (_, i) => `line-${i}`).join('\n')
    const after = before.replace('line-300', 'changed-300')
    const rows = buildLineDiff(before, after)
    expect(rows.some((row) => row.kind === 'remove' && row.line === 'line-300')).toBe(true)
    expect(rows.some((row) => row.kind === 'add' && row.line === 'changed-300')).toBe(true)
  })
})
