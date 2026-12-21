/** 电脑信息 2.0：info 仪表盘受控解析与实时走时纯函数。 */
import { describe, expect, it } from 'vitest'
import {
  asInfoDashboard,
  asInfoRows,
  parseInfoCardValue,
} from '../packages/ui/src/components/ui-info-model.ts'
import {
  formatClockTime,
  formatDateTimeSeconds,
  liveUptimeSeconds,
  splitUptime,
} from '../packages/ui/src/utils/live-time.ts'

describe('实时走时与时间格式化', () => {
  it('运行时长按锚点+本地走时推演，时钟回拨不为负', () => {
    expect(liveUptimeSeconds(100, 1_000_000, 1_005_000)).toBe(105)
    expect(liveUptimeSeconds(100, 1_000_000, 900_000)).toBe(100)
    expect(liveUptimeSeconds(Number.NaN, 0, 0)).toBe(0)
  })

  it('总秒数拆成天+HH:mm:ss，非法输入归零', () => {
    expect(splitUptime(90_061)).toMatchObject({ days: 1, hours: 1, minutes: 1, seconds: 1, clock: '01:01:01' })
    expect(splitUptime(0)).toMatchObject({ days: 0, hours: 0, minutes: 0, seconds: 0, clock: '00:00:00' })
    expect(splitUptime(-1)).toMatchObject({ totalSeconds: 0, clock: '00:00:00' })
    expect(splitUptime(Number.NaN)).toMatchObject({ totalSeconds: 0, clock: '00:00:00' })
    expect(splitUptime(4 * 86_400 + 3_661).clock).toBe('01:01:01')
  })

  it('时钟/日期时间格式化容错', () => {
    expect(formatClockTime(0)).toBe('—')
    expect(formatClockTime(Number.NaN)).toBe('—')
    expect(formatClockTime(Date.now())).toMatch(/^\d{2}:\d{2}:\d{2}$/)
    expect(formatDateTimeSeconds(0)).toBe('—')
    expect(formatDateTimeSeconds(Date.now())).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })
})

describe('info rows 兼容归一化', () => {
  it('保留合法行、过滤非法值/未知 tone，并限制为 24 行', () => {
    const rows = Array.from({ length: 30 }, (_, index) => ({
      label: `项${index}`,
      value: index === 0 ? 42 : `值${index}`,
      hint: index === 1 ? '说明' : undefined,
      tone: index === 2 ? 'evil' : index === 3 ? 'warn' : undefined,
    }))
    rows.push({ label: ' ', value: '空标签' } as any, { label: '非法值', value: { a: 1 } } as any)
    const normalized = asInfoRows({ rows })
    expect(normalized).toHaveLength(24)
    expect(normalized[0]).toEqual({ label: '项0', value: 42 })
    expect(normalized[1]).toEqual({ label: '项1', value: '值1', hint: '说明' })
    expect(normalized[2].tone).toBeUndefined()
    expect(normalized[3].tone).toBe('warn')
    expect(asInfoRows(null)).toEqual([])
    expect(asInfoRows({ rows: 'no' })).toEqual([])
  })
})

describe('info dashboard 受控解析', () => {
  const valid = () => ({
    rows: [{ label: '操作系统', value: 'Windows 11' }],
    updatedAt: 1_700_000_000_000,
    dashboard: {
      uptime: { seconds: 3_725, collectedAt: 1_700_000_000_000, bootAt: 1_699_996_275_000 },
      metrics: [
        { id: 'cpu', label: 'CPU 使用率', value: '25%', hint: '6 核 12 线程', percent: 25, tone: 'good', trend: [10, 20, 25] },
        { id: 'memory', label: '内存使用率', value: '48%', percent: 48 },
      ],
      disks: [{ mount: 'C:', total: 1000, free: 300, used: 700, percent: 70, system: true }],
      groups: [{
        title: '操作系统',
        rows: [{ label: '计算机名', value: 'PC' }, { label: '当前用户', value: 'Administrator', tone: 'warn' }],
      }],
      note: '测试采样说明',
    },
  })

  it('有效 dashboard 归一化并保留 rows/updatedAt', () => {
    const view = parseInfoCardValue(valid())
    expect(view.rows).toHaveLength(1)
    expect(view.updatedAt).toBe(1_700_000_000_000)
    expect(view.dashboard).toBeTruthy()
    expect(view.dashboard?.uptime).toEqual({ seconds: 3_725, collectedAt: 1_700_000_000_000, bootAt: 1_699_996_275_000 })
    expect(view.dashboard?.metrics[0]).toMatchObject({ id: 'cpu', value: '25%', percent: 25, tone: 'good', trend: [10, 20, 25] })
    expect(view.dashboard?.disks?.[0]).toMatchObject({ mount: 'C:', used: 700, free: 300, percent: 70, system: true })
    expect(view.dashboard?.groups?.[0].rows[1].tone).toBe('warn')
  })

  it('夹紧百分比/容量、丢弃未知 tone、限制数量与趋势样本', () => {
    const raw: any = valid()
    raw.dashboard.metrics = Array.from({ length: 9 }, (_, index) => ({
      id: index === 0 ? 'bad id!' : `metric-${index}`,
      label: `指标${index}`,
      value: `v${index}`,
      percent: index === 0 ? 180 : index === 1 ? -3 : 50,
      tone: index === 2 ? 'dangerous' : 'warn',
      trend: Array.from({ length: 30 }, (_, sample) => sample === 0 ? 200 : sample),
    }))
    raw.dashboard.disks = Array.from({ length: 10 }, (_, index) => ({
      mount: `X${index}:`, total: 100, free: 400, used: 500, percent: 200,
    }))
    raw.dashboard.groups = Array.from({ length: 7 }, (_, index) => ({
      title: `组${index}`,
      rows: Array.from({ length: 12 }, (_, row) => ({ label: `R${row}`, value: 'v' })),
    }))
    const dashboard = asInfoDashboard(raw)!
    expect(dashboard.metrics).toHaveLength(4)
    expect(dashboard.metrics[0].id).toBe('metric-1')
    expect(dashboard.metrics[0].percent).toBe(100)
    expect(dashboard.metrics[1].percent).toBeUndefined()
    expect(dashboard.metrics[2].tone).toBeUndefined()
    expect(dashboard.metrics[0].trend).toHaveLength(24)
    expect(dashboard.metrics[0].trend![0]).toBe(100)
    expect(dashboard.disks).toHaveLength(8)
    expect(dashboard.disks![0]).toMatchObject({ total: 100, free: 100, used: 100, percent: 100 })
    expect(dashboard.groups).toHaveLength(4)
    expect(dashboard.groups![0].rows).toHaveLength(8)
  })

  it('dashboard 缺少有效 uptime/metrics 时回退到 rows；无效结构不抛错', () => {
    const missing = valid() as any
    delete missing.dashboard.uptime
    const view = parseInfoCardValue(missing)
    expect(view.dashboard).toBeUndefined()
    expect(view.rows).toHaveLength(1)

    const emptyMetrics = valid() as any
    emptyMetrics.dashboard.metrics = []
    expect(parseInfoCardValue(emptyMetrics).dashboard).toBeUndefined()

    expect(parseInfoCardValue(null)).toEqual({ rows: [] })
    expect(parseInfoCardValue('junk')).toEqual({ rows: [] })
    expect(asInfoDashboard({ dashboard: { uptime: null, metrics: 'x' } })).toBeUndefined()
  })
})
