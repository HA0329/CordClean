/**
 * 定时任务插件（scheduler）——多计划 + 持久化 + 启动补跑。
 *
 * 计划保存在插件配置 `plans[]`；上次运行时间持久化在 `settings.scheduler.lastRuns`，
 * 因此重启后间隔不会重置。自动清理仍需按计划授权，授权绑定规则指纹。
 *
 * 相对「30 秒轮询」的增强（纯函数在 ./schedule.ts，可单测）：
 * - **启动补跑**：应用启动、插件集合稳定后，检查 daily 当天时间点已过 / interval 距上次
 *   已满一个周期的计划，补跑一次并写入 lastRuns，避免应用关闭期间错过就整段跳过；
 * - **nextRunAt**：每次 `scheduler/scan` 事件附带 `nextAt`，说明下一次触发的绝对时间；
 * - 事件统一带 `appRunningOnly: true`：定时只在应用运行期间生效，不是系统计划任务；
 * - 补跑与常规触发走同一个 runPlan：同样的规则指纹授权、同样只清理 safe 项。
 */
import { createHash } from 'node:crypto'
import Schema from 'schemastery'
import { defineCleanerPlugin, getScanCompleteness } from '@cordclean/shared'
import { errorMessage } from '@cordclean/utils'
import {
  APP_RUNNING_ONLY,
  CHECK_INTERVAL_MS,
  clampAtHour,
  clampAtMinute,
  clampEveryMinutes,
  collectDuePlans,
  nextRunAt,
  pruneLastRuns,
  startupCatchupPlans,
  type PlanLike,
} from './schedule.ts'

export * from './schedule.ts'

export interface SchedulePlan extends PlanLike {
  name: string
  enabled: boolean
  daily: boolean
  everyMinutes: number
  atHour: number
  atMinute: number
  taskIds: string[]
  mode: 'scan' | 'clean'
  authorizedHash: string
}

export interface SchedulerConfig {
  plans: SchedulePlan[]
  enabled: boolean
  everyMinutes: number
  taskIds: string[]
  mode: 'scan' | 'clean'
  authorizedHash: string
  daily: boolean
  atHour: number
  atMinute: number
}

const finiteNumber = (min: number, max: number, fallback: number) =>
  Schema.transform(Schema.number().min(min).max(max).default(fallback), (value: unknown) => {
    const num = Number(value)
    if (!Number.isFinite(num)) return fallback
    return Math.min(max, Math.max(min, Math.round(num)))
  })

const PlanSchema = Schema.object({
  id: Schema.string().required(),
  name: Schema.string().default('定时任务'),
  enabled: Schema.boolean().default(true),
  daily: Schema.boolean().default(false),
  everyMinutes: finiteNumber(15, 24 * 60, 120),
  atHour: finiteNumber(0, 23, 3),
  atMinute: finiteNumber(0, 59, 0),
  taskIds: Schema.array(Schema.string()).default([]),
  mode: Schema.union(['scan', 'clean']).default('scan'),
  authorizedHash: Schema.string().default(''),
})

export const Config: Schema<SchedulerConfig> = Schema.object({
  plans: Schema.array(PlanSchema).default([]),
  enabled: Schema.boolean().default(false),
  everyMinutes: finiteNumber(15, 24 * 60, 120),
  taskIds: Schema.array(Schema.string()).default([]),
  mode: Schema.union(['scan', 'clean']).default('scan'),
  authorizedHash: Schema.string().default(''),
  daily: Schema.boolean().default(false),
  atHour: finiteNumber(0, 23, 3),
  atMinute: finiteNumber(0, 59, 0),
})

/**
 * 启动补跑调度参数：
 * - 等插件集合稳定（`plugins/changed` 停止抖动）后再补跑，避免扫描到尚未加载完成的任务；
 * - 兜底定时器保证即使没收到事件，也会在启动后不久检查一次。
 */
const CATCHUP_DEBOUNCE_MS = 400
const CATCHUP_FALLBACK_MS = 2_000

/** 自动清理授权指纹：规则、任务描述/目标、插件配置及计划范围变化都会使授权失效。 */
export interface RulesHashScope {
  id?: string
  taskIds?: string[]
  mode?: string
  everyMinutes?: number
}

