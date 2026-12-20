<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import type { WorkshopReadiness } from '../views/ai-workshop-view-model.ts'

defineProps<{
  readiness: WorkshopReadiness
  statusLoading: boolean
  workshopStatus: unknown | null
  enabling: boolean
}>()

defineEmits<{
  enable: []
  settings: []
  refresh: []
  plugins: []
}>()
</script>

<template>
  <section
    v-if="statusLoading && !workshopStatus"
    class="cc-card workshop-guide"
    aria-busy="true"
    aria-label="正在读取工坊状态"
  >
    <div class="cc-card-title">
      <h3>正在读取工坊状态…</h3>
      <span class="cc-faint">准备完成后即可生成插件包</span>
    </div>
    <div class="guide-loading">
      <span class="skeleton-line w60" />
      <span class="skeleton-line w40" />
    </div>
  </section>
  <section v-else-if="readiness.blockers.length" class="cc-card workshop-guide" aria-live="polite">
    <div class="cc-card-title">
      <h3>开始前还有 {{ readiness.blockers.length }} 项准备</h3>
      <span class="cc-faint">配置 → 生成 → 审阅安装，顺序不限；补齐后按钮会自动可用</span>
    </div>
    <div class="guide-list">
      <div v-for="blocker in readiness.blockers" :key="blocker.id" class="guide-item">
        <span class="guide-dot" aria-hidden="true"></span>
        <div class="guide-copy">
          <b>{{ blocker.title }}</b>
          <p>{{ blocker.detail }}</p>
        </div>
        <CcButton v-if="blocker.action === 'enable'" type="primary" :loading="enabling" @click="$emit('enable')">
          {{ blocker.actionLabel }}
        </CcButton>
        <CcButton v-else-if="blocker.action === 'settings'" type="primary" @click="$emit('settings')">
          {{ blocker.actionLabel }}
        </CcButton>
        <CcButton v-else-if="blocker.action === 'refresh'" :loading="statusLoading" @click="$emit('refresh')">
          {{ blocker.actionLabel }}
        </CcButton>
        <CcButton v-else @click="$emit('plugins')">{{ blocker.actionLabel }}</CcButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.workshop-guide .cc-card-title { margin-bottom: 10px; }
.guide-list { display: flex; flex-direction: column; gap: 8px; }
.guide-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  border: 0.5px solid var(--cc-border); border-radius: var(--cc-radius-sm);
}
.guide-dot { width: 8px; height: 8px; border-radius: 50%; corner-shape: round; background: var(--cc-warning); flex: none; }
.guide-copy { flex: 1; min-width: 0; }
.guide-copy b { font-size: 13px; }
.guide-copy p { margin: 2px 0 0; font-size: 12px; line-height: 1.6; color: var(--cc-text-dim); }
.guide-loading { display: flex; flex-direction: column; gap: 8px; }
.skeleton-line {
  display: block; height: 12px; border-radius: var(--cc-radius-sm);
  background: var(--cc-bg-skeleton);
  animation: guide-pulse 1.4s ease-in-out infinite;
}
.guide-loading .skeleton-line:nth-child(2) { animation-delay: 0.15s; }
@keyframes guide-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
.guide-loading .skeleton-line:nth-child(2) { animation-delay: 0.15s; }
.skeleton-line.w40 { width: 40%; }
.skeleton-line.w60 { width: 60%; }
@media (prefers-reduced-motion: reduce) {
  .skeleton-line { animation: none; }
}
</style>
