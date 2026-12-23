import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const sourceScript = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/stop.mjs')
const sourceHelper = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/process-identity.mjs')
const tempDirs: string[] = []
const children: ChildProcess[] = []

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function alive(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null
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

function makeFixture(): { parent: string; root: string; script: string } {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'cc-stop-safety-'))
  tempDirs.push(parent)
  const root = path.join(parent, 'project')
  mkdirSync(path.join(root, 'scripts'), { recursive: true })
  mkdirSync(path.join(root, '.run'), { recursive: true })
  const script = path.join(root, 'scripts', 'stop.mjs')
  writeFileSync(script, readFileSync(sourceScript))
  writeFileSync(path.join(root, 'scripts', 'process-identity.mjs'), readFileSync(sourceHelper))
  return { parent, root, script }
}

function spawnNode(args: string[], options: { cwd?: string } = {}): ChildProcess {
  const child = spawn(process.execPath, args, { stdio: 'ignore', windowsHide: true, ...options })
  children.push(child)
  return child
}

function runStop(script: string, env: NodeJS.ProcessEnv = {}): ReturnType<typeof spawnSync> {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
    env: { ...process.env, ...env },
  })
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

afterEach(async () => {
  for (const child of children.splice(0)) {
    if (alive(child)) child.kill()
  }
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
})

describe('关闭脚本进程身份保护（v0.36.2 回归）', () => {
  it('没有 PID 文件时，不按端口误杀占用 CORDCLEAN_PORT 的无关服务', async () => {
    const { script } = makeFixture()
    const port = await freePort()
    const listener = spawnNode([
      '-e',
      `require('node:http').createServer((req,res)=>res.end('foreign')).listen(${port},'127.0.0.1')`,
    ])
    await sleep(400)
    expect(alive(listener)).toBe(true)

    const run = runStop(script, { CORDCLEAN_PORT: String(port) })
    expect(run.status).toBe(0)
    expect(String(run.stdout)).toContain('没有发现正在运行的 CordClean')
    expect(alive(listener)).toBe(true)
  })

  it('陈旧 PID 文件指向无关进程时拒绝强杀并保留该进程', async () => {
    const { root, script } = makeFixture()
    const victim = spawnNode(['-e', 'setInterval(()=>{}, 1e6)'])
    await sleep(300)
    writeFileSync(path.join(root, '.run', 'cordclean.pid'), String(victim.pid))
    writeFileSync(path.join(root, '.run', 'cordclean.mode'), 'desktop')

    const run = runStop(script)
    expect(run.status).toBe(1)
    expect(String(run.stdout)).toContain('未终止任何进程')
    expect(alive(victim)).toBe(true)
  })

  it('PID 指向当前目录的 CordClean 启动器时正常终止该进程树', async () => {
    const { root, script } = makeFixture()
    writeFileSync(path.join(root, 'scripts', 'launch.mjs'), 'setInterval(() => {}, 1e6)\n')
    const launcher = spawnNode([path.join(root, 'scripts', 'launch.mjs'), 'desktop', '--hidden'], { cwd: root })
    await sleep(300)
    writeFileSync(path.join(root, '.run', 'cordclean.pid'), String(launcher.pid))
    writeFileSync(path.join(root, '.run', 'cordclean.mode'), 'desktop')

    const run = runStop(script)
    expect(run.status).toBe(0)
    expect(String(run.stdout)).toContain('CordClean 已关闭')
    expect(String(run.stdout)).toContain('桌面窗口应已关闭')
    await waitForExit(launcher)
    expect(alive(launcher)).toBe(false)
  })
})