/** 将配置/规则对象规范化为稳定 JSON 值；只在内存中参与哈希，不输出原始配置。 */
function stableFingerprintValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => stableFingerprintValue(item))
  if (!value || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const key of Object.keys(record).sort()) {
    const item = record[key]
    if (typeof item === 'function' || item === undefined) continue
    result[key] = stableFingerprintValue(item)
  }
  return result
}

/**
 * 自动清理授权指纹：不仅绑定全局开关，还绑定规则内容、任务描述/目标及其所属插件配置。
 * 这样即使规则数量不变，只要规则内容、扫描目标或插件配置变化，也必须重新授权。
 * 插件配置可能含 API Key；这里只在内存中哈希，绝不把明文配置放入事件或日志。
 */
function isThenable(value: any): value is PromiseLike<any> {
  return Boolean(value) && typeof value.then === 'function'
}

export function rulesHash(ctx: any, scope: RulesHashScope = {}): string | Promise<string> {
  const settings = ctx.settings.get()
  const requestedIds = [...(scope.taskIds ?? [])].sort()
  const allTasksRaw = ctx.cleaner?.list?.() ?? []
  const pluginsRaw = ctx.plugins?.list?.() ?? []
  const rulesRaw = ctx.rules?.list?.() ?? []
  const compute = (allTasks: any[], pluginsAll: any[], rulesAll: any[]): string => {
    const tasks = (requestedIds.length ? allTasks.filter((task: any) => requestedIds.includes(task.id)) : allTasks)
    .map((task: any) => ({
      id: task.id,
      pluginId: task.pluginId ?? 'builtin',
      name: task.name,
      description: task.description,
      category: task.category,
      risk: task.risk,
      requiresAdmin: task.requiresAdmin,
      defaultSelected: task.defaultSelected,
      targets: [...(task.targets ?? [])].sort(),
      tips: [...(task.tips ?? [])].sort(),
    }))
    .sort((a: any, b: any) => a.id.localeCompare(b.id))
    const pluginIds = new Set(tasks.map((task: any) => task.pluginId))
    const plugins = pluginsAll
    .filter((plugin: any) => pluginIds.has(plugin.id))
    .map((plugin: any) => ({ id: plugin.id, version: plugin.version, config: plugin.config }))
    .sort((a: any, b: any) => a.id.localeCompare(b.id))
    const rules = rulesAll.map((rule: any) => stableFingerprintValue(rule))
    return createHash('sha256')
    .update(JSON.stringify(stableFingerprintValue({
      includeRisky: settings.rules.includeRisky,
      includeDeep: settings.rules.includeDeep,
      includeCustom: settings.rules.includeCustom,
      rules,
      tasks,
      plugins,
      // 绑定计划范围与执行模式。
      plan: {
        id: scope.id ?? '',
        taskIds: requestedIds,
        mode: scope.mode ?? 'scan',
        everyMinutes: scope.everyMinutes ?? 0,
      },
    })))
    .digest('hex')
      .slice(0, 16)
  }
  if (isThenable(allTasksRaw) || isThenable(pluginsRaw) || isThenable(rulesRaw)) {
    return Promise.all([allTasksRaw, pluginsRaw, rulesRaw]).then(([allTasks, pluginsAll, rulesAll]) => compute(allTasks, pluginsAll, rulesAll))
  }
  return compute(allTasksRaw, pluginsRaw, rulesRaw)
}

/** 任务 id 列表归一：去空、去空格、去重（授权指纹与运行时都必须用同一份归一结果） */
function normalizeTaskIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const ids = value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
  return [...new Set(ids)]
}

/** 单个计划条目的容错归一化：配置损坏（非对象、缺 id、字段类型错误）时返回 null 丢弃 */
function normalizePlan(raw: unknown, index: number): SchedulePlan | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const source = raw as Record<string, unknown>
  const id = typeof source.id === 'string' ? source.id.trim() : ''
  if (!id) return null
  const name = typeof source.name === 'string' && source.name.trim() ? source.name.trim() : `计划 ${index + 1}`
  const taskIds = normalizeTaskIds(source.taskIds)
  return {
    id,
    name,
    enabled: source.enabled !== false,
    daily: source.daily === true,
    everyMinutes: clampEveryMinutes(source.everyMinutes),
    atHour: clampAtHour(source.atHour),
    atMinute: clampAtMinute(source.atMinute),
    taskIds,
    mode: source.mode === 'clean' ? 'clean' : 'scan',
    authorizedHash: typeof source.authorizedHash === 'string' ? source.authorizedHash.trim() : '',
  }
}

