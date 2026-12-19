/**
 * 目录预检与部分清理：
 * - 预检只做顶层可读性检查（旧实现递归 r+ 试探，超 5000 项/只读文件会整目录跳过）；
 * - 只读子项不再阻塞整目录删除（deletePath 会去只读后重试）。
 */
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import { preflightDirectory } from '../packages/core/src/domains/safety/executor.ts'
import { parseRunningProcessesResult } from '../packages/core/src/domains/safety/compensate.ts'
import { createSandbox, manifestOf } from './helpers.ts'

const sandbox = createSandbox()
afterAll(() => chmodRecursive(sandbox.root))

function processAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true } catch { return false }
}

function chmodRecursive(dir: string) {
  try {
    chmodSync(dir, 0o755)
    for (const entry of require('node:fs').readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) chmodRecursive(path.join(dir, entry.name))
      else chmodSync(path.join(dir, entry.name), 0o644)
    }
  } catch {}
}

describe('进程占用探测结果解析', () => {
  it('命令失败、空输出和损坏 JSON 均返回 unknown（null），不误判为无占用', () => {
    expect(parseRunningProcessesResult({ ok: false, stdout: '' })).toBeNull()
    expect(parseRunningProcessesResult({ ok: true, stdout: '' })).toBeNull()
    expect(parseRunningProcessesResult({ ok: true, stdout: '{broken' })).toBeNull()
    expect(parseRunningProcessesResult({ ok: true, stdout: 'null' })).toBeNull()
    expect(parseRunningProcessesResult({ ok: true, stdout: '{}' })).toBeNull()
  })

  it('有效的单对象和数组输出均可解析', () => {
    expect(parseRunningProcessesResult({ ok: true, stdout: '{"ExecutablePath":"C:\\\\app.exe","CommandLine":"app.exe"}' })).toEqual([{ exe: 'C:\\app.exe', cmd: 'app.exe' }])
    expect(parseRunningProcessesResult({ ok: true, stdout: '[{"ExecutablePath":"a.exe"},{"CommandLine":"b"}]' })).toEqual([{ exe: 'a.exe', cmd: '' }, { exe: '', cmd: 'b' }])
  })
})

describe('删除保护：目录预检与只读子项', () => {
  it('预检只检查顶层可读性：可读目录通过，缺失目录返回不可读', async () => {
    const dir = path.join(sandbox.root, 'preflight-ok')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'a.txt'), 'a')

    const ok = await preflightDirectory(dir)
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.entries).toBe(1)

    const missing = await preflightDirectory(path.join(sandbox.root, 'preflight-missing'))
    expect(missing.ok).toBe(false)
    expect(missing.ok ? '' : missing.message).toContain('无法读取目录')
  })

  it('规则 skipIfInUse：目录被运行中进程使用时跳过，进程退出后可清理', async () => {
    const app = await createApp({
      dataDir: path.join(sandbox.dataDir, 'skip-in-use'),
      logger: false,
      manifest: manifestOf([]),
      settingsOverrides: { clean: { mode: 'delete' } },
    })
    const dir = path.join(sandbox.root, 'busy-dir')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'cache.bin'), 'cache')
    const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)', dir], { cwd: dir, stdio: 'ignore', windowsHide: true })
    try {
      app.ctx.pathPolicy.addRoot(dir)
      app.ctx.cleaner.define({
        id: 'skip-in-use-task', name: 'skip in use', category: 'system', risk: 'safe', targets: [dir],
        scan(scan) { scan.emit({ path: dir, kind: 'directory', size: 5, meta: { skipIfInUse: true } }) },
      })
      const report = await app.ctx.cleaner.scan({ taskIds: ['skip-in-use-task'] })
      const first = await app.ctx.cleaner.clean({ items: report.items })
      expect(first.failed).toBe(1)
      // 进程探测可用时按 skipIfInUse 跳过；不可用时执行器 EBUSY 兜底也属安全拒绝
      expect(first.failures?.[0]?.message ?? '').toMatch(/skipIfInUse|占用/)
      expect(existsSync(dir)).toBe(true)
      // 结束占用进程后重试应成功（等进程探测缓存过期）
      child.kill()
      for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 100)); if (!processAlive(child.pid!)) break }
      await new Promise((r) => setTimeout(r, 1800))
      const second = await app.ctx.cleaner.clean({ items: report.items })
      expect(second.cleaned).toBe(1)
      expect(existsSync(dir)).toBe(false)
    } finally {
      try { child.kill() } catch {}
      await app.dispose()
    }
  })
  it('目录里的只读文件不再阻塞整目录删除', async () => {
    const app = await createApp({
      dataDir: path.join(sandbox.dataDir, 'in-use'),
      logger: false,
      manifest: manifestOf([]),
      settingsOverrides: { clean: { mode: 'delete' } },
    })
    try {
      const dir = path.join(sandbox.root, 'locked-dir')
      mkdirSync(dir, { recursive: true })
      writeFileSync(path.join(dir, 'normal.txt'), 'normal')
      writeFileSync(path.join(dir, 'readonly.txt'), 'locked')
      chmodSync(path.join(dir, 'readonly.txt'), 0o444)

      app.ctx.pathPolicy.addRoot(dir)
      app.ctx.cleaner.define({
        id: 'locked-task',
        name: '只读子项测试',
        category: 'system',
        risk: 'safe',
        icon: '🧪',
        defaultSelected: true,
        targets: [dir],
        scan(scan) {
          scan.emit({ path: dir, kind: 'directory', size: 11 })
        },
      })
      const report = await app.ctx.cleaner.scan({ taskIds: ['locked-task'] })
      expect(report.items).toHaveLength(1)
      const cleaned = await app.ctx.cleaner.clean({ items: report.items })
      expect(cleaned.cleaned).toBe(1)
      expect(cleaned.failed).toBe(0)
      expect(existsSync(dir)).toBe(false)
    } finally {
      await app.dispose()
    }
  })
})
