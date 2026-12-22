/**
 * 电脑信息（system-info）可信内置 widget 插件 2.0（v0.35.0）。
 *
 * 职责：通过 `overview.system` slot 提供比键值快照更强的只读电脑仪表盘：
 * - 实时运行时长（插件给出锚点，宿主按本地时钟每秒走时）；
 * - 每秒采样 CPU 总体/每核使用率、内存占用、磁盘容量，并保留近期趋势；
 * - Windows 硬件档案（物理核心/线程、缓存、GPU、主板/整机、电池）5 分钟缓存；
 * - 网络接口与主机运行时信息；
 * - 兼容旧式 `rows` 键值网格，`dashboard` 结构不合法时由宿主安全回退。
 *
 * 这是 in-process 可信内置插件：只读取 ctx.system / Node os / 固定只读 CIM 查询，
 * 不清理、不联网、不写文件、不执行用户输入。禁用/重载/卸载随 Cordis fiber 自动注销。
 */
import os from 'node:os'
import {
  formatBytes,
  type PluginUiContributions,
  type UiInfoCardValue,
  type UiInfoDashboard,
  type UiInfoDisk,
  type UiInfoGroup,
  type UiInfoMetric,
  type UiInfoRow,
  type UiInfoTone,
} from '@cordclean/shared'
import { CpuUsageTracker } from './cpu.ts'
import { probeHardware, type HardwareProfile } from './hardware.ts'
import { collectNetworkSummary } from './network.ts'

export const name = 'system-info'
export const version = '2.0.0'
export const description = '在概览中实时展示运行时长、CPU、内存、磁盘与系统硬件档案等只读电脑信息'
export const kind = 'widget'
export const inject = ['ui', 'system']

const REFRESH_MS = 1_000
const HISTORY_LIMIT = 24
const HARDWARE_TTL_MS = 5 * 60_000
const HARDWARE_RETRY_MS = 10_000

export const contributes: PluginUiContributions = {
  slots: [{
    slot: 'overview.system',
    id: 'system-overview',
    type: 'info',
    title: '电脑信息',
    description: '实时运行时长与设备档案 · 每秒采样 · 运行时长每秒走时',
    resolve: 'system-overview',
    refreshMs: REFRESH_MS,
    order: 10,
    fallback: { rows: [{ label: '状态', value: '正在读取电脑信息…' }] },
  }],
}

let hardwareCache: { at: number; value?: HardwareProfile } | undefined
let hardwarePending: Promise<HardwareProfile | undefined> | undefined

/**
 * 硬件档案 5 分钟缓存；失败时 10 秒后可重试。并发请求复用同一个 Promise，避免重复启动进程。
 */
async function readHardwareProfile(): Promise<HardwareProfile | undefined> {
  const now = Date.now()
  if (hardwareCache && now - hardwareCache.at < (hardwareCache.value ? HARDWARE_TTL_MS : HARDWARE_RETRY_MS)) {
    return hardwareCache.value
  }
  if (hardwarePending) return hardwarePending
  hardwarePending = probeHardware()
    .then((value) => {
      hardwareCache = { at: Date.now(), value }
      return value
    })
    .finally(() => {
      hardwarePending = undefined
    })
  return hardwarePending
}

function usageTone(percent: number): UiInfoTone {
  return percent >= 90 ? 'danger' : percent >= 80 ? 'warn' : 'default'
}

