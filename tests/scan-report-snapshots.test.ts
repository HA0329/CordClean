import { describe, expect, it } from 'vitest'
import { appendScanSnapshot, compareScanSnapshots, createScanSnapshot, parseScanSnapshots, SCAN_SNAPSHOT_LIMIT } from '../packages/ui/src/views/scan-report-snapshots.ts'
import type { ScanReport } from '@cordclean/shared'

function report(scanId: string, ids: string[], bytes: number): ScanReport {
  return {
    scanId, startedAt: 1000, elapsedMs: 20,
    stats: { files: ids.length, dirs: 0, bytes, errors: 0, truncated: false },
    errors: [], tasks: [{ taskId: 'task', status: 'ok', items: ids.length, bytes, elapsedMs: 20 }], cancelled: false,
    completeness: { status: 'complete', requestedTasks: 1, settledTasks: 1, partialTasks: 0, failedTasks: 0, skippedTasks: 0, errorCount: 0, errorsTruncated: false, reasons: [] },
    coverage: { declaredRoots: 1, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0, unsupportedRoots: 0, incompleteRoots: 0, roots: [{ path: 'C:/private-root', status: 'scanned' }], excludedCount: 2, excludedSamples: [{ path: 'C:/private-root/.git', reason: 'default' }], incompleteReasons: [], samplesTruncated: false },
    items: ids.map((id) => ({ id, taskId: 'task', path: `C:/private/${id}`, name: `secret-${id}`, size: 1, risk: 'safe' } as any)),
  }
}

describe('scan report snapshots', () => {
  it('stores summary and stable identifiers but excludes paths and names', () => {
    const snapshot = createScanSnapshot(report('a', ['one'], 10))!
    expect(snapshot.items[0].id).toBe('one')
    expect(JSON.stringify(snapshot)).not.toContain('C:/private')
    expect(JSON.stringify(snapshot)).not.toContain('secret-one')
    expect(JSON.stringify(snapshot)).not.toContain('private-root')
    expect(snapshot.coverage).toMatchObject({ declaredRoots: 1, scannedRoots: 1, excludedCount: 2 })
    expect(snapshot.completenessStatus).toBe('complete')
  })
  it('compares stable IDs and reports incomplete snapshots as non-authoritative', () => {
    const a = createScanSnapshot(report('a', ['one', 'two'], 20))!
    const b = createScanSnapshot(report('b', ['two', 'three'], 30))!
    expect(compareScanSnapshots(b, a)).toMatchObject({ added: 1, removed: 1, unchanged: 1, bytesDelta: 10, comparable: true })
    b.itemSetTruncated = true
    expect(compareScanSnapshots(b, a).comparable).toBe(false)
    b.itemSetTruncated = false
    b.completenessStatus = 'partial'
    expect(compareScanSnapshots(b, a).comparable).toBe(false)
  })
  it('deduplicates scan IDs, caps retention and tolerates corrupt storage', () => {
    const first = createScanSnapshot(report('same', [], 0))!
    expect(appendScanSnapshot([first], first)).toHaveLength(1)
    let rows = [] as ReturnType<typeof appendScanSnapshot>
    for (let i = 0; i < SCAN_SNAPSHOT_LIMIT + 2; i++) rows = appendScanSnapshot(rows, { ...first, scanId: String(i), startedAt: i })
    expect(rows).toHaveLength(SCAN_SNAPSHOT_LIMIT)
    expect(parseScanSnapshots('{broken')).toEqual([])
  })
  it('does not compare snapshots whose stored coverage counters contradict completeness', () => {
    const a = createScanSnapshot(report('a', ['one'], 10))!
    const b = createScanSnapshot(report('b', ['two'], 10))!
    b.coverage!.declaredRoots = 2
    expect(compareScanSnapshots(b, a).comparable).toBe(false)
  })

})
