/**
 * ActionPlan（统一计划/审批对象）。
 *
 * 清理流程中的唯一「可执行意图」载体：
 *   Scan → Plan Builder → User Approval → Execution Broker → Audit
 *
 * 约束：
 * - 计划只保存「项 id + 元数据摘要」，执行时仍由 Cleaner 从最近扫描结果解析真实项；
 * - 计划有过期时间（默认 10 分钟），过期后必须重新扫描/重建；
 * - 删除类计划默认需要用户确认（approvedAt）；执行前由 Cleaner 校验并原子消费。
 */
import type { CategoryId, ItemKind, RiskLevel } from './index.ts'

export type ActionPlanStatus = 'draft' | 'ready' | 'approved' | 'executing' | 'completed' | 'failed' | 'cancelled' | 'expired'

export type ActionPlanRisk = 'safe' | 'caution' | 'high'

export interface ActionPlanItem {
  id: string
  taskId: string
  title: string
  path: string
  kind: ItemKind
  size: number
  risk: RiskLevel
  category: CategoryId
  protected?: boolean
}

export interface ActionPlan {
  id: string
  /** 来源插件/调用方（UI 手工操作记为 'ui'，MCP 记为 'mcp'，调度任务记为 'scheduler'） */
  sourcePlugin: string
  items: ActionPlanItem[]
  risk: ActionPlanRisk
  estimatedBytes: number
  createdAt: number
  expiresAt: number
  requiresConfirmation: boolean
  status: ActionPlanStatus
  scanId?: string
  dryRun: boolean
  /** 确认人与确认时间 */
  approvedAt?: number
  approvedBy?: string
  /** 执行结束后关联的清理会话 */
  sessionId?: string
  cancelledAt?: number
  error?: string
  summary?: string
}

export interface ActionPlanCreateInput {
  sourcePlugin?: string
  scanId?: string
  /** 要纳入计划的扫描项 id */
  itemIds: string[]
  /** 可选：扫描项快照（由调用方从最近扫描结果中筛选后传入） */
  items?: ActionPlanItem[]
  dryRun?: boolean
  /** 计划有效期（毫秒），默认 10 分钟；上限 1 小时 */
  ttlMs?: number
  /** 是否必须显式确认（默认 true） */
  requiresConfirmation?: boolean
  summary?: string
}

export interface ActionPlanCleanOptions {
  planId: string
  /** 执行时是否要求计划已确认（删除执行必须为 true） */
  requireApproval?: boolean
}

export interface ActionPlanLike {
  create(input: ActionPlanCreateInput): ActionPlan
  /** 由 Cleaner 注入最近扫描结果提供者（内部使用） */
  setScanProvider?(provider: () => { scanId: string; items: Array<ActionPlanItem & { protected?: boolean; defaultSelected?: boolean }> } | undefined): void
  get(id: string): ActionPlan | undefined
  list(): ActionPlan[]
  approve(id: string, approvedBy?: string): ActionPlan
  cancel(id: string): ActionPlan
  /** 把计划置为执行中；校验状态/过期/确认要求，并返回最新计划对象 */
  beginExecution(id: string, options?: { requireApproval?: boolean }): ActionPlan
  finishExecution(id: string, result: { sessionId?: string; status: 'completed' | 'failed' | 'cancelled'; error?: string }): ActionPlan | undefined
  /** 清理过期计划（惰性调用即可） */
  purgeExpired(now?: number): number
}

export function planRiskOf(items: Array<{ risk: RiskLevel }>): ActionPlanRisk {
  if (items.some((item) => item.risk === 'risky')) return 'high'
  if (items.some((item) => item.risk === 'caution')) return 'caution'
  return 'safe'
}