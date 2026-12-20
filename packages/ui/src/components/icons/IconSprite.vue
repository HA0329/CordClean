<script setup lang="ts">
/**
 * 文档级 SVG symbol sprite（隐藏、不占布局）。
 *
 * 每个图标生成 regular / medium 两个 symbol，沿用同一几何，仅根节点描边宽度不同。
 * 图形经 <use> 实例化，因此继承使用处的 currentColor 与 CSS 变量。
 */
import {
  ICON_ARTWORK,
  ICON_NAMES,
  ICON_VIEW_BOX,
  iconStrokeWidth,
  iconSymbolId,
  type IconWeight,
} from './artwork.ts'

const ICON_WEIGHTS: readonly IconWeight[] = ['regular', 'medium']
</script>

<template>
  <svg class="cc-icon-sprite" aria-hidden="true" focusable="false">
    <template v-for="name in ICON_NAMES" :key="name">
      <template v-for="weight in ICON_WEIGHTS" :key="weight">
        <symbol
          :id="iconSymbolId(name, weight)"
          :viewBox="`0 0 ${ICON_VIEW_BOX} ${ICON_VIEW_BOX}`"
          fill="none"
          stroke="currentColor"
          :stroke-width="iconStrokeWidth(weight)"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            v-for="(d, index) in ICON_ARTWORK[name]"
            :key="index"
            :d="d"
            vector-effect="non-scaling-stroke"
          />
        </symbol>
      </template>
    </template>
  </svg>
</template>

<style scoped>
.cc-icon-sprite {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  pointer-events: none;
}
</style>
