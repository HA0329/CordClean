<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { startScan, state } from '../api/store.ts'
import { buildHealthWorkflowModel } from './health-workflow.ts'
import AppIcon from './icons/AppIcon.vue'

const busy = ref(false)

const workflowModel = computed(() => buildHealthWorkflowModel(state.tasks, state.plugins))
const cards = computed(() => workflowModel.value.cards)
const availableTaskIds = computed(() => workflowModel.value.availableTaskIds)

async function scanWorkflow(taskIds: string[]): Promise<void> {
  if (busy.value || state.scanning || state.cleaning) {
    ElMessage.info(state.cleaning ? '清理正在进行，请先等待完成' : '已有扫描正在进行')
    return
  }
  if (!taskIds.length) {
    ElMessage.info('当前没有可用的相关清理任务，请检查插件是否启用')
    return
  }
  busy.value = true
  state.page = 'clean'
  try {
    const started = await startScan(taskIds)
    if (!started) ElMessage.info('扫描未启动，请检查当前任务状态')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  } finally {
    busy.value = false
  }
}

function openRecovery(): void {
  state.page = 'history'
}
</script>

<template>
  <section class="cc-card workflow-center" aria-labelledby="workflow-center-title">
    <div class="cc-card-title workflow-heading">
      <div>
        <h3 id="workflow-center-title">系统体检与维护</h3>
        <p class="cc-faint">按维护目标组织现有插件任务；扫描结果仍由统一清理流程处理。</p>
      </div>
      <CcButton text @click="openRecovery">恢复与历史 <span aria-hidden="true">→</span></CcButton>
    </div>

    <div class="workflow-grid">
      <article v-for="workflow in cards" :key="workflow.id" class="workflow-card" :class="{ 'is-unavailable': !workflow.available }">
        <div class="workflow-card-top">
          <span class="workflow-icon" aria-hidden="true"><AppIcon :name="workflow.icon" :size="22" :weight="'medium'" /></span>
          <el-tag size="small" :type="workflow.risk === 'risky' ? 'danger' : workflow.risk === 'caution' ? 'warning' : 'success'">
            {{ workflow.risk === 'risky' ? '含高风险任务' : workflow.risk === 'caution' ? '需要谨慎确认' : '低风险任务' }}
          </el-tag>
        </div>
        <h4>{{ workflow.title }}</h4>
        <p>{{ workflow.description }}</p>
        <div class="workflow-meta">
          <span>{{ workflow.tasks.length }} 个可用任务</span>
          <span v-if="!workflow.available">相关插件未启用或未注册任务</span>
        </div>
        <CcButton class="workflow-action" :disabled="!workflow.available || busy || state.scanning || state.cleaning" @click="scanWorkflow(workflow.tasks.map((task) => task.id))">
          扫描此类别
        </CcButton>
      </article>
    </div>

    <div class="workflow-footer">
      <div>
        <strong>完整系统扫描</strong>
        <span class="cc-faint">覆盖当前已启用插件注册的 {{ availableTaskIds.length }} 个任务，不改变各任务的默认勾选和风险规则。</span>
      </div>
      <CcButton type="primary" :disabled="!availableTaskIds.length || busy || state.scanning || state.cleaning" :loading="busy" @click="scanWorkflow(availableTaskIds)">
        开始完整体检
      </CcButton>
    </div>
  </section>
</template>

<style scoped>
.workflow-center { margin: 14px 0; }
.workflow-heading { align-items: flex-start; }
.workflow-heading h3 { margin: 0 0 5px; }
.workflow-heading p { margin: 0; }
.workflow-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
.workflow-card { min-width: 0; display: flex; flex-direction: column; gap: 9px; padding: 14px; border: 0.5px solid var(--cc-border); border-radius: var(--cc-radius-md); background: var(--cc-panel); }
.workflow-card.is-unavailable { opacity: .62; }
.workflow-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.workflow-icon { display: inline-grid; place-items: center; width: 40px; height: 40px; border-radius: var(--cc-radius-md); background: var(--cc-soft); color: var(--cc-primary); }
.workflow-card h4 { margin: 0; font-size: 14px; }
.workflow-card p { flex: 1; min-height: 42px; margin: 0; color: var(--cc-muted); font-size: 12px; line-height: 1.6; }
.workflow-meta { display: flex; flex-direction: column; gap: 3px; color: var(--cc-muted); font-size: 11px; }
.workflow-action { width: 100%; margin-top: 3px; }
.workflow-footer { display: flex; justify-content: space-between; align-items: center; gap: 14px; margin-top: 14px; padding: 14px; border-radius: var(--cc-radius-sm); background: var(--cc-soft); }
.workflow-footer > div { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.workflow-footer strong { font-size: 13px; }
.workflow-footer span { font-size: 11px; }
@media (max-width: 1100px) { .workflow-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) { .workflow-grid { grid-template-columns: 1fr; } .workflow-footer { align-items: stretch; flex-direction: column; } }
</style>
