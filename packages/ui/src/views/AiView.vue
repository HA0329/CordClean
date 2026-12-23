<script setup lang="ts">
import CcButton from '../components/ui/CcButton.vue'
import CcInput from '../components/ui/CcInput.vue'
import CcModal from '../components/ui/CcModal.vue'
defineOptions({ name: 'AiView' })
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue"
import { ElMessage, ElMessageBox } from 'element-plus'
import { AI_INTERFACE_LIMITS, RISK_META, formatBytes, formatTime } from '@cordclean/shared'
import AppIcon from '../components/icons/AppIcon.vue'
import AiFlowSteps from '../components/AiFlowSteps.vue'
import AiInterfaceSettingsCard from '../components/AiInterfaceSettingsCard.vue'
import type { AiFlowStep } from './ai-flow.ts'
import {
  analyzeAi,
  cancelAi,
  startClean,
  refreshHistory,
  refreshQuarantine,
  applyAiRule,
  aiPluginConfig,
  enableAiPlugin,
  fetchAiModels,
  fetchEgress,
  probeAi,
  refreshAiStatus,
  refreshPlugins,
  saveAiConfig,
  dryRunAiRule,
  draftAiPlugin,
  validateAiPlugin,
  installAiPlugin,
  patchSettings,
  state,
} from '../api/store.ts'
import {
  aiSetupGuide,
  aiViewPhase,
  analyzeGate,
  classifyAiError,
  describeStreamActivity,
  redactSensitiveText,
  aiModelCapabilityAdvisories,
} from './ai-view-model.ts'
import type { AiErrorActionId, AiErrorInfo, AiSetupActionId } from './ai-view-model.ts'

/** 推荐地址：切换形态时一键填入 */
const RECOMMENDED_BASE: Record<string, string> = {
  chat: 'https://api.deepseek.com',
  messages: 'https://api.deepseek.com/anthropic',
  responses: 'https://api.deepseek.com',
}

const SHAPES = [
  { value: 'chat', label: 'chat（OpenAI Chat Completions）', hint: 'POST /chat/completions，DeepSeek 默认形态' },
  { value: 'messages', label: 'messages（Anthropic Messages）', hint: 'POST /anthropic/v1/messages' },
  { value: 'responses', label: 'responses（OpenAI Responses）', hint: 'POST /responses' },
]
const EFFORTS = [
  { value: 'auto', label: 'auto（不干预，用接口默认值）' },
  { value: 'off', label: 'off（关闭思考，最快）' },
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium（映射为 high）' },
  { value: 'high', label: 'high' },
  { value: 'max', label: 'max' },
]
const JSON_MODES = [
  { value: 'auto', label: 'auto（接口支持就启用）' },
  { value: 'on', label: 'on' },
  { value: 'off', label: 'off' },
]

const extra = ref('')
const running = computed(() => state.busy)
const saving = ref(false)
const probing = ref(false)
const loadingModels = ref(false)
const showAdvanced = ref(false)
const showReasoning = ref(false)
const formError = ref('')

const form = reactive({
  apiShape: 'chat',
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-flash',
  effort: 'auto',
  stream: true,
  jsonMode: 'auto',
  maxInputTokens: Number(AI_INTERFACE_LIMITS.maxInputTokens.default),
  maxTokens: Number(AI_INTERFACE_LIMITS.maxTokens.default),
  timeoutMs: Number(AI_INTERFACE_LIMITS.timeoutMs.default),
  apiKey: '',
  asEvaluator: false,
  systemPrompt: '',
  contextProviders: [] as string[],
  extraBody: '',
  extraHeaders: '',
})

/**
 * 表单是否被用户改动过。
 * 用于避免「分析完成后刷新 aiStatus / 插件列表」触发的配置回填把未保存的配置覆盖回默认值。
 * 使用 sync 刷新：syncFromConfig 的写入靠 syncingForm 抑制，不会误标脏。
 */
const formDirty = ref(false)
/** syncFromConfig 写入表单期间抑制 dirty 标记 */
let syncingForm = false
watch(
  form,
  () => {
    if (!syncingForm) formDirty.value = true
  },
  { deep: true, flush: 'sync' },
)

const onlineAi = computed(() => (state.settings as any).privacy?.onlineAi !== false)
const egress = ref<{ stats: { requests: number; bytes: number; tokens: number }; records: any[] } | null>(null)
const egressOpen = ref(false)
const available = computed(() => state.aiStatus.available)
const configured = computed(() => state.aiStatus.configured)
const analysis = computed(() => state.ai)
const probe = computed(() => state.aiProbe ?? state.aiStatus.lastProbe)
const modelOptions = computed(() => state.aiModels)
const currentModel = computed(() => modelOptions.value.find((model) => model.id === form.model))
const modelCapabilityHints = computed(() => aiModelCapabilityAdvisories({
  model: currentModel.value,
  requestedEffort: form.effort,
  requestedMaxTokens: Number(form.maxTokens),
  requestedMaxInputTokens: Number(form.maxInputTokens),
  hasImage: Boolean(visionImage.value),
}))
/** 模型名手动输入模式：候选列表不可用/想用任意模型名时切换成普通输入框 */
const manualModel = ref(false)

/* ------------------------------------------------------------------ */
/* 引导态 / 分析门禁 / 结构化错误（纯逻辑在 ai-view-model.ts）          */
/* ------------------------------------------------------------------ */

/** 已有可用凭据：已保存的配置 / 环境变量，或界面里刚填还没保存的 Key */
const hasKey = computed(() => configured.value || !!form.apiKey.trim())

/** 页面顶部引导：插件未启用 / 隐私关闭 / 缺 Key / 缺模型 / 探测失败 / 自定义模型 */
const setupGuide = computed(() =>
  aiSetupGuide({
    available: available.value,
    configured: hasKey.value,
    onlineAi: onlineAi.value,
    model: form.model,
    modelIds: modelOptions.value.map((model) => model.id),
    probe: probe.value ? { ok: probe.value.ok, error: probe.value.error } : undefined,
  }),
)

/** 「开始分析」门禁：不可用时必须有可读原因（按钮 tooltip 与提示共用） */
const runGate = computed(() =>
  analyzeGate({
    available: available.value,
    configured: hasKey.value,
    onlineAi: onlineAi.value,
    running: running.value,
    saving: saving.value,
  }),
)

/** 最近一次分析失败的结构化原因；成功或重新发起后清空 */
const analyzeError = ref<AiErrorInfo | null>(null)
/** 用户点过「取消生成」：底层可能表现为超时/中断，分类时优先归为「已取消」 */
let cancelRequested = false
const analyzeElapsed = ref(0)
let analyzeElapsedTimer: ReturnType<typeof setInterval> | null = null

function startAnalyzeElapsed(): void {
  stopAnalyzeElapsed()
  analyzeElapsed.value = 0
  analyzeElapsedTimer = setInterval(() => {
    analyzeElapsed.value += 1
  }, 1000)
}

function stopAnalyzeElapsed(): void {
  if (analyzeElapsedTimer) {
    clearInterval(analyzeElapsedTimer)
    analyzeElapsedTimer = null
  }
}

/** 分析进行中的一行状态：已接收字符 / 思维链 / 用时（流式异常结束时用户能看出进度） */
const streamActivity = computed(() =>
  describeStreamActivity({
    textChars: state.aiStream.length,
    reasoningChars: state.aiStreamReasoning.length,
    elapsedSeconds: analyzeElapsed.value,
  }),
)

/** 空状态 / 加载 / 错误 / 结果阶段（有旧结果时优先展示结果，不白屏） */
const viewPhase = computed(() =>
  aiViewPhase({
    available: available.value,
    configured: hasKey.value,
    onlineAi: onlineAi.value,
    busy: running.value,
    hasAnalysis: Boolean(analysis.value),
    hasError: Boolean(analyzeError.value),
  }),
)

