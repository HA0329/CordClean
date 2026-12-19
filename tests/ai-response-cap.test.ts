import { afterAll, describe, expect, it } from 'vitest'
import { createServer } from 'node:http'
import { requestJson, AiError } from '../packages/plugins/ai/src/http.ts'

const server = createServer((_req, res) => {
  const body = JSON.stringify({ choices: [{ message: { content: 'x'.repeat(4096) } }] })
  res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) })
  res.end(body)
})
let port = 0
const ready = new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => {
  port = (server.address() as any).port
  resolve()
}))
afterAll(() => server.close())

describe('AI 响应接收上限', () => {
  it('Content-Length 超过配置上限时在读取前拒绝', async () => {
    await ready
    await expect(requestJson(`http://127.0.0.1:${port}/`, {
      headers: {}, body: {}, timeoutMs: 5000, retries: 0, maxResponseBytes: 1024,
    })).rejects.toBeInstanceOf(AiError)
  })
})
