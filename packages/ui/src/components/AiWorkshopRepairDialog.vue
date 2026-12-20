<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import CcModal from './ui/CcModal.vue'
defineProps<{
  modelValue: boolean
  activeFile: string
  diff: ReadonlyArray<{ kind: 'same' | 'add' | 'remove'; line: string }>
}>()

defineEmits<{
  'update:modelValue': [value: boolean]
  apply: []
  discard: []
}>()
</script>

<template>
  <CcModal
    :model-value="modelValue"
    title="审阅 AI 定点修复差异"
    width="min(920px, 92vw)"
    destroy-on-close
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <p class="cc-hint">仅比较当前文件的旧内容与 AI 返回的新内容。应用后只替换此文件，其他文件、manifest、依赖和权限保持不变；之后必须重新校验。</p>
    <div class="line-diff repair-preview-diff" role="table" :aria-label="`${activeFile} AI 修复差异`">
      <div v-for="(row, index) in diff" :key="`${index}-${row.kind}`" class="diff-row" :class="`diff-${row.kind}`">
        <span class="diff-sign">{{ row.kind === 'add' ? '+' : row.kind === 'remove' ? '-' : ' ' }}</span><code>{{ row.line || ' ' }}</code>
      </div>
    </div>
    <template #footer>
      <CcButton @click="$emit('discard')">放弃修复</CcButton>
      <CcButton type="primary" @click="$emit('apply')">只应用当前文件</CcButton>
    </template>
  </CcModal>
</template>
