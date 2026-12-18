import { ElMessage, ElNotification } from 'element-plus'
/**
 * 全局状态与动作（轻量级响应式 store，不引入额外状态库）。
 *
 * 所有数据都来自 RPC；界面不直接接触 Node / 文件系统。
 */
import { computed, reactive } from 'vue'
import type {
  ActionPlan,
  AiAnalysis,
  AiModelInfo,
  AiPluginDraft,
  AiPluginFile,
  AiWorkshopStatus,
  AiWorkshopEngineeringPlan,
  AiWorkshopProfile,
  SdkContextCheckReport,
  AiProbeResult,
  AiRuntimeStatus,
  AppInfo,
  CleanProgressEvent,
  CleanReport,
  HistoryEntry,
  LogEntry,
  PluginRuntime,
  PluginRuntimeInfo,
  PluginManifest,
  PluginManifestIssue,
  PluginPackageIssue,
  PluginPackageReview,
  PluginUiEvent,
  QuarantineRecord,
  ScanProgressEvent,
  ScanReport,
  Settings,
  SystemInfo,
  TaskDescriptor,
  UiContributionEntry,
  WorkshopWorkspace,
  WorkshopWorkspaceSummary,
  PluginManifest as WorkshopPluginManifest,
} from '@cordclean/shared'
import { createTransport, type ApiTransport } from './client.ts'

/**
 * 界面使用的插件运行时信息。
 *
 * 内核 `plugins/list` 实际会返回外部插件的 `capabilities`（见 `PluginRuntimeInfo`），
 * 但 RPC 契约里的 `PluginRuntime` 尚未声明该字段；后端契约不在本次改动范围，
 * 因此在 UI 层做一次精确扩展（而不是在模板里用 `as any`）。
 */
export type UiPluginRuntime = PluginRuntime & Pick<PluginRuntimeInfo, 'capabilities'>

export interface UiState {
  aiStream: string
  aiStreamReasoning: string
  workshopProgress?: { phase: string; textLength: number; toolCalls: number; elapsedMs: number }
  ready: boolean
  busy: boolean
  error?: string
  transport?: ApiTransport
  app?: AppInfo
  system?: SystemInfo
  tasks: TaskDescriptor[]
  scan?: ScanReport | null
  scanProgress?: ScanProgressEvent
  scanning: boolean
  cleanProgress?: CleanProgressEvent
  cleaning: boolean
  lastClean?: CleanReport | null
  plugins: UiPluginRuntime[]
  /** 运行时 UI 贡献（插件页面等）；由 refreshPlugins / init 同步 */
  uiEntries: UiContributionEntry[]
  /** 插件主动推送事件的递增序号，组件可 watch 它刷新 */
  pluginEventSeq: number
  lastPluginEvent?: PluginUiEvent
  settings?: Settings
  history: HistoryEntry[]
  totals: { sessions: number; freedBytes: number; cleaned: number }
  quarantine: QuarantineRecord[]
  quarantineStats: { count: number; bytes: number }
  ai?: AiAnalysis | null
  aiStatus: AiRuntimeStatus
  /** 模型列表（来自当前接口；接口不可用时保留默认候选） */
  aiModels: AiModelInfo[]
  /** 最近一次连通性探测结果 */
  aiProbe?: AiProbeResult
  logs: LogEntry[]
  /** 从扫描结果页返回清理页时，是否定位到结果区 */
  revealCleanResults: boolean
  /** 预演后点「继续实际清理」时保留的 itemIds */
  pendingCleanSelection: string[]
  /** 最近一次实际/预演清理选择（用于预演后继续） */
  cleanSelection: string[]
  page: string
}

export const state = reactive<UiState>({
  aiStream: '',
  aiStreamReasoning: '',
  ready: false,
  busy: false,
  tasks: [],
  scanning: false,
  cleaning: false,
  plugins: [],
  uiEntries: [],
  pluginEventSeq: 0,
  history: [],
  totals: { sessions: 0, freedBytes: 0, cleaned: 0 },
  quarantine: [],
  quarantineStats: { count: 0, bytes: 0 },
  aiStatus: { available: false, configured: false, shape: 'chat', baseUrl: '', model: '', effort: 'auto', jsonMode: 'auto', models: [] },
  aiModels: [],
  logs: [],
  revealCleanResults: false,
  pendingCleanSelection: [],
  cleanSelection: [],
  page: 'overview',
})

