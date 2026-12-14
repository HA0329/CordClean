import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createWalkIndex, walk, walkIndexStats } from '@cordclean/utils'
import type { WalkEntry } from '@cordclean/utils'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-walk-index-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

async function collect(dir: string, index: ReturnType<typeof createWalkIndex>): Promise<WalkEntry[]> {
  const out: WalkEntry[] = []
  for await (const entry of walk(dir, { index, maxDepth: 8 })) out.push(entry)
  return out
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('增量目录枚举索引（v0.15.0）', () => {
  it('重复遍历命中目录列表缓存；新增/删除直接子项会失效并反映变化；文件修改后大小仍取最新 stat', async () => {
    const dir = path.join(root, 'tree')
    mkdirSync(path.join(dir, 'sub'), { recursive: true })
    writeFileSync(path.join(dir, 'a.txt'), '12345', 'utf8')
    writeFileSync(path.join(dir, 'sub', 'b.txt'), '12', 'utf8')
    const index = createWalkIndex(16)

    const first = await collect(dir, index)
    expect(first.map((e) => e.name).sort()).toEqual(['a.txt', 'b.txt', 'sub'])
    let stats = walkIndexStats(index)
    expect(stats.misses).toBe(2)
    expect(stats.hits).toBe(0)

    const second = await collect(dir, index)
    stats = walkIndexStats(index)
    expect(second.map((e) => e.name).sort()).toEqual(['a.txt', 'b.txt', 'sub'])
    expect(stats.hits).toBe(2)
    expect(stats.misses).toBe(2)

    // 文件内容/大小变化不改变父目录列表，但 walk 每次都会重新 lstat 文件。
    await sleep(30)
    writeFileSync(path.join(dir, 'a.txt'), '1234567890', 'utf8')
    const third = await collect(dir, index)
    expect(third.find((e) => e.name === 'a.txt')?.size).toBe(10)

    // 新增直接子文件 → 目录 mtime 变化 → 缓存失效，必须看到新文件。
    await sleep(30)
    writeFileSync(path.join(dir, 'c.txt'), 'x', 'utf8')
    const fourth = await collect(dir, index)
    expect(fourth.map((e) => e.name)).toContain('c.txt')
    expect(walkIndexStats(index).invalidations).toBeGreaterThanOrEqual(1)

    // 删除直接子文件 → 不能从旧缓存里继续返回。
    await sleep(30)
    rmSync(path.join(dir, 'c.txt'))
    const fifth = await collect(dir, index)
    expect(fifth.map((e) => e.name)).not.toContain('c.txt')
  })

  it('不传索引时行为不变；缓存目录数上限会淘汰旧条目', async () => {
    const dir = path.join(root, 'plain')
    mkdirSync(path.join(dir, 'nested'), { recursive: true })
    writeFileSync(path.join(dir, 'nested', 'x.txt'), 'x', 'utf8')
    const withoutIndex: WalkEntry[] = []
    for await (const entry of walk(dir)) withoutIndex.push(entry)
    expect(withoutIndex.map((e) => e.name).sort()).toEqual(['nested', 'x.txt'])

    const tiny = createWalkIndex(1)
    await collect(dir, tiny)
    expect(walkIndexStats(tiny).entries).toBeLessThanOrEqual(1)
  })
})
