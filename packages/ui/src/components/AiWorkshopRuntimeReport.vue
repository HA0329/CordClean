<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import type { WorkshopRuntimeTestReport } from '@cordclean/shared'
import AppIcon from './icons/AppIcon.vue'
import type { IconName } from './icons/artwork.ts'

const props = defineProps<{
  report: WorkshopRuntimeTestReport | null
  testing: boolean
  error: string
  repairingFile?: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  run: []
  repair: [payload: { file: string; step: string; message: string }]
}>()

function statusIcon(status: string): IconName {
  return status === 'passed' ? 'check' : status === 'failed' ? 'close' : status === 'warning' ? 'alert' : 'minus'
}

function run(): void {
  if (props.disabled || props.testing) return
  emit('run')
}

function repair(issue: { file?: string; step: string; message: string }): void {
  if (!issue.file || props.disabled || props.testing || props.repairingFile) return
  emit('repair', { file: issue.file, step: issue.step, message: issue.message })
}
</script>

<template>
  <section class="runtime-test-report" :class="report ? 'is-' + report.status : 'is-empty'" aria-live="polite">
    <div class="runtime-head">
      <div>
        <b>临时环境运行时测试（MVP）</b>
        <span v-if="report" class="cc-pill runtime-pill" :class="'pill-' + report.status">
          {{ report.status === 'passed' ? '通过' : report.status === 'skipped' ? '未运行' : '失败' }}
        </span>
        <span v-if="report" class="cc-faint">{{ report.durationMs }} ms · {{ report.kind }}<template v-if="report.runtime"> · {{ report.runtime }}</template></span>
        <span v-else-if="testing" class="cc-faint">正在启动临时环境…</span>
      </div>
      <CcButton size="small" type="primary" plain :loading="testing" :disabled="disabled || testing" @click="run">
        {{ testing ? '运行中…' : report ? '重新运行测试' : '运行临时环境测试' }}
      </CcButton>
    </div>
    <p class="cc-hint runtime-intro">
      在临时数据目录 + 临时夹具 + 真实 worker 中执行：安装 → 启用 → Config → 只读扫描 / UI 命令 → 禁用 → 卸载。
      不执行删除，不自动安装第三方依赖；仅支持 cleaner / widget / active。
    </p>
    <p v-if="testing" class="cc-faint runtime-progress" role="status">运行中：插件在独立临时环境中启动，完成或失败后会显示逐步结果；期间请勿关闭页面。</p>
    <p v-if="error" class="error-text" role="alert">运行时测试请求失败：{{ error }}</p>
    <template v-if="report">
      <div class="runtime-summary" :class="'summary-' + report.status" role="status">
        <b>{{ report.headline }}</b>
        <span class="cc-faint">插件 {{ report.pluginId ?? '—' }} · 超时 {{ report.timeoutMs }} ms</span>
      </div>
      <div class="runtime-steps" role="list" aria-label="运行时测试步骤">
        <div
          v-for="step in report.steps"
          :key="step.id"
          class="runtime-step"
          :class="'step-' + step.status"
          role="listitem"
          :title="step.detail || step.label"
        >
          <span class="step-icon" aria-hidden="true"><AppIcon :name="statusIcon(step.status)" :size="14" :weight="'medium'" /></span>
          <span class="step-label">{{ step.label }}</span>
          <span class="step-time">{{ step.durationMs }} ms</span>
          <span v-if="step.detail" class="step-detail">{{ step.detail }}</span>
        </div>
      </div>
      <div v-if="report.issues.length" class="runtime-issues">
        <p class="issues-title">发现的问题（{{ report.issues.length }}）</p>
        <ul>
          <li v-for="(issue, index) in report.issues" :key="`${issue.step}-${index}`" :class="'issue-' + issue.severity">
            <div class="issue-main">
              <b>{{ issue.severity === 'error' ? '失败' : '警告' }} · {{ issue.step }}</b>
              <span>{{ issue.message }}</span>
              <code v-if="issue.file">{{ issue.file }}</code>
            </div>
            <CcButton
              v-if="issue.file"
              size="small"
              type="warning"
              plain
              :loading="repairingFile === issue.file"
              :disabled="disabled || testing || Boolean(repairingFile)"
              @click="repair(issue)"
            >
              用日志修复此文件
            </CcButton>
          </li>
        </ul>
      </div>
      <el-collapse v-if="report.logs.length" class="runtime-logs">
        <el-collapse-item :title="`测试日志（${report.logs.length} 条，已脱敏临时路径）`">
          <div v-for="(line, index) in report.logs" :key="index" class="runtime-log-line">{{ line }}</div>
        </el-collapse-item>
      </el-collapse>
      <p class="cc-hint runtime-limits">{{ report.limits }}</p>
    </template>
  </section>
