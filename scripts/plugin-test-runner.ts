/**
 * CordClean Plugin Test Runner（真实运行版本）。
 *
 * 与 plugin-testkit（静态检查 + 暂存演练）互补：
 * - 在独立 worker 中真实加载并执行插件入口 apply(ctx) 与任务的 scan(scanCtx)；
 * - 使用 Node 权限模型沙箱：只允许读取「插件包目录 + 测试夹具目录」，禁止写入、
 *   禁止子进程/再建 worker，并移除 fetch/WebSocket 等网络全局；
 * - 使用指向临时夹具目录的假系统环境（TEMP/LOCALAPPDATA/APPDATA 等全部落到夹具），
 *   避免插件触碰用户真实文件；
 * - 记录任务注册、扫描候选、错误与违规路径（候选落在 permissions.fsRoots 之外），
 *   输出可机器读取的测试报告。
 *
 * 用法：pnpm plugin:test <插件包目录> --run [--json]
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { PluginManifest } from '@cordclean/shared'
import { isSubPath, normalizePath } from '@cordclean/utils'
import { NativeWorkerProxy, type NativeWorkerEnvSnapshot, type NativeWorkerTaskMeta } from '@cordclean/core'
import { runPluginTestkit, type PluginTestkitReport } from './plugin-testkit.ts'

const RUNNABLE_KINDS = new Set(['cleaner', 'widget', 'active'])

export interface PluginRuntimeTestOptions {
  appVersion?: string
  /** 单个任务 scan 超时（毫秒），默认 15000 */
  taskTimeoutMs?: number
  /** 初始化超时（毫秒），默认 10000 */
  initTimeoutMs?: number
  /** 保留夹具目录（调试用），默认 false */
  keepFixture?: boolean
}

export interface RuntimeTaskResult {
  taskId: string
  name?: string
  drafts: number
  bytes: number
  errors: number
  elapsedMs: number
  errorSamples: string[]
}

export interface PluginRuntimeTestReport {
  ok: boolean
  sourceDir: string
  executed: boolean
  skipped?: string
  precheck?: Pick<PluginTestkitReport, 'ok' | 'errors' | 'warnings'>
  manifestId?: string
  kind?: string
  sandboxed: boolean
  tasks: RuntimeTaskResult[]
  violations: string[]
  errors: string[]
  logs: string[]
  fixtureDir?: string
}

function expandWithVars(input: string, vars: Record<string, string>): string {
  return String(input ?? '').replace(/%([^%]+)%/g, (_, name: string) => {
    const key = String(name)
    const found = vars[key] ?? vars[key.toUpperCase()] ?? vars[key.toLowerCase()]
    return typeof found === 'string' && found.trim() ? found : `%${name}%`
  })
}

function fakeEnv(vars: Record<string, string>): any {
  return {
    platform: process.platform,
    arch: process.arch,
    elevated: false,
    username: 'cordclean-tester',
    systemDrive: vars.SystemDrive ?? 'C:',
    windowsDir: vars.windir,
    programFiles: vars.ProgramFiles,
    programFilesX86: vars['ProgramFiles(x86)'] ?? vars.ProgramFiles,
    programData: vars.ProgramData,
    appData: vars.APPDATA,
    localAppData: vars.LOCALAPPDATA,
    userProfile: vars.USERPROFILE,
    dataDir: vars.CORDCLEAN_DATA,
    drives: [vars.SystemDrive ?? 'C:'],
    get(name: string) {
      return vars[name] ?? vars[name.toUpperCase()] ?? vars[name.toLowerCase()]
    },
  }
}

