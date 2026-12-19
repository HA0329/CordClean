/** Durable clean-session journal model. It never authorizes replay or deletion. */
export type JournalItemState = 'pending' | 'running' | 'success' | 'failed' | 'skipped' | 'vanished'
export interface FileIdentitySnapshot { path: string; kind: 'file' | 'directory' | 'symlink' | 'other'; size: number; mtimeMs: number; ctimeMs: number; dev: number; ino: number; mode: number }
export interface JournalItem { itemId: string; taskId: string; state: JournalItemState; message?: string; snapshot?: FileIdentitySnapshot }
export interface JournalSession { sessionId: string; startedAt: number; taskIds: string[]; status: 'running' | 'completed' | 'interrupted'; items: JournalItem[]; finishedAt?: number }
export interface JournalEvent {
  phase: 'start' | 'item-start' | 'item-done' | 'finish'
  sessionId: string
  startedAt?: number
  taskIds?: string[]
  items?: Array<{ itemId: string; taskId: string; snapshot?: FileIdentitySnapshot }>
  itemId?: string
  taskId?: string
  status?: 'success' | 'failed' | 'skipped' | 'vanished'
  message?: string
  outcome?: 'completed' | 'interrupted'
}

export function applyJournalEvent(source: JournalSession[], event: JournalEvent, now = Date.now()): JournalSession[] {
  const sessions = source.map((entry) => ({ ...entry, taskIds: [...entry.taskIds], items: entry.items.map((item) => ({ ...item })) }))
  let session = sessions.find((entry) => entry.sessionId === event.sessionId)
  if (event.phase === 'start') {
    session = {
      sessionId: event.sessionId,
      startedAt: event.startedAt ?? now,
      taskIds: event.taskIds ?? [],
      status: 'running',
      items: (event.items ?? []).map(({ itemId, taskId, snapshot }) => ({ itemId, taskId, state: 'pending', ...(snapshot ? { snapshot } : {}) })),
    }
    sessions.unshift(session)
  } else if (session) {
    if ((event.phase === 'item-start' || event.phase === 'item-done') && event.itemId) {
      let item = session.items.find((entry) => entry.itemId === event.itemId)
      if (!item) {
        item = { itemId: event.itemId, taskId: event.taskId ?? '', state: 'pending' }
        session.items.push(item)
      }
      item.taskId = event.taskId ?? item.taskId
      if (event.phase === 'item-start') item.state = 'running'
      else { item.state = event.status ?? 'failed'; item.message = event.message }
    } else if (event.phase === 'finish') {
      session.status = event.outcome === 'completed' ? 'completed' : 'interrupted'
      session.finishedAt = now
    }
  }
  return sessions.slice(0, 20)
}

export function markAbandonedSessions(sessions: JournalSession[], now = Date.now()): JournalSession[] {
  return sessions.map((session) => session.status === 'running'
    ? { ...session, status: 'interrupted', finishedAt: now, items: session.items.map((item) => ({ ...item })) }
    : session)
}

export function summarizeInterruptedSessions(sessions: JournalSession[]) {
  return sessions.filter((session) => session.status === 'interrupted').map((session) => ({
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    status: 'interrupted' as const,
    taskIds: session.taskIds,
    pending: session.items.filter((item) => item.state === 'pending').length,
    running: session.items.filter((item) => item.state === 'running').length,
    completed: session.items.filter((item) => item.state === 'success').length,
    failed: session.items.filter((item) => item.state === 'failed' || item.state === 'skipped' || item.state === 'vanished').length,
    uncertainItemIds: session.items.filter((item) => item.state === 'running').map((item) => item.itemId),
  }))
}


export type ReconciliationState = 'pending' | 'still-present' | 'present-unchanged' | 'present-changed' | 'missing' | 'inaccessible' | 'quarantined-available' | 'recycle-manual' | 'permanent-unrecoverable' | 'plugin-specific' | 'unknown'
export interface ReconciliationInput {
  itemId: string
  taskId: string
  journalState: JournalItemState
  audit?: { path: string; status: string; mode?: string }
  quarantineAvailable?: boolean
  filesystemState?: 'present' | 'unchanged' | 'changed' | 'missing' | 'inaccessible'
}
export function reconcileJournalItem(input: ReconciliationInput) {
  if (input.quarantineAvailable) return { itemId: input.itemId, taskId: input.taskId, state: 'quarantined-available' as const, recovery: '可通过隔离区恢复；仍需检查原路径冲突和路径策略' }
  if (input.journalState === 'pending') return { itemId: input.itemId, taskId: input.taskId, state: 'pending' as const, recovery: '未开始；请重新扫描确认当前状态' }
  if (input.audit?.mode === 'recycle') return { itemId: input.itemId, taskId: input.taskId, state: 'recycle-manual' as const, recovery: '请在 Windows 回收站手动核对和还原' }
  if (input.audit?.mode === 'delete') return { itemId: input.itemId, taskId: input.taskId, state: 'permanent-unrecoverable' as const, recovery: '永久删除；仅可尝试外部备份或数据恢复' }
  if (!input.audit) return { itemId: input.itemId, taskId: input.taskId, state: 'unknown' as const, recovery: '缺少逐项审计记录，无法判断实际操作结果' }
  if (!input.audit.mode) return { itemId: input.itemId, taskId: input.taskId, state: 'plugin-specific' as const, recovery: '需要对应插件提供专用核对/恢复能力' }
  if (input.filesystemState === 'unchanged') return { itemId: input.itemId, taskId: input.taskId, state: 'present-unchanged' as const, recovery: '原路径仍存在，基础文件身份字段与清理前快照一致；不构成内容哈希证明' }
  if (input.filesystemState === 'changed') return { itemId: input.itemId, taskId: input.taskId, state: 'present-changed' as const, recovery: '原路径仍存在，但文件身份字段与清理前快照不一致；不要覆盖或自动处理' }
  if (input.filesystemState === 'present') return { itemId: input.itemId, taskId: input.taskId, state: 'still-present' as const, recovery: '原路径仍存在；缺少快照，不能证明文件身份未变化' }
  if (input.filesystemState === 'missing') return { itemId: input.itemId, taskId: input.taskId, state: 'missing' as const, recovery: '原路径不存在；不能据此断定由 CordClean 删除' }
  if (input.filesystemState === 'inaccessible') return { itemId: input.itemId, taskId: input.taskId, state: 'inaccessible' as const, recovery: '无法读取原路径；检查权限或磁盘状态' }
  return { itemId: input.itemId, taskId: input.taskId, state: 'unknown' as const, recovery: '无法核对当前文件状态' }
}
