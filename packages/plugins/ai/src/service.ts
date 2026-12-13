import { existsSync } from 'node:fs'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { folderSize } from '@cordclean/utils'
import { RULE_TARGET_TYPES, SUPPORTED_RULE_TYPES } from '@cordclean/shared'
import { checkPluginSource, isSafeRelativePath, validatePluginDependencies } from '@cordclean/shared'
import type { AiRuleSuggestion } from '@cordclean/shared'
/**
 * AI 服务实现：把「本机画像」变成「清理建议」。
 *
 * 与具体接口解耦的层次：
 *   service（业务流程：取画像 → 发请求 → 解析建议）
 *     ├─ adapters（三种接口形态的请求/响应适配）
 *     ├─ http（超时/重试/错误归类）
 *     ├─ models（模型列表，动态获取 + 兜底）
 *     └─ config（可配置项与参数映射）
 */
import { Service, type Context } from 'cordis'
import type {
  AiAnalysis,
  AiLike,
  AiModelInfo,
  AiPluginDraft,
  AiPluginFile,
  AiProbeResult,
  AiRuntimeStatus,
  AiSuggestion,
  PluginKind,
  PluginManifest,
  RiskLevel,
  TaskDescriptor,
} from '@cordclean/shared'
import { buildRequest, isTruncatedFinish, parseResponse, parseSseDelta, sseFinishReason } from './adapters.ts'
import { normalizeConfig, wantsJson, type AiConfig } from './config.ts'
import { requestSse } from './http.ts'
import { AiError, requestJson } from './http.ts'
import { fetchModelList, FALLBACK_MODELS } from './models.ts'
import { buildSystemPrompt, buildUserPrompt, type SystemProfile } from './profile.ts'
import { errorMessage } from '@cordclean/utils'

/** 思维链截断长度（界面展示用） */
const REASONING_LIMIT = 20_000
/** 模型列表缓存时间 */
const MODEL_CACHE_MS = 5 * 60_000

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