function formatDateTime(ms: number): string {
  const date = new Date(ms)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatUptimeLabel(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(total / 86_400)
  const pad = (value: number) => String(value).padStart(2, '0')
  const clock = `${pad(Math.floor((total % 86_400) / 3_600))}:${pad(Math.floor((total % 3_600) / 60))}:${pad(total % 60)}`
  return days > 0 ? `${days} 天 ${clock}` : clock
}

function archLabel(info: { arch: string }): string {
  const machine = typeof (os as { machine?: () => string }).machine === 'function'
    ? (os as { machine: () => string }).machine()
    : ''
  if (!machine || machine === info.arch) return info.arch || '未知'
  return `${info.arch} (${machine})`
}

function cleanModel(value: string): string {
  return value.replace(/\s+/g, ' ').trim() || '未知'
}

function formatCache(hardware: HardwareProfile | undefined): string {
  const parts: string[] = []
  if (hardware?.cpuL2CacheKB) parts.push(`L2 ${formatBytes(hardware.cpuL2CacheKB * 1024)}`)
  if (hardware?.cpuL3CacheKB) parts.push(`L3 ${formatBytes(hardware.cpuL3CacheKB * 1024)}`)
  if (hardware?.cpuMaxSpeedMhz) parts.push(`最高 ${(hardware.cpuMaxSpeedMhz / 1000).toFixed(2)} GHz`)
  return parts.join(' · ')
}

interface NormalizedDisk {
  mount: string
  total: number
  free: number
  used: number
  percent: number
  system: boolean
}

function normalizeDisks(live: any, env: any): NormalizedDisk[] {
  const raw = Array.isArray(live.disks) ? live.disks : []
  const disks: NormalizedDisk[] = []
  for (const disk of raw) {
    const total = Number(disk.total) || 0
    const free = Math.max(0, Math.min(total, Number(disk.free) || 0))
    if (total <= 0) continue
    const suppliedUsed = Number(disk.used)
    const used = Number.isFinite(suppliedUsed) && suppliedUsed >= 0 ? Math.min(total, suppliedUsed) : Math.max(0, total - free)
    disks.push({
      mount: String(disk.mount ?? '?'),
      total,
      free,
      used,
      percent: Math.max(0, Math.min(100, Math.round((used / total) * 100))),
      system: String(disk.mount ?? '') === String(env?.systemDrive ?? ''),
    })
  }
  return disks.sort((a, b) => Number(b.system) - Number(a.system))
}

async function buildSystemInfoValue(
  ctx: any,
  cpuTracker: CpuUsageTracker,
  memoryTrend: number[],
): Promise<UiInfoCardValue> {
  // 硬件档案探测较慢：后台填充 5 分钟缓存，首帧先用内存中的已有档案，不阻塞
  // CPU/内存/运行时长等实时数据展示；探测完成后下一轮 1 秒采样会自动带上完整档案。
  void readHardwareProfile()
  const [info, live] = await Promise.all([ctx.system.info(), ctx.system.live()])
  const hardware = hardwareCache?.value
  const env = ctx.system.env
  const cpuSample = cpuTracker.sample()
  const collectedAt = Number(live.collectedAt) || Date.now()
  const memoryTotal = Number(live.memoryTotal ?? info.memoryTotal) || 0
  const memoryFree = Number(live.memoryFree ?? info.memoryFree) || 0
  const memoryUsed = Math.max(0, memoryTotal - memoryFree)
  const memoryPercent = memoryTotal > 0 ? Math.round((memoryUsed / memoryTotal) * 100) : 0
  memoryTrend.push(memoryPercent)
  if (memoryTrend.length > HISTORY_LIMIT) memoryTrend.splice(0, memoryTrend.length - HISTORY_LIMIT)
  const memoryTrendCopy = [...memoryTrend]

  const uptimeSeconds = Number(live.uptimeSeconds ?? info.uptimeSeconds) || 0
  const bootAt = Math.round(collectedAt - uptimeSeconds * 1000)
  const cpus = os.cpus()
  const cpuSpeedMhz = Number(cpus[0]?.speed) || hardware?.cpuMaxSpeedMhz || 0
  const logicalCores = Number(hardware?.cpuLogicalCores || info.cpuCores || cpus.length) || 0
  const physicalCores = Number(hardware?.cpuPhysicalCores) || 0
  const cpuModel = cleanModel(String(info.cpuModel || cpus[0]?.model || '未知'))
  const osVersion = (typeof (os as { version?: () => string }).version === 'function'
    ? (os as { version: () => string }).version().trim()
    : '') || `Windows ${info.release}`
  const baseSpeedText = cpuSpeedMhz > 0 ? `基准 ${(cpuSpeedMhz / 1000).toFixed(2)} GHz` : ''
  const coresText = physicalCores > 0
    ? `${physicalCores} 核 ${logicalCores} 线程`
    : `${logicalCores} 个逻辑处理器`
  const cpuHint = [coresText, baseSpeedText].filter(Boolean).join(' · ')
  const locale = Intl.DateTimeFormat().resolvedOptions()
  const runtimeHint = process.versions.electron
    ? `Electron ${process.versions.electron}${process.versions.chrome ? ` · Chromium ${process.versions.chrome}` : ''}`
    : '独立 Node 进程'
  const network = collectNetworkSummary()
  const disks = normalizeDisks(live, env)
  const systemDisk = disks.find((disk) => disk.system) ?? disks[0]

  // ---------- 兼容旧版 type=info 键值网格（≤24 行） ----------
  const rows: UiInfoRow[] = [
    { label: '操作系统', value: osVersion, hint: `版本 ${info.release} · ${archLabel(info)}` },
    { label: '处理器', value: cpuModel, hint: cpuHint },
    {
      label: 'CPU 使用率',
      value: `${cpuSample.usagePercent}%`,
      hint: `最近 ${REFRESH_MS / 1000} 秒间隔采样`,
      tone: usageTone(cpuSample.usagePercent),
    },
    {
      label: '物理内存',
      value: `已用 ${formatBytes(memoryUsed)} / 共 ${formatBytes(memoryTotal)}`,
      hint: `占用 ${memoryPercent}% · 可用 ${formatBytes(memoryFree)}`,
      tone: usageTone(memoryPercent),
    },
    {
      label: '系统启动',
      value: formatDateTime(bootAt),
      hint: `已运行 ${formatUptimeLabel(uptimeSeconds)}`,
    },
    { label: '计算机名', value: info.hostname || '未知' },
    {
      label: '当前用户',
      value: info.username || '未知',
      hint: info.elevated ? '管理员权限' : '普通用户',
      tone: info.elevated ? 'warn' : 'default',
    },
    { label: '时区 / 区域', value: locale.timeZone || '未知', hint: `区域 ${locale.locale}` },
    { label: '主机运行时', value: `Node ${process.versions.node}`, hint: runtimeHint },
    { label: '数据目录', value: String(env?.dataDir ?? '未知'), hint: '可在侧栏底部打开数据目录' },
  ]
  if (hardware?.gpus.length) rows.push({ label: '显卡', value: hardware.gpus.join(' / ') })
  if (network.primary) rows.push({ label: '本机 IPv4', value: network.primary.address, hint: network.primary.name })
  for (const disk of disks) {
    rows.push({
      label: `${disk.mount} 磁盘`,
      value: `可用 ${formatBytes(disk.free)} / 共 ${formatBytes(disk.total)}`,
      hint: `已用 ${disk.percent}%`,
      tone: usageTone(disk.percent),
    })
  }

  // ---------- 增强仪表盘：主指标 / 磁盘容量 / 设备与运行时档案 ----------
  const metrics: UiInfoMetric[] = [
    {
      id: 'cpu',
      label: 'CPU 使用率',
      value: `${cpuSample.usagePercent}%`,
      hint: cpuHint,
      percent: cpuSample.usagePercent,
      tone: usageTone(cpuSample.usagePercent),
      trend: cpuSample.trend,
    },
    {
      id: 'memory',
      label: '内存使用率',
      value: `${memoryPercent}%`,
      hint: `已用 ${formatBytes(memoryUsed)} / 共 ${formatBytes(memoryTotal)} · 可用 ${formatBytes(memoryFree)}`,
      percent: memoryPercent,
      tone: usageTone(memoryPercent),
      trend: memoryTrendCopy,
    },
  ]
  if (systemDisk) {
    metrics.push({
      id: 'system-disk',
      label: `系统盘 ${systemDisk.mount}`,
      value: `${systemDisk.percent}%`,
      hint: `可用 ${formatBytes(systemDisk.free)} / 共 ${formatBytes(systemDisk.total)}`,
      percent: systemDisk.percent,
      tone: usageTone(systemDisk.percent),
    })
  } else {
    metrics.push({ id: 'system-disk', label: '磁盘占用', value: '—', hint: '未检测到可用固定磁盘' })
  }

  const osRows: UiInfoRow[] = [
    { label: '操作系统', value: osVersion, hint: `版本 ${info.release} · ${archLabel(info)}` },
    { label: '计算机名', value: info.hostname || '未知' },
    {
      label: '当前用户',
      value: info.username || '未知',
      hint: info.elevated ? '管理员权限' : '普通用户',
      tone: info.elevated ? 'warn' : 'default',
    },
    { label: '时区 / 区域', value: locale.timeZone || '未知', hint: `区域 ${locale.locale}` },
  ]

  const hardwareRows: UiInfoRow[] = [
    { label: '处理器', value: cpuModel, hint: [coresText, baseSpeedText].filter(Boolean).join(' · ') },
  ]
  const cacheText = formatCache(hardware)
  if (cacheText) hardwareRows.push({ label: '缓存 / 频率', value: cacheText })
  if (cpuSample.perCore.length) {
    hardwareRows.push({
      label: '各线程负载',
      value: `峰值 ${Math.max(...cpuSample.perCore)}%`,
      hint: cpuSample.perCore.map((value) => `${value}%`).join(' · '),
    })
  }
  if (hardware?.gpus.length) hardwareRows.push({ label: '显卡', value: hardware.gpus.join(' / ') })
  const machineText = [hardware?.manufacturer, hardware?.model].filter(Boolean).join(' ')
  if (machineText) hardwareRows.push({ label: '主板 / 机型', value: machineText })
  if (hardware?.battery) {
    const batteryHint = hardware.battery.status === 2
      ? '接通电源'
      : hardware.battery.status === 1
        ? '电池供电'
        : hardware.battery.status === 3
          ? '已充满'
          : '电源状态未知'
    hardwareRows.push({ label: '电池电量', value: `${hardware.battery.percent}%`, hint: batteryHint })
  }

  const networkRows: UiInfoRow[] = [
    network.primary
      ? { label: '本机 IPv4', value: network.primary.address, hint: network.primary.name }
      : { label: '本机 IPv4', value: '未检测到', hint: '没有非回环 IPv4 网络接口' },
    {
      label: '活跃接口',
      value: network.count > 0 ? `${network.count} 个` : '无',
      ...(network.names.length ? { hint: network.names.slice(0, 4).join('、') } : {}),
    },
  ]

  const runtimeRows: UiInfoRow[] = [
    { label: '主机运行时', value: `Node ${process.versions.node}`, hint: runtimeHint },
    {
      label: '主机进程',
      value: `PID ${process.pid}`,
      hint: `常驻内存 ${formatBytes(process.memoryUsage().rss)} · V8 ${process.versions.v8}`,
    },
    { label: '数据目录', value: String(env?.dataDir ?? '未知'), hint: '可在侧栏底部打开数据目录' },
  ]

  const groups: UiInfoGroup[] = [
    { title: '操作系统', rows: osRows },
    { title: '硬件档案', rows: hardwareRows },
    { title: '网络连接', rows: networkRows },
    { title: '主机运行时', rows: runtimeRows },
  ]

  const dashboardDisks: UiInfoDisk[] = disks.map((disk) => ({ ...disk }))
  const dashboard: UiInfoDashboard = {
    uptime: {
      seconds: uptimeSeconds,
      collectedAt,
      ...(bootAt > 0 ? { bootAt } : {}),
    },
    metrics,
    ...(dashboardDisks.length ? { disks: dashboardDisks } : {}),
    groups,
    note: '每秒采样 CPU、内存与磁盘；设备档案缓存 5 分钟；运行时长由本机时钟每秒走时。',
  }

  return {
    rows: rows.slice(0, 24),
    dashboard,
    updatedAt: collectedAt,
  }
}

export function apply(ctx: any): void {
  const cpuTracker = new CpuUsageTracker(HISTORY_LIMIT)
  cpuTracker.seed()
  const memoryTrend: number[] = []
  ctx.effect(() => ctx.ui.register(name, contributes, kind))
  ctx.effect(() => ctx.ui.resolve(name, 'system-overview', () => buildSystemInfoValue(ctx, cpuTracker, memoryTrend)))
}
