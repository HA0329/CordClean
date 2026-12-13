import type { AiPluginDraft, AiPluginFile, PluginManifest } from '@cordclean/shared'
import { MAX_DRAFT_FILE_CHARS, MAX_DRAFT_FILES, MAX_DRAFT_HISTORY, MAX_HISTORY_CHARS, MAX_SNAPSHOT_CHARS, asRecord, isRecord, normalizeRequirement, shortText, stableHash, utf8Bytes } from './ai-workshop-common.ts'

/** 草稿本地历史、快照容错与行级 diff（从 ai-workshop-view-model.ts 拆出）。 */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* 草稿历史（本地持久化）                                              */
/* ------------------------------------------------------------------ */

export interface WorkshopDraftSnapshot {
  id: string
  savedAt: number
  requirement: string
  draft: AiPluginDraft
}

export interface DraftHistoryItem {
  id: string
  savedAt: number
  requirement: string
  name: string
  kind: string
  fileCount: number
  totalBytes: number
  dependencyCount: number
}

function isSafeDraftPath(path: string): boolean {
  if (!path || path.length > 240 || path.startsWith('/') || path.includes('\\')) return false
  if (!/^[A-Za-z0-9._/-]+$/.test(path)) return false
  return path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..')
}

function normalizeDependencies(value: unknown): Record<string, string> {
  const result: Record<string, string> = {}
  if (!isRecord(value)) return result
  for (const [name, version] of Object.entries(value).slice(0, 20)) {
    if (!name || name.length > 120) continue
    if (typeof version !== 'string') continue
    const trimmed = version.trim()
    if (!trimmed || trimmed.length > 120) continue
    result[name] = trimmed
  }
  return result
}

function normalizeDraftFiles(value: unknown): AiPluginFile[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) return undefined
  const files: AiPluginFile[] = []
  for (const item of value.slice(0, MAX_DRAFT_FILES * 2)) {
    const raw = asRecord(item)
    if (!raw) continue
    const path = typeof raw.path === 'string' ? raw.path.trim() : ''
    const content = typeof raw.content === 'string' ? raw.content : ''
    if (!isSafeDraftPath(path) || content.length > MAX_DRAFT_FILE_CHARS) continue
    if (files.some((file) => file.path === path)) continue
    files.push({ path, content })
    if (files.length >= MAX_DRAFT_FILES) break
  }
  return files
}

function normalizeManifest(value: unknown): PluginManifest | undefined {
  if (!isRecord(value)) return undefined
  try {
    return JSON.parse(JSON.stringify(value)) as PluginManifest
  } catch {
    return undefined
  }
}

/**
 * 把任意输入归一成可持久化的草稿：
 * - 必须有可用代码（code 或文件里有内容），否则丢弃；
 * - 文件路径必须是包内相对路径；非法项跳过，数量/单文件大小受限；
 * - 超大草稿（序列化超过 MAX_SNAPSHOT_CHARS）由上层直接放弃持久化，不做静默截断。
 */
export function normalizeDraft(input: unknown): AiPluginDraft | undefined {
  const raw = asRecord(input)
  if (!raw) return undefined
  const manifest = normalizeManifest(raw.manifest)
  const files = normalizeDraftFiles(raw.files)
  let code = typeof raw.code === 'string' ? raw.code : ''
  const entryPath = typeof manifest?.entry === 'string' ? manifest.entry : 'index.mjs'
  if (!code.trim() && files?.length) {
    code = files.find((file) => file.path === entryPath)?.content ?? files[0]!.content
  }
  if (!code.trim() || code.length > MAX_DRAFT_FILE_CHARS) return undefined
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 120) : 'ai-plugin'
  const notes = typeof raw.notes === 'string' ? raw.notes.slice(0, 2_000) : ''
  const kind = typeof raw.kind === 'string' && raw.kind.trim() ? raw.kind.trim().slice(0, 40) : undefined
  const mode = raw.mode === 'worker' ? 'worker' : 'native'
  const format =
    raw.format === 'package' || raw.format === 'single-file'
      ? raw.format
      : manifest || files?.length
        ? 'package'
        : 'single-file'
  return {
    name,
    code,
    notes,
    dependencies: normalizeDependencies(raw.dependencies),
    mode,
    ...(kind ? { kind: kind as AiPluginDraft['kind'] } : {}),
    format,
    ...(manifest ? { manifest } : {}),
    ...(files ? { files } : {}),
  }
}

