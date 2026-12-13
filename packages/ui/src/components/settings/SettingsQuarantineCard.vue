<script setup lang="ts">
import SectionIcon from '../SectionIcon.vue'

defineProps<{ form: Record<string, any> }>()
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title"><h3><SectionIcon name="archive" /> 隔离区</h3><span class="cc-faint">高风险项的回收站</span></div>
    <el-form label-position="left" label-width="150px" size="small">
      <el-form-item label="启用隔离区"><el-switch v-model="form.quarantineEnabled" /></el-form-item>
      <el-form-item label="容量上限（MB）"><el-input-number v-model="form.quarantineMaxMb" :min="0" :step="256" /></el-form-item>
      <el-form-item label="文件数上限"><el-input-number v-model="form.quarantineMaxFiles" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="保留天数（0=永久）"><el-input-number v-model="form.retentionDays" :min="0" :max="365" /></el-form-item>
    </el-form>
  </div>
</template>
