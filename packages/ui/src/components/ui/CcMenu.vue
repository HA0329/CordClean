<script setup lang="ts">
/**
 * CordClean 下拉菜单包装器（Vue 版 Menu）。
 *
 * 业务只提供触发内容（默认插槽）和声明式 items；内部统一渲染 DSH 菜单项，
 * 命令、禁用、分隔线、危险色与图标由类型保证。更复杂的自定义面板仍可退回
 * Element 原语，但应优先扩展 CcMenuItem，而不是复制一套菜单。
 */
import type { CcMenuItem } from './types.ts'
import AppIcon from '../icons/AppIcon.vue'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  items: readonly CcMenuItem[]
  trigger?: 'hover' | 'click' | 'contextmenu'
  disabled?: boolean
}>(), { trigger: 'click' })

const emit = defineEmits<{ command: [command: string | number] }>()
</script>

<template>
  <el-dropdown
    v-bind="$attrs"
    class="cc-menu"
    data-cc-control="menu"
    :trigger="trigger"
    :disabled="disabled"
    @command="(command: string | number) => emit('command', command)"
  >
    <slot />
    <template #dropdown>
      <el-dropdown-menu>
        <el-dropdown-item
          v-for="item in items"
          :key="String(item.command)"
          class="cc-menu-item"
          :class="{ 'is-danger': item.danger }"
          :command="item.command"
          :disabled="item.disabled"
          :divided="item.divided"
        >
          <AppIcon v-if="item.icon" :name="item.icon" :size="14" />
          <span class="cc-menu-label">{{ item.label }}</span>
          <span v-if="item.hint" class="cc-menu-hint">{{ item.hint }}</span>
        </el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>
