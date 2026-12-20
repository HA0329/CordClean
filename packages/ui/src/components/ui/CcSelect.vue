<script setup lang="ts">
/**
 * CordClean 选择器包装器（Vue 版 Select）。
 * 默认插槽中的 el-option 与 empty/tag 等 Element 插槽原样透传；v-model 透明代理。
 */
defineOptions({ inheritAttrs: false })

const model = defineModel<any>()
</script>

<template>
  <el-select v-model="model" v-bind="$attrs" class="cc-select" data-cc-control="select">
    <template v-for="(_, name) in $slots" :key="name" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </el-select>
</template>
