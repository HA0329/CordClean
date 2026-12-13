<script setup lang="ts">
import SectionIcon from '../SectionIcon.vue'

defineProps<{ form: Record<string, any> }>()
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title"><h3><SectionIcon name="book" /> 规则库</h3><span class="cc-faint">修改后需在插件页热重载规则库</span></div>
    <el-form label-position="left" label-width="170px" size="small">
      <el-form-item label="启用高风险分类">
        <el-switch v-model="form.includeRisky" />
        <span class="cc-hint row-inline-hint">密码/Cookie、Windows.old 等，默认关闭</span>
      </el-form-item>
      <el-form-item label="启用深度规则">
        <el-switch v-model="form.includeDeep" />
        <span class="cc-hint row-inline-hint">更彻底但更慢的 deep_only 规则</span>
      </el-form-item>
      <el-form-item label="加载自定义规则">
        <el-switch v-model="form.includeCustom" />
        <span class="cc-hint row-inline-hint">用户手写与 AI 采纳的规则</span>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped>
.row-inline-hint { margin-left: 8px; }
</style>
