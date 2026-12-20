<script setup lang="ts">
import type { SdkContextCheckReport } from '@cordclean/shared'

defineProps<{ report: SdkContextCheckReport }>()
</script>

<template>
  <div class="sdk-context-card" :class="`is-${report.status}`" role="status">
    <div class="sdk-context-head">
      <b>工程上下文：{{ report.status }}</b>
      <span class="cc-pill">{{ report.sdkVersion }}</span>
      <span class="cc-pill">规则 {{ report.rulesVersion }}</span>
    </div>
    <div class="sdk-context-meta">
      <span>项目 {{ report.projectVersion }}</span>
      <span>必备主题：{{ report.requiredTopics.join('、') || '无' }}</span>
      <span v-if="report.restrictedScope.length">受限：{{ report.restrictedScope.join('、') }}</span>
      <span v-if="report.blockedCapabilities.length">阻断：{{ report.blockedCapabilities.join('、') }}</span>
    </div>
    <ul v-if="report.issues.length" class="sdk-context-issues">
      <li v-for="issue in report.issues.slice(0, 8)" :key="issue.id" :class="issue.severity">
        {{ issue.severity === 'blocking' ? '阻断' : '提示' }}：{{ issue.message }}
      </li>
    </ul>
    <p v-else class="cc-faint">关键接口、权限、执行契约和源码哈希均已确认；仍保留人工审批与宿主安装校验。</p>
  </div>
</template>

<style scoped>
.sdk-context-card { margin: 8px 0 12px; padding: 10px 12px; border: 0.5px solid var(--el-border-color); border-radius: var(--cc-radius-sm); background: var(--el-fill-color-blank); }
.sdk-context-card.is-complete { border-color: var(--el-color-success-light-5); }
.sdk-context-card.is-partial { border-color: var(--el-color-warning-light-5); }
.sdk-context-card.is-stale, .sdk-context-card.is-conflict, .sdk-context-card.is-insufficient { border-color: var(--el-color-danger-light-5); }
.sdk-context-head, .sdk-context-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sdk-context-meta { margin-top: 6px; font-size: 12px; color: var(--el-text-color-secondary); }
.sdk-context-issues { margin: 8px 0 0; padding-left: 18px; font-size: 12px; display: grid; gap: 4px; }
.sdk-context-issues .blocking { color: var(--el-color-danger); }
.sdk-context-issues .warning { color: var(--el-color-warning-dark-2); }
</style>
