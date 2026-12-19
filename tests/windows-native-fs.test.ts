import { mkdtemp, lstat, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { createWindowsFileSafetyProvider, windowsNativeFsStatus, windowsDeleteFileByHandle, WINDOWS_FILE_SAFETY_CONTRACT_VERSION } from '@cordclean/utils'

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

describe('optional Windows native filesystem adapter', () => {
  it('exposes a stable provider contract independent of the addon ABI', () => {
    const provider = createWindowsFileSafetyProvider()
    expect(provider.id).toBe('windows-native')
    expect(provider.status()).toMatchObject({ operation: 'handle-verified-file-delete' })
    expect(provider.deleteFileIfIdentityMatches).toBe(windowsDeleteFileByHandle)
    expect(WINDOWS_FILE_SAFETY_CONTRACT_VERSION).toBe(1)
  })

  it('reports the handle-delete capability without claiming it is available', () => {
    const status = windowsNativeFsStatus()
    expect(status.operation).toBe('handle-verified-file-delete')
    expect(typeof status.available).toBe('boolean')
    if (status.available) {
      expect(status.capabilities?.apiVersion).toBe(1)
      expect(status.capabilities?.fileIdCheck).toBe(true)
      expect(status.capabilities?.parentChainCheck).toBe(true)
      expect(status.capabilities?.hardlinkPolicy).toBe(true)
      expect(status.capabilities?.directoryDelete).toBe(false)
    } else {
      expect(status.error).toMatch(/unsupported-platform|native-addon-unavailable/)
    }
  })

  it('does not attempt native deletion on non-Windows platforms', () => {
    if (process.platform !== 'win32') {
      expect(windowsDeleteFileByHandle('/tmp/not-a-real-file', { size: 1, mtimeMs: 1 })).toBeUndefined()
    }
  })

  it.skipIf(process.platform !== 'win32' || !windowsNativeFsStatus().available)('deletes only the exact volume/file identity through a handle', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cordclean-native-fs-'))
    try {
      const target = path.join(root, 'identity-check.tmp')
      await writeFile(target, 'cordclean-native-identity')
      const info = await lstat(target, { bigint: true })
      const result = windowsDeleteFileByHandle(target, {
        size: Number(info.size),
        mtimeMs: Number(info.mtimeMs),
        volumeSerial: info.dev.toString(),
        fileId: info.ino.toString(),
      })
      expect(result?.status).toBe('deleted')
      await expect(readFile(target)).rejects.toMatchObject({ code: 'ENOENT' })
    } finally {
      await rmDirWithRetry(root)
    }
  })

  it.skipIf(process.platform !== 'win32' || !windowsNativeFsStatus().available)('reports a file held by an exclusive Windows handle as unavailable for deletion', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cordclean-native-locked-'))
    let holder: ReturnType<typeof spawn> | undefined
    const target = path.join(root, 'locked.tmp')
    try {
      await writeFile(target, 'exclusive-handle')
      const script = `$f=[System.IO.File]::Open('${target.replace(/'/g, "''")}',[System.IO.FileMode]::Open,[System.IO.FileAccess]::ReadWrite,[System.IO.FileShare]::None); Start-Sleep -Seconds 20`
      holder = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: 'ignore' })
      let holderError: Error | undefined
      holder.once('error', (error) => { holderError = error })
      await new Promise((resolve) => setTimeout(resolve, 900))
      if (holderError) throw holderError
      expect(holder.exitCode).toBeNull()
      const info = await lstat(target, { bigint: true })
      const result = windowsDeleteFileByHandle(target, {
        size: Number(info.size), mtimeMs: Number(info.mtimeMs),
        volumeSerial: info.dev.toString(), fileId: info.ino.toString(),
      })
      expect(result?.status).toBe('open-failed')
      // 独占句柄还活着时连读取都会被拒（EBUSY），此处只能断言文件仍在；
      // 内容完整性在 holder 退出后再校验。
      await expect(lstat(target)).resolves.toBeTruthy()
    } finally {
      if (holder && holder.exitCode === null && holder.signalCode === null) {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('PowerShell exclusive-handle holder did not exit after termination')), 5000)
          holder!.once('exit', () => { clearTimeout(timeout); resolve() })
          holder!.kill()
        })
      }
      if (await lstat(target).then(() => true, () => false)) {
        await expect(readFile(target, 'utf8')).resolves.toBe('exclusive-handle')
      }
      await rmDirWithRetry(root)
    }
  })

  it.skipIf(process.platform !== 'win32' || !windowsNativeFsStatus().available)('rejects a mismatched file ID without deleting the target', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cordclean-native-fs-'))
    try {
      const target = path.join(root, 'identity-mismatch.tmp')
      await writeFile(target, 'keep-this-file')
      const info = await lstat(target, { bigint: true })
      const result = windowsDeleteFileByHandle(target, {
        size: Number(info.size),
        mtimeMs: Number(info.mtimeMs),
        volumeSerial: info.dev.toString(),
        fileId: (info.ino + 1n).toString(),
      })
      expect(result?.status).toBe('changed')
      await expect(readFile(target, 'utf8')).resolves.toBe('keep-this-file')
    } finally {
      await rmDirWithRetry(root)
    }
  })

  it.skipIf(process.platform !== 'win32' || !windowsNativeFsStatus().available)('refuses a path whose parent chain traverses an NTFS junction', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cordclean-native-junction-'))
    try {
      const real = path.join(root, 'real')
      const junction = path.join(root, 'junction')
      await import('node:fs/promises').then(({ mkdir, symlink }) => mkdir(real).then(() => symlink(real, junction, 'junction')))
      const target = path.join(real, 'keep.tmp')
      await writeFile(target, 'junction-target-must-survive')
      const info = await lstat(target, { bigint: true })
      const result = windowsDeleteFileByHandle(path.join(junction, 'keep.tmp'), {
        size: Number(info.size), mtimeMs: Number(info.mtimeMs),
        volumeSerial: info.dev.toString(), fileId: info.ino.toString(),
      })
      expect(result?.status).toBe('parent-chain-unsafe')
      await expect(readFile(target, 'utf8')).resolves.toBe('junction-target-must-survive')
    } finally {
      await rmDirWithRetry(root)
    }
  })

  it.skipIf(process.platform !== 'win32' || !windowsNativeFsStatus().available)('refuses destructive handling of files with multiple hard links', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cordclean-native-hardlink-'))
    try {
      const target = path.join(root, 'hardlink-source.tmp')
      const alias = path.join(root, 'hardlink-alias.tmp')
      await writeFile(target, 'shared-file-object')
      const { link } = await import('node:fs/promises')
      await link(target, alias)
      const info = await lstat(target, { bigint: true })
      const result = windowsDeleteFileByHandle(target, {
        size: Number(info.size),
        mtimeMs: Number(info.mtimeMs),
        volumeSerial: info.dev.toString(),
        fileId: info.ino.toString(),
      })
      expect(result?.status).toBe('hardlink-refused')
      await expect(readFile(target, 'utf8')).resolves.toBe('shared-file-object')
      await expect(readFile(alias, 'utf8')).resolves.toBe('shared-file-object')
    } finally {
      await rmDirWithRetry(root)
    }
  })

})
