<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import WorkflowSteps from '../components/WorkflowSteps.vue'
import SectionIcon from '../components/SectionIcon.vue'
import CleanTaskPicker from '../components/CleanTaskPicker.vue'
import { buildCleanPreflight } from './clean-preflight.ts'
import {
  MAX_PERSISTED_SELECTION,
  emptyResultKind,
  parseCleanSession,
  restoreSelection,
  shouldRestoreSession,
} from './clean-view-model.ts'
import {
  CATEGORIES,
  RISK_META,
  filterItems,
  formatBytes,
  formatDuration,
  formatTime,
  groupByCategory,
  recommendIds,
  selectionState,
  sortItems,
  summarizeSelection,
} from '@cordclean/shared'
import type {
  CategoryId,
  CleanItem,
  ItemFilter,
  ItemKind,
  ItemSort,
  RiskLevel,
  TaskDescriptor,
  TaskGroup,
} from '@cordclean/shared'
import { approveCleanPlan, cancelClean, cancelCleanPlan, cancelScan, createCleanPlan, moveFiles, openPath, startClean, startScan, state } from '../api/store.ts'

/* ------------------------------------------------------------------ */
/* 扫描任务选择                                                         */
/* ------------------------------------------------------------------ */

const selectedTaskIds = ref<string[]>([])
const selectionReady = ref(false)

// 默认勾选安全任务，避免「不勾选=全扫」的误解
watch(
  () => state.tasks,
  (tasks) => {
    if (selectionReady.value || !tasks.length) return
    selectedTaskIds.value = tasks.filter((task) => task.defaultSelected).map((task) => task.id)
    selectionReady.value = true
  },
  { immediate: true },
)


/* ------------------------------------------------------------------ */
/* 结果视图、筛选与选择状态                                              */
/* ------------------------------------------------------------------ */

type ViewMode = 'groups' | 'items' | 'protected'
type RiskFilter = 'all' | RiskLevel
type SizeFilter = 'all' | '1mb' | '10mb' | '100mb'

const VIEW_KEY = 'cordclean.clean.view'
const PAGE_SIZE_KEY = 'cordclean.clean.pageSize'
const SORT_KEY = 'cordclean.clean.sort'
const POLICY_KEY = 'cordclean.clean.recommendPolicy'
/** 同一次扫描结果下的筛选/选择会话（离开页面再回来时恢复） */
const SESSION_KEY = 'cordclean.clean.session'

function loadPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function loadRaw(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function savePref(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 隐私模式忽略 */
  }
}

const loadedView = loadPref<ViewMode>(VIEW_KEY, 'groups')
const view = ref<ViewMode>(loadedView === 'items' || loadedView === 'protected' || loadedView === 'groups' ? loadedView : 'groups')
const loadedPageSize = loadPref<number>(PAGE_SIZE_KEY, 100)
const pageSize = ref([100, 200, 500].includes(loadedPageSize) ? loadedPageSize : 100)
const loadedSort = loadPref<ItemSort>(SORT_KEY, 'size-desc')
const SORTS: ItemSort[] = ['size-desc', 'size-asc', 'name', 'mtime-desc', 'risk-desc']
const sort = ref<ItemSort>(SORTS.includes(loadedSort) ? loadedSort : 'size-desc')
const categoryFilter = ref<CategoryId | 'all'>('all')

interface RecommendPolicy {
  minSize: number
  includeCaution: boolean
}
const loadedPolicy = loadPref<RecommendPolicy>(POLICY_KEY, { minSize: 0, includeCaution: false })
const ALLOWED_MIN_SIZE = [0, 1024 ** 2, 10 * 1024 ** 2, 100 * 1024 ** 2]
const recommendMinSize = ref(
  typeof loadedPolicy?.minSize === 'number' && ALLOWED_MIN_SIZE.includes(loadedPolicy.minSize) ? loadedPolicy.minSize : 0,
)
const recommendIncludeCaution = ref(loadedPolicy?.includeCaution === true)

watch([view], () => savePref(VIEW_KEY, view.value))
watch([pageSize], () => {
  savePref(PAGE_SIZE_KEY, pageSize.value)
  page.value = 1
})
watch([sort], () => savePref(SORT_KEY, sort.value))
watch([recommendMinSize, recommendIncludeCaution], () => {
  savePref(POLICY_KEY, { minSize: recommendMinSize.value, includeCaution: recommendIncludeCaution.value })
})

const search = ref('')
const riskFilter = ref<RiskFilter>('all')
const sizeFilter = ref<SizeFilter>('all')
const taskFilter = ref<string>('all')
/** 「明细 →」临时设置的任务筛选；记录钻取前的筛选，回分组时恢复，不污染分组总览 */
const autoTaskFilter = ref<{ taskId: string; previous: string } | null>(null)
const onlyRecommended = ref(false)
const page = ref(1)
const expanded = ref<Set<string>>(new Set())

const SIZE_OPTIONS: Array<{ value: SizeFilter; label: string; bytes: number }> = [
  { value: 'all', label: '全部大小', bytes: 0 },
  { value: '1mb', label: '≥ 1 MB', bytes: 1024 ** 2 },
  { value: '10mb', label: '≥ 10 MB', bytes: 10 * 1024 ** 2 },
  { value: '100mb', label: '≥ 100 MB', bytes: 100 * 1024 ** 2 },
]
const SORT_OPTIONS: Array<{ value: ItemSort; label: string }> = [
  { value: 'size-desc', label: '大小（从大到小）' },
  { value: 'size-asc', label: '大小（从小到大）' },
  { value: 'mtime-desc', label: '修改时间（最新）' },
  { value: 'name', label: '名称' },
  { value: 'risk-desc', label: '风险（高 → 低）' },
]

const tasks = computed(() => state.tasks)
const scan = computed(() => state.scan)
const scanning = computed(() => state.scanning)
const cleaning = computed(() => state.cleaning)
const allItems = computed<CleanItem[]>(() => scan.value?.items ?? [])
const resultsAnchor = ref<HTMLElement | null>(null)
const workflowActive = computed<'scan' | 'select' | 'clean'>(() =>
  cleaning.value ? 'clean' : scanning.value ? 'scan' : scan.value ? 'select' : 'scan',
)

