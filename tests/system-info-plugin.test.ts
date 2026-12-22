/** 内置电脑信息插件 2.0（v0.35.0；v0.36.0 起每秒采样）：实时仪表盘与运行时长本地走时。 */
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-system-info-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('电脑信息内置插件 system-info', () => {
  it('默认以可信 in-process widget 启用，并通过 overview.system slot 贡献 info 卡片', async () => {
    const app = await createApp({ dataDir: path.join(root, 'enabled'), logger: false })
    try {
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'system-info')
      expect(plugin).toBeDefined()
      expect(plugin?.source).toBe('builtin')
      expect(plugin?.enabled).toBe(true)
      expect(plugin?.status).toBe('active')
      expect(plugin?.runtime).toBe('in-process')
      const entry = app.ctx.ui.list().find((item) => item.pluginId === 'system-info')
      const card = entry?.contributions.slots?.find((item) => item.id === 'system-overview')
      expect(card).toMatchObject({ slot: 'overview.system', type: 'info', resolve: 'system-overview' })
      expect(card?.refreshMs).toBe(1_000)
      expect(plugin?.version).toBe('2.0.0')
    } finally {
      await app.dispose()
    }
  })

  it('resolver 返回兼容 rows 与增强 dashboard，实时锚点/趋势/磁盘/分组齐全，禁用即撤回', async () => {
    const app = await createApp({ dataDir: path.join(root, 'lifecycle'), logger: false })
    try {
      const value = await app.ctx.ui.resolveValue('system-info', 'system-overview') as any
      expect(Array.isArray(value.rows)).toBe(true)
      expect(value.rows.length).toBeGreaterThanOrEqual(10)
      const labels = value.rows.map((row: any) => row.label)
      for (const label of ['操作系统', '处理器', 'CPU 使用率', '物理内存', '系统启动', '计算机名', '当前用户', '时区 / 区域', '主机运行时', '数据目录']) {
        expect(labels).toContain(label)
      }
      expect(labels.some((label: string) => / 磁盘$/.test(label))).toBe(true)
      for (const row of value.rows as any[]) {
        expect(typeof row.label).toBe('string')
        expect(row.label.length).toBeGreaterThan(0)
        expect(['string', 'number']).toContain(typeof row.value)
      }
      const osRow = value.rows.find((row: any) => row.label === '操作系统')!
      expect(String(osRow.value)).toMatch(/Windows|Linux|Darwin/)
      expect(String(osRow.hint)).toContain('版本')
      const memoryRow = value.rows.find((row: any) => row.label === '物理内存')!
      expect(String(memoryRow.value)).toContain('已用')
      expect(String(memoryRow.hint)).toContain('可用')
      const cpuRow = value.rows.find((row: any) => row.label === '处理器')!
      expect(String(cpuRow.value).length).toBeGreaterThan(0)
      expect(String(cpuRow.hint)).toMatch(/线程|逻辑处理器/)

      const dashboard = value.dashboard
      expect(dashboard).toBeTruthy()
      expect(value.updatedAt).toBe(dashboard.uptime.collectedAt)
      expect(dashboard.uptime.seconds).toBeGreaterThan(0)
      expect(dashboard.uptime.collectedAt).toBeGreaterThan(0)
      expect(dashboard.uptime.bootAt).toBeGreaterThan(0)
      expect(dashboard.metrics.map((metric: any) => metric.id)).toEqual(['cpu', 'memory', 'system-disk'])
      for (const metric of dashboard.metrics) {
        expect(typeof metric.label).toBe('string')
        expect(typeof metric.value).toBe('string')
        if (metric.percent !== undefined) {
          expect(metric.percent).toBeGreaterThanOrEqual(0)
          expect(metric.percent).toBeLessThanOrEqual(100)
        }
        if (metric.trend) expect(metric.trend.length).toBeLessThanOrEqual(24)
      }
      expect(dashboard.disks.length).toBeGreaterThan(0)
      for (const disk of dashboard.disks) {
        expect(disk.total).toBeGreaterThan(0)
        expect(disk.free).toBeGreaterThanOrEqual(0)
        expect(disk.used).toBeGreaterThanOrEqual(0)
        expect(disk.percent).toBeGreaterThanOrEqual(0)
        expect(disk.percent).toBeLessThanOrEqual(100)
      }
      expect(dashboard.groups.map((group: any) => group.title)).toEqual(['操作系统', '硬件档案', '网络连接', '主机运行时'])
      expect(dashboard.groups[0].rows.map((row: any) => row.label)).toContain('操作系统')
      expect(dashboard.groups[3].rows.map((row: any) => row.label)).toEqual(['主机运行时', '主机进程', '数据目录'])
      expect(dashboard.groups[3].rows.find((row: any) => row.label === '主机进程')!.value).toMatch(/^PID \d+$/)
      expect(dashboard.note).toContain('每秒走时')

      // 重新读取：uptime/updatedAt 递增、CPU/内存趋势至少新增一个采样。
      const firstUptime = dashboard.uptime.seconds
      const firstUpdatedAt = value.updatedAt
      const firstTrendLength = dashboard.metrics[0].trend?.length ?? 0
      await delay(2_200)
      let next = await app.ctx.ui.resolveValue('system-info', 'system-overview') as any
      expect(next.updatedAt).toBeGreaterThan(firstUpdatedAt)
      expect(next.dashboard.uptime.seconds).toBeGreaterThanOrEqual(firstUptime + 2)
      expect(next.dashboard.metrics[0].trend.length).toBeGreaterThan(firstTrendLength)
      expect(next.dashboard.metrics[1].trend.length).toBeGreaterThanOrEqual(2)

      // Windows 硬件档案为后台只读探测：随后几轮采样应带出物理核心/缓存/GPU（非 Windows 跳过）。
      if (process.platform === 'win32') {
        let hasHardware = next.dashboard.groups[1].rows.some((row: any) => row.label === '显卡')
        for (let attempt = 0; attempt < 30 && !hasHardware; attempt++) {
          await delay(500)
          next = await app.ctx.ui.resolveValue('system-info', 'system-overview') as any
          hasHardware = next.dashboard.groups[1].rows.some((row: any) => row.label === '显卡')
            && next.dashboard.groups[1].rows.some((row: any) => row.label === '缓存 / 频率')
        }
        expect(hasHardware).toBe(true)
        expect(next.dashboard.groups[1].rows.find((row: any) => row.label === '处理器')!.hint).toMatch(/核.*线程/)
      }

      await app.ctx.plugins.disable('system-info')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'system-info')).toBe(false)
      await expect(app.ctx.ui.resolveValue('system-info', 'system-overview')).rejects.toThrow()
      expect(app.ctx.plugins.list().find((item) => item.id === 'system-info')?.enabled).toBe(false)

      await app.ctx.plugins.enable('system-info')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'system-info')).toBe(true)
      const again = await app.ctx.ui.resolveValue('system-info', 'system-overview') as any
      expect(again.rows.map((row: any) => row.label)).toContain('操作系统')
      expect(again.dashboard.metrics.map((metric: any) => metric.id)).toContain('cpu')
    } finally {
      await app.dispose()
    }
  })
})
