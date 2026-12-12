/** Optional Windows handle-based file operations. Missing native binary is explicit. */
import { createRequire } from 'node:module'

export interface NativeDeleteResult {
  status: 'deleted' | 'changed' | 'open-failed' | 'stat-failed' | 'unsupported-kind' | 'delete-failed' | 'invalid-arguments'
  win32Error: number
}

interface NativeBinding {
  deleteFileIfMatches(path: string, expectedSize: number, expectedMtimeMs: number): NativeDeleteResult
}

let binding: NativeBinding | null | undefined

function loadBinding(): NativeBinding | undefined {
  if (binding !== undefined) return binding ?? undefined
  if (process.platform !== 'win32') { binding = null; return undefined }
  const require = createRequire(import.meta.url)
  try {
    binding = require('../native/windows-fs/build/Release/cordclean_windows_fs.node') as NativeBinding
  } catch {
    binding = null
  }
  return binding ?? undefined
}

export function windowsNativeFsStatus(): { available: boolean; operation: string } {
  return { available: Boolean(loadBinding()), operation: 'handle-verified-file-delete' }
}

/** Returns undefined only when the optional addon is not installed. */
export function windowsDeleteFileByHandle(
  target: string,
  expected: { size: number; mtimeMs: number },
): NativeDeleteResult | undefined {
  const native = loadBinding()
  if (!native) return undefined
  return native.deleteFileIfMatches(target, expected.size, expected.mtimeMs)
}
