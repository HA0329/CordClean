import { describe, expect, it } from 'vitest'
import { applyJournalEvent, markAbandonedSessions, summarizeInterruptedSessions, reconcileJournalItem, type JournalSession } from '../packages/host/src/clean-session-journal.ts'

describe('clean session crash journal', () => {
  it('tracks item transitions and completed sessions', () => {
    let sessions = applyJournalEvent([], { phase: 'start', sessionId: 'c1', startedAt: 10, taskIds: ['cache'], items: [{ itemId: 'i1', taskId: 'cache' }] }, 10)
    sessions = applyJournalEvent(sessions, { phase: 'item-start', sessionId: 'c1', itemId: 'i1', taskId: 'cache' }, 11)
    sessions = applyJournalEvent(sessions, { phase: 'item-done', sessionId: 'c1', itemId: 'i1', taskId: 'cache', status: 'success' }, 12)
    sessions = applyJournalEvent(sessions, { phase: 'finish', sessionId: 'c1', outcome: 'completed' }, 13)
    expect(sessions[0].status).toBe('completed')
    expect(sessions[0].items[0].state).toBe('success')
    expect(summarizeInterruptedSessions(sessions)).toHaveLength(0)
  })

  it('marks an abandoned session interrupted and exposes uncertain running items without replay', () => {
    const running: JournalSession[] = [{ sessionId: 'c2', startedAt: 20, taskIds: ['cache'], status: 'running', items: [
      { itemId: 'done', taskId: 'cache', state: 'success' },
      { itemId: 'active', taskId: 'cache', state: 'running' },
      { itemId: 'waiting', taskId: 'cache', state: 'pending' },
    ] }]
    const recovered = markAbandonedSessions(running, 30)
    const [summary] = summarizeInterruptedSessions(recovered)
    expect(summary).toMatchObject({ status: 'interrupted', completed: 1, running: 1, pending: 1, uncertainItemIds: ['active'] })
    expect(recovered[0].items[1].state).toBe('running')
  })


  it('persists local file identity snapshots through journal events', () => {
    const snapshot = { path: 'C:/cache/a.tmp', kind: 'file' as const, size: 12, mtimeMs: 100, ctimeMs: 90, dev: 1, ino: 2, mode: 0o100644 }
    const sessions = applyJournalEvent([], { phase: 'start', sessionId: 'c-snapshot', items: [{ itemId: 'i1', taskId: 'cache', snapshot }] }, 1)
    expect(sessions[0].items[0].snapshot).toEqual(snapshot)
  })

  it('keeps only the newest twenty sessions', () => {
    let sessions: JournalSession[] = []
    for (let i = 0; i < 25; i++) sessions = applyJournalEvent(sessions, { phase: 'start', sessionId: `c${i}`, items: [] }, i)
    expect(sessions).toHaveLength(20)
    expect(sessions[0].sessionId).toBe('c24')
  })
})


describe('interrupted clean reconciliation', () => {
  const base = { itemId: 'i1', taskId: 'cache', journalState: 'running' as const }
  it('distinguishes a quarantine item that is actually present from ordinary path checks', () => {
    expect(reconcileJournalItem({ ...base, audit: { path: 'C:/cache/a', status: 'success', mode: 'quarantine' }, quarantineAvailable: true }).state).toBe('quarantined-available')
  })

  it('distinguishes unchanged and changed file identity snapshots', () => {
    expect(reconcileJournalItem({ ...base, audit: { path: 'x', status: 'failed', mode: 'quarantine' }, filesystemState: 'unchanged' }).state).toBe('present-unchanged')
    expect(reconcileJournalItem({ ...base, audit: { path: 'x', status: 'failed', mode: 'quarantine' }, filesystemState: 'changed' }).state).toBe('present-changed')
  })

  it('does not infer deletion from a missing path', () => {
    const result = reconcileJournalItem({ ...base, audit: { path: 'C:/cache/a', status: 'success', mode: 'quarantine' }, filesystemState: 'missing' })
    expect(result.state).toBe('missing')
    expect(result.recovery).toContain('不能据此断定')
  })
  it('keeps recycle, permanent-delete and plugin recovery boundaries explicit', () => {
    expect(reconcileJournalItem({ ...base, audit: { path: 'x', status: 'success', mode: 'recycle' } }).state).toBe('recycle-manual')
    expect(reconcileJournalItem({ ...base, audit: { path: 'x', status: 'success', mode: 'delete' } }).state).toBe('permanent-unrecoverable')
    expect(reconcileJournalItem({ ...base, audit: { path: 'x', status: 'success' } }).state).toBe('plugin-specific')
  })
  it('does not overstate inaccessible or absent audit evidence', () => {
    expect(reconcileJournalItem({ ...base, audit: { path: 'x', status: 'success', mode: 'quarantine' }, filesystemState: 'inaccessible' }).state).toBe('inaccessible')
    expect(reconcileJournalItem({ ...base }).state).toBe('unknown')
  })
})
