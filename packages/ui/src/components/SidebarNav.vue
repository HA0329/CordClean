<script setup lang="ts">
/**
 * 左侧功能区域导航（基底组件）。
 *
 * 目标：好用、耐用、方便以后加区域。
 * - 分组 + 搜索 + 快捷键（Alt+1..N、Ctrl/Cmd+K）+ 折叠；
 * - 任何页面都能看到「扫描中 / 清理中 / 插件异常 / 隔离区待恢复」；
 * - 扫描/清理进行中时，清理组下自动出现直达实时进度页的入口；
 * - 偏好（折叠、分组展开）持久化并且容错：localStorage 损坏也不影响启动。
 *
 * 组件只负责「展示 + 交互 → emit('navigate', pageId)」，路由/hash/标题由 App.vue 处理。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { openDataDir, state } from '../api/store.ts'
import { buildPluginNavEntries, parsePluginPageRoute } from '../plugin-nav.ts'
import { CORE_SHELL_GROUPS, CORE_SHELL_PAGES } from '../shell/core-pages.ts'
import { composeShellNavigation, filterShellGroups, flattenShellAreas, type ShellAreaView } from '../shell/compose-shell.ts'
import AppIcon from './icons/AppIcon.vue'
import {
  NAV_STORAGE_KEYS,
  TRANSIENT_PAGES,
  activeAreaId,
  areaForShortcut,
  badgeForArea,
  isTypingTarget,
  nextAreaId,
  parseNavPreferences,
  serializeNavPreferences,
  shortcutLabel,
  type NavBadge,
  type NavStatus,
  type PageId,
} from '../navigation.ts'

const props = defineProps<{ page: string }>()
const emit = defineEmits<{ navigate: [page: PageId | string] }>()

/** 插件贡献的宿主侧边栏页面（v0.9.0）：只读 state，禁用/卸载自动消失。 */
const pluginEntries = computed(() => buildPluginNavEntries(state.plugins, state.uiEntries))

function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const preferences = ref(parseNavPreferences(readPreference(NAV_STORAGE_KEYS.collapsed), readPreference(NAV_STORAGE_KEYS.groups)))
const narrowQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(max-width: 900px)')
  : null
const narrow = ref(narrowQuery?.matches ?? false)
const narrowOpen = ref(false)
/** 窄屏默认收成图标栏；用户主动展开时临时浮层展开，不篡改宽屏的持久化偏好。 */
const collapsed = computed(() => (narrow.value ? !narrowOpen.value : preferences.value.collapsed))

const query = ref('')
const highlighted = ref(-1)
const searchFocused = ref(false)
const searchInput = ref<HTMLInputElement>()
const navRoot = ref<HTMLElement>()

const status = computed<NavStatus>(() => ({
  scanning: state.scanning,
  cleaning: state.cleaning,
  pluginErrors: state.plugins.filter((plugin) => String((plugin as { status?: string }).status) === 'error').length,
  quarantineCount: state.quarantineStats?.count ?? 0,
  aiConfigured: Boolean(state.aiStatus?.configured),
}))

const currentArea = computed(() => (parsePluginPageRoute(props.page) ? '' : activeAreaId(props.page)))
/** 统一壳层模型：内置 core-shell 贡献 + 插件页面贡献，SidebarNav 只渲染组合结果。 */
const shellGroups = computed(() => composeShellNavigation(CORE_SHELL_GROUPS, CORE_SHELL_PAGES, pluginEntries.value))
const filteredGroups = computed(() => filterShellGroups(shellGroups.value, query.value))
const filteredAreas = computed(() => flattenShellAreas(filteredGroups.value))

/** 进行中的瞬态入口：搜索时隐藏，避免干扰过滤结果 */
const transientEntries = computed(() => {
  if (query.value.trim()) return []
  const entries: Array<{ id: 'cleaning' | 'scanning'; label: string; description: string }> = []
  if (state.cleaning) entries.push({ id: 'cleaning', ...TRANSIENT_PAGES.cleaning })
  if (state.scanning) entries.push({ id: 'scanning', ...TRANSIENT_PAGES.scanning })
  return entries
})

