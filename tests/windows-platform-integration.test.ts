import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { folderSize, walk } from '@cordclean/utils'
import { probeRegistryProblems } from '@cordclean/plugin-registry'
import type { TaskEnv } from '@cordclean/shared'

const onWindows = process.platform === 'win32'

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true, timeout: 20_000 })
  if (result.error) throw result.error
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

function taskEnv(): TaskEnv {
  const env = process.env
  const systemRoot = env.SystemRoot ?? 'C:\\Windows'
  const userProfile = env.USERPROFILE ?? os.homedir()
  return {
    platform: 'win32', arch: process.arch, elevated: false, username: env.USERNAME ?? 'unknown',
    systemDrive: env.SystemDrive ?? 'C:', windowsDir: systemRoot,
    programFiles: env.ProgramFiles ?? 'C:\\Program Files',
    programFilesX86: env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)',
    programData: env.ProgramData ?? 'C:\\ProgramData',
    appData: env.APPDATA ?? path.join(userProfile, 'AppData', 'Roaming'),
    localAppData: env.LOCALAPPDATA ?? path.join(userProfile, 'AppData', 'Local'),
    userProfile, dataDir: path.join(os.tmpdir(), 'cordclean-windows-integration'),
    drives: [env.SystemDrive ?? 'C:'], get: (name: string) => env[name],
  }
}

// Windows 上句柄释放与目录删除之间有短暂窗口：独占句柄的宿主进程刚退出时，
// `rm` 仍可能拿到 EBUSY/EPERM（CI 上偶发）。这里做有限重试，避免把环境时序当成产品缺陷。
async function rmDirWithRetry(dir: string, attempts = 6): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await rm(dir, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt === attempts - 1) throw error
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
    }
  }
}

describe('Windows platform integration (read-only or isolated temporary resources)', () => {
  it.skipIf(!onWindows)('parses the current Windows identity and SID', () => {
    const result = run('whoami.exe', ['/user', '/fo', 'csv', '/nh'])
    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(/S-1-5-\d+(?:-\d+)+/)
  })

  it.skipIf(!onWindows)('PowerShell preserves UTF-8 Chinese output', () => {
    const result = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new(); [Console]::Write("CordClean-中文-UTF8-✓")'])
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('CordClean-中文-UTF8-✓')
  })

  it.skipIf(!onWindows)('queries scheduled tasks without modifying them', () => {
    const result = run('schtasks.exe', ['/Query', '/FO', 'LIST'])
    expect(result.status).toBe(0)
    expect(result.stdout.length).toBeGreaterThan(0)
  })

  it.skipIf(!onWindows)('reads HKCU registry roots only when HKLM access is disabled', async () => {
    const result = await probeRegistryProblems(taskEnv(), { includeHklm: false, checkUninstall: true, checkAppPaths: false })
    expect(result.rootCoverage.length).toBeGreaterThan(0)
    expect(result.rootCoverage.every((root) => !/^HKLM\\/i.test(root.root))).toBe(true)
  })

  it.skipIf(!onWindows)('walk and folderSize report ACL-denied directories as scan errors', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cordclean-acl-'))
    const denied = path.join(root, 'denied')
    const sidResult = run('whoami.exe', ['/user', '/fo', 'csv', '/nh'])
    const sid = sidResult.stdout.match(/(S-1-5-\d+(?:-\d+)+)/)?.[1]
    if (!sid) throw new Error(`Unable to resolve current SID: ${sidResult.stdout}`)
    await mkdir(denied)
    await writeFile(path.join(denied, 'sentinel.txt'), 'must-survive')
    let aclApplied = false
    try {
      const deny = run('icacls.exe', [denied, '/deny', `*${sid}:(OI)(CI)(RX)`])
      if (deny.status !== 0) throw new Error(`icacls deny failed: ${deny.stderr || deny.stdout}`)
      aclApplied = true
      await expect(readdir(denied)).rejects.toMatchObject({ code: expect.stringMatching(/^(EACCES|EPERM)$/) })
      const walkErrors: Array<{ path: string; code: string }> = []
      for await (const _entry of walk(denied, { onError: (target, error: any) => walkErrors.push({ path: target, code: error?.code }) })) { /* consume */ }
      expect(walkErrors.some((item) => item.code === 'EACCES' || item.code === 'EPERM')).toBe(true)
      const measured = await folderSize(denied)
      expect(measured.errors).toBeGreaterThan(0)
      expect(measured.files).toBe(0)
    } finally {
      if (aclApplied) run('icacls.exe', [denied, '/remove:d', `*${sid}`, '/T', '/C'])
      await expect(readFile(path.join(denied, 'sentinel.txt'), 'utf8')).resolves.toBe('must-survive')
      await rmDirWithRetry(root)
    }
  })
})
