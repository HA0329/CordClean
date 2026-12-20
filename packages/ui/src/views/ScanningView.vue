<script setup lang="ts">
import CcButton from '../components/ui/CcButton.vue'
import CcModal from '../components/ui/CcModal.vue'
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { formatBytes, formatDuration, getScanCompleteness } from '@cordclean/shared'
import WorkflowSteps from '../components/WorkflowSteps.vue'
import { cancelScan, state } from '../api/store.ts'

const scanning = computed(() => state.scanning)
const progress = computed(() => state.scanProgress)
const report = computed(() => state.scan)
const errorOpen = ref(false)

const isPermissionDenied = (message: string): boolean =>
  /EPERM|EACCES|Access is denied|拒绝访问|权限|受保护/i.test(String(message ?? ''))
const isBusySkipped = (message: string): boolean => /EBUSY|ENOTEMPTY|locked|正在使用|占用/i.test(String(message ?? ''))
const isSkipped = (message: string): boolean => isPermissionDenied(message) || isBusySkipped(message)
const deniedErrors = computed(() => (report.value?.errors ?? []).filter((error) => isPermissionDenied(error.message)))
const busyErrors = computed(() => (report.value?.errors ?? []).filter((error) => isBusySkipped(error.message)))
const realErrors = computed(() => (report.value?.errors ?? []).filter((error) => !isSkipped(error.message)))
const errorRows = computed(() =>
  (report.value?.errors ?? []).map((error) => ({
    kind: isPermissionDenied(error.message) ? '权限受限' : isBusySkipped(error.message) ? '占用跳过' : '错误',
    message: String(error.message ?? '').replace(/^Error:\s*/i, ''),
    path: error.path,
  })),
)

const taskName = computed(() => {
  const id = progress.value?.taskId
  return id ? state.tasks.find((task) => task.id === id)?.name ?? id : '准备中…'
})

const completeness = computed(() => report.value ? getScanCompleteness(report.value) : undefined)
const coverage = computed(() => report.value?.coverage)
const coverageStatusLabel = (status: string): string => ({
  scanned: '已扫描', inaccessible: '不可访问', excluded: '根目录已排除', unsupported: '不支持', incomplete: '未完成',
}[status] ?? '未知状态')
const completenessLabel = computed(() => {
  const status = completeness.value?.status
  if (status === 'cancelled' || report.value?.cancelled) return '已取消'
  if (status === 'limited' || report.value?.stats.truncated) return '结果受限'
  if (status === 'partial') return '部分完成'
  if (status === 'complete') return '完整'
  return report.value ? '完整性未知' : ''
})
const headline = computed(() => {
  if (scanning.value) return '正在扫描'
  if (report.value?.cancelled) return '扫描已取消'
  if (report.value) return completeness.value?.status === 'complete' ? '扫描完成' : '扫描未完整完成'
  return '扫描进度'
})

