import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const sourceStatus = path.resolve(here, '../scripts/status.mjs')
const sourceHelper = path.resolve(here, '../scripts/process-identity.mjs')
const tempDirs: string[] = []
const children: ChildProcess[] = []

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function alive(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

function makeFixture(): { root: string; statusScript: string } {
  const root = mkdtempSync(path.join(os.tmpdir(), 'cc-status-safety-'))
  tempDirs.push(root)
  mkdirSync(path.join(root, 'scripts'), { recursive: true })
  mkdirSync(path.join(root, '.run'), { recursive: true })
  const statusScript = path.join(root, 'scripts', 'status.mjs')
  writeFileSync(statusScript, readFileSync(sourceStatus))
  writeFileSync(path.join(root, 'scripts', 'process-identity.mjs'), readFileSync(sourceHelper))
  return { root, statusScript }
}

function spawnNode(args: string[], cwd?: string): ChildProcess {
  const child = spawn(process.execPath, args, { stdio: 'ignore', windowsHide: true, ...(cwd ? { cwd } : {}) })
  children.push(child)
  return child
}

async function runStatus(script: string, port: number): Promise<string> {
  const result = spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
    env: { ...process.env, CORDCLEAN_PORT: String(port) },
  })
  expect(result.status).toBe(0)
  return `${result.stdout ?? ''}${result.stderr ?? ''}`
}

async function waitForExit(child: ChildProcess, timeoutMs = 8000): Promise<void> {
  if (!alive(child)) return
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => resolve(), timeoutMs)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

afterEach(async () => {
  for (const child of children.splice(0)) {
    if (alive(child)) child.kill()
    await waitForExit(child)
  }
  for (const root of tempDirs.splice(0)) rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe('状态脚本进程身份保护（v0.36.2.5 补充）', () => {
  it('陈旧 PID 指向其它进程时不得显示运行中', async () => {
    const { root, statusScript } = makeFixture()
    const victim = spawnNode(['-e', 'setInterval(()=>{}, 1e6)'])
    await sleep(300)
    writeFileSync(path.join(root, '.run', 'cordclean.pid'), String(victim.pid))
    writeFileSync(path.join(root, '.run', 'cordclean.mode'), 'desktop')
    writeFileSync(path.join(root, '.run', 'desktop-ready'), '1')
    const output = await runStatus(statusScript, await freePort())
    expect(output).toContain('状态：未运行')
    expect(output).toContain('PID 文件对应的是其它进程')
    expect(output).not.toContain('状态：运行中')
  })

  it('PID 确实属于当前目录启动器且窗口 ready 时显示运行中（桌面版）', async () => {
    const { root, statusScript } = makeFixture()
    writeFileSync(path.join(root, 'scripts', 'launch.mjs'), 'setInterval(() => {}, 1e6)\n')
    const launcher = spawnNode([path.join(root, 'scripts', 'launch.mjs'), 'desktop', '--hidden'], root)
    await sleep(300)
    writeFileSync(path.join(root, '.run', 'cordclean.pid'), String(launcher.pid))
    writeFileSync(path.join(root, '.run', 'cordclean.mode'), 'desktop')
    writeFileSync(path.join(root, '.run', 'desktop-ready'), '1')
    const output = await runStatus(statusScript, await freePort())
    expect(output).toContain('状态：运行中（桌面版）')
  })
})
