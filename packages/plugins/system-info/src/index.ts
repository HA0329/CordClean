/**
 * 电脑信息（system-info）可信内置 widget 插件（v0.34.0）。
 *
 * 职责：把概览页原本内嵌的「系统信息」拆成独立、可启停的插件，通过
 * `overview.system` slot 提供更完整的电脑基础信息只读快照。
 * 这是 in-process 可信内置插件：只读取 ctx.system / Node os 信息，不清理、不联网、不写文件。
 */
import os from 'node:os'
import { formatBytes, formatDuration, type PluginUiContributions, type UiInfoRow } from '@cordclean/shared'

export const name = 'system-info'
export const version = '1.0.0'
export const description = '在概览中展示操作系统、处理器、内存、磁盘、启动时间与运行时等只读电脑信息'
export const kind = 'widget'
export const inject = ['ui', 'system']

export const contributes: PluginUiContributions = {
  slots: [{
    slot: 'overview.system',
    id: 'system-overview',
    type: 'info',
    title: '电脑信息',
    description: '系统、处理器、内存、磁盘与运行时的只读快照',
    resolve: 'system-overview',
    refreshMs: 15_000,
    order: 10,
    fallback: { rows: [{ label: '状态', value: '正在读取电脑信息…' }] },
  }],
}

let previousCpuTimes: { idle: number; total: number } | undefined

function readCpuUsage(): number {
  let idle = 0
  let total = 0
  for (const cpu of os.cpus()) {
    const t = cpu.times
    idle += t.idle
    total += t.user + t.nice + t.sys + t.idle + t.irq
  }
  let percent = 0
  if (previousCpuTimes && total > previousCpuTimes.total) {
    const deltaTotal = total - previousCpuTimes.total
    const deltaIdle = idle - previousCpuTimes.idle
    percent = 100 * (1 - deltaIdle / deltaTotal)
  } else if (total > 0) {
    percent = 100 * (1 - idle / total)
  }
  previousCpuTimes = { idle, total }
  return Math.max(0, Math.min(100, Math.round(percent)))
}

function formatDateTime(ms: number): string {
  const date = new Date(ms)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function archLabel(info: { arch: string }): string {
  const machine = typeof (os as { machine?: () => string }).machine === 'function'
    ? (os as { machine: () => string }).machine()
    : ''
  if (!machine || machine === info.arch) return info.arch || '未知'
  return `${info.arch} (${machine})`
}

async function buildSystemInfoRows(ctx: any): Promise<{ rows: UiInfoRow[] }> {
  const [info, live] = await Promise.all([ctx.system.info(), ctx.system.live()])
  const env = ctx.system.env
  const memoryTotal = Number(live.memoryTotal ?? info.memoryTotal) || 0
  const memoryFree = Number(live.memoryFree ?? info.memoryFree) || 0
  const memoryUsed = Math.max(0, memoryTotal - memoryFree)
  const memoryPercent = memoryTotal > 0 ? Math.round((memoryUsed / memoryTotal) * 100) : 0
  const uptimeSeconds = Number(live.uptimeSeconds ?? info.uptimeSeconds) || 0
  const bootAt = Date.now() - uptimeSeconds * 1000
  const cpuSpeed = Number(os.cpus()[0]?.speed) || 0
  const cpuHint = [
    `${info.cpuCores || os.cpus().length} 个逻辑处理器`,
    cpuSpeed > 0 ? `基准 ${(cpuSpeed / 1000).toFixed(2)} GHz` : '',
  ].filter(Boolean).join(' · ')
  const osVersion = (typeof (os as { version?: () => string }).version === 'function'
    ? (os as { version: () => string }).version().trim()
    : '') || `Windows ${info.release}`
  const cpuUsage = readCpuUsage()
  const locale = Intl.DateTimeFormat().resolvedOptions()
  const runtimeHint = process.versions.electron ? `Electron ${process.versions.electron}` : '独立 Node 进程'

  const rows: UiInfoRow[] = [
    { label: '操作系统', value: osVersion, hint: `版本 ${info.release} · ${archLabel(info)}` },
    { label: '处理器', value: info.cpuModel || '未知', hint: cpuHint },
    { label: 'CPU 使用率', value: `${cpuUsage}%`, hint: '最近一次间隔采样', tone: cpuUsage >= 85 ? 'warn' : 'default' },
    {
      label: '物理内存',
      value: `已用 ${formatBytes(memoryUsed)} / 共 ${formatBytes(memoryTotal)}`,
      hint: `占用 ${memoryPercent}% · 可用 ${formatBytes(memoryFree)}`,
      tone: memoryPercent >= 90 ? 'danger' : memoryPercent >= 80 ? 'warn' : 'default',
    },
    {
      label: '系统启动',
      value: formatDateTime(bootAt),
      hint: `已运行 ${formatDuration(uptimeSeconds * 1000)}`,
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

  for (const disk of Array.isArray(live.disks) ? live.disks : []) {
    const total = Number(disk.total) || 0
    const free = Number(disk.free) || 0
    const used = Number(disk.used) || Math.max(0, total - free)
    const percent = total > 0 ? Math.round((used / total) * 100) : 0
    rows.push({
      label: `${disk.mount} 磁盘`,
      value: `可用 ${formatBytes(Math.max(0, free))} / 共 ${formatBytes(total)}`,
      hint: `已用 ${percent}%`,
      tone: percent >= 90 ? 'danger' : percent >= 80 ? 'warn' : 'default',
    })
  }

  return { rows }
}

export function apply(ctx: any): void {
  ctx.effect(() => ctx.ui.register(name, contributes, kind))
  ctx.effect(() => ctx.ui.resolve(name, 'system-overview', async () => buildSystemInfoRows(ctx)))
}