/** 全流程状态条：配置 → 输入 → 分析 → 审阅（只读状态，不承担操作）。 */
const aiFlowSteps = computed<AiFlowStep[]>(() => {
  const ready = available.value && hasKey.value && onlineAi.value
  const result = analysis.value
  const failed = Boolean(analyzeError.value)
  const contextCount = form.contextProviders.length
  const promptSuffix = form.systemPrompt.trim() ? ' · 自定义提示词' : ''
  return [
    {
      id: 'setup',
      label: '配置接口',
      state: ready ? 'done' : 'active',
      hint: ready ? `${form.apiShape} · ${form.model || '—'}` : setupGuide.value.title,
    },
    {
      id: 'input',
      label: '准备输入',
      state: running.value || result ? 'done' : ready ? 'active' : 'todo',
      hint: `上下文 ${contextCount} 项${visionImage.value ? ' · 截图' : ''}${promptSuffix}`,
    },
    {
      id: 'analyze',
      label: '发起分析',
      state: running.value ? 'active' : failed && !result ? 'error' : result ? 'done' : 'todo',
      hint: running.value ? streamActivity.value : result ? `完成于 ${formatTime(result.createdAt)}` : failed ? '分析失败，可重试' : '点击开始分析',
    },
    {
      id: 'review',
      label: '审阅建议',
      state: running.value ? 'todo' : result ? 'active' : 'todo',
      hint: result
        ? `${result.suggestions.length} 条建议 · ${result.selectionSummary?.count ?? result.selection?.length ?? 0} 项推荐清理`
        : '人工确认后才会执行',
    },
  ]
})

