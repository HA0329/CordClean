<script setup lang="ts">
/**
 * 两个 AI 插件共用的全流程步骤条（v0.11.0）。
 * 只展示状态与提示，不承担操作；具体动作仍由页面按钮与确认流程控制。
 */
import type { AiFlowStep } from '../views/ai-flow.ts'
import AppIcon from './icons/AppIcon.vue'

defineProps<{ steps: ReadonlyArray<AiFlowStep>; label?: string }>()
</script>

<template>
  <ol class="ai-flow" :aria-label="label ?? 'AI 使用流程'">
    <li
      v-for="(step, index) in steps"
      :key="step.id"
      class="ai-flow-step"
      :class="`is-${step.state}`"
      :aria-current="step.state === 'active' ? 'step' : undefined"
    >
      <span class="ai-flow-index" aria-hidden="true">
        <AppIcon v-if="step.state === 'done'" name="check" :size="14" :weight="'medium'" />
        <AppIcon v-else-if="step.state === 'error'" name="alert" :size="14" :weight="'medium'" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      <span class="ai-flow-copy">
        <b>{{ step.label }}</b>
        <small v-if="step.hint">{{ step.hint }}</small>
      </span>
    </li>
  </ol>
</template>

<style scoped>
.ai-flow {
  display: flex;
  align-items: stretch;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 12px 14px;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-md);
  background: var(--cc-bg-soft);
}
.ai-flow-step {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px;
  border-radius: var(--cc-radius-sm);
}
.ai-flow-step + .ai-flow-step::before {
  content: '';
  position: absolute;
  left: -6px;
  top: 50%;
  width: 4px;
  height: 1px;
  background: var(--cc-border);
}
.ai-flow-index {
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  display: inline-grid;
  place-items: center;
  border-radius: 50%; corner-shape: round;
  border: 0.5px solid var(--cc-border);
  background: var(--cc-panel-solid, var(--cc-bg));
  color: var(--cc-text-faint);
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}
.ai-flow-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ai-flow-copy b {
  color: var(--cc-text-dim);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ai-flow-copy small {
  color: var(--cc-text-faint);
  font-size: 10.5px;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ai-flow-step.is-done .ai-flow-index {
  color: var(--cc-success);
  border-color: color-mix(in srgb, var(--cc-success) 45%, var(--cc-border));
  background: color-mix(in srgb, var(--cc-success) 12%, transparent);
}
.ai-flow-step.is-done .ai-flow-copy b { color: var(--cc-text); }
.ai-flow-step.is-active {
  background: var(--cc-primary-soft);
}
.ai-flow-step.is-active .ai-flow-index {
  color: var(--cc-on-primary);
  border-color: var(--cc-primary-fill);
  background: var(--cc-primary-fill);
}
.ai-flow-step.is-active .ai-flow-copy b { color: var(--cc-primary); }
.ai-flow-step.is-error .ai-flow-index {
  color: var(--cc-danger);
  border-color: color-mix(in srgb, var(--cc-danger) 45%, var(--cc-border));
  background: color-mix(in srgb, var(--cc-danger) 10%, transparent);
}
.ai-flow-step.is-error .ai-flow-copy b { color: var(--cc-danger); }
@media (max-width: 900px) {
  .ai-flow { flex-wrap: wrap; }
  .ai-flow-step { flex: 1 1 42%; }
  .ai-flow-step + .ai-flow-step::before { display: none; }
}
@media (max-width: 560px) {
  .ai-flow { flex-direction: column; }
  .ai-flow-step { flex-basis: auto; }
}
</style>
