/**
 * AI 工坊运行时测试器（v0.21.0 MVP）——宿主侧调度。
 *
 * 负责在临时目录写入草稿包与夹具，然后启动独立子进程执行 workshop-runtime-child：
 * - 子进程有独立环境变量（TEMP/APPDATA/USERPROFILE 指向夹具）与独立 dataDir；
 * - 宿主硬超时（默认 60s）后终止子进程，主进程/主数据目录不受插件影响；
 * - 不执行 cleaner.clean，不安装第三方依赖；
 * - 只支持外部 v2 cleaner/widget/active（worker 运行时）；desktop/integration 仅静态检查。
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  WORKSHOP_RUNTIME_LIMITS_NOTE,
  WORKSHOP_RUNTIME_SUPPORTED_KINDS,
  type AiPluginDraft,
  type WorkshopRuntimeIssue,
  type WorkshopRuntimeStep,
  type WorkshopRuntimeTestReport,
} from '@cordclean/shared'
import { validateAiPluginPackage, writeAiPluginPackage } from './ai-plugin-package.ts'

export const WORKSHOP_RUNTIME_TIMEOUT_MS = 60_000
const MAX_TIMEOUT_MS = 120_000

function fallbackReport(
  draft: AiPluginDraft,
  options: {
    status: WorkshopRuntimeTestReport['status']
    kind: string
    startedAt: number
    timeoutMs: number
    headline: string
    steps: WorkshopRuntimeStep[]
    issues?: WorkshopRuntimeIssue[]
    logs?: string[]
  },
): WorkshopRuntimeTestReport {
  return {
    ok: options.status === 'passed',
    status: options.status,
    kind: options.kind,
    pluginId: draft.manifest?.id,
    startedAt: options.startedAt,
    durationMs: Math.max(0, Date.now() - options.startedAt),
    timeoutMs: options.timeoutMs,
    headline: options.headline,
    steps: options.steps,
    issues: options.issues ?? [],
    logs: options.logs ?? [],
    limits: WORKSHOP_RUNTIME_LIMITS_NOTE,
  }
}

function guessIssueFile(raw: string, filePaths: string[]): string | undefined {
  for (const filePath of [...filePaths].sort((a, b) => b.length - a.length)) {
    if (raw.includes(filePath)) return filePath
    const base = path.basename(filePath)
    if (base.length >= 4 && raw.includes(base)) return filePath
  }
  return undefined
}

function makeTimeoutReport(draft: AiPluginDraft, kind: string, startedAt: number, timeoutMs: number, stderr: string): WorkshopRuntimeTestReport {
  const tail = stderr.trim().slice(0, 500)
  return fallbackReport(draft, {
    status: 'failed',
    kind,
    startedAt,
    timeoutMs,
    headline: `运行时测试超过 ${Math.round(timeoutMs / 1000)} 秒未完成，已终止临时进程`,
    steps: [{ id: 'timeout', label: '临时环境运行', status: 'failed', durationMs: Date.now() - startedAt, detail: '子进程超时被终止' }],
    issues: [{ step: 'timeout', severity: 'error', message: `运行时测试超时（${timeoutMs}ms）；可能存在死循环、未释放定时器或扫描范围过大。`, file: draft.manifest?.entry ?? 'index.mjs' }],
    logs: tail ? [tail] : [],
  })
}

function prepareFixture(rootDir: string): string {
  const fixture = path.join(rootDir, 'fixture')
  const temp = path.join(fixture, 'Temp')
  mkdirSync(path.join(temp, 'nested'), { recursive: true })
  mkdirSync(path.join(fixture, 'Roaming'), { recursive: true })
  mkdirSync(path.join(fixture, 'Home', 'Downloads'), { recursive: true })
  writeFileSync(path.join(temp, 'workshop-demo.log'), '2026-12-18 00:00:00 INFO demo log line\n'.repeat(40), 'utf8')
  writeFileSync(path.join(temp, 'nested', 'old-cache.log'), 'demo cache line\n'.repeat(80), 'utf8')
  // 给常见「大于 1MB」阈值留出夹具命中项；单次测试总量约 3.3MB，测试结束随临时目录清理。
  writeFileSync(path.join(temp, 'large-cache.bin'), Buffer.alloc(1.2 * 1024 * 1024, 3))
  writeFileSync(path.join(temp, 'nested', 'large-video.bin'), Buffer.alloc(2.1 * 1024 * 1024, 7))
  return fixture
}

function makeChildEnv(rootDir: string): NodeJS.ProcessEnv {
  const fixture = path.join(rootDir, 'fixture')
  const env: NodeJS.ProcessEnv = { ...process.env }
  for (const key of Object.keys(env)) {
    // 不把任何密钥/凭据/远程仓库 token 带入生成插件的执行环境。
    if (/^(DEEPSEEK|OPENAI|DASHSCOPE|ANTHROPIC|GITHUB|GH|AI)_/i.test(key)) delete env[key]
    else if (/(KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|AUTH)/i.test(key)) delete env[key]
  }
  const temp = path.join(fixture, 'Temp')
  env.TEMP = temp
  env.TMP = temp
  env.TMPDIR = temp
  env.LOCALAPPDATA = fixture
  env.APPDATA = path.join(fixture, 'Roaming')
  env.USERPROFILE = path.join(fixture, 'Home')
  env.HOME = path.join(fixture, 'Home')
  env.CORDCLEAN_NATIVE_WORKER = '1'
  env.CORDCLEAN_LOG = 'error'
  if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
  return env
}

interface ChildLocation {
  command: string
  args: string[]
  cwd: string
  env: NodeJS.ProcessEnv
}

function locateChild(rootDir: string, inputPath: string, reportPath: string): ChildLocation | undefined {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const env = makeChildEnv(rootDir)
  const candidates: Array<{ file: string; mode: 'mjs' | 'ts' }> = [
    { file: path.join(here, 'workshop-runtime-child.mjs'), mode: 'mjs' },
    { file: path.join(here, 'workshop-runtime-child.ts'), mode: 'ts' },
    { file: path.join(process.cwd(), 'packages', 'host', 'src', 'workshop-runtime-child.ts'), mode: 'ts' },
  ]
  for (const candidate of candidates) {
    if (!existsSync(candidate.file)) continue
    if (candidate.mode === 'mjs') {
      return { command: process.execPath, args: [candidate.file, inputPath, reportPath], cwd: here, env }
    }
    const repoRoot = path.resolve(path.dirname(candidate.file), '..', '..', '..')
    const tsxCli = path.join(repoRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs')
    if (existsSync(tsxCli)) {
      return { command: process.execPath, args: [tsxCli, candidate.file, inputPath, reportPath], cwd: repoRoot, env }
    }
    return { command: process.execPath, args: ['--import', 'tsx', candidate.file, inputPath, reportPath], cwd: repoRoot, env }
  }
  return undefined
}

function runChildProcess(location: ChildLocation, timeoutMs: number): Promise<{ code: number | null; signal: NodeJS.Signals | null; timedOut: boolean; stderr: string; error?: Error }> {
  return new Promise((resolve) => {
    let stderr = ''
    let timedOut = false
    let settled = false
    let spawnError: Error | undefined
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(location.command, location.args, {
        cwd: location.cwd,
        env: location.env,
        stdio: ['ignore', 'ignore', 'pipe'],
        windowsHide: true,
      })
    } catch (error) {
      resolve({ code: null, signal: null, timedOut: false, stderr: '', error: error instanceof Error ? error : new Error(String(error)) })
      return
    }
    const finish = (code: number | null, signal: NodeJS.Signals | null): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code, signal, timedOut, stderr, ...(spawnError ? { error: spawnError } : {}) })
    }
    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill()
      } catch {
        /* ignore */
      }
    }, timeoutMs)
    child.stderr?.on('data', (chunk: Buffer | string) => {
      if (stderr.length < 4000) stderr += String(chunk)
    })
    child.on('error', (error) => {
      spawnError = error
      // spawn 失败时 close 可能不触发；直接收尾
      finish(null, null)
    })
    child.on('close', (code, signal) => finish(code, signal))
  })
}

