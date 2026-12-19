import { describe, expect, it } from 'vitest'
import { parseRestartManagerResults } from '../packages/utils/src/restart-manager.ts'

describe('Restart Manager 结果解析', () => {
  it('识别被占用文件及进程信息', () => {
    const result = parseRestartManagerResults(JSON.stringify([
      { path: 'C:\\Temp\\a.tmp', state: 'busy', processes: [{ pid: 123, appName: 'Editor', serviceName: '', restartable: false }] },
    ]), ['C:\\Temp\\a.tmp'])
    const item = [...result.values()][0]
    expect(item?.state).toBe('busy')
    expect(item?.processes[0]).toMatchObject({ pid: 123, appName: 'Editor' })
  })

  it('识别空占用列表为 clear', () => {
    const result = parseRestartManagerResults(JSON.stringify({ path: 'C:\\Temp\\b.tmp', state: 'clear', processes: [] }), ['C:\\Temp\\b.tmp'])
    expect([...result.values()][0]?.state).toBe('clear')
  })

  it('损坏、缺失或未知结果一律为 unknown', () => {
    expect([...parseRestartManagerResults('{broken', ['C:\\Temp\\c.tmp']).values()][0]?.state).toBe('unknown')
    expect([...parseRestartManagerResults('[]', ['C:\\Temp\\d.tmp']).values()][0]?.state).toBe('unknown')
    expect([...parseRestartManagerResults(JSON.stringify({ path: 'C:\\Temp\\e.tmp', state: 'maybe' }), ['C:\\Temp\\e.tmp']).values()][0]?.state).toBe('unknown')
  })
})
