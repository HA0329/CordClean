import { describe, expect, it } from 'vitest'
import type { CleanItem, ScanReport } from '@cordclean/shared'
import { buildCleanPreflight, buildMaintenancePlanPreview } from '../packages/ui/src/views/clean-preflight.ts'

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

  it('统计不可逆项与不可恢复字节数，并标记为需要额外确认', () => {
    const items = [item('normal', 'safe', 100), { ...item('recycle', 'caution', 300), irreversible: true }]
    const result = buildCleanPreflight({ selectedIds: ['normal', 'recycle'], currentItems: items, scan: { ...scan, items, stats: { ...scan.stats, bytes: 400 } }, configuredMode: 'quarantine' })
    expect(result.irreversible).toBe(1)
    expect(result.irreversibleBytes).toBe(300)
    expect(result.requiresExtraAttention).toBe(true)
    const plan = buildMaintenancePlanPreview({ preflight: result, currentItems: items, selectedIds: ['normal', 'recycle'] })
    expect(plan.extraConfirmation.join('\n')).toContain('不可恢复')
  })

  it('warns on incomplete scans and distinguishes permanent deletion', () => {
    const partial = { ...scan, cancelled: true, stats: { ...scan.stats, errors: 2, truncated: true } }
    const result = buildCleanPreflight({ selectedIds: ['a'], currentItems: [item('a'), item('b', 'risky')], scan: partial, configuredMode: 'delete' })
    expect(result.modeLabel).toBe('永久删除')
    expect(result.recoverability).toBe('permanent')
    expect(result.scanWarnings).toHaveLength(3)
    expect(result.requiresExtraAttention).toBe(true)
  })

  it('v0.24.0 维护计划预览：操作数/项目构成/预计释放/风险/永久删除额外确认/失效选择', () => {
    const items: CleanItem[] = [
      item('file-1', 'safe', 100),
      { ...item('registry-1', 'risky', 200), kind: 'registry' },
      { ...item('dir-1', 'caution', 50), kind: 'directory' },
    ]
    const report: ScanReport = { ...scan, items, stats: { ...scan.stats, files: 1, dirs: 1, bytes: 350 } }
    const preflight = buildCleanPreflight({ selectedIds: ['file-1', 'registry-1', 'dir-1', 'gone'], currentItems: items, scan: report, configuredMode: 'delete' })
    const plan = buildMaintenancePlanPreview({ preflight, currentItems: items, selectedIds: ['file-1', 'registry-1', 'dir-1', 'gone'], taskCount: 2 })
    expect(plan.readOnly).toBe(true)
    expect(plan.operations).toBe(3)
    expect(plan.bytes).toBe(350)
    expect(plan.taskCount).toBe(2)
    expect(plan.itemKinds).toEqual({ file: 1, directory: 1, registry: 1, other: 0 })
    expect(plan.modeLabel).toBe('永久删除')
    expect(plan.recoverability).toBe('permanent')
    expect(plan.irreversible).toBe(true)
    expect(plan.risk).toEqual({ safe: 1, caution: 1, risky: 1 })
    expect(plan.extraConfirmation.join('\n')).toContain('永久删除')
    expect(plan.extraConfirmation.join('\n')).toContain('高风险')
    expect(plan.extraConfirmation.join('\n')).toContain('选择已失效')
    expect(plan.requiresExtraAttention).toBe(true)
  })

  it('v0.24.0 维护计划预览：可恢复模式与 dryRun 说明，不把受保护项计入计划', () => {
    const items = [item('a'), item('b', 'safe', 100, true)]
    const preflight = buildCleanPreflight({ selectedIds: ['a', 'b'], currentItems: items, scan, configuredMode: 'quarantine' })
    const plan = buildMaintenancePlanPreview({ preflight, currentItems: items, selectedIds: ['a', 'b'], dryRun: true })
    expect(plan.operations).toBe(1)
    expect(plan.bytes).toBe(100)
    expect(plan.recoverability).toBe('quarantine')
    expect(plan.recoverabilityLabel).toContain('隔离区')
    expect(plan.irreversible).toBe(false)
    expect(plan.extraConfirmation.join('\n')).toContain('仅预演')
    expect(plan.extraConfirmation.join('\n')).toContain('选择已失效')
  })
})
