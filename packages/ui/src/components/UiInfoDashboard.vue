<script setup lang="ts">
/**
 * 电脑信息实时仪表盘（v0.35.0）。
 *
 * 只消费 normalize 后的 UiInfoDashboard：运行时长由 uptime 锚点 + 当前本地时钟推演，
 * 每根进度条、趋势柱与分组行均为受控文本/数值，不接受任意 HTML 或样式注入。
 */
import { computed } from 'vue'
import { formatBytes, type UiInfoDashboard } from '@cordclean/shared'
import {
  formatClockTime,
  formatDateTimeSeconds,
  liveUptimeSeconds,
  splitUptime,
} from '../utils/live-time.ts'

const props = defineProps<{
  dashboard: UiInfoDashboard
  now: number
  updatedAt?: number
  refreshMs?: number
  stale?: boolean
}>()

const uptimeSeconds = computed(() =>
  liveUptimeSeconds(props.dashboard.uptime.seconds, props.dashboard.uptime.collectedAt, props.now),
)
const uptime = computed(() => splitUptime(uptimeSeconds.value))
const bootText = computed(() => {
  const { bootAt, collectedAt, seconds } = props.dashboard.uptime
  return formatDateTimeSeconds(bootAt ?? collectedAt - seconds * 1000)
})
const updatedText = computed(() => formatClockTime(props.updatedAt ?? props.dashboard.uptime.collectedAt))
const refreshText = computed(() => {
  const raw = Number(props.refreshMs)
  if (!Number.isFinite(raw) || raw < 1000) return '自动采样'
  if (Math.round(raw) === 1000) return '每秒自动采样'
  if (raw >= 60_000) return `每 ${Math.round(raw / 60_000)} 分钟自动采样`
  return `每 ${Math.max(1, Math.round(raw / 1000))} 秒自动采样`
})
const syncText = computed(() => (props.stale ? '同步失败 · 保留上次数据' : '实时走时 · 每秒更新'))
const samplingText = computed(() => `CPU / 内存 / 磁盘 · ${refreshText.value}`)
const samplingTimeText = computed(() => (props.stale ? `上次更新 ${updatedText.value}` : `数据更新于 ${updatedText.value}`))

function clampPercent(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10))
}

function toneClass(tone?: string | null): string {
  return `tone-${tone ?? 'default'}`
}

function barWidth(percent: number | undefined): string {
  return `${clampPercent(percent)}%`
}

function sparkHeight(value: number): string {
  return `${Math.max(6, Math.round(clampPercent(value)))}%`
}

function diskTone(percent: number): 'warn' | 'danger' | 'default' {
  return percent >= 90 ? 'danger' : percent >= 80 ? 'warn' : 'default'
}
</script>