async function cancel(): Promise<void> {
  try {
    await ElMessageBox.confirm('取消扫描会保留已发现的部分结果，确认取消？', '取消扫描', {
      type: 'warning',
      confirmButtonText: '取消扫描',
      cancelButtonText: '继续扫描',
    })
  } catch {
    return
  }
  try {
    await cancelScan()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}

function back(): void {
  // 回到清理页后定位到结果区，避免用户停在 38 张任务卡顶部找不到选择入口
  state.revealCleanResults = true
  state.page = 'clean'
}
</script>

<template>
  <div class="cc-page scan-page">
    <div class="cc-page-title">
      <div>
        <h1>{{ headline }}</h1>
        <p>{{ scanning ? '扫描在后台进行；切换侧边栏不会中断，可以随时回到这里查看。' : '扫描已结束，可以先查看结果和错误明细，再去选择要清理的项目。' }}</p>
      </div>
      <div class="cc-actions">
        <CcButton v-if="scanning" type="danger" plain @click="cancel">取消扫描</CcButton>
        <CcButton v-if="scanning" @click="back">返回清理页</CcButton>
        <CcButton v-else type="primary" @click="back">去选择可清理项</CcButton>
      </div>
    </div>

    <WorkflowSteps :active="scanning ? 'scan' : 'select'" />

    <div v-if="scanning" class="cc-card scan-running">
      <div class="scan-head">
        <div class="scan-title"><span class="scan-spinner" /> 正在扫描：<b>{{ taskName }}</b></div>
        <span class="cc-faint">已发现 {{ progress?.items ?? 0 }} 项</span>
      </div>
      <el-progress :percentage="100" :indeterminate="true" :show-text="false" :stroke-width="10" />
      <div class="scan-stats">
        <div><span>候选项目</span><b>{{ progress?.items ?? 0 }}</b></div>
        <div><span>文件</span><b>{{ progress?.files ?? 0 }}</b></div>
        <div><span>目录</span><b>{{ progress?.dirs ?? 0 }}</b></div>
        <div><span>发现体积</span><b>{{ formatBytes(progress?.bytes ?? 0) }}</b></div>
      </div>
      <div v-if="progress?.current" class="scan-current">
        <span class="cc-faint">当前：</span><code>{{ progress.current }}</code>
      </div>
      <p class="cc-hint scan-tip">
        可以切换侧边栏做别的事，扫描不会中断；回到清理页时会提示“正在扫描”，避免重复点击。
      </p>
    </div>

    <div v-else-if="report" class="cc-card scan-result">
      <h2>{{ report.cancelled ? '扫描已取消' : completenessLabel === '完整' ? '扫描完成' : '扫描未完整完成' }}</h2>
      <p class="cc-faint">耗时 {{ formatDuration(report.elapsedMs) }} · 发现 {{ report.items.length }} 个可清理项 · {{ formatBytes(report.stats.bytes) }} · 任务完整性：{{ completenessLabel }}</p>
      <el-alert v-if="completenessLabel !== '完整'" type="warning" :closable="false" show-icon class="scan-alert">
        <template #title>本次扫描不能证明任务执行完整。{{ completeness?.reasons?.join('；') || '当前报告缺少完整性契约或任务覆盖明细' }}。即使状态为完整，也只代表已登记任务均正常结束，不代表插件未声明的路径排除已被穷尽审计。</template>
      </el-alert>
      <p class="cc-faint">根目录覆盖仅统计已接入覆盖报告接口的任务；未接入插件仍不能证明其内部排除范围已穷尽。</p>
      <div v-if="coverage" class="scan-stats">
        <div><span>已登记扫描根</span><b>{{ coverage.declaredRoots }}</b></div>
        <div><span>已扫描根</span><b>{{ coverage.scannedRoots }}</b></div>
        <div><span>不可访问根</span><b :class="{ 'has-error': coverage.inaccessibleRoots > 0 }">{{ coverage.inaccessibleRoots }}</b></div>
        <div><span>不支持根</span><b>{{ coverage.unsupportedRoots }}</b></div>
        <div><span>主动排除记录</span><b>{{ coverage.excludedCount }}</b></div>
        <div><span>未完成覆盖根</span><b :class="{ 'has-error': coverage.incompleteRoots > 0 }">{{ coverage.incompleteRoots }}</b></div>
      </div>
      <div v-if="coverage?.roots?.length" class="scan-coverage-roots">
        <p class="cc-faint">扫描根目录状态（最多展示 10 条样本）</p>
        <div v-for="root in coverage.roots.slice(0, 10)" :key="`${root.path}:${root.status}`" class="scan-coverage-root">
          <code>{{ root.path }}</code><b>{{ coverageStatusLabel(root.status) }}</b><span v-if="root.reason">{{ root.reason }}</span>
        </div>
      </div>
      <el-alert v-if="coverage?.excludedSamples?.length" type="info" :closable="false" show-icon class="scan-alert">
        <template #title>已记录 {{ coverage.excludedCount }} 条主动排除，以下展示部分样本：{{ coverage.excludedSamples.slice(0, 5).map((item) => `${item.path}（${item.reason}）`).join('；') }}<span v-if="coverage.samplesTruncated">；样本列表已截断</span></template>
      </el-alert>
      <div class="scan-stats">
        <div><span>文件</span><b>{{ report.stats.files }}</b></div>
        <div><span>目录</span><b>{{ report.stats.dirs }}</b></div>
        <div><span>发现体积</span><b>{{ formatBytes(report.stats.bytes) }}</b></div>
        <div v-if="deniedErrors.length"><span>权限受限</span><b class="scan-denied">{{ deniedErrors.length }}</b></div>
        <div v-if="busyErrors.length"><span>占用跳过</span><b class="scan-denied">{{ busyErrors.length }}</b></div>
        <div><span>去重错误数</span><b :class="{ 'has-error': report.stats.errors > 0 }">{{ report.stats.errors }}</b></div>
      </div>

      <el-alert v-if="deniedErrors.length || busyErrors.length" type="info" :closable="false" show-icon class="scan-alert">
        <template #title>
          <span v-if="deniedErrors.length">其中 {{ deniedErrors.length }} 项因系统/浏览器缓存权限限制被跳过</span>
          <span v-if="deniedErrors.length && busyErrors.length">，</span>
          <span v-if="busyErrors.length">{{ busyErrors.length }} 项因文件被占用被跳过</span>
          <span>；这些是扫描时的正常保护行为，不影响已发现的可清理项。</span>
        </template>
      </el-alert>
      <el-alert v-if="realErrors.length" type="warning" :closable="false" show-icon class="scan-alert">
        <template #title>记录了 {{ report.stats.errors }} 项扫描错误；下方最多展示 {{ report.errors.length }} 条明细，可查看已保留的错误详情。</template>
      </el-alert>

      <div class="scan-actions">
        <CcButton type="primary" @click="back">去选择可清理项</CcButton>
        <CcButton v-if="report.errors.length" @click="errorOpen = true">查看错误详情（{{ report.errors.length }}）</CcButton>
        <span v-if="report.errors.length >= 200" class="cc-faint">已展示前 200 条（达到显示上限）</span>
      </div>

      <CcModal
        v-model="errorOpen"
        title="扫描错误详情"
        width="min(860px, 92vw)"
        top="6vh"
        append-to-body
        class="scan-error-dialog"
      >
        <p class="cc-hint">
          共 {{ report.errors.length }} 条；同路径、同原因的错误已去重。EPERM/EACCES 通常是系统或浏览器缓存的访问限制。
        </p>
        <el-table :data="errorRows" size="small" max-height="260" class="scan-error-table">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div class="scan-error-expand">
                <p><b>路径：</b><span>{{ row.path }}</span></p>
                <p><b>原因：</b><span>{{ row.message }}</span></p>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="kind" label="类型" width="88" />
          <el-table-column label="路径" min-width="260">
            <template #default="{ row }"><span class="scan-error-ellipsis">{{ row.path }}</span></template>
          </el-table-column>
          <el-table-column label="原因" min-width="280">
            <template #default="{ row }"><span class="scan-error-ellipsis">{{ row.message }}</span></template>
          </el-table-column>
        </el-table>
        <template #footer><CcButton @click="errorOpen = false">关闭</CcButton></template>
      </CcModal>
    </div>

    <div v-else class="cc-card cc-empty">
      <p>当前没有正在进行的扫描。</p>
      <CcButton type="primary" @click="back">去清理页</CcButton>
    </div>
  </div>
</template>

<style scoped>
.scan-running,
.scan-result {
  max-width: 980px;
}

.scan-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.scan-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
}