function requireTransport(): ApiTransport {
  if (!state.transport) throw new Error('内核连接尚未建立')
  return state.transport
}

export async function init(): Promise<void> {
  try {
    state.transport = createTransport()
    state.transport.on('ai/workshop/progress', (event) => {
      state.workshopProgress = event
    })
    state.transport.on('ai/stream', (event) => {
    if (event.kind === 'delta') {
      state.aiStream += event.text ?? ''
      state.aiStreamReasoning += event.reasoning ?? ''
    }
  })

  state.transport.on('scheduler/scan', (event) => {
      if (event.error) {
        ElNotification({ title: '定时扫描失败', message: event.error, type: 'error' })
        return
      }
      if (event.blocked) {
        ElNotification({ title: event.scanIncomplete ? '扫描不完整，已跳过自动清理' : '自动清理已跳过', message: event.reason ?? '规则或任务配置已变化，请重新授权', type: 'warning', duration: 8000 })
        return
      }
      if (event.autoCleaned) {
        ElNotification({
          title: '定时清理完成',
          message: '清理 ' + (event.cleaned ?? 0) + ' 项，释放 ' + ((event.freedBytes ?? 0) / 1024 / 1024).toFixed(1) + ' MB（回收站 ' + ((event.recycledBytes ?? 0) / 1024 / 1024).toFixed(1) + ' MB）',
          type: 'success',
          duration: 8000,
        })
        void refreshHistory()
        return
      }
      const mb = ((event.bytes ?? 0) / 1024 / 1024).toFixed(1)
      const count = event.items ?? 0
      ElNotification({
        title: '定时扫描完成',
        message: '发现 ' + count + ' 项可清理，约 ' + mb + ' MB。点「清理」页查看。',
        type: count > 0 ? 'warning' : 'success',
        duration: 8000,
      })
    })

  state.transport.on('scan/progress', (event) => {
      state.scanProgress = event
      state.scanning = !event.done
    })
    state.transport.on('scan/done', (report) => {
      state.scan = report
      state.scanning = false
      state.scanProgress = undefined
    })
    state.transport.on('clean/progress', (event) => {
      state.cleanProgress = event
      // 关键：finished 只表示「当前任务」结束，不代表整个清理会话结束。
      // 之前这里写成 !event.finished，会让多任务清理在第一个任务完成时就把进度页关掉。
      state.cleaning = true
    })
    state.transport.on('clean/done', (report) => {
      state.lastClean = report
      state.cleaning = false
      state.cleanProgress = undefined
      // 用户切到别的页面时清理仍在后台继续；结束时用通知告诉他
      if (state.page !== 'cleaning') {
        const freed = report.freedBytes > 0 ? `，释放 ${(report.freedBytes / 1024 / 1024).toFixed(1)} MB` : ''
        ElNotification({
          title: report.cancelled ? '清理已取消' : report.dryRun ? '预演完成' : '清理完成',
          message: `处理 ${report.cleaned} 项${freed}`,
          type: report.cancelled ? 'warning' : report.failed ? 'warning' : 'success',
          duration: 6000,
        })
      }
      void refreshHistory()
      void refreshSystem()
    })
    state.transport.on('plugins/changed', () => {
      void refreshPlugins()
      void refreshTasks()
    })
    state.transport.on('plugin/ui-event', (event) => {
      state.lastPluginEvent = event
      state.pluginEventSeq += 1
    })
    state.transport.on('plugin/notify', (event) => {
      ElNotification({
        title: event.title,
        message: event.message || '',
        type: event.level,
        duration: 6000,
      })
    })
    state.transport.on('history/changed', () => void refreshHistory())
    state.transport.on('log', (entry) => {
      state.logs.unshift(entry)
      if (state.logs.length > 300) state.logs.pop()
    })

    const [app, system, tasks, plugins, settings, totals, aiStatus, lastScan, lastAi, uiContributions] = await Promise.all([
      requireTransport().request('app/info', undefined),
      requireTransport().request('system/info', undefined),
      requireTransport().request('tasks/list', undefined),
      requireTransport().request('plugins/list', undefined),
      requireTransport().request('settings/get', undefined),
      requireTransport().request('history/totals', undefined),
      requireTransport().request('ai/status', undefined).catch(() => state.aiStatus),
      requireTransport().request('scan/last', undefined).catch(() => null),
      requireTransport().request('ai/last', undefined).catch(() => null),
      requireTransport().request('ui/contributions', undefined).catch(() => []),
    ])
    state.app = app
    state.system = system
    state.tasks = tasks
    state.plugins = plugins as UiPluginRuntime[]
    state.uiEntries = uiContributions as UiContributionEntry[]
    state.settings = settings
    state.totals = totals
    state.aiStatus = aiStatus
    state.aiModels = aiStatus.models ?? []
    // 已配置凭据时后台预取模型列表（失败静默，界面仍保留默认候选）
    if (aiStatus.configured && !state.aiModels.length) {
      void requireTransport()
        .request('ai/models', { refresh: false })
        .then((result) => {
          state.aiModels = result.models
        })
        .catch(() => {})
    }
    if (lastScan) state.scan = lastScan
    if (lastAi) state.ai = lastAi
    state.ready = true
    await Promise.all([refreshHistory(), refreshQuarantine()])
  } catch (error) {
    state.error = error instanceof Error ? error.message : String(error)
    throw error
  }
}

