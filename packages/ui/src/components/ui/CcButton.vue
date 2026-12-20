<script setup lang="ts">
/**
 * CordClean 按钮包装器（Vue 版 Button）。
 *
 * 统一入口保留 Element Plus 的焦点、加载、禁用与原生按钮语义，同时把视觉交给
 * `--cc-*` / `--el-*` 语义层；业务模板不再直接使用 `<el-button>`。
 */
import type { IconName } from '../icons/artwork.ts'
import AppIcon from '../icons/AppIcon.vue'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  /** Element Plus 语义类型（默认/主色/成功/警告/危险/信息） */
  type?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
  size?: 'small' | 'default' | 'large'
  plain?: boolean
  text?: boolean
  link?: boolean
  round?: boolean
  circle?: boolean
  loading?: boolean
  disabled?: boolean
  /** 便捷图标（14px，继承按钮前景色）；也可以使用 #icon 插槽 */
  icon?: IconName
}>(), { size: 'default' })
</script>

<template>
  <el-button
    v-bind="$attrs"
    class="cc-button"
    :type="type"
    :size="size"
    :plain="plain"
    :text="text"
    :link="link"
    :round="round"
    :circle="circle"
    :loading="loading"
    :disabled="disabled"
    data-cc-control="button"
  >
    <template v-if="icon" #icon>
      <AppIcon :name="icon" :size="14" />
    </template>
    <slot />
  </el-button>
</template>
