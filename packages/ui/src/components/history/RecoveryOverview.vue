<script setup lang="ts">
import CcButton from '../ui/CcButton.vue'
import AppIcon from '../icons/AppIcon.vue'
import { formatTime } from '@cordclean/shared'

defineProps<{
  quarantineCount: number
  recycleCount: number
  permanentCount: number
  journalRecoveries: ReadonlyArray<{
    sessionId: string
    startedAt: number
    pending: number
    running: number
    completed: number
    failed: number
  }>
  inspectingSessionId: string
  inspectedRecoveries: Record<string, ReadonlyArray<{ itemId: string; state: string; recovery: string; path?: string }>>
}>()

defineEmits<{ inspect: [sessionId: string] }>()

function reconciliationLabel(state: string): string {
  const labels: Record<string, string> = {
    pending: '未开始',
    'still-present': '原路径仍存在（无快照）',
    'present-unchanged': '原路径存在且基础身份一致',
    'present-changed': '原路径存在但身份已变化',
    missing: '原路径不存在',
    inaccessible: '无法访问',
    'quarantined-available': '隔离区可恢复',
    'recycle-manual': '回收站手动核对',
    'permanent-unrecoverable': '永久删除',
    'plugin-specific': '插件专用恢复',
    unknown: '无法判断',
  }
  return labels[state] ?? state
}
</script>

<template>
  <section class="cc-card recovery-center-summary" aria-label="恢复能力总览">
    <div class="cc-card-title"><h3><AppIcon name="shield" /> 恢复能力总览</h3><span class="cc-faint">不同来源采用不同恢复方式</span></div>
    <div class="cc-grid cc-grid-3">
      <div class="recovery-source"><b> CordClean 隔离区</b><strong>{{ quarantineCount }} 项</strong><span>可在下方隔离区选择恢复；仍受原路径策略、目标冲突和权限限制。</span></div>
      <div class="recovery-source"><b>上次撤销涉及的回收站项</b><strong>{{ recycleCount }} 项</strong><span>仅表示最近一次撤销状态中进入 Windows 回收站的项目，不是系统回收站总量；需在 Windows 回收站自行还原。</span></div>
      <div class="recovery-source"><b>永久删除</b><strong>{{ permanentCount }} 项</strong><span>仅表示最近一次撤销状态中的永久删除项目；没有备份时不可恢复。</span></div>
    </div>
    <p class="cc-faint">以上数字来自不同数据源，不能相加作为累计恢复量。扫描报告、清理历史都不是恢复凭据。</p>
  </section>

  <slot />

  <section v-if="journalRecoveries.length" class="cc-card journal-recovery-card" aria-label="异常中断清理会话">
    <div class="cc-card-title"><h3><AppIcon name="alert" /> 检测到异常中断的清理会话</h3><span class="cc-faint">不会自动重试</span></div>
    <p class="cc-faint">进程退出前未完成的会话已标记为中断。处于 running 的项目结果不确定，必须重新扫描并核对；本列表不会触发删除或恢复操作。</p>
    <div v-for="entry in journalRecoveries" :key="entry.sessionId" class="journal-recovery-row">
      <strong>{{ formatTime(entry.startedAt) }}</strong>
      <span>已完成 {{ entry.completed }} 项 · 失败/跳过 {{ entry.failed }} 项 · 待处理 {{ entry.pending }} 项 · 状态不确定 {{ entry.running }} 项</span>
      <code>{{ entry.sessionId }}</code>
      <CcButton size="small" :loading="inspectingSessionId === entry.sessionId" :disabled="!!inspectingSessionId" @click="$emit('inspect', entry.sessionId)">核对状态</CcButton>
      <div v-if="inspectedRecoveries[entry.sessionId]" class="recovery-inspection">
        <div v-for="item in inspectedRecoveries[entry.sessionId]" :key="item.itemId" class="recovery-inspection-item">
          <strong>{{ reconciliationLabel(item.state) }}</strong>
          <span>{{ item.recovery }}</span>
          <code>{{ item.path || item.itemId }}</code>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.recovery-center-summary { margin-bottom: 16px; }
.recovery-source { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 12px; border: 0.5px solid var(--cc-border); border-radius: var(--cc-radius-sm); }
.recovery-source strong { font-size: 20px; color: var(--cc-text); }
.recovery-source span { color: var(--cc-text-dim); font-size: 12px; line-height: 1.5; }
.journal-recovery-card { margin-bottom: 16px; }
.journal-recovery-row { display: grid; grid-template-columns: minmax(140px, auto) 1fr auto; gap: 12px; align-items: center; padding: 10px 0; border-top: 0.5px solid var(--cc-border); min-width: 0; }
.journal-recovery-row code { overflow-wrap: anywhere; color: var(--cc-text-dim); }
.recovery-inspection { grid-column: 1 / -1; display: grid; gap: 8px; padding: 10px; background: var(--cc-surface); border-radius: var(--cc-radius-sm); min-width: 0; }
.recovery-inspection-item { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 6px 12px; min-width: 0; }
.recovery-inspection-item span { color: var(--cc-text-dim); }
.recovery-inspection-item code { grid-column: 1 / -1; overflow-wrap: anywhere; }
@media (max-width: 700px) { .recovery-inspection-item { grid-template-columns: 1fr; } }
@media (max-width: 700px) { .journal-recovery-row { grid-template-columns: 1fr; gap: 5px; } }
</style>