export async function runWorkshopRuntimeTest(
  draft: AiPluginDraft,
  options: { appVersion: string; timeoutMs?: number },
): Promise<WorkshopRuntimeTestReport> {
  const startedAt = Date.now()
  const timeoutMs = Math.max(10_000, Math.min(MAX_TIMEOUT_MS, Math.trunc(options.timeoutMs ?? WORKSHOP_RUNTIME_TIMEOUT_MS)))
  const kindFromDraft = String(draft?.manifest?.kind ?? draft?.kind ?? 'cleaner')
  let validation: Awaited<ReturnType<typeof validateAiPluginPackage>>
  try {
    validation = await validateAiPluginPackage(draft, options.appVersion)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return fallbackReport(draft, {
      status: 'failed',
      kind: kindFromDraft,
      startedAt,
      timeoutMs,
      headline: '草稿校验异常，未启动运行时测试',
      steps: [{ id: 'validate', label: '安装前静态校验', status: 'failed', durationMs: 0, detail: message.slice(0, 500) }],
      issues: [{ step: 'validate', severity: 'error', message: message.slice(0, 700) }],
    })
  }

  const kind = String(validation.manifest?.kind ?? kindFromDraft)
  const filePaths = Object.keys(validation.files ?? {})
  if (!validation.ok || !validation.manifest || !validation.files) {
    const errors = validation.errors.length ? validation.errors : ['草稿未通过安装前静态校验']
    return fallbackReport(draft, {
      status: 'failed',
      kind,
      startedAt,
      timeoutMs,
      headline: '草稿未通过静态校验，未启动运行时测试',
      steps: [{ id: 'validate', label: '安装前静态校验', status: 'failed', durationMs: 0, detail: `${errors.length} 个错误` }],
      issues: errors.slice(0, 20).map((message) => ({ step: 'validate', severity: 'error' as const, message: message.slice(0, 700), ...(guessIssueFile(message, filePaths) ? { file: guessIssueFile(message, filePaths) } : {}) })),
    })
  }

  if (!(WORKSHOP_RUNTIME_SUPPORTED_KINDS as readonly string[]).includes(kind)) {
    return fallbackReport(draft, {
      status: 'skipped',
      kind,
      startedAt,
      timeoutMs,
      headline: `未运行：MVP 仅支持 cleaner / widget / active（当前 kind=${kind}）`,
      steps: [{ id: 'runtime-scope', label: '运行时测试范围', status: 'skipped', durationMs: 0, detail: 'desktop / integration 在宿主进程内运行，本 MVP 仅提供静态检查；请人工审阅。' }],
      issues: [{ step: 'runtime-scope', severity: 'warning', message: `kind=${kind} 不在运行时测试器 MVP 范围内（仅 cleaner/widget/active）。` }],
    })
  }

  const dependencyNames = Object.keys(validation.manifest.dependencies ?? {})
  if (dependencyNames.length) {
    return fallbackReport(draft, {
      status: 'skipped',
      kind,
      startedAt,
      timeoutMs,
      headline: `未运行：草稿声明了 ${dependencyNames.length} 个第三方依赖（MVP 不自动安装依赖）`,
      steps: [{ id: 'dependencies', label: '第三方依赖', status: 'skipped', durationMs: 0, detail: dependencyNames.slice(0, 10).join(', ') }],
      issues: [{ step: 'dependencies', severity: 'warning', message: `含第三方依赖 ${dependencyNames.slice(0, 8).join(', ')}；MVP 运行时测试不安装依赖，请安装后人工验证或移除依赖。` }],
    })
  }

  let rootDir: string | undefined
  try {
    // Windows 的 os.tmpdir() 可能返回 8.3 短路径（如 ADMINI~1.DES）；worker 错误堆栈里则是长路径。
    // 先规范化为真实长路径，子进程脱敏时才能稳定替换掉临时目录前缀。
    rootDir = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'cc-wr-')))
    const packageDir = path.join(rootDir, 'package')
    const dataDir = path.join(rootDir, 'data')
    const reportPath = path.join(rootDir, 'report.json')
    const inputPath = path.join(rootDir, 'input.json')
    const fixtureDir = prepareFixture(rootDir)
    mkdirSync(dataDir, { recursive: true })
    await writeAiPluginPackage(packageDir, validation)
    writeFileSync(
      inputPath,
      JSON.stringify({
        packageDir,
        dataDir,
        fixtureDir,
        rootDir,
        kind,
        pluginId: validation.manifest.id,
        filePaths,
        startedAt,
        timeoutMs,
      }),
      'utf8',
    )

    const location = locateChild(rootDir, inputPath, reportPath)
    if (!location) {
      return fallbackReport(draft, {
        status: 'failed',
        kind,
        startedAt,
        timeoutMs,
        headline: '运行时测试器入口文件缺失（请运行 pnpm build 重新构建桌面/宿主）',
        steps: [{ id: 'runner', label: '临时环境启动', status: 'failed', durationMs: 0, detail: '找不到 workshop-runtime-child.ts/.mjs' }],
        issues: [{ step: 'runner', severity: 'error', message: '运行时测试器子进程入口不存在；开发环境请确认源码目录完整，打包环境请重新运行 pnpm build。' }],
      })
    }

    const child = await runChildProcess(location, timeoutMs)
    let report: WorkshopRuntimeTestReport | undefined
    if (existsSync(reportPath)) {
      try {
        const raw = readFileSync(reportPath, 'utf8')
        // 兜底脱敏：即便子进程日志里遗漏了路径，也不把临时目录暴露给界面。
        const safeRaw = raw.split(rootDir).join('<tmp>').split(rootDir.replace(/\\/g, '/')).join('<tmp>')
        report = JSON.parse(safeRaw) as WorkshopRuntimeTestReport
      } catch {
        report = undefined
      }
    }
    if (report) {
      return {
        ...report,
        kind: report.kind || kind,
        pluginId: report.pluginId || validation.manifest.id,
        timeoutMs,
        limits: WORKSHOP_RUNTIME_LIMITS_NOTE,
        logs: Array.isArray(report.logs) ? report.logs.slice(0, 80) : [],
        issues: Array.isArray(report.issues) ? report.issues.slice(0, 30) : [],
      }
    }
    if (child.timedOut) return makeTimeoutReport(draft, kind, startedAt, timeoutMs, child.stderr)
    const stderr = child.stderr.trim().slice(0, 400)
    const reason = child.error ? child.error.message : `子进程退出码 ${String(child.code)}${child.signal ? `，信号 ${child.signal}` : ''}，未产出报告`
    return fallbackReport(draft, {
      status: 'failed',
      kind,
      startedAt,
      timeoutMs,
      headline: '运行时测试器未产出报告',
      steps: [{ id: 'runner', label: '临时环境启动', status: 'failed', durationMs: Date.now() - startedAt, detail: reason.slice(0, 500) }],
      issues: [{ step: 'runner', severity: 'error', message: reason.slice(0, 700) }],
      logs: stderr ? [stderr] : [],
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return fallbackReport(draft, {
      status: 'failed',
      kind,
      startedAt,
      timeoutMs,
      headline: '运行时测试器启动失败',
      steps: [{ id: 'runner', label: '临时环境启动', status: 'failed', durationMs: Date.now() - startedAt, detail: message.slice(0, 500) }],
      issues: [{ step: 'runner', severity: 'error', message: message.slice(0, 700) }],
    })
  } finally {
    if (rootDir) {
      await rm(rootDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 80 }).catch(() => {})
    }
  }
}