export class AiService extends Service implements AiLike {
  /** CordClean 自己数据目录/临时产物不参与 AI 推荐（避免推荐清理自己） */
  private isOwnArtifact(value: string): boolean {
    const normalized = String(value ?? '').replace(/\//g, '\\').toLowerCase()
    if (!normalized) return false
    const dataDir = String(this.ctx.system.env.dataDir ?? '').replace(/\//g, '\\').toLowerCase().replace(/\\+$/, '')
    if (dataDir && (normalized === dataDir || normalized.startsWith(dataDir + '\\'))) return true
    return normalized.split('\\').some((segment) => /^(cordclean-|cc-usability-)/.test(segment))
  }

  private cache?: AiAnalysis
  private modelCache?: { at: number; models: AiModelInfo[]; source: 'remote' | 'fallback' }
  private lastProbe?: AiProbeResult
  /** 规则评估结果缓存（同一批规则的重复评估直接复用） */
  private evalCache = new Map<string, { at: number; result: Map<string, RuleEvalResult> }>()
  private rootCache?: { at: number; items: Array<{ id: string; path: string; size: number }> }

  /** 用户目录下的一级目录（用于建议新增扫描根；只取名字与体积） */
  private async collectRootCandidates(signal?: AbortSignal): Promise<Array<{ id: string; path: string; size: number }>> {
    this.throwIfAborted(signal)
    const now = Date.now()
    if (this.rootCache && now - this.rootCache.at < 10 * 60_000) return this.rootCache.items
    const home = os.homedir()
    let names: string[] = []
    try {
      names = (await readdir(home, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
    } catch {
      return []
    }
    this.throwIfAborted(signal)
    const items: Array<{ id: string; path: string; size: number }> = []
    for (const name of names.slice(0, 20)) {
      this.throwIfAborted(signal)
      const dir = path.join(home, name)
      try {
        const stat = await folderSize(dir, { maxEntries: 3000, signal })
        if (stat.bytes > 200 * 1024 * 1024) items.push({ id: name, path: dir, size: stat.bytes })
      } catch {
        /* 忽略不可读目录 */
      }
    }
    items.sort((a, b) => b.size - a.size)
    this.rootCache = { at: now, items }
    return items
  }

  /** 本次分析实际用到的上下文采集器 */
  private lastContextUsed: string[] = []
  private analyzeController?: AbortController

  /** 取消当前分析（界面「取消生成」） */
  cancelAnalyze(): void {
    this.analyzeController?.abort()
  }

  /** 外部已取消时立即抛出 CANCELLED，避免在慢磁盘采集阶段挂住不可中断的 Promise */
  private throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) throw new AiError('请求已取消', 'CANCELLED')
  }

  constructor(ctx: Context, private readonly rawConfig: AiConfig) {
    super(ctx, 'ai')
  }

  get config(): AiConfig {
    return this.rawConfig
  }

  get model(): string {
    return this.rawConfig.model
  }

  /** 是否已配置凭据（配置或环境变量） */
  configured(): boolean {
    return !!this.resolveKey()
  }

  private resolveKey(): string {
    const fromConfig = (this.rawConfig.apiKey ?? '').trim()
    if (fromConfig) return fromConfig
    const env = ['DEEPSEEK_API_KEY', 'OPENAI_API_KEY', 'DASHSCOPE_API_KEY']
    for (const name of env) {
      const value = this.ctx.system.env.get(name)?.trim()
      if (value) return value
    }
    return ''
  }

  private requireKey(): string {
    const key = this.resolveKey()
    if (!key) {
      throw new AiError(
        '未配置 API Key：请在「接口设置」中填写，或设置环境变量 DEEPSEEK_API_KEY / OPENAI_API_KEY',
        'AUTH',
      )
    }
    return key
  }

  /** 拉取模型列表（默认使用 5 分钟缓存） */
  async models(options: { refresh?: boolean } = {}): Promise<{ source: 'remote' | 'fallback'; models: AiModelInfo[]; error?: string }> {
    if (!options.refresh && this.modelCache && Date.now() - this.modelCache.at < MODEL_CACHE_MS) {
      return { source: this.modelCache.source, models: this.modelCache.models }
    }
    const key = this.resolveKey()
    if (!key) {
      this.modelCache = { at: Date.now(), models: FALLBACK_MODELS, source: 'fallback' }
      return { source: 'fallback', models: FALLBACK_MODELS, error: '未配置 API Key，展示内置模型目录' }
    }
    this.gate('models', this.rawConfig.baseUrl.replace(/\/+$/, '') + '/models', undefined)
    const result = await fetchModelList(this.rawConfig, key)
    this.modelCache = { at: Date.now(), models: result.models, source: result.source }
    if (result.error) this.ctx.logger.info('拉取模型列表失败，使用内置目录：%s', result.error)
    return result
  }

  /** 给插件生成器的项目能力上下文（不发送源码/用户数据，只发送契约与任务清单） */
  private pluginProjectBrief(): string {
    let tasks: string[] = []
    try {
      tasks = this.ctx.cleaner
        .list()
        .slice(0, 80)
        .map((task) => `${task.id}（${task.name}，${task.category}/${task.risk}）`)
    } catch {
      /* 插件管理器未就绪时只给静态契约 */
    }
    return [
      '【CordClean 项目上下文】',
      '定位：Windows 模块化清理工具的 Cordis 插件系统；默认生成原生 Cordis v2 多文件插件包（index.mjs + 可选 lib/ 与 client/），不是独立脚本或旧式 worker。',
      '目录结构（仅用于理解分层，不要 import 这些包）：',
      '  apps/web、apps/desktop：Web/Electron 外壳',
      '  packages/core/domains：cleaner/engine、safety（path-policy/quarantine/executor）、kernel（plugins/settings/ui/window）',
      '  packages/shared：PluginKind、UI 贡献、RPC、清理任务契约',
      '  packages/ui：Vue 页面与插件卡片/状态/命令渲染',
      '宿主服务契约：',
      '  ctx.cleaner.define({ id,name,category,risk,defaultSelected,targets,scan(scan) })；scan 只 emit 候选',
      '  ctx.ui.resolve(pluginName,id,fn) / ctx.ui.command(pluginName,id,fn) / ctx.ui.emit / ctx.ui.notify',
      '  ctx.system.env.get(name)、ctx.pathPolicy.check(path)、ctx.settings.get()',
      '  ctx.window.open/createTray 仅 Electron 桌面壳',
      'UI 数据：metric={value,unit?}；text={text}；list=string[] 或 {items:string[]}；progress={value,max}',
      '插件页只渲染 contributes.overviewCards/statusItems/commands/pages；widget/active/desktop 至少提供一个 commands 手动入口。',
      '内置清理任务（不要重复定义；可以按需组合/补充）：' + (tasks.length ? tasks.join('、') : '暂无'),
    ].join('\n')
  }

  /** AI 插件工坊：生成原生 Cordis 通用插件草稿（生成后先过静态契约，失败自动带错误重试） */
  async draftPlugin(
    requirement: string,
    overrides: { model?: string; maxTokens?: number; retries?: number; systemPromptExtra?: string } = {},
  ): Promise<AiPluginDraft> {
    const key = this.requireKey()
    const base = { ...this.rawConfig }
    if (overrides.model) base.model = overrides.model
    if (overrides.maxTokens && overrides.maxTokens > 0) base.maxTokens = Math.min(320_000, Math.max(60_000, Math.trunc(overrides.maxTokens)))
    const attempts = Math.max(1, Math.min(5, Math.trunc(overrides.retries ?? 2) + 1))
    let lastError = '生成失败'
    let feedback = ''

    for (let attempt = 0; attempt < attempts; attempt++) {
      const limits = this.modelLimits()
      const maxTokens = Math.min(320_000, limits.maxOutputTokens, Math.max(1_024, limits.contextWindow - 12_288), Math.max(60_000, base.maxTokens) * (attempt ? 2 : 1))
      const config = { ...base, maxTokens }
      const systemPrompt = PLUGIN_SYSTEM_PROMPT + '\n\n' + this.pluginProjectBrief() +
        (overrides.systemPromptExtra ? '\n\n' + overrides.systemPromptExtra : '')
      const userPrompt = PLUGIN_USER_PREFIX + requirement + feedback
      const inputBudget = Math.min(base.maxInputTokens, Math.max(2_048, limits.contextWindow - maxTokens - 4_096))
      if (estimateTokens(systemPrompt + userPrompt) > inputBudget) {
        throw new AiError(`插件生成输入超过预算 ${inputBudget.toLocaleString()} tokens；请缩短需求或选择更大上下文模型。`, 'BAD_REQUEST')
      }
      const request = buildRequest(
        config,
        key,
        systemPrompt,
        userPrompt,
        [PLUGIN_TOOL],
      )
      this.gate('plugin-draft', request.url, request.body)
      const result = await requestJson(request.url, {
        headers: request.headers,
        body: request.body,
        timeoutMs: config.timeoutMs,
        retries: config.retries,
        maxResponseBytes: Math.min(16 * 1024 * 1024, config.maxTokens * 12 + 65_536),
      })
      const parsed = parseResponse(config, result.payload)
      if (estimateTokens(String(parsed.text ?? '') + JSON.stringify(parsed.toolCalls ?? [])) > maxTokens) parsed.truncated = true
      if (parsed.truncated) {
        lastError = `输出被截断（${parsed.finish ?? 'length'}）`
        feedback = '\n\n上一次输出被截断。请直接输出完整、可运行的代码，不要省略、不要 JSON 包装。'
        this.ctx.logger.info('插件草稿被截断，自动扩容重试')
        continue
      }
      const toolArgs = parsed.toolCalls?.find((call) => call.name === 'emit_plugin')?.arguments ?? extractToolArgsFromText(parsed.text)
      // 安装前置检查：files/manifest 修复 + 路径/依赖/占位符/import/静态契约校验。
      // 与安装端（validateAiPluginPackage）口径一致但不替代它——这里只是把「装不上」的错误
      // 提前一轮反馈给模型重试，不放松任何安全闸门（checkPluginSource 仍然照旧执行）。
      const prep = preparePluginDraft({
        code: toolArgs?.code,
        fallbackCode: extractPluginCode(parsed.text),
        files: toolArgs?.files,
        manifest: toolArgs?.manifest,
        dependencies: toolArgs?.dependencies ?? extractDependenciesFromText(parsed.text),
      })
      if (!prep.ok) {
        lastError = prep.errors[0]
        feedback =
          '\n\n上一次输出无法安装为 v2 插件包：\n- ' +
          prep.errors.join('\n- ') +
          '\n请修正后重新输出完整插件包：files 至少包含入口文件 index.mjs；所有路径必须是包内相对路径（用 / 分隔，不能含 ..、盘符或 plugin.json）；manifest.entry 必须存在于 files 中；代码必须完整，不要省略或占位符。'
        this.ctx.logger.info('插件草稿未通过安装前置检查，自动重试：%s', prep.errors[0])
        continue
      }
      const { code, files: packageFiles, manifest: packageManifest, dependencies } = prep
      const kind = pickPluginKind(toolArgs?.kind ?? extractKindFromText(parsed.text) ?? extractKindFromCode(code))
      const syntaxError = await checkPluginSyntax(code)
      if (syntaxError) {
        lastError = '语法错误：' + syntaxError
        feedback = '\n\n上一次生成的插件代码有语法错误：\n' + syntaxError + '\n请输出语法完整、括号配对的代码，不要省略结尾。'
        this.ctx.logger.info('插件草稿语法错误，自动重试：%s', syntaxError.slice(0, 200))
        continue
      }
      const matched = code.match(/(?:export\s+const\s+name\s*=|name\s*:)\s*['"]([a-zA-Z0-9_-]+)['"]/)
      // 原生草稿统一走 v2 插件包安装事务；第三方依赖在 staging 里安装 node_modules（用户确认后）
      const format = 'package' as const
      const notes =
        parsed.text.slice(0, 200) +
        (prep.warnings.length ? `（已自动修正：${prep.warnings.join('；')}）` : '')
      return {
        name: matched?.[1] ?? packageManifest?.id ?? 'ai-plugin',
        code,
        notes: notes.slice(0, 600),
        dependencies,
        mode: 'native',
        kind,
        format,
        ...(packageManifest ? { manifest: packageManifest } : {}),
        files: packageFiles,
      }
    }
    throw new AiError(lastError, 'INVALID_RESPONSE')
  }
  /** 当前模型的能力上限（来自 /models 缓存或内置目录） */
  private modelLimits(): { contextWindow: number; maxOutputTokens: number } {
    const model = this.modelCache?.models?.find((item) => item.id === this.rawConfig.model)
    return {
      contextWindow: model?.contextWindow ?? 128_000,
      maxOutputTokens: model?.maxOutputTokens ?? 320_000,
    }
  }

  status(): AiRuntimeStatus {
    return {
      available: true,
      configured: this.configured(),
      shape: this.rawConfig.apiShape,
      baseUrl: this.rawConfig.baseUrl,
      model: this.rawConfig.model,
      effort: this.rawConfig.reasoningEffort,
      jsonMode: this.rawConfig.jsonMode,
      models: this.modelCache?.models ?? [],
      lastProbe: this.lastProbe,
      contextAvailable: this.ctx.aiContext.list(),
      contextUsed: this.lastContextUsed,
      contextWindow: this.modelLimits().contextWindow,
      maxOutputTokens: this.modelLimits().maxOutputTokens,
      maxInputTokens: this.rawConfig.maxInputTokens,
    }
  }

  /** 连通性探测：最小请求，验证 Key / 地址 / 模型 / 参数组合 */
  async probe(): Promise<AiProbeResult> {
    const shape = this.rawConfig.apiShape
    const model = this.rawConfig.model
    const startedAt = Date.now()
    try {
      const key = this.requireKey()
      const request = buildRequest(
        { ...this.rawConfig, maxTokens: 128, temperature: -1, jsonMode: 'off', includeObservations: false },
        key,
        '你是接口连通性探测器。收到消息后只回复一个词：OK。',
        '连通性测试：请回复 OK。',
      )
      const result = await requestJson(request.url, {
        headers: request.headers,
        body: request.body,
        timeoutMs: Math.min(this.rawConfig.timeoutMs, 60_000),
        retries: 0,
        maxResponseBytes: 128 * 1024,
      })
      const parsed = parseResponse(this.rawConfig, result.payload)
      const probe: AiProbeResult = {
        ok: true,
        latencyMs: result.latencyMs,
        model,
        shape,
        status: result.status,
        text: (parsed.text || parsed.reasoning || '').slice(0, 200),
        usage: parsed.usage,
      }
      this.lastProbe = probe
      return probe
    } catch (error) {
      const latencyMs = Date.now() - startedAt
      const probe: AiProbeResult = {
        ok: false,
        latencyMs,
        model,
        shape,
        status: (error as AiError)?.status ?? 0,
        text: '',
        error: errorMessage(error),
      }
      this.lastProbe = probe
      return probe
    }
  }

  last(): AiAnalysis | undefined {
    return this.cache
  }

  /** 采集脱敏画像 */
  private async buildProfile(userNote?: string, signal?: AbortSignal): Promise<SystemProfile> {
    this.throwIfAborted(signal)
    const info = await this.ctx.system.info()
    this.throwIfAborted(signal)
    const hotspots = (await this.ctx.system.hotspots(signal)).filter((item) => item.label !== '下载目录')
    this.throwIfAborted(signal)
    let scan = this.ctx.cleaner.lastScan()
    if (!scan) {
      // 没有扫描结果时只跑「安全级」任务，避免动辄数分钟的深度扫描。
      // 该隐式扫描必须可取消且有时限：用户取消/CI 慢机时不能把 analyze 拖到不可中断的数十秒。
      const safeTasks = this.ctx.cleaner
        .list()
        .filter((task: TaskDescriptor) => task.risk === 'safe')
        .map((task: TaskDescriptor) => task.id)
      if (safeTasks.length) {
        const scanAbort = new AbortController()
        const onAbort = () => scanAbort.abort()
        signal?.addEventListener('abort', onAbort, { once: true })
        const timer = setTimeout(() => scanAbort.abort(), 10_000)
        try {
          scan = await this.ctx.cleaner.scan({ taskIds: safeTasks, signal: scanAbort.signal })
        } finally {
          clearTimeout(timer)
          signal?.removeEventListener('abort', onAbort)
        }
      }
    }

    const toGb = (bytes: number) => Math.round((bytes / 1024 ** 3) * 10) / 10
    const byTask = new Map<string, { items: number; bytes: number }>()
    const byCategory = new Map<string, { count: number; bytes: number }>()
    for (const item of scan?.items ?? []) {
      const taskStat = byTask.get(item.taskId) ?? { items: 0, bytes: 0 }
      taskStat.items++
      taskStat.bytes += item.size
      byTask.set(item.taskId, taskStat)
      const categoryStat = byCategory.get(item.category) ?? { count: 0, bytes: 0 }
      categoryStat.count++
      categoryStat.bytes += item.size
      byCategory.set(item.category, categoryStat)
    }

    return {
      os: { release: info.release, arch: info.arch, elevated: info.elevated },
      cpu: { model: info.cpuModel.replace(/\s+/g, ' ').trim(), cores: info.cpuCores },
      memory: { totalGb: toGb(info.memoryTotal), freeGb: toGb(info.memoryFree) },
      disks: info.disks.map((disk) => ({
        mount: disk.mount,
        totalGb: toGb(disk.total),
        freeGb: toGb(disk.free),
        usedPercent: disk.total ? Math.round((disk.used / disk.total) * 100) : 0,
      })),
      // 只发送标签与体积，不发送绝对路径
      hotspots: hotspots.slice(0, 8).map((spot) => ({ label: spot.label, gb: toGb(spot.bytes) })),
      tasks: this.ctx.cleaner.list().map((task: TaskDescriptor) => {
        const stat = byTask.get(task.id) ?? { items: 0, bytes: 0 }
        const result = scan?.tasks.find((entry) => entry.taskId === task.id)
        return {
          id: task.id,
          name: task.name,
          category: task.category,
          risk: task.risk,
          items: stat.items,
          mb: Math.round(stat.bytes / 1024 / 1024),
          elapsedMs: result?.elapsedMs ?? 0,
        }
      }),
      topItems: [...byCategory.entries()]
        .map(([category, stat]) => ({ category, count: stat.count, mb: Math.round(stat.bytes / 1024 / 1024) }))
        .sort((a, b) => b.mb - a.mb),
      userNote: userNote?.slice(0, 500),
    }
  }

  /**
   * 作为「可替换评估器」使用：对一批规则给出 建议/风险/理由。
   *
   * 与 analyze() 的区别：输入是**按规则聚合的脱敏统计**（规则名、类别、项数、体积），
   * 不含任何路径；输出是逐条规则的结构化评估。结果按输入签名缓存，避免同一扫描内重复调用。
   */
  async evaluateRules(inputs: RuleEvalInput[]): Promise<Map<string, RuleEvalResult>> {
    if (!inputs.length) return new Map()
    const key = this.requireKey()
    const limits = this.modelLimits()
    const config = { ...this.rawConfig, maxTokens: Math.min(320_000, limits.maxOutputTokens, Math.max(1_024, limits.contextWindow - 12_288), Math.max(60_000, this.rawConfig.maxTokens)) }
    const signature = JSON.stringify(inputs.map((item) => [item.ruleId, item.name, item.category, item.count, Math.round(item.bytes / 1024), item.risk]))
    const cached = this.evalCache.get(signature)
    if (cached && Date.now() - cached.at < 5 * 60_000) return cached.result

    const system = [
      '你是电脑清理工具的规则评估器。',
      '输入是若干条清理规则的脱敏统计（规则名、类别、命中项数、合计体积），不包含任何文件路径。',
      '请评估每条规则是否适合「默认勾选清理」，并给出风险等级。',
      '只能输出 JSON 对象，不要输出解释性文字或 Markdown。',
    ].join('\n')
    const user = [
      '规则列表（JSON）：',
      JSON.stringify(inputs.map((item) => ({
        ruleId: item.ruleId,
        name: item.name,
        category: item.category,
        risk: item.risk,
        count: item.count,
        mb: Math.round((item.bytes / 1024 / 1024) * 10) / 10,
      }))),
      '',
      '输出格式：{"items":[{"ruleId":"...","suggest":true,"risk":"safe|caution|risky","reason":"不超过60字"}]}',
      '要求：每个 ruleId 必须出现一次；risk 只能是 safe/caution/risky；不确定时 suggest=false。',
    ].join('\n')

    const request = buildRequest(config, key, system, user)
    this.gate('evaluate', request.url, request.body)
    const result = await requestJson(request.url, {
      headers: request.headers,
      body: request.body,
      timeoutMs: config.timeoutMs,
      retries: config.retries,
      maxResponseBytes: Math.min(16 * 1024 * 1024, config.maxTokens * 12 + 65_536),
    })
    const parsed = parseResponse(config, result.payload)
    if (estimateTokens(parsed.text + String(parsed.reasoning ?? '')) > config.maxTokens) {
      throw new AiError(`规则评估响应超过接收上限 ${config.maxTokens.toLocaleString()} tokens`, 'INVALID_RESPONSE', result.status)
    }
    let data: any
    try {
      data = extractJsonObject(parsed.text)
    } catch (error) {
      throw new AiError('评估器输出不是合法 JSON：' + errorMessage(error), 'INVALID_RESPONSE', result.status, {
        text: parsed.text.slice(0, 300),
      })
    }
    const map = normalizeRuleEvalResults(inputs, data)
    if (!map.size) throw new AiError('评估器没有返回任何规则结论', 'INVALID_RESPONSE', result.status, data)
    this.evalCache.set(signature, { at: Date.now(), result: map })
    return map
  }

  /** 外发出口（不变量 8）：在线 AI 被关闭时直接拒绝 */
  private gate(purpose: string, url: string, body: unknown): void {
    const gate = this.ctx.egress.check({ purpose, url, body })
    if (!gate.allowed) throw new AiError(gate.reason ?? '在线 AI 已被关闭', 'NETWORK')
  }

  async analyze(options: { taskIds?: string[]; extraContext?: string; contextProviders?: string[]; image?: { mime: string; data: string } } = {}): Promise<AiAnalysis> {
    // 重复/并发提交：新的分析应取消上一次仍在进行的分析，避免两次请求互相覆盖结果与浪费 token
    this.analyzeController?.abort()
    let overrideTokens: number | undefined
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await this.analyzeOnce(options, attempt > 0 ? overrideTokens : undefined)
      } catch (error) {
        // 取消可能由底层采集器（system.hotspots 等）以普通 Error 抛出；对调用方必须统一成
        // 稳定的 CANCELLED 错误码，不能把它当成网络/未知错误展示或触发重试。
        if (this.analyzeController?.signal.aborted
          || (error instanceof Error && /已取消|aborted|cancelled/i.test(error.message))) {
          if (error instanceof AiError && error.code === 'CANCELLED') throw error
          throw new AiError('请求已取消', 'CANCELLED')
        }
        // 真实模型偶发「只输出思维链/空内容/非法 JSON/被截断」：自动从更高 max_tokens 重试一次。
        // 推理模型的思维链也会占输出 token，低 maxTokens 切换模型时尤其容易空答/截断。
        const retryable =
          error instanceof AiError &&
          error.code === 'INVALID_RESPONSE' &&
          !this.analyzeController?.signal.aborted
        if (!retryable || attempt === 1) throw error
        const baseTokens = Number(this.rawConfig.maxTokens) || 60_000
        overrideTokens = Math.min(320_000, this.modelLimits().maxOutputTokens, Math.max(60_000, baseTokens * 2))
        this.ctx.logger.info('AI 输出无效/截断，自动提高 max_tokens 到 %d 重试一次：%s', overrideTokens, errorMessage(error))
      }
    }
    throw new AiError('模型多次未返回有效分析结果', 'INVALID_RESPONSE')
  }

  private async analyzeOnce(
    options: { taskIds?: string[]; extraContext?: string; contextProviders?: string[]; image?: { mime: string; data: string } } = {},
    maxTokensOverride?: number,
  ): Promise<AiAnalysis> {
    this.analyzeController = new AbortController()
    const signal = this.analyzeController.signal
    const key = this.requireKey()
    if (options.image) {
      const model = this.modelCache?.models?.find((item) => item.id === this.rawConfig.model)
      const declared = (model?.inputModalities ?? []) as string[]
      const modelId = String(this.rawConfig.model).toLowerCase()
      // 官方文档：deepseek-flash 支持 Vision，v4-pro 不支持；旧别名 deepseek-v4-flash / ...-vision-exp 仍被 Flash 承接
      const knownVision =
        modelId === 'deepseek-flash' ||
        modelId === 'deepseek-v4-flash' ||
        modelId === 'deepseek-v4-flash-vision-exp' ||
        modelId.includes('vision')
      const supports = declared.length > 0 ? declared.includes('image') : knownVision
      if (!supports) {
        throw new Error('当前模型不支持图片输入：DeepSeek 官方仅 deepseek-flash 支持视觉，deepseek-v4-pro 不支持；自定义接口请在 /models 中声明 image 能力')
      }
      if (options.image.data.length > 4_000_000) throw new Error('图片过大（base64 超过 4MB），请压缩后再试')
    }
    const limits = this.modelLimits()
    // 尊重用户配置的 max_tokens：按模型输出上限与上下文窗口收敛
    const requestedTokens = Number(maxTokensOverride ?? this.rawConfig.maxTokens)
    const config = {
      ...this.rawConfig,
      maxTokens: Math.min(320_000, limits.maxOutputTokens, Math.max(1_024, limits.contextWindow - 12_288), Math.max(60_000, Number.isFinite(requestedTokens) ? requestedTokens : 60_000)),
    }
    // 用户在补充说明里明确要求「不要分析 / 只回复」时，走直答路径：
    // 不再拼接清理画像与 JSON 约束，避免模型仍然输出整段清理建议。
    const directReply = /不要分析|别分析|无需分析|(?:只|仅)回复|看到(?:补充说明|截图|图片).*回复|确认收到/.test(
      String(options.extraContext ?? ''),
    )
    if (directReply) {
      this.lastContextUsed = []
      const plainConfig = { ...config, jsonMode: 'off' as const, stream: false as const }
      const imageHint = options.image
        ? '\n\n用户还附了一张截图（见图片内容块），请先说明你从截图中看到的内容，再按用户指令回复。'
        : ''
      const userPrompt =
        '用户通过「补充说明」给出的唯一指令是：\n' +
        options.extraContext +
        '\n\n请直接按该指令回复，不要输出清理建议、JSON 对象或额外分析。' +
        imageHint
      const directImageReserve = options.image ? 8_192 : 0
      const directInputBudget = Math.max(2_048, Math.min(config.maxInputTokens, limits.contextWindow - config.maxTokens - 4_096 - directImageReserve))
      if (estimateTokens('你是 CordClean 的 AI 助手。必须严格服从用户指令；用户要求只做某件事时，不要额外输出清理分析。' + userPrompt) > directInputBudget) {
        throw new AiError(`直答输入超过本次有效预算 ${directInputBudget.toLocaleString()} tokens（配置预算 ${config.maxInputTokens.toLocaleString()}）；请缩短补充说明或降低输出上限。`, 'BAD_REQUEST')
      }
      const request = buildRequest(
        plainConfig,
        key,
        '你是 CordClean 的 AI 助手。必须严格服从用户指令；用户要求只做某件事时，不要额外输出清理分析。',
        userPrompt,
        undefined,
        options.image,
      )
      this.gate('analyze-reply', request.url, request.body)
      const startedAt = Date.now()
      const result = await requestJson(request.url, {
        headers: request.headers,
        body: request.body,
        timeoutMs: config.timeoutMs,
        retries: config.retries,
        signal,
        maxResponseBytes: Math.min(16 * 1024 * 1024, config.maxTokens * 12 + 65_536),
      })
      const parsed = parseResponse(plainConfig, result.payload)
      const text = parsed.text.trim()
      if (estimateTokens(text + String(parsed.reasoning ?? '')) > plainConfig.maxTokens) {
        throw new AiError(`模型响应超过接收上限 ${plainConfig.maxTokens.toLocaleString()} tokens，已拒绝超额内容。`, 'INVALID_RESPONSE', result.status)
      }
      if (!text) throw new AiError('模型没有返回最终答案（可能只输出了思维链）', 'INVALID_RESPONSE', result.status, parsed.raw)
      const analysis: AiAnalysis = {
        model: config.model,
        createdAt: Date.now(),
        summary: text,
        suggestions: [],
        observations: [],
        ...(parsed.reasoning ? { reasoning: parsed.reasoning } : {}),
        ...(parsed.usage ? { usage: parsed.usage } : {}),
        latencyMs: Date.now() - startedAt,
        shape: config.apiShape,
      }
      this.cache = analysis
      return analysis
    }
    const profile = await this.buildProfile(options.extraContext, signal)
    this.throwIfAborted(signal)
    const scan = this.ctx.cleaner.lastScan()
    const candidates = scan
      ? [...scan.items]
          .filter((item) => !item.protected && !this.isOwnArtifact(item.path))
          .sort((a, b) => b.size - a.size)
          .slice(0, 40)
          .map((item) => ({ id: item.id, mb: Math.round(item.size / 1024 / 1024), risk: item.risk, task: item.taskId }))
      : []
    const rootCandidates = await this.collectRootCandidates(signal)
    this.throwIfAborted(signal)
    const rootHint = rootCandidates.length
      ? '\n\n可选的新增扫描根（来自用户目录下的一级目录，只能选这些 rootId）：\n' + JSON.stringify(rootCandidates.map((item) => ({ rootId: item.id, mb: Math.round(item.size / 1024 / 1024) })))
      : ''
    const candidateHint = candidates.length
      ? '\n\n以下是本次扫描得到的候选清理项（只能从这些 id 中选择，不得虚构）：\n' + JSON.stringify(candidates)
      : '\n\n当前没有可用的扫描结果，selection 必须为空数组。'
    const contextSections = await this.ctx.aiContext.collect(options.contextProviders ?? config.contextProviders, signal)
    this.throwIfAborted(signal)
    const imageHint = options.image
      ? '\n\n【附件截图】用户随消息附带了一张截图（已在图片内容块中）。请先说明你从截图中实际看到的关键内容（界面、文字或报错），再结合截图给出清理建议；不要忽略图片。'
      : ''
    const fixedUserPrompt =
      buildUserPrompt(profile, options.extraContext) + candidateHint + rootHint + SELECTION_HINT + ROOT_HINT + RULE_HINT + imageHint
    // 输出 token 不能挤占整个上下文窗口；为系统提示词/用户画像至少留出 12K 输入空间。
    const maxOutputForWindow = Math.max(1_024, limits.contextWindow - 12_288)
    config.maxTokens = Math.min(config.maxTokens, maxOutputForWindow)
    const imageReserveTokens = options.image ? 8_192 : 0
    const promptBudget = Math.max(2_048, Math.min(config.maxInputTokens, limits.contextWindow - config.maxTokens - 4_096 - imageReserveTokens))
    const budgeted = fitContextSectionsToBudget(
      contextSections,
      buildSystemPrompt(config) + fixedUserPrompt,
      promptBudget,
    )
    const fixedTokens = estimateTokens(buildSystemPrompt(config) + fixedUserPrompt)
    if (fixedTokens > promptBudget) {
      throw new AiError(
        `本次画像与必要提示词约 ${fixedTokens.toLocaleString()} tokens，超过输入预算 ${promptBudget.toLocaleString()}。请减少补充说明或扫描候选后重试。`,
        'BAD_REQUEST',
      )
    }
    this.lastContextUsed = budgeted.usedProviderIds
    if (budgeted.omittedLines > 0) {
      this.ctx.logger.info('AI 上下文预算：保留 %d 个采集器，裁剪 %d 行可选上下文，估算输入 %d tokens / %d tokens',
        budgeted.usedProviderIds.length, budgeted.omittedLines, budgeted.estimatedTokens, promptBudget)
    }
    const request = buildRequest(
      config,
      key,
      buildSystemPrompt(config),
      fixedUserPrompt + budgeted.text,
      undefined,
      options.image,
    )
    this.gate('analyze', request.url, request.body)
    // 构建画像/上下文期间用户可能已取消：此时不要发任何请求
    if (signal.aborted) throw new AiError('请求已取消', 'CANCELLED')

    let result: any
    let parsed: any
    if (config.stream !== false) {
      const streamStartedAt = Date.now()
      let truncatedInStream = false
      try {
        let text = ''
        let reasoning = ''
        let finish: string | undefined
        await requestSse(request.url, {
          headers: request.headers,
          body: JSON.stringify({ ...request.body, stream: true }),
          timeoutMs: config.timeoutMs,
          signal,
          maxResponseBytes: Math.min(16 * 1024 * 1024, config.maxTokens * 12 + 65_536),
          // 已识别到 finish_reason=length 时立刻停止读取：真实服务端/测试 mock 可能保持连接，
          // 不能依赖「响应自然结束」才发现截断。
          stopWhen: () => truncatedInStream,
        }, (payload) => {
          const delta = parseSseDelta(config.apiShape, payload)
          if (delta.text) {
            text += delta.text
            if (estimateTokens(text + reasoning) > config.maxTokens) truncatedInStream = true
            ;(this.ctx.emit as any)('ai/stream', { kind: 'delta', text: delta.text })
          }
          if (delta.reasoning) {
            reasoning += delta.reasoning
            if (estimateTokens(text + reasoning) > config.maxTokens) truncatedInStream = true
            ;(this.ctx.emit as any)('ai/stream', { kind: 'delta', reasoning: delta.reasoning })
          }
          // 结束原因只在最后一个增量里，必须单独记录：否则被 max_tokens 截断的流式输出
          // 会被误判成「JSON 不合法」，用户不知道其实是 token 不够。
          finish = sseFinishReason(config.apiShape, payload) ?? finish
          if (isTruncatedFinish(finish)) truncatedInStream = true
        })
        if (text.trim()) {
          ;(this.ctx.emit as any)('ai/stream', { kind: 'done', text })
          result = { status: 200, latencyMs: Date.now() - streamStartedAt, payload: {} }
          parsed = {
            text,
            reasoning: reasoning || undefined,
            finish: finish ?? 'stop',
            truncated: truncatedInStream || isTruncatedFinish(finish),
            usage: undefined,
            raw: {},
          }
        }
      } catch (error) {
        // 用户取消：不要吞掉后回退非流式（那会多打一次请求，且界面会显示成超时/网络错误）
        if (signal.aborted || (error instanceof AiError && error.code === 'CANCELLED')) {
          throw new AiError('请求已取消', 'CANCELLED')
        }
        if (error instanceof AiError) {
          // 这些错误回退非流式也不会成功（鉴权/限流/超时/断网），直接抛稳定错误码；
          // 只有「服务端不支持流式/返回体不是 SSE」这类请求级错误才值得回退一次。
          if (['AUTH', 'TIMEOUT', 'NETWORK', 'RATE_LIMIT', 'CANCELLED'].includes(error.code)) throw error
        }
        this.ctx.logger.info('流式请求失败，回退非流式：%s', errorMessage(error))
      }
    }
    if (!parsed) {
      result = await requestJson(request.url, {
        headers: request.headers,
        body: request.body,
        timeoutMs: config.timeoutMs,
        retries: config.retries,
        signal,
        maxResponseBytes: Math.min(16 * 1024 * 1024, config.maxTokens * 12 + 65_536),
      })
      parsed = parseResponse(config, result.payload)
    }
    // 即使兼容接口忽略 max_tokens，也不能让超额响应进入后续 JSON 解析与业务流程。
    if (estimateTokens(String(parsed.text ?? '') + String(parsed.reasoning ?? '')) > config.maxTokens) {
      parsed.truncated = true
      parsed.finish = parsed.finish ?? 'client_token_limit'
    }
    if (!parsed.text.trim()) {
      throw new AiError('模型没有返回最终答案（可能只输出了思维链）', 'INVALID_RESPONSE', result.status, parsed.raw)
    }
    if (parsed.truncated && wantsJson(config)) {
      // JSON 被截断时给出明确提示，而不是让用户看到解析失败
      throw new AiError(
        `输出被截断（${parsed.finish ?? 'unknown'}），请调大「最大输出 token」后重试`,
        'INVALID_RESPONSE',
        result.status,
        parsed.raw,
      )
    }

    let data: any
    try {
      data = extractJsonObject(parsed.text)
    } catch (error) {
      throw new AiError('模型输出不是合法 JSON：' + errorMessage(error), 'INVALID_RESPONSE', result.status, {
        text: parsed.text.slice(0, 500),
      })
    }

    const rootMap = new Map(rootCandidates.map((item) => [item.id, item]))
    const configuredRoots = new Set((this.ctx.settings.get().analysis.roots ?? []).map((item) => String(item).toLowerCase()))
    const rootSuggestions = (Array.isArray(data?.roots) ? data.roots : [])
      .map((entry: any) => ({ rootId: String(entry?.rootId ?? ''), reason: sanitizeAiDisplayText(entry?.reason ?? '', 160) }))
      .map((entry: any) => ({ ...entry, candidate: rootMap.get(entry.rootId) }))
      .filter((entry: any) => entry.candidate && entry.reason && !configuredRoots.has(entry.candidate.path.toLowerCase()))
      .slice(0, 3)
      .map((entry: any) => ({ path: entry.candidate.path, reason: entry.reason, sizeBytes: entry.candidate.size }))
    const allowed = new Map(candidates.map((item) => [item.id, item]))
    const rawSelection: unknown[] = Array.isArray(data?.selection) ? data.selection : []
    const selection = rawSelection
      .map((entry: any) => ({ itemId: String(entry?.itemId ?? ''), reason: sanitizeAiDisplayText(entry?.reason ?? '', 160) }))
      .filter((entry) => allowed.has(entry.itemId) && entry.reason)
      .slice(0, 50)
    const selectionBytes = selection.reduce((sum, entry) => {
      const item = scan?.items.find((candidate) => candidate.id === entry.itemId)
      return sum + (item?.size ?? 0)
    }, 0)
    const knownTaskIds = this.ctx.cleaner.list().map((task: TaskDescriptor) => task.id)
    const suggestions = sanitizeSuggestionTasks(normalizeSuggestions(data?.suggestions), knownTaskIds)
    const ruleSuggestions = normalizeRuleSuggestions(data?.rules)
    // 模型漏写 summary 时给一个中性说明，避免结果区出现空白摘要（不冒充模型生成的内容）
    const summaryText = sanitizeAiDisplayText(data?.summary ?? '', 800).trim()
    const summary = summaryText || (suggestions.length ? `模型未返回摘要，本次共生成 ${suggestions.length} 条清理建议。` : '模型未返回摘要。')
    const analysis: AiAnalysis = {
      model: config.model,
      createdAt: Date.now(),
      summary,
      observations: config.includeObservations && Array.isArray(data?.observations)
        ? data.observations.slice(0, 5).map((item: unknown) => sanitizeAiDisplayText(item, 200))
        : [],
      suggestions,
      selection,
      rootSuggestions,
      selectionSummary: { count: selection.length, bytes: selectionBytes },
      ruleSuggestions,
      reasoning: parsed.reasoning ? sanitizeAiDisplayText(parsed.reasoning, REASONING_LIMIT) : undefined,
      usage: parsed.usage,
      latencyMs: result.latencyMs,
      shape: config.apiShape,
    }
    this.cache = analysis
    this.ctx.logger.info(
      'AI 分析完成：模型 %s（%s），%d 条建议，耗时 %d ms，token 输入 %d / 输出 %d（思维链 %d）',
      config.model,
      config.apiShape,
      suggestions.length,
      result.latencyMs,
      parsed.usage?.inputTokens ?? 0,
      parsed.usage?.outputTokens ?? 0,
      parsed.usage?.reasoningTokens ?? 0,
    )
    return analysis
  }
}

/** 从插件配置构造服务（便于测试与热重载） */
export function createAiService(ctx: Context, raw: Partial<AiConfig> | undefined): AiService {
  return new AiService(ctx, normalizeConfig(raw))
}

/** 提示模型额外给出新规则建议（可选字段） */
/** 让模型在候选列表内挑选清理项 */
/** 让模型建议新增扫描根（只能从候选 rootId 中选） */
export function extractToolArgsFromText(text: string): Record<string, any> | undefined {
  try {
    const data = extractJsonObject(text) as any
    if (data && typeof data === 'object' && (typeof data.code === 'string' || Array.isArray(data.files) || data.manifest)) {
      return data
    }
  } catch {
    // 不是 JSON 就交给代码提取逻辑
  }
  return undefined
}

export function extractPluginCode(text: string): string {
  const fenced = text.match(/```(?:js|javascript|mjs)?\s*([\s\S]*?)```/i)
  const raw = (fenced ? fenced[1] : text).trim()
  if (raw.startsWith('{')) {
    try {
      const data = JSON.parse(raw)
      if (typeof data?.code === 'string') return data.code.trim()
    } catch {}
  }
  return raw
}

/** 把模型输出的 dependencies 统一整理成 { 包名: 版本 }，非字符串项直接丢弃 */
export function normalizeDependencies(input: unknown): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const deps: Record<string, string> = {}
  for (const [name, version] of Object.entries(input as Record<string, unknown>)) {
    if (typeof version !== 'string') continue
    const key = String(name).trim()
    if (key) deps[key] = version.trim()
  }
  return deps
}

/** 把路径统一成包内 `/` 分隔形式（模型常输出 `client\\index.html` 或 `./index.mjs`） */
export function toPackagePath(value: unknown): string {
  let text = String(value ?? '').trim().replace(/\\/g, '/')
  while (text.startsWith('./')) text = text.slice(2)
  return text
}

/** 把模型输出的多文件插件包内容整理成 [{path, content}]（最多 30 个，丢弃非法路径/空内容/重复项） */
export function normalizePluginFiles(input: unknown): AiPluginFile[] {
  if (!Array.isArray(input)) return []
  const files: AiPluginFile[] = []
  const seen = new Set<string>()
  for (const item of input.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const filePath = toPackagePath(record.path)
    const content = typeof record.content === 'string' ? record.content : ''
    if (!filePath || !content) continue
    // 与安装端同一套路径规则：包内相对路径、不能越界、不能自带清单
    if (!isSafeRelativePath(filePath) || filePath === 'plugin.json') continue
    if (seen.has(filePath)) continue
    seen.add(filePath)
    files.push({ path: filePath, content })
  }
  return files
}

/** 把模型输出的 manifest 收下；明显的 entry 不合法时先清掉，交给 preparePluginDraft 按实际文件修复 */
export function normalizePluginManifest(input: unknown): PluginManifest | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined
  const manifest = { ...(input as Record<string, any>) } as Record<string, any>
  if ('entry' in manifest && !isSafeRelativePath(manifest.entry)) delete manifest.entry
  return manifest as PluginManifest
}

