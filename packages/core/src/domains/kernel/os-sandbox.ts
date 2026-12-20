/**
 * OS 级隔离生产运行时（v0.29.0）：外部 v2 插件（cleaner/widget/active）的独立受限子进程传输。
 *
 * 安全边界（必须如实）：
 * - 限制的是「写/删」：外部进程使用 WRITE_RESTRICTED 受限令牌 + Low 完整性 + 每插件能力 SID；
 *   仅该插件沙箱工作目录被授予能力 SID Modify + Low 标签；其他目录写/删被拒绝。
 * - v0.29.0 参照 DeepSeek Harness dsh-sandbox-windows-acl：授权时对 world SID 拒绝
 *   FILE_DELETE_CHILD（仅容器继承），让能力 ACE 的 DELETE 位成为 work 内删除的唯一授权来源；
 *   子进程先 CREATE_SUSPENDED 创建、挂入 Job 后再 ResumeThread。
 * - Job Object：kill-on-close + 进程内存上限；宿主父进程死亡时 helper 终止 Job，子进程/后代被回收。
 * - 读不隔离（可读当前用户可读文件）；网络未限制；Node 子进程可创建（继承 Job）；cmd.exe 等工具可能失败。
 * - 与 DSH 相同，这是写/删方向的“部分强制”；不宣称为完整 OS 沙箱。
 * - 不替代签名/发布者信任；OS 隔离 ≠ 可信来源。详见 docs/os-isolation-runtime.md。
 *
 * 进程结构：host → os-sandbox-launcher.exe（维持 Job/令牌）→ node/electron-as-node 子进程（通用 worker 运行时）。
 * IPC：stdio 换行分隔的 v8.serialize base64；子进程 stdout 被重定向到 stderr，避免插件 console.log 污染协议。
 */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import v8 from 'node:v8'
import { NATIVE_WORKER_RUNTIME_SCRIPT, type NativeWorkerTransport } from './native-worker-proxy.ts'

export type OsSandboxMode = 'off' | 'auto' | 'required'

export interface OsSandboxPolicy {
  mode: OsSandboxMode
  /** 本次调用是否应该尝试 OS 沙箱（required 且不可用时为 false，由调用方 fail-closed）。 */
  useSandbox: boolean
  helperPath?: string
  reason: string
}

export interface OsSandboxLayout {
  rootDir: string
  runtimeDir: string
  workDir: string
  tempDir: string
  runtimeScriptPath: string
  workerDataPath: string
}

const HELPER_NAME = 'os-sandbox-launcher.exe'

/** 寻找随桌面构建发布/开发环境编译的 helper；可由 CORDCLEAN_OS_SANDBOX_HELPER 覆盖。 */
export function resolveOsSandboxHelperPath(): string | undefined {
  const envPath = String(process.env.CORDCLEAN_OS_SANDBOX_HELPER ?? '').trim()
  // 显式覆盖视为唯一候选（便于测试/部署指定 helper；路径不存在时不要悄悄回退到其它路径）
  if (envPath) return existsSync(envPath) ? envPath : undefined
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [
    path.join(here, HELPER_NAME),
    path.join(here, 'os-sandbox', HELPER_NAME),
    path.join(process.cwd(), 'apps', 'desktop', 'dist', HELPER_NAME),
    path.resolve(here, '..', '..', '..', '..', '..', 'apps', 'desktop', 'dist', HELPER_NAME),
  ].filter((item): item is string => Boolean(item))
  return candidates.find((candidate) => existsSync(candidate))
}

/**
 * 策略开关（每次启用插件时解析，便于测试/配置即时生效）：
 *   CORDCLEAN_OS_SANDBOX=off|0|false      强制 worker_threads（兼容/回退）
 *   CORDCLEAN_OS_SANDBOX=required|1|on    必须 OS 沙箱；helper 缺失/启动失败则启用失败（fail-closed）
 *   CORDCLEAN_OS_SANDBOX=auto             有 helper 就用 OS 沙箱，否则回退 worker
 *   未设置：Windows 默认 auto；非 Windows 默认 off
 */
