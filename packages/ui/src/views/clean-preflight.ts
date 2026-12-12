import type { CleanItem, CleanMode, ScanReport } from '@cordclean/shared'

export interface CleanPreflight {
  requested: number
  actionable: number
  staleSelection: number
  bytes: number
  byRisk: { safe: number; caution: number; risky: number }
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
    mode,
    modeLabel: mode === 'recycle' ? 'Windows 回收站' : mode === 'quarantine' ? 'CordClean 隔离区' : '永久删除',
    recoverability: mode === 'recycle' ? 'recycle' : mode === 'quarantine' ? 'quarantine' : 'permanent',
    highRiskForcedToQuarantine,
    recycleFallbackToQuarantine: input.quarantineEnabled !== false && input.recycleFallback === true,
    scanWarnings: warnings,
    requiresExtraAttention: mode === 'delete' || actionableItems.some((item) => item.risk === 'risky') || warnings.length > 0 || selected.length !== actionableItems.length,
  }
}