/* ------------------------------------------------------------------ */
/* 安装前置检查：让「生成结果」尽量一次就是可安装的 v2 插件包          */
/* ------------------------------------------------------------------ */

/** 与安装端 (ai-plugin-package.ts) 对齐的数量/体积上限 */
const MAX_DRAFT_FILES = 40
const MAX_DRAFT_FILE_BYTES = 256 * 1024
const MAX_DRAFT_TOTAL_BYTES = 4 * 1024 * 1024
/** 生成插件允许 import 的 Node 内置模块（与 checkPluginSource 的契约一致） */
const ALLOWED_NODE_MODULES = new Set([
  'node:fs',
  'node:fs/promises',
  'node:path',
  'node:os',
  'node:url',
  'node:util',
  'node:crypto',
])
/** 模型常见的「省略/占位」写法：这类代码装得上也跑不了，直接要求重试 */
const PLACEHOLDER_RE = /(?:\/\/|\/\*|#)\s*(?:\.\.\.|省略|TODO|FIXME|待补充|placeholder)|(?:此处|以下|后面)省略|占位符/i
/** 生成插件的脚本文件（入口/相对模块），HTML/CSS/JSON 不做脚本契约检查 */
function isScriptFile(filePath: string): boolean {
  return /\.(?:mjs|js|ts)$/i.test(filePath)
}

/** 提取一段代码里的 import/require/动态 import 说明符（与 checkPluginSource 同规则） */
function scriptImportSpecifiers(code: string): string[] {
  const found: string[] = []
  const patterns = [
    /^\s*import\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ]
  for (const pattern of patterns) {
    for (const match of String(code ?? '').matchAll(pattern)) {
      if (match[1]) found.push(match[1])
    }
  }
  return [...new Set(found)]
}

/** 把包内相对 import 解析成 files 里的路径（支持省略扩展名与 /index 约定） */
function resolveRelativeModule(fromPath: string, specifier: string, paths: readonly string[]): string | undefined {
  const baseSegments = fromPath.split('/').slice(0, -1)
  const segments = [...baseSegments]
  for (const part of specifier.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!segments.length) return undefined
      segments.pop()
      continue
    }
    segments.push(part)
  }
  const base = segments.join('/')
  if (!base) return undefined
  const candidates = [base, `${base}.mjs`, `${base}.js`, `${base}/index.mjs`, `${base}/index.js`]
  return candidates.find((candidate) => paths.includes(candidate))
}

