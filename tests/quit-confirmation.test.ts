import { describe, expect, it } from 'vitest'
import { quitConfirmationCopy } from '../packages/ui/src/quit-confirmation.ts'

describe('退出确认文案（界面反馈回归）', () => {
  it('空闲时使用轻量确认，不警告扫描/清理被中断', () => {
    const copy = quitConfirmationCopy({ scanning: false, cleaning: false })
    expect(copy.title).toBe('要退出 CordClean 吗？')
    expect(copy.message).toContain('停止本地后台服务')
    expect(copy.message).not.toContain('中断')
    expect(copy.confirmButtonText).toBe('退出')
    expect(copy.cancelButtonText).toBe('继续使用')
  })

  it('扫描中明确只中断本次扫描并保留重新扫描预期', () => {
    const copy = quitConfirmationCopy({ scanning: true, cleaning: false })
    expect(copy.title).toBe('扫描尚未完成')
    expect(copy.message).toContain('中断本次扫描')
    expect(copy.confirmButtonText).toBe('中断并退出')
    expect(copy.cancelButtonText).toBe('继续扫描')
    expect(copy.type).toBe('warning')
  })

  it('清理中说明已完成项保留、未完成项不会继续', () => {
    const copy = quitConfirmationCopy({ scanning: false, cleaning: true })
    expect(copy.title).toBe('清理尚未完成')
    expect(copy.message).toContain('已经完成的项目会保留')
    expect(copy.message).toContain('未完成的项目不会继续执行')
    expect(copy.confirmButtonText).toBe('仍然退出')
    expect(copy.cancelButtonText).toBe('继续清理')
    expect(copy.type).toBe('warning')
  })
})
