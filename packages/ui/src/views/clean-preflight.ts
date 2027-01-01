import type { CleanItem, CleanMode, ScanReport } from '@cordclean/shared'

export interface CleanPreflight {
  requested: number
  actionable: number
  staleSelection: number
  bytes: number
  byRisk: { safe: number; caution: number; risky: number }
  /** 所选项目中带 irreversible 标记的数量（清空回收站、Windows.old 等） */
  irreversible: number
  irreversibleBytes: number
  mode: CleanMode
  modeLabel: string
  recoverability: 'recycle' | 'quarantine' | 'permanent'
  highRiskForcedToQuarantine: boolean
  recycleFallbackToQuarantine: boolean
  scanWarnings: string[]
  requiresExtraAttention: boolean
}

/** UI-only preview. The cleaner remains the authority for execution-time validation and effective mode. */
export function buildCleanPreflight(input: {
  selectedIds: readonly string[]
  currentItems: readonly CleanItem[]
  scan?: ScanReport | null
  configuredMode?: CleanMode
  quarantineEnabled?: boolean
  highRiskQuarantine?: boolean
  recycleFallback?: boolean
}): CleanPreflight {
  const byId = new Map(input.currentItems.map((item) => [item.id, item]))
  const selected = [...new Set(input.selectedIds)]
  const actionableItems = selected.flatMap((id) => {
    const item = byId.get(id)
    return item && !item.protected ? [item] : []
  })
  const configured = input.configuredMode ?? 'recycle'
  const mode: CleanMode = configured === 'quarantine' && input.quarantineEnabled === false ? 'recycle' : configured
  const warnings: string[] = []
  if (!input.scan) warnings.push('当前没有可核对的扫描报告，请重新扫描。')
  else {
    if (input.scan.cancelled) warnings.push('扫描已取消，结果可能不完整。')
    if (input.scan.stats.truncated) warnings.push('扫描结果已截断，未覆盖全部候选项目。')
    if (input.scan.stats.errors > 0) warnings.push(`扫描期间有 ${input.scan.stats.errors} 个错误，部分位置可能未能检查。`)
    if (input.scan.items.length !== input.currentItems.length) warnings.push('当前列表与扫描报告项目数量不一致，请重新扫描核对。')
  }
  const highRiskForcedToQuarantine = input.quarantineEnabled !== false && input.highRiskQuarantine === true && actionableItems.some((item) => item.risk === 'risky')
  const irreversibleItems = actionableItems.filter((item) => item.irreversible === true)
  return {
    requested: selected.length,
    actionable: actionableItems.length,
    staleSelection: selected.length - actionableItems.length,
    bytes: actionableItems.reduce((sum, item) => sum + Math.max(0, item.size || 0), 0),
    byRisk: {
      safe: actionableItems.filter((item) => item.risk === 'safe').length,
      caution: actionableItems.filter((item) => item.risk === 'caution').length,
      risky: actionableItems.filter((item) => item.risk === 'risky').length,
    },
    irreversible: irreversibleItems.length,
    irreversibleBytes: irreversibleItems.reduce((sum, item) => sum + Math.max(0, item.size || 0), 0),
    mode,
    modeLabel: mode === 'recycle' ? 'Windows 回收站' : mode === 'quarantine' ? 'CordClean 隔离区' : '永久删除',
    recoverability: mode === 'recycle' ? 'recycle' : mode === 'quarantine' ? 'quarantine' : 'permanent',
    highRiskForcedToQuarantine,
    recycleFallbackToQuarantine: input.quarantineEnabled !== false && input.recycleFallback === true,
    scanWarnings: warnings,
    requiresExtraAttention: mode === 'delete' || irreversibleItems.length > 0 || actionableItems.some((item) => item.risk === 'risky') || warnings.length > 0 || selected.length !== actionableItems.length,
  }
}

