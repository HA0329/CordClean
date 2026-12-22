/** 大文件扫描 2.0：只读洞察聚合、worker/进程内回退的声明式 UI 贡献与生命周期。 */
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import { defineCleanerPlugin, formatBytes } from '@cordclean/shared'
import {
  buildLargeFilesCountView,
  buildLargeFilesFocusView,
  createLargeFilesInsightBuilder,
} from '../packages/plugins/large-files/src/insights.ts'

const DAY = 86_400_000
const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-large-files-insights-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function makeFixture(name: string): { fixture: string; dataDir: string } {
  const fixture = path.join(root, `${name}-fixture`)
  const dataDir = path.join(root, `${name}-data`)
  mkdirSync(path.join(fixture, 'alpha'), { recursive: true })
  mkdirSync(path.join(fixture, 'beta'), { recursive: true })
  writeFileSync(path.join(fixture, 'alpha', 'one.bin'), Buffer.alloc(Math.round(1.5 * 1024 * 1024), 1))
  writeFileSync(path.join(fixture, 'alpha', 'two.bin'), Buffer.alloc(Math.round(1.2 * 1024 * 1024), 2))
  writeFileSync(path.join(fixture, 'beta', 'three.log'), Buffer.alloc(Math.round(1.1 * 1024 * 1024), 3))
  writeFileSync(path.join(fixture, 'small.txt'), 'below threshold')
  const old = new Date(Date.now() - 400 * DAY)
  utimesSync(path.join(fixture, 'beta', 'three.log'), old, old)
  return { fixture, dataDir }
}

const settingsFor = (fixture: string) => ({
  analysis: { roots: [fixture], readOnlyRoots: [], excludes: [] },
  scan: { largeFileThreshold: 1024 * 1024, maxEntriesPerTask: 5000, maxDepth: 10 },
})

describe('大文件扫描洞察（纯函数）', () => {
  it('聚合最大目录、扩展名、最大文件与年龄分布，并格式化概览卡片', () => {
    const now = Date.now()
    const fixtureRoot = path.join(root, 'pure-fixture')
    const builder = createLargeFilesInsightBuilder([fixtureRoot], now)
    builder.add({ path: path.join(fixtureRoot, 'Videos', 'movie.iso'), size: 2_000_000, mtimeMs: now - 5 * DAY })
    builder.add({ path: path.join(fixtureRoot, 'Videos', 'clip.iso'), size: 1_000_000, mtimeMs: now - 500 * DAY })
    builder.add({ path: path.join(fixtureRoot, 'archives', 'old.zip'), size: 500_000, mtimeMs: now - 800 * DAY })
    const insight = builder.finish({
      scannedAt: now, threshold: 1_000_000, traversed: 42, reported: 2, excluded: 1, elapsedMs: 1200, truncated: false, errors: 0,
    })

    expect(insight.hits).toBe(3)
    expect(insight.totalBytes).toBe(3_500_000)
    expect(insight.topDirectories[0]).toEqual({ label: 'Videos', bytes: 3_000_000, count: 2 })
    expect(insight.topDirectories[1]).toEqual({ label: 'archives', bytes: 500_000, count: 1 })
    expect(insight.topExtensions.map((bucket) => bucket.label)).toEqual(['.iso', '.zip'])
    expect(insight.topFile).toEqual({ name: 'movie.iso', size: 2_000_000, directory: 'Videos' })
    expect(insight.oldCount).toBe(2)
    expect(insight.oldBytes).toBe(1_500_000)
    expect(insight.recentCount).toBe(1)
    expect(insight.recentBytes).toBe(2_000_000)

    const count = buildLargeFilesCountView(insight)
    expect(count.value).toBe(3)
    expect(count.text).toContain('3 个')
    expect(count.text).toContain(formatBytes(3_500_000))
    const focus = buildLargeFilesFocusView(insight)
    expect(focus.items.length).toBeLessThanOrEqual(8)
    expect(focus.items.join('\n')).toContain('目录：Videos')
    expect(focus.items.join('\n')).toContain('类型：.iso')
    expect(focus.items.join('\n')).toContain('最大：movie.iso')
    expect(focus.items.join('\n')).toContain('较早：超过 1 年 · 2 个')
    expect(focus.items.join('\n')).toContain('完整')
  })

  it('尚未扫描/零候选给出可读回退，不返回空列表', () => {
    expect(buildLargeFilesCountView()).toEqual({ value: 0, text: '尚未扫描' })
    expect(buildLargeFilesFocusView().items[0]).toContain('尚未运行大文件扫描')
    const empty = createLargeFilesInsightBuilder([path.join(root, 'empty')], Date.now()).finish({
      scannedAt: Date.now(), threshold: 1024, traversed: 0, reported: 0, excluded: 0, elapsedMs: 3, truncated: false, errors: 0,
    })
    expect(buildLargeFilesFocusView(empty).items.join('\n')).toContain('未发现 ≥')
    expect(buildLargeFilesFocusView(empty).items.join('\n')).toContain('完整')
  })

  it('defineCleanerPlugin 保留并转发 contributes（v0.36.0 共享契约）', () => {
    const plugin = defineCleanerPlugin({
      name: 'demo-contributes',
      setup() {},
      contributes: { slots: [{ slot: 'overview.cards', id: 'demo-card', type: 'text', title: 'Demo', fallback: 'ok' }] },
    })
    expect(plugin.contributes?.slots?.[0]).toMatchObject({ slot: 'overview.cards', id: 'demo-card' })
  })
})