export async function refreshSystem(): Promise<void> {
  state.system = await requireTransport().request('system/info', undefined)
}

/** 轻量刷新内存/运行时长；不枚举磁盘，用于概览页的短周期自动刷新 */
export async function refreshSystemLive(): Promise<void> {
  const live = await requireTransport().request('system/live', undefined)
  if (!state.system) {
    await refreshSystem()
    return
  }
  state.system = {
    ...state.system,
    memoryTotal: live.memoryTotal,
    memoryFree: live.memoryFree,
    uptimeSeconds: live.uptimeSeconds,
    disks: live.disks,
    collectedAt: live.collectedAt,
  }
}

/** 重新读取真实运行时信息（Node/OS/权限/外壳），用于启动后与窗口重新聚焦时刷新 */
export async function refreshAppInfo(): Promise<void> {
  state.app = await requireTransport().request('app/info', undefined)
}

export async function refreshTasks(): Promise<void> {
  state.tasks = await requireTransport().request('tasks/list', undefined)
}

export async function refreshPlugins(): Promise<void> {
  state.plugins = (await requireTransport().request('plugins/list', undefined)) as UiPluginRuntime[]
  await refreshUiContributions()
}

/** 同步插件页面等运行时 UI 贡献（供侧边栏/插件页面宿主使用）。失败时保留上一次可用列表。 */
export async function refreshUiContributions(): Promise<void> {
  try {
    state.uiEntries = (await requireTransport().request('ui/contributions', undefined)) as UiContributionEntry[]
  } catch {
    /* 插件热重载瞬间可能短暂失败：保留现有条目，等待下一次 plugins/changed */
  }
}

export async function refreshHistory(): Promise<void> {
  const [history, totals] = await Promise.all([
    requireTransport().request('history/list', { limit: 50 }),
    requireTransport().request('history/totals', undefined),
  ])
  state.history = history
  state.totals = totals
}

export async function refreshQuarantine(): Promise<void> {
  const [list, stats] = await Promise.all([
    requireTransport().request('quarantine/list', undefined),
    requireTransport().request('quarantine/stats', undefined),
  ])
  state.quarantine = list
  state.quarantineStats = stats
}

export async function refreshSettings(): Promise<void> {
  state.settings = await requireTransport().request('settings/get', undefined)
}

/* ---------------------------------- 扫描 / 清理 ---------------------------------- */