export interface MaintenancePlanPreview {
  readOnly: true
  operations: number
  bytes: number
  taskCount: number
  itemKinds: { file: number; directory: number; registry: number; other: number }
  mode: CleanMode
  modeLabel: string
  recoverability: 'recycle' | 'quarantine' | 'permanent'
  recoverabilityLabel: string
  irreversible: boolean
  irreversibleItems: number
  risk: { safe: number; caution: number; risky: number }
  extraConfirmation: string[]
  requiresExtraAttention: boolean
}

/**
 * v0.24.0：清理页“维护计划预览”（UI-only 只读摘要）。
 * 从当前勾选、扫描结果与预检口径派生：操作数/项目构成/预计释放/可恢复性/风险/额外确认；
 * 不执行任何清理、不改变选择，也不替代执行时内核校验与最终清理报告。
 */
export function buildMaintenancePlanPreview(input: {
  preflight: CleanPreflight
  currentItems: readonly CleanItem[]
  selectedIds: readonly string[]
  dryRun?: boolean
  taskCount?: number
}): MaintenancePlanPreview {
  const byId = new Map(input.currentItems.map((item) => [item.id, item]))
  const actionableItems = [...new Set(input.selectedIds)].flatMap((id) => {
    const item = byId.get(id)
    return item && !item.protected ? [item] : []
  })
  const kinds = { file: 0, directory: 0, registry: 0, other: 0 }
  for (const item of actionableItems) {
    if (item.kind === 'file') kinds.file++
    else if (item.kind === 'directory') kinds.directory++
    else if (item.kind === 'registry') kinds.registry++
    else kinds.other++
  }
  const recoverabilityLabel =
    input.preflight.recoverability === 'recycle'
      ? '可恢复：Windows 回收站（空间不会立即释放）'
      : input.preflight.recoverability === 'quarantine'
        ? '可恢复：CordClean 隔离区'
        : '不可恢复：永久删除（通常无法恢复）'
  const extraConfirmation: string[] = []
  if (input.dryRun === true) extraConfirmation.push('当前为“仅预演”：只统计将释放空间，不删除或移动任何文件。')
  if (input.preflight.recoverability === 'permanent' && actionableItems.length > 0) extraConfirmation.push('永久删除：所选普通项目通常不可恢复。')
  if (input.preflight.irreversible > 0) extraConfirmation.push(`${input.preflight.irreversible} 项不可恢复操作（如清空回收站/Windows.old），必须单独确认并二次勾选。`)
  if (input.preflight.byRisk.risky > 0) extraConfirmation.push(`${input.preflight.byRisk.risky} 项高风险，请逐项核对说明并确认。`)
  if (input.preflight.highRiskForcedToQuarantine) extraConfirmation.push('高风险项目另受强制隔离策略处理，不一定采用默认处理方式。')
  if (input.preflight.recycleFallbackToQuarantine && input.preflight.mode === 'recycle') extraConfirmation.push('若回收站不可用，系统可能按设置回退到隔离区。')
  if (input.preflight.byRisk.caution > 0) extraConfirmation.push(`${input.preflight.byRisk.caution} 项谨慎内容，建议逐项查看说明后再清理。`)
  if (input.preflight.staleSelection > 0) extraConfirmation.push(`${input.preflight.staleSelection} 项选择已失效，确认时将阻止执行。`)
  for (const warning of input.preflight.scanWarnings) extraConfirmation.push(warning)
  return {
    readOnly: true,
    operations: input.preflight.actionable,
    bytes: input.preflight.bytes,
    taskCount: input.taskCount ?? 0,
    itemKinds: kinds,
    mode: input.preflight.mode,
    modeLabel: input.preflight.modeLabel,
    recoverability: input.preflight.recoverability,
    recoverabilityLabel,
    irreversible: input.preflight.recoverability === 'permanent',
    irreversibleItems: input.preflight.irreversible,
    risk: { ...input.preflight.byRisk },
    extraConfirmation,
    requiresExtraAttention: extraConfirmation.length > 0,
  }
}
