/** 电脑信息插件 2.0 纯函数：CPU 差值采样、Windows 硬件 JSON 解析、网络摘要。 */
import type { CpuInfo, NetworkInterfaceInfo } from 'node:os'
import { describe, expect, it } from 'vitest'
import {
  captureCpuSnapshot,
  CpuUsageTracker,
  lifetimeUsagePercent,
} from '../packages/plugins/system-info/src/cpu.ts'
import { parseHardwareProbe } from '../packages/plugins/system-info/src/hardware.ts'
import { collectNetworkSummary } from '../packages/plugins/system-info/src/network.ts'

function cpu(idle: number, user: number, sys = 0, nice = 0, irq = 0): CpuInfo {
  return { model: 'Test CPU', speed: 3000, times: { user, nice, sys, idle, irq } }
}

describe('CPU 间隔采样', () => {
  it('使用相邻样本的 time 差值计算总体与每核百分比', () => {
    const tracker = new CpuUsageTracker(24)
    tracker.seed([cpu(1000, 1000), cpu(1000, 1000)])
    const sample = tracker.sample([cpu(1500, 1500), cpu(1900, 1100)])
    // 核心 1: Δtotal=1000, Δidle=500 → 50%；核心 2: Δtotal=1000, Δidle=900 → 10%；总体：Δtotal=2000, Δidle=1400 → 30%。
    expect(sample.perCore).toEqual([50, 10])
    expect(sample.usagePercent).toBe(30)
    expect(sample.trend).toEqual([30])
  })

  it('趋势只保留配置的最近样本数；首次样本无历史差值时回退到开机以来均值', () => {
    const tracker = new CpuUsageTracker(3)
    const first = tracker.sample([cpu(750, 250, 0, 0, 0)])
    expect(first.usagePercent).toBe(25)
    expect(first.trend).toEqual([25])
    tracker.seed([cpu(750, 250)])
    let idle = 750
    let user = 250
    let last = first
    for (const idleDelta of [500, 400, 300, 200]) {
      idle += idleDelta
      user += 1000 - idleDelta
      last = tracker.sample([cpu(idle, user)])
    }
    const snapshot = captureCpuSnapshot([cpu(0, 1000)])
    expect(lifetimeUsagePercent(snapshot)).toBe(100)
    expect(last.usagePercent).toBe(80)
    expect(last.trend.length).toBe(3)
    expect(last.trend[last.trend.length - 1]).toBe(last.usagePercent)
  })

  it('计数器回退/空 CPU 列表不产生 NaN 或负数', () => {
    const tracker = new CpuUsageTracker()
    tracker.seed([cpu(100, 100)])
    const reset = tracker.sample([cpu(1, 0)])
    expect(Number.isFinite(reset.usagePercent)).toBe(true)
    expect(reset.usagePercent).toBeGreaterThanOrEqual(0)
    expect(reset.usagePercent).toBeLessThanOrEqual(100)
    tracker.seed([])
    const empty = tracker.sample([])
    expect(empty).toEqual({ usagePercent: 0, perCore: [], trend: expect.any(Array) })
  })
})

describe('Windows 硬件档案解析', () => {
  it('归一化 CPU 物理核心/线程、缓存、GPU 去重、整机型号与电池', () => {
    const raw = JSON.stringify({
      cpu: {
        Name: 'AMD Ryzen 5 5600 6-Core Processor              ',
        NumberOfCores: 6,
        NumberOfLogicalProcessors: 12,
        MaxClockSpeed: 3501,
        L2CacheSize: 3072,
        L3CacheSize: 32768,
      },
      gpus: ['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 3060', ' '],
      cs: { Manufacturer: 'MAXSUN', Model: 'MS-B550M GAMING WIFI' },
      battery: [{ EstimatedChargeRemaining: 87, BatteryStatus: 2 }],
    })
    expect(parseHardwareProbe(raw)).toEqual({
      cpuPhysicalCores: 6,
      cpuLogicalCores: 12,
      cpuMaxSpeedMhz: 3501,
      cpuL2CacheKB: 3072,
      cpuL3CacheKB: 32768,
      gpus: ['NVIDIA GeForce RTX 3060'],
      manufacturer: 'MAXSUN',
      model: 'MS-B550M GAMING WIFI',
      battery: { percent: 87, status: 2 },
    })
  })

  it('BOM/额外空白可解析；非法 JSON 或没有可用字段返回 undefined', () => {
    expect(parseHardwareProbe('\uFEFF ' + JSON.stringify({ cs: { Model: ' PC ' } }) + ' \n')).toEqual({ gpus: [], model: 'PC' })
    expect(parseHardwareProbe('{bad json')).toBeUndefined()
    expect(parseHardwareProbe('{}')).toBeUndefined()
    expect(parseHardwareProbe('')).toBeUndefined()
    expect(parseHardwareProbe(JSON.stringify({ battery: [{ EstimatedChargeRemaining: 200, BatteryStatus: 2 }] }))).toBeUndefined()
  })
})

describe('网络接口摘要', () => {
  it('优先选择非虚拟 IPv4 接口，统计活跃接口并忽略回环/APIPA/内部地址', () => {
    const address = (overrides: Partial<NetworkInterfaceInfo> = {}): NetworkInterfaceInfo => ({
      address: '192.168.1.10',
      netmask: '255.255.255.0',
      family: 'IPv4',
      mac: 'aa:bb:cc:dd:ee:ff',
      internal: false,
      cidr: '192.168.1.10/24',
      ...overrides,
    }) as NetworkInterfaceInfo
    const summary = collectNetworkSummary({
      'vEthernet (WSL)': [address({ address: '172.20.0.1' })],
      WLAN: [
        address({ address: 'fe80::1', family: 'IPv6', internal: false }),
        address({ address: '192.168.1.10' }),
      ],
      'Loopback Pseudo-Interface 1': [address({ address: '127.0.0.1', internal: true })],
      Teredo: [address({ address: '169.254.1.2' })],
    })
    expect(summary.count).toBe(2)
    expect(summary.primary).toEqual({ name: 'WLAN', address: '192.168.1.10', mac: 'aa:bb:cc:dd:ee:ff' })
    expect(summary.names).toEqual(['vEthernet (WSL)', 'WLAN'])

    const none = collectNetworkSummary({ Loopback: [address({ internal: true })] })
    expect(none).toEqual({ count: 0, names: [] })
  })
})