export async function startScan(taskIds?: string[]): Promise<boolean> {
  if (state.scanning) return false
  state.scanning = true
  state.error = undefined
  try {
    const report = await requireTransport().request('scan/start', { taskIds })
    state.scan = report
    return true
  } catch (error) {
    state.error = error instanceof Error ? error.message : String(error)
    throw error
  } finally {
    state.scanning = false
  }
}

export async function cancelScan(): Promise<void> {
  await requireTransport().request('scan/cancel', {})
}

/** 创建 ActionPlan（扫描项 → 待确认计划） */
export async function createCleanPlan(itemIds: string[], options: { dryRun?: boolean; ttlMs?: number; summary?: string } = {}): Promise<ActionPlan> {
  return requireTransport().request('clean/plan/create', {
    itemIds,
    dryRun: options.dryRun,
    ...(options.ttlMs !== undefined ? { ttlMs: options.ttlMs } : {}),
    ...(options.summary ? { summary: options.summary } : {}),
    sourcePlugin: 'ui',
  })
}

export async function approveCleanPlan(id: string, approvedBy = 'user'): Promise<ActionPlan> {
  return requireTransport().request('clean/plan/approve', { id, approvedBy })
}

export async function cancelCleanPlan(id: string): Promise<ActionPlan> {
  return requireTransport().request('clean/plan/cancel', { id })
}

export async function startClean(itemIds: string[], options: { dryRun?: boolean; forceQuarantine?: boolean; planId?: string } = {}): Promise<CleanReport> {
  state.cleaning = true
  state.error = undefined
  // 关键：先清掉上一次结果，避免切到进度页时旧「清理完成」闪一下
  state.lastClean = undefined
  state.cleanProgress = undefined
  try {
    const report = await requireTransport().request('clean/start', {
      itemIds,
      dryRun: options.dryRun,
      forceQuarantine: options.forceQuarantine,
      ...(options.planId ? { planId: options.planId } : {}),
    })
    state.lastClean = report
    return report
  } finally {
    state.cleaning = false
  }
}

export async function fetchCleanAuditList(): Promise<Array<{ sessionId: string; startedAt: number; elapsedMs: number; cleaned: number; failed: number; skipped: number; vanished: number; freedBytes: number; mode: string; cancelled: boolean; itemCount: number; truncated: boolean }>> {
  return requireTransport().request('clean/audit-list', undefined)
}

export async function fetchCleanAudit(sessionId: string): Promise<CleanReport | null> {
  return requireTransport().request('clean/audit-get', { sessionId })
}

export async function fetchCleanRecoveryJournal(): Promise<Array<{ sessionId: string; startedAt: number; status: 'interrupted'; taskIds: string[]; pending: number; running: number; completed: number; failed: number; uncertainItemIds: string[] }>> {
  return requireTransport().request('clean/recovery-list', undefined)
}

export async function inspectCleanRecovery(sessionId: string): Promise<{ sessionId: string; startedAt: number; items: Array<{ itemId: string; taskId: string; state: string; recovery: string; journalState: string; auditStatus?: string; path?: string }> }> {
  return requireTransport().request('clean/recovery-inspect', { sessionId })
}

export async function cancelClean(): Promise<void> {
  await requireTransport().request('clean/cancel', {})
}

/* ---------------------------------- 插件 / 设置 ---------------------------------- */

export async function setPluginEnabled(id: string, enabled: boolean): Promise<void> {
  await requireTransport().request(enabled ? 'plugins/enable' : 'plugins/disable', { id })
  await refreshPlugins()
  await refreshTasks()
}

export async function installPlugin(filePath: string, allowCustomClean = false, acknowledgePermissions = false): Promise<void> {
  await requireTransport().request('plugins/install', { path: filePath, allowCustomClean, acknowledgePermissions })
  await refreshPlugins()
}

/** 安装原生 Cordis 通用插件（P1；完整 ctx，与内置插件同权） */
export async function installNativePlugin(filePath: string, acknowledgePermissions = false): Promise<{ id: string }> {
  const result = await requireTransport().request('plugins/install-native', { path: filePath, acknowledgePermissions })
  await refreshPlugins()
  return result
}

/** v2 插件包：只读检查目录（不落盘），用于安装前审阅 */
export async function inspectPluginPackage(path: string): Promise<PluginPackageReview> {
  return requireTransport().request('plugins/inspect-package', { path })
}

