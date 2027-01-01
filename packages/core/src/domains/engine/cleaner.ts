/**
 * 清理引擎（内核核心服务）。
 *
 * 职责边界：
 * - **插件**只负责「找出可清理项」与（可选）「如何清理」；
 * - **引擎**负责扫描调度、并发控制、去重、进度事件、路径策略复检、
 *   隔离区、失败归因、历史记录与取消。
 *
 * 这样新增一个清理能力 = 新增一个插件，内核零改动，
 * 同时也保证了「所有删除动作都必须经过同一道安全阀」。
 */
import { Service, type Context } from 'cordis'
import { lstatSync } from 'node:fs'
import { basename, formatBytes, itemId } from '@cordclean/shared'
import type {
  CleanItem,
  CleanItemDraft,
  CleanItemResult,
  CleanMode,
  CleanOptions,
  CleanProgressEvent,
  CleanReport,
  CleanerLike,
  HistoryEntry,
  ScanError,
  ScanCoverage,
  ScanRootCoverage,
  ScanOptions,
  ScanProgressEvent,
  ScanReport,
  TaskCleanContext,
  TaskDefinition,
  TaskDescriptor,
  TaskScanContext,
  TaskScanResult,
} from '@cordclean/shared'
import { clearDirectory, deletePath, describeDeleteError, errorMessage, findLinkAncestor, isAbortError, mapLimit, normalizePath, pathKey, Pool } from '@cordclean/utils'
import type { QuarantineSession } from '../safety/quarantine.ts'
import type { PathPolicyLike } from '@cordclean/shared'

interface RegisteredTask {
  task: TaskDefinition
  pluginId: string
}

/** 进度事件节流间隔 */
const PROGRESS_INTERVAL = 120
/** 扫描结果最多保留的错误条数 */
const MAX_ERRORS = 200
/** 文件删除并发度 */
const DELETE_CONCURRENCY = 6

export class CleanerService extends Service implements CleanerLike {
  static inject = ['settings', 'pathPolicy', 'quarantine', 'history', 'system', 'compensate', 'executor']

  private tasks = new Map<string, RegisteredTask>()
  private scanController?: AbortController
  private cleanController?: AbortController
  private lastScanReport?: ScanReport
  private lastItems = new Map<string, CleanItem>()
  private currentScanId?: string
  private currentSessionId?: string
  /**
   * 「祖先目录链接检查」缓存：同一目录下的文件共享祖先，无需重复 lstat。
   * key = 父目录键 + 辖区键，value = 命中的链接路径（空串表示无链接）。
   */
  private linkSafe = new Map<string, string>()

  constructor(ctx: Context) {
    super(ctx, 'cleaner')
  }

  /* ------------------------------------------------------------------ */
  /* 任务注册                                                            */
  /* ------------------------------------------------------------------ */

  define(task: TaskDefinition, pluginId = 'builtin'): () => void {
    if (!task?.id) throw new Error('清理任务必须声明 id')
    if (this.tasks.has(task.id)) throw new Error(`清理任务 id 重复：${task.id}`)
    this.tasks.set(task.id, { task, pluginId })
    return () => {
      const current = this.tasks.get(task.id)
      if (current?.task === task) this.tasks.delete(task.id)
    }
  }

  /** 已注册任务的可序列化描述 */
  list(): TaskDescriptor[] {
    return [...this.tasks.values()]
      .map(({ task, pluginId }) => ({
        id: task.id,
        pluginId,
        name: task.name,
        description: task.description,
        category: task.category,
        risk: task.risk,
        icon: task.icon,
        requiresAdmin: task.requiresAdmin,
        defaultSelected: task.defaultSelected ?? task.risk === 'safe',
        targets: task.targets ?? [],
        tips: task.tips ?? [],
        estimatedMs: task.estimatedMs,
      }))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
  }

  /** 是否存在某个任务 */
  has(taskId: string): boolean {
    return this.tasks.has(taskId)
  }

  lastScan(): ScanReport | undefined {
    return this.lastScanReport
  }

  /* ------------------------------------------------------------------ */
  /* 扫描                                                                */
  /* ------------------------------------------------------------------ */