function badgeOfArea(area: ShellAreaView): NavBadge | undefined {
  if (area.source === 'plugin') return { text: '插件', tone: 'info' }
  return badgeForArea(area.id, status.value)
}

function isAreaActive(area: ShellAreaView): boolean {
  return area.source === 'plugin' ? props.page === area.route : currentArea.value === area.id
}

function isGroupCollapsed(groupId: string): boolean {
  return preferences.value.groups[groupId] === false
}

function toggleGroup(groupId: string): void {
  preferences.value.groups[groupId] = isGroupCollapsed(groupId)
}

function navigate(target: PageId | string): void {
  emit('navigate', target)
  // 跳转后清空搜索，避免用户下次打开侧边栏还停留在过滤态
  query.value = ''
  highlighted.value = -1
  searchFocused.value = false
  searchInput.value?.blur()
  if (narrow.value) narrowOpen.value = false
}

function toggleCollapsed(): void {
  if (narrow.value) {
    narrowOpen.value = !narrowOpen.value
    if (narrowOpen.value) void nextTick(() => searchInput.value?.focus())
    return
  }
  preferences.value.collapsed = !preferences.value.collapsed
  if (!preferences.value.collapsed) void nextTick(() => searchInput.value?.focus())
}

/** 搜索框：↓ 进结果、↑ 进结果、Enter 打开、Esc 清空 */
function onSearchKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (query.value) query.value = ''
    else searchInput.value?.blur()
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    const target = filteredAreas.value[highlighted.value] ?? filteredAreas.value[0]
    if (target) navigate(target.route)
    return
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    const first = navRoot.value?.querySelector<HTMLElement>('.nav-item')
    if (first) {
      event.preventDefault()
      first.focus()
    }
  }
}

/** 侧边栏内的方向键：在可见区域间移动焦点（保持 Tab 顺序简单） */
function onNavKeydown(event: KeyboardEvent): void {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const items = Array.from(navRoot.value?.querySelectorAll<HTMLElement>('.nav-item') ?? [])
  if (!items.length) return
  const index = items.indexOf(document.activeElement as HTMLElement)
  if (index < 0) return
  event.preventDefault()
  if (event.key === 'Home') items[0].focus()
  else if (event.key === 'End') items[items.length - 1].focus()
  else if (event.key === 'ArrowDown') items[Math.min(items.length - 1, index + 1)].focus()
  else items[Math.max(0, index - 1)].focus()
}

function onGlobalKeydown(event: KeyboardEvent): void {
  // Ctrl/Cmd+K：聚焦搜索（输入框里也允许再次聚焦搜索框）
  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (narrow.value) narrowOpen.value = true
    else if (collapsed.value) preferences.value.collapsed = false
    void nextTick(() => searchInput.value?.focus())
    return
  }
  if (event.key === 'Escape' && narrow.value && narrowOpen.value) {
    narrowOpen.value = false
    return
  }
  if (isTypingTarget(event.target as { tagName?: string; isContentEditable?: boolean })) return
  const area = areaForShortcut(event)
  if (area) {
    event.preventDefault()
    navigate(area)
    return
  }
  // Alt+↑/↓：按区域顺序切换（不规则使用时也能纯键盘逛完）
  if (event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault()
    navigate(nextAreaId(props.page, event.key === 'ArrowDown' ? 1 : -1))
  }
}

function revealDataDir(): void {
  void openDataDir().catch((error: unknown) => {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  })
}

watch(
  preferences,
  (value) => {
    try {
      const serialized = serializeNavPreferences(value)
      localStorage.setItem(NAV_STORAGE_KEYS.collapsed, serialized.collapsed)
      localStorage.setItem(NAV_STORAGE_KEYS.groups, serialized.groups)
    } catch {
      /* 私密模式/存储被禁用：偏好不持久化但不影响使用 */
    }
  },
  { deep: true },
)

