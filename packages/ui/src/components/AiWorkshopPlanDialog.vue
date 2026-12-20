<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import CcModal from './ui/CcModal.vue'
import type { AiWorkshopEngineeringPlan, SdkContextCheckReport } from '@cordclean/shared'

defineProps<{
  modelValue: boolean
  plan: AiWorkshopEngineeringPlan | null
  contextReport: SdkContextCheckReport | null
  requirement: string
  busy: boolean
}>()

defineEmits<{
  'update:modelValue': [value: boolean]
  approve: []
  discard: []
  closed: []
}>()
</script>

<template>
  <CcModal
    :model-value="modelValue"
    title="生成前审阅：插件工程计划"
    width="min(980px, 94vw)"
    :close-on-click-modal="false"
    :close-on-press-escape="!busy"
    destroy-on-close
    @update:model-value="$emit('update:modelValue', $event)"
    @closed="$emit('closed')"
  >
    <template v-if="plan">
      <p class="cc-hint">请在生成代码前检查本计划。批准仅表示允许模型按此计划生成草稿，不代表安装或执行授权；宿主仍会重新校验插件包。</p>
      <div class="plan-summary"><b>{{ plan.summary }}</b><span class="cc-pill">{{ plan.kind }}</span><span class="cc-pill">UI：{{ plan.ui }}</span></div>
      <p v-if="contextReport" class="cc-hint">
        工程上下文：<b>{{ contextReport.status }}</b> · SDK {{ contextReport.sdkVersion }} · 规则 {{ contextReport.rulesVersion }}
        <span v-if="contextReport.restrictedScope.length"> · 受限范围：{{ contextReport.restrictedScope.join('、') }}</span>
      </p>
      <div class="plan-grid">
        <section class="cc-subcard"><b>宿主服务</b><p>{{ plan.services.join('、') || '无' }}</p></section>
        <section class="cc-subcard"><b>权限</b><p>网络：关闭 · 子进程：关闭</p></section>
        <section class="cc-subcard">
          <b>第三方依赖（{{ plan.dependencies.length }}）</b>
          <ul v-if="plan.dependencies.length"><li v-for="dep in plan.dependencies" :key="dep.name"><code>{{ dep.name }}</code> — {{ dep.reason }}</li></ul>
          <p v-else>无第三方依赖</p>
        </section>
        <section class="cc-subcard">
          <b>扫描范围</b>
          <ul v-if="plan.scanScope.length"><li v-for="scope in plan.scanScope" :key="scope">{{ scope }}</li></ul>
          <p v-else>未声明（非 cleaner 计划）</p>
        </section>
      </div>
      <section class="cc-subcard plan-files"><b>计划文件树（{{ plan.files.length }}）</b><div v-for="file in plan.files" :key="file.path" class="plan-file-row"><code>{{ file.path }}</code><span>{{ file.purpose }}</span></div></section>
      <div class="plan-grid">
        <section class="cc-subcard">
          <b>风险与待确认事项</b>
          <ul v-if="plan.risks.length"><li v-for="(risk, index) in plan.risks" :key="index">{{ risk }}</li></ul>
          <p v-else>模型未列出额外风险；这不代表没有风险。</p>
        </section>
        <section class="cc-subcard">
          <b>测试计划</b>
          <ul v-if="plan.tests.length"><li v-for="(test, index) in plan.tests" :key="index">{{ test }}</li></ul>
          <p v-else>未提供测试计划</p>
        </section>
      </div>
      <p class="cc-hint">需求摘要：{{ requirement }}</p>
    </template>
    <template #footer>
      <CcButton :disabled="busy" @click="$emit('discard')">放弃计划</CcButton>
      <CcButton type="primary" :loading="busy" :disabled="!plan" @click="$emit('approve')">批准计划并生成代码</CcButton>
    </template>
  </CcModal>
</template>

<style scoped>
.plan-summary { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.plan-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 10px 0; }
.plan-files { margin: 10px 0; }
.plan-file-row { display: grid; grid-template-columns: minmax(150px, 0.8fr) minmax(0, 1.2fr); gap: 12px; padding: 7px 0; border-bottom: 0.5px solid var(--cc-border); font-size: 12px; }
.plan-file-row:last-child { border-bottom: 0; }
.plan-file-row span { color: var(--el-text-color-secondary); }
@media (max-width: 680px) { .plan-grid { grid-template-columns: 1fr; } .plan-file-row { grid-template-columns: 1fr; gap: 3px; } }
</style>
