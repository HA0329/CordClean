import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElectronTransport, createWebSocketTransport } from '../packages/ui/src/api/client.ts'

class FakeWebSocket {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  static instances: FakeWebSocket[] = []
  readyState = FakeWebSocket.CONNECTING
  sent: string[] = []
  onopen?: () => void
  onclose?: () => void
  onmessage?: (event: { data: string }) => void
  constructor(_url: string) {
    FakeWebSocket.instances.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {
    this.readyState = FakeWebSocket.CLOSED
    this.onclose?.()
  }
  open() {
    this.readyState = FakeWebSocket.OPEN
    this.onopen?.()
  }
  fail() {
    this.readyState = FakeWebSocket.CLOSED
    this.onclose?.()
  }
  reply(message: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  FakeWebSocket.instances = []
})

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

describe('UI WebSocket 传输重连队列（v0.36.2.5 回归）', () => {
  it('断线时已 reject 的排队请求不会在重连后悄悄重放', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', FakeWebSocket)
    const transport = createWebSocketTransport({ token: 't', wsUrl: 'ws://127.0.0.1:1/rpc' })
    const rejected = transport.request('clean/start', { itemIds: ['item-a'] }).catch((error) => error)
    expect(FakeWebSocket.instances).toHaveLength(1)
    const first = FakeWebSocket.instances[0]!
    expect(first.sent).toHaveLength(0)

    first.fail()
    const error = await rejected
    expect(String(error)).toContain('与内核的连接已断开')
    await vi.advanceTimersByTimeAsync(1500)
    expect(FakeWebSocket.instances).toHaveLength(2)
    const second = FakeWebSocket.instances[1]!
    second.open()
    expect(second.sent).toHaveLength(0)
    transport.close()
  })

  it('close() 会拒绝在途请求且不再重连', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', FakeWebSocket)
    const transport = createWebSocketTransport({ token: 't', wsUrl: 'ws://127.0.0.1:1/rpc' })
    const first = FakeWebSocket.instances[0]!
    first.open()
    const pending = transport.request('clean/audit-get', { sessionId: 'pending' }).catch((error) => error)
    transport.close()
    expect(String(await pending)).toContain('连接已关闭')
    await vi.advanceTimersByTimeAsync(5000)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })
})