<template>
  <div class="sys-dash" :class="{ 'is-stale': stale }">
    <section class="sys-hero" aria-label="系统运行时长">
      <div class="sys-hero-top">
        <span class="sys-kicker"><span class="sys-pulse" aria-hidden="true" />实时运行时长</span>
        <span class="sys-sync">{{ syncText }}</span>
      </div>
      <div class="sys-uptime" role="timer" :aria-label="`已运行 ${uptime.days} 天 ${uptime.clock}`">
        <span class="sys-uptime-days">{{ uptime.days }}</span>
        <span class="sys-uptime-unit">天</span>
        <span class="sys-uptime-clock">{{ uptime.clock }}</span>
      </div>
      <div class="sys-hero-foot">
        <span>开机于 {{ bootText }}</span>
        <span class="sys-hero-sep" aria-hidden="true">·</span>
        <span>本机时钟每秒走时</span>
      </div>
    </section>
    <div class="sys-sampling">
      <span>{{ samplingText }}</span>
      <span>{{ samplingTimeText }}</span>
    </div>

    <div class="sys-kpis">
      <article
        v-for="metric in dashboard.metrics"
        :key="metric.id"
        class="sys-kpi"
        :class="toneClass(metric.tone)"
      >
        <div class="sys-kpi-label">{{ metric.label }}</div>
        <div class="sys-kpi-value">{{ metric.value }}</div>
        <div
          v-if="metric.percent !== undefined"
          class="sys-meter"
          role="meter"
          :aria-label="metric.label"
          :aria-valuenow="clampPercent(metric.percent)"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span :style="{ width: barWidth(metric.percent) }" />
        </div>
        <div v-if="metric.hint" class="sys-kpi-hint">{{ metric.hint }}</div>
        <div
          v-if="metric.trend && metric.trend.length > 1"
          class="sys-spark"
          role="img"
          :aria-label="`${metric.label}近期趋势`"
        >
          <span
            v-for="(sample, index) in metric.trend"
            :key="index"
            :style="{ height: sparkHeight(sample) }"
          />
        </div>
      </article>
    </div>

    <section v-if="dashboard.disks?.length" class="sys-block" aria-label="磁盘空间">
      <div class="sys-block-head">
        <h4>磁盘空间</h4>
        <span>容量随每轮采样更新</span>
      </div>
      <div class="sys-disks">
        <article
          v-for="disk in dashboard.disks"
          :key="disk.mount"
          class="sys-disk"
          :class="`tone-${diskTone(disk.percent)}`"
        >
          <div class="sys-disk-head">
            <span class="sys-disk-name">
              <strong>{{ disk.mount }}</strong>
              <span v-if="disk.system" class="sys-tag">系统盘</span>
            </span>
            <span class="sys-disk-percent">{{ disk.percent }}% <small>已用</small></span>
          </div>
          <div
            class="sys-meter"
            role="meter"
            :aria-label="`${disk.mount} 磁盘使用率`"
            :aria-valuenow="disk.percent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span :style="{ width: barWidth(disk.percent) }" />
          </div>
          <div class="sys-disk-foot">
            <span>已用 {{ formatBytes(disk.used) }}</span>
            <span>可用 {{ formatBytes(disk.free) }}</span>
            <span>共 {{ formatBytes(disk.total) }}</span>
          </div>
        </article>
      </div>
    </section>

    <div v-if="dashboard.groups?.length" class="sys-groups">
      <section v-for="group in dashboard.groups" :key="group.title" class="sys-group">
        <h4>{{ group.title }}</h4>
        <dl class="sys-group-rows">
          <div
            v-for="(row, index) in group.rows"
            :key="index"
            class="sys-group-row"
            :class="toneClass(row.tone)"
          >
            <dt>{{ row.label }}</dt>
            <dd>
              <span class="sys-row-value">{{ row.value }}</span>
              <span v-if="row.hint" class="sys-row-hint">{{ row.hint }}</span>
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <p v-if="dashboard.note" class="sys-note">{{ dashboard.note }}</p>
  </div>
</template>

<style scoped>
.sys-dash {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sys-hero {
  min-width: 0;
  padding: 15px 17px 13px;
  border: 0.5px solid color-mix(in srgb, var(--cc-primary) 18%, transparent);
  border-radius: var(--cc-radius-lg);
  background: var(--cc-primary-soft);
}

.sys-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  flex-wrap: wrap;
}

.sys-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--cc-primary);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.02em;
}

.sys-pulse {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--cc-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--cc-primary) 16%, transparent);
  animation: sys-breathe 1.8s ease-in-out infinite;
}

.sys-sync {
  color: var(--cc-text-dim);
  font-size: 11.5px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.sys-dash.is-stale .sys-sync { color: var(--cc-warning); }
.sys-dash.is-stale .sys-pulse {
  background: var(--cc-warning);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--cc-warning) 16%, transparent);
  animation: none;
}

.sys-uptime {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 7px;
  color: var(--cc-text);
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.sys-uptime-days {
  font-size: clamp(30px, 3vw, 40px);
  font-weight: 500;
  letter-spacing: -0.02em;
}

.sys-uptime-unit {
  margin-left: -4px;
  color: var(--cc-text-dim);
  font-size: 13px;
}

.sys-uptime-clock {
  margin-left: 4px;
  font-size: clamp(26px, 2.6vw, 36px);
  font-weight: 500;
  letter-spacing: 0.01em;
}

.sys-hero-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 8px;
  color: var(--cc-text-dim);
  font-size: 11.5px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.sys-hero-sep { opacity: 0.6; }

.sys-sampling {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  flex-wrap: wrap;
  margin-top: -6px;
  color: var(--cc-text-faint);
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.sys-dash.is-stale .sys-sampling { color: var(--cc-warning); }

.sys-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 132px), 1fr));
  gap: 10px;
}

.sys-kpi {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 12px 11px;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-md);
  background: var(--cc-soft);
}

.sys-kpi-label {
  color: var(--cc-text-dim);
  font-size: 11.5px;
  line-height: 1.4;
}

