<script setup lang="ts">
import SectionIcon from '../SectionIcon.vue'

defineProps<{ form: Record<string, any> }>()
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title"><h3><SectionIcon name="bolt" /> 扫描与性能</h3><span class="cc-faint">并发与上限影响速度与内存</span></div>
    <el-form label-position="left" label-width="170px" size="small">
      <el-form-item label="任务并发度"><el-input-number v-model="form.concurrency" :min="1" :max="8" /></el-form-item>
      <el-form-item label="单任务最多清理项"><el-input-number v-model="form.maxItemsPerTask" :min="100" :step="1000" /></el-form-item>
      <el-form-item label="单任务遍历条目上限"><el-input-number v-model="form.maxEntriesPerTask" :min="1000" :step="10000" /></el-form-item>
      <el-form-item label="最大递归深度"><el-input-number v-model="form.maxDepth" :min="1" :max="128" /></el-form-item>
      <el-form-item label="大文件阈值（MB）"><el-input-number v-model="form.largeFileThresholdMb" :min="1" :step="10" /></el-form-item>
      <el-form-item label="重复文件最小体积（MB）"><el-input-number v-model="form.duplicateMinSizeMb" :min="0" :step="1" /></el-form-item>
      <el-form-item label="包含系统级目录"><el-switch v-model="form.includeSystem" /></el-form-item>
    </el-form>
  </div>
</template>
