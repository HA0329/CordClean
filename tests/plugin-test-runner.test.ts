import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { runPluginRuntimeTest } from '../scripts/plugin-test-runner.ts'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-plugin-runner-test-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

function writeWorkerPackage(name: string, scanBody: string, fsRoots: string[] = ['%TEMP%/runner-root']): string {
  const dir = path.join(root, name)
  mkdirSync(dir, { recursive: true })
  const manifest = {
    id: `runner-${name}`.replace(/[^a-z0-9-]/g, '-').slice(0, 32),
    name: 'Runner Demo',
    version: '1.0.0',
    apiVersion: 2,
    kind: 'cleaner',
    entry: 'index.mjs',
    engines: { cordclean: '>=0.10.0 <1.0.0' },
    description: '运行时测试插件',
    permissions: { services: ['cleaner', 'pathPolicy', 'system'], fsRoots, network: false, subprocess: false },
  }
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(manifest, null, 2), 'utf8')
  const code = `export const name = 'runner-demo'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system']
export const description = 'runtime runner demo'
export function apply(ctx) {
  ctx.effect(() => {
    const root = String(ctx.system.env.get('TEMP')) + '/runner-root'
    ctx.pathPolicy.addRoot(root, 'runner-demo')
    return () => {}
  })
  ctx.effect(() => ctx.cleaner.define({
    id: 'runner-demo-task',
    name: 'Runner 演示任务',
    category: 'disk',
    risk: 'safe',
    defaultSelected: true,
    async scan(scan) {
      ${scanBody}
    },
  }))
}
`
  writeFileSync(path.join(dir, 'index.mjs'), code, 'utf8')
  return dir
}

describe('Plugin Test Runner（真实运行 + 沙箱）', () => {
  it('在沙箱内真实执行插件 scan：统计候选并判定合规', async () => {
    const dir = writeWorkerPackage(
      'good',
      `const root = String(ctx.system.env.get('TEMP')) + '/runner-root'
      scan.emit({ path: root + '/demo.log', kind: 'file', size: 12 })`,
    )
    const report = await runPluginRuntimeTest(dir)
    expect(report.ok).toBe(true)
    expect(report.executed).toBe(true)
    expect(report.tasks).toHaveLength(1)
    expect(report.tasks[0].drafts).toBe(1)
    expect(report.tasks[0].bytes).toBe(12)
    expect(report.violations).toEqual([])
  })

  it('候选路径越出 permissions.fsRoots 被判定违规', async () => {
    const dir = writeWorkerPackage(
      'escape',
      `const root = String(ctx.system.env.get('TEMP')) + '/outside'
      scan.emit({ path: root + '/secret.txt', kind: 'file', size: 5 })`,
    )
    const report = await runPluginRuntimeTest(dir)
    expect(report.executed).toBe(true)
    expect(report.violations.some((line) => line.includes('越出 permissions.fsRoots'))).toBe(true)
    expect(report.ok).toBe(false)
  })

  it('插件抛异常时报告错误并判为未通过', async () => {
    const dir = writeWorkerPackage('thrower', `throw new Error('boom-from-scan')`)
    const report = await runPluginRuntimeTest(dir)
    expect(report.executed).toBe(true)
    expect(report.tasks[0].errors).toBeGreaterThan(0)
    expect(report.ok).toBe(false)
  })
})
