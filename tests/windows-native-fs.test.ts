import { describe, expect, it } from 'vitest'
import { windowsNativeFsStatus, windowsDeleteFileByHandle } from '@cordclean/utils'

describe('optional Windows native filesystem adapter', () => {
  it('reports the handle-delete capability without claiming it is available', () => {
    const status = windowsNativeFsStatus()
    expect(status.operation).toBe('handle-verified-file-delete')
    expect(typeof status.available).toBe('boolean')
  })

  it('does not attempt native deletion on non-Windows platforms', () => {
    if (process.platform !== 'win32') {
      expect(windowsDeleteFileByHandle('/tmp/not-a-real-file', { size: 1, mtimeMs: 1 })).toBeUndefined()
    }
  })
})
