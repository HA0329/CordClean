/**
 * Windows 硬件档案（只读）：物理核心/线程、缓存、GPU、整机型号与电池。
 *
 * 通过固定、无用户输入的 PowerShell/CIM 命令采集，带超时、输出体积上限与失败降级；
 * 插件解析结果后会缓存 5 分钟，不会以 2 秒节奏反复唤起子进程。非 Windows 平台直接跳过。
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

export interface HardwareBattery {
  percent: number
  /** Win32_Battery.BatteryStatus：1=放电，2=接交流电，3=已充满。 */
  status: number
}

export interface HardwareProfile {
  cpuPhysicalCores?: number
  cpuLogicalCores?: number
  cpuMaxSpeedMhz?: number
  cpuL2CacheKB?: number
  cpuL3CacheKB?: number
  gpus: string[]
  manufacturer?: string
  model?: string
  battery?: HardwareBattery
}

const PROBE_SCRIPT = [
  "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8",
  "$ErrorActionPreference='SilentlyContinue'",
  "$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1 Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed,L2CacheSize,L3CacheSize",
  "$gpus=@(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name } | Where-Object { $_ } | Select-Object -Unique -First 3)",
  "$cs=Get-CimInstance Win32_ComputerSystem | Select-Object -First 1 Manufacturer,Model",
  "$battery=@(Get-CimInstance Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining,BatteryStatus)",
  "[pscustomobject]@{cpu=$cpu;gpus=$gpus;cs=$cs;battery=$battery} | ConvertTo-Json -Depth 4 -Compress",
].join('; ')

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.replace(/\s+/g, ' ').trim()
  return text ? text.slice(0, 160) : undefined
}

function positiveInteger(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) && number > 0 ? Math.round(number) : undefined
}

function nonNegativeInteger(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : undefined
}

/** 解析 PowerShell 的输出 JSON；结构异常或没有可用字段时返回 undefined。 */
export function parseHardwareProbe(raw: string): HardwareProfile | undefined {
  const text = String(raw ?? '').replace(/^\uFEFF/, '').trim()
  if (!text) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!isRecord(parsed)) return undefined
  const cpu = isRecord(parsed.cpu) ? parsed.cpu : undefined
  const cs = isRecord(parsed.cs) ? parsed.cs : undefined
  const rawGpus = Array.isArray(parsed.gpus) ? parsed.gpus : parsed.gpus ? [parsed.gpus] : []
  const gpus: string[] = []
  for (const rawGpu of rawGpus) {
    const name = cleanText(rawGpu)
    if (name && !gpus.includes(name)) gpus.push(name)
    if (gpus.length >= 3) break
  }
  const rawBattery = Array.isArray(parsed.battery) ? parsed.battery[0] : parsed.battery
  let battery: HardwareBattery | undefined
  if (isRecord(rawBattery)) {
    const percent = nonNegativeInteger(rawBattery.EstimatedChargeRemaining)
    const status = nonNegativeInteger(rawBattery.BatteryStatus)
    if (percent !== undefined && percent <= 100 && status !== undefined) battery = { percent, status }
  }

  const profile: HardwareProfile = {
    ...(positiveInteger(cpu?.NumberOfCores) !== undefined ? { cpuPhysicalCores: positiveInteger(cpu?.NumberOfCores) } : {}),
    ...(positiveInteger(cpu?.NumberOfLogicalProcessors) !== undefined
      ? { cpuLogicalCores: positiveInteger(cpu?.NumberOfLogicalProcessors) }
      : {}),
    ...(positiveInteger(cpu?.MaxClockSpeed) !== undefined ? { cpuMaxSpeedMhz: positiveInteger(cpu?.MaxClockSpeed) } : {}),
    ...(nonNegativeInteger(cpu?.L2CacheSize) !== undefined ? { cpuL2CacheKB: nonNegativeInteger(cpu?.L2CacheSize) } : {}),
    ...(nonNegativeInteger(cpu?.L3CacheSize) !== undefined ? { cpuL3CacheKB: nonNegativeInteger(cpu?.L3CacheSize) } : {}),
    gpus,
    ...(cleanText(cs?.Manufacturer) ? { manufacturer: cleanText(cs?.Manufacturer) } : {}),
    ...(cleanText(cs?.Model) ? { model: cleanText(cs?.Model) } : {}),
    ...(battery ? { battery } : {}),
  }
  const hasAny = profile.cpuPhysicalCores !== undefined
    || profile.cpuLogicalCores !== undefined
    || profile.gpus.length > 0
    || profile.manufacturer !== undefined
    || profile.model !== undefined
    || profile.battery !== undefined
  return hasAny ? profile : undefined
}

function powershellPath(): string {
  const root = process.env.SystemRoot || process.env.windir || 'C:\\Windows'
  const full = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return existsSync(full) ? full : 'powershell.exe'
}

/** 只读探测 Windows 硬件档案；任何失败（无 PowerShell/超时/解析失败）都静默返回 undefined。 */
export function probeHardware(): Promise<HardwareProfile | undefined> {
  if (process.platform !== 'win32') return Promise.resolve(undefined)
  return new Promise((resolve) => {
    try {
      execFile(
        powershellPath(),
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', PROBE_SCRIPT],
        { encoding: 'utf8', timeout: 8_000, windowsHide: true, maxBuffer: 64 * 1024 },
        (error, stdout) => {
          if (error) {
            resolve(undefined)
            return
          }
          resolve(parseHardwareProbe(String(stdout)))
        },
      )
    } catch {
      resolve(undefined)
    }
  })
}