function focusResults(): void {
  nextTick(() => resultsAnchor.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

/** 处理跨页面意图：定位结果区 / 预演后继续实际清理 */
function applyPageIntent(): void {
  if (!scan.value) return
  if (state.revealCleanResults) {
    state.revealCleanResults = false
    focusResults()
  }
  if (state.pendingCleanSelection.length) {
    const pending = [...state.pendingCleanSelection]
    state.pendingCleanSelection = []
    const available = new Set(cleanableItems.value.map((item) => item.id))
    const ids = pending.filter((id) => available.has(id))
    if (!ids.length) {
      ElMessage.warning('预演的项目已不存在，已恢复默认推荐')
      return
    }
    selected.value = new Set(ids)
    dryRun.value = false
    nextTick(() => {
      focusResults()
      showConfirm.value = true
    })
  }
}

const taskMap = computed(() => {
  const map = new Map<string, TaskDescriptor>()
  for (const task of state.tasks) map.set(task.id, task)
  return map
})

const taskName = (taskId: string) => taskMap.value.get(taskId)?.name ?? taskId
const taskIcon = (taskId: string) => taskMap.value.get(taskId)?.icon ?? '🧹'

const protectedItems = computed(() => allItems.value.filter((item) => item.protected))
const protectedIdSet = computed(() => new Set(protectedItems.value.map((item) => item.id)))
/** 受保护视图只按搜索词过滤（风险/大小/任务筛选只在可清理视图有意义） */
const protectedFiltered = computed(() => {
  const query = search.value.trim()
  if (!query) return protectedItems.value
  return filterItems(protectedItems.value, { query, includeProtected: true })
})

const cleanableItems = computed(() => allItems.value.filter((item) => !item.protected))
const cleanableBytes = computed(() => cleanableItems.value.reduce((sum, item) => sum + item.size, 0))

const riskCounts = computed(() => {
  const counts: Record<RiskLevel, number> & { bytes: Record<RiskLevel, number> } = {
    safe: 0,
    caution: 0,
    risky: 0,
    bytes: { safe: 0, caution: 0, risky: 0 },
  }
  for (const item of cleanableItems.value) {
    counts[item.risk]++
    counts.bytes[item.risk] += item.size
  }
  return counts
})

const recommendOptions = computed(() => ({
  minSize: recommendMinSize.value,
  includeCaution: recommendIncludeCaution.value,
}))

/** 已应用到选择集的推荐策略；策略改动后提示用户手动「应用推荐」 */
const appliedPolicyKey = ref('')
const policyKey = computed(() => `${recommendMinSize.value}:${recommendIncludeCaution.value}`)
const policyStale = computed(() => appliedPolicyKey.value !== '' && appliedPolicyKey.value !== policyKey.value)

const recommendedIds = computed(() => recommendIds(allItems.value, recommendOptions.value))
const recommendedSet = computed(() => new Set(recommendedIds.value))
const recommendedBytes = computed(() => {
  let bytes = 0
  for (const item of allItems.value) if (recommendedSet.value.has(item.id)) bytes += item.size
  return bytes
})

/* 结果数字对账：发现 = 可清理 + 受保护；可清理 = 推荐 + 待确认 */
const totalBytes = computed(() => allItems.value.reduce((sum, item) => sum + item.size, 0))
const protectedBytes = computed(() => protectedItems.value.reduce((sum, item) => sum + item.size, 0))
const needConfirmBytes = computed(() => riskCounts.value.bytes.caution + riskCounts.value.bytes.risky)

/** 每个任务下被路径策略保护的项目数（用于总览里说明「为什么有些没出现」） */
const protectedByTask = computed(() => {
  const map = new Map<string, number>()
  for (const item of protectedItems.value) map.set(item.taskId, (map.get(item.taskId) ?? 0) + 1)
  return map
})

/* ------------------------------------------------------------------ */
/* 筛选（分组视图与明细视图共用）                                        */
/* ------------------------------------------------------------------ */

const activeSizeBytes = computed(() => SIZE_OPTIONS.find((option) => option.value === sizeFilter.value)?.bytes ?? 0)

const filter = computed<ItemFilter>(() => ({
  query: search.value,
  taskIds: taskFilter.value === 'all' ? undefined : [taskFilter.value],
  risks: riskFilter.value === 'all' ? undefined : [riskFilter.value],
  minSize: activeSizeBytes.value,
  onlyRecommended: onlyRecommended.value,
}))

/** 当前筛选后、按排序规则排列的全部项目（不含受保护项） */
const filtered = computed(() => {
  const base = sortItems(filterItems(allItems.value, filter.value), sort.value)
  return categoryFilter.value === 'all' ? base : base.filter((item) => item.category === categoryFilter.value)
})

/** 三栏左列：按分类汇总可清理项（点击切换分类过滤） */
const sidebarCategories = computed(() =>
  (Object.keys(CATEGORIES) as CategoryId[])
    .map((id) => {
      const items = cleanableItems.value.filter((item) => item.category === id)
      return {
        id,
        name: CATEGORIES[id].name,
        color: CATEGORIES[id].color,
        count: items.length,
        bytes: items.reduce((sum, item) => sum + item.size, 0),
      }
    })
    .filter((entry) => entry.count > 0),
)

function setCategory(id: CategoryId | 'all') {
  categoryFilter.value = id
  if (view.value === 'protected') view.value = 'groups'
  page.value = 1
}

/** 分组总览：按分类 → 任务聚合当前筛选结果 */
const categoryGroups = computed(() =>
  groupByCategory(filtered.value, state.tasks, {
    sampleLimit: 3,
    recommend: recommendOptions.value,
  }),
)

const filteredBytes = computed(() => filtered.value.reduce((sum, item) => sum + item.size, 0))

const maxGroupBytes = computed(() => {
  let max = 1
  for (const category of categoryGroups.value) for (const group of category.tasks) max = Math.max(max, group.bytes)
  return max
})

const filtersActive = computed(
  () =>
    search.value.trim() !== '' ||
    riskFilter.value !== 'all' ||
    sizeFilter.value !== 'all' ||
    taskFilter.value !== 'all' ||
    categoryFilter.value !== 'all' ||
    onlyRecommended.value,
)

function resetFilters() {
  search.value = ''
  riskFilter.value = 'all'
  sizeFilter.value = 'all'
  taskFilter.value = 'all'
  categoryFilter.value = 'all'
  autoTaskFilter.value = null
  onlyRecommended.value = false
}

const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

watch([search, riskFilter, sizeFilter, taskFilter, onlyRecommended, sort], () => {
  page.value = 1
})
// 用户手动改任务筛选时，解除「钻取」标记，避免回分组时误清掉用户自己的筛选
watch(taskFilter, (value) => {
  if (autoTaskFilter.value && value !== autoTaskFilter.value.taskId) autoTaskFilter.value = null
})
watch(view, () => {
  page.value = 1
  // 从分组「明细 →」进入逐项明细后，再切回分组总览要恢复钻取前的筛选/全部组；
  // 用户手动选择的筛选不会被覆盖。
  if (view.value === 'groups' && autoTaskFilter.value) {
    const { taskId, previous } = autoTaskFilter.value
    autoTaskFilter.value = null
    if (taskFilter.value === taskId) taskFilter.value = previous
  }
})

function showTaskItems(taskId: string) {
  autoTaskFilter.value = { taskId, previous: taskFilter.value }
  taskFilter.value = taskId
  view.value = 'items'
  page.value = 1
}

/* ------------------------------------------------------------------ */
/* 选择集                                                              */
/* ------------------------------------------------------------------ */

const selected = ref<Set<string>>(new Set())

const selectedItems = computed(() => allItems.value.filter((item) => selected.value.has(item.id) && !item.protected))
const selectedBytes = computed(() => selectedItems.value.reduce((sum, item) => sum + item.size, 0))
const selectedRisky = computed(() => selectedItems.value.filter((item) => item.risk === 'risky').length)
const selectedCaution = computed(() => selectedItems.value.filter((item) => item.risk === 'caution').length)
const cleanPreflight = computed(() => buildCleanPreflight({
  selectedIds: [...selected.value],
  currentItems: allItems.value,
  scan: state.scan,
  configuredMode: state.settings?.clean.mode,
  quarantineEnabled: state.settings?.quarantine.enabled,
  highRiskQuarantine: state.settings?.clean.highRiskQuarantine,
  recycleFallback: state.settings?.clean.quarantineFallback,
}))
const summary = computed(() => summarizeSelection(allItems.value, selected.value, state.tasks))

function toggleItem(item: CleanItem, value: boolean) {
  if (item.protected) return
  const next = new Set(selected.value)
  if (value) next.add(item.id)
  else next.delete(item.id)
  selected.value = next
}

function addIds(ids: Iterable<string>) {
  const next = new Set(selected.value)
  for (const id of ids) if (!protectedIdSet.value.has(id)) next.add(id)
  selected.value = next
}

function removeIds(ids: Iterable<string>) {
  const next = new Set(selected.value)
  for (const id of ids) next.delete(id)
  selected.value = next
}

function clearSelection() {
  selected.value = new Set()
}

function applyRecommendation() {
  selected.value = new Set(recommendedIds.value)
  appliedPolicyKey.value = policyKey.value
  ElMessage.success(`已按推荐策略勾选 ${recommendedIds.value.length} 项内容`)
}

function selectSafeOnly() {
  recommendMinSize.value = 0
  recommendIncludeCaution.value = false
  selected.value = new Set(recommendedIds.value)
  appliedPolicyKey.value = policyKey.value
  ElMessage.success(`已勾选 ${selected.value.size} 项推荐内容`)
}

function selectLargeFiles() {
  const ids: string[] = []
  for (const item of cleanableItems.value) {
    if (item.size >= 100 * 1024 ** 2 && item.risk !== 'risky') ids.push(item.id)
  }
  selected.value = new Set(ids)
  ElMessage.success(ids.length ? `已勾选 ${ids.length} 项大于 100 MB 的内容` : '没有大于 100 MB 的可清理内容')
}

function selectFiltered() {
  addIds(filtered.value.map((item) => item.id))
  ElMessage.success(`已勾选当前筛选的 ${filtered.value.length} 项`)
}

function invertFiltered() {
  const next = new Set(selected.value)
  for (const item of filtered.value) {
    if (next.has(item.id)) next.delete(item.id)
    else next.add(item.id)
  }
  selected.value = next
}

function selectPaged(value: boolean) {
  const ids = paged.value.filter((item) => !item.protected).map((item) => item.id)
  if (value) addIds(ids)
  else removeIds(ids)
}

const pagedState = computed(() => selectionState(paged.value.map((item) => item.id), selected.value))

function toggleGroup(group: TaskGroup, value: boolean) {
  if (value) addIds(group.ids)
  else removeIds(group.ids)
}

function groupState(group: TaskGroup) {
  return selectionState(group.ids, selected.value)
}

function toggleExpanded(taskId: string) {
  const next = new Set(expanded.value)
  if (next.has(taskId)) next.delete(taskId)
  else next.add(taskId)
  expanded.value = next
}

/* ------------------------------------------------------------------ */
/* 详情抽屉                                                             */
/* ------------------------------------------------------------------ */

const detail = ref<CleanItem | null>(null)
const detailVisible = ref(false)

const KIND_LABELS: Record<ItemKind, string> = {
  file: '文件',
  directory: '文件夹',
  registry: '注册表项',
  command: '命令',
  entry: '启动项',
}

const RISK_EXPLAIN: Record<RiskLevel, string> = {
  safe: '安全项：缓存、日志、临时文件等可自动重建的内容，删除后应用会重新生成，一般不影响正常使用。',
  caution: '谨慎项：可能影响某些功能，或需要重新下载 / 重新登录，默认不勾选。建议先「打开位置」核对用途再选。',
  risky: '高风险项：可能影响软件运行，或需要人工判断。默认不勾选；即使勾选，清理时也会先放入隔离区，可随时恢复。',
}

const META_LABELS: Record<string, string> = {
  browser: '浏览器',
  profile: '配置文件',
  app: '所属应用',
  publisher: '发布者',
  ruleId: '命中规则',
  rule: '命中规则',
  reason: '判断依据',
  lastUsed: '最近使用',
  version: '版本',
  key: '注册表键',
  command: '命令',
  target: '目标',
  userId: '用户',
  source: '来源',
  duplicateOf: '重复于',
}

function openDetail(item: CleanItem) {
  detail.value = item
  detailVisible.value = true
}

const detailMeta = computed(() => {
  const raw = detail.value?.meta
  if (!raw) return []
  const entries: Array<{ label: string; value: string }> = []
  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === undefined || typeof value === 'object') continue
    const text = typeof value === 'boolean' ? (value ? '是' : '否') : String(value)
    if (!text.trim()) continue
    entries.push({ label: META_LABELS[key] ?? key, value: text.length > 160 ? `${text.slice(0, 160)}…` : text })
    if (entries.length >= 10) break
  }
  return entries
})