/**
 * 计划归一化：优先用 `plans[]`；空数组时把旧版单计划字段迁移成 plans[0]。
 * 配置损坏（plans 非数组、条目缺 id、字段越界）不会抛错，非法条目直接丢弃。
 */
export function normalizePlans(config: Partial<SchedulerConfig> | null | undefined): SchedulePlan[] {
  const rawPlans: unknown[] = config && Array.isArray(config.plans) ? (config.plans as unknown[]) : []
  const seen = new Set<string>()
  const plans: SchedulePlan[] = []
  for (let index = 0; index < rawPlans.length; index++) {
    const plan = normalizePlan(rawPlans[index], index)
    if (!plan || seen.has(plan.id)) continue
    seen.add(plan.id)
    plans.push(plan)
  }
  if (plans.length) return plans
  // 旧版单计划配置迁移成 plans[0]（同样逐字段容错）
  const legacy = normalizePlan({
    id: 'default',
    name: '默认计划',
    enabled: config?.enabled === true,
    daily: config?.daily,
    everyMinutes: config?.everyMinutes,
    atHour: config?.atHour,
    atMinute: config?.atMinute,
    taskIds: config?.taskIds,
    mode: config?.mode,
    authorizedHash: config?.authorizedHash,
  }, 0)
  return legacy ? [legacy] : []
}