export function resolveOsSandboxPolicy(env: NodeJS.ProcessEnv = process.env): OsSandboxPolicy {
  const raw = String(env.CORDCLEAN_OS_SANDBOX ?? '').trim().toLowerCase()
  let mode: OsSandboxMode
  if (raw === 'off' || raw === '0' || raw === 'false' || raw === 'disabled') mode = 'off'
  else if (raw === 'required' || raw === '1' || raw === 'on' || raw === 'true') mode = 'required'
  else if (raw === 'auto') mode = 'auto'
  else mode = process.platform === 'win32' ? 'auto' : 'off'
  if (process.platform !== 'win32') return { mode, useSandbox: false, reason: '非 Windows 平台没有 OS 沙箱 helper，使用 worker_threads' }
  if (mode === 'off') return { mode, useSandbox: false, reason: 'CORDCLEAN_OS_SANDBOX=off，使用 worker_threads' }
  const helperPath = resolveOsSandboxHelperPath()
  if (!helperPath) {
    return { mode, useSandbox: false, helperPath: undefined, reason: mode === 'required' ? 'OS 沙箱 helper 不存在（required 模式将失败）' : 'OS 沙箱 helper 不存在，回退 worker_threads' }
  }
  return { mode, useSandbox: true, helperPath, reason: 'OS 沙箱 helper 可用' }
}

/** 每插件沙箱目录：runtime/（宿主写入，只读给子进程）+ work/（唯一授予写能力的工作目录）。 */
export function osSandboxLayout(dataDir: string, pluginId: string): OsSandboxLayout {
  const digest = createHash('sha1').update(pluginId).digest('hex').slice(0, 8)
  const safe = pluginId.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 40) || 'plugin'
  const rootDir = path.join(path.resolve(dataDir), 'os-sandbox', `${safe}-${digest}`)
  return {
    rootDir,
    runtimeDir: path.join(rootDir, 'runtime'),
    workDir: path.join(rootDir, 'work'),
    tempDir: path.join(rootDir, 'work', 'temp'),
    runtimeScriptPath: path.join(rootDir, 'runtime', 'child-runtime.cjs'),
    workerDataPath: path.join(rootDir, 'runtime', 'worker-data.bin'),
  }
}

/** 参考 DSH workspaceWriteSid：按规范路径派生确定性能力 SID（不授予真实账户）。 */
export function capabilitySidForDirectory(dir: string): string {
  const canonical = path.resolve(dir).toLowerCase()
  const digest = createHash('sha256').update(canonical, 'utf8').digest()
  const a = (digest.readUInt32LE(0) % (2 ** 30 - 1)) + 1
  const b = (digest.readUInt32LE(4) % (2 ** 30 - 1)) + 1
  return `S-1-4-${a}-${b}`
}

function icaclsPath(): string {
  const system32 = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe')
  return existsSync(system32) ? system32 : 'icacls.exe'
}

function runSync(command: string, args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true })
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? result.error?.message ?? '' }
}

/**
 * 授予沙箱工作目录：能力 SID Modify（继承）+ world SID FILE_DELETE_CHILD 拒绝（仅容器继承）+ Low 标签。
 * 幂等：helper 会先清除旧能力 SID 规则与我们的环境性删除拒绝；DSH 式删除拒绝与 allow ACE 一次写入。
 */
export function grantOsSandboxAcl(helperPath: string, layout: OsSandboxLayout, sid: string): void {
  mkdirSync(layout.workDir, { recursive: true })
  mkdirSync(layout.tempDir, { recursive: true })
  const grant = runSync(helperPath, ['--acl-grant', layout.workDir, sid])
  if (grant.status !== 0) throw new Error(`OS 沙箱 ACL 授权失败：${(grant.stderr || grant.stdout).trim().slice(0, 400)}`)
  const low = runSync(icaclsPath(), [layout.workDir, '/setintegritylevel', '(OI)(CI)L'])
  if (low.status !== 0) throw new Error(`OS 沙箱 Low 完整性标签设置失败：${(low.stderr || low.stdout).trim().slice(0, 400)}`)
}