export interface PluginDraftPrepInput {
  /** 模型 emit_plugin 里的 code 字段 */
  code?: unknown
  /** 从纯文本输出里兜底提取的单文件代码 */
  fallbackCode?: string
  /** 模型 emit_plugin 里的 files 字段（原样） */
  files?: unknown
  /** 模型 emit_plugin 里的 manifest 字段（原样） */
  manifest?: unknown
  /** 模型 emit_plugin 里的 dependencies 字段（原样） */
  dependencies?: unknown
}

export interface PluginDraftPrepResult {
  ok: boolean
  /** 阻断性问题：应带着这些信息让模型重试，而不是把草稿交给用户 */
  errors: string[]
  /** 已自动修正的项（如实写进 notes，让用户知道清单被改过） */
  warnings: string[]
  code: string
  files: AiPluginFile[]
  entry: string
  dependencies: Record<string, string>
  manifest?: PluginManifest
}

/**
 * 把模型输出归一成「可安装草稿」：修 manifest.entry/client、补单文件 files、
 * 检查路径/体积/占位符/依赖/相对 import，并复用宿主的 checkPluginSource 静态契约。
 * 纯函数、不发起网络/不落盘，便于单测；不替代安装端的最终校验。
 */
export function preparePluginDraft(input: PluginDraftPrepInput): PluginDraftPrepResult {
  const errors: string[] = []
  const warnings: string[] = []
  const dependencies = normalizeDependencies(input.dependencies)
  errors.push(...validatePluginDependencies(dependencies))

  const codeCandidate =
    typeof input.code === 'string' && input.code.trim() ? input.code.trim() : String(input.fallbackCode ?? '').trim()

  let files = normalizePluginFiles(input.files)
  const rawFileCount = Array.isArray(input.files) ? input.files.length : 0
  if (rawFileCount > 0 && files.length < rawFileCount) {
    errors.push(
      'files 中存在非法条目：path 必须是包内相对路径（用 / 分隔，不能含 ..、盘符、反斜杠或 plugin.json），content 不能为空',
    )
  }
  if (!files.length && codeCandidate && /export\s+(?:async\s+)?function\s+apply|export\s+default|export\s+const\s+name\s*=/.test(codeCandidate)) {
    // 历史行为：模型只给单文件 code。包装成 v2 包的入口文件，安装/落盘路径保持不变。
    files = [{ path: 'index.mjs', content: codeCandidate }]
    warnings.push('模型只给单文件代码，已包装为入口文件 index.mjs')
  }
  if (!files.length) {
    errors.push('模型没有返回有效的插件文件：请输出 files 数组（至少包含入口文件 index.mjs）或单文件 code')
    return { ok: false, errors: [...new Set(errors)], warnings, code: '', files: [], entry: 'index.mjs', dependencies }
  }

  const availablePaths = files.map((file) => file.path)
  let manifest: PluginManifest | undefined
  if (input.manifest && typeof input.manifest === 'object' && !Array.isArray(input.manifest)) {
    const repaired: Record<string, any> = { ...(input.manifest as Record<string, any>) }
    const scriptFiles = files.filter((file) => isScriptFile(file.path) && !file.path.startsWith('client/')).map((file) => file.path)
    const fallbackEntry =
      (scriptFiles.includes('index.mjs') ? 'index.mjs' : scriptFiles[0]) ?? availablePaths.find((item) => isScriptFile(item))
    const declaredEntry = typeof repaired.entry === 'string' ? toPackagePath(repaired.entry) : ''
    if (!declaredEntry || !isSafeRelativePath(declaredEntry) || !availablePaths.includes(declaredEntry)) {
      if (fallbackEntry) repaired.entry = fallbackEntry
      else delete repaired.entry
      if (declaredEntry) warnings.push(`manifest.entry「${declaredEntry}」不在 files 中，已修正为 ${fallbackEntry ?? '（无）'}`)
    }
    const client = repaired.client
    if (client && typeof client === 'object' && client.mode === 'page') {
      const clientEntry = typeof client.entry === 'string' ? toPackagePath(client.entry) : ''
      if (!clientEntry || !availablePaths.includes(clientEntry)) {
        repaired.client = availablePaths.includes('client/index.html')
          ? { mode: 'page', entry: 'client/index.html' }
          : { mode: 'declarative' }
        warnings.push('manifest.client 指向的页面不存在，已按实际文件修正')
      }
    }
    // 依赖以 emit_plugin.dependencies 为准：两边不一致会导致安装端按清单装错依赖
    if (Object.keys(dependencies).length > 0 || repaired.dependencies !== undefined) repaired.dependencies = dependencies
    manifest = repaired as unknown as PluginManifest
  }

  const entry =
    manifest && isSafeRelativePath(manifest.entry) && availablePaths.includes(manifest.entry)
      ? manifest.entry
      : availablePaths.find((item) => item === 'index.mjs') ??
        availablePaths.find((item) => isScriptFile(item)) ??
        ''
  const entryFile = files.find((file) => file.path === entry)
  if (!entryFile) {
    errors.push('找不到可用的入口文件：files 里必须有 .mjs/.js 入口（例如 index.mjs）')
    return { ok: false, errors: [...new Set(errors)], warnings, code: '', files, entry: entry || 'index.mjs', dependencies, ...(manifest ? { manifest } : {}) }
  }

  // 文件数量/体积上限与安装端一致（安装端超限会直接拒绝，这里提前反馈）
  if (files.length > MAX_DRAFT_FILES) errors.push(`插件包文件数超过上限（${MAX_DRAFT_FILES}）`)
  let totalBytes = 0
  for (const file of files) {
    const bytes = Buffer.byteLength(file.content, 'utf8')
    totalBytes += bytes
    if (bytes > MAX_DRAFT_FILE_BYTES) errors.push(`文件过大（>${MAX_DRAFT_FILE_BYTES} 字节）：${file.path}`)
  }
  if (totalBytes > MAX_DRAFT_TOTAL_BYTES) errors.push(`插件包总体积超过上限（${MAX_DRAFT_TOTAL_BYTES} 字节）`)
  for (const file of files) {
    if (isScriptFile(file.path) && PLACEHOLDER_RE.test(file.content)) {
      errors.push(`文件 ${file.path} 含省略/占位内容，必须输出完整可运行代码`)
    }
  }

  const code = entryFile.content
  if (!errors.length) {
    const check = checkPluginSource(code, {
      dependencies,
      mode: 'native',
      allowRelativeImports: files.length > 1,
    })
    errors.push(...check.errors)
    warnings.push(...check.warnings)
  }
  // 非入口模块也做 import/相对路径检查：安装端只检查入口，否则运行时才会炸
  for (const file of files) {
    if (file.path === entry || !isScriptFile(file.path)) continue
    for (const specifier of scriptImportSpecifiers(file.content)) {
      if (ALLOWED_NODE_MODULES.has(specifier)) continue
      if (specifier.startsWith('.')) {
        if (!resolveRelativeModule(file.path, specifier, availablePaths)) {
          errors.push(`文件 ${file.path} 引用了不存在的相对模块「${specifier}」`)
        }
        continue
      }
      if (specifier.startsWith('@cordisjs/') || specifier.startsWith('@cordclean/')) {
        errors.push(`文件 ${file.path} 不能 import 框架内部包「${specifier}」`)
        continue
      }
      const packageName = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]
      if (!Object.prototype.hasOwnProperty.call(dependencies, packageName)) {
        errors.push(`文件 ${file.path} import 了未声明的包「${specifier}」，请在 dependencies 中声明`)
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
    code,
    files,
    entry,
    dependencies,
    ...(manifest ? { manifest } : {}),
  }
}

function extractDependenciesFromText(text: string): Record<string, string> {
  const fenced = text.match(/```(?:json|js|javascript|mjs)?\s*([\s\S]*?)```/i)
  const raw = (fenced ? fenced[1] : text).trim()
  if (!raw.startsWith('{')) return {}
  try {
    const data = JSON.parse(raw)
    return normalizeDependencies(data?.dependencies)
  } catch {
    return {}
  }
}

export const PLUGIN_KINDS: PluginKind[] = ['cleaner', 'widget', 'active', 'desktop', 'integration']

export function pickPluginKind(value: unknown): PluginKind {
  return PLUGIN_KINDS.includes(value as PluginKind) ? (value as PluginKind) : 'cleaner'
}

function extractKindFromText(text: string): string {
  const fenced = text.match(/```(?:json|js|javascript|mjs)?\s*([\s\S]*?)```/i)
  const raw = (fenced ? fenced[1] : text).trim()
  if (!raw.startsWith('{')) return ''
  try {
    const data = JSON.parse(raw)
    return typeof data?.kind === 'string' ? data.kind : ''
  } catch {
    return ''
  }
}

function extractKindFromCode(code: string): string {
  const matched = code.match(/export\s+const\s+kind\s*=\s*['"]([a-zA-Z-]+)['"]/)
  return matched?.[1] ?? ''
}

/** 与运行时同一个解析器做语法检查（异步，不阻塞主线程） */
export function checkPluginSyntax(text: string): Promise<string | null> {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cordclean-ai-plugin-'))
  const file = path.join(dir, 'check.mjs')
  writeFileSync(file, text, 'utf8')
  return new Promise((resolve) => {
    let stderr = ''
    let stdout = ''
    let settled = false
    const child = spawn(process.execPath, ['--check', file], {
      windowsHide: true,
      // Electron 主进程里 process.execPath 是 electron.exe；不设这个变量会启动
      // Electron 窗口而不是 Node 语法检查，表现为一直超时。
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    })
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try {
        child.kill()
      } catch {}
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {}
      resolve('语法检查超时（10 秒）')
    }, 10_000)
    child.stderr?.on('data', (chunk) => (stderr += String(chunk)))
    child.stdout?.on('data', (chunk) => (stdout += String(chunk)))
    child.on('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve('语法检查无法执行：' + error.message)
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {}
      if (code === 0) return resolve(null)
      const raw = (stderr || stdout || 'node --check 返回非零退出码').trim()
      resolve(raw.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 4).join(' ') || 'node --check 返回非零退出码')
    })
  })
}
export const PLUGIN_TOOL = {
  name: 'emit_plugin',
  description: '输出一个完整可运行的原生 Cordis 通用插件源码与 npm 依赖声明；可选输出多文件插件包（manifest + files）',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'kebab-case 插件名' },
      description: { type: 'string', description: '一句话说明插件功能，会显示在插件页' },
      kind: {
        type: 'string',
        enum: ['cleaner', 'widget', 'active', 'desktop', 'integration'],
        description: '插件类型：cleaner 清理任务 / widget 声明式 UI 卡片 / active 后台生命周期',
      },
      code: {
        type: 'string',
        description: '可选：入口文件源码副本；推荐直接放在 files 的入口文件中，code 可省略',
      },
      notes: { type: 'string', description: '简要说明' },
      dependencies: {
        type: 'object',
        description: 'npm 依赖（包名 → semver），无依赖时输出 {}；最多 8 个',
        additionalProperties: { type: 'string' },
      },
      manifest: {
        type: 'object',
        description:
          '可选：v2 插件包清单（apiVersion:2、engines.cordclean、kind、entry、permissions、client）。不输出时由宿主自动合成',
      },
      files: {
        type: 'array',
        description: '必填：多文件插件包内容（不含 plugin.json），path 相对包目录；必须包含入口文件 index.mjs（或 manifest.entry），页面放 client/index.html',
        items: {
          type: 'object',
          properties: {
            path: { type: 'string', description: '相对包目录的路径，例如 index.mjs / client/index.html' },
            content: { type: 'string' },
          },
          required: ['path', 'content'],
        },
      },
    },
    required: ['name', 'files'],
  },
}