const detailRiskText = computed(() => {
  if (!detail.value) return ''
  if (detail.value.protected) {
    return '受保护项：命中路径策略的保护名单（系统关键目录 / 用户重要目录），CordClean 不会删除。如确认无用，请自行在系统里处理。'
  }
  return RISK_EXPLAIN[detail.value.risk]
})

function detailSelected(item: CleanItem) {
  return selected.value.has(item.id)
}

function toggleDetailSelection() {
  if (!detail.value || detail.value.protected) return
  toggleItem(detail.value, !selected.value.has(detail.value.id))
}

/* ------------------------------------------------------------------ */
/* 扫描 / 清理动作                                                      */
/* ------------------------------------------------------------------ */

const dryRun = ref(false)
const showConfirm = ref(false)

const scanTaskName = computed(() => {
  const id = state.scanProgress?.taskId
  return id ? taskName(id) : ''
})

const scanTaskCount = computed(() => new Set(cleanableItems.value.map((item) => item.taskId)).size)

const itemsByTask = computed(() => {
  const map = new Map<string, { count: number; bytes: number }>()
  for (const item of allItems.value) {
    const current = map.get(item.taskId) ?? { count: 0, bytes: 0 }
    current.count++
    current.bytes += item.size
    map.set(item.taskId, current)
  }
  return map
})