const analysisAnchor = ref<HTMLElement>()
function scrollToAnalysis(): void {
  analysisAnchor.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** 已自动拉取模型列表的配置指纹：同一配置只自动拉一次（手动「获取模型」不受限） */
let autoModelsKey = ''

/** 当前 AI 配置指纹（形态 / 地址 / 模型 / 是否已有凭据） */
function aiConfigFingerprint(): string {
  const config = aiPluginConfig()
  const status = state.aiStatus
  const shape = String(config.apiShape ?? status.shape ?? 'chat')
  const baseUrl = String(config.baseUrl ?? status.baseUrl ?? '')
  const model = String(config.model ?? status.model ?? '')
  return `${shape}|${baseUrl}|${model}|${configured.value}`
}

/**
 * 静默自动拉取模型候选（进页面 / 插件启用 / 凭据就绪时各一次）。
 * - 加载期间不清空已有候选（fetchAiModels 只在成功后整体替换）；
 * - 失败静默保留已有候选与默认模型，不打扰用户；手动「获取模型」仍可强制刷新。
 */
async function autoLoadModels(): Promise<void> {
  if (!configured.value || loadingModels.value) return
  const fingerprint = aiConfigFingerprint()
  if (fingerprint === autoModelsKey) return
  autoModelsKey = fingerprint
  loadingModels.value = true
  try {
    await fetchAiModels(false)
  } catch {
    /* 静默失败：保留现有候选与默认模型 */
  } finally {
    loadingModels.value = false
  }
}

/* ------------------------------------------------------------------ */
/* 生命周期：状态刷新与自动预取                                        */
/* ------------------------------------------------------------------ */

// 打开页面：刷新 AI 状态；凭据已就绪则静默预取一次模型候选（失败时保留默认候选）
onMounted(() => {
  refreshAiStatus().catch(() => undefined)
  if (configured.value) void autoLoadModels()
})

// 插件启用状态变化：刷新运行时状态；首次启用时无条件用已保存配置回填表单并预取模型
watch(
  () => state.plugins?.find((plugin) => plugin.id === 'ai')?.enabled === true,
  (enabled, previous) => {
    if (!enabled) return
    refreshAiStatus().catch(() => undefined)
    if (!previous) {
      formDirty.value = false
      syncFromConfig()
    }
    void autoLoadModels()
  },
)

// 凭据从「无」到「有」时自动拉一次模型候选（provider 列表不用等第一次分析）
watch(configured, (value, previous) => {
  if (value && !previous) void autoLoadModels()
})

/**
 * 用插件配置回填表单。
 * 写入期间抑制 dirty 标记（回填不是用户改动）；回填完成后视为「表单与已保存配置一致」。
 */
function syncFromConfig() {
  syncingForm = true
  try {
    const config = aiPluginConfig()
    const status = state.aiStatus
    form.apiShape = String(config.apiShape ?? status.shape ?? 'chat')
    form.baseUrl = String(config.baseUrl ?? status.baseUrl ?? RECOMMENDED_BASE[form.apiShape] ?? '')
    form.model = String(config.model ?? status.model ?? 'deepseek-flash')
    form.effort = String(config.reasoningEffort ?? status.effort ?? 'auto')
    form.stream = config.stream !== false
    form.jsonMode = String(config.jsonMode ?? status.jsonMode ?? 'auto')
    // 旧版低 token 配置统一迁移到当前下限；输入与输出分别预算（v0.20.2 起上下限来自共享常量）
    const savedInputTokens = Number(config.maxInputTokens)
    form.maxInputTokens = Number.isFinite(savedInputTokens)
      ? Math.min(AI_INTERFACE_LIMITS.maxInputTokens.max, Math.max(AI_INTERFACE_LIMITS.maxInputTokens.min, savedInputTokens))
      : AI_INTERFACE_LIMITS.maxInputTokens.default
    const savedMaxTokens = Number(config.maxTokens)
    form.maxTokens = Number.isFinite(savedMaxTokens) && savedMaxTokens > 0
      ? Math.min(AI_INTERFACE_LIMITS.maxTokens.max, Math.max(AI_INTERFACE_LIMITS.maxTokens.min, savedMaxTokens))
      : AI_INTERFACE_LIMITS.maxTokens.default
    form.timeoutMs = Number(config.timeoutMs) > 0 ? Number(config.timeoutMs) : AI_INTERFACE_LIMITS.timeoutMs.default
    form.apiKey = String(config.apiKey ?? '')
    form.asEvaluator = config.asEvaluator === true
    form.systemPrompt = String(config.systemPrompt ?? '')
    const configuredContext = Array.isArray(config.contextProviders) ? [...config.contextProviders] : []
    const defaultContext = (state.aiStatus.contextAvailable ?? []).filter((item) => item.defaultEnabled).map((item) => item.id)
    let savedContext: string[] = []
    try {
      const raw = localStorage.getItem('cordclean.ai.context')
      savedContext = Array.isArray(JSON.parse(raw ?? '[]')) ? JSON.parse(raw ?? '[]') : []
    } catch {}
    form.contextProviders = savedContext.length ? savedContext : (configuredContext.length ? configuredContext : defaultContext)
    form.extraBody = config.extraBody && Object.keys(config.extraBody).length ? JSON.stringify(config.extraBody, null, 2) : ''
    form.extraHeaders = config.extraHeaders && Object.keys(config.extraHeaders).length ? JSON.stringify(config.extraHeaders, null, 2) : ''
  } finally {
    syncingForm = false
    formDirty.value = false
  }
}

// 插件/运行时状态刷新时的回填：仅在表单未脏时进行。
// 关键修复：analyzeAi 结束后会刷新 aiStatus，此时绝不能把用户未保存的表单覆盖回默认值。
watch(
  () => [state.plugins, state.aiStatus] as const,
  () => {
    if (!formDirty.value) syncFromConfig()
  },
  { immediate: true, deep: true },
)

// 切换形态时，如果当前地址还是「某个推荐地址」，就顺手换成新形态的推荐地址
watch(
  () => form.apiShape,
  (shape) => {
    const defaults = Object.values(RECOMMENDED_BASE)
    if (!form.baseUrl || defaults.includes(form.baseUrl)) {
      form.baseUrl = RECOMMENDED_BASE[shape] ?? form.baseUrl
    }
  },
)

function applyRecommendedBase() {
  form.baseUrl = RECOMMENDED_BASE[form.apiShape] ?? form.baseUrl
}

async function enablePlugin() {
  try {
    await enableAiPlugin()
    ElMessage.success('AI 插件已启用')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function loadModels() {
  loadingModels.value = true
  try {
    const result = await fetchAiModels(true)
    // 手动刷新成功即视为「当前配置已拉取过」，避免自动预取重复请求
    autoModelsKey = aiConfigFingerprint()
    ElMessage.success(`获取到 ${result.count} 个模型`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    loadingModels.value = false
  }
}

/**
 * 校验并保存表单到插件配置（热重载）。
 * @param silent 静默模式（分析前自动保存）：成功不弹提示、不刷新模型列表；失败给出错误提示
 * @returns 是否保存成功（额外参数 JSON 非法或请求失败返回 false）
 */
async function saveForm(silent = false): Promise<boolean> {
  formError.value = ''
  let extraBody: Record<string, unknown> = {}
  let extraHeaders: Record<string, unknown> = {}
  try {
    extraBody = form.extraBody.trim() ? JSON.parse(form.extraBody) : {}
    extraHeaders = form.extraHeaders.trim() ? JSON.parse(form.extraHeaders) : {}
  } catch (error) {
    formError.value = '额外参数必须是合法 JSON：' + (error instanceof Error ? error.message : String(error))
    return false
  }
  saving.value = true
  try {
    await saveAiConfig({
      apiShape: form.apiShape,
      baseUrl: form.baseUrl.trim(),
      model: form.model.trim(),
      reasoningEffort: form.effort,
      stream: form.stream,
      jsonMode: form.jsonMode,
      maxInputTokens: Number(form.maxInputTokens),
      maxTokens: Number(form.maxTokens),
      timeoutMs: Number(form.timeoutMs),
      apiKey: form.apiKey.trim(),
      asEvaluator: form.asEvaluator,
      systemPrompt: form.systemPrompt.trim(),
      contextProviders: form.contextProviders,
      extraBody,
      extraHeaders,
    })
    // 已落盘：之后的状态刷新可以安全回填，且表单值等于已保存配置
    formDirty.value = false
    syncFromConfig()
    if (!silent) {
      ElMessage.success('接口配置已保存，插件已热重载')
      await loadModels()
    }
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    formError.value = message
    ElMessage.error('接口配置保存失败：' + message)
    return false
  } finally {
    saving.value = false
  }
}

/** 「保存并热重载」按钮 */
async function save(): Promise<void> {
  await saveForm(false)
}

async function doProbe() {
  probing.value = true
  try {
    const result = await probeAi()
    if (result.ok) ElMessage.success(`连通正常：${result.latencyMs} ms（${result.shape} / ${result.model}）`)
    else ElMessage.error(`连通失败：${result.error ?? '未知错误'}`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    probing.value = false
  }
}

async function loadEgress() {
  try {
    egress.value = await fetchEgress(10)
    egressOpen.value = true
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function run() {
  if (running.value || saving.value) return
  // 按钮已禁用，但键盘/程序化触发仍可能进来：给出可读原因而不是静默失败
  if (!runGate.value.ok) {
    ElMessage.info(runGate.value.reason ?? '当前无法开始分析')
    return
  }
  // 表单有未保存改动时先自动保存并热重载：保证内核使用的配置与界面一致，
  // 也避免分析完成后的状态刷新把未保存配置覆盖回默认值。
  if (formDirty.value) {
    const saved = await saveForm(true)
    if (!saved) return
  }
  analyzeError.value = null
  cancelRequested = false
  startAnalyzeElapsed()
  // running 是 state.busy 的只读派生值，由 analyzeAi 内部维护，这里不再手动赋值
  try {
    await analyzeAi(
      undefined,
      [...form.contextProviders],
      visionImage.value ? { ...visionImage.value } : undefined,
      extra.value.trim() || undefined,
    )
    analyzeError.value = null
    ElMessage.success('AI 分析完成')
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error)
    // 结构化分类 + 脱敏：缺 Key / 鉴权 / 超时 / 截断 / 非法 JSON / 隐私拦截 / 取消 / 网络都可读
    const info = classifyAiError(raw, { cancelled: cancelRequested })
    analyzeError.value = info
    cancelRequested = false
    if (info.kind === 'cancelled') ElMessage.info(info.title)
    else ElMessage.error(info.title)
  } finally {
    stopAnalyzeElapsed()
  }
}

/** 「取消生成」：底层可能表现为超时/中断，先记下用户意图，再让分类优先归为「已取消」 */
async function cancelGeneration(): Promise<void> {
  if (!running.value) return
  cancelRequested = true
  try {
    await cancelAi()
  } catch (error) {
    cancelRequested = false
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

function dismissAnalyzeError(): void {
  analyzeError.value = null
}

async function adoptRule(rule: any, index: number) {
  const target = rule.target?.path || rule.target?.base || rule.target?.pattern || '未知目标'
  try {
    await ElMessageBox.confirm(
      `将把 AI 规则「${rule.name}」写入自定义规则库并热加载。目标：${target}。\n\nAI 规则默认不勾选；请确认目标范围，避免清理正在运行的程序或用户数据。`,
      '采纳 AI 规则',
      { type: 'warning', confirmButtonText: '确认采纳', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  try {
    const result = await applyAiRule(rule)
    if (result.applied) {
      analysis.value?.ruleSuggestions?.splice(index, 1)
      if (result.warnings?.length) ElMessage.warning(`规则已加入，但需注意：${result.warnings.join('；')}`)
      else ElMessage.success('规则已加入规则库并生效；该任务默认不勾选，请手动确认后再扫描')
    } else {
      ElMessage.warning(result.reason ?? '规则被拒绝')
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

watch(
  () => form.contextProviders,
  (value) => {
    try {
      localStorage.setItem('cordclean.ai.context', JSON.stringify(value))
    } catch {}
  },
  { deep: true },
)

const visionImage = ref<{ mime: string; data: string; name: string } | null>(null)
const visionInput = ref<HTMLInputElement>()

const visionSizeText = computed(() => {
  if (!visionImage.value) return ''
  const bytes = Math.round((visionImage.value.data.length * 3) / 4)
  return bytes > 0 ? formatBytes(bytes) : ''
})

function pickVisionFile(): void {
  visionInput.value?.click()
}

function applyVisionFile(file: File): void {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
    ElMessage.warning('只支持 PNG / JPEG / WebP / GIF 截图')
    return
  }
  if (file.size > 3 * 1024 * 1024) {
    ElMessage.warning('图片请小于 3MB')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const url = String(reader.result)
    const mime = url.match(/data:([^;]+);base64/)?.[1] ?? 'image/png'
    const data = url.split(',')[1] ?? ''
    if (data.length > 4_000_000) {
      ElMessage.warning('图片 base64 超过 4MB，请压缩后再试')
      return
    }
    visionImage.value = { mime, data, name: file.name || '剪贴板截图.png' }
  }
  reader.readAsDataURL(file)
}

function onVisionFile(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) applyVisionFile(file)
  input.value = ''
}

function onVisionDrop(event: DragEvent): void {
  const file = event.dataTransfer?.files?.[0]
  if (file) applyVisionFile(file)
}

function onVisionPaste(event: ClipboardEvent): void {
  for (const item of event.clipboardData?.items ?? []) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) applyVisionFile(file)
      return
    }
  }
}

const rootSuggestions = computed(() => analysis.value?.rootSuggestions ?? [])
const selectedRootPaths = ref<string[]>([])

watch(
  rootSuggestions,
  (items) => {
    const existing = new Set([
      ...(state.settings?.analysis.roots ?? []),
      ...(state.settings?.analysis.readOnlyRoots ?? []),
    ])
    // v0.8.0：AI 建议只进入「只读分析范围」，不授予清理权限。
    // 宽目录（AppData/Desktop/Downloads 等）默认不勾选，避免模型把分析范围扩得过大。
    selectedRootPaths.value = items
      .filter((item) => !existing.has(item.path))
      .filter((item) => !isBroadSuggestedRoot(item.path))
      .map((item) => item.path)
  },
  { immediate: true },
)

/** 仅用于提示：过宽的用户目录/系统目录，不阻止用户选择 */
function isBroadSuggestedRoot(value: string): boolean {
  const normalized = String(value ?? '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
  if (!normalized) return true
  if (/^[a-z]:$/.test(normalized)) return true
  return /\\(appdata|desktop|documents|downloads|onedrive|music|pictures|videos|program files( \(x86\))?|windows|programdata)$/.test(normalized)
}

const broadRootCount = computed(() => rootSuggestions.value.filter((item) => isBroadSuggestedRoot(item.path)).length)

async function addSuggestedRoots() {
  // 盘符根不允许写入分析范围；AI 建议只写 readOnlyRoots，绝不写入具备清理授权的 roots。
  const selected = rootSuggestions.value.filter(
    (item) => selectedRootPaths.value.includes(item.path) &&
      !/^[a-zA-Z]:\\?$/.test(String(item.path).trim()) &&
      !isBroadSuggestedRoot(item.path),
  )
  if (!selected.length) return
  const existing = state.settings?.analysis.readOnlyRoots ?? []
  const readOnlyRoots = [...existing]
  for (const suggestion of selected) {
    if (!readOnlyRoots.includes(suggestion.path)) readOnlyRoots.push(suggestion.path)
  }
  const broad = selected.filter((item) => isBroadSuggestedRoot(item.path))
  try {
    await ElMessageBox.confirm(
      `将新增 ${selected.length} 个只读分析根，后续扫描会读取这些目录（磁盘遍历可能更慢），但不会因此获得清理权限。` +
        (broad.length ? `\n\n其中 ${broad.length} 个是范围较大的目录（如整个 AppData），请确认确实需要分析。` : '') +
        `\n\n${selected.map((item) => item.path).join('\n')}\n\n如需清理这些目录，请到「设置 → 扫描范围」手动添加并确认清理授权。`,
      '添加 AI 建议的只读分析根',
      { type: 'warning', confirmButtonText: '确认添加', cancelButtonText: '取消' },
    )
    await patchSettings({ analysis: { readOnlyRoots } })
    ElMessage.success(`已添加 ${selected.length} 个只读分析根，下次扫描生效`)
  } catch (error) {
    if (error === 'cancel') return
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

const workshopOpen = ref(false)
const workshopRequirement = ref('')
const workshopDraft = ref<{
  name: string
  code: string
  notes: string
  dependencies: Record<string, string>
  mode?: 'native' | 'worker'
  kind?: string
  format?: 'single-file' | 'package'
  manifest?: {
    id?: string
    name?: string
    version?: string
    apiVersion?: number
    engines?: { cordclean?: string }
    entry?: string
    permissions?: { services?: string[]; network?: boolean; subprocess?: boolean }
    client?: { mode?: string; entry?: string }
  }
  files?: Array<{ path: string; content: string }>
} | null>(null)
const workshopValidation = ref<{ ok: boolean; errors: string[]; warnings: string[] } | null>(null)
const workshopReviewed = ref(false)
const workshopDependenciesAccepted = ref(false)
const workshopBusy = ref(false)
const workshopInstalling = ref(false)
const workshopError = ref('')
const workshopElapsed = ref(0)
let workshopElapsedTimer: ReturnType<typeof setInterval> | null = null
let workshopRequest = 0
let workshopValidateTimer: ReturnType<typeof setTimeout> | null = null

function startWorkshopElapsed(): void {
  if (workshopElapsedTimer) clearInterval(workshopElapsedTimer)
  workshopElapsed.value = 0
  workshopElapsedTimer = setInterval(() => {
    workshopElapsed.value += 1
  }, 1000)
}

function stopWorkshopElapsed(): void {
  if (workshopElapsedTimer) {
    clearInterval(workshopElapsedTimer)
    workshopElapsedTimer = null
  }
}

onUnmounted(() => {
  stopWorkshopElapsed()
  stopAnalyzeElapsed()
  if (workshopValidateTimer) {
    clearTimeout(workshopValidateTimer)
    workshopValidateTimer = null
  }
})

function cancelWorkshopGeneration(): void {
  if (!workshopBusy.value) return
  // 客户端取消等待：使当前请求结果失效；模型 HTTP 请求可能已发出，不能保证服务端立刻停止
  workshopRequest += 1
  workshopBusy.value = false
  stopWorkshopElapsed()
  workshopOpen.value = false
  ElMessage.info('已取消等待生成；模型请求可能仍在后台完成，但不会自动安装')
}

function discardWorkshopDraft(): void {
  workshopOpen.value = false
  workshopDraft.value = null
  workshopValidation.value = null
  workshopReviewed.value = false
  workshopDependenciesAccepted.value = false
  workshopError.value = ''
}

async function generateWorkshopDraft() {
  if (!workshopRequirement.value.trim()) {
    ElMessage.warning('先写一句需求')
    return
  }
  const requestId = ++workshopRequest
  // 立即打开弹窗显示进度，避免“点了没反应直到草稿出现”的错觉
  workshopOpen.value = true
  workshopBusy.value = true
  workshopElapsed.value = 0
  startWorkshopElapsed()
  workshopError.value = ''
  workshopDraft.value = null
  workshopValidation.value = null
  workshopReviewed.value = false
  workshopDependenciesAccepted.value = false
  try {
    const draft = await draftAiPlugin(workshopRequirement.value.trim())
    if (requestId !== workshopRequest) return
    workshopDraft.value = draft
    const validation = await validateAiPlugin(
      draft.code,
      draft.dependencies ?? {},
      draft.mode === 'native',
      { format: draft.format, manifest: draft.manifest as any, files: draft.files },
    )
    // 校验也可能是慢 RPC：用户在校验期间点了取消，就不能再把弹窗/草稿写回来
    if (requestId !== workshopRequest) return
    workshopValidation.value = validation
    workshopReviewed.value = false
    // 即使用户之前把弹窗关掉，结果到了也重新打开，避免草稿“生成好了就没了”
    workshopOpen.value = true
  } catch (error) {
    if (requestId === workshopRequest) {
      workshopError.value = error instanceof Error ? error.message : String(error)
      workshopOpen.value = true
    }
  } finally {
    if (requestId === workshopRequest) {
      workshopBusy.value = false
      stopWorkshopElapsed()
    }
  }
}

/** 编辑代码时防抖校验，避免每敲一个字都发一次宿主校验请求 */
function scheduleRevalidateWorkshopDraft() {
  if (!workshopDraft.value) return
  // 代码一改就立即视为“未校验/未重新审阅”，防止用旧校验结果误装
  workshopValidation.value = null
  workshopReviewed.value = false
  if (workshopValidateTimer) clearTimeout(workshopValidateTimer)
  workshopValidateTimer = setTimeout(() => {
    workshopValidateTimer = null
    void revalidateWorkshopDraft()
  }, 400)
}

let workshopValidateSeq = 0

async function revalidateWorkshopDraft() {
  if (!workshopDraft.value) return
  const seq = ++workshopValidateSeq
  const draft = workshopDraft.value
  try {
    const validation = await validateAiPlugin(draft.code, draft.dependencies ?? {}, draft.mode === 'native', {
      format: draft.format,
      manifest: draft.manifest as any,
      files: draft.files,
    })
    // 只接受最后一次编辑对应的校验结果，避免旧校验覆盖新代码
    if (seq === workshopValidateSeq && workshopDraft.value?.code === draft.code) {
      workshopValidation.value = validation
    }
  } catch (error) {
    if (seq === workshopValidateSeq && workshopDraft.value?.code === draft.code) {
      workshopValidation.value = {
        ok: false,
        errors: [error instanceof Error ? error.message : String(error)],
        warnings: [],
      }
    }
  }
}

async function installWorkshopDraft() {
  if (workshopInstalling.value) return
  if (!workshopDraft.value || !workshopValidation.value?.ok || !workshopReviewed.value) return
  const dependencies = workshopDraft.value.dependencies ?? {}
  const hasDependencies = Object.keys(dependencies).length > 0
  if (hasDependencies && !workshopDependenciesAccepted.value) return
  workshopInstalling.value = true
  try {
    const result = await installAiPlugin(
      workshopDraft.value.name,
      workshopDraft.value.code,
      dependencies,
      workshopDependenciesAccepted.value,
      workshopDraft.value.mode === 'native',
      {
        format: workshopDraft.value.format,
        manifest: workshopDraft.value.manifest as any,
        files: workshopDraft.value.files,
        acknowledgePermissions: true,
      },
    )
    workshopOpen.value = false
    workshopDraft.value = null
    workshopValidation.value = null
    workshopReviewed.value = false
    workshopDependenciesAccepted.value = false
    workshopRequirement.value = ''
    // 安装后刷新插件列表，用户能立刻在「插件」页看到新插件与任务
    await refreshPlugins()
    ElMessage.success('已安装并启用：' + result.id + '（重启后自动加载，可在插件页查看）')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    workshopInstalling.value = false
  }
}

const dryRunOpen = ref(false)
const dryRunResult = ref<any>(null)
const dryRunLoading = ref(false)

async function previewRule(rule: any) {
  dryRunLoading.value = true
  dryRunOpen.value = true
  dryRunResult.value = null
  try {
    dryRunResult.value = await dryRunAiRule(rule)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    dryRunLoading.value = false
  }
}

const selectionOpen = ref(false)
const applyingSelection = ref(false)
const selectionRows = computed(() => {
  const items = new Map((state.scan?.items ?? []).map((item) => [item.id, item]))
  return (analysis.value?.selection ?? []).map((entry) => {
    const item = items.get(entry.itemId)
    return {
      id: entry.itemId,
      path: item?.path ?? '(不在当前扫描结果中，已失效)',
      size: item?.size ?? 0,
      task: item?.taskId ?? '',
      reason: entry.reason,
    }
  })
})

async function applyAiSelection() {
  if (applyingSelection.value) return
  const ids = selectionRows.value.filter((row) => row.size > 0).map((row) => row.id)
  if (!ids.length) {
    ElMessage.warning('这些项已不在当前扫描结果中，请重新扫描后再试')
    return
  }
  applyingSelection.value = true
  try {
    const report = await startClean(ids)
    await Promise.all([refreshHistory(), refreshQuarantine()])
    selectionOpen.value = false
    if (report.cancelled) {
      ElMessage.warning(`清理已取消，已处理 ${report.cleaned} 项`)
    } else {
      ElMessage.success(`已按 AI 建议清理 ${report.cleaned} 项，释放 ${formatBytes(report.freedBytes)}`)
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    applyingSelection.value = false
  }
}

function focusField(id: string): void {
  const field = document.getElementById(id)
  field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const input = field?.querySelector('input, textarea')
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) input.focus()
}

function focusApiKey(): void {
  focusField('ai-api-key')
}

function focusMaxTokens(): void {
  focusField('ai-max-tokens')
}

function focusModel(): void {
  focusField('ai-model')
}

function focusTimeout(): void {
  focusField('ai-timeout')
}

/** 截断/长度不足时一键翻倍最大输出 token（重新分析时会自动保存） */
function increaseMaxTokens(): void {
  const current = Number(form.maxTokens) || AI_INTERFACE_LIMITS.maxTokens.default
  const next = Math.min(AI_INTERFACE_LIMITS.maxTokens.max, Math.max(AI_INTERFACE_LIMITS.maxTokens.min, Math.round(current) * 2))
  focusMaxTokens()
  if (next === current) {
    ElMessage.info(`最大输出 token 已是上限 ${AI_INTERFACE_LIMITS.maxTokens.max}`)
    return
  }
  form.maxTokens = next
  ElMessage.info(`已把最大输出 token 调整为 ${next}，重新分析会自动保存配置`)
}

/** 引导态按钮：一键去启用/填写 Key/改设置/重试探测，不静默失败 */
function runSetupAction(id: AiSetupActionId): void {
  switch (id) {
    case 'enable-plugin':
      void enablePlugin()
      break
    case 'fill-key':
      focusApiKey()
      break
    case 'open-settings':
      state.page = 'settings'
      break
    case 'open-plugins':
      state.page = 'plugins'
      break
    case 'open-egress':
      void loadEgress()
      break
    case 'refresh-models':
      void loadModels()
      break
    case 'change-model':
      manualModel.value = true
      focusModel()
      break
    case 'probe':
      void doProbe()
      break
  }
}

/** 结构化错误卡片按钮：重试 / 补 Key / 看外发记录 / 调大 token 等 */
function runErrorAction(id: AiErrorActionId): void {
  switch (id) {
    case 'retry':
      void run()
      break
    case 'fill-key':
      focusApiKey()
      break
    case 'open-settings':
      state.page = 'settings'
      break
    case 'open-plugins':
      state.page = 'plugins'
      break
    case 'open-egress':
      void loadEgress()
      break
    case 'increase-tokens':
      increaseMaxTokens()
      break
    case 'focus-timeout':
      focusTimeout()
      break
    case 'change-model':
      manualModel.value = true
      focusModel()
      break
    case 'remove-image':
      visionImage.value = null
      ElMessage.info('已移除截图，可重新分析')
      break
    case 'refresh-models':
      void loadModels()
      break
  }
}

const shapeLabel = computed(() => SHAPES.find((item) => item.value === form.apiShape)?.value ?? form.apiShape)
const effortLabel = computed(() => EFFORTS.find((item) => item.value === form.effort)?.value ?? form.effort)
</script>

<template>
  <div class="cc-page">
    <div class="cc-page-title">
      <div>
        <h1>AI 清理顾问</h1>
        <p>支持 chat / messages / responses 三种接口形态，模型、推理等级与请求参数都可以现场修改。未配置 API Key 或关闭在线 AI 时无法分析，也不会生成任何清理建议。</p>
      </div>
      <div class="cc-actions">
        <CcButton v-if="analysis && !running" plain @click="scrollToAnalysis">查看上次结果</CcButton>
        <CcButton :loading="loadingModels" :disabled="!available" @click="loadModels">获取模型</CcButton>
        <CcButton :disabled="!available" @click="loadEgress">外发记录</CcButton>
        <CcButton v-if="running" type="danger" plain @click="cancelGeneration">取消生成</CcButton>
        <CcButton :loading="probing" :disabled="!available || !hasKey" :title="!available ? 'AI 插件未启用' : !hasKey ? '请先填写 API Key' : ''" @click="doProbe">测试连接</CcButton>
        <CcButton type="primary" :loading="running" :disabled="!runGate.ok" :title="runGate.reason ?? ''" @click="run">
          {{ analysis ? '重新分析' : '开始分析' }}
        </CcButton>
      </div>
    </div>

    <!-- 引导态：插件未启用 / 隐私关闭 / 缺 Key / 缺模型，给原因和一键出口，不静默失败 -->
    <el-alert v-if="setupGuide.blocking" :type="setupGuide.tone" :closable="false" show-icon class="setup-guide">
      <template #title>{{ setupGuide.title }}</template>
      <div class="alert-body">
        <span>{{ setupGuide.message }}</span>
        <CcButton
          v-for="action in setupGuide.actions"
          :key="action.id"
          size="small"
          :type="action.primary ? 'primary' : 'default'"
          :plain="!action.primary"
          @click="runSetupAction(action.id)"
        >{{ action.label }}</CcButton>
      </div>
    </el-alert>

    <AiFlowSteps class="ai-flow-wrap" :steps="aiFlowSteps" label="AI 清理顾问使用流程" />

    <template v-if="available">
      <!-- 运行状态：全部来自当前表单/实时状态，避免“固定的无用信息” -->
      <div class="status-bar">
        <span class="cc-pill" :class="{ 'status-active': hasKey }">
          {{ configured ? '凭据已配置' : hasKey ? 'API Key 已填写（未保存）' : '未配置 API Key' }}
        </span>
        <CcButton v-if="!hasKey" size="small" text type="primary" @click="focusApiKey">填写 API Key</CcButton>
        <span class="cc-pill" :class="{ 'status-active': !formDirty, 'status-error': formDirty }">
          {{ formDirty ? '有未保存修改（分析前会自动保存）' : '配置已保存' }}
        </span>
        <span class="cc-pill">将使用：{{ form.apiShape }} · {{ form.model || '—' }}</span>
        <span class="cc-pill">推理：{{ form.effort }}</span>
        <span class="cc-pill">JSON：{{ form.jsonMode }}</span>
        <span class="cc-pill">输入预算：{{ form.maxInputTokens.toLocaleString() }} · 输出上限：{{ form.maxTokens.toLocaleString() }} tokens</span>
        <span class="cc-pill" :class="{ 'status-active': Boolean(form.systemPrompt.trim()) }" :title="form.systemPrompt.trim() ? '已启用自定义补充提示词（追加在内置安全基线之后，不覆盖安全规则）' : '使用内置安全基线；可在接口设置中追加自定义补充提示词'">
          提示词：{{ form.systemPrompt.trim() ? `自定义 ${form.systemPrompt.trim().length} 字` : '默认安全基线' }}
        </span>
        <span class="cc-pill">
          上下文 {{ form.contextProviders.length }}/{{ (state.aiStatus.contextAvailable ?? []).length }}<template v-if="visionImage"> · 截图 1 张</template>
        </span>
        <span v-if="probe" class="cc-pill" :class="{ 'status-active': probe.ok, 'status-error': !probe.ok }" :title="probe.ok ? '' : redactSensitiveText(probe.error)">
          探测：{{ probe.ok ? `${probe.latencyMs} ms` : '失败' }}
        </span>
      </div>

      <!-- 分析失败：结构化原因 + 可执行动作 + 已接收的流式输出兜底 -->
      <div v-if="analyzeError" class="cc-card analyze-error" role="alert" aria-live="assertive">
        <div class="cc-card-title">
          <h3><AppIcon name="alert" /> {{ analyzeError.title }}</h3>
          <CcButton size="small" text @click="dismissAnalyzeError">关闭</CcButton>
        </div>
        <p class="cc-hint">{{ analyzeError.hint }}</p>
        <div class="cc-actions">
          <CcButton
            v-for="action in analyzeError.actions"
            :key="action.id"
            size="small"
            :type="action.primary ? 'primary' : 'default'"
            :plain="!action.primary"
            @click="runErrorAction(action.id)"
          >{{ action.label }}</CcButton>
        </div>
        <el-collapse v-if="analyzeError.detail" class="error-detail">
          <el-collapse-item title="技术详情（已脱敏）">
            <pre class="reasoning-text">{{ analyzeError.detail }}</pre>
          </el-collapse-item>
        </el-collapse>
        <el-collapse v-if="state.aiStream" class="error-detail">
          <el-collapse-item :title="`已接收的流式输出（${state.aiStream.length} 字符，可能不完整）`">
            <pre class="reasoning-text">{{ state.aiStream }}</pre>
          </el-collapse-item>
        </el-collapse>
      </div>

      <!-- 接口设置 -->
      <AiInterfaceSettingsCard
        :form="form"
        :shapes="SHAPES"
        :efforts="EFFORTS"
        :json-modes="JSON_MODES"
        :model-options="modelOptions"
        :current-model="currentModel"
        :model-capability-hints="modelCapabilityHints"
        :manual-model="manualModel"
        :show-advanced="showAdvanced"
        :saving="saving"
        :form-error="formError"
        @update:manual-model="manualModel = $event"
        @update:show-advanced="showAdvanced = $event"
        @save="save"
        @apply-recommended-base="applyRecommendedBase"
      />

      <!-- 分析输入 -->

      <div class="cc-card">
        <div class="cc-card-title">
          <h3><AppIcon name="search" /> 分析范围（上下文采集器）</h3>
          <span class="cc-faint">勾选即生效（分析时按当前勾选发送）；采集器只输出脱敏摘要</span>
        </div>
        <el-checkbox-group v-model="form.contextProviders">
          <el-checkbox
            v-for="provider in state.aiStatus.contextAvailable ?? []"
            :key="provider.id"
            :value="provider.id"
            :title="provider.description"
          >
            {{ provider.name }}
            <span class="cc-faint">{{ provider.description }}</span>
          </el-checkbox>
        </el-checkbox-group>
        <p v-if="!(state.aiStatus.contextAvailable ?? []).length" class="cc-faint">暂无采集器（需要 AI 插件处于启用状态）</p>
      </div>

      <div class="cc-card">
        <div class="cc-card-title">
          <h3><AppIcon name="image" /> 截图诊断（可选）</h3>
          <span class="cc-faint">DeepSeek 官方仅 deepseek-flash 支持视觉；截图只发给模型，请勿包含隐私</span>
        </div>
        <div
          class="vision-drop"
          tabindex="0"
          @click="pickVisionFile"
          @keydown.enter.prevent="pickVisionFile"
          @dragover.prevent
          @drop.prevent="onVisionDrop"
          @paste.prevent="onVisionPaste"
        >
          <template v-if="visionImage">
            <img class="vision-preview" :src="'data:' + visionImage.mime + ';base64,' + visionImage.data" alt="截图预览" />
            <div class="vision-meta">
              <el-tag closable @close.stop="visionImage = null">{{ visionImage.name }}</el-tag>
              <span class="cc-faint">{{ visionSizeText }}</span>
              <CcButton size="small" link type="primary" @click.stop="pickVisionFile">重新选择</CcButton>
            </div>
          </template>
          <template v-else>
            <div class="vision-empty">点击选择截图，或把图片拖到这里，也可以聚焦后 Ctrl+V 粘贴</div>
            <div class="cc-faint">PNG / JPEG / WebP / GIF · ≤ 3MB</div>
          </template>
        </div>
        <input ref="visionInput" class="vision-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" @change="onVisionFile" />
        <p class="cc-hint">带截图分析时，模型会先描述截图里看到的内容；如果模型不支持视觉会明确报错。</p>
      </div>

    <div class="cc-card">
        <div class="cc-card-title">
          <h3><AppIcon name="brain" /> 补充说明（可选）</h3>
          <span class="cc-faint">例如：这台机器主要用于视频剪辑，希望保留素材缓存</span>
        </div>
        <CcInput v-model="extra" type="textarea" :rows="2" placeholder="告诉 AI 你的使用习惯，建议会更准确…" />
      </div>

      <div v-if="running" class="cc-card analyzing-card" aria-live="polite" aria-busy="true">
        <div class="cc-card-title">
          <h3><AppIcon name="hourglass" /> 正在分析…</h3>
          <div class="cc-actions">
            <span class="cc-faint">{{ streamActivity }}</span>
            <CcButton size="small" type="danger" plain @click="cancelGeneration">取消生成</CcButton>
          </div>
        </div>
        <p class="cc-hint">模型正在生成：可以切到其它页面，完成后结果会保留；取消不会写入不完整结果。</p>
        <el-collapse>
          <el-collapse-item title="调试：流式原始输出（普通用户无需查看）">
            <pre class="stream-box">{{ state.aiStream || '等待模型输出…' }}</pre>
          </el-collapse-item>
        </el-collapse>
      </div>

      <!-- 分析结果 -->
      <template v-if="analysis">
    <div ref="analysisAnchor" class="cc-card" id="ai-analysis-result">
          <div class="cc-card-title">
            <h3><AppIcon name="pin" /> 分析摘要</h3>
            <div class="meta-chips">
              <span class="cc-pill">{{ analysis.model }}</span>
              <span v-if="analysis.shape" class="cc-pill">{{ analysis.shape }}</span>
              <span v-if="analysis.latencyMs" class="cc-pill">{{ (analysis.latencyMs / 1000).toFixed(1) }} s</span>
              <span v-if="analysis.usage" class="cc-pill">
                token {{ analysis.usage.inputTokens }} → {{ analysis.usage.outputTokens }}（思维链 {{ analysis.usage.reasoningTokens }}）
              </span>
              <span class="cc-pill">{{ formatTime(analysis.createdAt) }}</span>
            </div>
          </div>
          <div class="result-overview" aria-label="本次分析结果概览">
            <div class="result-metric">
              <span>清理建议</span>
              <b>{{ analysis.suggestions.length }}</b>
              <small>条，需人工确认</small>
            </div>
            <div class="result-metric">
              <span>新规则建议</span>
              <b>{{ analysis.ruleSuggestions?.length ?? 0 }}</b>
              <small>条，采纳前需试运行</small>
            </div>
            <div class="result-metric">
              <span>推荐清理项</span>
              <b>{{ analysis.selectionSummary?.count ?? analysis.selection?.length ?? 0 }}</b>
              <small>项 · {{ formatBytes(analysis.selectionSummary?.bytes ?? 0) }}</small>
            </div>
            <div class="result-metric">
              <span>新增扫描根建议</span>
              <b>{{ rootSuggestions.length }}</b>
              <small>个，仅授权只读分析</small>
            </div>
          </div>
          <p class="summary">{{ analysis.summary }}</p>
          <ul v-if="analysis.observations.length" class="observations">
            <li v-for="(item, index) in analysis.observations" :key="index">{{ item }}</li>
          </ul>
          <el-collapse v-if="analysis.reasoning" class="reasoning">
            <el-collapse-item :title="`查看思维链（${analysis.reasoning.length} 字）`">
              <pre class="reasoning-text">{{ analysis.reasoning }}</pre>
            </el-collapse-item>
          </el-collapse>
        </div>

        <div v-if="analysis.ruleSuggestions?.length" class="cc-card">
          <div class="cc-card-title"><h3><AppIcon name="puzzle" /> AI 建议的新规则</h3><span class="cc-faint">采纳后会经过校验并热加载，立即可用</span></div>
          <div v-for="(rule, index) in analysis.ruleSuggestions" :key="index" class="rule-suggestion">
            <div>
              <strong>{{ rule.name }}</strong>
              <span class="cc-pill">{{ rule.category }}</span>
              <span class="cc-pill" :class="'risk-' + rule.risk">{{ rule.risk }}</span>
              <p class="cc-faint">{{ rule.reason }}</p>
              <code>{{ rule.target.type }} · {{ rule.target.path || rule.target.base || rule.target.pattern }}</code>
            </div>
            <div class="rule-actions">
              <CcButton size="small" @click="previewRule(rule)">试运行</CcButton>
              <CcButton size="small" type="primary" plain @click="adoptRule(rule, index)">采纳</CcButton>
            </div>
          </div>
        </div>

        <div v-if="rootSuggestions.length" class="cc-card">
        <div class="cc-card-title">
          <h3><AppIcon name="folder" /> AI 建议新增的扫描根</h3>
          <span class="cc-faint">只来自用户目录一级目录，确认后仅加入只读分析范围</span>
        </div>
        <p class="cc-faint">AI 建议的扫描根可逐项选择；整个 AppData、Desktop、系统目录等范围较大的目录不会加入分析范围。这里只授权分析读取，不会授予清理权限。</p>
        <el-checkbox-group v-model="selectedRootPaths" class="root-suggestion-list">
          <div v-for="suggestion in rootSuggestions" :key="suggestion.path" class="root-suggestion">
            <el-checkbox :value="suggestion.path" :disabled="isBroadSuggestedRoot(suggestion.path)" />
            <div>
              <div class="root-path">{{ suggestion.path }}</div>
              <div class="cc-faint">{{ formatBytes(suggestion.sizeBytes) }} · {{ suggestion.reason }}</div>
            </div>
            <span v-if="isBroadSuggestedRoot(suggestion.path)" class="cc-pill">范围较大</span>
          </div>
        </el-checkbox-group>
        <p v-if="broadRootCount" class="cc-hint">其中 {{ broadRootCount }} 个为范围较大的目录，已禁止由 AI 建议加入；如需分析整个目录，请自行评估风险后在设置中手动配置。</p>
        <CcButton type="primary" plain :disabled="!selectedRootPaths.length" @click="addSuggestedRoots">
          添加选中的只读分析根（{{ selectedRootPaths.length }}）
        </CcButton>
      </div>

      <div v-if="analysis.selection?.length" class="cc-card">
        <div class="cc-card-title">
          <h3><AppIcon name="check" /> AI 推荐的清理项</h3>
          <span class="cc-faint">
            共 {{ analysis.selectionSummary?.count ?? analysis.selection.length }} 项 ·
            {{ formatBytes(analysis.selectionSummary?.bytes ?? 0) }} · 只能来自本次扫描结果
          </span>
        </div>
        <p class="cc-hint">确认后会调用补偿链（路径策略 / 预算 / 预览一致性 / 回收站），与手动清理完全同一条路径。</p>
        <CcButton type="primary" @click="selectionOpen = true">对比并应用</CcButton>
      </div>

    <CcModal v-model="dryRunOpen" title="规则试运行（只读，不会删除）" width="720px">
      <p v-if="dryRunLoading" class="cc-faint">正在统计命中项…</p>
      <template v-else-if="dryRunResult">
        <p>
          命中 <strong>{{ dryRunResult.count }}</strong> 项，约 <strong>{{ formatBytes(dryRunResult.bytes) }}</strong>
          <span v-if="!dryRunResult.ok" class="cc-faint">· {{ dryRunResult.reason }}</span>
        </p>
        <p v-if="dryRunResult.missing?.length" class="cc-faint">不存在的路径：{{ dryRunResult.missing.join('、') }}</p>
        <el-table :data="dryRunResult.samples" size="small" max-height="320">
          <el-table-column prop="path" label="路径" min-width="300" show-overflow-tooltip />
          <el-table-column label="大小" width="100">
            <template #default="{ row }">{{ formatBytes(row.bytes) }}</template>
          </el-table-column>
          <el-table-column prop="kind" label="类型" width="80" />
        </el-table>
      </template>
      <template #footer><CcButton @click="dryRunOpen = false">关闭</CcButton></template>
    </CcModal>

    <CcModal v-model="selectionOpen" title="确认清理 AI 推荐的项" width="720px">
        <p class="cc-hint">共 {{ selectionRows.length }} 项，合计 {{ formatBytes(analysis?.selectionSummary?.bytes ?? 0) }}。风险项仍会走隔离区/回收站。</p>
        <el-table :data="selectionRows" size="small" max-height="360">
          <el-table-column prop="path" label="路径" min-width="260" show-overflow-tooltip />
          <el-table-column label="大小" width="100">
            <template #default="{ row }">{{ formatBytes(row.size) }}</template>
          </el-table-column>
          <el-table-column prop="reason" label="AI 理由" min-width="160" show-overflow-tooltip />
        </el-table>
        <template #footer>
          <CcButton @click="selectionOpen = false">取消</CcButton>
          <CcButton type="primary" :loading="applyingSelection" :disabled="applyingSelection" @click="applyAiSelection">确认清理</CcButton>
        </template>
      </CcModal>

      <div class="suggestions">
          <div v-for="suggestion in analysis.suggestions" :key="suggestion.id" class="suggestion-card">
            <div class="suggestion-head">
              <strong>{{ suggestion.title }}</strong>
              <span class="cc-pill" :class="`risk-${suggestion.risk}`">{{ RISK_META[suggestion.risk].name }}</span>
            </div>
            <p class="reason">{{ suggestion.reason }}</p>
            <div class="targets">
              <span v-for="target in suggestion.targets" :key="target" class="target">{{ target }}</span>
            </div>
            <div class="suggestion-foot">
              <span class="cc-faint">预估可释放 {{ formatBytes(suggestion.estimatedBytes) }}</span>
              <span class="cc-faint">置信度 {{ Math.round(suggestion.confidence * 100) }}%</span>
              <span v-if="suggestion.taskId" class="cc-pill">关联任务：{{ suggestion.taskId }}</span>
            </div>
          </div>
        </div>
      </template>

      <div v-else-if="!running" class="cc-card ai-empty-state">
        <template v-if="viewPhase === 'needs-setup'">
          <div class="ai-empty-icon" aria-hidden="true"><AppIcon name="lock" :size="22" /></div>
          <div>
            <h4>还差一步就能分析</h4>
            <p class="cc-hint">{{ setupGuide.message }}</p>
          </div>
          <div class="cc-actions">
            <CcButton size="small" type="primary" @click="runSetupAction(setupGuide.actions[0]?.id ?? 'fill-key')">
              {{ setupGuide.actions[0]?.label ?? '去配置' }}
            </CcButton>
            <CcButton size="small" @click="showAdvanced = true">检查接口设置</CcButton>
          </div>
        </template>
        <template v-else-if="viewPhase === 'failed'">
          <div class="ai-empty-icon" aria-hidden="true"><AppIcon name="alert" :size="22" /></div>
          <div>
            <h4>本次分析没有生成结果</h4>
            <p class="cc-hint">失败原因见上方提示；已接收的流式输出已保留，可展开查看后重试。</p>
          </div>
          <div class="cc-actions">
            <CcButton size="small" type="primary" @click="run">重试分析</CcButton>
            <CcButton size="small" @click="loadEgress">查看外发记录</CcButton>
          </div>
        </template>
        <template v-else>
          <div class="ai-empty-icon" aria-hidden="true"><AppIcon name="sparkles" :size="22" /></div>
          <div>
            <h4>开始第一次 AI 分析</h4>
            <p class="cc-hint">
              AI 会读取磁盘占用、清理任务分布与系统信息（仅脱敏摘要），完成后给出建议；应用任何清理前都需要你确认。
            </p>
          </div>
          <div class="cc-actions">
            <CcButton size="small" type="primary" :disabled="!runGate.ok" @click="run">开始分析</CcButton>
            <span v-if="!runGate.ok" class="cc-hint">{{ runGate.reason }}</span>
          </div>
        </template>
      </div>
    <CcModal v-model="egressOpen" title="外发记录（不变量 8）" width="760px">
      <p class="cc-faint">
        累计：{{ egress?.stats.requests ?? 0 }} 次请求 / {{ egress?.stats.bytes ?? 0 }} 字节 / token {{ egress?.stats.tokens ?? 0 }}
      </p>
      <div v-for="(record, index) in egress?.records ?? []" :key="index" class="egress-item">
        <div class="cc-faint">
          {{ formatTime(record.at) }} · {{ record.purpose }} · {{ record.url }}
          <span v-if="record.blocked" class="risk-risky">已拦截：{{ record.blocked }}</span>
        </div>
        <pre class="reasoning-text">{{ record.preview || '(无请求体)' }}</pre>
      </div>
      <p v-if="!(egress?.records?.length)" class="cc-empty">还没有外发记录：发起一次分析或测试连接后即可看到。</p>
    </CcModal>



    </template>
    <div class="cc-card">
      <div class="cc-card-title">
        <h3><AppIcon name="lock" /> 隐私说明</h3>
      </div>
      <p class="cc-hint">
        点击分析后，会发送本机画像（磁盘占用、系统版本、CPU/内存、清理任务统计与关键目录体积）、
        用户目录下体积较大的文件夹名称与大小（用于建议扫描根），以及当前启用采集器的脱敏摘要；
        默认启用的“已安装软件”会包含常见安装目录下部分软件名称与占用。扫描候选只发送
        <code>id / 体积 / 风险 / 所属任务</code>。<b>你主动填写的补充说明和附加截图会随请求发送</b>，可能包含路径、文件名或文档文字。
        API Key 仅保存在本机 <code>config.json</code> 或环境变量中，分析时作为鉴权请求头发送给你配置的模型 API，不经 CordClean 中转。
      </p>
    </div>
  </div>
</template>

<style scoped>
.vision-drop {
  border: 1px dashed var(--cc-border);
  border-radius: var(--cc-radius-sm);
  padding: 14px;
  margin: 8px 0;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: 96px;
  transition: border-color 0.15s;
}
.vision-drop:hover,
.vision-drop:focus {
  border-color: var(--cc-primary);
  outline: none;
}
.vision-empty {
  font-size: 13px;
  color: var(--cc-text-dim);
}
.vision-preview {
  max-height: 220px;
  max-width: 100%;
  border-radius: var(--cc-radius-sm);
}
.vision-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vision-input {
  display: none;
}

.rule-suggestion { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px dashed var(--cc-border); }
.rule-suggestion p { margin: 4px 0; }
.alert-body {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.status-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.setting-form {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 16px;
}

@media (max-width: 1280px) {
  .setting-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.option-hint {
  float: right;
  color: var(--cc-text-faint);
  font-size: 11px;
  margin-left: 12px;
}

.inline-btn {
  margin-left: 8px;
  padding: 0;
  height: auto;
  font-size: 11.5px;
}

.advanced {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px dashed var(--cc-border);
  margin-bottom: 8px;
}

.advanced-item label {
  display: block;
  font-size: 12px;
  color: var(--cc-text-dim);
  margin-bottom: 6px;
}

@media (max-width: 1100px) {
  .advanced {
    grid-template-columns: 1fr;
  }
}

.error-text {
  color: var(--cc-danger);
  font-size: 12px;
}

.meta-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.summary {
  margin: 0;
  line-height: 1.8;
  font-size: 13.5px;
  color: var(--cc-text);
}

.observations {
  margin: 12px 0 0;
  padding-left: 18px;
  color: var(--cc-text-dim);
  font-size: 12.5px;
  line-height: 1.8;
}

.reasoning {
  margin-top: 12px;
}

/* 分析失败：结构化原因 + 可执行动作 */
.analyze-error {
  border-color: color-mix(in srgb, var(--cc-danger) 28%, transparent);
}

.error-detail {
  margin-top: 8px;
}

/* 空状态 / 配置引导 */
.ai-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 34px 20px;
  text-align: center;
}

.ai-empty-state h4 {
  margin: 0;
  font-size: 15px;
}

.ai-empty-state .cc-hint {
  margin: 6px 0 0;
  max-width: 760px;
}

.ai-empty-icon {
  width: 48px;
  height: 48px;
  display: inline-grid;
  place-items: center;
  border-radius: var(--cc-radius-lg);
  background: var(--cc-primary-soft);
  color: var(--cc-primary);
}

.analyzing-card {
  border-color: color-mix(in srgb, var(--cc-primary) 28%, transparent);
}

.reasoning-text {
  white-space: pre-wrap;
  word-break: break-word;
  font-family: var(--cc-font-mono);
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--cc-text-dim);
  max-height: 320px;
  overflow: auto;
  margin: 0;
}

.suggestions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 14px;
}

.suggestion-card {
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-lg);
  background: var(--cc-panel);
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.suggestion-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.reason {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--cc-text-dim);
}

.targets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.target {
  font-family: var(--cc-font-mono);
  font-size: 11px;
  background: var(--cc-primary-soft);
  border: 0.5px solid color-mix(in srgb, var(--cc-primary) 28%, transparent);
  color: var(--cc-primary);
  padding: 2px 7px;
  border-radius: var(--cc-radius-sm);
  word-break: break-all;
}

.suggestion-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  border-top: 1px dashed var(--cc-border);
  padding-top: 8px;
}

code {
  background: var(--cc-primary-soft);
  padding: 1px 5px;
  border-radius: var(--cc-radius-xs);
}

.workshop-pending {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.workshop-pending p {
  margin: 4px 0 0;
}
.root-suggestion-list { display: flex; flex-direction: column; gap: 8px; margin: 10px 0; }
.root-suggestion { display: flex; align-items: flex-start; gap: 10px; padding: 9px 10px; border: 0.5px solid var(--cc-border); border-radius: var(--cc-radius-sm); }
.root-suggestion > div { flex: 1; min-width: 0; }
.root-suggestion .cc-pill { margin-left: auto; flex: none; }
.root-path { word-break: break-all; font-family: Consolas, monospace; font-size: 12px; }

.model-capability-hint { margin-top: 8px; }
</style>


<style scoped>
/* AI 配置字段在窄窗口下改为单列，避免标签/控件互相挤压 */
@media (max-width: 900px) {
  .setting-form { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; }
  .advanced { grid-template-columns: minmax(0, 1fr); }
  .meta-chips { justify-content: flex-start; }
  .rule-suggestion { align-items: flex-start; flex-wrap: wrap; }
}
@media (max-width: 560px) {
  .setting-form { grid-template-columns: minmax(0, 1fr); }
  .status-bar, .alert-body { align-items: stretch; }
  .status-bar :deep(.el-button), .alert-body :deep(.el-button) { margin-left: 0; }
  .suggestion-foot { flex-wrap: wrap; }
}

/* v0.11.0：全流程状态条与结果概览 */
.ai-flow-wrap { margin-top: 4px; }
.result-overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin: 10px 0 12px;
}
.result-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 9px 11px;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-sm);
  background: var(--cc-bg-soft);
}
.result-metric span { color: var(--cc-text-faint); font-size: 11px; }
.result-metric b { color: var(--cc-text); font-size: 20px; line-height: 1.25; }
.result-metric small { color: var(--cc-text-faint); font-size: 10.5px; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ai-empty-icon { color: var(--cc-primary); }
@media (max-width: 760px) { .result-overview { grid-template-columns: repeat(2, minmax(0, 1fr)); } }</style>
