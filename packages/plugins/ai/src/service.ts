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
import { extractJsonObject, estimateTokens, fitContextSectionsToBudget, normalizeRuleEvalResults, normalizeSuggestions, sanitizeAiDisplayText, sanitizeSuggestionTasks } from './response.ts'
import type { RuleEvalInput, RuleEvalResult } from './response.ts'
import { PLUGIN_KINDS, PLUGIN_SYSTEM_PROMPT, PLUGIN_TOOL, PLUGIN_USER_PREFIX, ROOT_HINT, RULE_HINT, SELECTION_HINT, checkPluginSyntax, extractDependenciesFromText, extractKindFromCode, extractKindFromText, extractPluginCode, extractToolArgsFromText, normalizeDependencies, normalizePluginFiles, normalizePluginManifest, normalizeRuleSuggestions, pickPluginKind, preparePluginDraft } from './draft.ts'

/** 思维链截断长度（界面展示用） */
const REASONING_LIMIT = 20_000
/** 模型列表缓存时间 */
const MODEL_CACHE_MS = 5 * 60_000
export { extractJsonObject, estimateTokens, fitContextSectionsToBudget, normalizeRuleEvalResults, normalizeSuggestions, sanitizeAiDisplayText, sanitizeSuggestionTasks, toAiEvaluatorResult } from './response.ts'
export type { AiContextBudgetResult, RuleEvalInput, RuleEvalResult } from './response.ts'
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

export { PLUGIN_KINDS, PLUGIN_SYSTEM_PROMPT, PLUGIN_TOOL, PLUGIN_USER_PREFIX, checkPluginSyntax, extractPluginCode, extractToolArgsFromText, normalizeDependencies, normalizePluginFiles, normalizePluginManifest, pickPluginKind, preparePluginDraft, normalizeRuleSuggestions, toPackagePath } from './draft.ts'
export type { PluginDraftPrepInput, PluginDraftPrepResult } from './draft.ts'