function onNarrowChange(event: MediaQueryListEvent): void {
  narrow.value = event.matches
  if (!event.matches) narrowOpen.value = false
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
  narrowQuery?.addEventListener('change', onNarrowChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  narrowQuery?.removeEventListener('change', onNarrowChange)
})
</script>

<template>
  <aside ref="navRoot" class="sidebar" :class="{ collapsed, 'is-collapsed': collapsed, 'narrow-open': narrowOpen }" aria-label="功能区域导航">
    <div class="sidebar-inner">
      <button class="brand" type="button" title="回到概览" aria-label="回到概览" @click="navigate('overview')">
        <span class="brand-mark" aria-hidden="true">CC</span>
        <span v-if="!collapsed" class="brand-text">
          <strong>CordClean</strong>
          <span>安全清理 · 可审计</span>
        </span>
      </button>

      <div v-if="!collapsed" class="nav-search" :class="{ focused: searchFocused }">
        <AppIcon name="scan" :size="15" class="nav-search-icon" />
        <input
          ref="searchInput"
          v-model="query"
          class="nav-search-input"
          type="search"
          placeholder="搜索功能区域"
          aria-label="搜索功能区域"
          autocomplete="off"
          spellcheck="false"
          @focus="searchFocused = true"
          @blur="searchFocused = false"
          @keydown="onSearchKeydown"
        />
        <kbd v-if="!query" class="nav-kbd">Ctrl K</kbd>
        <button type="button" v-else class="nav-search-clear" aria-label="清除搜索" @click="query = ''">×</button>
      </div>

            <nav class="nav" aria-label="功能区域" @keydown="onNavKeydown">
        <template v-for="entry in filteredGroups" :key="entry.id">
          <button
            v-if="!collapsed && entry.collapsible && filteredGroups.length > 1"
            class="nav-group-label"
            type="button"
            :aria-expanded="!isGroupCollapsed(entry.id)"
            @click="toggleGroup(entry.id)"
          >
            <span>{{ entry.label }}</span>
            <span class="nav-group-caret" aria-hidden="true">
              <AppIcon :name="isGroupCollapsed(entry.id) ? 'chevron-right' : 'chevron-down'" :size="12" />
            </span>
          </button>
          <div v-else-if="!collapsed && !entry.collapsible" class="nav-group-label nav-section-label">{{ entry.label }}</div>
          <template v-if="collapsed || !entry.collapsible || !isGroupCollapsed(entry.id)">
            <button
              v-for="area in entry.areas"
              :key="area.route"
              class="nav-item"
              :class="[{ active: isAreaActive(area) }, { 'plugin-nav-item': area.source === 'plugin' }]"
              :data-area="area.source === 'core' ? area.id : undefined"
              :data-plugin-route="area.source === 'plugin' ? area.route : undefined"
              :aria-current="isAreaActive(area) ? 'page' : undefined"
              :aria-label="collapsed ? area.label : undefined"
              :title="area.description"
              type="button"
              @click="navigate(area.route)"
            >
              <AppIcon :name="area.icon" />
              <span v-if="!collapsed" class="nav-label">{{ area.label }}</span>
              <span v-if="!collapsed && badgeOfArea(area)" class="nav-badge" :class="`tone-${badgeOfArea(area)?.tone}`">
                {{ badgeOfArea(area)?.text }}
              </span>
              <kbd v-if="!collapsed && area.source === 'core' && shortcutLabel(area.id) && !badgeOfArea(area)" class="nav-kbd" aria-hidden="true">
                {{ shortcutLabel(area.id)?.replace('Alt+', '') }}
              </kbd>
            </button>
          </template>
        </template>

        <template v-if="transientEntries.length">
          <div v-if="!collapsed" class="nav-divider" aria-hidden="true" />
          <button
            v-for="entry in transientEntries"
            :key="entry.id"
            class="nav-item nav-transient"
            :class="{ active: page === entry.id }"
            :data-area="entry.id"
            :aria-current="page === entry.id ? 'page' : undefined"
            :aria-label="collapsed ? entry.label : undefined"
            :title="entry.description"
            type="button"
            @click="navigate(entry.id)"
          >
            <span class="nav-pulse" aria-hidden="true" />
            <AppIcon :name="entry.id === 'cleaning' ? 'broom' : 'scan'" />
            <span v-if="!collapsed" class="nav-label">{{ entry.label }}</span>
            <span v-if="!collapsed" class="nav-badge tone-warn">进行中</span>
          </button>
        </template>

        <div v-if="!collapsed && !filteredAreas.length && !transientEntries.length" class="nav-empty">
          <p>没有匹配「{{ query }}」的功能区域</p>
          <button type="button" @click="query = ''">清除搜索</button>
        </div>
      </nav>

      <div class="sidebar-footer">
        <div class="engine" :title="state.ready ? '内核已连接' : '内核未连接'">
          <span class="dot" :class="{ on: state.ready }" />
          <div v-if="!collapsed" class="engine-text">
            <div class="engine-title">Cordis 内核</div>
            <div class="engine-sub">{{ state.ready ? `${state.tasks.length} 个清理任务` : '未连接' }}</div>
          </div>
        </div>
        <button type="button" v-if="!collapsed" class="link-btn" @click="revealDataDir">打开数据目录</button>
        <div class="sidebar-bottom">
          <button
            class="sidebar-toggle"
            type="button"
            :aria-label="collapsed ? '展开侧边栏' : '折叠侧边栏'"
            :title="collapsed ? '展开侧边栏' : '折叠侧边栏'"
            @click="toggleCollapsed"
          >
            <span aria-hidden="true">{{ collapsed ? '»' : '«' }}</span>
            <span v-if="!collapsed" class="sidebar-toggle-label">收起</span>
          </button>
          <span v-if="!collapsed" class="version">v{{ state.app?.version ?? '—' }}</span>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  --sidebar-width: 232px;
  width: var(--sidebar-width);
  flex: 0 0 var(--sidebar-width);
  display: flex;
  flex-direction: column;
  border-right: 0.5px solid var(--cc-border);
  background: var(--cc-sidebar-bg);
  transition: width 0.18s ease, flex-basis 0.18s ease;
  overflow: hidden;
}

