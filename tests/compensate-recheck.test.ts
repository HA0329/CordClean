/**
 * 执行前复核：规则级占用检查必须使用执行器快照，且区分 busy / unknown / free。
 *
 * 这些用例不依赖 PowerShell：直接把进程列表传给 recheck()。
 * 如果实现又退回“逐项强刷 PowerShell”，Linux 上会得到 unknown，free 用例会失败。
 */
import { mkdtempSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CleanTicketItem } from '../packages/core/src/domains/safety/compensate.ts'
import { CompensateService, matchProcessUsage, parseRunningProcessesResult } from '../packages/core/src/domains/safety/compensate.ts'

const dir = mkdtempSync(path.join(os.tmpdir(), 'cc-recheck-'))

/** recheck 只依赖 ctx.pathPolicy；用一个放行策略隔离 Windows 路径规则，专注测试占用分支。 */
function recheck(item: CleanTicketItem, processes?: Parameters<CompensateService['recheck']>[1]) {
  const ctx = {
    pathPolicy: {
      check: () => ({ allowed: true }),
      checkClear: () => ({ allowed: true }),
    },
  }
  return CompensateService.prototype.recheck.call({ ctx } as unknown as CompensateService, item, processes)
}

const item: CleanTicketItem = {
  itemId: 'recheck-item',
  path: dir,
  kind: 'directory',
  size: 0,
  mtimeMs: statSync(dir).mtimeMs,
  action: 'delete',
  mode: 'delete',
  taskId: 'recheck-task',
  skipIfInUse: true,
  // Windows 目录票据要求签发时的子项清单；空目录用空数组表示“无子项”。
  children: [],
}

describe('执行前占用复核', () => {
  it('快照命中目标时返回 in-use，并说明是“正在使用”', async () => {
    const rejection = await recheck(item, [
      { exe: 'C:\\Tools\\cache-helper.exe', cmd: `"C:\\Tools\\cache-helper.exe" --cache "${dir}"` },
    ])
    expect(rejection?.reason).toBe('in-use')
    expect(rejection?.message).toContain('正被运行中的程序使用')
  })

  it('探测结果为 null 时保守跳过，但文案是“无法确认”而不是“正在使用”', async () => {
    const rejection = await recheck(item, null)
    expect(rejection?.reason).toBe('in-use')
    expect(rejection?.message).toContain('无法确认')
    expect(rejection?.message).not.toContain('正被运行中的程序使用')
  })

  it('空闲快照不拦截；没有 skipIfInUse 的项即使命中也不拦截', async () => {
    expect(await recheck(item, [])).toBeUndefined()
    expect(await recheck({ ...item, skipIfInUse: false }, [
      { exe: process.execPath, cmd: `"${process.execPath}" "${item.path}"` },
    ])).toBeUndefined()
  })
})

describe('进程占用匹配', () => {
  it('匹配 \\\\?\\ 长路径前缀，不把普通路径误判为占用', () => {
    expect(matchProcessUsage('\\\\?\\C:\\Temp\\Cache', [
      { exe: 'C:\\Temp\\Cache\\helper.exe', cmd: '' },
    ])).toBe('busy')
    expect(matchProcessUsage('\\\\?\\C:\\Temp\\Cache', [
      { exe: 'C:\\Temp\\Other\\helper.exe', cmd: '' },
    ])).toBe('free')
  })

  it('解析器拒绝非字符串字段，全部为空时按 unknown 处理', () => {
    expect(parseRunningProcessesResult({
      ok: true,
      stdout: JSON.stringify([{ ExecutablePath: 123, CommandLine: { bad: true } }]),
    })).toBeNull()
  })
})
