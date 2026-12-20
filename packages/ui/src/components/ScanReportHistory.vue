<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { formatBytes, formatTime } from '@cordclean/shared'
import { state } from '../api/store.ts'
import { appendScanSnapshot, compareScanSnapshots, createScanSnapshot, parseScanSnapshots, SCAN_SNAPSHOT_STORAGE_KEY, type ScanReportSnapshot } from '../views/scan-report-snapshots.ts'

const snapshots = ref<ScanReportSnapshot[]>([])
const storageAvailable = ref(true)
const latest = computed(() => snapshots.value[0])
const previous = computed(() => snapshots.value[1])
const diff = computed(() => latest.value && previous.value ? compareScanSnapshots(latest.value, previous.value) : undefined)

function load(): void {
  try { snapshots.value = parseScanSnapshots(window.localStorage.getItem(SCAN_SNAPSHOT_STORAGE_KEY)) }
  catch { storageAvailable.value = false }
}
function save(report: NonNullable<typeof state.scan>): void {
  const snapshot = createScanSnapshot(report)
  if (!snapshot) return
  const next = appendScanSnapshot(snapshots.value, snapshot)
  if (next === snapshots.value) return
  snapshots.value = next
  try { window.localStorage.setItem(SCAN_SNAPSHOT_STORAGE_KEY, JSON.stringify(next)) }
  catch { storageAvailable.value = false }
}
function clearSnapshots(): void {
  snapshots.value = []
  try { window.localStorage.removeItem(SCAN_SNAPSHOT_STORAGE_KEY) }
  catch { storageAvailable.value = false }
}

onMounted(() => {
  load()
  if (state.scan) save(state.scan)
})
watch(() => state.scan?.scanId, () => { if (state.scan) save(state.scan) })
</script>

<template>
  <section class="cc-card scan-report-history" aria-labelledby="scan-report-history-title">
    <div class="cc-card-title">
      <div>
        <h3 id="scan-report-history-title">扫描报告与历史对比</h3>
        <p class="cc-muted">自动保留最近 10 次扫描摘要，仅用于回顾和比较，不会恢复旧扫描的删除授权。</p>
      </div>
      <CcButton v-if="snapshots.length" size="small" text type="danger" @click="clearSnapshots">清除本机报告</CcButton>
    </div>
    <el-alert v-if="!storageAvailable" type="warning" :closable="false" show-icon title="浏览器本地存储不可用，无法持久保存扫描摘要。" />
    <template v-if="latest">
      <div class="scan-report-current">
        <span><b>最近扫描</b>{{ formatTime(latest.startedAt) }}</span>
        <span>{{ latest.stats.files }} 个文件 · {{ latest.stats.dirs }} 个目录</span>
        <span>{{ formatBytes(latest.stats.bytes) }}</span>
        <span>{{ latest.stats.errors }} 个错误</span>
      </div>
      <div v-if="diff" class="scan-report-diff">
        <div class="scan-report-diff-title">与上一次扫描对比 <el-tag v-if="!diff.comparable" type="warning" size="small">结果不完整，仅供参考</el-tag></div>
        <div class="scan-report-metrics">
          <span><b>{{ diff.added }}</b> 新发现</span>
          <span><b>{{ diff.removed }}</b> 本次未再出现</span>
          <span><b>{{ diff.unchanged }}</b> 仍然存在</span>
          <span><b>{{ formatBytes(diff.bytesDelta) }}</b> 占用变化</span>
        </div>
        <p class="cc-faint">比较基于扫描项目稳定 ID；插件规则、路径或项目 ID 变化可能影响匹配。扫描快照不代表当前文件仍存在。</p>
      </div>
      <el-table :data="snapshots" size="small" max-height="220" aria-label="本机扫描报告历史">
        <el-table-column label="扫描时间" min-width="150"><template #default="{ row }">{{ formatTime(row.startedAt) }}</template></el-table-column>
        <el-table-column label="项目" width="90" align="right"><template #default="{ row }">{{ row.items.length }}{{ row.itemSetTruncated ? '+' : '' }}</template></el-table-column>
        <el-table-column label="占用" width="110" align="right"><template #default="{ row }">{{ formatBytes(row.stats.bytes) }}</template></el-table-column>
        <el-table-column label="错误" width="70" align="right" prop="stats.errors" />
      </el-table>
    </template>
    <el-empty v-else description="完成一次扫描后，这里会自动保存本机扫描摘要。" :image-size="64" />
    <p class="cc-faint">隐私说明：报告只保存在当前应用本机存储中，不保存绝对路径、文件名或文件内容。清除报告不会影响清理历史、隔离区或当前扫描结果。</p>
  </section>
</template>

<style scoped>
.scan-report-history { margin-bottom: 16px; }
.scan-report-current, .scan-report-metrics { display: flex; flex-wrap: wrap; gap: 10px 22px; padding: 12px 0; }
.scan-report-current span, .scan-report-metrics span { color: var(--cc-text-dim); font-size: 13px; }
.scan-report-current b, .scan-report-metrics b { color: var(--cc-text); margin-right: 6px; }
.scan-report-diff { border-top: 0.5px solid var(--cc-border); border-bottom: 0.5px solid var(--cc-border); padding: 12px 0; margin-bottom: 12px; }
.scan-report-diff-title { display: flex; align-items: center; gap: 8px; font-weight: 500; }
</style>