.sidebar.collapsed {
  --sidebar-width: 68px;
}

.sidebar-inner {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 16px 12px;
  min-height: 0;
}

/* 品牌：折叠时只留标志 */
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  border-radius: var(--cc-radius-md);
  color: inherit;
}
.brand:hover {
  background: var(--cc-hover-bg);
}
.brand:focus-visible {
  outline: 2px solid var(--cc-primary);
  outline-offset: 2px;
}

.brand-mark {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border-radius: var(--cc-radius-sm);
  display: grid;
  place-items: center;
  font-weight: 500;
  font-size: 13px;
  letter-spacing: 0.3px;
  background: var(--cc-primary-fill);
  color: var(--cc-on-primary);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  min-width: 0;
}
.brand-text strong {
  font-size: 14.5px;
  letter-spacing: 0.2px;
}
.brand-text span {
  font-size: 11.5px;
  color: var(--cc-text-faint);
  white-space: nowrap;
}

/* 搜索 */
.nav-search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 6px 9px;
  border-radius: var(--cc-radius-md);
  border: 0;
  background: var(--cc-bg-soft);
  box-shadow: 0 0 0 0.5px var(--cc-border) inset;
  color: var(--cc-text-faint);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.nav-search.focused {
  box-shadow: 0 0 0 1px var(--cc-primary) inset, 0 0 0 3px var(--cc-focus-ring);
}
.nav-search-icon {
  flex: 0 0 auto;
  opacity: 0.8;
}
.nav-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--cc-text);
  font-size: 12.5px;
}
.nav-search-input::placeholder {
  color: var(--cc-text-faint);
}
.nav-search-input::-webkit-search-cancel-button {
  display: none;
}
.nav-search-clear {
  border: none;
  background: transparent;
  color: var(--cc-text-faint);
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  padding: 0 2px;
}
.nav-search-clear:hover {
  color: var(--cc-text);
}

