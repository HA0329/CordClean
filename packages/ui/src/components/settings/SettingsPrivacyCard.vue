<script setup lang="ts">
import CcButton from '../ui/CcButton.vue'
import CcInput from '../ui/CcInput.vue'
import AppIcon from '../icons/AppIcon.vue'

defineProps<{ form: Record<string, any> }>()
defineEmits<{ clearEgress: [] }>()
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title"><h3><AppIcon name="lock" /> 隐私与在线 AI</h3><span class="cc-faint">出网开关</span></div>
    <el-form label-position="left" label-width="150px" size="small">
      <el-form-item label="允许在线 AI">
        <el-switch v-model="form.onlineAi" />
        <span class="cc-hint row-inline-hint">关闭后完全离线，AI 请求一律拒绝</span>
      </el-form-item>
      <el-form-item label="编辑器命令">
        <CcInput v-model="form.editorCommand" placeholder="例如 code / notepad（留空用系统默认）" size="small" style="width: 240px" />
      </el-form-item>
      <el-form-item label="外发记录">
        <CcButton size="small" @click="$emit('clearEgress')">清空外发记录</CcButton>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped>
.row-inline-hint { margin-left: 8px; }
</style>
