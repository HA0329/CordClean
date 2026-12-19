import type { AiSuggestion, RiskLevel } from '@cordclean/shared'

/** AI 响应解析、脱敏、规则评估与上下文预算（从 service.ts 拆出，纯函数可单测）。 */

/** 从模型输出中提取 JSON（容忍代码块围栏与前后缀文字） */
export function extractJsonObject(text: string): any {
  const trimmed = (text ?? '').trim()
  if (!trimmed) throw new Error('模型返回内容为空')
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed)
  const candidate = (fenced ? fenced[1] : trimmed).trim()
  try {
    return JSON.parse(candidate)
  } catch {
    /* 继续用括号扫描兜底 */
  }
  const start = candidate.indexOf('{')
  if (start < 0) throw new Error('模型输出中没有 JSON 对象')
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        try {
          return JSON.parse(candidate.slice(start, i + 1))
        } catch {
          break
        }
      }
    }
  }
  throw new Error('模型输出不是合法 JSON')
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

function normalizeRisk(value: unknown): RiskLevel {
  return value === 'safe' || value === 'caution' || value === 'risky' ? value : 'caution'
}

/** 清理模型回显文本中的凭据与本地绝对路径，避免意外回显进入用户可见分析结果。 */
export function sanitizeAiDisplayText(value: unknown, maxLength: number): string {
  const limit = Math.max(0, Math.min(20_000, Math.floor(Number(maxLength) || 0)))
  return String(value ?? '')
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/=-]{6,}/gi, 'Bearer <已隐藏>')
    .replace(/\b(?:sk|rk|pk)-[A-Za-z0-9_-]{8,}\b/gi, '<已隐藏凭据>')
    .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|secret)[\"'\s:=]+)[^\s\"',;，；]+/gi, '$1<已隐藏>')
    .replace(/([?&](?:api[_-]?key|key|token|access_token)=)[^&\s]+/gi, '$1<已隐藏>')
    .replace(/(?:[A-Za-z]:\\|\\\\)[^\"'<>\r\n,，。；;]+/g, '<本地路径>')
    .replace(/\/(?:home|Users)\/[^\"'<>\r\n,，。；;]+/g, '<本地路径>')
    .slice(0, limit)
}

/** 把模型输出规范化为 AiSuggestion[]（任何字段异常都不抛错） */
export function normalizeSuggestions(raw: unknown): AiSuggestion[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 6).map((item: any, index: number) => ({
    id: `ai-${Date.now().toString(36)}-${index}`,
    title: sanitizeAiDisplayText(item?.title ?? '清理建议', 40),
    reason: sanitizeAiDisplayText(item?.reason ?? '', 400),
    taskId: typeof item?.taskId === 'string' && item.taskId ? sanitizeAiDisplayText(item.taskId, 100) : undefined,
    targets: Array.isArray(item?.targets)
      ? item.targets.slice(0, 6).map((target: unknown) => sanitizeAiDisplayText(target, 60)).filter((target: string) => target && target !== '<本地路径>')
      : [],
    estimatedBytes: Math.trunc(clampNumber(item?.estimatedBytes, 0, Number.MAX_SAFE_INTEGER, 0)),
    confidence: clampNumber(item?.confidence, 0, 1, 0.5),
    risk: normalizeRisk(item?.risk),
  }))
}

/**
 * 只保留真实存在的任务 id。
 *
 * 模型偶尔会虚构 taskId（例如把任务名当 id）：界面会显示「关联任务：xxx」，
 * 用户按这个 id 去找任务会找不到。这里把虚构值降级为「未关联」，建议本身保留。
 */
export function sanitizeSuggestionTasks(
  suggestions: readonly AiSuggestion[],
  knownTaskIds: Iterable<string>,
): AiSuggestion[] {
  const known = new Set(knownTaskIds)
  return suggestions.map((item) =>
    item.taskId && !known.has(item.taskId) ? { ...item, taskId: undefined } : item,
  )
}

export interface RuleEvalInput {
  ruleId: string
  name: string
  category: string
  risk: RiskLevel
  count: number
  bytes: number
}

export interface RuleEvalResult {
  suggest: boolean
  risk: RiskLevel
  reason: string
}

/**
 * 将 AI 评估映射为宿主评估结果。
 * 模型漏项、受保护候选或非 safe 规则一律不建议默认清理；
 * 不允许把「模型没回答」解释成「沿用启发式并默认勾选」。
 */
export function toAiEvaluatorResult(
  input: { risk: RiskLevel; protected?: boolean },
  result?: RuleEvalResult,
): RuleEvalResult {
  if (input.protected) {
    return { suggest: false, risk: input.risk, reason: '位于受保护范围，AI 不得建议默认清理' }
  }
  if (!result) {
    return { suggest: false, risk: input.risk, reason: 'AI 未给出该规则的结论，已关闭默认建议' }
  }
  const rank: Record<RiskLevel, number> = { safe: 0, caution: 1, risky: 2 }
  const risk = rank[result.risk] < rank[input.risk] ? input.risk : result.risk
  return {
    suggest: result.suggest === true && input.risk === 'safe' && risk === 'safe',
    risk,
    reason: result.reason,
  }
}

/**
 * AI 只能收紧规则风险，不能降低规则作者声明的风险等级。
 * 未知/重复/缺失的模型结论一律不产生默认清理建议。
 */
export function normalizeRuleEvalResults(
  inputs: readonly RuleEvalInput[],
  raw: unknown,
): Map<string, RuleEvalResult> {
  const expected = new Map(inputs.map((item) => [item.ruleId, item]))
  const rows = Array.isArray((raw as any)?.items) ? (raw as any).items : []
  const grouped = new Map<string, any[]>()
  for (const row of rows) {
    const id = typeof row?.ruleId === 'string' ? row.ruleId : ''
    if (!expected.has(id)) continue
    const bucket = grouped.get(id) ?? []
    bucket.push(row)
    grouped.set(id, bucket)
  }

  const rank: Record<RiskLevel, number> = { safe: 0, caution: 1, risky: 2 }
  const result = new Map<string, RuleEvalResult>()
  for (const [id, input] of expected) {
    const matches = grouped.get(id) ?? []
    if (matches.length !== 1) {
      result.set(id, {
        suggest: false,
        risk: input.risk,
        reason: matches.length ? 'AI 返回重复结论，已拒绝默认建议' : 'AI 未返回结论，已保留原始规则风险',
      })
      continue
    }
    const row = matches[0]
    const proposed: RiskLevel = row.risk === 'safe' || row.risk === 'caution' || row.risk === 'risky'
      ? row.risk
      : 'caution'
    const risk = rank[proposed] < rank[input.risk] ? input.risk : proposed
    result.set(id, {
      suggest: row.suggest === true && input.risk === 'safe' && risk === 'safe',
      risk,
      reason: String(row.reason ?? '').slice(0, 120) || 'AI 未提供充分理由',
    })
  }
  return result
}

/**
 * 保守的本地 token 估算：ASCII 文本按约 3.5 字符/token，CJK 字符按 1.5 token/字。
 * 这不是厂商 tokenizer，但比把中文也按 3.5 字符折算更不容易低估上下文。
 */
export function estimateTokens(text: string): number {
  const value = String(text ?? '')
  if (!value) return 0
  const cjk = value.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g)?.length ?? 0
  const other = value.length - cjk
  return Math.ceil(cjk * 1.5 + other / 3.5)
}

export interface AiContextBudgetResult {
  text: string
  usedProviderIds: string[]
  estimatedTokens: number
  omittedLines: number
}

/** 在固定提示词之外按采集器顺序填充可选上下文；超预算时只裁剪补充上下文，不动安全约束和候选白名单。 */
export function fitContextSectionsToBudget(
  sections: readonly { id: string; title: string; lines: string[] }[],
  fixedPrompt: string,
  maxPromptTokens: number,
): AiContextBudgetResult {
  const budget = Math.max(0, Math.floor(maxPromptTokens))
  const fixedTokens = estimateTokens(fixedPrompt)
  const intro = '\n\n补充上下文（脱敏摘要；已按模型上下文预算裁剪）：\n'
  let remaining = Math.max(0, budget - fixedTokens - estimateTokens(intro))
  const included: string[] = []
  const output: string[] = []
  let omittedLines = 0

  for (const section of sections) {
    const heading = `【${String(section.title ?? section.id).slice(0, 80)}】`
    const accepted: string[] = []
    const headingCost = estimateTokens((output.length ? '\n\n' : '') + heading + '\n')
    if (remaining <= headingCost) {
      omittedLines += section.lines.length
      continue
    }
    remaining -= headingCost
    for (const rawLine of section.lines.slice(0, 40)) {
      // 不在单行内做 500 字符硬截断：预算本身就是上限，硬截断会让“按用户预算
      // 使用长上下文”失效。超预算的行会在下面整行跳过，不会超出 maxPromptTokens。
      const line = String(rawLine ?? '').trim()
      if (!line) continue
      const cost = estimateTokens(line + '\n')
      if (cost <= remaining) {
        accepted.push(line)
        remaining -= cost
        continue
      }
      omittedLines++
    }
    omittedLines += Math.max(0, section.lines.length - 40)
    if (accepted.length) {
      included.push(section.id)
      output.push(heading + '\n' + accepted.join('\n'))
    }
  }
  const text = output.length ? intro + output.join('\n\n') : ''
  return { text, usedProviderIds: included, estimatedTokens: estimateTokens(fixedPrompt + text), omittedLines }
}


