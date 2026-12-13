import { describe, expect, it } from 'vitest'
import type { CleanItem, ScanReport } from '@cordclean/shared'
import { buildCleanPreflight } from '../packages/ui/src/views/clean-preflight.ts'

const item = (id: string, risk: CleanItem['risk'] = 'safe', size = 100, protectedItem = false): CleanItem => ({
  id, taskId: 'task.test', title: id, path: `C:/temp/${id}`, kind: 'file', size, risk,
  category: 'system', defaultSelected: false, protected: protectedItem,
})
const scan: ScanReport = {
  scanId: 'scan-1', startedAt: 1000, elapsedMs: 10, items: [item('a'), item('b', 'risky')],
  stats: { files: 2, dirs: 0, bytes: 200, errors: 0, truncated: false }, errors: [],
  tasks: [], cancelled: false,
}

describe('buildCleanPreflight', () => {
  it('summarizes only current, unprotected selections and identifies stale IDs', () => {
    const result = buildCleanPreflight({ selectedIds: ['a', 'b', 'gone'], currentItems: [item('a'), item('b', 'risky')], scan })
    expect(result.actionable).toBe(2)
    expect(result.staleSelection).toBe(1)
    expect(result.bytes).toBe(200)
    expect(result.byRisk).toEqual({ safe: 1, caution: 0, risky: 1 })
    expect(result.requiresExtraAttention).toBe(true)
  })

  it('does not count protected items and falls back to recycle when quarantine is disabled', () => {
    const result = buildCleanPreflight({ selectedIds: ['a'], currentItems: [item('a', 'safe', 100, true)], scan, configuredMode: 'quarantine', quarantineEnabled: false })
    expect(result.actionable).toBe(0)
    expect(result.mode).toBe('recycle')
    expect(result.staleSelection).toBe(1)
  })

  it('warns on incomplete scans and distinguishes permanent deletion', () => {
    const partial = { ...scan, cancelled: true, stats: { ...scan.stats, errors: 2, truncated: true } }
    const result = buildCleanPreflight({ selectedIds: ['a'], currentItems: [item('a'), item('b', 'risky')], scan: partial, configuredMode: 'delete' })
    expect(result.modeLabel).toBe('永久删除')
    expect(result.recoverability).toBe('permanent')
    expect(result.scanWarnings).toHaveLength(3)
    expect(result.requiresExtraAttention).toBe(true)
  })
})