async function runScanWith(ids: string[]) {
  if (state.scanning || state.cleaning) {
    ElMessage.info('正在扫描或清理中，请稍候')
    return
  }
  // 独立扫描进度页：避免结果页在扫描过程中被进度事件反复干扰
  state.scan = undefined
  state.page = 'scanning'
  try {
    if (!(await startScan(ids))) {
      // 极小概率的竞态：startScan 发现已有扫描，恢复结果页而不是停在空进度页
      if (state.page === 'scanning') state.page = 'clean'
      ElMessage.info('已有扫描正在进行')
      return
    }
    const report = state.scan as { cancelled?: boolean; items?: unknown[] } | null | undefined
    // 扫描完成后停留在专门的扫描结果页；用户点“去选择可清理项”再回清理页。
    // 只有用户主动切走页面时才用通知告知结果，避免把用户强行拽回。
    if (state.page !== 'scanning') {
      if (report?.cancelled) {
        ElNotification({ title: '扫描已取消', message: '已保留部分扫描结果', type: 'warning' })
      } else {
        ElNotification({ title: '扫描完成', message: `发现 ${report?.items?.length ?? 0} 个可清理项`, type: 'success' })
      }
    }
  } catch (error) {
    if (state.page === 'scanning') state.page = 'clean'
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function runScan() {
  const ids = selectedTaskIds.value.filter((id) => state.tasks.some((task) => task.id === id))
  if (!ids.length) {
    ElMessage.warning('请先勾选要扫描的清理项（默认已勾选安全项）')
    return
  }
  await runScanWith(ids)
}

async function runScanSingle(taskId: string) {
  selectedTaskIds.value = [taskId]
  await runScanWith([taskId])
}

/* 空结果分类：扫描中 / 真的没有可清理项 / 只有受保护项 / 被筛选藏掉 */
const emptyKind = computed(() =>
  emptyResultKind({
    hasScan: Boolean(scan.value),
    scanning: scanning.value,
    cleanableCount: cleanableItems.value.length,
    protectedCount: protectedItems.value.length,
    filteredCount: filtered.value.length,
    filtersActive: filtersActive.value,
  }),
)

/**
 * 新扫描结果 vs 同一结果的重新进入：
 * - 同一 scanId 且 24h 内 → 恢复筛选/选择/推荐策略（用户切去别的页面再回来不丢上下文）；
 * - 新扫描结果 → 重新应用推荐策略并清空筛选（旧选择套到新结果上没有意义）。
 */
watch(
  scan,
  () => {
    const currentScanId = scan.value?.scanId
    const saved = parseCleanSession(loadRaw(SESSION_KEY))
    const validIds = new Set(allItems.value.map((item) => item.id))
    const protectedIds = new Set(protectedItems.value.map((item) => item.id))
    if (saved && shouldRestoreSession(saved, currentScanId, Date.now())) {
      search.value = saved.filters.search
      riskFilter.value = saved.filters.risk
      sizeFilter.value = saved.filters.size
      taskFilter.value = saved.filters.task
      onlyRecommended.value = saved.filters.onlyRecommended
      recommendMinSize.value = ALLOWED_MIN_SIZE.includes(saved.recommend.minSize) ? saved.recommend.minSize : 0
      recommendIncludeCaution.value = saved.recommend.includeCaution
      selected.value = new Set(restoreSelection(saved, validIds, protectedIds))
      appliedPolicyKey.value = policyKey.value
    } else {
      selected.value = new Set(recommendedIds.value)
      appliedPolicyKey.value = policyKey.value
      resetFilters()
    }
    expanded.value = new Set()
    page.value = 1
    applyPageIntent()
  },
  { immediate: true },
)

/** 保存当前扫描结果下的筛选与选择（页面卸载/变化时都会被调用，脏数据由解析层兜底） */
function saveCleanSession(): void {
  const current = scan.value
  if (!current?.scanId) return
  savePref(SESSION_KEY, {
    scanId: current.scanId,
    savedAt: Date.now(),
    filters: {
      search: search.value,
      risk: riskFilter.value,
      size: sizeFilter.value,
      task: taskFilter.value,
      onlyRecommended: onlyRecommended.value,
    },
    selectedIds: [...selected.value].slice(0, MAX_PERSISTED_SELECTION),
    recommend: { minSize: recommendMinSize.value, includeCaution: recommendIncludeCaution.value },
  })
}

watch(
  [selected, search, riskFilter, sizeFilter, taskFilter, onlyRecommended, recommendMinSize, recommendIncludeCaution],
  saveCleanSession,
)
onBeforeUnmount(saveCleanSession)

function askClean() {
  if (!selected.value.size || !cleanPreflight.value.actionable) {
    ElMessage.warning('请先勾选要清理的项目')
    return
  }
  showConfirm.value = true
}

async function confirmClean() {
  const preflight = cleanPreflight.value
  if (!preflight.actionable || preflight.staleSelection > 0) {
    const valid = new Set(allItems.value.filter((item) => !item.protected).map((item) => item.id))
    selected.value = new Set([...selected.value].filter((id) => valid.has(id)))
    ElMessage.warning('选择内容已与当前扫描结果不一致，已移除无效项目。请重新核对后再确认。')
    return
  }
  showConfirm.value = false
  // 立即切到独立进度页：实时状态 + 避免用户在结果列表上继续误点。
  // 先清掉旧报告并把 cleaning 置为 true，确保进度页首帧不会闪现上一次结果。
  state.cleanSelection = [...selected.value]
  state.lastClean = undefined
  state.cleanProgress = undefined
  state.cleaning = true
  state.page = 'cleaning'
  let planId: string | undefined
  try {
    // ActionPlan：先创建统一计划对象 → 记录用户确认（审批）→ 再交给执行器消费
    const plan = await createCleanPlan([...selected.value], {
      dryRun: dryRun.value,
      summary: `界面清理：${selectedItems.value.length} 项 / ${formatBytes(selectedBytes.value)}`,
    })
    planId = plan.id
    await approveCleanPlan(plan.id, 'ui')
    // 完成提示由 store 的 clean/done 统一处理：仍在清理页时不重复弹，
    // 切到其他页面时由全局通知提醒，避免同一次清理收到两条消息。
    await startClean([...selected.value], { dryRun: dryRun.value, planId: plan.id })
  } catch (error) {
    if (planId) {
      try {
        await cancelCleanPlan(planId)
      } catch {
        /* 计划可能已被执行器标记失败，忽略取消异常 */
      }
    }
    // 只有仍停留在进度页时才把用户带回结果页；已经切走的页面不强行拽回
    if (state.page === 'cleaning') state.page = 'clean'
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

/** 移动到指定文件夹（不删除、可回退），完成后重新扫描刷新列表 */
async function askMove() {
  if (!selectedItems.value.length) {
    ElMessage.warning('请先勾选要移动的项目')
    return
  }
  try {
    const result = await ElMessageBox.prompt(
      `将所选 ${selected.value.size} 项移动到目标文件夹（不删除，可手动移回）。`,
      '移动到…',
      {
        confirmButtonText: '开始移动',
        cancelButtonText: '取消',
        inputPlaceholder: '例如 D:\\CordClean-backup',
        inputValidator: (value: string) => (value && value.trim() ? true : '请输入目标文件夹的绝对路径'),
      },
    )
    const target = result.value.trim()
    const moved = await moveFiles(selectedItems.value.map((item) => item.path), target)
    if (moved.moved.length) {
      ElMessage.success(`已移动 ${moved.moved.length} 项（${formatBytes(moved.freedBytes)}）到 ${target}`)
      await runScan()
    } else {
      ElMessage.warning('没有项目被移动')
    }
    if (moved.failed.length) ElMessage.warning(`${moved.failed.length} 项移动失败`)
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

async function handleBulkCommand(command: string) {
  if (command === 'recommend') applyRecommendation()
  else if (command === 'safe') selectSafeOnly()
  else if (command === 'large') selectLargeFiles()
  else if (command === 'filtered') selectFiltered()
  else if (command === 'invert') invertFiltered()
  else if (command === 'clear') clearSelection()
}
</script>

<template>
  <div class="cc-page clean-view">
    <el-alert v-if="scanning" type="info" :closable="false" show-icon class="scanning-banner">
      <template #title>
        <span>扫描正在进行，本页操作已暂停。</span>
        <el-button link type="primary" @click="state.page = 'scanning'">查看实时扫描进度</el-button>
      </template>
    </el-alert>
    <el-alert v-if="cleaning" type="warning" :closable="false" show-icon class="cleaning-banner">
      <template #title>
        <span>清理正在进行，本页操作已暂停。</span>
        <el-button link type="primary" @click="state.page = 'cleaning'">查看实时清理进度</el-button>
      </template>
    </el-alert>
    <div class="cc-page-title">
      <div>
        <h1>扫描与清理</h1>
        <p>扫描后先看分组总览：安全项已自动勾选，谨慎 / 高风险项需要你确认；看不明白的项可以展开说明或打开位置。</p>
      </div>
      <div class="cc-actions">
        <el-switch v-model="dryRun" active-text="仅预演" />
        <el-button :disabled="!scanning" @click="cancelScan">取消</el-button>
        <el-button type="primary" :loading="scanning" :disabled="scanning || cleaning" @click="runScan">
          {{ scanning ? '扫描中…' : '开始扫描' }}
        </el-button>
      </div>
    </div>

    <WorkflowSteps :active="workflowActive" />

    <CleanTaskPicker
      :tasks="tasks"
      :selected-ids="selectedTaskIds"
      :disabled="scanning || cleaning"
      :items-by-task="itemsByTask"
      @update:selected-ids="selectedTaskIds = $event"
      @scan="runScan"
      @scan-task="runScanSingle"
    />
    <div v-if="scanning" class="progress-box">
      <el-progress :percentage="100" :indeterminate="true" :show-text="false" :stroke-width="6" />
      <div class="cc-faint">
        正在扫描 <b>{{ scanTaskName || '…' }}</b>
        · 已发现 {{ state.scanProgress?.items ?? 0 }} 项
        · {{ formatBytes(state.scanProgress?.bytes ?? 0) }}
      </div>
    </div>

    <!-- 尚无扫描结果：引导 -->
    <div v-if="!scan" class="cc-card empty-guide">
      <h3>还没有扫描结果</h3>
      <div class="guide-steps">
        <div class="guide-step"><span class="step-no">1</span><div><b>勾选能力并扫描</b><p>默认已勾选安全任务，点击右上角「开始扫描」。</p></div></div>
        <div class="guide-step"><span class="step-no">2</span><div><b>看分组总览</b><p>按类别和任务汇总大小，安全项自动推荐；整组勾选比逐条翻更省事。</p></div></div>
        <div class="guide-step"><span class="step-no">3</span><div><b>微调后清理</b><p>展开样例或切到「逐项明细」核对；高风险项会先放隔离区，可恢复。</p></div></div>
      </div>
    </div>

    <!-- 扫描结果 -->
    <template v-else>
      <span ref="resultsAnchor" class="results-anchor" />
      <!-- 空结果：区分「真的没有」「只有受保护项」，避免用户以为是 bug -->
      <div v-if="emptyKind === 'none' || emptyKind === 'protected-only'" class="cc-card empty-guide scan-empty">
        <h3>{{ emptyKind === 'protected-only' ? '没有可自动清理的内容' : '本次扫描没有发现可清理项' }}</h3>
        <p>
          {{
            emptyKind === 'protected-only'
              ? `扫描到 ${protectedItems.length} 项受保护内容（系统关键目录 / 用户重要目录），CordClean 不会删除；可以查看原因或调整扫描任务后再试。`
              : '可能原因：所选任务本次没有命中内容、缓存已被其它程序清理，或扫描范围内确实没有可清理项。'
          }}
        </p>
        <div class="cc-actions">
          <el-button v-if="protectedItems.length" size="small" @click="view = 'protected'">查看受保护项（{{ protectedItems.length }}）</el-button>
          <el-button size="small" type="primary" :disabled="scanning || cleaning" @click="runScan">重新扫描</el-button>
          <el-button size="small" @click="resetFilters">重置筛选</el-button>
        </div>
      </div>
      <div v-if="cleanableItems.length" class="cc-grid cc-grid-4">
        <div class="cc-card cc-stat">
          <div class="cc-stat-label">可清理项</div>
          <div class="cc-stat-value">{{ cleanableItems.length.toLocaleString('zh-CN') }}</div>
          <div class="cc-stat-sub">{{ formatBytes(cleanableBytes) }} · {{ scanTaskCount }} 个任务</div>
        </div>
        <div class="cc-card cc-stat">
          <div class="cc-stat-label">推荐清理（默认推荐）</div>
          <div class="cc-stat-value">{{ recommendedIds.length.toLocaleString('zh-CN') }}</div>
          <div class="cc-stat-sub">{{ formatBytes(recommendedBytes) }} · 可一键应用</div>
        </div>
        <div class="cc-card cc-stat">
          <div class="cc-stat-label">需要你确认</div>
          <div class="cc-stat-value">{{ (riskCounts.caution + riskCounts.risky).toLocaleString('zh-CN') }}</div>
          <div class="cc-stat-sub">谨慎 {{ riskCounts.caution }} 项 · 高风险 {{ riskCounts.risky }} 项</div>
        </div>
        <div class="cc-card cc-stat">
          <div class="cc-stat-label">受保护（不可清理）</div>
          <div class="cc-stat-value">{{ protectedItems.length.toLocaleString('zh-CN') }}</div>
          <div class="cc-stat-sub">命中路径策略，扫描已跳过</div>
        </div>
      </div>

      <p v-if="cleanableItems.length" class="reconcile cc-hint">
        扫描发现 {{ allItems.length }} 项（{{ formatBytes(totalBytes) }}）：
        可清理 {{ cleanableItems.length }} 项（{{ formatBytes(cleanableBytes) }}）
        + 受保护 {{ protectedItems.length }} 项（{{ formatBytes(protectedBytes) }}）；
        可清理中默认推荐 {{ recommendedIds.length }} 项（{{ formatBytes(recommendedBytes) }}），
        需确认 {{ riskCounts.caution + riskCounts.risky }} 项（{{ formatBytes(needConfirmBytes) }}）。
      </p>

      <!-- 推荐策略横幅 -->
      <div v-if="cleanableItems.length" class="cc-card recommend-banner">
        <div class="banner-main">
          <div class="banner-icon">✨</div>
          <div class="banner-text">
            <b>智能推荐</b>
            <p>
              已按推荐策略（默认推荐项{{ recommendIncludeCaution ? ' + 谨慎项' : '' }}）勾选 <b>{{ recommendedIds.length }}</b> 项（{{ formatBytes(recommendedBytes) }}）；
              谨慎 {{ riskCounts.caution }} 项、高风险 {{ riskCounts.risky }} 项、受保护 {{ protectedItems.length }} 项默认不勾选。
              看不明白的项目可展开「说明」或打开位置核对。
            </p>
            <p v-if="policyStale" class="policy-stale">推荐策略已变更，点击「应用推荐」重新勾选。</p>
          </div>
        </div>
        <div class="banner-actions">
          <label class="policy-field">
            <span>推荐阈值</span>
            <el-select v-model="recommendMinSize" size="small" style="width: 116px" class="recommend-min-size">
              <el-option v-for="option in SIZE_OPTIONS" :key="option.value" :label="option.value === 'all' ? '不限大小' : option.label" :value="option.bytes" />
            </el-select>
          </label>
          <label class="policy-field">
            <el-switch v-model="recommendIncludeCaution" size="small" class="recommend-caution" />
            <span>包含谨慎项</span>
          </label>
          <el-button size="small" @click="selectSafeOnly">只选推荐项</el-button>
          <el-button size="small" type="primary" @click="applyRecommendation">应用推荐</el-button>
        </div>
      </div>

      <!-- 三栏工作区：左分类 / 中结果 / 右摘要 -->
      <div class="clean-three-col">
        <aside class="clean-col-left cc-card">
          <div class="clean-col-title">分类</div>
          <button type="button" class="category-filter-item" :class="{ active: categoryFilter === 'all' }" @click="setCategory('all')">
            <span class="category-dot" style="background: var(--el-color-primary)" />
            <span class="cat-name">全部分类</span>
            <span class="cat-meta">{{ cleanableItems.length }} 项</span>
          </button>
          <button
            v-for="cat in sidebarCategories"
            :key="cat.id"
            type="button"
            class="category-filter-item"
            :class="{ active: categoryFilter === cat.id }"
            @click="setCategory(cat.id)"
          >
            <span class="category-dot" :style="{ background: cat.color }" />
            <span class="cat-name">{{ cat.name }}</span>
            <span class="cat-meta">{{ cat.count }} 项 · {{ formatBytes(cat.bytes) }}</span>
          </button>
          <div v-if="!sidebarCategories.length" class="cc-faint clean-col-empty">暂无可清理分类</div>
        </aside>

        <div class="clean-col-center">
      <!-- 结果面板 -->
      <div class="cc-card result-card">
        <div class="result-head">
          <div class="view-tabs">
            <button type="button" class="view-tab" :class="{ active: view === 'groups' }" data-view="groups" @click="view = 'groups'">分组总览</button>
            <button type="button" class="view-tab" :class="{ active: view === 'items' }" data-view="items" @click="view = 'items'">逐项明细</button>
            <button type="button" class="view-tab" :class="{ active: view === 'protected' }" data-view="protected" @click="view = 'protected'">受保护（{{ protectedItems.length }}）</button>
          </div>
          <div class="result-actions">
            <el-input v-model="search" size="small" placeholder="搜索名称 / 路径 / 说明…" clearable class="search-input" style="width: 220px" />
            <el-select v-if="view !== 'protected'" v-model="sizeFilter" size="small" style="width: 118px" class="size-filter">
              <el-option v-for="option in SIZE_OPTIONS" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <el-select v-if="view !== 'protected'" v-model="taskFilter" size="small" style="width: 150px" class="task-filter">
              <el-option label="全部任务" value="all" />
              <el-option v-for="task in tasks.filter((t) => itemsByTask.has(t.id))" :key="task.id" :label="task.name" :value="task.id" />
            </el-select>
            <el-select v-if="view !== 'protected'" v-model="sort" size="small" style="width: 150px" class="sort-select">
              <el-option v-for="option in SORT_OPTIONS" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <el-checkbox v-if="view !== 'protected'" v-model="onlyRecommended" size="small" class="only-recommended">只看推荐</el-checkbox>
          </div>
        </div>

        <div v-if="view !== 'protected'" class="risk-filters">
          <button type="button" class="risk-filter" :class="{ active: riskFilter === 'all' }" data-risk="all" @click="riskFilter = 'all'">全部 {{ cleanableItems.length }}</button>
          <button type="button" class="risk-filter" :class="{ active: riskFilter === 'safe' }" data-risk="safe" @click="riskFilter = 'safe'">安全 {{ riskCounts.safe }}</button>
          <button type="button" class="risk-filter" :class="{ active: riskFilter === 'caution' }" data-risk="caution" @click="riskFilter = 'caution'">谨慎 {{ riskCounts.caution }}</button>
          <button type="button" class="risk-filter" :class="{ active: riskFilter === 'risky' }" data-risk="risky" @click="riskFilter = 'risky'">高风险 {{ riskCounts.risky }}</button>
          <span class="filter-sep" />
          <span class="cc-faint">{{ formatTime(scan.startedAt) }} 扫描 · 耗时 {{ formatDuration(scan.elapsedMs) }}</span>
          <span v-if="scan.stats.truncated" class="cc-pill risk-caution">结果已截断</span>
          <span class="cc-faint">当前筛选 {{ filtered.length.toLocaleString('zh-CN') }} 项 · {{ formatBytes(filteredBytes) }}</span>
          <span class="filter-spacer" />
          <el-button size="small" text :disabled="!filtered.length" @click="selectFiltered">选中筛选结果</el-button>
          <el-button size="small" text :disabled="!filtered.length" @click="invertFiltered">反选</el-button>
          <el-button size="small" text :disabled="!selected.size" @click="clearSelection">清空选择</el-button>
          <el-button size="small" text :disabled="!filtersActive" @click="resetFilters">重置筛选</el-button>
        </div>

        <!-- 分组总览 -->
        <div v-if="view === 'groups'" class="group-list">
          <div v-for="category in categoryGroups" :key="category.category" class="category-block">
            <div class="category-head">
              <span class="category-dot" :style="{ background: category.color }" />
              <b>{{ category.name }}</b>
              <span class="cc-faint">{{ category.tasks.reduce((sum, group) => sum + group.count, 0) }} 项 · {{ formatBytes(category.bytes) }}</span>
              <span class="cc-faint">推荐 {{ category.recommendCount }}</span>
            </div>

            <div v-for="group in category.tasks" :key="group.taskId" class="group-row" :data-task-id="group.taskId">
              <el-checkbox
                class="group-checkbox"
                :model-value="groupState(group) === 'all'"
                :indeterminate="groupState(group) === 'partial'"
                @change="(value: any) => toggleGroup(group, !!value)"
              />
              <div class="group-main">
                <div class="group-title">
                  <span class="task-icon">{{ taskIcon(group.taskId) }}</span>
                  <b>{{ group.name }}</b>
                  <span class="cc-pill" :class="`risk-${group.risk}`">{{ RISK_META[group.risk].name }}</span>
                  <span v-if="group.recommendCount" class="recommend-tag">推荐 {{ group.recommendCount }}</span>
                  <span v-if="protectedByTask.get(group.taskId)" class="protected-tag">另有 {{ protectedByTask.get(group.taskId) }} 项受保护</span>
                </div>
                <div class="group-desc">
                  {{ taskMap.get(group.taskId)?.description ?? '点击「明细」查看具体项目' }}
                </div>
                <div class="group-bar">
                  <span :style="{ width: `${Math.max(2, (group.bytes / maxGroupBytes) * 100)}%` }" />
                </div>
              </div>
              <div class="group-stats">
                <div class="group-size">{{ formatBytes(group.bytes) }}</div>
                <div class="cc-faint">{{ group.count }} 项</div>
              </div>
              <div class="group-actions">
                <button type="button" class="mini-btn subtle-btn" :aria-expanded="expanded.has(group.taskId)" @click="toggleExpanded(group.taskId)">
                  <SectionIcon name="book" :size="13" />
                  <span>{{ expanded.has(group.taskId) ? '收起说明' : `说明 / 样例（${group.samples.length}）` }}</span>
                  <span class="btn-chevron" :class="{ open: expanded.has(group.taskId) }" aria-hidden="true">⌄</span>
                </button>
                <button type="button" class="mini-btn detail-btn" @click="showTaskItems(group.taskId)">
                  <span>查看明细</span>
                  <span class="btn-arrow" aria-hidden="true">→</span>
                </button>
              </div>

              <div v-if="expanded.has(group.taskId)" class="group-samples">
                <div v-for="sample in group.samples" :key="sample.id" class="sample-row">
                  <div class="sample-main">
                    <div class="sample-title">
                      {{ sample.title }}
                      <span class="cc-pill" :class="`risk-${sample.risk}`">{{ RISK_META[sample.risk].name }}</span>
                    </div>
                    <div class="cc-path" :title="sample.path">{{ sample.path }}</div>
                    <div v-if="sample.note" class="sample-note">说明：{{ sample.note }}</div>
                  </div>
                  <div class="sample-size">{{ formatBytes(sample.size) }}</div>
                  <div class="sample-actions">
                    <button type="button" class="link item-detail-btn" @click="openDetail(sample)">详情</button>
                    <button type="button" class="link" @click="openPath(sample.path)">打开位置</button>
                  </div>
                </div>
                <div v-if="group.count > group.samples.length" class="sample-more">
                  还有 {{ group.count - group.samples.length }} 项，点「明细 →」查看全部（按大小排序）
                </div>
              </div>
            </div>
          </div>

          <div v-if="!categoryGroups.length" class="cc-empty">
            {{ filtersActive ? '当前筛选没有匹配项。' : '本次扫描没有可清理项。' }}
            <el-button v-if="filtersActive" size="small" text @click="resetFilters">重置筛选</el-button>
            <el-button v-else size="small" text @click="runScan">重新扫描</el-button>
          </div>
        </div>

        <!-- 逐项明细 -->
        <div v-else-if="view === 'items'" class="item-list">
          <div class="bulk-bar">
            <el-checkbox
              :model-value="pagedState === 'all'"
              :indeterminate="pagedState === 'partial'"
              @change="(value: any) => selectPaged(!!value)"
            >
              本页全选
            </el-checkbox>
            <span class="cc-faint">本页 {{ paged.length }} 项</span>
            <span class="cc-faint">已选 {{ selected.size }} 项 · {{ formatBytes(selectedBytes) }}</span>
            <span class="filter-spacer" />
            <span class="cc-faint">按当前排序，共 {{ filtered.length.toLocaleString('zh-CN') }} 项</span>
          </div>

          <el-table
            :data="paged"
            size="small"
            :row-key="(row: CleanItem) => row.id"
            @row-click="(row: CleanItem) => toggleItem(row, !selected.has(row.id))"
            style="width: 100%"
            :empty-text="'没有匹配的清理项'"
          >
            <el-table-column width="46">
              <template #default="{ row }">
                <el-checkbox
                  :model-value="selected.has(row.id)"
                  :disabled="row.protected"
                  @click.stop
                  @change="(value: any) => toggleItem(row, !!value)"
                />
              </template>
            </el-table-column>
            <el-table-column label="名称 / 说明" min-width="320">
              <template #default="{ row }">
                <div class="item-row" :data-item-id="row.id">
                  <div class="item-title">{{ row.title }}</div>
                  <div v-if="row.note" class="item-note">{{ row.note }}</div>
                  <div class="cc-path" :title="row.path">{{ row.path }}</div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="任务" width="130">
              <template #default="{ row }">
                <span class="cc-faint">{{ taskName(row.taskId) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="大小" width="92" align="right">
              <template #default="{ row }">
                <span class="cc-mono">{{ row.size ? formatBytes(row.size) : '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="修改时间" width="132">
              <template #default="{ row }">
                <span class="cc-faint">{{ row.mtimeMs ? formatTime(row.mtimeMs) : '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="风险" width="82">
              <template #default="{ row }">
                <span class="cc-pill" :class="`risk-${row.risk}`">{{ RISK_META[row.risk as RiskLevel].name }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="132">
              <template #default="{ row }">
                <button type="button" class="link item-detail-btn" @click.stop="openDetail(row)">详情</button>
                <button type="button"
                  v-if="row.kind === 'file' || row.kind === 'directory' || row.kind === 'entry'"
                  class="link"
                  @click.stop="openPath(row.path)"
                >
                  打开位置
                </button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="page"
              v-model:page-size="pageSize"
              :page-sizes="[100, 200, 500]"
              :total="filtered.length"
              layout="total, sizes, prev, pager, next, jumper"
              background
              size="small"
            />
          </div>
        </div>

        <!-- 受保护项 -->
        <div v-else class="protected-list">
          <div class="protected-tip">
            🛡️ 这些项目命中路径策略的保护名单（系统关键目录 / 用户重要目录），CordClean 不会删除，也不会出现在可清理列表里。
          </div>
          <div v-for="item in protectedFiltered" :key="item.id" class="protected-row">
            <div class="protected-main">
              <div class="sample-title">
                {{ item.title }}
                <span class="cc-pill" :class="`risk-${item.risk}`">{{ RISK_META[item.risk].name }}</span>
                <span class="protected-tag">受保护</span>
              </div>
              <div class="cc-path" :title="item.path">{{ item.path }}</div>
              <div v-if="item.note" class="sample-note">{{ item.note }}</div>
            </div>
            <div class="sample-size">{{ item.size ? formatBytes(item.size) : '—' }}</div>
            <div class="sample-actions">
              <button type="button" class="link item-detail-btn" @click="openDetail(item)">详情</button>
              <button type="button" class="link" @click="openPath(item.path)">打开位置</button>
            </div>
          </div>
          <div v-if="!protectedItems.length" class="cc-empty">本次扫描没有受保护项。</div>
          <div v-else-if="!protectedFiltered.length" class="cc-empty">
            没有匹配「{{ search }}」的受保护项。
            <el-button size="small" text @click="search = ''">清除搜索</el-button>
          </div>
        </div>
      </div>
        </div>

        <aside class="clean-col-right">
          <div class="cc-card clean-summary-card">
            <div class="cc-card-title">
              <h3>清理摘要</h3>
              <span class="cc-faint">{{ selected.size }} 项已选</span>
            </div>
            <div class="summary-line"><span>已选项目</span><b>{{ selected.size }} 项</b></div>
            <div class="summary-line"><span>预计释放</span><b>{{ formatBytes(selectedBytes) }}</b></div>
            <div class="summary-line"><span>推荐项</span><b>{{ recommendedIds.length }} 项 · {{ formatBytes(recommendedBytes) }}</b></div>
            <div class="summary-risk">
              <span v-if="selected.size && !selectedCaution && !selectedRisky" class="cc-pill risk-safe">全部为安全项</span>
              <span v-if="selectedCaution" class="cc-pill risk-caution">谨慎 {{ selectedCaution }} 项</span>
              <span v-if="selectedRisky" class="cc-pill risk-risky">高风险 {{ selectedRisky }} 项</span>
            </div>
            <div v-if="summary.byTask.length" class="summary-tasks">
              <div v-for="task in summary.byTask.slice(0, 5)" :key="task.taskId" class="summary-task-row">
                <span>{{ task.name }}</span>
                <span class="cc-faint">{{ task.count }} 项</span>
              </div>
              <div v-if="summary.byTask.length > 5" class="cc-faint">还有 {{ summary.byTask.length - 5 }} 个任务</div>
            </div>
            <p class="summary-hint cc-faint">
              {{ dryRun ? '当前为预演模式：只统计，不删除任何文件。' : '确认后将生成 ActionPlan 并经你批准后执行；高风险项优先进入隔离区。' }}
            </p>
            <div class="summary-actions">
              <el-button size="small" :disabled="!cleanableItems.length" @click="applyRecommendation">应用推荐</el-button>
              <el-button type="primary" size="small" :disabled="!selected.size || cleaning || scanning" @click="askClean">
                {{ dryRun ? '预演清理' : '开始清理' }}
              </el-button>
            </div>
          </div>
        </aside>
      </div>

      <!-- 清理结果 -->
      <div v-if="state.lastClean" class="cc-card">
        <div class="cc-card-title">
          <h3><SectionIcon name="check" /> 上次清理结果</h3>
          <span class="cc-faint">{{ formatTime(state.lastClean.startedAt) }}</span>
        </div>
        <div class="cc-grid cc-grid-4">
          <div class="cc-stat">
            <div class="cc-stat-label">释放空间</div>
            <div class="cc-stat-value">{{ formatBytes(state.lastClean.freedBytes) }}</div>
          </div>
          <div class="cc-stat">
            <div class="cc-stat-label">清理项</div>
            <div class="cc-stat-value">{{ state.lastClean.cleaned }}</div>
          </div>
          <div class="cc-stat">
            <div class="cc-stat-label">隔离（可恢复）</div>
            <div class="cc-stat-value">{{ state.lastClean.quarantined }}</div>
          </div>
          <div class="cc-stat">
            <div class="cc-stat-label">失败</div>
            <div class="cc-stat-value" :style="{ color: state.lastClean.failed ? 'var(--cc-danger)' : undefined }">
              {{ state.lastClean.failed }}
            </div>
          </div>
        </div>
        <el-collapse v-if="state.lastClean.failures.length" class="failures">
          <el-collapse-item :title="`失败详情（${state.lastClean.failed}）`">
            <div v-for="failure in state.lastClean.failures.slice(0, 50)" :key="failure.itemId" class="failure-row">
              <span class="cc-path">{{ failure.path }}</span>
              <span class="cc-faint">{{ failure.message }}</span>
            </div>
          </el-collapse-item>
        </el-collapse>
      </div>
    </template>

    <!-- 底部操作栏 -->
    <div v-if="scan" class="footer-bar">
      <div class="footer-info">
        <span class="selected-count">已选 <b>{{ selected.size }}</b> 项 · <b>{{ formatBytes(selectedBytes) }}</b></span>
        <span v-if="selectedCaution" class="cc-pill risk-caution">{{ selectedCaution }} 项谨慎</span>
        <span v-if="selectedRisky" class="cc-pill risk-risky">{{ selectedRisky }} 项高风险 · 将隔离</span>
        <span v-if="summary.byTask.length" class="cc-faint">涉及 {{ summary.byTask.length }} 个任务</span>
      </div>
      <div class="cc-actions">
        <el-dropdown trigger="click" @command="handleBulkCommand">
          <el-button size="small">批量选择 ▾</el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="recommend">应用推荐（智能勾选）</el-dropdown-item>
              <el-dropdown-item command="safe">只选推荐项</el-dropdown-item>
              <el-dropdown-item command="large">选 ≥ 100 MB 的内容</el-dropdown-item>
              <el-dropdown-item command="filtered" divided>选中当前筛选结果</el-dropdown-item>
              <el-dropdown-item command="invert">反选当前筛选结果</el-dropdown-item>
              <el-dropdown-item command="clear">清空选择</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button v-if="cleaning" @click="cancelClean">取消清理</el-button>
        <el-button size="large" :disabled="!selected.size || cleaning || scanning" @click="askMove">移动到…</el-button>
        <el-button type="primary" size="large" :loading="cleaning" :disabled="!selected.size || scanning || cleaning" @click="askClean">
          {{ dryRun ? '预演清理' : '开始清理' }}
        </el-button>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="清理项详情" size="440px" @closed="detail = null">
      <div v-if="detail" class="detail-drawer">
        <div class="detail-head">
          <div class="detail-title">{{ detail.title }}</div>
          <span class="cc-pill" :class="`risk-${detail.risk}`">{{ RISK_META[detail.risk].name }}</span>
        </div>
        <div class="cc-path detail-path">{{ detail.path }}</div>

        <el-descriptions :column="1" border size="small" class="detail-desc">
          <el-descriptions-item label="类型">{{ KIND_LABELS[detail.kind] ?? detail.kind }}</el-descriptions-item>
          <el-descriptions-item label="大小">{{ detail.size ? formatBytes(detail.size) : '—' }}</el-descriptions-item>
          <el-descriptions-item label="修改时间">{{ detail.mtimeMs ? formatTime(detail.mtimeMs) : '—' }}</el-descriptions-item>
          <el-descriptions-item label="所属任务">{{ taskName(detail.taskId) }}</el-descriptions-item>
          <el-descriptions-item label="分类">{{ CATEGORIES[detail.category]?.name ?? detail.category }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="detail.note" class="detail-block">
          <div class="detail-block-title">说明</div>
          <p>{{ detail.note }}</p>
        </div>

        <div class="detail-block" :class="detail.protected ? 'detail-safety protected' : `detail-safety risk-${detail.risk}`">
          <div class="detail-block-title">{{ detail.protected ? '受保护原因' : '安全说明' }}</div>
          <p>{{ detailRiskText }}</p>
        </div>

        <div v-if="detailMeta.length" class="detail-block">
          <div class="detail-block-title">附加信息</div>
          <div v-for="entry in detailMeta" :key="entry.label" class="meta-row">
            <span class="cc-faint">{{ entry.label }}</span>
            <span class="meta-value">{{ entry.value }}</span>
          </div>
        </div>

        <div class="detail-actions">
          <el-button size="small" @click="openPath(detail.path)">打开位置</el-button>
          <el-button v-if="!detail.protected" size="small" type="primary" @click="toggleDetailSelection">
            {{ detailSelected(detail) ? '取消选择' : '选中此项' }}
          </el-button>
          <span v-if="detail.protected" class="cc-faint">受保护项不可清理</span>
        </div>
      </div>
    </el-drawer>

    <!-- 清理确认 -->
    <el-dialog v-model="showConfirm" title="确认清理" width="520px">
      <div class="confirm-dialog">
        <p>
          即将{{ dryRun ? '预演' : '' }}处理 <b>{{ cleanPreflight.actionable }}</b> 项，扫描时记录大小合计 <b>{{ formatBytes(cleanPreflight.bytes) }}</b>。
        </p>
        <div class="confirm-mode">
          <b>默认处理方式：{{ cleanPreflight.modeLabel }}</b>
          <span v-if="cleanPreflight.recoverability === 'permanent'" class="warn-text">普通项目按永久删除处理，通常无法恢复。</span>
          <span v-else-if="cleanPreflight.recoverability === 'recycle'" class="cc-faint">普通项目进入 Windows 回收站；空间不会立即释放，可在 Windows 中还原。</span>
          <span v-else class="cc-faint">进入 CordClean 隔离区，可在隔离区管理中恢复。</span>
          <span v-if="cleanPreflight.highRiskForcedToQuarantine" class="cc-faint">高风险项目另受强制隔离策略处理，不一定采用上方默认方式。</span>
          <span v-if="cleanPreflight.recycleFallbackToQuarantine && cleanPreflight.mode === 'recycle'" class="cc-faint">若回收站不可用，系统可能按设置回退到隔离区。</span>
        </div>
        <div class="confirm-risk">
          <span v-if="summary.byRisk.safe.count" class="cc-pill risk-safe">安全 {{ summary.byRisk.safe.count }}</span>
          <span v-if="summary.byRisk.caution.count" class="cc-pill risk-caution">谨慎 {{ summary.byRisk.caution.count }}</span>
          <span v-if="summary.byRisk.risky.count" class="cc-pill risk-risky">高风险 {{ summary.byRisk.risky.count }}</span>
        </div>
        <div v-if="summary.byTask.length" class="confirm-tasks">
          <div v-for="task in summary.byTask.slice(0, 8)" :key="task.taskId" class="confirm-task-row">
            <span>{{ task.name }}</span>
            <span class="cc-faint">{{ task.count }} 项 · {{ formatBytes(task.bytes) }}</span>
          </div>
          <div v-if="summary.byTask.length > 8" class="cc-faint">还有 {{ summary.byTask.length - 8 }} 个任务未列出</div>
        </div>
        <p v-if="cleanPreflight.byRisk.risky" class="warn-text">
          其中 {{ cleanPreflight.byRisk.risky }} 项为高风险项。请逐项核对；高风险项的实际处理方式可能受强制隔离策略影响。
        </p>
        <el-alert v-for="warning in cleanPreflight.scanWarnings" :key="warning" type="warning" :closable="false" show-icon>{{ warning }}</el-alert>
        <p v-if="cleanPreflight.staleSelection" class="warn-text">有 {{ cleanPreflight.staleSelection }} 项不属于当前可执行选择，确认时将阻止执行。</p>
        <p v-if="dryRun" class="warn-text">本次为预演：只统计将释放的空间，不会真正删除或移动任何文件。</p>
        <p class="cc-faint">以上体积是扫描时估算值，不等于实际释放空间。执行时仍会重新校验路径、对象状态和安全策略；文件变化、占用或权限不足可能导致跳过或失败。</p>
        <p class="cc-faint">最终处理结果、实际释放空间、回收站与隔离区数量，以清理完成报告为准。</p>
        <p class="cc-faint">取消不会丢失当前选择，可继续调整后再清理。</p>
      </div>
      <template #footer>
        <el-button @click="showConfirm = false">取消</el-button>
        <el-button type="primary" @click="confirmClean">{{ dryRun ? '开始预演' : '确认清理' }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.confirm-mode {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  margin: 12px 0;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
}

.cleaning-banner {
  margin-bottom: 14px;
}

.scanning-banner {
  margin-bottom: 14px;
}
.reconcile {
  margin: 10px 0 0;
  line-height: 1.7;
}

.progress-box {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* ---------- 无结果引导 ---------- */
.empty-guide h3 {
  margin: 0 0 12px;
  font-size: 15px;
}

.guide-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.guide-step {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 14px;
  border: 1px dashed var(--cc-border-strong);
  border-radius: 12px;
  background: var(--cc-bg-soft);
}

.guide-step p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--cc-text-faint);
  line-height: 1.6;
}

.step-no {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--cc-primary-soft);
  color: var(--cc-primary);
  font-size: 12px;
  font-weight: 600;
}

/* ---------- 推荐横幅 ---------- */
.recommend-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  border-color: rgba(47, 107, 255, 0.28);
  background:
    linear-gradient(90deg, rgba(47, 107, 255, 0.10), rgba(41, 193, 150, 0.08)),
    var(--cc-panel);
}

.banner-main {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 320px;
  flex: 1;
}

.banner-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--cc-primary-soft);
  font-size: 17px;
  flex: 0 0 auto;
}

.banner-text p {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--cc-text-dim);
  line-height: 1.7;
}

.policy-stale {
  color: var(--cc-warning) !important;
  font-size: 12px !important;
}

.banner-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.policy-field {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--cc-text-dim);
}

/* ---------- 结果面板 ---------- */
.result-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.view-tabs {
  display: flex;
  gap: 6px;
  background: var(--cc-hover-bg);
  padding: 3px;
  border-radius: 10px;
}

.view-tab {
  border: none;
  background: transparent;
  color: var(--cc-text-dim);
  font-size: 13px;
  padding: 7px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.view-tab.active {
  background: var(--cc-panel-solid);
  color: var(--cc-primary);
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
}

.result-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.risk-filters {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding-top: 2px;
}

.risk-filter {
  border: 1px solid var(--cc-border);
  background: var(--cc-bg-soft);
  color: var(--cc-text-dim);
  font-size: 12px;
  padding: 4px 11px;
  border-radius: 999px;
  cursor: pointer;
}

.risk-filter:hover {
  border-color: var(--cc-primary);
  color: var(--cc-primary);
}

.risk-filter.active {
  border-color: var(--cc-primary);
  color: var(--cc-primary);
  background: var(--cc-primary-soft);
  font-weight: 600;
}

.filter-sep {
  width: 1px;
  height: 16px;
  background: var(--cc-border);
  margin: 0 4px;
}

.filter-spacer {
  flex: 1;
}

.bulk-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 2px 2px 10px;
}

/* ---------- 分组总览 ---------- */
.group-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.category-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.category-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.category-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.group-row {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr) 100px 152px;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--cc-border);
  border-radius: 12px;
  background: var(--cc-bg-soft);
  transition: border-color 0.15s ease;
}

.group-row:hover {
  border-color: var(--cc-border-strong);
}

.group-main {
  min-width: 0;
}

.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13.5px;
}

.group-desc {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--cc-text-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-bar {
  margin-top: 7px;
  height: 5px;
  border-radius: 999px;
  background: var(--cc-border);
  overflow: hidden;
}

.group-bar > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #4f8cff, #29c196);
  transition: width 0.3s ease;
}

.group-stats {
  text-align: right;
}

.group-size {
  font-size: 15px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.group-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 6px;
}

.group-actions .mini-btn {
  width: 100%;
  margin-left: 0;
}

.recommend-tag {
  font-size: 11px;
  color: var(--cc-success);
  border: 1px solid rgba(41, 193, 150, 0.35);
  background: rgba(41, 193, 150, 0.1);
  padding: 1px 8px;
  border-radius: 999px;
}

.protected-tag {
  font-size: 11px;
  color: var(--cc-text-faint);
  border: 1px dashed var(--cc-border-strong);
  padding: 1px 8px;
  border-radius: 999px;
}

.group-samples {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--cc-hover-bg);
}

.sample-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 90px 132px;
  align-items: center;
  gap: 12px;
  padding: 6px 4px;
  border-bottom: 1px dashed var(--cc-border);
}

.sample-row:last-of-type {
  border-bottom: none;
}

.sample-main {
  min-width: 0;
}

.sample-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 500;
}

.sample-note {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--cc-text-faint);
  line-height: 1.5;
}

.sample-size {
  text-align: right;
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 12px;
}

.sample-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 6px;
}

