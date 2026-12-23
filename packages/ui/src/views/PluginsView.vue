<script setup lang="ts">
import CcButton from '../components/ui/CcButton.vue'
import CcInput from '../components/ui/CcInput.vue'
import CcSelect from '../components/ui/CcSelect.vue'
import CcModal from '../components/ui/CcModal.vue'
import CcMenu from '../components/ui/CcMenu.vue'
import DetailMarkdown from '../components/ui/DetailMarkdown.vue'
import UiSlotOutlet from '../components/UiSlotOutlet.vue'
import type { CcMenuItem } from '../components/ui/types.ts'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CATEGORIES, RISK_META, formatBytes } from '@cordclean/shared'
import AppIcon from '../components/icons/AppIcon.vue'
import type { IconName } from '../components/icons/artwork.ts'
import { buildPluginPageResponse, parsePluginPageRequest } from '../api/plugin-page-bridge.ts'
import type {
  PluginPackageIssue,
  PluginPackageReview,
  PluginRuntime,
  PluginBundleInfo,
  UiCommandContribution,
  UiContributionEntry,
  UiPageContribution,
} from '@cordclean/shared'
import {
  loadPluginDefaults,
  refreshPlugins,
  fetchUiContributions,
  reloadPlugin,
  fetchPluginSourceContent,
  openEditor,
  authorizeScheduler,
  revokeScheduler,
  runSchedulerNow,
  installPlugin,
  uninstallPlugin,
  inspectPluginPackage,
  installPluginPackage,
  uninstallPluginPackage,
  fetchPackageProblems,
  fetchPluginBundle,
  savePluginConfig,
  setPluginEnabled,
  resolvePluginUi,
  runPluginCommand,
  pluginClientUrl,
  startScan,
  state,
} from '../api/store.ts'
import {
  capabilityWarnings,
  emptyFilterHint,
  filterPlugins,
  planBatch,
  pluginDiagnostics,
  pluginStatusLabel,
  descriptionNeedsToggle,
  summarizePlugins,
  type PluginFilterStatus,
} from './plugins-view-model.ts'

/** v0.28.0：外部插件运行时透明标签（OS 沙箱仅写/删 + Job 边界，不是完整沙箱）。 */
function runtimeLabel(plugin: PluginRuntime): string | undefined {
  if (plugin.source !== 'external' || !plugin.runtime) return undefined
  if (plugin.runtime === 'os-sandbox') return '运行时：OS 沙箱（写/删边界）'
  if (plugin.runtime === 'worker') return '运行时：worker_threads'
  if (plugin.runtime === 'legacy-worker') return '运行时：legacy worker'
  return '运行时：宿主进程内'
}
function runtimeTitle(plugin: PluginRuntime): string {
  if (plugin.runtime === 'os-sandbox') return 'Windows 独立受限子进程：受限令牌/Low IL/能力 SID ACL 写删边界 + Job 回收；读、网络、Node 子进程未隔离，不是完整 OS 沙箱；不替代签名/来源信任'
  if (plugin.runtime === 'worker') return 'worker_threads：崩溃/资源/消息边界，非 OS 沙箱；helper 不可用或 CORDCLEAN_OS_SANDBOX=off 时回退'
  return ''
}

/** 外部 v2 包优先使用清单 icon.svg；内置插件按类别给出统一的线性图标。 */
const PLUGIN_FALLBACK_ICONS: Readonly<Record<string, IconName>> = {
  system: 'broom',
  browser: 'globe',
  privacy: 'shield',
  disk: 'disk',
  apps: 'package',
  startup: 'rocket',
  dev: 'code',
  ai: 'robot',
}
function pluginFallbackIcon(plugin: PluginRuntime): IconName {
  return PLUGIN_FALLBACK_ICONS[plugin.category] ?? 'puzzle'
}

function pluginTitle(plugin: PluginRuntime): string {
  return plugin.display?.title?.trim() || plugin.name
}
function pluginDescription(plugin: PluginRuntime): string {
  return plugin.display?.description?.trim() || plugin.description
}
function pluginArtwork(plugin: PluginRuntime): string | undefined {
  return plugin.display?.iconDataUrl ?? plugin.iconDataUrl
}

const bundleInfo = ref<PluginBundleInfo | null>(null)
const detailOpen = ref(false)
const detailTitle = ref('')
const detailContent = ref('')
const detailLocale = ref('')
const detailSource = ref('')

function openDetail(title: string, content: string, locale: string, source = ''): void {
  detailTitle.value = title
  detailContent.value = content
  detailLocale.value = locale
  detailSource.value = source
  detailOpen.value = true
}

function openPluginDetail(plugin: PluginRuntime): void {
  const detail = plugin.display?.detail
  if (!detail) return
  openDetail(pluginTitle(plugin), detail.content, plugin.display?.locale ?? detail.language, detail.source)
}

function openBundleDetail(): void {
  const detail = bundleInfo.value?.detail
  if (!detail) return
  openDetail(bundleInfo.value?.title || bundleInfo.value?.id || 'Bundle', detail.content, bundleInfo.value?.locale ?? detail.language, detail.source)
}

async function loadBundle(): Promise<void> {
  try {
    bundleInfo.value = await fetchPluginBundle('zh-CN')
  } catch {
    bundleInfo.value = null
  }
}