/** v2 插件包：审阅通过后安装 */
export async function installPluginPackage(
  path: string,
  options: { enable?: boolean; upgrade?: boolean; acknowledgePermissions?: boolean } = {},
): Promise<{ id: string; manifest: PluginManifest; warnings: PluginManifestIssue[] }> {
  const result = await requireTransport().request('plugins/install-package', { path, ...options, acknowledgePermissions: options.acknowledgePermissions === true })
  await refreshPlugins()
  await refreshTasks()
  return result
}

/** v2 插件包：卸载（目录移入 .trash，可回滚） */
export async function uninstallPluginPackage(id: string): Promise<void> {
  await requireTransport().request('plugins/uninstall-package', { id })
  await refreshPlugins()
  await refreshTasks()
}

/** 启动扫描发现的插件包问题 */
export async function fetchPackageProblems(): Promise<PluginPackageIssue[]> {
  return requireTransport().request('plugins/package-problems', undefined)
}

/** v2 插件包客户端页面 URL（Web: /plugin-assets/...；Electron: cordclean-plugin://...） */
export async function pluginClientUrl(id: string): Promise<{ url: string; entry: string }> {
  return requireTransport().request('plugins/client-url', { id })
}

/** 读取插件贡献的 UI 声明（概览卡片/页面/状态项/命令） */
export async function fetchUiContributions(): Promise<UiContributionEntry[]> {
  return requireTransport().request('ui/contributions', undefined)
}

/** 调用插件声明的数据解析器（声明式卡片用） */
export async function resolvePluginUi(
  pluginId: string,
  id: string,
  params?: Record<string, unknown>,
): Promise<unknown> {
  return requireTransport().request('ui/resolve', { pluginId, id, params })
}

/** 执行插件贡献的命令按钮 */
export async function runPluginCommand(
  pluginId: string,
  id: string,
  params?: Record<string, unknown>,
): Promise<unknown> {
  return requireTransport().request('ui/command', { pluginId, id, params })
}

export async function uninstallPlugin(id: string): Promise<void> {
  await requireTransport().request('plugins/uninstall', { id })
  await refreshPlugins()
}

export async function reloadPlugin(id: string): Promise<void> {
  await requireTransport().request('plugins/reload', { id })
  await refreshPlugins()
  await refreshTasks()
}

export async function savePluginConfig(id: string, config: Record<string, unknown>): Promise<void> {
  await requireTransport().request('plugins/config', { id, config })
  await refreshPlugins()
}

export async function loadPluginDefaults(id: string): Promise<Record<string, unknown>> {
  return requireTransport().request('plugins/defaults', { id })
}

export async function patchSettings(patch: Record<string, unknown>): Promise<void> {
  state.settings = await requireTransport().request('settings/patch', { patch })
}

export async function setSetting(path: string, value: unknown): Promise<void> {
  state.settings = await requireTransport().request('settings/set', { path, value })
}

/* ---------------------------------- 隔离区 / 历史 ---------------------------------- */

/** 恢复隔离项；返回实际恢复数与失败明细（供界面提示） */
export async function restoreQuarantine(ids: string[]) {
  const result = await requireTransport().request('quarantine/restore', { ids })
  await refreshQuarantine()
  return result
}

/** 彻底删除隔离项；返回删除数量（供界面提示） */
export async function purgeQuarantine(ids?: string[]): Promise<number> {
  const count = await requireTransport().request('quarantine/purge', { ids })
  await refreshQuarantine()
  return count
}

export async function clearEgress(): Promise<void> {
  await requireTransport().request('ai/egress/clear', undefined)
}

export async function fetchUndoState(): Promise<{ available: boolean; at?: number; quarantine: number; recycle: number; permanent: number }> {
  return requireTransport().request('clean/undo-state', undefined)
}

export async function undoLastClean(): Promise<{
  restored: number
  recyclePending: number
  permanent: number
  failed: number
  failures?: Array<{ id?: string; path?: string; reason: string }>
}> {
  const result = await requireTransport().request('clean/undo', undefined)
  await Promise.all([refreshHistory(), refreshQuarantine()])
  return result
}

