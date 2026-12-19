/**
 * AI 插件工坊展示模型（纯函数，可单测）。
 *
 * 工坊页面天然没有固定操作顺序：用户可能先点生成、后去配置接口；可能生成一半
 * 离开页面再回来；也可能生成成功后过几小时才回来安装。因此这里把「可操作的判断」
 * 从模板里抽出来，独立测试：
 *
 * - 准备状态：插件未启用 / 未配置 Key / 没有模型时给明确原因与一键入口；
 * - 生成阶段：把宿主推送的 phase 映射成阶段条，未知 phase 不崩；
 * - 失败归因：截断 / JSON 非法 / 校验失败 / 凭据 / 超时 / 网络分别提示；
 * - 草稿历史：本地持久化 + 容错解析（坏 JSON、超长内容、无效字段一律安全丢弃）；
 * - 校验摘要：安装前把错误按闸门归类，并标出危险 API 命中；
 * - 按钮门禁：不可用时给出可读原因，而不是静默失败。
 *
 * 本模块不触碰 DOM / localStorage / 网络，只做数据变换。
 */
import type { AiErrorCodeName, AiPluginDraft, AiPluginFile, PluginManifest } from '@cordclean/shared'
import { aiErrorCodeOfRaw, stripAiErrorCodePrefix } from '../ai-error-codes.ts'
import { MAX_DRAFT_FILE_CHARS, MAX_DRAFT_FILES, asRecord, isRecord, normalizeRequirement, rawErrorMessage, sanitizeErrorMessage, shortText, stableHash } from './ai-workshop-common.ts'
import { buildLineDiff } from './ai-workshop-history.ts'


/* ------------------------------------------------------------------ */
/* 生成阶段                                                            */
/* ------------------------------------------------------------------ */

export type WorkshopStageId = 'understand' | 'generate' | 'validate' | 'done'
export type WorkshopStageState = 'done' | 'active' | 'todo'

export interface WorkshopStage {
  id: WorkshopStageId
  label: string
  state: WorkshopStageState
}

export interface WorkshopGenerationView {
  stages: WorkshopStage[]
  /** 当前阶段下标（0-3）；未开始为 -1 */
  activeIndex: number
  headline: string
  detail: string
  /** 阶段式粗粒度进度（0/15/55/85/100），不是真实 token 百分比 */
  percent: number
  textLength: number
  toolCalls: number
  elapsedSeconds: number
  finished: boolean
}

const STAGE_IDS: readonly WorkshopStageId[] = ['understand', 'generate', 'validate', 'done']
const STAGE_LABELS: readonly string[] = ['理解需求', '生成清单与代码', '解析与静态校验', '完成']
const STAGE_PERCENTS: readonly number[] = [15, 55, 85, 100]

export interface GenerationStageInput {
  busy: boolean
  /** 宿主推送的 phase（planning/planned/request/streaming/received/validating/retry/done），未知值按耗时兜底 */
  phase?: string | null
  textLength?: number
  toolCalls?: number
  elapsedSeconds?: number
}

/**
 * 生成阶段视图：
 * - 有宿主 phase 时以 phase 为准（真实状态），不再靠耗时瞎猜；
 * - phase 未知/缺失时退回「按耗时估算」，保证旧宿主也能显示；
 * - 超过 75 秒附加「可放弃后重试」的提示，不让用户对着转圈干等。
 */
