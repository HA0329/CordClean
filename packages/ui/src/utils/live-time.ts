/**
 * 实时时间格式化与推演（纯函数，供概览与 info 仪表盘共用）。
 *
 * 运行时长只在采样时读取一次 uptime，之后由本地时钟按秒外推；
 * 这样界面可以每秒走时，而不需要每秒向宿主发 RPC。
 */

export interface UptimeParts {
  totalSeconds: number
  days: number
  hours: number
  minutes: number
  seconds: number
  /** HH:mm:ss（小时不按天截断，天单独展示） */
  clock: string
}

/**
 * 运行时长 = 采集时的 uptime + 本地走时，避免每秒请求宿主。
 * 采集时间在未来（时钟回拨）时按 0 处理，不显示负数。
 */
export function liveUptimeSeconds(uptimeSeconds: number, collectedAt: number, now: number): number {
  const base = Number.isFinite(uptimeSeconds) ? Math.max(0, uptimeSeconds) : 0
  const elapsed = Number.isFinite(collectedAt) && Number.isFinite(now) ? Math.max(0, Math.floor((now - collectedAt) / 1000)) : 0
  return base + elapsed
}

/** 把总秒数拆成「天 + HH:mm:ss」，非法值按 0。 */
export function splitUptime(totalSeconds: number): UptimeParts {
  const total = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0
  const days = Math.floor(total / 86_400)
  const hours = Math.floor((total % 86_400) / 3_600)
  const minutes = Math.floor((total % 3_600) / 60)
  const seconds = total % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    totalSeconds: total,
    days,
    hours,
    minutes,
    seconds,
    clock: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
  }
}

/** 本地时钟 HH:mm:ss；非法时间戳返回占位符。 */
export function formatClockTime(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '—'
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** 本地日期时间 YYYY-MM-DD HH:mm:ss；非法时间戳返回占位符。 */
export function formatDateTimeSeconds(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '—'
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
