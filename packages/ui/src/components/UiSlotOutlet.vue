<script setup lang="ts">
/**
 * 宿主具名 list slot 渲染器（v0.32.0）。
 *
 * slot 定义由共享契约 `UI_SLOT_DEFINITIONS` 声明；插件通过 `ctx.ui.register`/
 * `contributes.slots` 提交声明式卡片，由本组件统一拉取、解析、排序和渲染。
 * `overview.cards` 同时兼容旧 `overviewCards` 贡献。
 */
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  UI_SLOT_DEFINITIONS,
  type UiCardContribution,
  type UiContributionEntry,
  type UiInfoDashboard,
  type UiInfoRow,
  type UiSlotName,
} from '@cordclean/shared'
import { fetchUiContributions, resolvePluginUi, state } from '../api/store.ts'
import AppIcon from './icons/AppIcon.vue'
import UiInfoDashboardView from './UiInfoDashboard.vue'
import { parseInfoCardValue, type UiInfoCardView } from './ui-info-model.ts'

const props = defineProps<{ slot: UiSlotName }>()

interface SlotItemView {
  key: string
  pluginId: string
  pluginName: string
  kind: string
  card: UiCardContribution
  order: number
  seq: number
  /** 旧 overviewCards 仍按 id 默认解析；新 slots 只有显式 resolve 才请求解析器，否则用 fallback */
  origin: 'legacy' | 'slot'
}

const entries = ref<UiContributionEntry[]>([])
const values = reactive<Record<string, unknown>>({})
const errors = reactive<Record<string, boolean>>({})
const timers = new Map<string, ReturnType<typeof setInterval>>()
const inflight = new Set<string>()
const nowTick = ref(Date.now())
let clockTimer: ReturnType<typeof setInterval> | null = null
let reloadSeq = 0
let disposed = false

const slotDefinition = computed(() => UI_SLOT_DEFINITIONS.find((definition) => definition.name === props.slot))
const slotIcon = computed<'monitor' | 'sparkles' | 'puzzle'>(() =>
  props.slot === 'overview.system' ? 'monitor' : props.slot === 'overview.banners' ? 'sparkles' : 'puzzle',
)

const cards = computed<SlotItemView[]>(() => {
  const list: SlotItemView[] = []
  let seq = 0
  for (const entry of entries.value) {
    if (props.slot === 'overview.cards') {
      for (const card of entry.contributions.overviewCards ?? []) {
        list.push({
          key: `${entry.pluginId}:${props.slot}:${card.id}`,
          pluginId: entry.pluginId,
          pluginName: entry.pluginName,
          kind: entry.kind,
          card,
          order: 0,
          seq: seq++,
          origin: 'legacy',
        })
      }
    }
    for (const card of entry.contributions.slots ?? []) {
      if (card.slot !== props.slot) continue
      list.push({
        key: `${entry.pluginId}:${card.slot}:${card.id}`,
        pluginId: entry.pluginId,
        pluginName: entry.pluginName,
        kind: entry.kind,
        card,
        order: card.order ?? 0,
        seq: seq++,
        origin: 'slot',
      })
    }
  }
  return list.sort((a, b) => a.order - b.order || a.seq - b.seq)
})

const infoViews = computed<Record<string, UiInfoCardView>>(() => {
  const views: Record<string, UiInfoCardView> = {}
  for (const item of cards.value) {
    if (item.card.type !== 'info') continue
    views[item.key] = parseInfoCardValue(displayValue(item))
  }
  return views
})

function resolverId(item: SlotItemView): string {
  return item.card.resolve ?? item.card.id
}

async function refreshCard(item: SlotItemView): Promise<void> {
  if (item.origin === 'slot' && !item.card.resolve) {
    delete values[item.key]
    errors[item.key] = false
    return
  }
  if (inflight.has(item.key)) return
  inflight.add(item.key)
  try {
    values[item.key] = await resolvePluginUi(item.pluginId, resolverId(item))
    errors[item.key] = false
  } catch {
    errors[item.key] = true
  } finally {
    inflight.delete(item.key)
  }
}

function stopTimers(): void {
  for (const timer of timers.values()) clearInterval(timer)
  timers.clear()
}