/* 导航列表 */
.nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  padding-right: 2px;
}

.nav-group-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 10px 6px 4px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--cc-text-faint);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.3px;
  cursor: pointer;
  text-transform: none;
}
.nav-group-label:hover {
  color: var(--cc-text-dim);
}
.nav-section-label {
  display: block;
  margin-top: 2px;
  cursor: default;
  letter-spacing: 0.3px;
}
.plugin-nav-item .nav-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plugin-nav-badge {
  flex: 0 0 auto;
  font-size: 9.5px;
  padding: 0 5px;
  opacity: .85;
}
.nav-group-caret {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  color: var(--cc-text-faint);
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 36px;
  padding: 8px 10px;
  border-radius: var(--cc-radius-md);
  border: 0.5px solid transparent;
  background: transparent;
  color: var(--cc-text-dim);
  font-size: 13.5px;
  cursor: pointer;
  text-align: left;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.nav-item:hover {
  background: var(--cc-hover-bg);
  color: var(--cc-text);
}
.nav-item:focus-visible {
  outline: 2px solid var(--cc-primary);
  outline-offset: 1px;
}
.nav-item.active {
  background: var(--cc-primary-soft);
  border-color: transparent;
  color: var(--cc-primary);
  font-weight: 500;
}
.nav-item.active::before {
  display: none;
}

.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-kbd {
  flex: 0 0 auto;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 10px;
  color: var(--cc-text-faint);
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-xs);
  padding: 1px 4px;
  opacity: 0.75;
}

.nav-badge {
  flex: 0 0 auto;
  font-size: 10.5px;
  line-height: 1.5;
  border-radius: 999px;
  corner-shape: round;
  padding: 0 7px;
  border: 1px solid transparent;
  font-weight: 500;
}
.nav-badge.tone-info {
  color: var(--cc-primary);
  background: var(--cc-primary-soft);
  border-color: color-mix(in srgb, var(--cc-primary) 35%, transparent);
}
.nav-badge.tone-warn {
  color: var(--cc-warning);
  background: color-mix(in srgb, var(--cc-warning) 14%, transparent);
  border-color: color-mix(in srgb, var(--cc-warning) 35%, transparent);
}
.nav-badge.tone-danger {
  color: var(--cc-danger);
  background: color-mix(in srgb, var(--cc-danger) 14%, transparent);
  border-color: color-mix(in srgb, var(--cc-danger) 35%, transparent);
}

.nav-divider {
  height: 0.5px;
  margin: 8px 4px;
  background: var(--cc-border);
}

.nav-transient .nav-pulse {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--cc-warning);
  animation: nav-pulse 1.6s ease-in-out infinite;
}

@keyframes nav-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

.nav-empty {
  padding: 14px 10px;
  color: var(--cc-text-faint);
  font-size: 12.5px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.nav-empty p {
  margin: 0;
}
.nav-empty button {
  align-self: flex-start;
  border: 0.5px solid var(--cc-border);
  background: var(--cc-bg-soft);
  color: var(--cc-primary);
  border-radius: var(--cc-radius-sm);
  padding: 4px 10px;
  cursor: pointer;
  font-size: 12px;
}

/* 页脚 */
.sidebar-footer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 6px 0;
  border-top: 0.5px solid var(--cc-border);
  margin-top: auto;
}
.engine {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: default;
}
.dot {
  width: 8px;
  height: 8px;
  flex: 0 0 8px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--cc-text-faint);
}
.dot.on {
  background: var(--cc-success);
}
.engine-text {
  min-width: 0;
}
.engine-title {
  font-size: 12.5px;
}
.engine-sub {
  font-size: 11.5px;
  color: var(--cc-text-faint);
}
.link-btn {
  background: transparent;
  border: none;
  color: var(--cc-link);
  font-size: 12px;
  cursor: pointer;
  padding: 0;
  text-align: left;
}
.link-btn:hover {
  text-decoration: underline;
}
.sidebar-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sidebar-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 0.5px solid var(--cc-border);
  background: transparent;
  color: var(--cc-text-dim);
  border-radius: var(--cc-radius-sm);
  padding: 4px 8px;
  font-size: 12px;
  cursor: pointer;
}
.sidebar-toggle:hover {
  border-color: var(--cc-primary);
  color: var(--cc-primary);
}
.sidebar-toggle:focus-visible {
  outline: 2px solid var(--cc-primary);
  outline-offset: 1px;
}
.sidebar-toggle-label {
  font-size: 11.5px;
}
.version {
  font-size: 11px;
  color: var(--cc-text-faint);
  white-space: nowrap;
}

