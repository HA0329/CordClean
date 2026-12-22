import { describe, expect, it, vi } from 'vitest'
import { createElectronTransport } from '../packages/ui/src/api/client.ts'

describe('UI Electron 传输生命周期（v0.36.2 回归）', () => {
  it('close() 调用 preload onEvent 返回的取消函数，避免 init 重试后旧监听继续分发', () => {
    let handler: ((event: string, payload: unknown) => void) | undefined
    const unsubscribe = vi.fn(() => {
      handler = undefined
    })
    const bridge = {
      platform: 'win32',
      invoke: vi.fn(async () => undefined),
      onEvent: vi.fn((listener: (event: string, payload: unknown) => void) => {
        handler = listener
        return unsubscribe
      }),
    }
    const transport = createElectronTransport(bridge as any)
    const seen: unknown[] = []
    const off = transport.on('log', (entry) => seen.push(entry))
    handler?.('log', { message: 'first' })
    expect(seen).toHaveLength(1)

    transport.close()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
    expect(handler).toBeUndefined()
    off()
  })
})