function scheduleTimers(): void {
  stopTimers()
  if (disposed || document.visibilityState === 'hidden') return
  for (const item of cards.value.slice(0, 12)) {
    if (item.origin === 'slot' && !item.card.resolve) continue
    const configured = Number(item.card.refreshMs ?? 5000)
    const interval = Math.max(1000, Number.isFinite(configured) ? configured : 5000)
    timers.set(item.key, setInterval(() => {
      if (document.visibilityState !== 'hidden') void refreshCard(item)
    }, interval))
  }
}

async function reload(): Promise<void> {
  const seq = ++reloadSeq
  stopTimers()
  try {
    const next = await fetchUiContributions()
    if (disposed || seq !== reloadSeq) return
    entries.value = next
    await Promise.all(cards.value.map((item) => refreshCard(item)))
    if (disposed || seq !== reloadSeq) return
    scheduleTimers()
  } catch {
    if (!disposed && seq === reloadSeq) {
      entries.value = []
      stopTimers()
    }
  }
}

/** 窗口从后台切回时立即补采，避免展示几分钟前的旧数据；隐藏期间不轮询。 */
function onVisibilityChange(): void {
  if (disposed) return
  nowTick.value = Date.now()
  if (document.visibilityState === 'hidden') {
    reloadSeq++
    stopTimers()
    return
  }
  void reload()
}

function displayValue(item: SlotItemView): unknown {
  return item.key in values ? values[item.key] : item.card.fallback
}

function asText(value: unknown): string {
  if (value === undefined || value === null) return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record.text === 'string') return record.text
    if (typeof record.value === 'string' || typeof record.value === 'number') return String(record.value)
  }
  return '—'
}

function asNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && 'value' in value) {
    const inner = Number((value as Record<string, unknown>).value)
    if (Number.isFinite(inner)) return inner
  }
  return 0
}

function asList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item : asText(item))).slice(0, 8)
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const items = Array.isArray(record.items) ? record.items : Array.isArray(record.value) ? record.value : undefined
    if (items) return items.map((item: unknown) => asText(item)).slice(0, 8)
  }
  return []
}

const EMPTY_DASHBOARD: UiInfoDashboard = { uptime: { seconds: 0, collectedAt: 0 }, metrics: [] }

function hasInfoDashboard(item: SlotItemView): boolean {
  return Boolean(infoViews.value[item.key]?.dashboard)
}

/** 仅在 hasInfoDashboard() 为真时调用；空占位只用于模板类型收窄。 */
function infoDashboard(item: SlotItemView): UiInfoDashboard {
  return infoViews.value[item.key]?.dashboard ?? EMPTY_DASHBOARD
}

function infoRows(item: SlotItemView): UiInfoRow[] {
  return infoViews.value[item.key]?.rows ?? []
}

function infoUpdatedAt(item: SlotItemView): number | undefined {
  return infoViews.value[item.key]?.updatedAt
}

/** progress 卡片兼容 { value, max } 形式，而不是只认 card.max */
function progressPercent(item: SlotItemView): number {
  const value = displayValue(item)
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined
  const max = Number(item.card.max ?? record?.max ?? 100) || 100
  return Math.max(0, Math.min(100, (asNumber(value) / max) * 100))
}

watch(
  () => state.plugins.map((plugin: any) => `${plugin.id}:${plugin.enabled}`).join('|'),
  () => void reload(),
)

// active 插件主动推送事件时刷新当前 slot 的卡片数据
watch(
  () => state.pluginEventSeq,
  () => {
    for (const item of cards.value) void refreshCard(item)
  },
)

