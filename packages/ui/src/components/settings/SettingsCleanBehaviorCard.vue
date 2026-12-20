<script setup lang="ts">
import CcSelect from '../ui/CcSelect.vue'
import AppIcon from '../icons/AppIcon.vue'

defineProps<{ form: Record<string, any> }>()
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title"><h3><AppIcon name="broom" /> 清理行为</h3><span class="cc-faint">删除方式与安全边界</span></div>
    <el-form label-position="left" label-width="170px" size="small">
      <el-form-item label="默认删除方式">
        <CcSelect v-model="form.cleanMode" style="width: 220px">
          <el-option label="回收站（可还原）" value="recycle" />
          <el-option label="隔离区（可恢复）" value="quarantine" />
          <el-option label="永久删除" value="delete" />
        </CcSelect>
      </el-form-item>
      <el-form-item label="高风险项进隔离区"><el-switch v-model="form.highRiskQuarantine" /></el-form-item>
      <el-form-item label="回收站不可用时回落隔离区"><el-switch v-model="form.quarantineFallback" /></el-form-item>
      <el-form-item label="默认仅预演"><el-switch v-model="form.dryRunDefault" /></el-form-item>
      <el-form-item label="高风险需确认"><el-switch v-model="form.confirmRisky" /></el-form-item>
      <el-form-item label="失败重试次数"><el-input-number v-model="form.retries" :min="0" :max="5" /></el-form-item>
      <el-form-item label="单次清理项上限"><el-input-number v-model="form.budgetFiles" :min="100" :step="1000" /></el-form-item>
      <el-form-item label="单次容量上限（GB）"><el-input-number v-model="form.budgetGb" :min="1" :max="500" :step="1" /></el-form-item>
    </el-form>
  </div>
</template>
