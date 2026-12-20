<script setup lang="ts">
/**
 * CordClean 提示气泡包装器（Vue 版 Tooltip）。
 * 视觉在全局 `.el-popper.is-dark` 中统一，间距/延迟等 Element 行为透传。
 */
defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  content?: string
  disabled?: boolean
  placement?: 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'right'
}>(), { placement: 'top' })
</script>

<template>
  <el-tooltip
    v-bind="$attrs"
    data-cc-control="tooltip"
    :content="content"
    :disabled="disabled"
    :placement="placement"
  >
    <slot />
  </el-tooltip>
</template>
