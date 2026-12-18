/**
 * ActionPlanService（统一计划/审批对象）。
 *
 * 计划生命周期：ready → approved（需用户确认）→ executing → completed / failed / cancelled / expired
 * - 计划默认 10 分钟过期（上限 1 小时），过期后自动转为 expired 且不可执行；
 * - 只接受最近一次扫描中真实存在且未被路径策略保护的项；
 * - 不含路径级信任：执行仍由 Cleaner 从 lastItems 解析真实项，并走同一条删除链。
 */
import { Service, type Context } from 'cordis'
import type {
  ActionPlan,
  ActionPlanCreateInput,
  ActionPlanItem,
  ActionPlanLike,
  ActionPlanStatus,
} from '@cordclean/shared'
import { planRiskOf } from '@cordclean/shared'

const DEFAULT_TTL_MS = 10 * 60_000
const MAX_TTL_MS = 60 * 60_000
const MAX_PLANS = 50

export class ActionPlanService extends Service implements ActionPlanLike {
  private plans = new Map<string, ActionPlan>()
  private seq = 0
  private scanProvider?: () => { scanId: string; items: Array<ActionPlanItem & { protected?: boolean; defaultSelected?: boolean }> } | undefined

  /** 由 Cleaner 在构造时注入「最近扫描结果」提供者，避免服务间循环依赖 */
  setScanProvider(provider: () => { scanId: string; items: Array<ActionPlanItem & { protected?: boolean; defaultSelected?: boolean }> } | undefined): void {
    this.scanProvider = provider
  }

  constructor(ctx: Context) {
    super(ctx, 'actionPlan')
  }

  create(input: ActionPlanCreateInput): ActionPlan {
    const now = Date.now()
    this.purgeExpired(now)
    const rawItems: ActionPlanItem[] = input.items?.length
      ? input.items
      : this.resolveFromLastScan(input.itemIds ?? [], input.scanId)
    const seen = new Set<string>()
    const items = rawItems.filter((item) => {
      if (!item || !item.id || item.protected || seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    if (!items.length) throw new Error('没有可用于生成计划的清理项（请先扫描，或仅选择未受保护的项目）')
    const ttl = Math.min(MAX_TTL_MS, Math.max(1_000, Math.trunc(input.ttlMs ?? DEFAULT_TTL_MS)))
    const plan: ActionPlan = {
      id: `p${now.toString(36)}${(++this.seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      sourcePlugin: String(input.sourcePlugin ?? 'ui'),
      items: items.map((item) => ({
        id: item.id,
        taskId: item.taskId,
        title: item.title,
        path: item.path,
        kind: item.kind,
        size: Math.max(0, Math.trunc(item.size || 0)),
        risk: item.risk,
        category: item.category,
        ...(item.protected ? { protected: true } : {}),
      })),
      risk: planRiskOf(items),
      estimatedBytes: items.reduce((sum, item) => sum + Math.max(0, Math.trunc(item.size || 0)), 0),
      createdAt: now,
      expiresAt: now + ttl,
      requiresConfirmation: input.requiresConfirmation !== false,
      status: 'ready',
      ...(input.scanId ? { scanId: input.scanId } : {}),
      dryRun: input.dryRun === true,
      ...(input.summary ? { summary: input.summary } : {}),
    }
    this.plans.set(plan.id, plan)
    this.trim()
    this.emitChanged(plan)
    return plan
  }

  get(id: string): ActionPlan | undefined {
    this.purgeExpired()
    return this.plans.get(id)
  }

  list(): ActionPlan[] {
    this.purgeExpired()
    return [...this.plans.values()].sort((a, b) => b.createdAt - a.createdAt)
  }

  approve(id: string, approvedBy = 'user'): ActionPlan {
    const plan = this.requirePlan(id)
    if (plan.status === 'expired') throw new Error('计划已过期，请重新扫描并生成计划')
    if (plan.status !== 'ready') throw new Error(`计划状态为 ${plan.status}，无法确认`)
    plan.status = 'approved'
    plan.approvedAt = Date.now()
    plan.approvedBy = approvedBy
    this.emitChanged(plan)
    return plan
  }

  cancel(id: string): ActionPlan {
    const plan = this.requirePlan(id)
    if (plan.status === 'executing') throw new Error('计划正在执行，请先取消当前清理')
    if (plan.status !== 'cancelled') {
      plan.status = 'cancelled'
      plan.cancelledAt = Date.now()
      this.emitChanged(plan)
    }
    return plan
  }

  beginExecution(id: string, options: { requireApproval?: boolean } = {}): ActionPlan {
    const plan = this.requirePlan(id)
    if (plan.status === 'expired') throw new Error('计划已过期，请重新扫描并生成计划')
    if (plan.status === 'executing') throw new Error('计划正在执行中，不能重复提交')
    if (plan.status !== 'ready' && plan.status !== 'approved') throw new Error(`计划状态为 ${plan.status}，无法执行`)
    const requireApproval = options.requireApproval !== false && plan.requiresConfirmation
    if (requireApproval && !plan.approvedAt) throw new Error('计划尚未确认（requiresConfirmation=true），请先批准后再执行')
    plan.status = 'executing'
    this.emitChanged(plan)
    return plan
  }

  finishExecution(id: string, result: { sessionId?: string; status: 'completed' | 'failed' | 'cancelled'; error?: string }): ActionPlan | undefined {
    const plan = this.plans.get(id)
    if (!plan) return undefined
    plan.status = result.status
    if (result.sessionId) plan.sessionId = result.sessionId
    if (result.error) plan.error = result.error
    this.emitChanged(plan)
    return plan
  }

  purgeExpired(now = Date.now()): number {
    let count = 0
    for (const plan of this.plans.values()) {
      if (plan.status === 'ready' || plan.status === 'approved') {
        if (plan.expiresAt <= now) {
          plan.status = 'expired'
          this.emitChanged(plan)
          count++
        }
      }
    }
    return count
  }

  private resolveFromLastScan(ids: string[], scanId?: string): ActionPlanItem[] {
    const report = this.scanProvider?.()
    if (!report) throw new Error('尚无扫描结果，无法生成 ActionPlan')
    if (scanId && report.scanId !== scanId) throw new Error('扫描结果已更新，请基于最新扫描重新生成计划')
    const wanted = ids.length ? new Set(ids) : new Set(report.items.filter((item) => item.defaultSelected && !item.protected).map((item) => item.id))
    return report.items.filter((item) => wanted.has(item.id) && !item.protected)
  }

  private requirePlan(id: string): ActionPlan {
    const plan = this.get(id)
    if (!plan) throw new Error(`未知计划：${id}`)
    return plan
  }

  private trim(): void {
    if (this.plans.size <= MAX_PLANS) return
    const finished: ActionPlanStatus[] = ['completed', 'failed', 'cancelled', 'expired']
    const ordered = [...this.plans.values()].sort((a, b) => a.createdAt - b.createdAt)
    for (const plan of ordered) {
      if (this.plans.size <= MAX_PLANS) break
      if (finished.includes(plan.status)) this.plans.delete(plan.id)
    }
  }

  private emitChanged(plan: ActionPlan): void {
    try {
      this.ctx.emit('actionPlan/changed' as any, plan)
    } catch {
      /* 事件订阅者异常不影响计划状态 */
    }
  }
}