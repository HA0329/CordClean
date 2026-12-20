<script setup lang="ts">
/**
 * 统一图标渲染器：只引用隐藏 sprite 中的 symbol。
 * 颜色继承 currentColor；尺寸默认 16px（ICON_VIEW_BOX），默认 Regular 1px 描边。
 */
import { computed } from 'vue'
import { ICON_VIEW_BOX, iconSymbolId, type IconName, type IconWeight } from './artwork.ts'

const props = withDefaults(defineProps<{
  name: IconName
  size?: number
  weight?: IconWeight
  /** 仅在图标单独表达含义时传入；与可见文本并列时保持装饰性。 */
  label?: string
}>(), { size: 16, weight: 'regular' })

const href = computed(() => `#${iconSymbolId(props.name, props.weight)}`)
</script>

<template>
  <svg
    class="cc-icon"
    :class="`cc-icon--${weight}`"
    :width="size"
    :height="size"
    :viewBox="`0 0 ${ICON_VIEW_BOX} ${ICON_VIEW_BOX}`"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
    focusable="false"
  >
    <use :href="href" />
  </svg>
</template>

<style scoped>
.cc-icon {
  display: inline-block;
  flex: 0 0 auto;
  vertical-align: -0.18em;
  overflow: visible;
  color: inherit;
}
</style>