  async scan(options: ScanOptions = {}): Promise<ScanReport> {
    const settings = this.ctx.settings.get()
    // 显式传入 taskIds 时必须每个都真实存在：未知 id 过去会静默回退成「扫描全部任务」，
    // 让调用方误以为只扫了子集（测试/外部脚本踩过）。空数组仍表示「全部任务」。
    const requested = [...new Set(options.taskIds ?? [])]
    const unknown = requested.filter((id) => !this.tasks.has(id))
    if (unknown.length) throw new Error(`未知清理任务：${unknown.join(', ')}`)
    const targets: RegisteredTask[] = (requested.length ? requested : [...this.tasks.keys()])
      .map((id) => this.tasks.get(id))
      .filter((task): task is RegisteredTask => !!task)

    const scanId = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const controller = new AbortController()
    this.scanController?.abort()
    this.scanController = controller
    this.currentScanId = scanId
    if (options.signal) {
      if (options.signal.aborted) controller.abort()
      else options.signal.addEventListener('abort', () => controller.abort(), { once: true })
    }

    const startedAt = Date.now()
    const items: CleanItem[] = []
    const seen = new Map<string, number>()
    const errors: ScanError[] = []
    const errorKeys = new Set<string>()
    let totalErrorCount = 0
    let errorsTruncated = false
    const taskResults: TaskScanResult[] = []
    const truncated = { value: false }
    const extraBytes = { value: 0 }
    let fileCount = 0
    let dirCount = 0
    let totalBytes = 0
    let duplicateCount = 0
    // 服务引用只取一次：每次 `ctx.pathPolicy` 访问都会经过 Cordis 代理
    const policyRef = this.ctx.pathPolicy

    // 多个任务可能扫描同一目录（例如 Edge 缓存被浏览器缓存和系统垃圾同时命中），
    // 同一条 path+message 只保留一次，避免用户看到重复的“错误 200”。
    const pushScanError = (error: ScanError): void => {
      const key = `${error.code ?? ''}|${error.path}|${error.message}`
      if (errorKeys.has(key)) return
      errorKeys.add(key)
      totalErrorCount++
      if (errors.length < MAX_ERRORS) errors.push(error)
      else errorsTruncated = true
    }

    const pushItem = (registered: RegisteredTask, draft: CleanItemDraft): boolean => {
      const { task } = registered
      const kind = draft.kind ?? 'file'
      const rawPath = draft.path
      if (!rawPath) return false
      const path = kind === 'file' || kind === 'directory' ? normalizePath(rawPath) : rawPath
      const dedupeKey = kind === 'file' || kind === 'directory' ? pathKey(path) : `v:${path}`
      // 服务引用在扫描开始时取一次：避免每个清理项都经过 Cordis 上下文代理
      // `action: clear` 的目标走清空白名单（目录本身受保护，但允许清空内容）
      const isClear = kind === 'directory' && (draft.meta as any)?.action === 'clear'
      let policy: { allowed: boolean; reason?: string; detail?: string } = { allowed: true }
      if (kind === 'file' || kind === 'directory') {
        const clearCheck = isClear ? policyRef.checkClear(path) : undefined
        policy = clearCheck?.allowed ? clearCheck : policyRef.check(path)
      }
      const readonly = draft.readonly === true
      const irreversible = draft.irreversible === true
      const risk = draft.risk ?? task.risk
      const size = Math.max(0, Math.trunc(draft.size ?? 0))
      const recommended = draft.recommended
      const defaultSelected =
        draft.defaultSelected ??
        (!policy.allowed || readonly || irreversible
          ? false
          : recommended !== false && risk === 'safe' && (task.defaultSelected ?? true))
      const item: CleanItem = {
        id: itemId(task.id, path),
        taskId: task.id,
        path,
        title: draft.title ?? basename(path),
        kind,
        size,
        risk,
        category: task.category,
        defaultSelected,
        ...(recommended !== undefined ? { recommended } : {}),
        protected: !policy.allowed || readonly,
        ...(irreversible ? { irreversible: true } : {}),
        ...(readonly ? { readonly: true } : {}),
        mtimeMs: draft.mtimeMs,
        meta: draft.meta,
        note: draft.note,
      }
      const existing = seen.get(dedupeKey)
      if (existing !== undefined) {
        // 同一路径被多个任务发现：保留体积更大的记录，避免「重复计数」
        duplicateCount++
        if (items[existing].size < size) items[existing].size = size
        return false
      }
      seen.set(dedupeKey, items.length)
      items.push(item)
      if (kind === 'directory') dirCount++
      else if (kind === 'file') fileCount++
      totalBytes += size
      return true
    }

    const runTask = async (registered: RegisteredTask): Promise<void> => {
      const task = registered.task
      const taskStarted = Date.now()
      let produced = 0
      let emitted = 0
      let taskErrorCount = 0
      const taskErrorKeys = new Set<string>()
      const rootRecords = new Map<string, ScanRootCoverage>()
      // 真实缺口必须保持单调：后续规则的成功报告不能把失败根目录冲回 scanned。
      const incompleteRootKeys = new Set<string>()
      const provisionalRootKeys = new Set<string>()
      const excludedSamples: Array<{ path: string; reason: string }> = []
      const incompleteReasons = new Set<string>()
      let excludedCount = 0
      let coverageSamplesTruncated = false
      const coverageKey = (value: string) => pathKey(value)
      const reportRoot = (root: string, status: ScanRootCoverage['status'], reason?: string, phase: 'progress' | 'final' = 'final') => {
        const key = coverageKey(root)
        const existing = rootRecords.get(key)
        const provisional = provisionalRootKeys.has(key)
        // 进行中的 incomplete 是过程态，允许最终 scanned/inaccessible 覆盖；真实缺口则不可被成功状态冲淡。
        if (existing && !provisional) {
          if (incompleteRootKeys.has(key) && status !== 'incomplete') return
          if (existing.status === 'inaccessible' && status !== 'inaccessible') return
          if (existing.status === 'scanned' && status === 'excluded') return
          if (existing.status === 'unsupported' && (status === 'scanned' || status === 'excluded')) return
          if (existing.status === 'incomplete' && (status === 'scanned' || status === 'excluded')) return
        }
        if (phase === 'progress') provisionalRootKeys.add(key)
        else provisionalRootKeys.delete(key)
        if (status === 'incomplete' && phase !== 'progress') incompleteRootKeys.add(key)
        if (status === 'inaccessible' || status === 'unsupported') incompleteRootKeys.add(key)
        rootRecords.set(key, { path: root, status, ...(reason ? { reason } : {}) })
      }
      const coverageSnapshot = (): ScanCoverage => {
        const roots = [...rootRecords.values()]
        const count = (status: ScanRootCoverage['status']) => roots.filter((root) => root.status === status).length
        return {
          declaredRoots: roots.length, scannedRoots: count('scanned'), inaccessibleRoots: count('inaccessible'),
          excludedRoots: count('excluded'), unsupportedRoots: count('unsupported'), incompleteRoots: count('incomplete'),
          roots: roots.slice(0, 200), excludedCount, excludedSamples: excludedSamples.slice(0, 200),
          incompleteReasons: [...incompleteReasons].slice(0, 100), samplesTruncated: coverageSamplesTruncated || roots.length > 200 || excludedCount > excludedSamples.length,
        }
      }
      for (const target of task.targets ?? []) {
        const key = coverageKey(target)
        rootRecords.set(key, { path: target, status: 'incomplete', reason: '插件尚未报告该扫描根的最终状态' })
        provisionalRootKeys.add(key)
      }
      let lastEmit = 0

      const emitProgress = (current: string | undefined, force: boolean) => {
        const now = Date.now()
        if (!force && now - lastEmit < PROGRESS_INTERVAL) return
        lastEmit = now
        const event: ScanProgressEvent = {
          scanId,
          taskId: task.id,
          items: emitted,
          files: fileCount,
          dirs: dirCount,
          bytes: totalBytes + extraBytes.value,
          current,
          done: false,
        }
        this.ctx.emit('cleaner/scan-progress', event)
        try {
          options.onProgress?.(event)
        } catch {
          /* 忽略订阅者异常 */
        }
      }

      const scanCtx: TaskScanContext = {
        signal: controller.signal,
        config: {},
        logger: this.taskLogger(task.id),
        pathPolicy: policyRef,
        env: this.ctx.system.env,
        emit: (draft) => {
          if (produced >= settings.scan.maxItemsPerTask) {
            truncated.value = true
            return
          }
          produced++
          if (pushItem(registered, draft)) emitted++
          emitProgress(draft.path, false)
        },
        count: (kind, bytes = 0, amount = 1) => {
          const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.trunc(amount)) : 1
          if (kind === 'file') fileCount += safeAmount
          else dirCount += safeAmount
          extraBytes.value += Number.isFinite(bytes) ? Math.max(0, bytes) : 0
        },
        addError: (error) => {
          const taskKey = `${error.code ?? ''}|${error.path}|${error.message}`
          if (!taskErrorKeys.has(taskKey)) {
            taskErrorKeys.add(taskKey)
            taskErrorCount++
          }
          pushScanError(error)
        },
        addErrorCount: (count) => {
          const safeCount = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0
          if (!safeCount) return
          taskErrorCount += safeCount
          totalErrorCount += safeCount
          errorsTruncated = true
        },
        reportRoot: (root, status, reason, phase) => reportRoot(root, status, reason, phase),
        markExcluded: (target, reason) => {
          excludedCount++
          if (excludedSamples.length < 200) excludedSamples.push({ path: target, reason })
          else coverageSamplesTruncated = true
          const existing = rootRecords.get(coverageKey(target))
          if (existing) reportRoot(target, 'excluded', reason)
        },
        markExcludedCount: (count) => {
          const safeCount = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0
          excludedCount += safeCount
          if (safeCount > 0) coverageSamplesTruncated = true
        },
        markIncomplete: (reason, target) => {
          const message = target ? `${target}：${reason}` : reason
          if (incompleteReasons.size < 100) incompleteReasons.add(message)
          else coverageSamplesTruncated = true
          if (target) {
            const targetKey = coverageKey(target)
            const ancestor = [...rootRecords.keys()]
              .filter((key) => targetKey === key || targetKey.startsWith(key.endsWith('\\') ? key : `${key}\\`))
              .sort((a, b) => b.length - a.length)[0]
            if (ancestor) {
              const root = rootRecords.get(ancestor)!
              incompleteRootKeys.add(ancestor)
              provisionalRootKeys.delete(ancestor)
              rootRecords.set(ancestor, {
                ...root,
                status: root.status === 'inaccessible' ? 'inaccessible' : 'incomplete',
                reason,
              })
            }
          }
        },
        throwIfAborted: () => {
          if (controller.signal.aborted) {
            const error = new Error('扫描已取消')
            error.name = 'AbortError'
            throw error
          }
        },
      }

      try {
        const returned = await task.scan(scanCtx)
        if (Array.isArray(returned)) {
          for (const draft of returned) {
            if (produced >= settings.scan.maxItemsPerTask) {
              truncated.value = true
              break
            }
            produced++
            if (pushItem(registered, draft)) emitted++
          }
        }
        emitProgress(undefined, true)
        const result: TaskScanResult = {
          taskId: task.id,
          status: controller.signal.aborted ? 'cancelled' : taskErrorCount > 0 ? 'partial' : 'ok',
          items: emitted,
          bytes: items.filter((item) => item.taskId === task.id).reduce((sum, item) => sum + item.size, 0),
          elapsedMs: Date.now() - taskStarted,
          errorCount: taskErrorCount,
          coverage: coverageSnapshot(),
        }
        taskResults.push(result)
      } catch (error) {
        const aborted = controller.signal.aborted || isAbortError(error)
        if (!aborted) {
          this.ctx.logger?.warn?.(`扫描任务 ${task.id} 失败：%s`, errorMessage(error))
          pushScanError({ path: `task:${task.id}`, message: errorMessage(error) })
        }
        taskResults.push({
          taskId: task.id,
          status: aborted ? 'cancelled' : 'error',
          items: emitted,
          bytes: 0,
          elapsedMs: Date.now() - taskStarted,
          error: aborted ? undefined : errorMessage(error),
          errorCount: taskErrorCount + (aborted ? 0 : 1),
          coverage: coverageSnapshot(),
        })
      }
    }

