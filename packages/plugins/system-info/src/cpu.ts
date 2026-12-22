/**
 * CPU 使用率采样（系统信息插件 2.0）。
 *
 * 用两次 os.cpus() 时间片差值计算「当前」总体与每核使用率，并保留最多 24 次总体历史
 * 供仪表盘绘制趋势。首次采样或计数器异常时回退到开机以来均值，绝不返回 NaN。
 */
import os from 'node:os'

export interface CpuTicks {
  idle: number
  total: number
}

export interface CpuSnapshot {
  overall: CpuTicks
  cores: CpuTicks[]
}

export interface CpuUsageSample {
  usagePercent: number
  perCore: number[]
  /** 最近最多 24 次总体采样（旧→新，0..100 整数）。 */
  trend: number[]
}

function readCpuTicks(cpu: os.CpuInfo): CpuTicks {
  const times = cpu.times
  return {
    idle: times.idle,
    total: times.user + times.nice + times.sys + times.idle + times.irq,
  }
}

export function captureCpuSnapshot(cpus: readonly os.CpuInfo[] = os.cpus()): CpuSnapshot {
  const cores = cpus.map(readCpuTicks)
  const overall: CpuTicks = { idle: 0, total: 0 }
  for (const core of cores) {
    overall.idle += core.idle
    overall.total += core.total
  }
  return { overall, cores }
}

function percentFromTicks(previous: CpuTicks | undefined, current: CpuTicks): number | undefined {
  if (!previous) return undefined
  const deltaTotal = current.total - previous.total
  const deltaIdle = current.idle - previous.idle
  if (!Number.isFinite(deltaTotal) || !Number.isFinite(deltaIdle) || deltaTotal <= 0 || deltaIdle < 0) return undefined
  return Math.max(0, Math.min(100, 100 * (1 - deltaIdle / deltaTotal)))
}

export function lifetimeUsagePercent(snapshot: CpuSnapshot): number {
  if (snapshot.overall.total <= 0) return 0
  const value = 100 * (1 - snapshot.overall.idle / snapshot.overall.total)
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0
}

export class CpuUsageTracker {
  private previous?: CpuSnapshot
  private readonly history: number[] = []
  private readonly maxSamples: number

  constructor(maxSamples = 24) {
    this.maxSamples = Math.max(2, Math.min(48, Math.round(maxSamples)))
  }

  /** 在插件启用时先记录一次基线，使首个展示周期即可得到有意义的间隔差值。 */
  seed(cpus: readonly os.CpuInfo[] = os.cpus()): void {
    this.previous = captureCpuSnapshot(cpus)
  }

  sample(cpus: readonly os.CpuInfo[] = os.cpus()): CpuUsageSample {
    const current = captureCpuSnapshot(cpus)
    const previous = this.previous
    const fallback = lifetimeUsagePercent(current)
    const overallRaw = percentFromTicks(previous?.overall, current.overall)
    const usagePercent = overallRaw === undefined ? fallback : Math.round(overallRaw)
    const sameCoreCount = previous !== undefined && previous.cores.length === current.cores.length
    const perCore = current.cores.map((core, index) => {
      const raw = sameCoreCount ? percentFromTicks(previous.cores[index], core) : undefined
      return raw === undefined ? usagePercent : Math.round(raw)
    })
    this.previous = current
    this.history.push(Math.max(0, Math.min(100, usagePercent)))
    if (this.history.length > this.maxSamples) this.history.splice(0, this.history.length - this.maxSamples)
    return {
      usagePercent: Math.max(0, Math.min(100, usagePercent)),
      perCore: perCore.map((value) => Math.max(0, Math.min(100, value))),
      trend: [...this.history],
    }
  }
}