.sample-more {
  padding: 4px;
  font-size: 11.5px;
  color: var(--cc-text-faint);
}

/* ---------- 明细 ---------- */
.item-list .el-table :deep(.cell) {
  overflow: visible;
}

.item-row {
  cursor: pointer;
  padding: 2px 0;
}

.item-title {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-note {
  font-size: 11.5px;
  color: var(--cc-text-dim);
  margin: 2px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pager {
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
}

/* ---------- 受保护 ---------- */
.protected-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.protected-tip {
  font-size: 12.5px;
  color: var(--cc-text-dim);
  background: var(--cc-hover-bg);
  border-radius: 10px;
  padding: 10px 12px;
  line-height: 1.6;
}

.protected-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 90px 132px;
  align-items: center;
  gap: 12px;
  padding: 9px 12px;
  border: 1px solid var(--cc-border);
  border-radius: 10px;
  background: var(--cc-bg-soft);
}

.protected-main {
  min-width: 0;
}

/* ---------- 底部栏 ---------- */
.footer-bar {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  border: 1px solid var(--cc-border);
  border-radius: 14px;
  background: var(--cc-panel-solid);
  backdrop-filter: blur(12px);
  z-index: 10;
}

.footer-info {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--cc-text-dim);
  flex-wrap: wrap;
}

