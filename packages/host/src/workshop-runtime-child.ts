/**
 * AI 工坊运行时测试器的子进程入口（v0.21.0 MVP）。
 *
 * 该文件由宿主侧的 workshop-runtime-test.ts 以独立 Node/Electron 子进程启动：
 * - 使用临时 dataDir 与临时夹具目录（TEMP/TMP/LOCALAPPDATA/APPDATA/USERPROFILE 全部指向夹具）；
 * - 只安装草稿插件包并运行真实 worker：install → enable → Config → scan/UI/commands → disable → uninstall；
 * - 从不调用 cleaner.clean，不执行删除，也不安装第三方依赖（含依赖的草稿在宿主侧直接 skipped）；
 * - worker_threads 不是 OS 沙箱，本报告只是「临时环境 smoke test」证据，不构成安全认证。
 *
 * 输出：把 JSON 报告写到 argv[3]；任何异常都转换为结构化失败报告，由父进程统一返回 RPC。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp, type App } from '@cordclean/core'
import {
  WORKSHOP_RUNTIME_LIMITS_NOTE,
  type ScanReport,
  type WorkshopRuntimeIssue,
  type WorkshopRuntimeStep,
  type WorkshopRuntimeTestReport,
} from '@cordclean/shared'

interface ChildInput {
  packageDir: string
  dataDir: string
  fixtureDir: string
  rootDir: string
  kind: string
  pluginId: string
  filePaths: string[]
  startedAt: number
  timeoutMs: number
}

function clip(value: unknown, max = 700): string {
  const text = value instanceof Error ? value.message : String(value ?? '')
  return text.replace(/\s+/g, ' ').trim().slice(0, max)
}

function stackText(error: unknown): string {
  if (error instanceof Error) return String(error.stack ?? error.message ?? '')
  return String(error ?? '')
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? '')
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label}超时（${ms}ms）`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export async function runRuntimeChild(inputPath: string, outputPath: string): Promise<WorkshopRuntimeTestReport> {
  const input = JSON.parse(readFileSync(inputPath, 'utf8')) as ChildInput
  const startedAt = Number(input.startedAt) || Date.now()
  const timeoutMs = Number(input.timeoutMs) || 60_000
  const replacements: Array<[string, string]> = [
    [input.packageDir, '<package>'],
    [input.fixtureDir, '<fixture>'],
    [input.dataDir, '<data>'],
    [input.rootDir, '<tmp>'],
  ].filter(([value]) => Boolean(value)) as Array<[string, string]>

  const sanitize = (value: unknown, max = 700): string => {
    let text = value instanceof Error ? value.message : String(value ?? '')
    for (const [needle, label] of replacements) {
      if (!needle) continue
      text = text.split(needle).join(label)
      // Windows 路径在 JSON/堆栈中可能以正斜杠出现
      const alt = needle.replace(/\\/g, '/')
      if (alt !== needle) text = text.split(alt).join(label)
    }
    return clip(text, max)
  }

  const steps: WorkshopRuntimeStep[] = []
  const issues: WorkshopRuntimeIssue[] = []
  const logs: string[] = []
  const filePaths = Array.isArray(input.filePaths) ? input.filePaths.filter((item) => typeof item === 'string') : []

  const guessFile = (raw: string): string | undefined => {
    const sorted = [...filePaths].sort((a, b) => b.length - a.length)
    for (const filePath of sorted) {
      if (raw.includes(filePath)) return filePath
      const base = path.basename(filePath)
      if (base.length >= 4 && raw.includes(base)) return filePath
    }
    return undefined
  }

  const addLog = (text: string): void => {
    if (logs.length >= 80) return
    const safe = sanitize(text, 800)
    if (safe) logs.push(safe)
  }

  const addIssue = (
    step: string,
    error: unknown,
    severity: WorkshopRuntimeIssue['severity'] = 'error',
    options: { raw?: string; stack?: string } = {},
  ): void => {
    const raw = options.raw ?? (error instanceof Error ? error.stack ?? error.message : String(error ?? ''))
    const message = sanitize(error instanceof Error ? error.message : error, 700)
    const withFile = /(?:[A-Za-z]:)?[\\/][^\s:]+|\.mjs(?::\d+)?/.test(raw)
    if (issues.length < 30) {
      issues.push({ step, severity, message: message || '未知错误', ...(withFile || filePaths.length ? { file: guessFile(raw) } : {}) })
    }
    addLog(`[${step}] ${severity === 'error' ? 'error' : 'warning'}: ${message}`)
    const stack = options.stack ?? stackText(error)
    if (stack && stack !== message) {
      for (const line of stack.split(/\r?\n/).slice(0, 10)) {
        if (/workshop-runtime-child\.[cm]?[jt]s|runRuntimeChild/.test(line)) continue
        addLog(`[${step}] ${line}`)
      }
    }
  }

  const pushStep = (id: string, label: string, status: WorkshopRuntimeStep['status'], started: number, detail?: string): void => {
    steps.push({
      id,
      label,
      status,
      durationMs: Math.max(0, Date.now() - started),
      ...(detail ? { detail: sanitize(detail, 500) } : {}),
    })
  }

  let app: App | undefined
  let installedId = ''
  let installed = false
  let uninstalled = false
  let observedRuntime: string | undefined

  try {
    // 临时夹具环境：所有临时/用户目录环境变量在父进程已经指向 rootDir 下；这里只校验目录并启动真实内核。
    mkdirSync(input.dataDir, { recursive: true })
    mkdirSync(input.fixtureDir, { recursive: true })
    app = await createApp({
      dataDir: input.dataDir,
      logger: false,
      loadPlugins: false,
      manifest: [],
      settingsOverrides: {
        analysis: { roots: [input.fixtureDir] },
        scan: { largeFileThreshold: 1024 * 1024 },
      },
    })

    // 1) 安装到临时数据目录（staging → commit；不启用）
    let t = Date.now()
    try {
      const manager: any = app.ctx.plugins
      const installedResult = await manager.installPackage(input.packageDir, { enable: false })
      installedId = String(installedResult?.id ?? '')
      if (!installedId) throw new Error('installPackage 未返回插件 id')
      installed = true
      const warnings = Array.isArray(installedResult?.warnings) ? installedResult.warnings.length : 0
      pushStep('install', '安装到临时数据目录', 'passed', t, `插件 ${installedId}${warnings ? `；清单修复 ${warnings} 项` : ''}`)
    } catch (error) {
      addIssue('install', error)
      pushStep('install', '安装到临时数据目录', 'failed', t, messageOf(error))
    }

    // 2) 启用：必须是 active 且进入 worker 运行时（cleaner/widget/active）
    if (installed) {
      t = Date.now()
      try {
        await app.ctx.plugins.enable(installedId)
        // 给 worker ready / apply 一点时间；失败会记录在插件记录中
        await sleep(60)
        const info: any = app.ctx.plugins.list().find((item) => item.id === installedId)
        if (!info) throw new Error('启用后未找到插件记录')
        if (info.status !== 'active') throw new Error(`插件启用后状态为 ${String(info.status)}${info.error ? '：' + String(info.error) : ''}`)
        // v0.28.0：Windows 默认外部 v2 插件进入 OS 沙箱子进程（os-sandbox）；helper 不可用/回退时为 worker。
        if (info.runtime !== 'worker' && info.runtime !== 'os-sandbox') throw new Error(`期望 worker/os-sandbox 运行时，实际为 ${String(info.runtime ?? 'unknown')}`)
        observedRuntime = String(info.runtime)
        pushStep('enable', '启用插件（active + 运行时）', 'passed', t, `runtime=${String(info.runtime)}；configurable=${info.configurable === true}`)
      } catch (error) {
        const info: any = app.ctx.plugins.list().find((item) => item.id === installedId)
        const rawError = info?.error ? new Error(String(info.error)) : error
        addIssue('enable', rawError, 'error', { stack: info?.errorStack ?? stackText(error) })
        pushStep('enable', '启用插件（active + 运行时）', 'failed', t, messageOf(rawError))
      }
    }

    const currentInfo = (): any => app?.ctx.plugins.list().find((item) => item.id === installedId)
    let pluginInfo = currentInfo()
    let active = pluginInfo?.status === 'active'

    // 3) Config：有可配置项时读取默认值并热更新一次（校验 Config 能在 worker 中工作）
    if (installed && active) {
      t = Date.now()
      if (pluginInfo?.configurable) {
        try {
          const manager: any = app!.ctx.plugins
          const defaults = await manager.defaults(installedId)
          const config = defaults && typeof defaults === 'object' ? defaults : {}
          const keys = Object.keys(config)
          if (keys.length) {
            await manager.updateConfig(installedId, config)
            pluginInfo = currentInfo()
            if (pluginInfo?.status !== 'active') throw new Error(`Config 更新后状态为 ${String(pluginInfo?.status ?? 'missing')}`)
            pushStep('config', 'Config 默认值与热更新', 'passed', t, `字段：${keys.slice(0, 12).join(', ')}${keys.length > 12 ? '…' : ''}`)
          } else {
            pushStep('config', 'Config 默认值与热更新', 'passed', t, '插件可配置；默认值为空对象')
          }
        } catch (error) {
          addIssue('config', error)
          pushStep('config', 'Config 默认值与热更新', 'failed', t, messageOf(error))
        }
      } else {
        pushStep('config', 'Config 默认值与热更新', 'skipped', t, '插件未导出 Config')
      }
    } else if (installed) {
      pushStep('config', 'Config 默认值与热更新', 'skipped', Date.now(), '插件未成功启用，跳过')
    }

    active = currentInfo()?.status === 'active'
    pluginInfo = currentInfo()
    const tasks: Array<{ id: string; name?: string }> = Array.isArray(pluginInfo?.tasks) ? pluginInfo.tasks : []

    // 4) 任务注册
    if (installed && active) {
      t = Date.now()
      if (input.kind === 'cleaner' && tasks.length === 0) {
        const error = new Error('cleaner 插件未注册任何清理任务')
        addIssue('tasks', error)
        pushStep('tasks', '清理任务注册', 'failed', t, error.message)
      } else if (tasks.length) {
        pushStep('tasks', '清理任务注册', 'passed', t, `任务：${tasks.map((item) => item.id).join(', ').slice(0, 300)}`)
      } else {
        pushStep('tasks', '清理任务注册', 'skipped', t, '该类型插件未注册清理任务')
      }
    }

    // 5) 扫描（仅插件自己注册的任务；不调用 clean）
    if (installed && active && tasks.length) {
      t = Date.now()
      const controller = new AbortController()
      let scanTimedOut = false
      const scanTimer = setTimeout(() => {
        scanTimedOut = true
        controller.abort()
      }, 20_000)
      try {
        const report: ScanReport = await app!.ctx.cleaner.scan({ taskIds: tasks.map((item) => item.id), signal: controller.signal })
        clearTimeout(scanTimer)
        const taskErrors = report.tasks.filter((task) => task.status === 'error')
        const firstError = report.errors[0]?.message ? sanitize(report.errors[0].message, 240) : ''
        const detail = `状态=${report.tasks.map((task) => `${task.taskId}:${task.status}`).join(', ') || '无'}；候选 ${report.items.length} 项 / ${report.stats.bytes} 字节；错误 ${report.errors.length}${firstError ? `（${firstError}）` : ''}`
        if (scanTimedOut || report.cancelled) throw new Error(scanTimedOut ? '扫描超过 20s，已请求取消' : '扫描被取消')
        if (taskErrors.length || report.errors.length) {
          for (const task of taskErrors) addIssue('scan', new Error(`任务 ${task.taskId} 扫描失败：${task.error ?? 'unknown'}`), 'error')
          if (!taskErrors.length) addIssue('scan', new Error(`扫描记录 ${report.errors.length} 条错误${firstError ? '：' + firstError : ''}`), 'error')
          pushStep('scan', '只读扫描（插件任务）', 'failed', t, detail)
        } else {
          pushStep('scan', '只读扫描（插件任务）', 'passed', t, detail)
        }
      } catch (error) {
        clearTimeout(scanTimer)
        addIssue('scan', error)
        pushStep('scan', '只读扫描（插件任务）', 'failed', t, messageOf(error))
      }
    } else if (installed && active) {
      pushStep('scan', '只读扫描（插件任务）', 'skipped', Date.now(), '无清理任务可扫描')
    }

    // 6) UI 声明式数据解析器 & 命令（widget/active 主要在这里被验证）
    if (installed && active) {
      const manager: any = app!.ctx.plugins
      const uiEntry: any = app!.ctx.ui.list().find((entry) => entry.pluginId === installedId)
      const contributions: any = uiEntry?.contributions ?? {}
      const resolverIds: string[] = []
      const infoResolverIds = new Set<string>()
      const addResolver = (entry: any, isInfo = false): void => {
        const resolverId = typeof entry?.resolve === 'string' ? entry.resolve.trim() : ''
        if (!resolverId) return
        if (!resolverIds.includes(resolverId)) resolverIds.push(resolverId)
        if (isInfo) infoResolverIds.add(resolverId)
      }
      for (const card of Array.isArray(contributions.overviewCards) ? contributions.overviewCards : []) {
        addResolver(card, card?.type === 'info')
      }
      // v0.32.0+ 声明式 slots 与旧 overviewCards 是两份贡献；新插件通常只声明 contributes.slots。
      for (const slot of Array.isArray(contributions.slots) ? contributions.slots : []) {
        addResolver(slot, slot?.type === 'info')
      }
      for (const status of Array.isArray(contributions.statusItems) ? contributions.statusItems : []) {
        addResolver(status)
      }

      t = Date.now()
      if (!resolverIds.length) {
        pushStep('ui', 'UI 解析器（resolve）', 'skipped', t, '未声明带 resolve 的 overviewCards / slots / statusItems')
      } else {
        let failures = 0
        const okIds: string[] = []
        for (const id of resolverIds.slice(0, 20)) {
          try {
            const value = await withTimeout(app!.ctx.ui.resolveValue(installedId, id), 5_000, `UI resolve ${id}`)
            if (value === undefined) throw new Error(`resolver ${id} 返回 undefined`)
            if (infoResolverIds.has(id)) {
              const rawRows = value && typeof value === 'object' && !Array.isArray(value) ? (value as any).rows : undefined
              if (!Array.isArray(rawRows)) throw new Error(`info resolver ${id} 的返回值缺少 rows 数组`)
              const validRows = rawRows.filter(
                (row: any) => row && typeof row === 'object' && !Array.isArray(row) && typeof row.label === 'string' && row.label.trim() && (typeof row.value === 'string' || typeof row.value === 'number'),
              )
              if (!validRows.length) throw new Error(`info resolver ${id} 的 rows 中没有合法的键值行`)
            }
            okIds.push(id)
          } catch (error) {
            failures += 1
            addIssue('ui', new Error(`resolver ${id} 失败：${messageOf(error)}`))
          }
        }
        pushStep('ui', 'UI 解析器（resolve）', failures ? 'failed' : 'passed', t, `解析器 ${okIds.length}/${resolverIds.length} 成功${failures ? `，${failures} 个失败` : ''}`)
      }

      const commands: any[] = Array.isArray(contributions.commands) ? contributions.commands : []
      t = Date.now()
      if (!commands.length) {
        pushStep('commands', 'UI 命令（command）', 'skipped', t, '未声明 commands')
      } else {
        let failures = 0
        const okIds: string[] = []
        for (const command of commands.slice(0, 12)) {
          const id = String(command?.id ?? '')
          if (!id) continue
          try {
            await withTimeout(app!.ctx.ui.runCommand(installedId, id, {}), 5_000, `UI command ${id}`)
            okIds.push(id)
          } catch (error) {
            failures += 1
            addIssue('commands', new Error(`command ${id} 失败：${messageOf(error)}`))
          }
        }
        pushStep('commands', 'UI 命令（command）', failures ? 'failed' : 'passed', t, `命令 ${okIds.length}/${commands.length} 成功${failures ? `，${failures} 个失败` : ''}`)
      }
    }

    // 7) 禁用：状态停止 + 任务/UI 注册清理
    if (installed && active) {
      t = Date.now()
      try {
        const taskIds = tasks.map((item) => item.id)
        await app!.ctx.plugins.disable(installedId)
        const after: any = currentInfo()
        const residualTasks = app!.ctx.cleaner.list().filter((task) => taskIds.includes(task.id)).map((task) => task.id)
        const residualUi = app!.ctx.ui.list().some((entry) => entry.pluginId === installedId)
        if (after?.status !== 'stopped') throw new Error(`禁用后状态为 ${String(after?.status ?? 'missing')}`)
        if (residualTasks.length || residualUi) throw new Error(`禁用后仍有注册残留：tasks=${residualTasks.join(',') || 'none'} ui=${residualUi}`)
        pushStep('disable', '禁用并清理注册', 'passed', t, '状态 stopped；任务与 UI 贡献已回收')
      } catch (error) {
        addIssue('disable', error)
        pushStep('disable', '禁用并清理注册', 'failed', t, messageOf(error))
      }
    }

    // 8) 卸载：插件记录必须消失
    if (installed) {
      t = Date.now()
      try {
        await (app!.ctx.plugins as any).uninstallPackage(installedId)
        uninstalled = true
        const still = app!.ctx.plugins.list().some((item) => item.id === installedId)
        if (still) throw new Error('卸载后插件记录仍存在')
        pushStep('uninstall', '卸载并回收临时插件', 'passed', t, '插件记录、任务与 UI 贡献均已移除')
      } catch (error) {
        addIssue('uninstall', error)
        pushStep('uninstall', '卸载并回收临时插件', 'failed', t, messageOf(error))
      }
    }
  } catch (error) {
    addIssue('runner', error)
    pushStep('runner', '临时环境启动', 'failed', Date.now(), messageOf(error))
  } finally {
    if (installed && !uninstalled) {
      try {
        await (app?.ctx.plugins as any)?.uninstallPackage?.(installedId)
      } catch (error) {
        addLog(`[cleanup] 卸载临时插件失败：${sanitize(error)}`)
      }
    }
    try {
      await app?.dispose()
    } catch (error) {
      addLog(`[cleanup] 释放临时内核失败：${sanitize(error)}`)
    }
    if (installedId) addLog(`[cleanup] 临时插件 id=${installedId}`)
  }

  const failed = steps.some((step) => step.status === 'failed') || issues.some((issue) => issue.severity === 'error')
  const warning = steps.some((step) => step.status === 'warning') || issues.some((issue) => issue.severity === 'warning')
  const enabled = steps.some((step) => step.id === 'enable' && step.status === 'passed')
  const ok = !failed && enabled
  const status: WorkshopRuntimeTestReport['status'] = ok ? 'passed' : 'failed'
  const headline = ok
    ? warning
      ? '运行时测试通过（有警告），请查看步骤与问题详情'
      : '运行时测试通过，插件可在临时环境中安装、启用并运行'
    : '运行时测试未通过，请根据失败步骤与问题日志修复后重试'

  const report: WorkshopRuntimeTestReport = {
    ok,
    status,
    kind: input.kind,
    pluginId: input.pluginId,
    runtime: observedRuntime,
    startedAt,
    durationMs: Math.max(0, Date.now() - startedAt),
    timeoutMs,
    headline,
    steps,
    issues,
    logs: logs.slice(0, 80),
    limits: WORKSHOP_RUNTIME_LIMITS_NOTE,
  }
  writeFileSync(outputPath, JSON.stringify(report), 'utf8')
  return report
}

/** 仅当作为子进程入口直接执行时运行。 */
const isDirect = (() => {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()

if (isDirect) {
  const inputPath = process.argv[2]
  const outputPath = process.argv[3]
  if (!inputPath || !outputPath) {
    console.error('usage: workshop-runtime-child <input.json> <report.json>')
    process.exit(2)
  }
  void runRuntimeChild(inputPath, outputPath)
    .catch((error) => {
      // 兜底：即使 runRuntimeChild 失败也要写结构化报告
      const fallback: WorkshopRuntimeTestReport = {
        ok: false,
        status: 'failed',
        kind: 'unknown',
        startedAt: Date.now(),
        durationMs: 0,
        timeoutMs: 60_000,
        headline: '运行时测试器内部错误',
        steps: [{ id: 'runner', label: '临时环境启动', status: 'failed', durationMs: 0, detail: messageOf(error).slice(0, 500) }],
        issues: [{ step: 'runner', severity: 'error', message: messageOf(error).slice(0, 700) }],
        logs: [messageOf(error).slice(0, 700)],
        limits: WORKSHOP_RUNTIME_LIMITS_NOTE,
      }
      try {
        writeFileSync(outputPath, JSON.stringify(fallback), 'utf8')
      } catch {
        /* ignore */
      }
      process.exit(1)
    })
    .then(() => process.exit(0))
}