/** 撤销沙箱工作目录：移除能力 SID 规则与环境性删除拒绝 + 恢复 Medium 标签（best-effort 由调用方决定）。 */
export function revokeOsSandboxAcl(helperPath: string, layout: OsSandboxLayout, sid: string): void {
  if (!existsSync(layout.workDir)) return
  const revoke = runSync(helperPath, ['--acl-revoke', layout.workDir, sid])
  if (revoke.status !== 0) throw new Error(`OS 沙箱 ACL 撤销失败：${(revoke.stderr || revoke.stdout).trim().slice(0, 400)}`)
  const medium = runSync(icaclsPath(), [layout.workDir, '/setintegritylevel', '(OI)(CI)M'])
  if (medium.status !== 0) throw new Error(`OS 沙箱完整性标签恢复失败：${(medium.stderr || medium.stdout).trim().slice(0, 400)}`)
}

/**
 * 子进程环境：最小白名单，绝不继承 API Key/Token/Secret/NODE_OPTIONS；
 * TEMP/TMP 指向沙箱工作目录；Electron-as-Node 需要 ELECTRON_RUN_AS_NODE（仅 electron 运行时）。
 */
export function buildOsSandboxEnv(layout: OsSandboxLayout): NodeJS.ProcessEnv {
  const allow = [
    'SystemRoot', 'WINDIR', 'SystemDrive', 'ComSpec', 'PATHEXT', 'PATH', 'OS', 'NUMBER_OF_PROCESSORS',
    'PROCESSOR_ARCHITECTURE', 'PROCESSOR_ARCHITEW6432', 'ProgramData', 'ProgramFiles', 'ProgramFiles(x86)',
    'CommonProgramFiles', 'CommonProgramFiles(x86)', 'CommonProgramW6432', 'APPDATA', 'LOCALAPPDATA',
    'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'USERNAME', 'USERDOMAIN',
  ]
  const env: NodeJS.ProcessEnv = {}
  for (const key of allow) {
    if (typeof process.env[key] === 'string') env[key] = process.env[key]
  }
  env.TEMP = layout.tempDir
  env.TMP = layout.tempDir
  if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
  return env
}

const CHILD_BOOTSTRAP = String.raw`'use strict'
// CordClean OS 沙箱子进程 bootstrap（v0.28.0）：把 stdin/stdout 的 v8 序列化行协议适配成 worker_threads parentPort。
const __ccFs = require('node:fs')
const __ccV8 = require('node:v8')
const __ccWorkerData = __ccV8.deserialize(__ccFs.readFileSync(process.argv[2]))
const __ccListeners = new Set()
const __ccProtocolWrite = process.stdout.write.bind(process.stdout)
// 插件的 console.log 或第三方库直接写 stdout 时全部转到 stderr，避免污染 IPC 协议。
process.stdout.write = function (chunk, encoding, callback) {
  return process.stderr.write(chunk, encoding, callback)
}
const __ccParentPort = {
  postMessage: function (message) {
    __ccProtocolWrite(__ccV8.serialize(message).toString('base64') + '\n')
  },
  on: function (event, listener) {
    if (event === 'message' && typeof listener === 'function') __ccListeners.add(listener)
    return __ccParentPort
  },
  off: function (event, listener) {
    if (event === 'message') __ccListeners.delete(listener)
    return __ccParentPort
  },
}
let __ccBuffer = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', function (chunk) {
  __ccBuffer += chunk
  let idx
  while ((idx = __ccBuffer.indexOf('\n')) >= 0) {
    const line = __ccBuffer.slice(0, idx)
    __ccBuffer = __ccBuffer.slice(idx + 1)
    if (!line.trim()) continue
    let message
    try { message = __ccV8.deserialize(Buffer.from(line.trim(), 'base64')) } catch (error) {
      process.stderr.write('bad sandbox message: ' + String(error && error.message || error) + '\n')
      continue
    }
    for (const listener of Array.from(__ccListeners)) {
      try { listener(message) } catch (error) {
        process.stderr.write(String((error && error.stack) || error) + '\n')
      }
    }
  }
})
process.stdin.on('end', function () { setTimeout(function () { process.exit(0) }, 50) })
process.stdin.on('error', function () {})
globalThis.__CORDCLEAN_SANDBOX_BOOTSTRAP__ = { parentPort: __ccParentPort, workerData: __ccWorkerData }
;(function () {
${NATIVE_WORKER_RUNTIME_SCRIPT}
})()
`