export async function fetchLastScan(): Promise<any | null> {
  return requireTransport().request('scan/last', undefined)
}

export async function fetchSessions(): Promise<Array<{ sessionId: string; startedAt: number; status: string; taskIds: string[] }>> {
  return requireTransport().request('history/sessions', undefined)
}

export async function clearHistory(): Promise<void> {
  await requireTransport().request('history/clear', undefined)
  await refreshHistory()
}

/* ---------------------------------- AI / 系统交互 ---------------------------------- */

export async function moveFiles(paths: string[], targetDir: string, link = false): Promise<{ moved: Array<{ from: string; to: string; bytes: number }>; failed: Array<{ path: string; error: string }>; freedBytes: number }> {
  return requireTransport().request('files/move', { paths, targetDir, link })
}

export async function cancelAi(): Promise<void> {
  await requireTransport().request('ai/cancel', undefined)
}

export async function analyzeAi(
  taskIds?: string[],
  contextProviders?: string[],
  image?: { mime: string; data: string },
  extraContext?: string,
): Promise<void> {
  // 新一次分析必须从空白流式缓冲开始：上一次的输出/思维链不能残留到这次（分析结束后仍保留结果区内容）
  state.aiStream = ''
  state.aiStreamReasoning = ''
  state.busy = true
  try {
    state.ai = await requireTransport().request('ai/analyze', { taskIds, contextProviders, image, extraContext })
    const status = await requireTransport().request('ai/status', undefined).catch(() => state.aiStatus)
    state.aiStatus = status
    state.aiModels = status.models?.length ? status.models : state.aiModels
  } finally {
    state.busy = false
  }
}

/** 刷新 AI 运行时状态（形态/模型/推理等级/是否配置） */
export async function refreshAiStatus(): Promise<void> {
  const status = await requireTransport().request('ai/status', undefined)
  state.aiStatus = status
  if (status.models?.length) state.aiModels = status.models
}

/** 拉取模型列表（refresh=true 强制绕过缓存） */
export async function fetchAiModels(refresh = true): Promise<{ source: string; count: number; error?: string }> {
  const result = await requireTransport().request('ai/models', { refresh })
  state.aiModels = result.models
  await refreshAiStatus()
  return { source: result.source, count: result.models.length }
}

/** 连通性探测 */
/** 外发记录（不变量 8）：统计 + 脱敏预览 */
export async function fetchEgress(limit = 10) {
  return requireTransport().request('ai/egress', { limit })
}

/** 采纳 AI 建议的规则：经统一入库管线写入并热重载规则包 */
export async function draftAiPlugin(requirement: string): Promise<AiPluginDraft> {
  return requireTransport().request('ai/plugin/draft', { requirement })
}

/** AI 插件工坊（独立插件）运行时状态；插件未启用时 available=false */
export async function fetchAiWorkshopStatus(): Promise<AiWorkshopStatus> {
  return requireTransport().request('ai/workshop/status', undefined)
}

/** 将已安装的外部 v2 插件只读导入为工坊草稿副本。 */
export async function importInstalledAiPlugin(pluginId: string): Promise<AiPluginDraft> {
  return requireTransport().request('ai/workshop/import-installed', { pluginId })
}

/** 通过独立插件生成 v2 插件包草稿 */
export async function checkAiWorkshopContext(requirement: string, profile: AiWorkshopProfile = 'auto'): Promise<SdkContextCheckReport> {
  return requireTransport().request('ai/workshop/context-check', { requirement, profile })
}

export async function planAiWorkshopPlugin(requirement: string, profile: AiWorkshopProfile = 'auto'): Promise<AiWorkshopEngineeringPlan> {
  return requireTransport().request('ai/workshop/plan', { requirement, profile })
}

/** 用户审阅计划后，将计划交给宿主重新校验并生成插件。 */
export async function draftAiWorkshopPlugin(requirement: string, profile: AiWorkshopProfile = 'auto', plan?: AiWorkshopEngineeringPlan): Promise<AiPluginDraft> {
  return requireTransport().request('ai/workshop/draft', { requirement, profile, plan })
}