function normalizeSnapshot(value: unknown): WorkshopDraftSnapshot | undefined {
  const raw = asRecord(value)
  if (!raw) return undefined
  const requirement = normalizeRequirement(raw.requirement)
  if (!requirement) return undefined
  const draft = normalizeDraft(raw.draft)
  if (!draft) return undefined
  const savedAt =
    typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) && raw.savedAt > 0 ? Math.floor(raw.savedAt) : 0
  const fallbackId = `draft-${stableHash(requirement + '|' + savedAt)}`
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : fallbackId
  const payload = JSON.stringify({ id, savedAt, requirement, draft })
  if (payload.length > MAX_SNAPSHOT_CHARS) return undefined
  return { id, savedAt, requirement, draft }
}

/** 去重（同一需求只保留最新一份）→ 按时间倒序 → 限制条数与总字符数 */
function limitSnapshots(items: readonly WorkshopDraftSnapshot[]): WorkshopDraftSnapshot[] {
  const byRequirement = new Map<string, WorkshopDraftSnapshot>()
  for (const item of items) {
    const existing = byRequirement.get(item.requirement)
    if (!existing || item.savedAt >= existing.savedAt) byRequirement.set(item.requirement, item)
  }
  const sorted = [...byRequirement.values()].sort((left, right) => right.savedAt - left.savedAt)
  const limited = sorted.slice(0, MAX_DRAFT_HISTORY)
  while (limited.length > 0 && JSON.stringify({ version: 1, items: limited }).length > MAX_HISTORY_CHARS) {
    limited.pop()
  }
  return limited
}

/** 生成一份草稿快照；草稿无效或超出本地存储预算时返回 undefined（不影响内存里的草稿） */
export function draftToSnapshot(requirement: unknown, draft: unknown, savedAt: number): WorkshopDraftSnapshot | undefined {
  const text = normalizeRequirement(requirement)
  if (!text) return undefined
  const normalized = normalizeDraft(draft)
  if (!normalized) return undefined
  const at = Number.isFinite(savedAt) && savedAt > 0 ? Math.floor(savedAt) : 0
  const payload = JSON.stringify({ requirement: text, draft: normalized })
  if (payload.length > MAX_SNAPSHOT_CHARS) return undefined
  return {
    id: `draft-${stableHash(text + '|' + at)}`,
    savedAt: at,
    requirement: text,
    draft: normalized,
  }
}

/** 追加草稿到历史头部（同需求覆盖旧条目），自动去重/限条数/限总字符数 */
export function appendDraftHistory(
  existing: readonly WorkshopDraftSnapshot[],
  next: WorkshopDraftSnapshot,
): WorkshopDraftSnapshot[] {
  const normalizedNext = normalizeSnapshot(next)
  if (!normalizedNext) return limitSnapshots(existing.filter(isSnapshotLike))
  const rest = existing.filter(
    (item) => item.requirement !== normalizedNext.requirement && item.id !== normalizedNext.id,
  )
  return limitSnapshots([normalizedNext, ...rest.filter(isSnapshotLike)])
}

function isSnapshotLike(value: unknown): value is WorkshopDraftSnapshot {
  const raw = asRecord(value)
  return Boolean(raw && typeof raw.id === 'string' && typeof raw.requirement === 'string' && raw.draft)
}

/** 序列化历史（写入 localStorage 前）；即使输入里混入坏数据也能安全产出合法 JSON */
export function serializeDraftHistory(items: readonly WorkshopDraftSnapshot[]): string {
  const normalized: WorkshopDraftSnapshot[] = []
  for (const item of Array.isArray(items) ? items : []) {
    const snapshot = normalizeSnapshot(item)
    if (snapshot) normalized.push(snapshot)
  }
  const trimmed = limitSnapshots(normalized)
  if (!trimmed.length) return JSON.stringify({ version: 1, items: [] })
  return JSON.stringify({ version: 1, items: trimmed })
}

/**
 * 容错解析历史：
 * - 坏 JSON / 非对象 / 缺字段 → 返回 []；
 * - 单条坏数据只跳过该条，不连带清空整个历史；
 * - 兼容早期直接存数组的格式。
 */
export function parseDraftHistory(rawText: string | null | undefined): WorkshopDraftSnapshot[] {
  if (typeof rawText !== 'string' || !rawText.trim()) return []
  if (rawText.length > MAX_HISTORY_CHARS * 1.2) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return []
  }
  const items = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.items)
      ? parsed.items
      : undefined
  if (!items) return []
  const normalized: WorkshopDraftSnapshot[] = []
  for (const item of items) {
    const snapshot = normalizeSnapshot(item)
    if (snapshot) normalized.push(snapshot)
  }
  return limitSnapshots(normalized)
}