onMounted(() => {
  nowTick.value = Date.now()
  document.addEventListener('visibilitychange', onVisibilityChange)
  clockTimer = setInterval(() => {
    if (document.visibilityState !== 'hidden') nowTick.value = Date.now()
  }, 1_000)
  void reload()
})
onUnmounted(() => {
  disposed = true
  reloadSeq++
  stopTimers()
  if (clockTimer) clearInterval(clockTimer)
  clockTimer = null
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<template>
  <section v-if="cards.length" class="cc-card ui-slot-outlet" :data-ui-slot="slot">
    <div class="cc-card-title">
      <h3><AppIcon :name="slotIcon" /> {{ slotDefinition?.title ?? '插件扩展' }}</h3>
      <span class="cc-faint">{{ slotDefinition?.description ?? '由通用插件贡献' }}<template v-if="slot !== 'overview.system'"> · {{ cards.length }} 项</template></span>
    </div>
    <div class="ui-slot-grid">
      <div
        v-for="item in cards"
        :key="item.key"
        class="ui-slot-item"
        :class="`type-${item.card.type}`"
        :data-slot-id="item.card.id"
        :data-plugin-id="item.pluginId"
      >
        <template v-if="item.card.type === 'info'">
          <UiInfoDashboardView
            v-if="hasInfoDashboard(item)"
            :dashboard="infoDashboard(item)"
            :now="nowTick"
            :updated-at="infoUpdatedAt(item)"
            :refresh-ms="item.card.refreshMs"
            :stale="Boolean(errors[item.key])"
          />
          <dl v-else-if="infoRows(item).length" class="ui-slot-info-grid">
            <div
              v-for="(row, rowIndex) in infoRows(item)"
              :key="rowIndex"
              class="ui-slot-info-row"
              :class="`tone-${row.tone ?? 'default'}`"
            >
              <dt>{{ row.label }}</dt>
              <dd>
                <span class="ui-slot-info-value">{{ row.value }}</span>
                <span v-if="row.hint" class="ui-slot-info-hint">{{ row.hint }}</span>
              </dd>
            </div>
          </dl>
          <p v-else class="ui-slot-text cc-faint">正在读取电脑信息…</p>
          <div v-if="errors[item.key]" class="ui-slot-info-error">读取失败，保留上次数据并在下次刷新时重试</div>
        </template>
        <template v-else>
          <div class="ui-slot-head">
            <strong>{{ item.card.title }}</strong>
            <span class="cc-faint">{{ item.pluginName }}</span>
          </div>
          <p v-if="item.card.description" class="cc-faint">{{ item.card.description }}</p>

          <template v-if="item.card.type === 'metric' || item.card.type === 'progress'">
            <div class="ui-slot-value">
              {{ asText(displayValue(item)) }}<span v-if="item.card.unit" class="ui-slot-unit">{{ item.card.unit }}</span>
            </div>
            <div v-if="item.card.type === 'progress'" class="cc-bar">
              <span :style="{ width: `${progressPercent(item)}%` }" />
            </div>
          </template>
          <template v-else-if="item.card.type === 'list'">
            <ul class="ui-slot-list">
              <li v-for="(line, index) in asList(displayValue(item))" :key="index">{{ line }}</li>
            </ul>
          </template>
          <p v-else class="ui-slot-text">{{ asText(displayValue(item)) }}</p>

          <div v-if="errors[item.key]" class="cc-faint">读取失败，将在下次刷新重试</div>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ui-slot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.ui-slot-item {
  min-width: 0;
  padding: 12px 14px;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-lg);
  background: var(--cc-panel-solid);
}

.ui-slot-item.type-info {
  grid-column: 1 / -1;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.ui-slot-info-error {
  margin-top: 8px;
  color: var(--cc-warning);
  font-size: 11.5px;
  line-height: 1.5;
}

.ui-slot-info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 24px;
  margin: 0;
}

.ui-slot-info-row {
  min-width: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 7px 0;
  border-bottom: 0.5px dashed var(--cc-border);
  font-size: 12.5px;
}

.ui-slot-info-row dt {
  flex: 0 0 auto;
  color: var(--cc-text-faint);
  white-space: nowrap;
}

.ui-slot-info-row dd {
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  text-align: right;
}

.ui-slot-info-value {
  font-weight: 500;
  color: var(--cc-text);
  overflow-wrap: anywhere;
}

.ui-slot-info-hint {
  color: var(--cc-text-faint);
  font-size: 11.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.ui-slot-info-row.tone-warn .ui-slot-info-value { color: var(--cc-warning); }
.ui-slot-info-row.tone-danger .ui-slot-info-value { color: var(--cc-danger); }
.ui-slot-info-row.tone-good .ui-slot-info-value { color: var(--cc-success); }

.ui-slot-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}

.ui-slot-head strong {
  overflow-wrap: anywhere;
  font-weight: 500;
}

.ui-slot-value {
  margin-top: 8px;
  font-size: 22px;
  font-weight: 500;
  color: var(--cc-text);
}

.ui-slot-unit {
  margin-left: 4px;
  font-size: 12px;
  color: var(--cc-text-faint);
}

.ui-slot-text {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  word-break: break-word;
}

.ui-slot-list {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.7;
}

.ui-slot-item p {
  margin: 4px 0 0;
}

@media (max-width: 980px) {
  .ui-slot-info-grid { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 560px) {
  .ui-slot-info-row { align-items: flex-start; gap: 8px; }
  .ui-slot-info-row dd { max-width: 70%; }
}
</style>
