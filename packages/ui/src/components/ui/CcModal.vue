<script setup lang="ts">
/**
 * CordClean 模式弹窗包装器（Vue 版 Modal）。
 *
 * DSH 几何：外框 R28，`border:0`，0.5px 发丝线 + 柔和 elevation 由全局
 * `.el-dialog` 提供；默认居中、挂到 body，避免被父容器裁切。
 */
defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  modelValue: boolean
  title?: string
  width?: string | number
  alignCenter?: boolean
  appendToBody?: boolean
}>(), { alignCenter: true, appendToBody: true })

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <el-dialog
    v-bind="$attrs"
    class="cc-modal"
    data-cc-control="modal"
    :model-value="modelValue"
    :title="title"
    :width="width"
    :align-center="alignCenter"
    :append-to-body="appendToBody"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template v-for="(_, name) in $slots" :key="name" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </el-dialog>
</template>
