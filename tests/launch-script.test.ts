import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const sourceScript = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/launch.mjs')
const sourceHelper = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/process-identity.mjs')
const tempDirs: string[] = []

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
})

describe('launch.mjs 隐藏模式失败可观测性（v0.36.2 回归）', () => {
  it.skipIf(process.platform !== 'win32')('预检 pnpm 失败时立即退出并把原因写入 launch.log', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'cc-launch-preflight-'))
    tempDirs.push(root)
    mkdirSync(path.join(root, 'scripts'), { recursive: true })
    mkdirSync(path.join(root, 'bin'), { recursive: true })
    const launchScript = path.join(root, 'scripts', 'launch.mjs')
    writeFileSync(launchScript, readFileSync(sourceScript))
    writeFileSync(path.join(root, 'scripts', 'process-identity.mjs'), readFileSync(sourceHelper))
    for (const name of ['pnpm', 'corepack', 'npm']) {
      writeFileSync(path.join(root, 'bin', `${name}.cmd`), '@echo off\r\nexit /b 1\r\n')
    }

    const run = spawnSync(process.execPath, [launchScript, 'web', '--hidden'], {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
      env: { ...process.env, PATH: `${path.join(root, 'bin')};${process.env.PATH ?? ''}` },
    })

    expect(run.status).toBe(1)
    expect(run.stdout).not.toContain('pnpm 就绪')
    const logFile = path.join(root, '.run', 'launch.log')
    expect(existsSync(logFile)).toBe(true)
    const log = readFileSync(logFile, 'utf8')
    expect(log).toContain('pnpm 不可用')
    expect(log).not.toContain('pnpm 就绪')
    expect(existsSync(path.join(root, '.run', 'cordclean.pid'))).toBe(false)
  })
})