export function generationStageView(input: GenerationStageInput): WorkshopGenerationView {
  const elapsedSeconds = Math.max(0, Math.floor(Number(input.elapsedSeconds) || 0))
  const textLength = Math.max(0, Math.floor(Number(input.textLength) || 0))
  const toolCalls = Math.max(0, Math.floor(Number(input.toolCalls) || 0))
  const base = {
    stages: STAGE_IDS.map((id, index) => ({
      id,
      label: `${index + 1} ${STAGE_LABELS[index]}`,
      state: 'todo' as WorkshopStageState,
    })),
    activeIndex: -1,
    headline: '尚未开始生成',
    detail: '',
    percent: 0,
    textLength,
    toolCalls,
    elapsedSeconds,
    finished: false,
  }
  if (!input.busy) return base

  const phase = typeof input.phase === 'string' ? input.phase : ''
  let index = -1
  let headline = ''
  let detail = ''
  if (phase === 'planning') {
    index = 0
    headline = '正在分析需求并制定插件工程计划…'
    detail = '先确定插件类型、宿主服务、文件结构、权限边界与测试计划。'
  } else if (phase === 'planned') {
    index = 0
    headline = '工程计划已通过结构校验，准备生成代码…'
  } else if (phase === 'request') {
    index = 1
    headline = '工程计划已确认，正在请求模型生成插件…'
  } else if (phase === 'streaming') {
    index = 1
    headline = `模型流式输出中：已接收 ${textLength.toLocaleString('zh-CN')} 字符 · ${toolCalls} 个工具调用`
  } else if (phase === 'received') {
    index = 2
    headline = '模型已返回，正在解析插件包…'
  } else if (phase === 'validating') {
    index = 2
    headline = '正在静态校验清单、代码与 bridge 契约…'
  } else if (phase === 'retry') {
    index = 1
    headline = '上一次生成未通过，正在重新生成…'
  } else if (phase === 'done') {
    index = 3
    headline = '生成与校验完成'
  } else {
    // 未知 phase：兼容旧宿主，按耗时估算（不因未知值崩溃或停在 0%）
    if (elapsedSeconds < 5) {
      index = 0
      headline = '正在连接模型并理解需求…'
    } else if (elapsedSeconds < 45) {
      index = 1
      headline = '正在生成插件入口与清单…'
    } else {
      index = 2
      headline = '正在解析并校验插件包…'
    }
  }

  if (index < 3 && elapsedSeconds >= 75) {
    headline += '（已等待较久，可放弃本次生成后重试）'
    detail = '多文件/客户端页面通常需要 20~90 秒；超时可以到接口设置里调大超时时间。'
  } else if (index === 1 && textLength > 0) {
    detail = '已收到的片段会持续累积；完成后自动做静态契约、语法与清单校验。'
  }

  return {
    ...base,
    activeIndex: index,
    headline,
    detail,
    percent: STAGE_PERCENTS[Math.min(index, 3)] ?? 0,
    stages: base.stages.map((stage, stageIndex) => ({
      ...stage,
      state: index === 3 || index > stageIndex ? 'done' : index === stageIndex ? 'active' : 'todo',
    })),
    finished: index === 3,
  }
}

/* ------------------------------------------------------------------ */
/* 生成失败归因                                                        */
/* ------------------------------------------------------------------ */

export type WorkshopFailureKind =
  | 'cancelled'
  | 'truncated'
  | 'invalid-json'
  | 'validation'
  | 'empty-output'
  | 'auth'
  | 'plugin-disabled'
  | 'model'
  | 'timeout'
  | 'network'
  | 'unknown'

export type WorkshopFailureAction = 'retry' | 'settings' | 'enable' | 'plugins' | 'refresh'

export interface WorkshopFailure {
  kind: WorkshopFailureKind
  title: string
  /** 已脱敏的原始信息（可能为空） */
  detail: string
  hint: string
  retryable: boolean
  actions: WorkshopFailureAction[]
}