export const PLUGIN_SYSTEM_PROMPT = [
  'Cordis 工程架构：默认生成原生 Cordis v2 多文件插件包（index.mjs 入口 + 可选 lib/ 与 client/），不是独立 Node 脚本或旧式 worker。',
  '你是 Cordis 通用插件工程师。必须调用 emit_plugin 工具，输出 JSON 对象：{ "name": "kebab-case", "description": "一句话说明插件功能", "kind": "cleaner|widget|active|desktop|integration", "manifest": {...v2 清单...}, "files": [{"path":"index.mjs","content":"完整 ESM 源码"}, ...], "dependencies": {"包名":"版本"}, "notes": "简要说明" }。',
  '【JSON 必须能被严格解析】输出必须是单个合法 JSON 对象：代码/HTML 字符串里的双引号写成 \\"，换行写成 \\n，不要输出裸换行、注释或 Markdown 围栏。JSON 解析失败会导致整次生成作废。',
  '【代码必须完整】files 里每个 content 都是可直接运行/安装的完整文件，禁止 TODO、省略号（...）、「此处省略」「同上」等占位内容；入口文件必须包含完整的 apply(ctx)，括号必须闭合。',
  '【示例骨架，只需结构正确，内容按需求填写】{"name":"demo-plugin","description":"清理演示缓存","kind":"cleaner","manifest":{"apiVersion":2,"engines":{"cordclean":"^0.6.0"},"kind":"cleaner","entry":"index.mjs","permissions":{"services":["cleaner","system"],"fsRoots":[],"network":false,"subprocess":false}},"files":[{"path":"index.mjs","content":"export const name = \'demo-plugin\'\\nexport const description = \'清理演示缓存\'\\nexport const kind = \'cleaner\'\\nexport const inject = [\'cleaner\', \'system\']\\nexport function apply(ctx) { ctx.cleaner.define({ id: \'demo-cache\', name: \'演示缓存\', category: \'apps\', risk: \'safe\', defaultSelected: false, targets: [], scan(scan) { /* 只 emit 候选，不要删除文件 */ } }) }"}],"dependencies":{},"notes":"演示"}',
  '入口 code 是原生 Cordis ESM 模块（插件包可包含多个辅助模块）：export const name = "kebab-case"; export const description = "一句话"; export const kind = "cleaner|widget|active|desktop|integration"; 按需 export const inject = ["ui"] / ["cleaner"] / ["window"]; export function apply(ctx) { ... }。不要使用 export default 普通对象，也不要使用 setup()。',
  'widget/active/desktop 必须提供至少一个 commands 项（例如“刷新数据”“运行自检”），并在 apply 中用 ctx.ui.command(name, rpcID, handler) 注册；插件页没有手动命令时用户无法触发插件功能。cleaner 可不提供命令。',
  '插件按需声明 inject：用 ctx.ui 必须 inject 包含 "ui"；注册清理任务必须 inject 包含 "cleaner"；桌面窗口/托盘必须 inject 包含 "window"；使用 ctx.settings/system/pathPolicy 也必须分别 inject。Cordis 在未声明 inject 时读取 ctx 属性会直接抛错，禁止用 if (ctx.cleaner) / if (ctx.system) 这种方式探测能力；只使用 inject 中声明的服务。',
  'cleaner 类型：在 apply 中 ctx.cleaner.define({ id, name, category, risk, defaultSelected:false, targets:[...], scan(scan){ ... } })。scan 只读取目录并 scan.emit({ path, kind:"file"|"folder", size })，不要删除/修改文件。',
  'widget 类型：export const contributes = { overviewCards: [{ id, title, type:"metric|text|list|progress", resolve:"数据ID", refreshMs }] }；在 apply 中用 ctx.effect(() => ctx.ui.resolve(name, "数据ID", async () => ({ value: ... }))) 提供数据。宿主只渲染声明式卡片，禁止操作 DOM。',
  'overviewCards 的数据返回格式必须匹配类型：metric → { value: string|number, unit? }；text → { text } 或字符串；list → string[] 或 { items: string[] }；progress → { value: number, max: number }。不要用 { value: string[] } 表示列表，否则卡片会空白。',
  '也可以贡献 statusItems（状态栏）与 commands（插件页按钮）：statusItems 项使用 { id, label, resolve, tone }（label 是显示文字，不要用 title）；commands 项必须使用 { id, title, rpc }，title 是按钮文字，不要用 label。',
  '如确实需要自定义页面，可在 contributes.pages 中提供 mode:"iframe" 的自包含 HTML；页面内不能访问宿主 DOM，只能通过 postMessage 的 cordclean/plugin-page 协议请求 resolve 数据。',
  '【客户端页面 bridge 必须严格匹配】需要数据时只能使用：window.parent.postMessage({ type: "cordclean/plugin-page", method: "resolve", id: requestId, resolverId: "数据ID", params: {} }, "*")；监听 message，回包为 { type: "cordclean/plugin-page-result", id: requestId, ok: true, value } 或 { ok:false, error }。resolverId 必须与入口代码中 ctx.ui.resolve(name, "同一ID", fn) 完全一致。禁止使用 action/key/dataId/requestId/channel/source 等自定义字段（宿主不会识别）。只允许用 requestId 关联回包。',
  '【默认多文件 v2 插件包】优先输出 manifest（v2 清单：apiVersion:2、engines.cordclean、kind、entry、permissions{services,fsRoots,network,subprocess}、client、dependencies）与 files 数组（[{path,content}]），而不是只给单文件 code；即使只有入口文件也建议输出 files:[{path:"index.mjs",content:code}]。path 用 / 分隔且必须在包内；manifest.entry 必须出现在 files 中；code 字段与入口文件内容保持一致。',
  '【需要自定义 UI 时必须多文件】只要插件需要独立客户端页面（图表、表单、iframe 页面），必须输出 client/index.html（自包含 HTML，不引用外部资源）并在 manifest.client 写 { "mode":"page","entry":"client/index.html" }；页面通过上面的 cordclean/plugin-page bridge 取数据（type/method/resolverId 一字不差），不能访问宿主 DOM。不要用单文件 code 里拼接 HTML 代替 client/index.html。纯静态页面可以完全不使用 bridge。',
  '【强制】files 数组必填：至少包含入口文件 index.mjs（如 manifest.entry 指定其他文件名则必须包含该文件）；即使只有一个文件也必须用 files 输出。manifest 必须提供 apiVersion:2、engines.cordclean、kind、entry、permissions；需要页面时必须再放 client/index.html 并写 manifest.client {"mode":"page","entry":"client/index.html"}。禁止只输出单文件 code 而不给 files。',
  '【命令注册必须完全匹配】contributes.commands 里每一项的 id（不是 title、不是 rpc 字段）就是命令 ID；在 apply 中必须用 ctx.ui.command(name, "同一个 id", handler) 注册，第一个参数是插件 name，第二个参数必须与 contributes.commands[].id 一字不差。不要用命令的中文标题或 rpc 字段作为 ctx.ui.command 的第二个参数。示例：contributes.commands=[{id:"run-selfcheck",title:"运行自检"}]; apply 中 ctx.ui.command(name,"run-selfcheck",handler)。',
  'active 类型：在 apply 中用 ctx.effect(() => { const timer = setInterval(...); return () => clearInterval(timer) }) 注册后台逻辑，并用 ctx.ui.emit(name, 事件名, 数据) 主动刷新界面、ctx.ui.notify(name, { title, message, level }) 弹通知；通过 ctx.on/ctx.emit 订阅事件。',
  'desktop 类型：用 ctx.window.open(name, { id, html, width, height, transparent, alwaysOnTop, clickThrough }) 打开独立悬浮窗口（仅 Electron 桌面壳可用）；用 ctx.window.createTray(name, { tooltip, items, onSelect }) 创建托盘。窗口 HTML 是自包含的，不能用 Node/宿主 DOM。',
  'dependencies 为空对象 {} 表示零依赖；需要第三方能力时声明 npm 包（最多 8 个），版本必须是 semver（如 "^3.3.2"），安装时由用户确认并下载。禁止 file:/git/URL/路径规格；优先纯 JS 包，避免需要本地编译的原生模块。',
  '代码可以 import 已声明的第三方包；也允许 import node:fs / node:fs/promises / node:path / node:os / node:url / node:util / node:crypto。禁止 import @cordisjs/*、@cordclean/* 或未在 dependencies 声明的包，也不要使用 defineCleanerPlugin。',
  '禁止：child_process、process.exit、fs.rm / rmSync / unlink / rmdir、直接删除文件、网络请求、在插件里执行 npm install、process.env 读取密钥。删除一律交给内核（只 emit 候选）。',
  '清理目标的路径模板：%TEMP%、%USERPROFILE%、%LOCALAPPDATA%、%APPDATA%、%WINDIR%；代码里用 ctx.system.env.get("TEMP") 等取实际路径，不要硬编码用户名。',
  '用 ctx.logger 记录关键日志；除了 JSON 外不要输出解释性文字。',
].join('\n')
export const PLUGIN_USER_PREFIX = '需求：'