.footer-info b {
  color: var(--cc-text);
}

/* ---------- 详情抽屉 ---------- */
.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail-title {
  font-size: 16px;
  font-weight: 650;
  word-break: break-all;
}

.detail-path {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--cc-hover-bg);
  white-space: normal;
  word-break: break-all;
}

.detail-desc {
  margin-top: 16px;
}

.detail-block {
  margin-top: 16px;
}

.detail-block-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cc-text-dim);
  margin-bottom: 6px;
}

.detail-block p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--cc-text-dim);
}

.detail-safety {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--cc-border);
  background: var(--cc-hover-bg);
}

.detail-safety.risk-safe {
  border-color: rgba(41, 193, 150, 0.35);
  background: rgba(41, 193, 150, 0.08);
}

.detail-safety.risk-caution {
  border-color: rgba(255, 159, 67, 0.4);
  background: rgba(255, 159, 67, 0.08);
}

.detail-safety.risk-risky {
  border-color: rgba(240, 80, 110, 0.4);
  background: rgba(240, 80, 110, 0.08);
}

.detail-safety.protected {
  border-color: var(--cc-border-strong);
}

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  padding: 5px 0;
  border-bottom: 1px dashed var(--cc-border);
  font-size: 12.5px;
}

.meta-value {
  text-align: right;
  word-break: break-all;
}