const FAILURE_RULES: ReadonlyArray<{ kind: WorkshopFailureKind; test: RegExp }> = [
  { kind: 'plugin-disabled', test: /插件未启用|未启用.{0,6}插件|请先启用|在插件页启用|版本过旧/ },
  { kind: 'truncated', test: /截断|输出过长|输出达到.{0,8}(上限|token)|max.?tokens?|finish_reason|length/i },
  { kind: 'invalid-json', test: /json|不是合法|格式错误|无法解析|解析失败/i },
  { kind: 'validation', test: /校验|未通过|静态契约|语法错误|syntax|禁止使用|缺少\s*(apply|name|inject)/i },
  { kind: 'empty-output', test: /没有返回|未返回|为空|空输出|no content/i },
  { kind: 'timeout', test: /超时|timeout|timed out|etimedout/i },
  { kind: 'network', test: /网络|连接|断开|econn|enotfound|fetch failed|socket|proxy|代理/i },
  { kind: 'auth', test: /api.?key|401|403|认证|鉴权|凭据|权限不足|未配置/i },
  { kind: 'model', test: /模型|model/i },
]

interface FailureTemplate {
  title: string
  hint: string
  retryable: boolean
  actions: WorkshopFailureAction[]
}

const FAILURE_TEMPLATES: Record<WorkshopFailureKind, FailureTemplate> = {
  cancelled: {
    title: '已放弃本次生成',
    hint: '当前草稿保持不变；可以调整需求后重试。',
    retryable: true,
    actions: ['retry'],
  },
  truncated: {
    title: '模型输出被截断',
    hint: '输出达到 token 上限。可打开接口设置调大「最大输出 token」，或把需求拆小后重试。',
    retryable: true,
    actions: ['retry', 'settings'],
  },
  'invalid-json': {
    title: '模型返回的内容无法解析',
    hint: '模型返回的不是合法的插件包结构/JSON。重试通常可恢复；也可在设置里把 JSON 输出改为「on」或更换模型。',
    retryable: true,
    actions: ['retry', 'settings'],
  },
  validation: {
    title: '生成的代码未通过静态校验',
    hint: '生成的代码违反插件静态契约（如缺少 apply/name、inject 未声明、使用禁止 API）。重试会重新生成；也可在审阅区手动修正后重新校验。',
    retryable: true,
    actions: ['retry', 'settings'],
  },
  'empty-output': {
    title: '模型没有返回有效代码',
    hint: '请补充更明确的入口文件/页面要求后重试，例如说明「入口 index.mjs，需要 client/index.html」。',
    retryable: true,
    actions: ['retry'],
  },
  auth: {
    title: '工坊 API 凭据不可用',
    hint: 'Key 可能无效或已过期。打开接口设置检查 Key / baseUrl / 接口形态，或设置环境变量 DEEPSEEK_API_KEY。',
    retryable: false,
    actions: ['settings', 'enable'],
  },
  'plugin-disabled': {
    title: '「AI 插件工坊」插件未启用',
    hint: '工坊是独立插件，启用后才会注册生成服务；启用后可直接重试。',
    retryable: false,
    actions: ['enable', 'plugins', 'refresh'],
  },
  model: {
    title: '模型不可用',
    hint: '当前模型名称不被接口支持或模型已下线。打开接口设置重新拉取模型列表后选择可用模型。',
    retryable: true,
    actions: ['settings', 'retry'],
  },
  timeout: {
    title: '请求超时',
    hint: '请求超过配置的超时时间。可在接口设置调大超时时间，或稍后重试。',
    retryable: true,
    actions: ['retry', 'settings'],
  },
  network: {
    title: '网络或接口连接失败',
    hint: '检查网络、代理与 baseUrl；如果是内核断连，刷新状态可重连后再试。',
    retryable: true,
    actions: ['retry', 'refresh', 'settings'],
  },
  unknown: {
    title: '生成失败（未知原因）',
    hint: '可以重试；若持续失败，请检查接口设置或把需求拆小。',
    retryable: true,
    actions: ['retry', 'settings'],
  },
}

/** 稳定错误码 → 生成失败分类（未列出的码退回文案规则/unknown） */
const WORKSHOP_CODE_KINDS: Partial<Record<AiErrorCodeName, WorkshopFailureKind>> = {
  CANCELLED: 'cancelled',
  TIMEOUT: 'timeout',
  NETWORK: 'network',
  AUTH: 'auth',
  INVALID_RESPONSE: 'invalid-json',
  BAD_REQUEST: 'validation',
}