const ROOT_HINT =
  '\n\n如果发现「用户目录下某一级目录体积很大、但不在当前扫描根里」，请输出 roots 数组（最多 3 条）：' +
  '[{"rootId":"候选里的 rootId","reason":"为什么建议加入扫描范围（中文，30 字内）"}]。' +
  'rootId 必须逐字来自候选列表；没有把握就输出空数组。新增扫描根需要用户确认后才会生效。'

const SELECTION_HINT =
  '\n\n另外，请从上面「候选清理项」中挑选你认为值得清理的项，输出 selection 数组（最多 30 条）：' +
  '[{"itemId":"候选里的 id","reason":"为什么建议清理（中文，30 字内）"}]。' +
  'itemId 必须逐字来自候选列表；不确定就少选或不选。只依据体积、风险等级与任务归类判断，不要臆造路径。'

const RULE_HINT =
  '\n\n如果发现有价值、但当前规则库未覆盖的可重建缓存，请另外输出 rules 数组（最多 5 条）：' +
  '[{"name":"名称","category":"分类key","risk":"safe|caution|risky","target":{"type":"clear_dir","path":"%LOCALAPPDATA%/某软件/Cache"},"reason":"依据"}]；没有则输出 "rules": []。' +
  '只建议可重建的缓存，不得建议删除用户数据。'

