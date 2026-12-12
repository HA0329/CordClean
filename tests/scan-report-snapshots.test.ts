import { describe, expect, it } from 'vitest'
import { appendScanSnapshot, compareScanSnapshots, createScanSnapshot, parseScanSnapshots, SCAN_SNAPSHOT_LIMIT } from '../packages/ui/src/views/scan-report-snapshots.ts'
import type { ScanReport } from '@cordclean/shared'

function report(scanId: string, ids: string[], bytes: number): ScanReport {
  return {
    scanId, startedAt: 1000, elapsedMs: 20,
    stats: { files: ids.length, dirs: 0, bytes, errors: 0, truncated: false },
    errors: [], tasks: [], cancelled: false,
    items: ids.map((id) => ({ id, taskId: 'task', path: `C:/private/${id}`, name: `secret-${id}`, size: 1, risk: 'safe' } as any)),
  }
}

describe('scan report snapshots', () => {
  it('stores summary and stable identifiers but excludes paths and names', () => {
    const snapshot = createScanSnapshot(report('a', ['one'], 10))!
    expect(snapshot.items[0].id).toBe('one')
    expect(JSON.stringify(snapshot)).not.toContain('C:/private')
    expect(JSON.stringify(snapshot)).not.toContain('secret-one')
  })
  it('compares stable IDs and reports incomplete snapshots as non-authoritative', () => {
    const a = createScanSnapshot(report('a', ['one', 'two'], 20))!
    const b = createScanSnapshot(report('b', ['two', 'three'], 30))!
    expect(compareScanSnapshots(b, a)).toMatchObject({ added: 1, removed: 1, unchanged: 1, bytesDelta: 10, comparable: true })
    b.itemSetTruncated = true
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
})