/* 折叠态：窄轨，图标居中，隐藏文字 */
.sidebar.collapsed .sidebar-inner {
  padding: 18px 10px;
  align-items: center;
}
.sidebar.collapsed .brand {
  padding: 4px;
}
.sidebar.collapsed .nav {
  width: 100%;
  align-items: center;
}
.sidebar.collapsed .nav-item {
  justify-content: center;
  padding: 10px 0;
  gap: 0;
}
.sidebar.collapsed .nav-item.active::before {
  left: -10px;
}
.sidebar.collapsed .sidebar-footer {
  width: 100%;
  align-items: center;
  padding-left: 0;
  padding-right: 0;
}

@media (max-width: 900px) {
  .sidebar:not(.narrow-open) { --sidebar-width: 68px; }
  .sidebar:not(.narrow-open) .sidebar-inner { padding: 14px 8px; gap: 12px; align-items: center; }
  .sidebar:not(.narrow-open) .brand { justify-content: center; padding: 4px 0; }
  .sidebar:not(.narrow-open) .brand-text,
  .sidebar:not(.narrow-open) .nav-search,
  .sidebar:not(.narrow-open) .nav-label,
  .sidebar:not(.narrow-open) .nav-badge,
  .sidebar:not(.narrow-open) .nav-kbd,
  .sidebar:not(.narrow-open) .nav-group-label,
  .sidebar:not(.narrow-open) .engine-text,
  .sidebar:not(.narrow-open) .link-btn,
  .sidebar:not(.narrow-open) .version,
  .sidebar:not(.narrow-open) .sidebar-toggle-label { display: none !important; }
  .sidebar:not(.narrow-open) .nav { width: 100%; align-items: center; }
  .sidebar:not(.narrow-open) .nav-item { width: 100%; justify-content: center; padding: 10px 0; gap: 0; }
  .sidebar:not(.narrow-open) .sidebar-footer { width: 100%; align-items: center; padding-inline: 0; }
  .sidebar:not(.narrow-open) .sidebar-bottom { justify-content: center; }
  .sidebar:not(.narrow-open) .sidebar-toggle { width: 34px; height: 30px; justify-content: center; padding: 0; }

  /* 窄屏主动展开：作为浮层显示完整导航，不挤压内容区，也不改写宽屏折叠偏好。 */
  .sidebar.narrow-open {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 80;
    height: 100%;
    width: 232px;
    flex-basis: 232px;
    box-shadow: var(--cc-elevation-prominent);
  }
}

@media (max-width: 560px) {
  .sidebar:not(.narrow-open) { --sidebar-width: 58px; }
  .sidebar:not(.narrow-open) .sidebar-inner { padding: 10px 5px; gap: 10px; }
  .sidebar:not(.narrow-open) .brand-mark { width: 34px; height: 34px; flex-basis: 34px; }
  .sidebar:not(.narrow-open) .nav-item { min-height: 38px; }
}

@media (prefers-reduced-motion: reduce) {
  .sidebar,
  .nav-item,
  .nav-search {
    transition: none;
  }
  .nav-transient .nav-pulse {
    animation: none;
  }
}
</style>
