/**
 * type=info 的数据归一化（v0.35.0）。
 *
 * 插件可以继续只返回 `{ rows }`（旧式键值网格），也可以附带结构化的 `dashboard`。
 * 这里对来自插件的任意数据做数量、长度、数值和 tone 白名单校验；不合法时安全回退，
 * 避免外部插件用异常结构影响宿主渲染或把界面撑坏。
 */
import type {
  UiInfoCardValue,
  UiInfoDashboard,
  UiInfoDisk,
  UiInfoGroup,
  UiInfoMetric,
  UiInfoRow,
  UiInfoTone,
  UiInfoUptime,
} from '@cordclean/shared'

export interface UiInfoCardView {
  rows: UiInfoRow[]
  dashboard?: UiInfoDashboard
  updatedAt?: number
}

const INFO_TONES = new Set<UiInfoTone>(['default', 'good', 'warn', 'danger'])
const MAX_TIMESTAMP = 8_640_000_000_000_000
const MAX_UPTIME_SECONDS = 100_000_000_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function readScalarText(value: unknown, max: number): string {
  if (typeof value === 'string') return readText(value, max)
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function readTone(value: unknown): UiInfoTone | undefined {
  return typeof value === 'string' && INFO_TONES.has(value as UiInfoTone) ? (value as UiInfoTone) : undefined
}

function finiteNonNegative(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number.NaN
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

function finiteTimestamp(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number.NaN
  return Number.isFinite(number) && number > 0 && number <= MAX_TIMESTAMP ? number : undefined
}

function clampPercent(value: unknown): number | undefined {
  const number = finiteNonNegative(value)
  return number === undefined ? undefined : Math.min(100, Math.round(number * 10) / 10)
}

function readTrend(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined
  const samples: number[] = []
  for (const raw of value.slice(0, 24)) {
    const percent = clampPercent(raw)
    if (percent !== undefined) samples.push(percent)
  }
  return samples.length ? samples : undefined
}

/** 把一行插件键值数据归一化；不合法返回 undefined。 */
function asInfoRow(raw: unknown): UiInfoRow | undefined {
  if (!isRecord(raw)) return undefined
  const label = readText(raw.label, 48)
  if (!label) return undefined
  let value: string | number
  if (typeof raw.value === 'string') value = readText(raw.value, 360)
  else if (typeof raw.value === 'number' && Number.isFinite(raw.value)) value = raw.value
  else return undefined
  if (value === '') return undefined
  const hint = readText(raw.hint, 240)
  const tone = readTone(raw.tone)
  return {
    label,
    value,
    ...(hint ? { hint } : {}),
    ...(tone ? { tone } : {}),
  }
}

/** 把 type=info 的 rows 归一化为 ≤24 行安全键值；保持旧式协议兼容。 */
export function asInfoRows(value: unknown): UiInfoRow[] {
  if (!isRecord(value) || !Array.isArray(value.rows)) return []
  const rows: UiInfoRow[] = []
  for (const raw of value.rows.slice(0, 24)) {
    const row = asInfoRow(raw)
    if (row) rows.push(row)
  }
  return rows
}

function asMetric(raw: unknown, index: number): UiInfoMetric | undefined {
  if (!isRecord(raw)) return undefined
  const label = readText(raw.label, 40)
  const value = readScalarText(raw.value, 40)
  if (!label || !value) return undefined
  const rawId = readText(raw.id, 32)
  const id = /^[a-z0-9][a-z0-9-]{0,31}$/i.test(rawId) ? rawId : `metric-${index + 1}`
  const hint = readText(raw.hint, 160)
  const tone = readTone(raw.tone)
  const percent = clampPercent(raw.percent)
  const trend = readTrend(raw.trend)
  return {
    id,
    label,
    value,
    ...(hint ? { hint } : {}),
    ...(percent !== undefined ? { percent } : {}),
    ...(tone ? { tone } : {}),
    ...(trend ? { trend } : {}),
  }
}

function asDisk(raw: unknown): UiInfoDisk | undefined {
  if (!isRecord(raw)) return undefined
  const mount = readText(raw.mount, 32)
  const total = finiteNonNegative(raw.total)
  const free = finiteNonNegative(raw.free)
  if (!mount || total === undefined || total <= 0 || free === undefined) return undefined
  const clampedFree = Math.min(total, free)
  const rawUsed = finiteNonNegative(raw.used)
  const used = rawUsed === undefined ? Math.max(0, total - clampedFree) : Math.min(total, rawUsed)
  const percent = clampPercent(raw.percent) ?? Math.round((used / total) * 1000) / 10
  return {
    mount,
    total,
    used,
    free: clampedFree,
    percent: Math.min(100, Math.max(0, percent)),
    ...(raw.system === true ? { system: true } : {}),
  }
}

function asGroup(raw: unknown): UiInfoGroup | undefined {
  if (!isRecord(raw)) return undefined
  const title = readText(raw.title, 24)
  if (!title || !Array.isArray(raw.rows)) return undefined
  const rows: UiInfoRow[] = []
  for (const item of raw.rows.slice(0, 8)) {
    const row = asInfoRow(item)
    if (row) rows.push(row)
  }
  return rows.length ? { title, rows } : undefined
}

function asUptime(raw: unknown): UiInfoUptime | undefined {
  if (!isRecord(raw)) return undefined
  const seconds = finiteNonNegative(raw.seconds)
  const collectedAt = finiteTimestamp(raw.collectedAt)
  if (seconds === undefined || collectedAt === undefined) return undefined
  const bootAt = finiteTimestamp(raw.bootAt)
  return {
    seconds: Math.min(MAX_UPTIME_SECONDS, seconds),
    collectedAt,
    ...(bootAt !== undefined ? { bootAt } : {}),
  }
}

/** 归一化可选 dashboard；缺少有效 uptime 或 metrics 时返回 undefined，让渲染器回退到 rows。 */
export function asInfoDashboard(value: unknown): UiInfoDashboard | undefined {
  if (!isRecord(value) || !isRecord(value.dashboard)) return undefined
  const raw = value.dashboard
  const uptime = asUptime(raw.uptime)
  if (!uptime || !Array.isArray(raw.metrics)) return undefined
  const metrics: UiInfoMetric[] = []
  for (const [index, item] of raw.metrics.slice(0, 4).entries()) {
    const metric = asMetric(item, index)
    if (metric) metrics.push(metric)
  }
  if (!metrics.length) return undefined

  const disks: UiInfoDisk[] = []
  if (Array.isArray(raw.disks)) {
    for (const item of raw.disks.slice(0, 8)) {
      const disk = asDisk(item)
      if (disk) disks.push(disk)
    }
  }
  const groups: UiInfoGroup[] = []
  if (Array.isArray(raw.groups)) {
    for (const item of raw.groups.slice(0, 4)) {
      const group = asGroup(item)
      if (group) groups.push(group)
    }
  }
  const note = readText(raw.note, 240)
  return {
    uptime,
    metrics,
    ...(disks.length ? { disks } : {}),
    ...(groups.length ? { groups } : {}),
    ...(note ? { note } : {}),
  }
}

/** 解析 type=info 完整的受控视图；无 dashboard 时仍返回兼容的 rows。 */
export function parseInfoCardValue(value: unknown): UiInfoCardView {
  const rows = asInfoRows(value)
  const dashboard = asInfoDashboard(value)
  const updatedAt = isRecord(value) ? finiteTimestamp(value.updatedAt) : undefined
  return {
    rows,
    ...(dashboard ? { dashboard } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  }
}

/** 便于调用方构造符合契约的空值；不参与运行时校验。 */
export const EMPTY_INFO_VALUE: UiInfoCardValue = { rows: [] }