function positiveRuleNumber(value: unknown, max: number): number | undefined {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return undefined
  return Math.min(max, Math.max(1, Math.trunc(number)))
}

/** 把 AI 给出的 rules 规范化成可校验的建议（最多 5 条） */
export function normalizeRuleSuggestions(input: unknown): AiRuleSuggestion[] {
  if (!Array.isArray(input)) return []
  const output: AiRuleSuggestion[] = []
  for (const item of input.slice(0, 5)) {
    if (!item || typeof item !== 'object') continue
    const target = (item as any).target
    if (!target || typeof target !== 'object') continue
    if (!RULE_TARGET_TYPES.includes(target.type) || !SUPPORTED_RULE_TYPES.includes(target.type)) continue
    if (!target.path && !target.paths?.length && !target.base && !target.bases?.length) continue
    const rawRisk = (item as any).risk
    const risk: RiskLevel = rawRisk === 'safe' || rawRisk === 'caution' || rawRisk === 'risky' ? rawRisk : 'caution'
    output.push({
      name: sanitizeAiDisplayText((item as any).name ?? 'AI 建议规则', 60),
      category: sanitizeAiDisplayText((item as any).category ?? 'ai-custom', 40),
      categoryLabel: sanitizeAiDisplayText((item as any).categoryLabel ?? (item as any).category ?? 'AI 建议', 40),
      risk,
      target: {
        type: target.type,
        ...(target.path ? { path: String(target.path).slice(0, 1024) } : {}),
        ...(Array.isArray(target.paths) ? { paths: target.paths.map(String).filter((value: string) => value.trim()).slice(0, 20) } : {}),
        ...(target.base ? { base: String(target.base).slice(0, 1024) } : {}),
        ...(Array.isArray(target.bases) ? { bases: target.bases.map(String).filter((value: string) => value.trim()).slice(0, 20) } : {}),
        ...(target.pattern ? { pattern: String(target.pattern).slice(0, 256) } : {}),
        ...(Array.isArray(target.names) ? { names: target.names.map(String).filter((value: string) => value.trim()).slice(0, 100) } : {}),
        ...(target.action === 'clear' || target.action === 'delete' ? { action: target.action } : {}),
        ...(positiveRuleNumber(target.olderThanDays, 36500) !== undefined ? { olderThanDays: positiveRuleNumber(target.olderThanDays, 36500) } : {}),
        ...(positiveRuleNumber(target.minSizeMb, 1_048_576) !== undefined ? { minSizeMb: positiveRuleNumber(target.minSizeMb, 1_048_576) } : {}),
        ...(positiveRuleNumber(target.maxDepth, 64) !== undefined ? { maxDepth: positiveRuleNumber(target.maxDepth, 64) } : {}),
      },
      reason: sanitizeAiDisplayText((item as any).reason ?? '', 160),
    })
  }
  return output
}