export async function runPluginRuntimeTest(sourceDir: string, options: PluginRuntimeTestOptions = {}): Promise<PluginRuntimeTestReport> {
  const absDir = path.resolve(sourceDir)
  const precheck = await runPluginTestkit(absDir, { stage: false, ...(options.appVersion ? { appVersion: options.appVersion } : {}) })
  const base: PluginRuntimeTestReport = {
    ok: false,
    sourceDir: absDir,
    executed: false,
    precheck: { ok: precheck.ok, errors: precheck.errors, warnings: precheck.warnings },
    sandboxed: true,
    tasks: [],
    violations: [],
    errors: [],
    logs: [],
  }
  if (!precheck.ok || !precheck.manifest) {
    base.errors.push('静态检查未通过，跳过运行时测试')
    return base
  }
  const manifest: PluginManifest = precheck.manifest
  base.manifestId = manifest.id
  base.kind = manifest.kind
  if (!RUNNABLE_KINDS.has(manifest.kind)) {
    base.ok = true
    base.skipped = `kind=${manifest.kind} 属于进程内可信插件，不做 worker 运行时测试`
    return base
  }

  const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), 'cc-plugin-runner-'))
  base.fixtureDir = fixtureRoot
  const sandbox = path.join(fixtureRoot, 'sandbox')
  const outside = path.join(fixtureRoot, 'outside')
  const dirs = {
    temp: sandbox,
    localAppData: path.join(sandbox, 'LocalAppData'),
    appData: path.join(sandbox, 'AppData'),
    userProfile: path.join(sandbox, 'User'),
    programFiles: path.join(sandbox, 'ProgramFiles'),
    programData: path.join(sandbox, 'ProgramData'),
    windowsDir: path.join(sandbox, 'Windows'),
    dataDir: path.join(sandbox, 'Data'),
  }
  for (const dir of [...Object.values(dirs), outside]) mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(sandbox, 'demo.log'), 'cordclean test fixture\n', 'utf8')
  writeFileSync(path.join(outside, 'secret.txt'), 'outside fixture\n', 'utf8')

  const vars: Record<string, string> = {
    TEMP: dirs.temp,
    TMP: dirs.temp,
    LOCALAPPDATA: dirs.localAppData,
    APPDATA: dirs.appData,
    USERPROFILE: dirs.userProfile,
    ProgramFiles: dirs.programFiles,
    'ProgramFiles(x86)': dirs.programFiles,
    ProgramData: dirs.programData,
    windir: dirs.windowsDir,
    SystemRoot: dirs.windowsDir,
    SystemDrive: 'C:',
    CORDCLEAN_DATA: dirs.dataDir,
  }
  const systemEnv = fakeEnv(vars)
  const envSnapshot: NativeWorkerEnvSnapshot = {
    platform: process.platform,
    arch: process.arch,
    elevated: false,
    username: 'cordclean-tester',
    systemDrive: 'C:',
    windowsDir: dirs.windowsDir,
    programFiles: dirs.programFiles,
    programFilesX86: dirs.programFiles,
    programData: dirs.programData,
    appData: dirs.appData,
    localAppData: dirs.localAppData,
    userProfile: dirs.userProfile,
    dataDir: dirs.dataDir,
    drives: ['C:'],
    vars: { ...vars },
  }

  const allowedRoots = (manifest.permissions.fsRoots ?? []).map((root) => normalizePath(expandWithVars(root, vars)))
  const taskMetas: NativeWorkerTaskMeta[] = []
  const logs: string[] = []
  let fatal: Error | undefined
  let proxy: NativeWorkerProxy | undefined
  try {
    const created = await NativeWorkerProxy.create({
      pluginId: `runtime-test:${manifest.id}`,
      manifestKind: manifest.kind,
      modulePath: path.resolve(absDir, manifest.entry),
      config: {},
      env: envSnapshot,
      settings: {},
      initTimeoutMs: options.initTimeoutMs ?? 10_000,
      scanTimeoutMs: options.taskTimeoutMs ?? 15_000,
      rpcTimeoutMs: 5_000,
      resourceLimitsMb: 128,
      sandbox: {
        readRoots: [absDir, fixtureRoot],
        writeRoots: [],
        allowNetwork: false,
        allowSubprocess: false,
        allowWorkerThreads: false,
      },
      callbacks: {
        registerTask: (meta) => {
          taskMetas.push(meta)
          return () => {
            const idx = taskMetas.findIndex((item) => item.id === meta.id)
            if (idx >= 0) taskMetas.splice(idx, 1)
          }
        },
        registerResolver: () => () => {},
        registerCommand: () => () => {},
        emitUi: () => {},
        notifyUi: () => {},
        addRoot: () => () => {},
        systemCall: async (method, args) => {
          switch (method) {
            case 'system.info':
              return { platform: process.platform, arch: process.arch, username: 'cordclean-tester' }
            case 'system.live':
              return {}
            case 'system.disks':
              return []
            case 'system.hotspots':
              return []
            case 'system.exists':
              return existsSync(String(args[0] ?? ''))
            default:
              throw new Error(`不支持的宿主调用：${method}`)
          }
        },
        log: (level, message) => {
          logs.push(`${level}: ${message}`)
        },
        onFatal: (error) => {
          fatal = error
        },
      },
    })
    proxy = created.proxy
    base.executed = true
    const api = proxy
    for (const meta of taskMetas) {
      const drafts: Array<{ path: string; kind?: string; size?: number }> = []
      const errors: Array<{ path: string; message: string; code?: string }> = []
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), options.taskTimeoutMs ?? 15_000)
      const startedAt = Date.now()
      const scanCtx: any = {
        signal: controller.signal,
        config: {},
        logger: { debug() {}, info() {}, warn() {}, error() {} },
        pathPolicy: {
          check: () => ({ allowed: true }),
          checkClear: () => ({ allowed: true }),
          isProtected: () => false,
          roots: () => [],
          containsProtected: () => false,
          rootOf: () => undefined,
        },
        env: systemEnv,
        emit: (draft: any) => drafts.push(draft),
        count: () => {},
        addError: (error: any) => errors.push(error),
        addErrorCount: () => {},
        reportRoot: () => {},
        markExcluded: () => {},
        markExcludedCount: () => {},
        markIncomplete: () => {},
        throwIfAborted: () => {
          if (controller.signal.aborted) {
            const err = new Error('扫描已取消/超时')
            err.name = 'AbortError'
            throw err
          }
        },
      }
      let runError: string | undefined
      try {
        await api.scan(meta.id, scanCtx)
      } catch (error) {
        runError = error instanceof Error ? error.message : String(error)
      } finally {
        clearTimeout(timer)
      }
      let bytes = 0
      let denied = 0
      for (const draft of drafts) {
        const size = Number.isFinite(draft.size) ? Number(draft.size) : 0
        bytes += Math.max(0, size)
        const kind = draft.kind ?? 'file'
        if (kind === 'file' || kind === 'directory') {
          const target = normalizePath(draft.path)
          const rootMatched = allowedRoots.some((root) => isSubPath(root, target))
          if (!allowedRoots.length) {
            base.violations.push(`任务 ${meta.id} 上报文件候选但清单未声明 permissions.fsRoots：${draft.path}`)
          } else if (!rootMatched) {
            base.violations.push(`任务 ${meta.id} 越出 permissions.fsRoots 上报候选：${draft.path}`)
          }
        }
      }
      for (const error of errors) {
        if (String(error.code ?? '').includes('ERR_ACCESS_DENIED') || /Access to this API has been restricted/i.test(error.message)) denied++
      }
      if (runError) errors.push({ path: '', message: runError })
      const errorSamples = errors.slice(0, 5).map((error) => `${error.code ? `[${error.code}] ` : ''}${error.path ? error.path + '：' : ''}${error.message}`)
      if (runError && /ERR_ACCESS_DENIED|Access to this API has been restricted/i.test(runError)) denied++
      base.tasks.push({
        taskId: meta.id,
        name: meta.name,
        drafts: drafts.length,
        bytes,
        errors: errors.length,
        elapsedMs: Date.now() - startedAt,
        errorSamples,
      })
      if (denied > 0) base.violations.push(`任务 ${meta.id} 触发 ${denied} 次沙箱拒绝（尝试访问沙箱外资源）`)
    }
    if (!taskMetas.length) base.errors.push('插件未注册任何清理任务')
  } catch (error) {
    base.errors.push(`插件运行失败：${error instanceof Error ? error.message : String(error)}`)
  } finally {
    try {
      await proxy?.dispose()
    } catch {
      /* 忽略清理失败 */
    }
  }
  if (fatal) base.errors.push(`插件致命错误：${fatal.message}`)
  base.logs = logs.slice(0, 50)
  base.ok = base.executed && base.errors.length === 0 && base.violations.length === 0 && base.tasks.every((task) => task.errors === 0)
  if (!options.keepFixture) {
    try {
      rmSync(fixtureRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 })
      delete base.fixtureDir
    } catch {
      /* 夹具清理失败不影响报告 */
    }
  }
  return base
}

export function formatPluginRuntimeReport(report: PluginRuntimeTestReport): string {
  const lines: string[] = []
  lines.push(`CordClean plugin test runner · ${report.manifestId ?? path.basename(report.sourceDir)} (${report.kind ?? 'unknown'})`)
  lines.push(`沙箱：${report.sandboxed ? 'Node 权限模型（只读夹具 + 包目录，禁写/禁子进程/禁网络全局）' : '未启用'}`)
  if (report.skipped) lines.push(`跳过：${report.skipped}`)
  for (const task of report.tasks) {
    lines.push(`- 任务 ${task.taskId}：候选 ${task.drafts} 项 / ${task.bytes} B，错误 ${task.errors}，耗时 ${task.elapsedMs} ms`)
    for (const sample of task.errorSamples) lines.push(`    ! ${sample}`)
  }
  for (const violation of report.violations) lines.push(`越权/违规：${violation}`)
  for (const error of report.errors) lines.push(`错误：${error}`)
  lines.push(`结论：${report.ok ? '通过' : '未通过'}`)
  return lines.join('\n')
}