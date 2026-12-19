import { describe, expect, it } from 'vitest'
import { isStableDuplicateSnapshot } from '../packages/plugins/duplicates/src/index.ts'
import type { DuplicateFileSnapshot } from '../packages/plugins/duplicates/src/index.ts'

const candidate = { size: 4096, mtimeMs: 1000 }
const snapshot: DuplicateFileSnapshot = {
  size: 4096,
  mtimeMs: 1000,
  ctimeMs: 900,
  ino: 42,
  dev: 7,
  isFile: true,
  isSymbolicLink: false,
}

const changed = (patch: Partial<DuplicateFileSnapshot>): DuplicateFileSnapshot => ({ ...snapshot, ...patch })

describe('duplicates 文件快照稳定性', () => {
  it('接受枚举后未变化的普通文件', () => {
    expect(isStableDuplicateSnapshot(candidate, snapshot, snapshot)).toBe(true)
  })

  it('拒绝枚举后大小或修改时间变化的文件', () => {
    expect(isStableDuplicateSnapshot(candidate, changed({ size: 8192 }), changed({ size: 8192 }))).toBe(false)
    expect(isStableDuplicateSnapshot(candidate, snapshot, changed({ mtimeMs: 1001 }))).toBe(false)
  })

  it('拒绝哈希期间被替换的文件身份', () => {
    expect(isStableDuplicateSnapshot(candidate, snapshot, changed({ ino: 99 }))).toBe(false)
    expect(isStableDuplicateSnapshot(candidate, snapshot, changed({ dev: 8 }))).toBe(false)
    expect(isStableDuplicateSnapshot(candidate, snapshot, changed({ ctimeMs: 901 }))).toBe(false)
  })

  it('拒绝符号链接及非普通文件', () => {
    expect(isStableDuplicateSnapshot(candidate, snapshot, changed({ isSymbolicLink: true }))).toBe(false)
    expect(isStableDuplicateSnapshot(candidate, changed({ isFile: false }), snapshot)).toBe(false)
  })
})
