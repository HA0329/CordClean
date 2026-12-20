/** 具名声明式 UI slots（v0.32.0）契约回归。 */
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import {
  UI_SLOT_DEFINITIONS,
  UI_SLOT_NAMES,
  normalizeUiSlotContributions,
  type UiSlotContribution,
} from '@cordclean/shared'

const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'cordclean-ui-slots-'))
afterAll(() => rmSync(tempRoot, { recursive: true, force: true }))

describe('声明式 UI slots 纯契约', () => {
  it('宿主声明的 slot 定义固定、唯一且都有标题/说明', () => {
    expect(UI_SLOT_NAMES).toEqual(['overview.cards', 'overview.banners', 'overview.system', 'plugins.header'])
    expect(new Set(UI_SLOT_NAMES).size).toBe(UI_SLOT_NAMES.length)
    for (const name of UI_SLOT_NAMES) {
      const definition = UI_SLOT_DEFINITIONS.find((item) => item.name === name)
      expect(definition?.title).toBeTruthy()
      expect(definition?.description).toBeTruthy()
    }
  })

  it('合法 slot 贡献归一化并保留 order/icon 等字段', () => {
    const items = normalizeUiSlotContributions([
      { slot: 'plugins.header', id: 'demo', type: 'text', title: ' 演示 ', description: 'desc', fallback: 'hello', order: 10 },
      { slot: 'overview.cards', id: 'metric', type: 'metric', title: '指标', fallback: 1, unit: '项', order: -3 },
    ], 'demo-plugin')
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ slot: 'plugins.header', id: 'demo', title: '演示', fallback: 'hello', order: 10 })
    expect(items[1]).toMatchObject({ unit: '项', order: -3 })
  })

  it('overview.system 接受 info 类型键值卡片（电脑信息内置插件使用）', () => {
    const items = normalizeUiSlotContributions([{
      slot: 'overview.system', id: 'system-overview', type: 'info', title: '电脑信息', resolve: 'system-overview',
      fallback: { rows: [{ label: '操作系统', value: 'Windows 11', tone: 'good' }] }, order: 10,
    }], 'system-info')
    expect(items[0]).toMatchObject({ slot: 'overview.system', type: 'info', title: '电脑信息', order: 10 })
  })

  it('未声明 slot、重复 id、非法渲染类型/order、缺失标题都会拒绝', () => {
    const base = { slot: 'plugins.header', id: 'demo', type: 'text', title: 'T' }
    expect(() => normalizeUiSlotContributions([{ ...base, slot: 'unknown.slot' }], 'p')).toThrow(/未声明的 slot/)
    expect(() => normalizeUiSlotContributions([base, { ...base }], 'p')).toThrow(/重复/)
    expect(() => normalizeUiSlotContributions([{ ...base, type: 'html' }], 'p')).toThrow(/渲染类型非法/)
    expect(() => normalizeUiSlotContributions([{ ...base, order: 5.5 }], 'p')).toThrow(/order/)
    expect(() => normalizeUiSlotContributions([{ ...base, order: 2000 }], 'p')).toThrow(/order/)
    expect(() => normalizeUiSlotContributions([{ ...base, title: ' ' }], 'p')).toThrow(/title/)
    expect(() => normalizeUiSlotContributions({}, 'p')).toThrow(/必须是数组/)
  })
})

describe('UiContributionService 注册/生命周期', () => {
  it('slots 与旧 overviewCards/statusItems 共存，dispose 后全部撤回', async () => {
    const dataDir = path.join(tempRoot, 'register')
    const app = await createApp({ dataDir, manifest: [], loadPlugins: false, logger: false })
    try {
      const slot: UiSlotContribution = {
        slot: 'overview.banners', id: 'hello-slot', type: 'text', title: 'Slot 演示', fallback: 'slot body',
      }
      const dispose = app.ctx.ui.register('slot-demo', {
        overviewCards: [{ id: 'legacy', title: 'Legacy', type: 'text', fallback: 'legacy body' }],
        statusItems: [{ id: 'status', label: '状态' }],
        slots: [slot],
      }, 'widget')
      const entry = app.ctx.ui.list().find((item) => item.pluginId === 'slot-demo')
      expect(entry?.contributions.overviewCards?.[0]?.id).toBe('legacy')
      expect(entry?.contributions.slots).toEqual([slot])
      await expect(app.ctx.ui.resolveValue('slot-demo', 'legacy')).rejects.toThrow()
      dispose()
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'slot-demo')).toBe(false)
    } finally {
      await app.dispose()
    }
  })

  it('注册未声明 slot 或重复贡献时抛错，不写入注册表', async () => {
    const dataDir = path.join(tempRoot, 'invalid')
    const app = await createApp({ dataDir, manifest: [], loadPlugins: false, logger: false })
    try {
      expect(() => app.ctx.ui.register('bad', {
        slots: [{ slot: 'nope', id: 'x', type: 'text', title: 'X' } as any],
      })).toThrow(/未声明的 slot/)
      expect(() => app.ctx.ui.register('bad2', {
        slots: [
          { slot: 'plugins.header', id: 'dup', type: 'text', title: 'A' },
          { slot: 'plugins.header', id: 'dup', type: 'text', title: 'B' },
        ],
      })).toThrow(/重复/)
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'bad' || item.pluginId === 'bad2')).toBe(false)
    } finally {
      await app.dispose()
    }
  })
})
