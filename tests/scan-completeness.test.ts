import { describe, expect, it } from 'vitest'
import { getScanCompleteness, type ScanReport } from '@cordclean/shared'

function report(overrides: Partial<ScanReport> = {}): ScanReport {
  return {
    scanId: 'scan', startedAt: 1, elapsedMs: 1, items: [],
    stats: { files: 0, dirs: 0, bytes: 0, errors: 0, truncated: false },
    errors: [], tasks: [{ taskId: 'task.a', status: 'ok', items: 0, bytes: 0, elapsedMs: 1 }], cancelled: false,
    ...overrides,
  }
}

describe('scan completeness contract', () => {
  it('marks an explicitly settled, error-free task set complete', () => {
    expect(getScanCompleteness(report()).status).toBe('complete')
  })

  it('does not infer complete when task coverage is missing', () => {
    expect(getScanCompleteness(report({ tasks: [] })).status).toBe('partial')
  })

  it('classifies task-level errors as partial even when the error detail list is empty', () => {
    const value = report({ stats: { files: 1, dirs: 0, bytes: 10, errors: 4, truncated: false }, errors: [], tasks: [{ taskId: 'task.a', status: 'partial', items: 1, bytes: 10, elapsedMs: 1, errorCount: 4 }] })
    const result = getScanCompleteness(value)
    expect(result.status).toBe('partial')
    expect(result.errorCount).toBe(4)
  })

  it('prioritizes cancellation and result limits over ordinary partial status', () => {
    expect(getScanCompleteness(report({ cancelled: true })).status).toBe('cancelled')
    expect(getScanCompleteness(report({ stats: { files: 0, dirs: 0, bytes: 0, errors: 0, truncated: true } })).status).toBe('limited')
  })

  it('fails closed for legacy reports without a completeness contract or task detail', () => {
    const legacy = report({ tasks: [] })
    expect(getScanCompleteness(legacy).status).toBe('partial')
  })
  it('treats explicit coverage gaps as incomplete', () => {
    const value = report({ coverage: {
      declaredRoots: 2, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0,
      unsupportedRoots: 0, incompleteRoots: 1,
      roots: [{ path: 'D:\\Data', status: 'scanned' }, { path: 'E:\\Data', status: 'incomplete', reason: 'depth limit' }],
      excludedCount: 3, excludedSamples: [], incompleteReasons: ['达到最大扫描深度'], samplesTruncated: false,
    } })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

  it('does not trust a complete status when coverage evidence contradicts it', () => {
    const value = report({
      completeness: { status: 'complete', requestedTasks: 1, settledTasks: 1, partialTasks: 0, failedTasks: 0, skippedTasks: 0, errorCount: 0, errorsTruncated: false, reasons: [] },
      coverage: { declaredRoots: 1, scannedRoots: 0, inaccessibleRoots: 1, excludedRoots: 0, unsupportedRoots: 0, incompleteRoots: 0, roots: [{ path: 'D:\\Missing', status: 'inaccessible' }], excludedCount: 0, excludedSamples: [], incompleteReasons: [], samplesTruncated: false },
    })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

  it('keeps intentional exclusions visible without treating them as a failure by themselves', () => {
    const value = report({ coverage: {
      declaredRoots: 1, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0,
      unsupportedRoots: 0, incompleteRoots: 0,
      roots: [{ path: 'D:\\Data', status: 'scanned' }],
      excludedCount: 4, excludedSamples: [{ path: 'D:\\Data\\.git', reason: '默认排除' }],
      incompleteReasons: [], samplesTruncated: false,
    } })
    expect(getScanCompleteness(value).status).toBe('complete')
  })

  it('does not trust complete when task statuses contradict the summary', () => {
    const value = report({
      completeness: { status: 'complete', requestedTasks: 1, settledTasks: 1, partialTasks: 0, failedTasks: 0, skippedTasks: 0, errorCount: 0, errorsTruncated: false, reasons: [] },
      tasks: [{ taskId: 'task.a', status: 'partial', items: 1, bytes: 1, elapsedMs: 1 }],
      coverage: { declaredRoots: 1, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0, unsupportedRoots: 0, incompleteRoots: 0, roots: [{ path: 'C:/data', status: 'scanned' }], excludedCount: 0, excludedSamples: [], incompleteReasons: [], samplesTruncated: false },
    })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

  it('does not trust complete when stats contain errors or cancellation', () => {
    const base = {
      completeness: { status: 'complete' as const, requestedTasks: 1, settledTasks: 1, partialTasks: 0, failedTasks: 0, skippedTasks: 0, errorCount: 0, errorsTruncated: false, reasons: [] },
      coverage: { declaredRoots: 1, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0, unsupportedRoots: 0, incompleteRoots: 0, roots: [{ path: 'C:/data', status: 'scanned' as const }], excludedCount: 0, excludedSamples: [], incompleteReasons: [], samplesTruncated: false },
    }
    expect(getScanCompleteness(report({ ...base, stats: { files: 1, dirs: 0, bytes: 1, errors: 1, truncated: false } })).status).toBe('partial')
    expect(getScanCompleteness(report({ ...base, cancelled: true })).status).toBe('cancelled')
  })

  it('requires coverage evidence for a new-format complete report', () => {
    const value = report({
      completeness: { status: 'complete', requestedTasks: 1, settledTasks: 1, partialTasks: 0, failedTasks: 0, skippedTasks: 0, errorCount: 0, errorsTruncated: false, reasons: [] },
    })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

  it('rejects inconsistent coverage counters', () => {
    const value = report({ coverage: {
      declaredRoots: 2, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0,
      unsupportedRoots: 0, incompleteRoots: 0, roots: [{ path: 'C:/data', status: 'scanned' }],
      excludedCount: 0, excludedSamples: [], incompleteReasons: [], samplesTruncated: false,
    } })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

  it('rejects mismatched requested/settled task counts in explicit completeness', () => {
    const value = report({
      completeness: { status: 'complete', requestedTasks: 2, settledTasks: 1, partialTasks: 0, failedTasks: 0, skippedTasks: 0, errorCount: 0, errorsTruncated: false, reasons: [] },
      coverage: { declaredRoots: 1, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0, unsupportedRoots: 0, incompleteRoots: 0, roots: [{ path: 'C:/data', status: 'scanned' }], excludedCount: 0, excludedSamples: [], incompleteReasons: [], samplesTruncated: false },
    })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

  it('requires every declared root sample unless the sample list is explicitly truncated', () => {
    const value = report({ coverage: {
      declaredRoots: 1, scannedRoots: 1, inaccessibleRoots: 0, excludedRoots: 0,
      unsupportedRoots: 0, incompleteRoots: 0, roots: [], excludedCount: 0,
      excludedSamples: [], incompleteReasons: [], samplesTruncated: false,
    } })
    expect(getScanCompleteness(value).status).toBe('partial')
  })

})
