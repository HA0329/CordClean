/**
 * v0.20.0 Windows OS 级隔离可行性 spike 验收：
 * 独立子进程 + Job Object（kill-on-close / 192MB 内存上限）+ WRITE_RESTRICTED 受限令牌 + Low IL +
 * 能力 SID ACL 写边界；同时实测读/网络/子进程/工具兼容性残余边界。
 *
 * 注意：这是**可行性原型**验证，不是生产运行时沙箱；不承诺完整 OS 隔离。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const runner = path.resolve(here, '../spike/os-isolation/run.mjs')

describe('Windows OS 级隔离可行性 spike', () => {
  it.skipIf(process.platform !== 'win32')(
    '独立子进程内：写/删被限制在能力 SID 允许目录；读/网络/Node 子进程仍是残余边界；Job kill-on-close 生效',
    () => {
      const child = spawnSync(process.execPath, [runner, '--json'], {
        encoding: 'utf8',
        timeout: 120_000,
        windowsHide: true,
      })
      if (child.error) throw child.error
      const line = child.stdout
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean)
        .pop()
      expect(line, `spike 输出为空；stderr=${child.stderr}`).toBeTruthy()
      let result: any
      try {
        result = JSON.parse(line!)
      } catch (error) {
        throw new Error(`spike 输出不是 JSON：${String(error)}；stdout=${child.stdout}；stderr=${child.stderr}`)
      }
      expect(child.status, `spike 退出码；stderr=${child.stderr}`).toBe(0)
      expect(result.ok).toBe(true)
      expect(result.cleanupOk).toBe(true)
      expect(result.checks).toMatchObject({
        powershellOk: true,
        writeAllowed: true,
        deleteAllowed: true,
        writeOutsideDenied: true,
        deleteOutsideDenied: true,
        writeLowOnlyDenied: true,
        readOutsideAllowed: true,
        sentinelStillExists: true,
        jobKillOnClose: true,
      })
      // 写边界：allowed 可写；outside 写/删被拒绝；Low-only（无能力 SID ACE）也被拒绝，
      // 证明受限令牌的 restricting SID 检查是写边界的一部分，而不是仅靠 Low 完整性。
      expect(result.boundary.writeAllowed).toBe(true)
      expect(result.boundary.readAllowed).toBe(true)
      expect(result.boundary.deleteAllowed).toBe(true)
      expect(result.boundary.writeOutsideDenied).toBe(true)
      expect(result.boundary.deleteOutsideDenied).toBe(true)
      expect(result.boundary.writeLowOnlyDenied).toBe(true)
      expect(result.boundary.writeOutsideDeniedError).toMatch(/EPERM|EACCES/)
      expect(result.boundary.writeLowOnlyDeniedError).toMatch(/EPERM|EACCES/)
      // 读侧未隔离（Low IL 默认可读 Medium 对象）
      expect(result.boundary.readOutside).toBe(true)
      // Job Object kill-on-close：子进程在写 marker 前被终止
      expect(result.kill.markerAbsent).toBe(true)
      // 残余边界（实测记录，不作为“已隔离”声明）：网络可连接；Node 子进程可创建；
      // cmd.exe 等控制台工具在受限令牌/Low IL 下可能失败，具体结果随环境记录。
      expect(result.networkAllowed).toBe(true)
      expect(result.networkConnections).toBeGreaterThanOrEqual(1)
      expect(result.subprocessNodeAllowed).toBe(true)
      expect(typeof result.subprocessCommandAllowed).toBe('boolean')
      // 令牌/日志取证：logon SID + 能力 SID 均已带入
      expect(String(result.capabilitySid)).toMatch(/^S-1-4-\d+-\d+$/)
      expect(String(result.keepAliveSid)).toMatch(/^(S-1-5-5-\d+-\d+|S-1-2-1)$/)
      expect(String(result.powershell)).toMatch(/powershell|pwsh/i)
    },
    130_000,
  )
})
