<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import CcModal from './ui/CcModal.vue'
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { formatBytes, formatDuration, formatTime } from '@cordclean/shared'
import { fetchCleanAudit, fetchCleanAuditList } from '../api/store.ts'
import type { CleanReport } from '@cordclean/shared'

interface AuditSummary {
  sessionId: string; startedAt: number; elapsedMs: number; cleaned: number; failed: number
  skipped: number; vanished: number; freedBytes: number; mode: string; cancelled: boolean
  itemCount: number; truncated: boolean
}
const rows = ref<AuditSummary[]>([])
const loading = ref(false)
const detail = ref<CleanReport | null>(null)
const detailVisible = ref(false)
const detailLoading = ref(false)
async function refresh(): Promise<void> {
  loading.value = true
  try { rows.value = await fetchCleanAuditList() }
  catch (error) { ElMessage.error(`读取清理审计失败：${error instanceof Error ? error.message : String(error)}`) }
  finally { loading.value = false }
}
async function openDetail(row: AuditSummary): Promise<void> {
  detailLoading.value = true
  detailVisible.value = true
  try {
    detail.value = await fetchCleanAudit(row.sessionId)
    if (!detail.value) ElMessage.warning('该审计报告不存在或已被清理')
  } catch (error) { ElMessage.error(`读取审计详情失败：${error instanceof Error ? error.message : String(error)}`) }
  finally { detailLoading.value = false }
}
const modeName = (mode: string) => mode === 'quarantine' ? '隔离区' : mode === 'recycle' ? '回收站' : '永久删除'
const statusName = (status: string) => ({ success: '成功', failed: '失败', skipped: '跳过', vanished: '已不存在' }[status] ?? status)
onMounted(refresh)
</script>

<template>
  <section class="cc-card clean-audit-history" aria-label="清理执行审计">
    <div class="cc-card-title"><h3>清理执行审计</h3><CcButton size="small" :loading="loading" @click="refresh">刷新</CcButton></div>
    <el-table v-loading="loading" :data="rows" size="small" stripe empty-text="尚无已完成清理的审计报告">
      <el-table-column label="时间" min-width="150"><template #default="scope">{{ formatTime(scope.row.startedAt) }}</template></el-table-column>
      <el-table-column label="处理模式" width="105"><template #default="scope">{{ modeName(scope.row.mode) }}</template></el-table-column>
      <el-table-column prop="cleaned" label="成功" width="70" />
      <el-table-column prop="failed" label="失败" width="70" />
      <el-table-column prop="skipped" label="跳过" width="70" />
      <el-table-column label="释放空间" min-width="110"><template #default="scope">{{ formatBytes(scope.row.freedBytes) }}</template></el-table-column>
      <el-table-column label="状态" width="95"><template #default="scope">{{ scope.row.cancelled ? '已取消' : '已完成' }}{{ scope.row.truncated ? '（明细截断）' : '' }}</template></el-table-column>
      <el-table-column label="操作" width="90" fixed="right"><template #default="scope"><CcButton link type="primary" @click="openDetail(scope.row)">逐项详情</CcButton></template></el-table-column>
    </el-table>
    <CcModal v-model="detailVisible" title="清理执行审计详情" width="min(1000px, 94vw)" destroy-on-close>
      <div v-loading="detailLoading">
        <template v-if="detail">
          <p class="cc-faint">会话 {{ detail.sessionId }} · 耗时 {{ formatDuration(detail.elapsedMs) }} · 成功 {{ detail.cleaned }} · 失败 {{ detail.failed }} · 跳过 {{ detail.skipped }} · 已不存在 {{ detail.vanished }}</p>
          <el-alert v-if="detail.itemAuditTruncated || detail.childAuditTruncated" type="warning" :closable="false" show-icon title="审计明细达到保存上限，报告并非完整逐项清单。" />
          <el-table :data="detail.itemAudit ?? []" size="small" max-height="48vh" stripe>
            <el-table-column prop="taskId" label="任务" min-width="120" />
            <el-table-column prop="path" label="目标" min-width="260" show-overflow-tooltip />
            <el-table-column label="结果" width="95"><template #default="scope">{{ statusName(scope.row.status) }}</template></el-table-column>
            <el-table-column label="实际方式" width="105"><template #default="scope">{{ scope.row.mode ? modeName(scope.row.mode) : '任务自定义' }}</template></el-table-column>
            <el-table-column label="处理量" width="100"><template #default="scope">{{ formatBytes(scope.row.bytes) }}</template></el-table-column>
            <el-table-column prop="message" label="原因 / 说明" min-width="200" show-overflow-tooltip />
          </el-table>
          <p class="cc-faint">路径仅保存在本机审计文件中并在此展示。审计报告用于追踪，不是恢复凭据或再次清理授权。</p>
        </template>
      </div>
    </CcModal>
  </section>
</template>