/** 基于当前插件草稿继续迭代，返回完整新版本供逐文件 Diff 审阅。 */
export async function modifyAiWorkshopPlugin(requirement: string, draft: AiPluginDraft, profile: AiWorkshopProfile = 'auto'): Promise<AiPluginDraft> {
  return requireTransport().request('ai/workshop/modify', { requirement, draft, profile })
}

/** 只修复工坊草稿中的单个文件；返回内容由 UI 审阅后再应用。 */
export async function repairAiWorkshopFile(input: { requirement: string; filePath: string; content: string; errors: string[]; context?: string }): Promise<{ content: string }> {
  return requireTransport().request('ai/workshop/repair-file', input)
}

/** 取消正在进行的工坊生成：真正中断宿主 HTTP 请求 */
export async function cancelAiWorkshopDraft(): Promise<{ cancelled: boolean }> {
  return requireTransport().request('ai/workshop/cancel', undefined)
}

/** 工坊自己的模型列表（独立接口配置） */
export async function fetchAiWorkshopModels(refresh = false): Promise<{ source: 'remote' | 'fallback'; models: AiModelInfo[] }> {
  return requireTransport().request('ai/workshop/models', { refresh })
}

export async function validateAiPlugin(
  code: string,
  dependencies: Record<string, string> = {},
  native = false,
  extra: { format?: 'single-file' | 'package'; manifest?: PluginManifest; files?: AiPluginFile[] } = {},
): Promise<{ ok: boolean; errors: string[]; warnings: string[]; manifest?: PluginManifest }> {
  return requireTransport().request('ai/plugin/validate', { code, dependencies, native, ...extra })
}

export async function installAiPlugin(
  name: string,
  code: string,
  dependencies: Record<string, string> = {},
  acknowledgeDependencies = false,
  native = false,
  extra: {
    format?: 'single-file' | 'package'
    manifest?: PluginManifest
    files?: AiPluginFile[]
    acknowledgePermissions?: boolean
  } = {},
): Promise<{ path: string; id: string; manifest?: PluginManifest }> {
  const result = await requireTransport().request('ai/plugin/install', {
    name,
    code,
    dependencies,
    acknowledgeDependencies,
    native,
    ...extra,
  })
  await refreshPlugins()
  return result
}

export async function dryRunAiRule(suggestion: Record<string, unknown>): Promise<any> {
  return requireTransport().request('ai/rules/dry-run', { suggestion: suggestion as any })
}

export async function applyAiRule(suggestion: unknown): Promise<{ applied: boolean; ruleId?: string; reason?: string; warnings?: string[] }> {
  const result = await requireTransport().request('ai/apply-rule', { suggestion: suggestion as any })
  if (result.applied) await refreshPlugins()
  return result
}

export async function probeAi(): Promise<AiProbeResult> {
  const probe = await requireTransport().request('ai/probe', undefined)
  state.aiProbe = probe
  await refreshAiStatus()
  return probe
}

/** 保存 AI 插件配置（与旧配置合并后写回，然后热重载插件） */
export async function saveAiConfig(patch: Record<string, unknown>): Promise<Record<string, any>> {
  const plugin = state.plugins.find((item) => item.id === 'ai')
  const current = (plugin?.config ?? {}) as Record<string, any>
  const merged = { ...current, ...patch }
  await requireTransport().request('plugins/config', { id: 'ai', config: merged })
  await refreshPlugins()
  await refreshAiStatus()
  return merged
}

/** 读取 AI 插件当前配置 */
export function aiPluginConfig(): Record<string, any> {
  const plugin = state.plugins.find((item) => item.id === 'ai')
  return (plugin?.config ?? {}) as Record<string, any>
}

/** 启用 AI 插件并预热模型列表 */
export async function enableAiPlugin(): Promise<void> {
  await setPluginEnabled('ai', true)
  await refreshAiStatus()
  await fetchAiModels(true).catch(() => undefined)
}

export async function openPath(target: string): Promise<void> {
  await requireTransport().request('app/open-path', { path: target })
}

