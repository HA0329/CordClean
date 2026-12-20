/** 内置电脑信息插件（v0.34.0）：独立 in-process widget，通过 overview.system slot 提供只读快照。 */
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-system-info-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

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
      expect(card?.refreshMs).toBeGreaterThanOrEqual(1000)
    } finally {
      await app.dispose()
    }
  })

  it('resolver 返回丰富的电脑基础信息，含系统/处理器/内存/时区/磁盘，禁用即撤回', async () => {
    const app = await createApp({ dataDir: path.join(root, 'lifecycle'), logger: false })
    try {
      const value = await app.ctx.ui.resolveValue('system-info', 'system-overview') as { rows: Array<{ label: string; value: string | number; hint?: string; tone?: string }> }
      expect(Array.isArray(value.rows)).toBe(true)
      expect(value.rows.length).toBeGreaterThanOrEqual(10)
      const labels = value.rows.map((row) => row.label)
      for (const label of ['操作系统', '处理器', 'CPU 使用率', '物理内存', '系统启动', '计算机名', '当前用户', '时区 / 区域', '主机运行时', '数据目录']) {
        expect(labels).toContain(label)
      }
      expect(labels.some((label) => / 磁盘$/.test(label))).toBe(true)
      for (const row of value.rows) {
        expect(typeof row.label).toBe('string')
        expect(row.label.length).toBeGreaterThan(0)
        expect(['string', 'number']).toContain(typeof row.value)
      }
      const osRow = value.rows.find((row) => row.label === '操作系统')!
      expect(String(osRow.value)).toMatch(/Windows|Linux|Darwin/)
      expect(String(osRow.hint)).toContain('版本')
      const memoryRow = value.rows.find((row) => row.label === '物理内存')!
      expect(String(memoryRow.value)).toContain('已用')
      expect(String(memoryRow.hint)).toContain('可用')
      const cpuRow = value.rows.find((row) => row.label === '处理器')!
      expect(String(cpuRow.value).length).toBeGreaterThan(0)
      expect(String(cpuRow.hint)).toContain('逻辑处理器')

      await app.ctx.plugins.disable('system-info')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'system-info')).toBe(false)
      await expect(app.ctx.ui.resolveValue('system-info', 'system-overview')).rejects.toThrow()
      expect(app.ctx.plugins.list().find((item) => item.id === 'system-info')?.enabled).toBe(false)

      await app.ctx.plugins.enable('system-info')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'system-info')).toBe(true)
      const again = await app.ctx.ui.resolveValue('system-info', 'system-overview') as { rows: Array<{ label: string }> }
      expect(again.rows.map((row) => row.label)).toContain('操作系统')
    } finally {
      await app.dispose()
    }
  })
})