const editing = ref<PluginRuntime | null>(null)
const editingOpen = computed({
  get: () => editing.value !== null,
  set: (open: boolean) => { if (!open) editing.value = null },
})
const editorValue = ref('')
const configError = ref<string>()
const formMode = ref(true)
const editValues = ref<Record<string, any>>({})
const primitiveKeys = computed(() => Object.keys(editValues.value).filter((key) => { const v = editValues.value[key]; return typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string' }))
const complexCount = computed(() => Object.keys(editValues.value).length - primitiveKeys.value.length)
const saving = ref(false)
const expanded = ref<Record<string, boolean>>({})
const installOpen = ref(false)
const installPath = ref('')
const installing = ref(false)
const allowCustomClean = ref(false)
const installAcknowledged = ref(false)

// v2 插件包：检查 → 审阅权限/警告 → 安装
const packageOpen = ref(false)
const packagePath = ref('')
const packageReview = ref<PluginPackageReview | null>(null)
const packageChecking = ref(false)
const packageInstalling = ref(false)
const packageAcknowledged = ref(false)
const packageProblems = ref<PluginPackageIssue[]>([])

watch(installOpen, (open) => {
  if (open) installAcknowledged.value = false
})
watch(packageOpen, (open) => {
  if (open) packageAcknowledged.value = false
})
watch(installPath, () => {
  installAcknowledged.value = false
})
watch(packagePath, () => {
  packageAcknowledged.value = false
  packageReview.value = null
})

function permissionText(review: PluginPackageReview): string {
  const manifest = review.manifest
  if (!manifest) return '—'
  return manifest.permissions.services.join(', ') || '无'
}

function fsRootsText(review: PluginPackageReview): string {
  const roots = review.manifest?.permissions.fsRoots ?? []
  return roots.join('；') || '无'
}

function networkText(review: PluginPackageReview): string {
  const permissions = review.manifest?.permissions
  if (!permissions) return '—'
  if (!permissions.network && !permissions.subprocess) return '否'
  return [permissions.network ? '网络' : '', permissions.subprocess ? '子进程' : ''].filter(Boolean).join(' / ')
}

async function refreshPackageProblems(): Promise<void> {
  try {
    packageProblems.value = await fetchPackageProblems()
  } catch {
    packageProblems.value = []
  }
}

async function checkPackage(): Promise<void> {
  const target = packagePath.value.trim()
  if (!target) return
  packageChecking.value = true
  packageReview.value = null
  packageAcknowledged.value = false
  try {
    packageReview.value = await inspectPluginPackage(target)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    packageChecking.value = false
  }
}

async function doInstallPackage(): Promise<void> {
  const review = packageReview.value
  if (!review?.manifest || !packageAcknowledged.value) return
  packageInstalling.value = true
  try {
    await installPluginPackage(review.sourceDir, { upgrade: !!review.installedVersion, acknowledgePermissions: true })
    ElMessage.success(`插件包 ${review.manifest.name} 已安装`)
    packageOpen.value = false
    packagePath.value = ''
    packageReview.value = null
    packageAcknowledged.value = false
    await refreshPackageProblems()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    packageInstalling.value = false
  }
}

// 通用插件页面（P1.5）：声明式/iframe 贡献，iframe 用 sandbox 隔离
const uiEntries = ref<UiContributionEntry[]>([])
const pageOpen = ref(false)
const pageTitle = ref('插件页面')
const pagePluginId = ref('')
const pageHtml = ref('')
/** v2 插件包客户端页面 URL（Web 同源静态路由 / Electron cordclean-plugin://） */
const pageExternalUrl = ref('')
const pageSrc = computed(
  () =>
    pageExternalUrl.value ||
    (pageHtml.value ? 'data:text/html;charset=utf-8,' + encodeURIComponent(pageHtml.value) : ''),
)
const pageFrame = ref<HTMLIFrameElement>()

// 内置源码查看器：不依赖系统文件关联，点击「源码」一定有可见结果
const sourceOpen = ref(false)
const sourceLoading = ref(false)
const sourceName = ref('')
const sourcePath = ref('')
const sourceContent = ref('')
const sourceBytes = ref(0)
const sourceTruncated = ref(false)
let sourceRequestSeq = 0
let configRequestSeq = 0

function pagesFor(plugin: PluginRuntime): UiPageContribution[] {
  return uiEntries.value.find((entry) => entry.pluginId === plugin.id)?.contributions.pages ?? []
}

function cardsFor(plugin: PluginRuntime): number {
  const contributions = uiEntries.value.find((entry) => entry.pluginId === plugin.id)?.contributions
  const legacy = contributions?.overviewCards?.length ?? 0
  const slotCards = (contributions?.slots ?? []).filter((item) => item.slot.startsWith('overview.')).length
  return legacy + slotCards
}

function commandsFor(plugin: PluginRuntime): UiCommandContribution[] {
  return uiEntries.value.find((entry) => entry.pluginId === plugin.id)?.contributions.commands ?? []
}

function commandLabel(command: UiCommandContribution): string {
  // 旧 AI 工坊产物可能把按钮标题写成 label，而不是 title
  return command.title ?? (command as unknown as { label?: string }).label ?? command.id
}

async function executePluginCommand(plugin: PluginRuntime, command: UiCommandContribution): Promise<void> {
  try {
    await runPluginCommand(plugin.id, command.rpc ?? command.id)
    ElMessage.success(`已执行：${commandLabel(command)}`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

function openPluginPage(plugin: PluginRuntime): void {
  const page = pagesFor(plugin)[0]
  if (!page) return
  pageTitle.value = page.title
  pagePluginId.value = plugin.id
  pageExternalUrl.value = ''
  pageHtml.value = page.html ?? ''
  pageOpen.value = true
}

/** 打开 v2 插件包自带的客户端页面（client.mode=page） */
async function openPackageClientPage(plugin: PluginRuntime): Promise<void> {
  try {
    const info = await pluginClientUrl(plugin.id)
    pageTitle.value = `${plugin.name} · 插件页面`
    pagePluginId.value = plugin.id
    pageHtml.value = ''
    pageExternalUrl.value = info.url
    pageOpen.value = true
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function loadUiContributions(): Promise<void> {
  try {
    uiEntries.value = await fetchUiContributions()
  } catch {
    uiEntries.value = []
  }
}

function onPageMessage(event: MessageEvent): void {
  const frame = pageFrame.value
  if (!frame || event.source !== frame.contentWindow) return
  const request = parsePluginPageRequest(event.data)
  if (!request) return
  void resolvePluginUi(pagePluginId.value, request.resolverId, request.params)
    .then((value) => {
      frame.contentWindow?.postMessage(buildPluginPageResponse(request, { ok: true, value }), '*')
    })
    .catch((error: unknown) => {
      frame.contentWindow?.postMessage(
        buildPluginPageResponse(request, {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        }),
        '*',
      )
    })
}

watch(
  () => state.plugins.map((plugin: PluginRuntime) => `${plugin.id}:${plugin.enabled}`).join('|'),
  () => {
    void loadUiContributions()
    if (pageOpen.value) pageOpen.value = false
  },
)
onMounted(() => {
  void loadUiContributions()
  void refreshPackageProblems()
  void loadBundle()
  window.addEventListener('message', onPageMessage)
})
onUnmounted(() => window.removeEventListener('message', onPageMessage))

async function doInstall() {
  if (!installPath.value.trim()) return
  if (!installAcknowledged.value) {
    ElMessage.warning('请先确认第三方插件的权限与风险')
    return
  }
  installing.value = true
  try {
    await installPlugin(installPath.value.trim(), allowCustomClean.value, true)
    ElMessage.success('插件已加载（本次运行有效）')
    installOpen.value = false
    installPath.value = ''
    installAcknowledged.value = false
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    installing.value = false
  }
}

function toggleExpanded(id: string) {
  expanded.value[id] = !expanded.value[id]
}

const lastScan = computed(() => state.scan as any)
const ruleOpen = ref(false)
const ruleHits = computed(() => {
  const map = new Map<string, { ruleId: string; name: string; items: number; bytes: number }>()
  for (const item of lastScan.value?.items ?? []) {
    const ruleId = item?.meta?.ruleId
    if (!ruleId) continue
    const entry = map.get(ruleId) ?? { ruleId, name: item.meta.ruleName ?? ruleId, items: 0, bytes: 0 }
    entry.items += 1
    entry.bytes += Number(item.size) || 0
    map.set(ruleId, entry)
  }
  return [...map.values()].sort((a, b) => b.items - a.items)
})
const scanStats = computed(() => {
  const map = new Map<string, { items: number; bytes: number }>()
  for (const task of lastScan.value?.tasks ?? []) {
    map.set(task.taskId, { items: task.items?.length ?? task.items ?? 0, bytes: task.bytes ?? 0 })
  }
  return map
})

function pluginStats(plugin: PluginRuntime) {
  let items = 0
  let bytes = 0
  for (const task of plugin.tasks ?? []) {
    const stat = scanStats.value.get(task.id)
    if (stat) { items += Number(stat.items) || 0; bytes += Number(stat.bytes) || 0 }
  }
  return { items, bytes }
}

const plugins = computed(() => state.plugins)
const enabledCount = computed(() => plugins.value.filter((plugin) => plugin.enabled).length)
const taskCount = computed(() => plugins.value.reduce((sum, plugin) => sum + plugin.taskCount, 0))

/* ------------------------------------------------------------------ */
/* 查找、异常诊断与批量操作                                              */
/* ------------------------------------------------------------------ */

const pluginQuery = ref('')
const pluginStatusFilter = ref<PluginFilterStatus>('all')
const batchBusy = ref(false)
const pluginStatsSummary = computed(() => summarizePlugins(plugins.value))
const filteredPlugins = computed(() => filterPlugins(plugins.value, pluginQuery.value, pluginStatusFilter.value))
const pluginFilterHint = computed(() => emptyFilterHint(pluginQuery.value, pluginStatusFilter.value))

function resetPluginFilters(): void {
  pluginQuery.value = ''
  pluginStatusFilter.value = 'all'
}

/** 批量启用/停用/重载：逐项执行并汇总失败，避免一个失败中断整批 */
async function runBatch(action: 'enable' | 'disable' | 'reload'): Promise<void> {
  if (batchBusy.value) return
  const plan = planBatch(plugins.value, action)
  if (!plan.ids.length) {
    ElMessage.info(plan.summary.replace('将', '没有可'))
    return
  }
  try {
    await ElMessageBox.confirm(`${plan.summary}${plan.warning ? '\n\n' + plan.warning : ''}`, '批量操作', {
      type: action === 'disable' ? 'warning' : 'info',
      confirmButtonText: '继续',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  batchBusy.value = true
  const failed: Array<{ id: string; message: string }> = []
  for (const id of plan.ids) {
    try {
      if (action === 'reload') await reloadPlugin(id)
      else await setPluginEnabled(id, action === 'enable')
    } catch (error) {
      failed.push({ id, message: error instanceof Error ? error.message : String(error) })
    }
  }
  batchBusy.value = false
  if (failed.length) {
    ElMessage.warning(`${plan.ids.length - failed.length} 个成功，${failed.length} 个失败：${failed.map((item) => item.id).join('、')}`)
  } else {
    ElMessage.success(plan.summary.replace('将', '已'))
  }
}

const BATCH_MENU_ITEMS: readonly CcMenuItem[] = [
  { command: 'enable', label: '启用全部未启用插件', icon: 'check' },
  { command: 'disable', label: '停用全部已启用插件', icon: 'stop' },
  { command: 'reload', label: '热重载全部已启用插件', icon: 'bolt', divided: true },
]

function onBatchCommand(command: string | number): void {
  if (command === 'enable' || command === 'disable' || command === 'reload') void runBatch(command)
}

/** 异常插件一键恢复：先热重载，仍失败则尝试停用→启用一次 */
async function retryPlugin(plugin: PluginRuntime): Promise<void> {
  try {
    await reloadPlugin(plugin.id)
    ElMessage.success(`${plugin.name} 已热重载`)
    return
  } catch {
    /* 继续尝试停用→启用 */
  }
  try {
    await setPluginEnabled(plugin.id, false)
    await setPluginEnabled(plugin.id, true)
    ElMessage.success(`${plugin.name} 已重新启用`)
  } catch (error) {
    ElMessage.error(`${plugin.name} 仍失败：${error instanceof Error ? error.message : String(error)}`)
  }
}

async function toggle(plugin: PluginRuntime, enabled: boolean) {
  try {
    await setPluginEnabled(plugin.id, enabled)
    ElMessage.success(`${plugin.name} 已${enabled ? '启用' : '停用'}`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function reload(plugin: PluginRuntime) {
  try {
    await reloadPlugin(plugin.id)
    ElMessage.success(`${plugin.name} 已热重载`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function uninstall(plugin: PluginRuntime) {
  try {
    if (plugin.id.startsWith('external:')) {
      if (plugin.manifest) {
        await ElMessageBox.confirm(
          `卸载插件包「${plugin.name}」？插件目录会移入 .trash，可在插件目录恢复；如果只是暂时不用，请关闭开关。`,
          '卸载插件包',
          { type: 'warning', confirmButtonText: '卸载插件包', cancelButtonText: '取消' },
        )
        await uninstallPluginPackage(plugin.id)
        ElMessage.success(plugin.name + ' 已卸载（旧版本保留在 .trash）')
        await refreshPackageProblems()
        return
      }
      await ElMessageBox.confirm(
        `卸载并删除「${plugin.name}」？这会删除工坊生成的插件文件与依赖目录，无法恢复；如果只是暂时不用，请关闭开关。`,
        '卸载并删除',
        { type: 'warning', confirmButtonText: '卸载并删除', cancelButtonText: '取消' },
      )
      await uninstallPlugin(plugin.id)
      ElMessage.success(plugin.name + ' 已卸载并删除工坊文件/依赖')
      return
    }
    await setPluginEnabled(plugin.id, false)
    ElMessage.success(plugin.name + ' 已停用：任务与辖区已释放，可随时重新启用')
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function install(plugin: PluginRuntime) {
  try {
    await setPluginEnabled(plugin.id, true)
    ElMessage.success(plugin.name + ' 已启用')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

/** 外部/工坊插件：只扫描该插件的任务，然后跳到清理页查看结果 */
async function runPluginTasks(plugin: PluginRuntime) {
  const taskIds = plugin.tasks.map((task) => task.id)
  if (!taskIds.length) {
    ElMessage.warning('该插件没有注册清理任务')
    return
  }
  if (state.scanning || state.cleaning) {
    ElMessage.info('正在扫描或清理中，请稍候')
    return
  }
  state.page = 'scanning'
  await nextTick()
  try {
    if (!(await startScan(taskIds))) {
      if (state.page === 'scanning') state.page = 'plugins'
      ElMessage.info('已有扫描正在进行')
      return
    }
    // 结果在专门的扫描结果页展示，用户可从那里进入清理选择
  } catch (error) {
    if (state.page === 'scanning') state.page = 'plugins'
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

/** 外部/工坊插件：把任务范围预选到设置里的定时任务，用户保存后生效 */
function addPluginToScheduler(plugin: PluginRuntime) {
  const taskIds = plugin.tasks.map((task) => task.id)
  if (!taskIds.length) {
    ElMessage.warning('该插件没有注册清理任务')
    return
  }
  localStorage.setItem('cordclean.scheduler.pendingTasks', JSON.stringify(taskIds))
  state.page = 'settings'
  ElMessage.info('已切换到定时任务：确认任务范围并保存后生效')
}

async function authorizeAutoClean(plugin: PluginRuntime) {
  try {
    await ElMessageBox.confirm(
      '授权后，定时任务会在扫描完成后自动清理 risk=safe 的项（仍走回收站/隔离区）。规则一旦变化，授权自动失效。',
      '授权自动清理',
      { type: 'warning', confirmButtonText: '授权' },
    )
  } catch { return }
  try {
    const hash = await authorizeScheduler({})
    ElMessage.success('已授权自动清理，规则指纹 ' + hash)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function revokeAutoClean() {
  try {
    await revokeScheduler()
    ElMessage.success('已改回「仅通知」并清除授权')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function runScheduler() {
  try {
    await runSchedulerNow()
    ElMessage.success('已触发一次定时任务，完成后会弹出通知')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function openSource(plugin: PluginRuntime) {
  const seq = ++sourceRequestSeq
  sourceOpen.value = true
  sourceLoading.value = true
  sourceName.value = plugin.name
  sourcePath.value = ''
  sourceContent.value = ''
  sourceBytes.value = 0
  sourceTruncated.value = false
  try {
    const result = await fetchPluginSourceContent(plugin.id)
    if (seq !== sourceRequestSeq) return
    sourcePath.value = result.path
    sourceContent.value = result.content
    sourceBytes.value = result.bytes
    sourceTruncated.value = result.truncated
  } catch (error) {
    if (seq !== sourceRequestSeq) return
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    if (seq === sourceRequestSeq) sourceLoading.value = false
  }
}

async function openSourceExternal(): Promise<void> {
  if (!sourcePath.value) return
  try {
    await openEditor(sourcePath.value)
    ElMessage.success('已请求系统程序打开：' + sourcePath.value)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function openConfig(plugin: PluginRuntime) {
  const seq = ++configRequestSeq
  editing.value = plugin
  configError.value = undefined
  try {
    const defaults = plugin.configurable ? await loadPluginDefaults(plugin.id) : {}
    if (seq !== configRequestSeq || editing.value?.id !== plugin.id) return
    const merged = { ...defaults, ...(plugin.config ?? {}) }
    editValues.value = merged
    editorValue.value = JSON.stringify(merged, null, 2)
    formMode.value = true
  } catch {
    if (seq !== configRequestSeq || editing.value?.id !== plugin.id) return
    editValues.value = { ...(plugin.config ?? {}) }
    editorValue.value = JSON.stringify(plugin.config ?? {}, null, 2)
    formMode.value = true
  }
}

async function saveConfig() {
  if (!editing.value) return
  let parsed: Record<string, unknown>
  try {
    parsed = formMode.value ? { ...editValues.value } : JSON.parse(editorValue.value)
  } catch (error) {
    configError.value = 'JSON 格式错误：' + (error instanceof Error ? error.message : String(error))
    return
  }  saving.value = true
  try {
    await savePluginConfig(editing.value.id, parsed)
    ElMessage.success('配置已保存并重新加载插件')
    editing.value = null
  } catch (error) {
    configError.value = error instanceof Error ? error.message : String(error)
  } finally {
    saving.value = false
  }
}

function categoryName(id: string) {
  return (CATEGORIES as any)[id]?.name ?? id
}
</script>

<template>
  <div class="cc-page">
    <div class="cc-page-title">
      <div>
        <h1>插件</h1>
        <p>每个清理能力都是一个独立的 Cordis 插件：可启用、停用、热重载与独立配置。</p>
      </div>
      <div class="cc-actions">
        <span class="cc-pill status-active">{{ enabledCount }} 个已启用</span>
        <span class="cc-pill">{{ taskCount }} 个清理任务</span>
        <span
          v-if="pluginStatsSummary.errors"
          class="cc-pill status-error cc-clickable"
          role="button"
          tabindex="0"
          title="点击只看异常插件"
          @click="pluginStatusFilter = 'error'"
          @keydown.enter="pluginStatusFilter = 'error'"
        >{{ pluginStatsSummary.errors }} 个异常</span>
        <CcMenu :items="BATCH_MENU_ITEMS" :disabled="batchBusy" @command="onBatchCommand">
          <CcButton :loading="batchBusy">批量操作 <AppIcon name="chevron-down" :size="12" /></CcButton>
        </CcMenu>
        <CcButton @click="installOpen = true">添加插件</CcButton>
        <CcButton @click="packageOpen = true">安装插件包</CcButton>
        <CcButton @click="refreshPlugins">刷新</CcButton>
      </div>
    </div>

    <UiSlotOutlet slot="plugins.header" />

    <el-alert
      v-if="packageProblems.length"
      type="warning"
      :closable="false"
      show-icon
      class="install-warning"
      title="有插件包未能加载"
    >
      <p v-for="problem in packageProblems" :key="problem.target">
        {{ problem.target }}：{{ problem.errors.map((item) => item.message).join('；') }}
      </p>
    </el-alert>

    <!-- 查找与状态筛选：插件多了以后，先定位有问题的/外部插件 -->
    <div class="plugin-toolbar">
      <CcInput
        v-model="pluginQuery"
        size="small"
        placeholder="搜索插件 / 任务 / id"
        clearable
        style="width: 240px"
        aria-label="搜索插件"
      />
      <CcSelect v-model="pluginStatusFilter" size="small" style="width: 150px" aria-label="按状态筛选插件">
        <el-option label="全部状态" value="all" />
        <el-option label="运行中" value="active" />
        <el-option label="已停止" value="stopped" />
        <el-option label="异常" value="error" />
        <el-option label="外部 / 工坊" value="external" />
      </CcSelect>
      <span class="cc-faint">显示 {{ filteredPlugins.length }} / {{ plugins.length }} 个插件</span>
      <span v-if="pluginStatsSummary.running" class="cc-pill status-active">{{ pluginStatsSummary.running }} 个运行中</span>
      <span v-if="pluginStatsSummary.external" class="cc-pill">{{ pluginStatsSummary.external }} 个外部 / 工坊</span>
      <button v-if="pluginQuery || pluginStatusFilter !== 'all'" class="link-button" type="button" @click="resetPluginFilters">
        重置筛选
      </button>
    </div>

    <section v-if="bundleInfo" class="cc-card official-bundle" aria-label="官方插件 bundle">
      <div class="official-bundle-main">
        <span class="plugin-brand bundle-brand" :class="{ 'has-artwork': bundleInfo.iconDataUrl }" aria-hidden="true">
          <img v-if="bundleInfo.iconDataUrl" :src="bundleInfo.iconDataUrl" alt="" />
          <AppIcon v-else name="package" :size="20" :weight="'medium'" />
        </span>
        <div class="official-bundle-copy">
          <div class="official-bundle-title">
            <strong>{{ bundleInfo.title || bundleInfo.id }}</strong>
            <span class="cc-pill">{{ bundleInfo.locale }}</span>
            <span class="cc-pill">{{ bundleInfo.pluginIds.length }} 个声明插件</span>
          </div>
          <p>{{ bundleInfo.description }}</p>
        </div>
      </div>
      <div class="official-bundle-actions">
        <CcButton v-if="bundleInfo.detail" size="small" @click="openBundleDetail">查看详情</CcButton>
      </div>
    </section>

    <div class="plugin-grid">
      <div v-for="plugin in filteredPlugins" :key="plugin.id" class="plugin-card" :class="{ disabled: !plugin.enabled }" :data-plugin-id="plugin.id">
        <div class="plugin-head">
          <div class="plugin-identity">
            <span class="plugin-brand" :class="{ 'has-artwork': pluginArtwork(plugin) }" aria-hidden="true">
              <img v-if="pluginArtwork(plugin)" :src="pluginArtwork(plugin)" alt="" />
              <AppIcon v-else :name="pluginFallbackIcon(plugin)" :size="20" :weight="'medium'" />
            </span>
            <div class="plugin-title">
              <strong>{{ pluginTitle(plugin) }}</strong>
              <span class="cc-faint">{{ plugin.id }} · v{{ plugin.version }}<template v-if="plugin.display?.locale"> · {{ plugin.display.locale }}</template></span>
            </div>
          </div>
          <el-switch :model-value="plugin.enabled" @change="(v: any) => toggle(plugin, !!v)" />
        </div>

        <p :id="`plugin-desc-${plugin.id}`" class="plugin-desc" :class="{ clamped: !expanded[plugin.id] }">{{ pluginDescription(plugin) }}</p>
        <button type="button" v-if="descriptionNeedsToggle(pluginDescription(plugin))" class="desc-toggle" :aria-expanded="!!expanded[plugin.id]" :aria-controls="`plugin-desc-${plugin.id}`" @click="toggleExpanded(plugin.id)">
          {{ expanded[plugin.id] ? '收起' : '展开' }}
        </button>

        <div v-if="plugin.capabilities" class="cc-pill" :title="'允许目录：' + plugin.capabilities.fsRoots.join('；')">
          能力：目录×{{ plugin.capabilities.fsRoots.length }}
          <span v-if="plugin.capabilities.network"> · 网络</span>
          <span v-if="plugin.capabilities.childProcess"> · 子进程</span>
        </div>
        <div v-if="plugin.manifest" class="cc-pill" :title="'兼容范围：' + plugin.manifest.engines.cordclean">
          插件包 v{{ plugin.manifest.version }}
        </div>
        <div
          v-if="plugin.permissions"
          class="cc-pill"
          :title="'需要服务：' + (plugin.permissions.services.join(', ') || '无')"
        >
          权限：{{ plugin.permissions.services.length }} 个服务
          <span v-if="plugin.permissions.network"> · 网络</span>
          <span v-if="plugin.permissions.subprocess"> · 子进程</span>
        </div>
        <div class="plugin-meta">
          <span class="cc-pill">{{ categoryName(plugin.category) }}</span>
          <span v-if="plugin.source === 'external'" class="cc-pill">工坊 / 外部</span>
          <span v-if="runtimeLabel(plugin)" class="cc-pill" :title="runtimeTitle(plugin)">{{ runtimeLabel(plugin) }}</span>
          <span class="cc-pill" :class="`status-${plugin.status}`">{{ pluginStatusLabel(plugin.status) }}</span>
          <span class="cc-pill">{{ plugin.taskCount }} 个任务</span>
          <CcButton v-if="plugin.id === 'rule-pack'" size="small" @click="ruleOpen = true">规则命中</CcButton>
          <span v-if="pluginStats(plugin).items" class="cc-pill">上次扫描 {{ pluginStats(plugin).items }} 项 · {{ formatBytes(pluginStats(plugin).bytes) }}</span>
          <span
            v-if="plugin.display?.diagnostics.length"
            class="cc-pill risk-caution"
            :title="plugin.display.diagnostics.map((item) => item.message).join('\n')"
          >展示元数据 {{ plugin.display.diagnostics.length }} 项提示</span>
        </div>

        <div v-if="plugin.tasks.length" class="task-chips">
          <span v-for="task in plugin.tasks.slice(0, 6)" :key="task.id" class="chip">
            {{ task.name }}
            <em :style="{ color: RISK_META[task.risk].color }">{{ RISK_META[task.risk].name }}</em>
          </span>
        </div>

        <!-- 能力/权限风险提示：让用户知道「安装即执行代码」，不是沙箱 -->
        <div v-if="capabilityWarnings(plugin).length" class="plugin-capability-warn">
          <span
            v-for="warning in capabilityWarnings(plugin)"
            :key="warning"
            class="cap-warn-pill"
            title="外部插件在宿主进程内以当前用户权限运行，能力声明只是静态检查，不是运行时沙箱"
          ><AppIcon name="alert" :size="12" /> {{ warning }}</span>
        </div>

        <!-- 异常诊断：消息 + 堆栈 + 可执行的下一步 -->
        <div v-if="pluginDiagnostics(plugin)" class="plugin-error">
          <div class="plugin-error-head">
            <b>加载失败：</b>
            <span>{{ pluginDiagnostics(plugin)?.message }}</span>
            <CcButton size="small" :loading="batchBusy" @click="retryPlugin(plugin)">重试</CcButton>
          </div>
          <p class="plugin-error-hint">{{ pluginDiagnostics(plugin)?.hint }}</p>
          <el-collapse v-if="pluginDiagnostics(plugin)?.stack" class="error-stack">
            <el-collapse-item title="展开错误堆栈">
              <pre class="cc-mono">{{ pluginDiagnostics(plugin)?.stack }}</pre>
            </el-collapse-item>
          </el-collapse>
        </div>

        <div class="plugin-spacer"></div>
        <div class="plugin-actions">
          <div class="plugin-action-group">
            <CcButton size="small" :disabled="!plugin.enabled" @click="openConfig(plugin)">配置</CcButton>
            <CcButton v-if="plugin.source === 'external' && plugin.enabled && plugin.tasks.length" size="small" type="primary" plain @click="runPluginTasks(plugin)">扫描此插件</CcButton>
            <CcButton v-if="plugin.source === 'external' && plugin.enabled && plugin.tasks.length" size="small" @click="addPluginToScheduler(plugin)">加入定时任务</CcButton>
            <CcButton v-if="pagesFor(plugin).length" size="small" type="primary" plain @click="openPluginPage(plugin)">插件页面</CcButton>
            <CcButton
              v-if="plugin.manifest?.client?.mode === 'page' && plugin.enabled"
              size="small"
              type="primary"
              plain
              @click="openPackageClientPage(plugin)"
            >插件页面</CcButton>
            <CcButton v-if="cardsFor(plugin) > 0" size="small" type="primary" plain @click="state.page = 'overview'">查看概览卡片（{{ cardsFor(plugin) }}）</CcButton>
            <CcButton
              v-for="command in commandsFor(plugin)"
              :key="command.id"
              size="small"
              type="primary"
              plain
              @click="executePluginCommand(plugin, command)"
            >{{ commandLabel(command) }}</CcButton>
            <CcButton v-if="!plugin.enabled" size="small" type="primary" plain @click="install(plugin)">启用</CcButton>
            <CcButton v-if="plugin.source === 'external'" size="small" type="danger" plain @click="uninstall(plugin)">卸载并删除</CcButton>
            <CcButton v-else-if="plugin.enabled" size="small" type="danger" plain @click="uninstall(plugin)">停用</CcButton>
          </div>
          <div class="plugin-action-group secondary">
            <CcButton v-if="plugin.display?.detail" size="small" @click="openPluginDetail(plugin)">详情</CcButton>
            <CcButton size="small" :disabled="!plugin.enabled || batchBusy" @click="reload(plugin)">热重载</CcButton>
            <CcButton size="small" @click="openSource(plugin)">源码</CcButton>
            <span class="cc-faint">{{ plugin.enabled ? (plugin.configurable ? '支持配置' : '无配置项') : '启用后可查看配置' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 筛选后为空：说明原因 + 一键重置，不让用户以为是加载失败 -->
    <div v-if="!filteredPlugins.length" class="cc-card plugin-empty">
      <div class="plugin-empty-icon" aria-hidden="true"><AppIcon name="search" :size="26" :weight="'medium'" /></div>
      <div>
        <h4>{{ pluginFilterHint }}</h4>
        <p class="cc-muted">可以重置筛选，或点右上角「刷新」重新加载插件状态。</p>
      </div>
      <div class="cc-actions">
        <CcButton size="small" type="primary" @click="resetPluginFilters">重置筛选</CcButton>
        <CcButton size="small" @click="refreshPlugins">刷新</CcButton>
      </div>
    </div>

        <CcModal v-model="ruleOpen" title="规则命中统计（最近一次扫描）" width="720px">
      <el-table :data="ruleHits.slice(0, 50)" size="small" max-height="420">
        <el-table-column prop="name" label="规则" min-width="220" show-overflow-tooltip />
        <el-table-column prop="items" label="命中项" width="90" />
        <el-table-column label="体积" width="110"><template #default="{ row }">{{ formatBytes(row.bytes) }}</template></el-table-column>
      </el-table>
      <p v-if="!ruleHits.length" class="cc-faint">还没有扫描结果，先到清理页扫描一次。</p>
      <template #footer><CcButton @click="ruleOpen = false">关闭</CcButton></template>
    </CcModal>

    <CcModal v-model="packageOpen" title="安装插件包（v2）" width="700px">
      <el-alert type="warning" :closable="false" show-icon class="install-warning">
        <template #title>插件包以当前用户权限执行代码</template>
        <p>
          安装前会校验 plugin.json、apiVersion/engines 兼容范围、权限清单、入口与包内服务端脚本源码；安装后插件仍在宿主进程内运行，没有沙箱。
          RPC 层要求显式确认（acknowledgePermissions）后才执行安装；请只安装可信来源的插件包。
        </p>
      </el-alert>
      <div style="display: flex; gap: 8px; margin: 12px 0">
        <CcInput v-model="packagePath" placeholder="插件包目录，例如 D:\plugins\dev-cache" @keyup.enter="checkPackage" />
        <CcButton :loading="packageChecking" @click="checkPackage">检查</CcButton>
      </div>
      <template v-if="packageReview">
        <el-descriptions v-if="packageReview.manifest" :column="2" border size="small">
          <el-descriptions-item label="名称">{{ packageReview.manifest.name }}</el-descriptions-item>
          <el-descriptions-item label="id">{{ packageReview.manifest.id }}</el-descriptions-item>
          <el-descriptions-item label="版本">{{ packageReview.manifest.version }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ packageReview.manifest.kind }}</el-descriptions-item>
          <el-descriptions-item label="兼容范围">{{ packageReview.manifest.engines.cordclean }}</el-descriptions-item>
          <el-descriptions-item label="客户端">{{ packageReview.manifest.client?.mode ?? 'none' }}</el-descriptions-item>
          <el-descriptions-item label="需要服务" :span="2">{{ permissionText(packageReview) }}</el-descriptions-item>
          <el-descriptions-item label="可访问目录" :span="2">{{ fsRootsText(packageReview) }}</el-descriptions-item>
          <el-descriptions-item label="网络 / 子进程" :span="2">{{ networkText(packageReview) }}</el-descriptions-item>
        </el-descriptions>
        <p v-if="packageReview.installedVersion" class="cc-hint">
          已安装 v{{ packageReview.installedVersion }}，继续安装会覆盖旧版本（旧版本保留在 .trash）。
        </p>
        <el-alert
          v-for="issue in packageReview.errors"
          :key="'e' + issue.code + issue.message"
          type="error"
          :closable="false"
          show-icon
          :title="issue.message"
          style="margin-top: 8px"
        />
        <el-alert
          v-for="issue in packageReview.warnings"
          :key="'w' + issue.code + issue.message"
          type="warning"
          :closable="false"
          :title="issue.message"
          style="margin-top: 8px"
        />
        <el-checkbox v-model="packageAcknowledged" class="install-ack">
          我已阅读上述清单、权限与来源，确认安装（插件以当前用户权限运行）
        </el-checkbox>
      </template>
      <template #footer>
        <CcButton @click="packageOpen = false">取消</CcButton>
        <CcButton
          type="primary"
          :loading="packageInstalling"
          :disabled="!packageReview?.manifest || (packageReview?.errors.length ?? 0) > 0 || !packageAcknowledged"
          @click="doInstallPackage"
        >安装</CcButton>
      </template>
    </CcModal>

    <CcModal v-model="installOpen" title="添加本地插件" width="600px">
      <el-alert type="warning" :closable="false" show-icon class="install-warning">
        <template #title>第三方插件以当前用户权限执行代码</template>
        <p>
          插件可能访问、修改或删除你的文件，读取环境变量，或发起网络请求。安装前会做源码静态校验（禁止子进程、网络、直接删除、动态代码执行等），
          能力声明（capabilities）在运行时由 worker 守卫收窄，但都不是 OS 沙箱；请只加载你信任来源的 <code>.mjs</code> / <code>.js</code> 文件。
        </p>
      </el-alert>
      <p class="cc-hint">
        填写一个本地插件模块的绝对路径（<code>.mjs</code> / <code>.js</code>，旧式 worker 插件需默认导出带 <code>setup()</code> 的插件对象）。
        插件只加载到本次运行，CordClean 不会复制插件文件；重启后需重新添加。注意插件代码自身在运行时仍可访问你的文件与环境变量。
      </p>
      <CcInput v-model="installPath" placeholder="例如 D:\my-plugins\my-cleaner.mjs" />
      <el-checkbox v-model="installAcknowledged" class="install-ack">
        我已阅读上述风险，确认加载该本地插件（以当前用户权限运行）
      </el-checkbox>
      <template #footer>
        <CcButton @click="installOpen = false">取消</CcButton>
        <CcButton type="primary" :loading="installing" :disabled="!installAcknowledged" @click="doInstall">加载插件</CcButton>
      </template>
    </CcModal>

    <CcModal v-model="editingOpen" :title="`配置 · ${editing ? pluginTitle(editing) : ''}`" width="620px">
      <p class="cc-hint">
        插件配置以 JSON 表示，保存后会调用 Cordis 的 <code>fiber.update()</code> 重新校验配置并热重载插件。
      </p>
            <div class="mode-row">
        <el-radio-group v-model="formMode" size="small">
          <el-radio-button :value="true">表单</el-radio-button>
          <el-radio-button :value="false">JSON</el-radio-button>
        </el-radio-group>
        <span v-if="formMode && complexCount" class="cc-faint">有 {{ complexCount }} 个复杂字段需切到 JSON 编辑</span>
      </div>

      <div v-if="formMode" class="form-mode">
        <el-form label-position="left" label-width="180px" size="small">
          <el-form-item v-for="key in primitiveKeys" :key="key" :label="key">
            <el-switch v-if="typeof editValues[key] === 'boolean'" v-model="editValues[key]" />
            <el-input-number v-else-if="typeof editValues[key] === 'number'" v-model="editValues[key]" :step="1" />
            <CcInput v-else v-model="editValues[key]" />
          </el-form-item>
        </el-form>
        <p v-if="!primitiveKeys.length" class="cc-faint">该插件没有可表单化的简单字段，请用 JSON 模式。</p>
      </div>
      <CcInput v-else v-model="editorValue" type="textarea" :rows="16" class="cc-mono" spellcheck="false" />
      <p v-if="configError" class="error-text">{{ configError }}</p>
      <template #footer>
        <CcButton @click="editing = null">取消</CcButton>
        <CcButton type="primary" :loading="saving" @click="saveConfig">保存并重载</CcButton>
      </template>
    </CcModal>

    <CcModal v-model="sourceOpen" :title="'源码：' + sourceName" width="920px">
      <p class="cc-hint cc-mono" style="word-break: break-all">{{ sourcePath || '（未找到源码路径）' }}</p>
      <p v-if="sourceTruncated" class="cc-faint">文件较大，仅显示前 512 KB（共 {{ sourceBytes }} 字节）。</p>
      <pre class="source-view cc-mono">{{ sourceLoading ? '正在读取源码…' : (sourceContent || '(读取失败或文件为空)') }}</pre>
      <template #footer>
        <CcButton @click="sourceOpen = false">关闭</CcButton>
        <CcButton type="primary" plain :disabled="!sourcePath" @click="openSourceExternal">用系统程序打开</CcButton>
      </template>
    </CcModal>

    <CcModal v-model="pageOpen" :title="pageTitle" width="860px" destroy-on-close @closed="pageExternalUrl = ''; pageHtml = ''">
      <iframe
        v-if="pageSrc"
        ref="pageFrame"
        class="plugin-page-frame"
        sandbox="allow-scripts"
        :src="pageSrc"
      />
      <p v-else class="cc-faint">该插件页面没有提供自包含 HTML。</p>
      <template #footer>
        <CcButton @click="pageOpen = false">关闭</CcButton>
      </template>
    </CcModal>

    <CcModal v-model="detailOpen" :title="detailTitle" width="min(760px, calc(100vw - 32px))" destroy-on-close>
      <div class="detail-meta">
        <span v-if="detailLocale" class="cc-pill">{{ detailLocale }}</span>
        <span v-if="detailSource" class="cc-faint cc-mono">{{ detailSource }}</span>
      </div>
      <DetailMarkdown :content="detailContent" />
      <template #footer>
        <CcButton @click="detailOpen = false">关闭</CcButton>
      </template>
    </CcModal>
  </div>
</template>

<style scoped>
.official-bundle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 18px;
  border-radius: var(--cc-radius-xl);
}

.official-bundle-main {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.official-bundle .bundle-brand {
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  border-radius: var(--cc-radius-md);
}

.official-bundle-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.official-bundle-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.official-bundle-title strong {
  color: var(--cc-text);
  font-size: 15px;
  font-weight: 500;
}

.official-bundle-copy p {
  margin: 0;
  color: var(--cc-text-dim);
  font-size: 12.5px;
  line-height: 1.6;
}

.official-bundle-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

@media (max-width: 560px) {
  .official-bundle {
    align-items: flex-start;
    padding: 14px;
  }
  .official-bundle-actions {
    width: 100%;
  }
}

.source-view {
  max-height: 58vh;
  overflow: auto;
  margin: 10px 0 0;
  padding: 12px;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-sm);
  background: var(--cc-panel-2);
  font-size: 12px;
  line-height: 1.55;
  white-space: pre;
}
.plugin-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 14px;
}

.plugin-card {
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-xl);
  padding: 16px 18px;
  background: var(--cc-panel);
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.plugin-card.disabled {
  opacity: 0.62;
}

.plugin-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.plugin-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.plugin-brand {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: var(--cc-radius-sm);
  border: 0.5px solid var(--cc-border);
  background: var(--cc-soft);
  color: var(--cc-text-dim);
}

.plugin-brand.has-artwork {
  background: var(--cc-bg-soft);
}

.plugin-brand img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.plugin-title {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.plugin-title strong {
  font-size: 14.5px;
}

.plugin-desc.clamped { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

.desc-toggle {
  align-self: flex-start;
  margin: -2px 0 0;
  padding: 0;
  border: none;
  background: none;
  color: var(--cc-primary);
  font-size: 11.5px;
  cursor: pointer;
  text-decoration: underline;
}

.desc-toggle:hover {
  opacity: 0.85;
}
.plugin-desc {
  margin: 0;
  font-size: 12.5px;
  color: var(--cc-text-dim);
  line-height: 1.6;
}

.plugin-meta {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.task-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chip {
  font-size: 11.5px;
  padding: 3px 8px;
  border-radius: var(--cc-radius-sm);
  background: var(--cc-primary-soft);
  border: 0.5px solid var(--cc-border);
}

.chip em {
  font-style: normal;
  margin-left: 6px;
  font-size: 11px;
}

.plugin-error {
  font-size: 12px;
  color: var(--cc-danger);
  background: var(--cc-danger-soft);
  border: 0.5px solid color-mix(in srgb, var(--cc-danger) 28%, transparent);
  border-radius: var(--cc-radius-sm);
  padding: 8px 10px;
  word-break: break-all;
}

.plugin-error-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.plugin-error-hint {
  margin: 6px 0 0;
  color: var(--cc-danger);
  opacity: 0.85;
  font-size: 11.5px;
  word-break: normal;
}

.error-stack {
  margin-top: 8px;
}

.error-stack pre {
  margin: 0;
  white-space: pre-wrap;
  font-size: 11px;
  max-height: 220px;
  overflow: auto;
}

.plugin-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 0 0 14px;
}

.link-button {
  background: none;
  border: none;
  color: var(--cc-primary);
  font-size: 12px;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
}

.cc-clickable {
  cursor: pointer;
}

.status-error {
  color: var(--cc-danger);
  border-color: color-mix(in srgb, var(--cc-danger) 35%, transparent);
  background: color-mix(in srgb, var(--cc-danger) 12%, transparent);
}

.plugin-capability-warn {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cap-warn-pill {
  font-size: 11px;
  line-height: 1.6;
  padding: 0 8px;
  border-radius: 999px; corner-shape: round;
  color: var(--cc-warning);
  background: var(--cc-warning-soft);
  border: 1px solid color-mix(in srgb, var(--cc-warning) 35%, transparent);
}

.plugin-empty {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 22px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.plugin-empty h4 {
  margin: 0 0 4px;
}

.plugin-empty p {
  margin: 0;
}

.plugin-empty .cc-actions {
  margin-left: auto;
}

.plugin-empty-icon {
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  border-radius: var(--cc-radius-lg);
  display: grid;
  place-items: center;
  background: var(--cc-primary-soft);
  color: var(--cc-primary);
}

.plugin-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 0.5px solid var(--cc-border);
}

.plugin-action-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.plugin-action-group.secondary {
  margin-left: auto;
}

.plugin-action-group .el-button {
  margin-left: 0;
}

.plugin-action-group .cc-faint {
  margin-left: 2px;
}

.plugin-page-frame {
  width: 100%;
  height: min(68vh, 600px);
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-sm);
  background: var(--cc-on-primary);
}

.plugin-spacer {
  flex: 1;
  min-height: 4px;
}

.error-text {
  color: var(--cc-danger);
  font-size: 12px;
}

code {
  background: var(--cc-soft);
  padding: 1px 5px;
  border-radius: var(--cc-radius-xs);
  font-size: 11.5px;
}
</style>

<style scoped>
.mode-row { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.form-mode { max-height: 420px; overflow: auto; }
.install-warning { margin-bottom: 12px; }
.install-ack { display: flex; margin-top: 12px; white-space: normal; height: auto; align-items: flex-start; }
.install-ack :deep(.el-checkbox__label) { white-space: normal; line-height: 1.5; }
</style>


<style scoped>
/* 插件卡片不能用固定 340px 最小宽度，否则窄屏会产生横向溢出 */
.plugin-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); }
.plugin-card { overflow-wrap: anywhere; }
.plugin-head { flex-wrap: wrap; }
.plugin-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.plugin-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 900px) {
  .plugin-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
