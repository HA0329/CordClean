<script setup lang="ts">
/**
 * CordClean 输入框包装器（Vue 版 Input），覆盖 el-input 的单行与 textarea 形态。
 * v-model 与所有原生/Element 事件、prefix/suffix/prepend/append 插槽透传。
 */
defineOptions({ inheritAttrs: false })

defineProps<{ modelValue?: string | number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

function update(value: string): void {
  emit('update:modelValue', value)
}
</script>

<template>
  <el-input
    v-bind="$attrs"
    class="cc-input"
    :model-value="modelValue"
    data-cc-control="input"
    @update:model-value="update"
  >
    <template v-for="(_, name) in $slots" :key="name" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </el-input>
</template>