    await mapLimit(targets, Math.max(1, settings.scan.concurrency), runTask)

    items.sort((a, b) => b.size - a.size)

    const coverage: ScanCoverage = (() => {
      const all = taskResults.map((task) => task.coverage).filter((value): value is ScanCoverage => Boolean(value))
      const roots = all.flatMap((value) => value.roots)
      const excludedSamples = all.flatMap((value) => value.excludedSamples)
      const incompleteReasons = [...new Set(all.flatMap((value) => value.incompleteReasons))]
      const sum = (key: keyof Pick<ScanCoverage, 'declaredRoots' | 'scannedRoots' | 'inaccessibleRoots' | 'excludedRoots' | 'unsupportedRoots' | 'incompleteRoots' | 'excludedCount'>) => all.reduce((total, value) => total + value[key], 0)
      return {
        declaredRoots: sum('declaredRoots'), scannedRoots: sum('scannedRoots'), inaccessibleRoots: sum('inaccessibleRoots'),
        excludedRoots: sum('excludedRoots'), unsupportedRoots: sum('unsupportedRoots'), incompleteRoots: sum('incompleteRoots'),
        roots: roots.slice(0, 200), excludedCount: sum('excludedCount'), excludedSamples: excludedSamples.slice(0, 200),
        incompleteReasons: incompleteReasons.slice(0, 100),
        samplesTruncated: all.some((value) => value.samplesTruncated) || roots.length > 200 || excludedSamples.length > 200,
      }
    })()
    const report: ScanReport = {
      scanId,
      startedAt,
      elapsedMs: Date.now() - startedAt,
      items,
      stats: {
        files: fileCount,
        dirs: dirCount,
        bytes: totalBytes + extraBytes.value,
        errors: totalErrorCount,
        truncated: truncated.value,
      },
      errors,
      tasks: taskResults,
      coverage,
      cancelled: controller.signal.aborted,
      completeness: (() => {
        const partialTasks = taskResults.filter((task) => task.status === 'partial').length
        const failedTasks = taskResults.filter((task) => task.status === 'error').length
        const skippedTasks = taskResults.filter((task) => task.status === 'skipped').length
        const cancelled = controller.signal.aborted || taskResults.some((task) => task.status === 'cancelled')
        const reasons: string[] = []
        if (cancelled) reasons.push('扫描已取消')
        if (truncated.value) reasons.push('扫描结果达到上限或被截断')
        if (totalErrorCount > 0) reasons.push(`扫描记录 ${totalErrorCount} 条错误`)
        if (partialTasks > 0) reasons.push(`${partialTasks} 个任务部分完成`)
        if (failedTasks > 0) reasons.push(`${failedTasks} 个任务失败`)
        if (skippedTasks > 0) reasons.push(`${skippedTasks} 个任务被跳过`)
        const coverageHasGaps = coverage.incompleteRoots > 0 || coverage.inaccessibleRoots > 0 || coverage.unsupportedRoots > 0 || coverage.incompleteReasons.length > 0
        if (coverageHasGaps) reasons.push(`扫描覆盖存在 ${coverage.incompleteRoots} 个未完成根、${coverage.inaccessibleRoots} 个不可访问根、${coverage.unsupportedRoots} 个不支持根或 ${coverage.incompleteReasons.length} 项未完成原因`)
        const status = cancelled ? 'cancelled' as const : truncated.value ? 'limited' as const : totalErrorCount > 0 || partialTasks > 0 || failedTasks > 0 || skippedTasks > 0 || coverageHasGaps || targets.length === 0 || taskResults.length !== targets.length ? 'partial' as const : 'complete' as const
        return { status, requestedTasks: targets.length, settledTasks: taskResults.length, partialTasks, failedTasks, skippedTasks, errorCount: totalErrorCount, errorsTruncated, reasons }
      })(),
    }
    // 只有仍是「当前扫描」才提交结果：被新扫描取消/替换的旧扫描不得覆盖 lastScan/lastItems
    if (this.scanController === controller) {
      this.lastItems = new Map(items.map((item) => [item.id, item]))
      this.lastScanReport = report
      this.scanController = undefined
      this.ctx.emit('cleaner/scan-done', report)
    }
    void duplicateCount
    return report
  }

  /** 取消当前扫描 */
  cancelScan(): void {
    this.scanController?.abort()
  }

  /** 取消当前清理 */
  cancelClean(): void {
    this.cleanController?.abort()
  }

  /* ------------------------------------------------------------------ */
  /* 清理                                                                */
  /* ------------------------------------------------------------------ */

  async clean(options: CleanOptions = {}): Promise<CleanReport> {
    const settings = this.ctx.settings.get()
    const dryRun = options.dryRun ?? settings.clean.dryRunDefault
    // 去重：同一清理项被重复提交时只清理一次，避免重复计数
    const unique = new Map<string, CleanItem>()
    for (const item of this.resolveItems(options)) {
      if (!unique.has(item.id)) unique.set(item.id, item)
    }
    const items = [...unique.values()]
    if (!items.length) throw new Error('没有选中任何可清理的项')

    const controller = new AbortController()
    if (options.signal) {
      if (options.signal.aborted) controller.abort()
      else options.signal.addEventListener('abort', () => controller.abort(), { once: true })
    }
    this.cleanController?.abort()
    this.cleanController = controller
    // 每次清理会话重新验证祖先目录（目录结构可能已变化）
    this.linkSafe.clear()
    // 服务引用只取一次：避免每个清理项都经过 Cordis 上下文代理
    const policyRef = this.ctx.pathPolicy
    const sessionId = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    this.currentSessionId = sessionId
    const startedAt = Date.now()
    const quarantineEnabled = settings.quarantine.enabled !== false
    const quarantineSession = dryRun || !quarantineEnabled ? undefined : this.ctx.quarantine.beginSession(sessionId)
    // 用户关闭隔离区时不能再强制进隔离；普通清理模式若仍是 quarantine，安全回退到回收站
    const forceQuarantine = quarantineEnabled ? (options.forceQuarantine ?? false) : false
    const effectiveMode: CleanMode = !quarantineEnabled && settings.clean.mode === 'quarantine' ? 'recycle' : settings.clean.mode

    // 按任务分组：支持插件自定义清理逻辑
    const groups = new Map<string, CleanItem[]>()
    for (const item of items) {
      const list = groups.get(item.taskId)
      if (list) list.push(item)
      else groups.set(item.taskId, [item])
    }

    const failures: CleanReport['failures'] = []
    const itemAudit: NonNullable<CleanReport['itemAudit']> = []
    let itemAuditTruncated = false
    const auditItem = (entry: NonNullable<CleanReport['itemAudit']>[number]) => {
      if (!dryRun) this.ctx.emit('cleaner/session-journal', { phase: 'item-done', sessionId, itemId: entry.itemId, taskId: entry.taskId, status: entry.status, message: entry.message })
      if (itemAudit.length >= 10_000) { itemAuditTruncated = true; return }
      itemAudit.push(entry)
    }
    const childAudit: NonNullable<CleanReport['childAudit']> = []
    let childAuditTruncated = false
    const perTask: CleanReport['perTask'] = []
    let cleaned = 0
    let quarantined = 0
    let freedBytes = 0
    let recycledBytes = 0
    let quarantinedBytes = 0
    let vanished = 0
    let skipped = 0
    const undoAll: Array<{ path: string; mode: string; itemId: string; taskId: string }> = []
    let sessionReported = false
    if (!dryRun) this.ctx.emit('cleaner/session-journal', { phase: 'start', sessionId, startedAt, taskIds: [...groups.keys()], items: items.map((item) => {
      if (item.kind !== 'file' && item.kind !== 'directory') return { itemId: item.id, taskId: item.taskId }
      try {
        const info = lstatSync(item.path)
        const kind: 'file' | 'directory' | 'symlink' | 'other' = info.isSymbolicLink() ? 'symlink' : info.isDirectory() ? 'directory' : info.isFile() ? 'file' : 'other'
        return { itemId: item.id, taskId: item.taskId, snapshot: { path: item.path, kind, size: info.size, mtimeMs: info.mtimeMs, ctimeMs: info.ctimeMs, dev: Number(info.dev), ino: Number(info.ino), mode: info.mode } }
      } catch { return { itemId: item.id, taskId: item.taskId } }
    }) })
    const markRunning = (item: CleanItem) => { if (!dryRun) this.ctx.emit('cleaner/session-journal', { phase: 'item-start', sessionId, itemId: item.id, taskId: item.taskId }) }
    // 历史会话只登记一次：之前误放在任务循环的文件分支里，多任务会重复登记、纯注册表清理反而丢失
    this.ctx.history.beginSession(sessionId, [...groups.keys()])
    try {
    for (const [taskId, groupItems] of groups) {
      if (controller.signal.aborted) break
      const registered = this.tasks.get(taskId)
      if (!registered) {
        for (const item of groupItems) { failures.push({ itemId: item.id, path: item.path, message: '任务未加载' }); auditItem({ itemId: item.id, taskId, path: item.path, status: 'failed', bytes: 0, message: '任务未加载' }) }
        perTask.push({ taskId, cleaned: 0, bytes: 0, failed: groupItems.length })
        continue
      }
      const isCustomClean = Boolean(registered.task.clean)
      const total = groupItems.length
      let done = 0
      let lastEmit = 0
      const reportProgress = (current: string | undefined, finished = false) => {
        const now = Date.now()
        if (!finished && now - lastEmit < PROGRESS_INTERVAL) return
        lastEmit = now
        const event: CleanProgressEvent = {
          sessionId,
          taskId,
          total,
          done,
          bytes: freedBytes,
          failed: failures.length,
          current,
          finished,
        }
        this.ctx.emit('cleaner/clean-progress', event)
        try {
          options.onProgress?.(event)
        } catch {
          /* 忽略订阅者异常 */
        }
      }

      const results: CleanItemResult[] = []
      if (registered.task.clean) {
        // 插件自定义清理（注册表、命令行等非文件对象）
        const cleanCtx: TaskCleanContext = {
          signal: controller.signal,
          logger: this.taskLogger(taskId),
          env: this.ctx.system.env,
          pathPolicy: policyRef,
          dryRun,
          mode: forceQuarantine ? 'quarantine' : 'delete',
          quarantineDir: quarantineSession?.dir,
          // 内部维护路径也经执行器删除（插件不再直接 fs.unlink）
          deleteInternal: (target: string, reason) => this.ctx.executor.deleteInternal(target, reason),
          throwIfAborted: () => {
            if (controller.signal.aborted) {
              const error = new Error('清理已取消')
              error.name = 'AbortError'
              throw error
            }
          },
        }
        try {
          for (const item of groupItems) markRunning(item)
          const output = await registered.task.clean(groupItems, cleanCtx)
          results.push(...output)
          for (const result of output) {
            if (!result.ok) continue
            // 自定义任务没有执行器 outcome，必须在本分支计入释放/隔离字节；否则清空回收站等结果会显示 0 B。
            if (result.quarantined) quarantinedBytes += result.bytes
            else freedBytes += result.bytes
          }
          for (const result of output) auditItem({ itemId: result.itemId, taskId, path: result.path, status: result.ok ? 'success' : (String(result.error ?? '').includes('已不存在') ? 'vanished' : 'failed'), ...(result.quarantined ? { mode: 'quarantine' as const } : {}), bytes: result.bytes, ...(result.error ? { message: result.error } : {}) })
          done = groupItems.length
          reportProgress(undefined, true)
        } catch (error) {
          for (const item of groupItems) {
            const message = errorMessage(error)
            results.push({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: message })
            auditItem({ itemId: item.id, taskId, path: item.path, status: 'failed', bytes: 0, message })
          }
          done = groupItems.length
          reportProgress(undefined, true)
        }
      } else {
        // 文件/目录：走补偿链 + 唯一删除入口（高风险项强制隔离区）
        const riskyItems = quarantineEnabled && settings.clean.highRiskQuarantine
          ? groupItems.filter((item) => item.risk === 'risky')
          : []
        const normalItems = groupItems.filter((item) => !riskyItems.includes(item))

        const batches: Array<{ items: CleanItem[]; mode: CleanMode }> = []
        if (normalItems.length) {
          let normalMode: CleanMode = forceQuarantine ? 'quarantine' : effectiveMode
          if (!quarantineEnabled && normalMode === 'quarantine') normalMode = 'recycle'
          batches.push({ items: normalItems, mode: normalMode })
        }
        if (riskyItems.length) batches.push({ items: riskyItems, mode: 'quarantine' })

        for (const batch of batches) {
          if (controller.signal.aborted) break
          for (const item of batch.items) markRunning(item)
          let issued
          try {
            issued = await this.ctx.compensate.issue({
              items: batch.items,
              mode: batch.mode,
              signal: controller.signal,
            })
          } catch (error) {
            // 取消可能发生在签发令牌/复核期间；此时应保留已处理项的 partial report，而不是 reject
            if (controller.signal.aborted) break
            throw error
          }
          for (const rejection of issued.rejections) {
            if (rejection.reason === 'vanished') {
              vanished++
            } else {
              skipped++
              failures.push({ itemId: rejection.itemId, path: rejection.path, message: rejection.message })
            }
            auditItem({ itemId: rejection.itemId, taskId, path: rejection.path, status: rejection.reason === 'vanished' ? 'vanished' : 'skipped', bytes: 0, message: rejection.message })
            done++
            reportProgress(rejection.path, done === total)
          }
          if (!issued.ticket) continue
          const executed = await this.ctx.executor.execute(issued.ticket, {
            signal: controller.signal,
            session: quarantineSession,
            dryRun,
            onItem: (result: CleanItemResult) => {
              done++
              reportProgress(result.path, done === total)
            },
          })
          results.push(...executed.results)
          for (const result of executed.results) auditItem({ itemId: result.itemId, taskId, path: result.path, status: result.ok ? 'success' : (String(result.error ?? '').includes('已不存在') ? 'vanished' : 'failed'), mode: result.quarantined ? 'quarantine' : batch.mode, bytes: result.bytes, ...(result.error ? { message: result.error } : {}) })
          for (const parentResult of executed.results) {
            for (const child of parentResult.children ?? []) {
              if (childAudit.length >= 10_000) { childAuditTruncated = true; break }
              childAudit.push({ itemId: parentResult.itemId, path: child.path, kind: child.kind, status: child.status, bytes: child.bytes, ...(child.reason ? { reason: child.reason } : {}), ...(child.processNames?.length ? { processNames: child.processNames } : {}) })
            }
            if (childAuditTruncated) break
          }
          recycledBytes += executed.recycledBytes
          quarantinedBytes += executed.quarantinedBytes
          vanished += executed.vanished
          skipped += executed.skipped
          freedBytes += dryRun
            ? executed.results.reduce((sum, result) => sum + (result.ok ? result.bytes : 0), 0)
            : executed.freedBytes
          if (executed.cancelled || controller.signal.aborted) break
        }
      }

      let taskCleaned = 0
      let taskBytes = 0
      let taskFailed = 0
      for (const result of results) {
        if (!result.ok) {
          // vanished 已在 skipped/vanished 里单独计量，不重复塞进失败清单
          if (String(result.error ?? '').includes('已不存在')) {
            // 通用分支已由执行器计入 vanished；自定义任务没有执行器统计，在这里补计一次。
            if (isCustomClean) vanished++
            continue
          }
          taskFailed++
          failures.push({ itemId: result.itemId, path: result.path, message: result.error ?? '未知错误' })
          continue
        }
        taskCleaned++
        taskBytes += result.bytes
        if (result.quarantined) quarantined++
        cleaned++
      }
      for (const result of results) {
        if (result.ok && undoAll.length < 5000 && (!registered.task.clean || result.quarantined)) {
          // 插件自定义清理没有宿主通用恢复协议；只有明确报告进入隔离区的项目才进入撤销凭据。
          undoAll.push({ path: result.path, mode: result.quarantined ? 'quarantine' : effectiveMode, itemId: result.itemId, taskId })
        }
      }
      perTask.push({ taskId, cleaned: taskCleaned, bytes: taskBytes, failed: taskFailed })
    }

    const undo = undoAll

    const report: CleanReport = {
      sessionId,
      // 强制隔离（forceQuarantine）时实际执行批次全部使用 quarantine；报告必须反映
      // 真实删除方式，否则审计/历史会把“已隔离、可恢复”误显示为“进回收站”。
      mode: forceQuarantine ? 'quarantine' : effectiveMode,
      taskIds: [...groups.keys()],
      dryRun,
      startedAt,
      elapsedMs: Date.now() - startedAt,
      freedBytes,
      recycledBytes,
      quarantinedBytes,
      cleaned,
      quarantined,
      vanished,
      skipped,
      failed: failures.length,
      cancelled: controller.signal.aborted,
      perTask,
      failures: failures.slice(0, 200),
      ...(itemAudit.length ? { itemAudit } : {}),
      ...(itemAuditTruncated ? { itemAuditTruncated: true } : {}),
      ...(childAudit.length ? { childAudit } : {}),
      ...(childAuditTruncated ? { childAuditTruncated: true } : {}),
      undo,
    }

    if (!dryRun && (cleaned > 0 || childAudit.length > 0)) {
      const entry: HistoryEntry = {
        sessionId,
        startedAt,
        elapsedMs: report.elapsedMs,
        taskIds: report.taskIds,
        freedBytes,
        recycledBytes,
        quarantinedBytes,
        cleaned,
        quarantined,
        vanished,
        skipped,
        failed: failures.length,
        dryRun: false,
        ...(childAudit.length ? { childAudit: childAudit.slice(0, 10_000) } : {}),
        ...(childAuditTruncated ? { childAuditTruncated: true } : {}),
      }
      this.ctx.history.append(entry)
    }

    this.ctx.emit('cleaner/clean-done', report)
    if (!dryRun) this.ctx.emit('cleaner/session-journal', { phase: 'finish', sessionId, outcome: report.cancelled ? 'interrupted' : 'completed' })
    sessionReported = true
    this.ctx.logger?.info?.(
      `清理完成：释放 %s，清理 ${cleaned} 项，失败 ${failures.length} 项`,
      formatBytes(freedBytes),
    )
    return report
    } finally {
      // 无论成功、取消还是中途抛错，都必须收尾：关闭隔离会话、复位控制器、结束历史会话
      try {
        await quarantineSession?.close()
      } catch (error) {
        this.ctx.logger?.warn?.('关闭隔离会话失败：%s', String(error))
      }
      if (this.cleanController === controller) this.cleanController = undefined
      this.currentSessionId = undefined
      if (!dryRun && !sessionReported) this.ctx.emit('cleaner/session-journal', { phase: 'finish', sessionId, outcome: 'interrupted' })
      this.ctx.history.finishSession(sessionId, cleaned, controller.signal.aborted ? 'interrupted' : 'done')
    }
  }

  /**
   * 带缓存的「祖先目录是否含链接」检查。
   * 同一目录下的文件共享祖先链，按父目录缓存可把每个文件的多次 lstat 降到接近一次。
   */
  private async checkLinkAncestors(target: string, policy: PathPolicyLike): Promise<string | undefined> {
    const normalized = normalizePath(target)
    const parent = normalized.slice(0, normalized.lastIndexOf('\\'))
    const root = policy.rootOf(target)
    const cacheKey = `${parent.toLowerCase()}|${(root ?? '').toLowerCase()}`
    const cached = this.linkSafe.get(cacheKey)
    if (cached !== undefined) return cached || undefined
    const found = (await findLinkAncestor(target, root)) ?? ''
    this.linkSafe.set(cacheKey, found)
    return found || undefined
  }

  /** 单个文件/目录的清理（通用引擎） */
  private async cleanOne(
    item: CleanItem,
    options: {
      dryRun: boolean
      signal: AbortSignal
      quarantineSession?: QuarantineSession
      forceQuarantine: boolean
      policy: PathPolicyLike
    },
  ): Promise<CleanItemResult> {
    const fail = (message: string): CleanItemResult => ({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: message })
    if (options.signal.aborted) return fail('已取消')
    if (options.dryRun) return { itemId: item.id, path: item.path, ok: true, bytes: item.size }

    // 注册表 / 命令行等非文件对象必须由插件自定义清理，走不到通用删除引擎
    if (item.kind !== 'file' && item.kind !== 'directory') {
      return fail('该类型需要插件自定义清理逻辑')
    }
    // 规则里的 `action: clear`：清空目录内容、保留目录本身（走清空白名单）
    const isClear = item.kind === 'directory' && (item.meta as any)?.action === 'clear'
    // 二次校验：扫描后到清理前，路径策略或文件系统状态可能已变化
    const check = isClear ? options.policy.checkClear(item.path) : options.policy.check(item.path)
    if (!check.allowed) {
      return fail(`路径被策略保护（${check.reason ?? 'unknown'}）`)
    }
    if (!isClear && item.kind === 'directory' && options.policy.containsProtected(item.path)) {
      return fail('目标目录包含受保护的系统目录，已跳过')
    }
    // 第二道防线：祖先目录若是链接/联接点，删除会穿透到链接目标
    const linkAncestor = isClear ? undefined : await this.checkLinkAncestors(item.path, options.policy)
    if (linkAncestor) {
      return fail(`路径包含联接点或符号链接，已拒绝：${linkAncestor}`)
    }

    const settings = this.ctx.settings.get()
    // 清空语义：只删子项，不删目录本身
    if (isClear) {
      try {
        const result = await clearDirectory(item.path, { retries: settings.clean.retries })
        if (result.failed.length) {
          return {
            itemId: item.id,
            path: item.path,
            ok: true,
            bytes: result.bytes || item.size,
            error: undefined,
          }
        }
        return { itemId: item.id, path: item.path, ok: true, bytes: result.bytes || item.size }
      } catch (error) {
        return fail(describeDeleteError(error))
      }
    }
    const useQuarantine = !!options.quarantineSession
      && settings.quarantine.enabled
      && item.kind === 'file'
      && (options.forceQuarantine || item.risk !== 'safe')

    try {
      if (useQuarantine) {
        await options.quarantineSession!.move(item.path, item.taskId, item.size)
        return { itemId: item.id, path: item.path, ok: true, bytes: item.size, quarantined: true }
      }
      const result = await deletePath(item.path, { recursive: true, retries: settings.clean.retries })
      return { itemId: item.id, path: item.path, ok: true, bytes: result.bytes || item.size }
    } catch (error) {
      return fail(describeDeleteError(error))
    }
  }

  /** 解析清理项：支持直接传入 items 或通过 id 从上次扫描结果解析 */
  private resolveItems(options: CleanOptions): CleanItem[] {
    if (options.items?.length) {
      return options.items.filter((item) => !item.protected)
    }
    const ids = options.itemIds
    if (!ids?.length) {
      // 未指定时默认取上次扫描中「已默认勾选」的项
      const scan = this.lastScanReport
      if (!scan) return []
      return scan.items.filter((item) => item.defaultSelected && !item.protected)
    }
    const result: CleanItem[] = []
    for (const id of ids) {
      const item = this.lastItems.get(id)
      if (item && !item.protected) result.push(item)
    }
    return result
  }

  /** 把内核 logger 适配成插件可用的最小接口 */
  private taskLogger(taskId: string) {
    const logger = this.ctx.logger
    const prefix = `[${taskId}]`
    return {
      debug: (message: string, ...args: unknown[]) => logger.debug(`${prefix} ${message}`, ...args),
      info: (message: string, ...args: unknown[]) => logger.info(`${prefix} ${message}`, ...args),
      warn: (message: string, ...args: unknown[]) => logger.warn(`${prefix} ${message}`, ...args),
      error: (message: string, ...args: unknown[]) => logger.error(`${prefix} ${message}`, ...args),
    }
  }

  /** 当前扫描 id（供 RPC 取消） */
  get scanning(): string | undefined {
    return this.currentScanId
  }

  /** 当前清理会话 id */
  get cleaning(): string | undefined {
    return this.currentSessionId
  }
}