.detail-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
}

/* ---------- 确认框 ---------- */
.confirm-risk {
  display: flex;
  gap: 8px;
  margin: 10px 0;
}

.confirm-tasks {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 200px;
  overflow: auto;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--cc-hover-bg);
}

.confirm-task-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  padding: 3px 0;
}

/* ---------- 通用 ---------- */
/* 「明细 / 详情 / 打开位置」统一为轻量软按钮，避免裸文字链接在卡片和表格里显得零碎。 */
.mini-btn,
.link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--cc-border);
  border-radius: 8px;
  background: var(--cc-panel-solid, var(--cc-bg-soft));
  color: var(--cc-text-dim);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  transition: color .16s ease, border-color .16s ease, background-color .16s ease, box-shadow .16s ease;
}

.mini-btn:hover,
.link:hover {
  color: var(--cc-primary);
  border-color: color-mix(in srgb, var(--cc-primary) 32%, var(--cc-border));
  background: var(--cc-primary-soft);
  text-decoration: none;
}

.mini-btn:focus-visible,
.link:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--cc-primary) 48%, transparent);
  outline-offset: 2px;
}

.mini-btn .section-icon {
  margin-right: 0;
  color: currentColor;
}

.mini-btn.detail-btn,
.link.item-detail-btn {
  color: var(--cc-primary);
  border-color: color-mix(in srgb, var(--cc-primary) 28%, transparent);
  background: var(--cc-primary-soft);
  font-weight: 600;
}