/** 恢复草稿时给页面一份独立副本，避免编辑历史记录本身 */
export function materializeSnapshot(
  snapshot: WorkshopDraftSnapshot,
): { requirement: string; draft: AiPluginDraft } | undefined {
  const normalized = normalizeSnapshot(snapshot)
  if (!normalized) return undefined
  const clone = normalizeDraft(JSON.parse(JSON.stringify(normalized.draft)))
  if (!clone) return undefined
  return { requirement: normalized.requirement, draft: clone }
}

function draftFileCount(draft: AiPluginDraft): number {
  if (draft.files?.length) return draft.files.length
  return draft.code.trim() ? 1 : 0
}

function draftByteSize(draft: AiPluginDraft): number {
  if (draft.files?.length) {
    return draft.files.reduce((sum, file) => sum + utf8Bytes(file.content), 0)
  }
  return utf8Bytes(draft.code)
}

/** 历史列表展示数据（需求摘要 / 文件数 / 体积 / 依赖数） */
export function draftHistoryItems(items: readonly WorkshopDraftSnapshot[]): DraftHistoryItem[] {
  const result: DraftHistoryItem[] = []
  for (const item of Array.isArray(items) ? items : []) {
    const snapshot = normalizeSnapshot(item)
    if (!snapshot) continue
    result.push({
      id: snapshot.id,
      savedAt: snapshot.savedAt,
      requirement: shortText(snapshot.requirement, 64),
      name: snapshot.draft.name,
      kind: snapshot.draft.kind ?? 'cleaner',
      fileCount: draftFileCount(snapshot.draft),
      totalBytes: draftByteSize(snapshot.draft),
      dependencyCount: Object.keys(snapshot.draft.dependencies ?? {}).length,
    })
  }
  return result
}

/** 生成逐行 unified-style diff；大文件使用有界前后缀差异，避免 O(n*m) 卡住界面。 */
export function buildLineDiff(before: string, after: string): Array<{ kind: 'same' | 'add' | 'remove'; line: string; oldLine?: number; newLine?: number }> {
  // 单侧为空时不要把空字符串 split 成一行：否则“从空文件新增内容”会先产生一条
  // 无意义的删除行。两侧都为空时保留一行空行，供编辑器/测试展示空文件状态。
  const rawA = String(before ?? '').replace(/\r\n/g, '\n')
  const rawB = String(after ?? '').replace(/\r\n/g, '\n')
  const a = rawA === '' && rawB !== '' ? [] : rawA.split('\n')
  const b = rawB === '' && rawA !== '' ? [] : rawB.split('\n')
  if (a.length * b.length > 250_000) {
    let prefix = 0
    while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++
    let suffix = 0
    while (suffix < a.length - prefix && suffix < b.length - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix++
    const rows: Array<{ kind: 'same' | 'add' | 'remove'; line: string; oldLine?: number; newLine?: number }> = []
    for (let i = 0; i < prefix; i++) rows.push({ kind: 'same', line: a[i]!, oldLine: i + 1, newLine: i + 1 })
    for (let i = prefix; i < a.length - suffix; i++) rows.push({ kind: 'remove', line: a[i]!, oldLine: i + 1 })
    for (let i = prefix; i < b.length - suffix; i++) rows.push({ kind: 'add', line: b[i]!, newLine: i + 1 })
    for (let i = suffix; i > 0; i--) rows.push({ kind: 'same', line: a[a.length - i]!, oldLine: a.length - i + 1, newLine: b.length - i + 1 })
    return rows
  }
  const dp = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
  const rows: Array<{ kind: 'same' | 'add' | 'remove'; line: string; oldLine?: number; newLine?: number }> = []
  let i = 0, j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { rows.push({ kind: 'same', line: a[i]!, oldLine: i + 1, newLine: j + 1 }); i++; j++ }
    // 平局时先输出删除行，符合逐行审阅习惯：先看到被移除的内容，再看到替代内容。
    else if (j < b.length && (i >= a.length || dp[i]![j + 1]! > dp[i + 1]![j]!)) { rows.push({ kind: 'add', line: b[j]!, newLine: j + 1 }); j++ }
    else { rows.push({ kind: 'remove', line: a[i]!, oldLine: i + 1 }); i++ }
  }
  return rows
}


