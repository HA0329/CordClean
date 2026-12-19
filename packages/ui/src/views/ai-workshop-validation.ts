import type { ValidationStatus } from './ai-workshop-view-model.ts'

/** 安装前校验摘要与危险 API 静态提示（从 ai-workshop-view-model.ts 拆出）。 */
const MAX_RISK_SCAN_CHARS = 1_000_000

/* 校验摘要（安装前）                                                  */
/* ------------------------------------------------------------------ */

export type ValidationGateId = 'client' | 'manifest' | 'files' | 'entry' | 'dependencies' | 'other'

export interface ValidationGate {
  id: ValidationGateId
  label: string
  ok: boolean
  errors: string[]
}

export type RiskyApiLevel = 'danger' | 'warn'

export interface RiskyApiHit {
  id: string
  label: string
  level: RiskyApiLevel
  hint: string
}

export interface ValidationSummary {
  status: ValidationStatus
  headline: string
  gates: ValidationGate[]
  errors: string[]
  warnings: string[]
  warningCount: number
  failedGates: number
  risky: RiskyApiHit[]
}

/** 错误归类顺序：先匹配更具体的，再匹配通用的 */
const VALIDATION_GATE_DEFS: ReadonlyArray<{ id: Exclude<ValidationGateId, 'other'>; label: string; test: RegExp }> = [
  { id: 'client', label: '客户端页面 / bridge', test: /客户端|client|bridge/i },
  { id: 'manifest', label: '清单结构', test: /清单|manifest/i },
  { id: 'files', label: '文件与路径', test: /文件|路径|plugin\.json|体积/i },
  { id: 'entry', label: '入口源码契约', test: /入口源码|代码|apply|inject|import|语法/i },
  { id: 'dependencies', label: '依赖声明', test: /依赖/i },
]

const RISK_RULES: ReadonlyArray<{ id: string; level: RiskyApiLevel; label: string; hint: string; test: RegExp }> = [
  {
    id: 'child-process',
    level: 'danger',
    label: '子进程 / shell',
    hint: '静态校验会拦截；需要执行命令时应改为调用内核服务。',
    test: /child_process|\b(execSync|spawnSync)\b|\bspawn\s*\(|\bexec\s*\(/,
  },
  {
    id: 'process-exit',
    level: 'danger',
    label: 'process.exit',
    hint: '插件不能结束宿主进程，请改为向 ctx 报告错误。',
    test: /\bprocess\.exit\b/,
  },
  {
    id: 'direct-delete',
    level: 'danger',
    label: '直接删除文件',
    hint: '删除必须交给内核（可恢复），禁止在插件里直接 unlink/rm。',
    test: /\.(?:unlink|unlinkSync|rm|rmSync|rmdir|rmdirSync)\s*\(/,
  },
  {
    id: 'network',
    level: 'danger',
    label: '网络请求',
    hint: '插件内禁止发起网络请求；外发由内核统一管理。',
    test: /(?:\bfetch\s*\(|\baxios\b|\bXMLHttpRequest\b|from\s+['"]node:https?['"]|from\s+['"]https?['"])/,
  },
  {
    id: 'process-env',
    level: 'warn',
    label: 'process.env',
    hint: '建议用 ctx.system.env.get(...) 读取环境变量，便于统一审计。',
    test: /\bprocess\.env\b/,
  },
]

/**
 * 扫描草稿源码里的危险/敏感 API 命中。
 * 只做静态文本提示，真正的拦截由宿主静态校验负责；命中项在安装前让用户看清楚。
 */
export function scanRiskyApis(sources: string | readonly string[]): RiskyApiHit[] {
  const text = (Array.isArray(sources) ? sources.join('\n') : String(sources ?? '')).slice(0, MAX_RISK_SCAN_CHARS)
  if (!text.trim()) return []
  const hits: RiskyApiHit[] = []
  for (const rule of RISK_RULES) {
    if (rule.test.test(text)) {
      hits.push({ id: rule.id, level: rule.level, label: rule.label, hint: rule.hint })
    }
  }
  return hits
}

function truncateError(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  return normalized.length > 400 ? normalized.slice(0, 400) + '…' : normalized
}

export interface ValidationSummaryInput {
  validation?: { ok: boolean; errors?: readonly string[]; warnings?: readonly string[] } | null
  validating?: boolean
  risky?: readonly RiskyApiHit[]
}

/**
 * 安装前校验摘要：把一条条错误归到「清单 / 文件 / 入口 / client / 依赖」闸门，
 * 让用户一眼看到哪一关没过；危险 API 命中和 warnings 单独展示。
 */
export function summarizeValidation(input: ValidationSummaryInput): ValidationSummary {
  const validation = input.validation ?? null
  const errors = (validation?.errors ?? []).map((item) => truncateError(String(item ?? ''))).filter(Boolean)
  const warnings = (validation?.warnings ?? []).map((item) => truncateError(String(item ?? ''))).filter(Boolean)
  const risky = [...(input.risky ?? [])]
  const grouped = new Map<ValidationGateId, string[]>()
  for (const definition of VALIDATION_GATE_DEFS) grouped.set(definition.id, [])
  const other: string[] = []
  for (const error of errors) {
    const matched = VALIDATION_GATE_DEFS.find((definition) => definition.test.test(error))
    if (matched) grouped.get(matched.id)!.push(error)
    else other.push(error)
  }
  const gates: ValidationGate[] = VALIDATION_GATE_DEFS.map((definition) => {
    const gateErrors = grouped.get(definition.id)!
    return { id: definition.id, label: definition.label, ok: gateErrors.length === 0, errors: gateErrors }
  })
  if (other.length) gates.push({ id: 'other', label: '其它问题', ok: false, errors: other })
  const status: ValidationStatus = validation
    ? validation.ok
      ? 'passed'
      : 'failed'
    : input.validating
      ? 'pending'
      : 'idle'
  const failedGates = gates.filter((gate) => !gate.ok).length
  let headline: string
  if (status === 'idle') {
    headline = '尚未校验：生成草稿或修改代码/清单后会自动校验'
  } else if (status === 'pending') {
    headline = '正在重新校验清单、代码与静态契约…'
  } else if (status === 'passed') {
    headline =
      warnings.length > 0
        ? `校验通过：${gates.length} 项闸门全部通过，另有 ${warnings.length} 条提示`
        : `校验通过：${gates.length} 项闸门全部通过`
  } else {
    headline = `校验未通过：${failedGates} 项闸门有问题（${errors.length} 个错误）`
  }
  return {
    status,
    headline,
    gates,
    errors,
    warnings,
    warningCount: warnings.length,
    failedGates,
    risky,
  }
}