describe('大文件扫描 2.0 的 worker UI 贡献', () => {
  it('扫描后概览卡片数据显示聚合结果；禁用撤回、重启用归零', async () => {
    const { fixture, dataDir } = makeFixture('worker')
    const app = await createApp({ dataDir, logger: false, settingsOverrides: settingsFor(fixture) })
    try {
      await app.ctx.plugins.enable('large-files')
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'large-files')!
      expect(plugin.runtime).toBe('worker')
      expect(plugin.version).toBe('2.0.0')
      const entry = app.ctx.ui.list().find((item) => item.pluginId === 'large-files')
      expect(entry?.contributions.slots?.map((slot) => slot.id)).toEqual(['large-files-insight-count', 'large-files-insight-focus'])

      expect(await app.ctx.ui.resolveValue('large-files', 'large-files-insight-count')).toEqual({ value: 0, text: '尚未扫描' })
      expect((await app.ctx.ui.resolveValue('large-files', 'large-files-insight-focus') as { items: string[] }).items[0]).toContain('尚未运行')

      const report = await app.ctx.cleaner.scan({ taskIds: ['large-files'] })
      expect(report.items.length).toBe(3)
      const count = await app.ctx.ui.resolveValue('large-files', 'large-files-insight-count') as { value: number; text: string }
      expect(count.value).toBe(3)
      expect(count.text).toContain('3 个')
      const focus = await app.ctx.ui.resolveValue('large-files', 'large-files-insight-focus') as { items: string[] }
      const text = focus.items.join('\n')
      expect(text).toContain('目录：alpha')
      expect(text).toContain('类型：.bin')
      expect(text).toContain('最大：one.bin')
      expect(text).toContain('较早：超过 1 年 · 1 个')
      expect(text).toContain('完整')

      await app.ctx.plugins.disable('large-files')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'large-files')).toBe(false)
      await expect(app.ctx.ui.resolveValue('large-files', 'large-files-insight-count')).rejects.toThrow()
      await app.ctx.plugins.enable('large-files')
      expect(await app.ctx.ui.resolveValue('large-files', 'large-files-insight-count')).toEqual({ value: 0, text: '尚未扫描' })
    } finally {
      await app.dispose()
    }
  }, 60_000)

  it('CORDCLEAN_BUILTIN_WORKER=0 进程内回退也会登记 contributes 并注册 resolver', async () => {
    const previous = process.env.CORDCLEAN_BUILTIN_WORKER
    process.env.CORDCLEAN_BUILTIN_WORKER = '0'
    const { fixture, dataDir } = makeFixture('fallback')
    const app = await createApp({ dataDir, logger: false, settingsOverrides: settingsFor(fixture) })
    try {
      await app.ctx.plugins.enable('large-files')
      const entry = app.ctx.ui.list().find((item) => item.pluginId === 'large-files')
      expect(entry?.contributions.slots).toHaveLength(2)
      expect(await app.ctx.ui.resolveValue('large-files', 'large-files-insight-count')).toEqual({ value: 0, text: '尚未扫描' })
      const report = await app.ctx.cleaner.scan({ taskIds: ['large-files'] })
      expect(report.items.length).toBe(3)
      const count = await app.ctx.ui.resolveValue('large-files', 'large-files-insight-count') as { value: number }
      expect(count.value).toBe(3)
      await app.ctx.plugins.disable('large-files')
      expect(app.ctx.ui.list().some((item) => item.pluginId === 'large-files')).toBe(false)
    } finally {
      if (previous === undefined) delete process.env.CORDCLEAN_BUILTIN_WORKER
      else process.env.CORDCLEAN_BUILTIN_WORKER = previous
      await app.dispose()
    }
  }, 60_000)
})