/**
 * 把生成失败归类成结构化提示。
 *
 * 宿主把 AiError.code 带出（data.aiCode 或 message 的 [CODE] 前缀），码优先；
 * 码缺失时才用关键字归因（兼容旧内核）。归因失败时保留脱敏后的原始信息，
 * 绝不把 Key / 本地路径展示给用户。
 */
export function classifyWorkshopFailure(
  input: unknown,
  options: { cancelled?: boolean } = {},
): WorkshopFailure {
  const raw = stripAiErrorCodePrefix(rawErrorMessage(input))
  const sanitized = sanitizeErrorMessage(raw)
  const code = aiErrorCodeOfRaw(input)
  const kind: WorkshopFailureKind = options.cancelled
    ? 'cancelled'
    : (code ? WORKSHOP_CODE_KINDS[code] : undefined) ??
      FAILURE_RULES.find((rule) => rule.test.test(raw))?.kind ??
      'unknown'
  const template = FAILURE_TEMPLATES[kind]
  return {
    kind,
    title: template.title,
    detail: kind === 'cancelled' ? '' : sanitized,
    hint: template.hint,
    retryable: template.retryable,
    actions: [...template.actions],
  }
}

/* ------------------------------------------------------------------ */
/* 准备状态（配置引导）                                                */
/* ------------------------------------------------------------------ */

export type WorkshopBlockerId = 'status' | 'plugin' | 'api-key' | 'model'
export type WorkshopGuideAction = 'refresh' | 'enable' | 'settings' | 'plugins'

export interface WorkshopBlocker {
  id: WorkshopBlockerId
  title: string
  detail: string
  action: WorkshopGuideAction
  actionLabel: string
}

export interface WorkshopReadiness {
  ready: boolean
  headline: string
  blockers: WorkshopBlocker[]
}

export interface WorkshopReadinessInput {
  statusLoading: boolean
  statusKnown: boolean
  statusError?: string
  available: boolean
  configured: boolean
  /** Key 来源（config/env/none 的人类可读文本） */
  keySource?: string
  model?: string
}

/**
 * 准备状态：返回还缺什么、点哪里能补齐。
 * 一条 blocker 只给一个主行动，避免用户面对一堆按钮不知先点哪个。
 */
export function workshopReadiness(input: WorkshopReadinessInput): WorkshopReadiness {
  if (!input.statusKnown) {
    if (input.statusLoading) {
      return { ready: false, headline: '正在读取工坊状态…', blockers: [] }
    }
    const error = sanitizeErrorMessage(input.statusError)
    return {
      ready: false,
      headline: '暂时无法读取工坊状态',
      blockers: [
        {
          id: 'status',
          title: '读取工坊状态失败',
          detail: error ? `原因：${error}` : '请检查内核/插件是否正常，然后重新读取。',
          action: 'refresh',
          actionLabel: '重新读取',
        },
      ],
    }
  }
  const blockers: WorkshopBlocker[] = []
  if (!input.available) {
    blockers.push({
      id: 'plugin',
      title: '「AI 插件工坊」插件还没有启用',
      detail: '工坊是独立插件，拥有自己的 API 接口配置；启用后才能生成插件包。',
      action: 'enable',
      actionLabel: '启用插件',
    })
  } else if (!input.configured) {
    blockers.push({
      id: 'api-key',
      title: '工坊还没有可用的 API Key',
      detail: '在工坊的接口设置里填写 Key（与「AI 清理顾问」互相独立），或设置环境变量 DEEPSEEK_API_KEY / OPENAI_API_KEY。',
      action: 'settings',
      actionLabel: '打开接口设置',
    })
  } else if (!String(input.model ?? '').trim()) {
    blockers.push({
      id: 'model',
      title: '工坊还没有可用模型',
      detail: '打开接口设置拉取模型列表，或手动填写模型名（例如 deepseek-flash）。',
      action: 'settings',
      actionLabel: '选择模型',
    })
  }
  if (!blockers.length) {
    const source = input.keySource ? `（Key 来源：${input.keySource}）` : ''
    return { ready: true, headline: `准备就绪：可以直接生成插件包${source}`, blockers: [] }
  }
  return { ready: false, headline: `还有 ${blockers.length} 项准备未完成`, blockers }
}

