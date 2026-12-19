/**
 * AI 工坊运行时测试报告 → 定点修复提示（纯函数，可单测）。
 *
 * 运行时错误只作为「诊断证据」进入 repair-file 的 errors/context；最终仍由模型生成候选内容，
 * 经 Diff 预览并由用户确认后才应用。这里不自动修改文件，也不把运行时测试报告当作安全认证。
 */
import type { WorkshopRuntimeTestReport } from '@cordclean/shared'

export const RUNTIME_REPAIR_FALLBACK_ERROR = '请检查该文件与 Cordis v2 插件契约的一致性，并修复当前文件中可确认的问题。'

export interface RuntimeRepairIssueInput {
  file?: string
  step: string
  message: string
}

/** 汇总当前文件的静态校验错误 + 运行时报告问题，用于 repair-file 的 errors（每个 ≤500 字、最多 30 条）。 */
export function collectRuntimeRepairErrors(input: {
  filePath: string
  validationErrors?: ReadonlyArray<string>
  report?: WorkshopRuntimeTestReport | null
  issue?: RuntimeRepairIssueInput
}): string[] {
  const filePath = String(input.filePath ?? '')
  const errors: string[] = []
  for (const item of input.validationErrors ?? []) {
    if (item.includes(filePath) || item.includes('语法错误') || item.includes('入口源码')) errors.push(item)
  }
  const runtimeIssues = (input.report?.issues ?? []).filter((item) => item.file === filePath)
  for (const item of runtimeIssues) errors.push(`运行时测试（${item.step}）：${item.message}`)
  if (input.issue && !runtimeIssues.some((item) => item.message === input.issue!.message)) {
    errors.push(`运行时测试（${input.issue.step}）：${input.issue.message}`)
  }
  const unique = [...new Set(errors)].slice(0, 30).map((item) => item.slice(0, 500))
  return unique.length ? unique : [RUNTIME_REPAIR_FALLBACK_ERROR]
}

/** 把运行时报告摘要（失败步骤 + 脱敏日志摘录）追加到修复上下文；总长度 ≤12000。 */
export function buildRuntimeRepairContext(baseContext: string, report?: WorkshopRuntimeTestReport | null): string {
  if (!report) return baseContext.slice(0, 12_000)
  const steps = report.steps
    .filter((item) => item.status === 'failed' || item.status === 'warning')
    .map((item) => `${item.label}(${item.status}): ${item.detail ?? ''}`)
    .join('；') || '无'
  const runtimeContext = `\n运行时测试器报告（临时环境 smoke test，不是安全认证）：${report.headline}；失败/警告步骤：${steps}；日志摘录：${report.logs.slice(0, 8).join(' | ')}`
  return (baseContext + runtimeContext).slice(0, 12_000)
}