.mini-btn.detail-btn:hover,
.link.item-detail-btn:hover {
  color: #fff;
  border-color: var(--cc-primary);
  background: var(--cc-primary);
  box-shadow: 0 3px 10px color-mix(in srgb, var(--cc-primary) 24%, transparent);
}

.btn-chevron {
  display: inline-block;
  font-size: 11px;
  line-height: 1;
  transition: transform .16s ease;
}

.btn-chevron.open {
  transform: rotate(180deg);
}

.btn-arrow {
  display: inline-block;
  line-height: 1;
  transition: transform .16s ease;
}

.mini-btn.detail-btn:hover .btn-arrow {
  transform: translateX(2px);
}

.warn-text {
  color: var(--cc-warning);
}

.failure-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  border-bottom: 1px dashed var(--cc-border);
}

.failures {
  margin-top: 12px;
}

@media (max-width: 1100px) {
  .guide-steps {
    grid-template-columns: 1fr;
  }

  .group-row {
    grid-template-columns: 26px minmax(0, 1fr) 100px;
  }

  .group-actions {
    grid-column: 2 / -1;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-start;
  }

  .group-actions .mini-btn {
    width: auto;
  }

  .sample-row,
  .protected-row {
    grid-template-columns: minmax(0, 1fr) 90px;
  }

  .sample-actions {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
}
</style>


<style scoped>
/* 清理结果筛选工具条在小窗口下换行，保留搜索与筛选控件可操作宽度 */
.result-actions, .risk-filters, .banner-actions, .detail-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.result-actions :deep(.el-input), .result-actions :deep(.el-select) { max-width: 100%; }
@media (max-width: 900px) {
  .result-actions { align-items: stretch; }
  .result-actions :deep(.el-input), .result-actions :deep(.el-select) { flex: 1 1 160px; width: auto !important; }
  .group-row { min-width: 0; }
  .failure-row { flex-wrap: wrap; }
}
@media (max-width: 560px) {
  .result-actions :deep(.el-input), .result-actions :deep(.el-select) { flex-basis: 100%; }
  .sample-row, .protected-row { grid-template-columns: minmax(0, 1fr); }
  .group-row { grid-template-columns: 26px minmax(0, 1fr); }
  .group-actions { grid-column: 1 / -1; justify-content: flex-start; }
}

/* 清理页三栏布局：左分类 / 中结果 / 右摘要 */
.clean-three-col {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 270px;
  gap: 12px;
  align-items: start;
}
.clean-col-left {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  position: sticky;
  top: 12px;
}
.clean-col-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  margin-bottom: 6px;
}
.category-filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--el-text-color-regular);
  cursor: pointer;
  text-align: left;
  font-size: 13px;
}
.category-filter-item:hover {
  background: var(--el-fill-color-light);
}
.category-filter-item.active {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary-light-7);
  color: var(--el-color-primary);
  font-weight: 600;
}
.category-filter-item .cat-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.category-filter-item .cat-meta {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}
.clean-col-empty {
  padding: 8px 4px;
  font-size: 12px;
}
.clean-col-center {
  min-width: 0;
}
.clean-col-right {
  min-width: 0;
  position: sticky;
  top: 12px;
}
.clean-summary-card {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.summary-line {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.summary-risk {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.summary-tasks {
  border-top: 1px dashed var(--el-border-color);
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.summary-task-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.summary-hint {
  font-size: 12px;
  line-height: 1.5;
  margin: 0;
}
.summary-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
@media (max-width: 1200px) {
  .clean-three-col {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  .clean-col-right {
    grid-column: 1 / -1;
    position: static;
  }
}
@media (max-width: 860px) {
  .clean-three-col {
    grid-template-columns: 1fr;
  }
  .clean-col-left {
    position: static;
  }
}
</style>