.scan-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--cc-border);
  border-top-color: var(--cc-primary);
  border-radius: 50%; corner-shape: round;
  animation: scan-spin 0.8s linear infinite;
}

@keyframes scan-spin {
  to { transform: rotate(360deg); }
}

.scan-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  margin-top: 18px;
}

.scan-stats > div {
  padding: 12px;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius);
  background: var(--cc-panel-solid);
}

.scan-stats span {
  display: block;
  font-size: 12px;
  color: var(--cc-text-faint);
}

.scan-stats b {
  display: block;
  margin-top: 6px;
  font-size: 19px;
  font-weight: 500;
}

.has-error {
  color: var(--cc-danger);
}

.scan-denied {
  color: var(--cc-text-faint);
}

.scan-alert {
  margin-top: 14px;
}

.scan-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}

.scan-error-table {
  table-layout: fixed;
}

:deep(.scan-error-dialog .el-dialog__body) {
  max-height: 62vh;
  overflow-y: auto;
}

@media (max-height: 720px) {
  :deep(.scan-error-dialog .el-dialog__body) {
    max-height: 55vh;
  }
}

.scan-error-ellipsis {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scan-error-expand {
  padding: 8px 16px;
  background: var(--cc-hover-bg);
  word-break: break-all;
}

.scan-error-expand p {
  margin: 4px 0;
  line-height: 1.6;
}

.scan-current {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: var(--cc-radius-sm);
  background: var(--cc-hover-bg);
  overflow: hidden;
}

.scan-current code {
  word-break: break-all;
}

.scan-tip {
  margin-top: 14px;
}

@media (max-width: 900px) {
  .scan-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

</style>


<style scoped>
/* 扫描状态卡片适配短窗口与窄屏，操作按钮允许自然换行 */
.scan-head { flex-wrap: wrap; }
.scan-stats > div { min-width: 0; }
.scan-stats b { overflow-wrap: anywhere; }
@media (max-width: 560px) {
  .scan-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .scan-actions { align-items: stretch; }
  .scan-actions :deep(.el-button) { margin-left: 0; }
  .scan-result, .scan-running { width: 100%; }
}

.scan-coverage-roots { margin-top: 12px; }
.scan-coverage-root { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; padding: 7px 0; border-bottom: 0.5px solid var(--cc-border); font-size: 12px; }
.scan-coverage-root code { min-width: 0; overflow-wrap: anywhere; }
.scan-coverage-root span { grid-column: 1 / -1; color: var(--cc-muted); }
</style>
