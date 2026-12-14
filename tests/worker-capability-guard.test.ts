import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { ExternalPluginProxy } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cc-worker-guard-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const allowedDir = path.join(root, 'allowed')
const outsideDir = path.join(root, 'outside')
mkdirSync(allowedDir, { recursive: true })
mkdirSync(outsideDir, { recursive: true })
writeFileSync(path.join(allowedDir, 'ok.txt'), 'ok', 'utf8')
writeFileSync(path.join(outsideDir, 'secret.txt'), 'secret', 'utf8')

function writePlugin(name: string, source: string): string {
  const file = path.join(root, name + '.mjs')
  writeFileSync(file, source, 'utf8')
  return file
}

function guardedPlugin(name: string, capabilities: string): string {
  return `import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
export default {
  name: ${JSON.stringify(name)},
  capabilities: ${capabilities},
  setup(ctx) {
    ctx.cleaner.define({ id: 'allowed-task', name: 'allowed', category: 'system', risk: 'safe', targets: [], scan(scan) {
      const text = readFileSync(${JSON.stringify(path.join(allowedDir, 'ok.txt'))}, 'utf8')
      scan.emit({ path: ${JSON.stringify(path.join(allowedDir, 'ok.txt'))}, kind: 'file', size: text.length })
    } })
    ctx.cleaner.define({ id: 'outside-task', name: 'outside', category: 'system', risk: 'safe', targets: [], scan(scan) {
      readFileSync(${JSON.stringify(path.join(outsideDir, 'secret.txt'))}, 'utf8')
    } })
    ctx.cleaner.define({ id: 'network-task', name: 'network', category: 'system', risk: 'safe', targets: [], async scan(scan) {
      await fetch('http://127.0.0.1:1/')
    } })
    ctx.cleaner.define({ id: 'subprocess-task', name: 'subprocess', category: 'system', risk: 'safe', targets: [], scan(scan) {
      execSync('cmd /c echo denied')
    } })
  },
}
`
}

describe('Worker 运行时能力守卫（v0.15.0）', () => {
  it('未声明 network / childProcess / 越界 fs 时实际调用被拒绝；允许目录内正常读取', async () => {
    const file = writePlugin('guarded', guardedPlugin('guard-demo', JSON.stringify({ fsRoots: [allowedDir] })))
    const { proxy } = await ExternalPluginProxy.create(file)
    try {
      const items = await proxy.scan('allowed-task')
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ size: 2 })
      await expect(proxy.scan('outside-task')).rejects.toThrow(/CAPABILITY_DENIED:fs/)
      await expect(proxy.scan('network-task')).rejects.toThrow(/CAPABILITY_DENIED:network/)
      await expect(proxy.scan('subprocess-task')).rejects.toThrow(/CAPABILITY_DENIED:subprocess/)
    } finally {
      await proxy.dispose()
    }
  })

  it('声明 network / childProcess 后调用不再被能力守卫拒绝（策略放行）', async () => {
    const file = writePlugin('allowed', `import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
export default {
  name: 'guard-allowed',
  capabilities: { fsRoots: [${JSON.stringify(allowedDir)}], network: true, childProcess: true },
  setup(ctx) {
    ctx.cleaner.define({ id: 'allowed-cap-task', name: 'allowed', category: 'system', risk: 'safe', targets: [], scan(scan) {
      readFileSync(${JSON.stringify(path.join(allowedDir, 'ok.txt'))}, 'utf8')
      const out = execFileSync(process.execPath, ['-e', 'process.stdout.write("ok")'], { encoding: 'utf8' })
      scan.emit({ path: ${JSON.stringify(path.join(allowedDir, 'ok.txt'))}, kind: 'file', size: out.length })
    } })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file, { timeoutMs: 20_000 })
    try {
      const items = await proxy.scan('allowed-cap-task', 20_000)
      expect(items).toHaveLength(1)
    } finally {
      await proxy.dispose()
    }
  })

  it('未声明 fsRoots 时默认拒绝任何文件访问', async () => {
    const file = writePlugin('no-fs', `import { readFileSync } from 'node:fs'
export default {
  name: 'no-fs', capabilities: { fsRoots: [] },
  setup(ctx) {
    ctx.cleaner.define({ id: 'read-task', name: 'r', category: 'system', risk: 'safe', targets: [], scan(scan) {
      readFileSync(${JSON.stringify(path.join(allowedDir, 'ok.txt'))}, 'utf8')
    } })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file)
    try {
      await expect(proxy.scan('read-task')).rejects.toThrow(/CAPABILITY_DENIED:fs/)
    } finally {
      await proxy.dispose()
    }
  })
})