.sys-kpi-value {
  color: var(--cc-text);
  font-size: 24px;
  line-height: 1.1;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.sys-kpi-hint {
  color: var(--cc-text-faint);
  font-size: 11.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.sys-meter {
  position: relative;
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  corner-shape: round;
  background: color-mix(in srgb, var(--cc-text) 9%, transparent);
}

.sys-meter > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  corner-shape: round;
  background: var(--cc-primary);
  transition: width 0.35s var(--cc-ease);
}

.sys-kpi.tone-warn .sys-kpi-value { color: var(--cc-warning); }
.sys-kpi.tone-danger .sys-kpi-value { color: var(--cc-danger); }
.sys-kpi.tone-good .sys-kpi-value { color: var(--cc-success); }
.sys-kpi.tone-warn .sys-meter > span,
.sys-disk.tone-warn .sys-meter > span { background: var(--cc-warning-strong); }
.sys-kpi.tone-danger .sys-meter > span,
.sys-disk.tone-danger .sys-meter > span { background: var(--cc-danger-strong); }

.sys-spark {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 18px;
  margin-top: 1px;
  color: var(--cc-primary);
}

.sys-spark > span {
  flex: 1 1 0;
  min-width: 2px;
  border-radius: 1.5px 1.5px 0 0;
  background: currentColor;
  opacity: 0.48;
}

.sys-kpi.tone-warn .sys-spark { color: var(--cc-warning-strong); }
.sys-kpi.tone-danger .sys-spark { color: var(--cc-danger-strong); }

.sys-block {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sys-block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 12px;
  flex-wrap: wrap;
}

.sys-block-head h4,
.sys-group h4 {
  margin: 0;
  color: var(--cc-text-dim);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0.03em;
}

.sys-block-head > span {
  color: var(--cc-text-faint);
  font-size: 11px;
}

.sys-disks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 12px 20px;
}

.sys-disk {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sys-disk-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  font-size: 12.5px;
}

.sys-disk-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.sys-disk-name strong {
  color: var(--cc-text);
  font-weight: 500;
}

.sys-tag {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--cc-primary) 22%, transparent);
  border-radius: 999px;
  corner-shape: round;
  background: var(--cc-primary-soft);
  color: var(--cc-primary);
  font-size: 10px;
  line-height: 1.5;
}

.sys-disk-percent {
  color: var(--cc-text);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.sys-disk-percent small {
  margin-left: 2px;
  color: var(--cc-text-faint);
  font-size: 10.5px;
}

.sys-disk.tone-warn .sys-disk-percent { color: var(--cc-warning); }
.sys-disk.tone-danger .sys-disk-percent { color: var(--cc-danger); }

.sys-disk-foot {
  display: flex;
  justify-content: space-between;
  gap: 2px 10px;
  flex-wrap: wrap;
  color: var(--cc-text-faint);
  font-size: 11px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.sys-groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 14px 22px;
  padding-top: 2px;
}

.sys-group {
  min-width: 0;
}

.sys-group h4 { margin-bottom: 2px; }

.sys-group-rows {
  margin: 0;
  display: flex;
  flex-direction: column;
}

.sys-group-row {
  min-width: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 0.5px dashed var(--cc-border);
  font-size: 12px;
}

.sys-group-row:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.sys-group-row dt {
  flex: 0 0 auto;
  max-width: 45%;
  color: var(--cc-text-faint);
  line-height: 1.5;
}

.sys-group-row dd {
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  text-align: right;
}

.sys-row-value {
  color: var(--cc-text);
  font-weight: 500;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.sys-row-hint {
  color: var(--cc-text-faint);
  font-size: 11px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.sys-group-row.tone-warn .sys-row-value { color: var(--cc-warning); }
.sys-group-row.tone-danger .sys-row-value { color: var(--cc-danger); }
.sys-group-row.tone-good .sys-row-value { color: var(--cc-success); }

.sys-note {
  margin: 0;
  padding-top: 1px;
  color: var(--cc-text-faint);
  font-size: 11px;
  line-height: 1.55;
}

@keyframes sys-breathe {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.42; transform: scale(0.84); }
}

@media (max-width: 560px) {
  .sys-hero { padding: 13px 13px 12px; }
  .sys-kpi { padding: 11px 10px 10px; }
  .sys-disk-foot { justify-content: flex-start; }
  .sys-group-row dt { max-width: 42%; }
}

@media (prefers-reduced-motion: reduce) {
  .sys-pulse { animation: none; }
  .sys-meter > span { transition: none; }
}
</style>