export function buildOsSandboxChildRuntime(): string {
  return CHILD_BOOTSTRAP
}

export interface OsSandboxTransportOptions {
  pluginId: string
  helperPath: string
  dataDir: string
  workerData: Record<string, unknown>
  memoryMb?: number
  /** 测试用：捕获 stderr 日志；生产可省略。 */
  onStderr?: (line: string) => void
}

export interface OsSandboxSpawned {
  transport: SandboxProcessTransport
  layout: OsSandboxLayout
  capabilitySid: string
  helperPath: string
}

const SANDBOX_MEMORY_MB_DEFAULT = 256

/** 启动一个 OS 沙箱子进程传输（异步准备 runtime/workerData/ACL 后 spawn helper）。 */
export async function createOsSandboxTransport(options: OsSandboxTransportOptions): Promise<OsSandboxSpawned> {
  const layout = osSandboxLayout(options.dataDir, options.pluginId)
  mkdirSync(layout.runtimeDir, { recursive: true })
  writeFileSync(layout.runtimeScriptPath, buildOsSandboxChildRuntime(), 'utf8')
  writeFileSync(layout.workerDataPath, v8.serialize(options.workerData))
  let transport: SandboxProcessTransport | undefined
  const capabilitySid = capabilitySidForDirectory(layout.workDir)
  try {
    grantOsSandboxAcl(options.helperPath, layout, capabilitySid)
    transport = new SandboxProcessTransport({ ...options, layout, capabilitySid })
    return { transport, layout, capabilitySid, helperPath: options.helperPath }
  } catch (error) {
    // 授权中途失败（例如 Low 标签设置失败）也要撤销已写入的能力 ACE / 删除拒绝；没有 ACE 时撤销是幂等的。
    try { revokeOsSandboxAcl(options.helperPath, layout, capabilitySid) } catch { /* best-effort */ }
    throw error
  }
}

type ChildProcess = ReturnType<typeof spawn>

/** 与 Worker 行为兼容的 EventEmitter 传输：message/error/exit；terminate 时回收 helper/Job 并撤销 ACL。 */
export class SandboxProcessTransport extends EventEmitter implements NativeWorkerTransport {
  readonly sandboxed = true
  readonly layout: OsSandboxLayout
  readonly capabilitySid: string
  readonly helperPath: string
  private readonly child: ChildProcess
  private readonly stderrTail: string[] = []
  private stderrSize = 0
  private readonly onStderr?: (line: string) => void
  private stopping = false
  private exited = false
  private exitResolve!: (code: number) => void
  private readonly exitPromise: Promise<number>
  private terminatePromise?: Promise<void>
  private cleanupPromise?: Promise<void>
  private readonly stdoutBuffer = { value: '' }
  private readonly stderrBuffer = { value: '' }

