/** Optional Windows handle-based file operations. Missing native binary is explicit. */
import { createRequire } from 'node:module'

export interface NativeDeleteResult {
  status: 'deleted' | 'changed' | 'open-failed' | 'stat-failed' | 'unsupported-kind' | 'delete-failed' | 'invalid-arguments' | 'identity-unavailable' | 'parent-chain-unsafe' | 'hardlink-refused'
  win32Error: number
}

export interface WindowsNativeFsCapabilities {
  apiVersion: number
  platform: 'windows'
  operation: string
  fileIdCheck: boolean
  parentChainCheck: boolean
  hardlinkPolicy: boolean
  directoryDelete: boolean
  uncPaths: boolean
}

interface NativeBinding {
  deleteFileIfMatches(path: string, expectedSize: number, expectedMtimeMs: number, expectedVolumeSerial: string, expectedFileId: string): NativeDeleteResult
  getCapabilities(): WindowsNativeFsCapabilities
}


/** Stable host-facing abstraction; callers depend on this provider, not the addon ABI. */
export interface WindowsFileSafetyProvider {
  readonly id: 'windows-native'
  status(): ReturnType<typeof windowsNativeFsStatus>
  deleteFileIfIdentityMatches(
    target: string,
    expected: { size: number; mtimeMs: number; volumeSerial?: string; fileId?: string },
  ): NativeDeleteResult | undefined
}

let binding: NativeBinding | null | undefined
let capabilityCache: WindowsNativeFsCapabilities | null | undefined

function loadBinding(): NativeBinding | undefined {
  if (binding !== undefined) return binding ?? undefined
  if (process.platform !== 'win32') { binding = null; return undefined }
  const require = createRequire(import.meta.url)
  const candidates = [
    '../native/windows-fs/build/Release/cordclean_windows_fs.node', // workspace/source execution
    './native/windows-fs/cordclean_windows_fs.node', // bundled Electron main process
  ]
  for (const candidate of candidates) {
    try {
      binding = require(candidate) as NativeBinding
      return binding
    } catch { /* try the next known packaging location */ }
  }
  binding = null
  return binding ?? undefined
}

export function windowsNativeFsStatus(): { available: boolean; operation: string; capabilities?: WindowsNativeFsCapabilities; error?: string } {
  const native = loadBinding()
  if (!native) return { available: false, operation: 'handle-verified-file-delete', error: process.platform === 'win32' ? 'native-addon-unavailable' : 'unsupported-platform' }
  try {
    const capabilities = native.getCapabilities()
    if (!isCompatibleCapabilities(capabilities)) {
      return { available: false, operation: 'handle-verified-file-delete', error: 'native-addon-api-mismatch' }
    }
    capabilityCache = capabilities
    return { available: true, operation: capabilities.operation, capabilities }
  } catch {
    return { available: false, operation: 'handle-verified-file-delete', error: 'native-addon-capability-query-failed' }
  }
}

function isCompatibleCapabilities(value: WindowsNativeFsCapabilities): boolean {
  return value.apiVersion === 1 && value.platform === 'windows' &&
    value.operation === 'handle-verified-file-delete' && value.fileIdCheck === true &&
    value.parentChainCheck === true && value.hardlinkPolicy === true &&
    value.directoryDelete === false && value.uncPaths === false
}

/** Returns undefined only when the optional addon is not installed. */
export function windowsDeleteFileByHandle(
  target: string,
  expected: { size: number; mtimeMs: number; volumeSerial?: string; fileId?: string },
): NativeDeleteResult | undefined {
  const native = loadBinding()
  if (!native) return undefined
  if (!capabilityCache) {
    try {
      const capabilities = native.getCapabilities()
      if (!isCompatibleCapabilities(capabilities)) return { status: 'identity-unavailable', win32Error: 0 }
      capabilityCache = capabilities
    } catch {
      return { status: 'identity-unavailable', win32Error: 0 }
    }
  }
  if (!expected.volumeSerial || !expected.fileId) {
    return { status: 'identity-unavailable', win32Error: 0 }
  }
  return native.deleteFileIfMatches(target, expected.size, expected.mtimeMs, expected.volumeSerial, expected.fileId)
}

/** Resolve the optional native implementation through a stable provider contract. */
export function createWindowsFileSafetyProvider(): WindowsFileSafetyProvider {
  return Object.freeze({
    id: 'windows-native' as const,
    status: windowsNativeFsStatus,
    deleteFileIfIdentityMatches: windowsDeleteFileByHandle,
  })
}

/** Capability contract version; unsupported operations must remain explicit. */
export const WINDOWS_FILE_SAFETY_CONTRACT_VERSION = 1