</template>

<style scoped>
.runtime-test-report { margin: 10px 0 12px; padding: 10px 12px; border: 0.5px solid var(--el-border-color); border-radius: var(--cc-radius-sm); background: var(--el-fill-color-blank); }
.runtime-test-report.is-passed { border-color: var(--el-color-success-light-5); }
.runtime-test-report.is-failed { border-color: var(--el-color-danger-light-5); }
.runtime-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.runtime-head > div { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.runtime-pill.pill-passed { color: var(--el-color-success-dark-2); }
.runtime-pill.pill-failed { color: var(--el-color-danger); }
.runtime-intro { margin: 6px 0; }
.runtime-progress { margin: 6px 0; }
.runtime-summary { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0; padding: 6px 8px; border-radius: var(--cc-radius-sm); background: var(--el-fill-color-light); }
.runtime-summary.summary-passed { color: var(--el-color-success-dark-2); }
.runtime-summary.summary-failed { color: var(--el-color-danger); }
.runtime-summary.summary-skipped { color: var(--el-color-warning-dark-2); }
.runtime-steps { display: grid; gap: 4px; }
.runtime-step { display: grid; grid-template-columns: 18px minmax(150px, 220px) auto 1fr; gap: 6px; align-items: baseline; font-size: 12px; padding: 3px 0; border-bottom: 1px dashed var(--el-border-color-lighter); }
.runtime-step:last-child { border-bottom: none; }
.step-icon { font-weight: 500; text-align: center; }
.step-passed .step-icon { color: var(--el-color-success); }
.step-failed .step-icon { color: var(--el-color-danger); }
.step-warning .step-icon { color: var(--el-color-warning); }
.step-skipped .step-icon { color: var(--el-text-color-placeholder); }
.step-label { font-weight: 500; }
.step-time { color: var(--el-text-color-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }
.step-detail { color: var(--el-text-color-secondary); overflow-wrap: anywhere; }
.runtime-issues { margin-top: 10px; }
.issues-title { margin: 0 0 6px; font-weight: 500; font-size: 13px; }
.runtime-issues ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.runtime-issues li { display: flex; gap: 8px; align-items: flex-start; justify-content: space-between; padding: 6px 8px; border-radius: var(--cc-radius-sm); background: var(--el-fill-color-light); font-size: 12px; }
.runtime-issues li.issue-error { border-left: 3px solid var(--el-color-danger); }
.runtime-issues li.issue-warning { border-left: 3px solid var(--el-color-warning); }
.issue-main { display: flex; flex-direction: column; gap: 3px; min-width: 0; overflow-wrap: anywhere; }
.issue-main code { font-size: 11px; color: var(--el-color-warning-dark-2); }
.runtime-logs { margin-top: 8px; }
.runtime-log-line { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--el-text-color-secondary); padding: 1px 0; }
.runtime-limits { margin: 8px 0 0; font-size: 12px; }
@media (max-width: 680px) {
  .runtime-step { grid-template-columns: 18px 1fr auto; }
  .step-detail { grid-column: 2 / -1; }
  .runtime-issues li { flex-direction: column; }
}
</style>