  constructor(options: OsSandboxTransportOptions & { layout: OsSandboxLayout; capabilitySid: string }) {
    super()
    this.layout = options.layout
    this.capabilitySid = options.capabilitySid
    this.helperPath = options.helperPath
    this.onStderr = options.onStderr
    const memoryMb = options.memoryMb ?? SANDBOX_MEMORY_MB_DEFAULT
    this.exitPromise = new Promise<number>((resolve) => { this.exitResolve = resolve })
    const args = [
      '--capability-sid', options.capabilitySid,
      '--cwd', options.layout.workDir,
      '--parent-pid', String(process.pid),
      '--memory-mb', String(memoryMb),
      '--', process.execPath, options.layout.runtimeScriptPath, options.layout.workerDataPath,
    ]
    this.child = spawn(options.helperPath, args, {
      cwd: options.layout.workDir,
      env: buildOsSandboxEnv(options.layout),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
    this.child.stdout?.setEncoding('utf8')
    this.child.stderr?.setEncoding('utf8')
    this.child.stdout?.on('data', (chunk: string) => this.onStdoutData(chunk))
    this.child.stderr?.on('data', (chunk: string) => this.onStderrData(chunk))
    this.child.stdin?.on('error', (error) => { if (!this.stopping) this.emit('error', error) })
    this.child.on('error', (error) => { if (!this.stopping) this.emit('error', error) })
    // 用 close（等 stdio 排空）而不是 exit，避免最后一个响应消息尚未处理就按异常退出处理
    this.child.on('close', (code, signal) => { void this.onChildExit(code, signal) })
  }

  private onStdoutData(chunk: string): void {
    this.stdoutBuffer.value += chunk
    let idx: number
    while ((idx = this.stdoutBuffer.value.indexOf('\n')) >= 0) {
      const line = this.stdoutBuffer.value.slice(0, idx).trim()
      this.stdoutBuffer.value = this.stdoutBuffer.value.slice(idx + 1)
      if (!line) continue
      try {
        const message = v8.deserialize(Buffer.from(line, 'base64'))
        this.emit('message', message)
      } catch (error) {
        this.pushStderr(`坏沙箱协议消息：${String((error as Error)?.message ?? error)}`)
      }
    }
  }

  private onStderrData(chunk: string): void {
    this.stderrBuffer.value += chunk
    let idx: number
    while ((idx = this.stderrBuffer.value.indexOf('\n')) >= 0) {
      const line = this.stderrBuffer.value.slice(0, idx).replace(/\r$/, '')
      this.stderrBuffer.value = this.stderrBuffer.value.slice(idx + 1)
      if (!line) continue
      this.pushStderr(line)
    }
  }

  private pushStderr(line: string): void {
    this.stderrTail.push(line)
    this.stderrSize += line.length + 1
    while (this.stderrSize > 16_000 && this.stderrTail.length > 1) {
      const removed = this.stderrTail.shift() ?? ''
      this.stderrSize -= removed.length + 1
    }
    try { this.onStderr?.(line) } catch { /* ignore */ }
  }

  private async cleanupAcl(): Promise<void> {
    if (!this.cleanupPromise) {
      this.cleanupPromise = (async () => {
        try { revokeOsSandboxAcl(this.helperPath, this.layout, this.capabilitySid) } catch (error) {
          this.pushStderr(`撤销沙箱 ACL 失败：${String((error as Error)?.message ?? error)}`)
        }
      })()
    }
    return this.cleanupPromise
  }

  private async onChildExit(code: number | null, signal: NodeJS.Signals | null): Promise<void> {
    if (this.exited) return
    this.exited = true
    this.exitResolve(code ?? -1)
    const wasStopping = this.stopping
    const tail = this.stderrTail.slice(-8).join(' | ')
    await this.cleanupAcl().catch(() => {})
    if (!wasStopping) {
      const detail = tail ? `；stderr: ${tail}` : ''
      this.emit('error', new Error(`OS 沙箱子进程退出（code=${code ?? 'null'}${signal ? `, signal=${signal}` : ''}）${detail}`))
      this.emit('exit', code ?? -1)
    } else {
      this.emit('exit', code ?? -1)
    }
  }

  postMessage(message: unknown): void {
    if (this.stopping || this.exited || !this.child.stdin || this.child.stdin.destroyed) throw new Error('OS 沙箱进程已关闭')
    this.child.stdin.write(v8.serialize(message).toString('base64') + '\n')
  }

  async terminate(): Promise<void> {
    if (!this.terminatePromise) {
      this.terminatePromise = (async () => {
        this.stopping = true
        try { this.child.stdin?.end() } catch { /* ignore */ }
        try { this.child.kill() } catch { /* ignore */ }
        const timeout = new Promise<void>((resolve) => setTimeout(resolve, 4000))
        await Promise.race([this.exitPromise.then(() => undefined), timeout])
        if (!this.exited) {
          try { this.child.kill('SIGKILL') } catch { /* ignore */ }
          await Promise.race([this.exitPromise.then(() => undefined), new Promise<void>((resolve) => setTimeout(resolve, 1500))])
        }
        await this.cleanupAcl().catch(() => {})
      })()
    }
    return this.terminatePromise
  }

  unref(): void {
    try { this.child.unref() } catch { /* ignore */ }
  }
}