/* ------------------------------------------------------------------ */
/* 按钮门禁                                                           */
/* ------------------------------------------------------------------ */

export interface Gate {
  ok: boolean
  /** 不可用原因（用于 title/tooltip 与页内提示） */
  reason?: string
}

export interface GenerateGateInput {
  busy: boolean
  installing: boolean
  requirement: string
  available: boolean
  configured: boolean
}

/** 生成按钮门禁：按优先级返回第一个真实原因，避免「点了没反应」 */
export function generateGate(input: GenerateGateInput): Gate {
  if (input.installing) return { ok: false, reason: '正在安装插件包，完成后再生成' }
  if (input.busy) return { ok: false, reason: '正在生成中：可查看进度或放弃本次生成' }
  if (!normalizeRequirement(input.requirement)) return { ok: false, reason: '请先描述你想要的插件' }
  if (!input.available) return { ok: false, reason: '工坊插件未启用：先启用「AI 插件工坊」插件' }
  if (!input.configured) return { ok: false, reason: '工坊 API 未配置：打开接口设置填写 Key，或设置环境变量 DEEPSEEK_API_KEY' }
  return { ok: true }
}

export type ValidationStatus = 'idle' | 'pending' | 'passed' | 'failed'

export interface InstallGateInput {
  hasDraft: boolean
  validationStatus: ValidationStatus
  /** 校验结果是否对应当前代码/清单（编辑后为 false） */
  validationFresh: boolean
  /** 本地静态安全检查结论；blocked 时禁止安装 */
  staticStatus: 'passed' | 'attention' | 'blocked'
  manifestError: string
  reviewed: boolean
  installing: boolean
  dependencyCount: number
  dependenciesAccepted: boolean
}

/** 安装按钮门禁：校验未通过、未勾选确认、依赖未确认时都不允许静默点击 */
export function installGate(input: InstallGateInput): Gate {
  if (!input.hasDraft) return { ok: false, reason: '先生成一份插件包草稿' }
  if (input.installing) return { ok: false, reason: '正在安装插件包…' }
  if (input.manifestError) return { ok: false, reason: '清单 JSON 不合法：先修正清单错误' }
  if (input.validationStatus === 'pending' || input.validationStatus === 'idle') {
    return { ok: false, reason: '静态校验尚未完成：请稍候' }
  }
  if (input.validationStatus === 'failed') return { ok: false, reason: '静态校验未通过：请先修正校验错误' }
  if (!input.validationFresh) return { ok: false, reason: '代码或清单有改动：正在重新校验，请稍候' }
  if (input.staticStatus === 'blocked') return { ok: false, reason: '本地静态安全检查发现阻断项：请先修正错误后再安装' }
  if (!input.reviewed) return { ok: false, reason: '请先勾选「我已阅读清单与代码」' }
  if (input.dependencyCount > 0 && !input.dependenciesAccepted) {
    return { ok: false, reason: '请先确认插件包声明的第三方依赖' }
  }
  return { ok: true }
}
export type { RiskyApiHit, RiskyApiLevel, ValidationGate, ValidationGateId, ValidationSummary, ValidationSummaryInput } from './ai-workshop-validation.ts'

export * from './ai-workshop-common.ts'
export * from './ai-workshop-history.ts'
export * from './ai-workshop-analysis.ts'
export * from './ai-workshop-runtime-repair.ts'