export async function authorizeScheduler(patch: Record<string, unknown> = {}): Promise<string> {
  const result = await requireTransport().request('scheduler/authorize', patch)
  await refreshPlugins()
  return result.hash
}

export async function revokeScheduler(planId?: string): Promise<void> {
  await requireTransport().request('scheduler/revoke', { planId })
  await refreshPlugins()
}

export async function runSchedulerNow(planId?: string): Promise<void> {
  await requireTransport().request('scheduler/run', { planId })
}

export async function pluginSource(id: string): Promise<string> {
  const result = await requireTransport().request('plugins/source', { id })
  return result.path
}

export async function fetchPluginSourceContent(
  id: string,
): Promise<{ path: string; content: string; bytes: number; truncated: boolean }> {
  return requireTransport().request('plugins/source-content', { id })
}

export async function openEditor(target: string): Promise<void> {
  await requireTransport().request('app/open-editor', { path: target })
}

export async function fetchLogs(limit = 200): Promise<string[]> {
  const result = await requireTransport().request('app/logs/recent', { limit })
  return result.lines
}

export async function fetchLogInfo(): Promise<{ file: string; bytes: number }> {
  return requireTransport().request('app/logs/info', undefined)
}

export async function fetchLogEntries(limit = 500): Promise<LogEntry[]> {
  return requireTransport().request('app/logs/entries', { limit })
}

export async function exportDiagnosticsJson(): Promise<string> {
  const result = await requireTransport().request('app/logs/export-json', undefined)
  return result.path
}

export async function openLogDir(): Promise<void> {
  await requireTransport().request('app/logs/open', undefined)
}

/* ------------------------------- 工坊项目工作区 ------------------------------- */

export async function listWorkshopWorkspaces(): Promise<WorkshopWorkspaceSummary[]> {
  return requireTransport().request('ai/workshop/workspaces/list', undefined)
}

export async function getWorkshopWorkspace(id: string): Promise<WorkshopWorkspace | undefined> {
  return requireTransport().request('ai/workshop/workspaces/get', { id })
}

export async function createWorkshopWorkspace(input: {
  name?: string
  requirement?: string
  manifest?: WorkshopPluginManifest
  files?: Array<{ path: string; content: string }>
}): Promise<WorkshopWorkspace> {
  return requireTransport().request('ai/workshop/workspaces/create', input)
}

export async function saveWorkshopWorkspace(id: string, patch: {
  name?: string
  requirement?: string
  manifest?: WorkshopPluginManifest | null
  files?: Array<{ path: string; content: string }>
}): Promise<WorkshopWorkspace> {
  return requireTransport().request('ai/workshop/workspaces/save', { id, ...patch })
}

export async function deleteWorkshopWorkspace(id: string): Promise<void> {
  await requireTransport().request('ai/workshop/workspaces/delete', { id })
}

export async function testWorkshopWorkspace(id: string): Promise<WorkshopWorkspace> {
  return requireTransport().request('ai/workshop/workspaces/test', { id })
}

export async function securityCheckWorkshopWorkspace(id: string): Promise<WorkshopWorkspace> {
  return requireTransport().request('ai/workshop/workspaces/security-check', { id })
}

export async function installWorkshopWorkspace(id: string, acknowledgePermissions = true): Promise<{ id: string; manifest: WorkshopPluginManifest; warnings: PluginManifestIssue[]; workspace: WorkshopWorkspace }> {
  return requireTransport().request('ai/workshop/workspaces/install', { id, acknowledgePermissions, enable: true })
}

export async function exportDiagnostics(): Promise<string> {
  const result = await requireTransport().request('app/logs/export', undefined)
  return result.path
}

export async function quitApp(): Promise<void> {
  await requireTransport().request('app/quit', undefined)
}

export async function openDataDir(): Promise<string> {
  return requireTransport().request('app/open-data-dir', undefined)
}

/* ---------------------------------- 派生数据 ---------------------------------- */

export const selectedByDefault = computed(() => (state.scan?.items ?? []).filter((item) => item.defaultSelected && !item.protected))

export const scanBytes = computed(() => state.scan?.stats.bytes ?? 0)
