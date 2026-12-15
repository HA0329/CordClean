import { createServer } from 'node:http'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '@cordclean/core'
import aiPlugin from '@cordclean/plugin-ai'
import { createSandbox, manifestOf } from './helpers.ts'

const sandbox = createSandbox()
let server: any
let port = 0
let captured = ''

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      captured = Buffer.concat(chunks).toString('utf8')
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const json = JSON.stringify({ summary: '流式摘要', observations: [], suggestions: [], rules: [] })
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { reasoning_content: '先看画像，再给建议。' } }] }) + '\n\n')
      for (let i = 0; i < json.length; i += 20) {
        res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: json.slice(i, i + 20) } }] }) + '\n\n')
      }
      res.write('data: ' + JSON.stringify({ choices: [], usage: { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200, completion_tokens_details: { reasoning_tokens: 20 } } }) + '\n\n')
      res.end('data: [DONE]\n\n')
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  port = server.address().port
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
})

describe('analyze 流式路径', () => {
  it('SSE 增量拼接后产出完整分析，请求带 stream:true', async () => {
    const app = await createApp({
      dataDir: path.join(sandbox.dataDir, 'stream-analyze'),
      logger: false,
      loadPlugins: true,
      manifest: manifestOf([{ id: 'ai', plugin: aiPlugin }]),
      settingsOverrides: { plugins: { ai: { enabled: true, config: { apiKey: 'k', model: 'mock', baseUrl: `http://127.0.0.1:${port}`, stream: true } } } },
    })
    try {
      const events: Array<{ kind: string; text?: string; at: number }> = []
      app.ctx.on('ai/stream' as any, (event: any) => events.push({ kind: event.kind, text: event.text, at: Date.now() }) as any)
      const analysis = await app.ctx.ai!.analyze()
      expect(analysis.summary).toContain('流式摘要')
      expect(captured).toContain('"stream":true')
      // chat 流式请求显式要求 usage chunk；旧实现流式路径 token 统计恒为 0。
      expect(captured).toContain('"stream_options":{"include_usage":true}')
      // 内核必须逐条广播增量（界面/外壳依赖这些事件渲染流式输出），而不是只发最终结果
      const deltas = events.filter((event) => event.kind === 'delta')
      expect(deltas.length).toBeGreaterThan(1)
      expect(deltas.map((event) => event.text).join('')).toContain('流式摘要')
      expect(events.some((event) => event.kind === 'done')).toBe(true)
      expect(new Set(events.map((event) => event.kind))).toEqual(new Set(['delta', 'done']))
      expect(analysis.usage).toMatchObject({ inputTokens: 120, outputTokens: 80, reasoningTokens: 20, totalTokens: 200 })
      expect(analysis.reasoning).toContain('先看画像')
    } finally {
      await app.dispose()
    }
  })
})