export default defineCleanerPlugin<SchedulerConfig>({
  name: 'scheduler',
  version: '2.2.0',
  description: '多计划定时扫描；启动补跑错过的计划，授权后可自动清理安全项，规则一变授权失效',
  inject: ['cleaner', 'settings', 'rules', 'plugins'],
  Config,
  setup(ctx, config) {
    /** 本插件实例是否仍处于激活状态（fiber 销毁后排队中的旧任务不再执行） */
    let active = true
    /** 串行队列：多个计划/多个来源的扫描排队执行，避免 cleaner 的「新扫描中止旧扫描」互相打断 */
    let queue: Promise<void> = Promise.resolve()

    const plans = (): SchedulePlan[] => normalizePlans(config)
    const readLastRuns = (): Record<string, number> =>
      pruneLastRuns(ctx.settings.get().scheduler?.lastRuns, plans())

    /** 写回 lastRuns：只保留当前计划，避免删除/重命名计划后留下陈旧记录 */
    const markRun = (planId: string): void => {
      const next = readLastRuns()
      if (!plans().some((plan) => plan.id === planId)) return
      next[planId] = Date.now()
      ctx.settings.set('scheduler.lastRuns', next)
    }

    // 插件启用时立即清理已删除计划的历史运行时间；不改变任何有效计划的触发时间。
    const compactedRuns = readLastRuns()
    const storedRuns = ctx.settings.get().scheduler?.lastRuns ?? {}
    if (JSON.stringify(compactedRuns) !== JSON.stringify(storedRuns)) {
      ctx.settings.set('scheduler.lastRuns', compactedRuns)
    }

    /**
     * 发出 scheduler/scan 事件：保留原有 payload 字段，额外补上
     * `nextAt`（下次触发时间）与 `appRunningOnly: true`（定时仅在应用运行期间生效）。
     */
    const emitScan = (plan: SchedulePlan, payload: Record<string, unknown>, projectedLastRun?: number): void => {
      const at = Date.now()
      const lastRunAt = projectedLastRun ?? readLastRuns()[plan.id] ?? 0
      ;(ctx.emit as any)('scheduler/scan', {
        at,
        appRunningOnly: APP_RUNNING_ONLY,
        nextAt: nextRunAt(plan, lastRunAt, at),
        ...payload,
      })
    }

    /**
     * 计划的 taskIds 引用的任务是否都已注册。
     * 启动补跑发生在插件加载阶段之后，但外部/慢加载插件仍可能缺席；
     * 此时先不补跑（留到下一次常规 tick），避免 cleaner.scan 因未知任务 id 报错。
     * taskIds 为空表示「全部任务」，无需等待。
     */
    const tasksReady = (plan: SchedulePlan): boolean => {
      if (!plan.taskIds.length) return true
      const cleaner = ctx.cleaner as any
      if (typeof cleaner.has !== 'function') return true
      return plan.taskIds.every((taskId) => cleaner.has(taskId) === true)
    }

    /** 执行一个计划（常规触发与启动补跑共用：同一授权校验、同样只清理 safe 项） */
    const runPlan = async (plan: SchedulePlan, catchup = false): Promise<void> => {
      if (!active) return
      try {
        const rawReport: any = await (ctx.cleaner as any).scan(plan.taskIds.length ? { taskIds: plan.taskIds } : {})
        const report: any = rawReport && typeof rawReport === 'object' ? rawReport : {}
        const reportItems: any[] = Array.isArray(report.items) ? report.items : []
        const reportErrors: any[] = Array.isArray(report.errors) ? report.errors : []
        let totalBytes = 0
        for (const item of reportItems) if (Number.isFinite(item?.size) && item.size > 0) totalBytes += item.size
        // 本次运行结束后的「上次运行时间」近似值：用于事件里的 nextAt，使之指向未来时间
        const runAt = Date.now()
        emitScan(plan, {
          planId: plan.id,
          planName: plan.name,
          items: reportItems.length,
          bytes: totalBytes,
          elapsedMs: report.elapsedMs,
          errors: report.stats?.errors ?? reportErrors.length,
          ...(catchup ? { catchup: true } : {}),
        }, runAt)

        if (plan.mode === 'clean') {
          const hash = await rulesHash(ctx, plan)
          // 不能直接信任报告携带的 completeness.status；统一交叉核验任务、错误、截断和覆盖证据。
          const completeness = getScanCompleteness(report as any)
          const incomplete = completeness.status !== 'complete'
          const incompleteReason = incomplete
            ? `扫描不完整：${completeness.reasons.join('；') || `状态 ${completeness.status}；任务或覆盖证据未通过核验`}，本次自动清理已阻止`
            : ''
          if (incomplete) {
            emitScan(plan, {
              planId: plan.id,
              planName: plan.name,
              blocked: true,
              reason: incompleteReason,
              scanIncomplete: true,
              errors: completeness.errorCount,
            }, runAt)
          } else if (!plan.authorizedHash || plan.authorizedHash !== hash) {
            // 授权失效：规则、任务范围、插件配置或目标变化都必须重新授权。
            emitScan(plan, {
              planId: plan.id,
              planName: plan.name,
              blocked: true,
              reason: '清理规则、任务范围、插件配置或扫描目标已变化，自动清理授权失效，请重新授权',
            }, runAt)
          } else {
            // 与手动/常规触发一致：只清理未被保护且风险为 safe 的项。
            const safeItems = reportItems.filter((item) => item && typeof item === 'object' && !item.protected && item.risk === 'safe')
            if (safeItems.length) {
              const cleaned: any = await (ctx.cleaner as any).clean({ items: safeItems })
              emitScan(plan, {
                planId: plan.id,
                planName: plan.name,
                autoCleaned: true,
                cleaned: cleaned.cleaned,
                freedBytes: cleaned.freedBytes,
                recycledBytes: cleaned.recycledBytes,
                mode: cleaned.mode,
                ...(catchup ? { catchup: true } : {}),
              }, runAt)
            }
          }
        }

        // 成功走到这里才写 lastRuns：失败会保留「到期」状态，下个 tick 自动重试
        markRun(plan.id)
      } catch (error) {
        // 失败 payload 字段保持不变（error），只由 emitScan 统一补 nextAt/appRunningOnly
        emitScan(plan, { planId: plan.id, planName: plan.name, error: errorMessage(error) })
      }
    }

    /** 把一批计划放进串行队列执行（同一时刻只有一次清理器扫描在跑） */
    const enqueue = (work: () => Promise<void>): void => {
      queue = queue.then(async () => {
        if (!active) return
        await work()
      }).catch(() => { /* runPlan 内部已记录错误；队列本身不允许中断 */ })
    }

    const enqueuePlans = (items: Array<{ plan: SchedulePlan; catchup: boolean }>): void => {
      if (!items.length) return
      enqueue(async () => {
        for (const item of items) {
          if (!active) return
          await runPlan(item.plan, item.catchup)
        }
      })
    }

    ;(ctx.on as any)('scheduler/run', (planId?: string) => {
      // 手动「立即运行」保持原有语义：指定的计划即使停用也会执行
      const targets = plans().filter((plan) => !planId || plan.id === planId)
      enqueuePlans(targets.map((plan) => ({ plan, catchup: false })))
    })

    ;(ctx.on as any)('scheduler/authorize', (patch: { planId?: string; taskIds?: string[]; everyMinutes?: number }, done?: (next: SchedulerConfig) => void) => {
      const target = patch.planId ?? plans()[0]?.id
      if (!target) return
      const current = plans().find((plan) => plan.id === target)
      if (!current) return
      // 授权时把计划范围一起绑定进指纹（并写入配置，保证后续运行按同一范围校验）
      const effective: SchedulePlan = {
        ...current,
        enabled: true,
        mode: 'clean',
        everyMinutes: clampEveryMinutes(patch.everyMinutes ?? current.everyMinutes),
        // taskIds 先归一（trim/去重），保证指纹与运行时读到的计划范围一致
        taskIds: Array.isArray(patch.taskIds) ? normalizeTaskIds(patch.taskIds) : current.taskIds,
      }
      const finish = (hash: string): SchedulerConfig => {
        effective.authorizedHash = hash
        const next: SchedulerConfig = {
          ...config,
          plans: plans().map((plan) => (plan.id === target ? effective : plan)),
          enabled: false,
          mode: 'scan',
          authorizedHash: '',
        }
        if (typeof done === 'function') done(next)
        return next
      }
      const hashOrPromise = rulesHash(ctx, effective)
      return isThenable(hashOrPromise) ? hashOrPromise.then(finish) : finish(hashOrPromise as string)
    })

    ;(ctx.on as any)('scheduler/revoke', (planId: string | undefined, done?: (next: SchedulerConfig) => void) => {
      const next: SchedulerConfig = {
        ...config,
        plans: plans().map((plan) => ((planId ? plan.id === planId : true) ? { ...plan, mode: 'scan', authorizedHash: '' } : plan)),
        mode: 'scan',
        authorizedHash: '',
      }
      if (typeof done === 'function') done(next)
      return next
    })

    ctx.effect(() => {
      let catchupDone = false
      let catchupTimer: ReturnType<typeof setTimeout> | undefined
      let fallbackTimer: ReturnType<typeof setTimeout> | undefined

      /** 启动补跑：只跑「应用不在运行时已错过」的计划，跑完写 lastRuns（同一会话不会再补） */
      const runCatchup = (): void => {
        if (catchupDone) return
        catchupDone = true
        if (catchupTimer) {
          clearTimeout(catchupTimer)
          catchupTimer = undefined
        }
        if (fallbackTimer) {
          clearTimeout(fallbackTimer)
          fallbackTimer = undefined
        }
        // 清单在队列真正执行时再算：如果补跑前面还有手动运行，lastRuns 已经更新，避免重复补跑
        enqueue(async () => {
          const missed = startupCatchupPlans(plans(), readLastRuns(), Date.now()).filter((item) => tasksReady(item.plan))
          if (!missed.length) return
          ;(ctx.logger as any).info('启动补跑：%d 个计划已错过，立即补跑一次', missed.length)
          for (const item of missed) {
            if (!active) return
            await runPlan(item.plan, true)
          }
        })
      }

      /** 等插件集合稳定再补跑：每次 plugins/changed 重置防抖，避免扫描到尚未加载的任务 */
      const scheduleCatchup = (): void => {
        if (catchupDone) return
        if (catchupTimer) clearTimeout(catchupTimer)
        catchupTimer = setTimeout(runCatchup, CATCHUP_DEBOUNCE_MS)
      }

      const timer = setInterval(() => {
        // 到期判定放在队列执行时：前面的补跑可能已经更新 lastRuns，避免重复触发
        enqueue(async () => {
          const due = collectDuePlans(plans(), readLastRuns(), Date.now())
          for (const item of due) {
            if (!active) return
            await runPlan(item.plan, item.catchup)
          }
        })
      }, CHECK_INTERVAL_MS)

      const offChanged = (ctx.on as any)('plugins/changed', scheduleCatchup)
      scheduleCatchup()
      fallbackTimer = setTimeout(runCatchup, CATCHUP_FALLBACK_MS)

      return () => {
        active = false
        clearInterval(timer)
        if (catchupTimer) clearTimeout(catchupTimer)
        if (fallbackTimer) clearTimeout(fallbackTimer)
        if (typeof offChanged === 'function') offChanged()
      }
    })

    ;(ctx.logger as any).info('定时任务已加载：%d 个计划（仅应用运行期间生效）', plans().length)
  },
})
