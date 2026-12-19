import { getScanCompleteness, type ScanReport } from '@cordclean/shared'

export const SCAN_SNAPSHOT_STORAGE_KEY = 'cordclean.scan-report-snapshots.v1'
export const SCAN_SNAPSHOT_LIMIT = 10
export const SCAN_SNAPSHOT_ITEM_LIMIT = 2_000

export interface ScanReportSnapshot {
  scanId: string
  startedAt: number
  elapsedMs: number
  stats: { files: number; dirs: number; bytes: number; errors: number; truncated: boolean }
  tasks: Array<{ taskId: string; status: string; items: number; bytes: number; elapsedMs: number }>
  completenessStatus?: string
  coverage?: { declaredRoots: number; scannedRoots: number; inaccessibleRoots: number; excludedRoots: number; unsupportedRoots: number; incompleteRoots: number; excludedCount: number }
  /** Only stable identifiers and metadata are stored; absolute paths and item names are deliberately excluded. */
  items: Array<{ id: string; taskId: string; size: number; risk: string }>
  itemSetTruncated: boolean
}

export function createScanSnapshot(report: ScanReport): ScanReportSnapshot | undefined {
  if (!report || typeof report.scanId !== 'string' || !report.scanId.trim() || !Number.isFinite(report.startedAt)) return undefined
  const sourceItems = Array.isArray(report.items) ? report.items : []
  const items = sourceItems.slice(0, SCAN_SNAPSHOT_ITEM_LIMIT).flatMap((item) => {
    if (!item || typeof item.id !== 'string' || !item.id) return []
    return [{ id: item.id.slice(0, 160), taskId: String(item.taskId ?? '').slice(0, 120), size: Number.isFinite(item.size) && item.size > 0 ? Math.round(item.size) : 0, risk: String(item.risk ?? 'unknown').slice(0, 40) }]
  })
  return {
    scanId: report.scanId.slice(0, 160),
    startedAt: report.startedAt,
    elapsedMs: Number.isFinite(report.elapsedMs) && report.elapsedMs > 0 ? Math.round(report.elapsedMs) : 0,
    stats: {
      files: Math.max(0, Math.round(report.stats?.files ?? 0)),
      dirs: Math.max(0, Math.round(report.stats?.dirs ?? 0)),
      bytes: Math.max(0, Math.round(report.stats?.bytes ?? 0)),
      errors: Math.max(0, Math.round(report.stats?.errors ?? 0)),
      truncated: report.stats?.truncated === true,
    },
    completenessStatus: getScanCompleteness(report).status,
    ...(report.coverage ? { coverage: {
      declaredRoots: report.coverage.declaredRoots, scannedRoots: report.coverage.scannedRoots,
      inaccessibleRoots: report.coverage.inaccessibleRoots, excludedRoots: report.coverage.excludedRoots,
      unsupportedRoots: report.coverage.unsupportedRoots, incompleteRoots: report.coverage.incompleteRoots,
      excludedCount: report.coverage.excludedCount,
    } } : {}),
    tasks: (Array.isArray(report.tasks) ? report.tasks : []).slice(0, 256).map((task) => ({
      taskId: String(task.taskId ?? '').slice(0, 120), status: String(task.status ?? 'unknown').slice(0, 40),
      items: Math.max(0, Math.round(task.items ?? 0)), bytes: Math.max(0, Math.round(task.bytes ?? 0)), elapsedMs: Math.max(0, Math.round(task.elapsedMs ?? 0)),
    })),
    items,
    itemSetTruncated: sourceItems.length > SCAN_SNAPSHOT_ITEM_LIMIT,
  }
}

export function parseScanSnapshots(raw: string | null): ScanReportSnapshot[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((row): row is ScanReportSnapshot => {
      if (!row || typeof row !== 'object') return false
      const value = row as ScanReportSnapshot
      return typeof value.scanId === 'string' && Number.isFinite(value.startedAt)
        && !!value.stats && Number.isFinite(value.stats.bytes) && Number.isFinite(value.stats.files)
        && Number.isFinite(value.stats.dirs) && Number.isFinite(value.stats.errors)
        && Array.isArray(value.items) && value.items.every((item) => item && typeof item.id === 'string')
        && Array.isArray(value.tasks)
    }).slice(0, SCAN_SNAPSHOT_LIMIT)
  } catch { return [] }
}

export function appendScanSnapshot(rows: readonly ScanReportSnapshot[], next: ScanReportSnapshot): ScanReportSnapshot[] {
  if (rows.some((row) => row.scanId === next.scanId)) return [...rows]
  return [next, ...rows].sort((a, b) => b.startedAt - a.startedAt).slice(0, SCAN_SNAPSHOT_LIMIT)
}

export interface ScanSnapshotDiff {
  added: number
  removed: number
  unchanged: number
  currentBytes: number
  previousBytes: number
  bytesDelta: number
  comparable: boolean
}

function snapshotHasCompleteEvidence(snapshot: ScanReportSnapshot): boolean {
  const coverage = snapshot.coverage
  if (snapshot.completenessStatus !== 'complete' || snapshot.stats.errors > 0 || snapshot.stats.truncated) return false
  if (!snapshot.tasks.length || snapshot.tasks.some((task) => task.status !== 'ok')) return false
  if (!coverage) return false
  const classified = coverage.scannedRoots + coverage.inaccessibleRoots + coverage.excludedRoots + coverage.unsupportedRoots + coverage.incompleteRoots
  return classified === coverage.declaredRoots
    && coverage.inaccessibleRoots === 0
    && coverage.unsupportedRoots === 0
    && coverage.incompleteRoots === 0
}

export function compareScanSnapshots(current: ScanReportSnapshot, previous: ScanReportSnapshot): ScanSnapshotDiff {
  const currentIds = new Set(current.items.map((item) => item.id))
  const previousIds = new Set(previous.items.map((item) => item.id))
  let added = 0
  let removed = 0
  for (const id of currentIds) if (!previousIds.has(id)) added++
  for (const id of previousIds) if (!currentIds.has(id)) removed++
  return {
    added, removed, unchanged: [...currentIds].filter((id) => previousIds.has(id)).length,
    currentBytes: current.stats.bytes, previousBytes: previous.stats.bytes,
    bytesDelta: current.stats.bytes - previous.stats.bytes,
    comparable: !current.itemSetTruncated && !previous.itemSetTruncated && !current.stats.truncated && !previous.stats.truncated
      && snapshotHasCompleteEvidence(current) && snapshotHasCompleteEvidence(previous),
  }
}
