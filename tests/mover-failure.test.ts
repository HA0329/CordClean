import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ failRestore: false, copyCalls: 0 }))

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return {
    ...actual,
    symlink: vi.fn(async () => {
      throw Object.assign(new Error('simulated symlink EPERM'), { code: 'EPERM' })
    }),
    copyFile: vi.fn(async (...args: any[]) => {
      state.copyCalls += 1
      if (state.failRestore && state.copyCalls === 2) {
        throw Object.assign(new Error('simulated restore failure'), { code: 'EIO' })
      }
      return (actual.copyFile as any)(...args)
    }),
  }
})

import { moveFiles } from '../packages/core/src/domains/engine/mover.ts'

const tempRoots: string[] = []
afterEach(() => {
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('mover 链接失败的数据保全（v0.36.2.5 回归）', () => {
  it('链接创建失败且还原源文件也失败时，保留目标幸存副本、绝不双丢', async () => {
    state.failRestore = true
    state.copyCalls = 0
    const root = mkdtempSync(path.join(os.tmpdir(), 'cc-mover-failure-'))
    tempRoots.push(root)
    const sourceDir = path.join(root, 'src')
    const targetDir = path.join(root, 'dst')
    mkdirSync(sourceDir, { recursive: true })
    const source = path.join(sourceDir, 'important.bin')
    writeFileSync(source, 'irreplaceable-data')
    const result = await moveFiles(
      { paths: [source], targetDir },
      { check: () => ({ allowed: true }), isProtected: () => false, link: true },
    )
    expect(result.moved).toHaveLength(0)
    expect(result.failed).toHaveLength(1)
    expect(result.failed[0]!.error).toContain('原文件仍保存在目标位置')
    expect(existsSync(source)).toBe(false)
    const remaining = readdirSync(targetDir)
    expect(remaining).toHaveLength(1)
    expect(readFileSync(path.join(targetDir, remaining[0]!), 'utf8')).toBe('irreplaceable-data')
  })
})
