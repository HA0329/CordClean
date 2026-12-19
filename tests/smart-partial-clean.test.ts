import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { normalizePath } from '@cordclean/utils'
import { clearDirectoryWithRestartManager } from '../packages/core/src/domains/safety/executor.ts'

const root = path.join(process.cwd(), '.tmp-smart-partial-clean')

function reset() {
  rmSync(root, { recursive: true, force: true })
  mkdirSync(root, { recursive: true })
}

afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('Windows Restart Manager 智能部分清理计划', () => {
  it('只删除 clear 文件，busy / unknown 文件保留，目录本身保留', async () => {
    reset()
    const nested = path.join(root, 'nested')
    mkdirSync(nested)
    const free = path.join(root, 'free.tmp')
    const busy = path.join(root, 'busy.tmp')
    const unknown = path.join(nested, 'unknown.tmp')
    writeFileSync(free, 'free-data')
    writeFileSync(busy, 'busy-data')
    writeFileSync(unknown, 'unknown-data')

    const query = async (paths: readonly string[]) => new Map(paths.map((value) => {
      const state = value === busy ? 'busy' : value === free ? 'clear' : 'unknown'
      return [normalizePath(value).toLowerCase(), { path: value, state, processes: [], error: state === 'unknown' ? 'mock query error' : undefined }]
    })) as any

    const result = await clearDirectoryWithRestartManager(root, {}, query)
    expect(result.bytes).toBe(Buffer.byteLength('free-data'))
    expect(result.skippedBusy).toBe(1)
    expect(result.skippedUnknown).toBe(1)
    expect(result.failed).toEqual([])
    expect(existsSync(free)).toBe(false)
    expect(readFileSync(busy, 'utf8')).toBe('busy-data')
    expect(readFileSync(unknown, 'utf8')).toBe('unknown-data')
    expect(existsSync(nested)).toBe(true)
    expect(existsSync(root)).toBe(true)
  })

  it('所有文件均 clear 时删除文件与空子目录，但保留清空根目录', async () => {
    reset()
    const nested = path.join(root, 'a', 'b')
    mkdirSync(nested, { recursive: true })
    const file = path.join(nested, 'cache.bin')
    writeFileSync(file, '123456')
    const query = async (paths: readonly string[]) => new Map(paths.map((value) => [
      normalizePath(value).toLowerCase(),
      { path: value, state: 'clear', processes: [] },
    ])) as any

    const result = await clearDirectoryWithRestartManager(root, {}, query)
    expect(result.bytes).toBe(6)
    expect(result.skippedBusy).toBe(0)
    expect(result.skippedUnknown).toBe(0)
    expect(result.failed).toEqual([])
    expect(existsSync(file)).toBe(false)
    expect(existsSync(path.join(root, 'a'))).toBe(false)
    expect(existsSync(root)).toBe(true)
  })

  it('符号链接为安全起见保留，不进入链接目标', async () => {
    reset()
    const outside = path.join(root, '..', 'smart-partial-outside')
    rmSync(outside, { recursive: true, force: true })
    mkdirSync(outside, { recursive: true })
    const outsideFile = path.join(outside, 'keep.txt')
    writeFileSync(outsideFile, 'keep')
    const link = path.join(root, 'linked-dir')
    try {
      symlinkSync(outside, link, 'junction')
    } catch {
      // 当前平台/权限不支持创建链接时跳过该平台特有用例。
      rmSync(outside, { recursive: true, force: true })
      return
    }
    const query = async () => new Map() as any
    const result = await clearDirectoryWithRestartManager(root, {}, query)
    expect(result.skippedLinks).toBe(1)
    expect(existsSync(link)).toBe(true)
    expect(readFileSync(outsideFile, 'utf8')).toBe('keep')
    rmSync(outside, { recursive: true, force: true })
  })

  it('查询缺失结果按 unknown 处理，不删除文件', async () => {
    reset()
    const file = path.join(root, 'not-confirmed.tmp')
    writeFileSync(file, 'keep')
    const result = await clearDirectoryWithRestartManager(root, {}, async () => new Map() as any)
    expect(result.skippedUnknown).toBe(1)
    expect(existsSync(file)).toBe(true)
    expect(readFileSync(file, 'utf8')).toBe('keep')
  })

  it('Restart Manager 查询期间文件内容发生变化时拒绝删除', async () => {
    reset()
    const file = path.join(root, 'changed-during-query.tmp')
    writeFileSync(file, 'old')
    const query = async (paths: readonly string[]) => {
      writeFileSync(file, 'changed-after-enumeration')
      return new Map(paths.map((value) => [
        normalizePath(value).toLowerCase(),
        { path: value, state: 'clear', processes: [] },
      ])) as any
    }
    const result = await clearDirectoryWithRestartManager(root, {}, query)
    expect(result.bytes).toBe(0)
    expect(result.failed).toContain(file)
    expect(readFileSync(file, 'utf8')).toBe('changed-after-enumeration')
  })

  it('只执行签发清单中的子文件，签发后新增文件不获得删除授权', async () => {
    reset()
    const authorized = path.join(root, 'authorized.tmp')
    const late = path.join(root, 'created-after-ticket.tmp')
    writeFileSync(authorized, 'authorized')
    const info = lstatSync(authorized)
    const manifest = [{ path: authorized, kind: 'file' as const, size: info.size, mtimeMs: info.mtimeMs, dev: info.dev, ino: info.ino }]
    writeFileSync(late, 'must-stay')
    const query = async (paths: readonly string[]) => new Map(paths.map((value) => [
      normalizePath(value).toLowerCase(), { path: value, state: 'clear', processes: [] },
    ])) as any

    const result = await clearDirectoryWithRestartManager(root, { manifest }, query)
    expect(existsSync(authorized)).toBe(false)
    expect(readFileSync(late, 'utf8')).toBe('must-stay')
    expect(result.children.some((child) => child.path === authorized && child.status === 'deleted')).toBe(true)
    expect(result.children.some((child) => child.path === late && child.status === 'not-attempted')).toBe(true)
    expect(result.failed).toContain(late)
  })

  it('签发后同路径文件被替换，即使内容大小相同也按文件身份变化拒绝', async () => {
    reset()
    const target = path.join(root, 'replace-me.tmp')
    writeFileSync(target, 'same')
    const original = lstatSync(target)
    const manifest = [{ path: target, kind: 'file' as const, size: original.size, mtimeMs: original.mtimeMs, dev: original.dev, ino: original.ino }]
    rmSync(target)
    writeFileSync(target, 'same')
    const query = async (paths: readonly string[]) => new Map(paths.map((value) => [
      normalizePath(value).toLowerCase(), { path: value, state: 'clear', processes: [] },
    ])) as any

    const result = await clearDirectoryWithRestartManager(root, { manifest }, query)
    expect(existsSync(target)).toBe(true)
    expect(result.children.some((child) => child.path === target && child.status === 'changed')).toBe(true)
  })

})
