<script setup lang="ts">
import { computed, ref } from 'vue'
import SectionIcon from './SectionIcon.vue'
import { CATEGORIES, RISK_META, formatBytes, selectionState } from '@cordclean/shared'
import type { RiskLevel, TaskDescriptor } from '@cordclean/shared'

const props = defineProps<{
  tasks: readonly TaskDescriptor[]
  selectedIds: readonly string[]
  disabled: boolean
  itemsByTask: ReadonlyMap<string, { count: number; bytes: number }>
}>()

const emit = defineEmits<{
  'update:selectedIds': [ids: string[]]
  scan: []
  scanTask: [taskId: string]
}>()

const taskSearch = ref('')
const taskRiskFilter = ref<'all' | RiskLevel>('all')

const tasksByCategory = computed(() => {
  const query = taskSearch.value.trim().toLowerCase()
  const risk = taskRiskFilter.value
  const groups = new Map<string, TaskDescriptor[]>()
  for (const task of props.tasks) {
    if (risk !== 'all' && task.risk !== risk) continue
    if (query) {
      const haystack = `${task.name} ${task.description ?? ''} ${task.id}`.toLowerCase()
      if (!haystack.includes(query)) continue
    }
    const list = groups.get(task.category) ?? []
    list.push(task)
    groups.set(task.category, list)
  }
  return [...groups.entries()].map(([category, list]) => ({
    category,
    meta: CATEGORIES[category as keyof typeof CATEGORIES],
    tasks: list,
  }))
})

const filteredTaskCount = computed(() => tasksByCategory.value.reduce((sum, group) => sum + group.tasks.length, 0))
const selected = computed(() => new Set(props.selectedIds))

function updateSelected(ids: string[]): void {
  emit('update:selectedIds', ids)
}

function selectSafeTasks(): void {
  const safe = props.tasks.filter((task) => task.risk === 'safe' && task.defaultSelected).map((task) => task.id)
  updateSelected(safe.length ? safe : props.tasks.filter((task) => task.risk === 'safe').map((task) => task.id))
}

function selectAllTasks(): void {
  updateSelected(props.tasks.map((task) => task.id))
}

function invertTaskSelection(): void {
  const current = new Set(props.selectedIds)
  updateSelected(props.tasks.filter((task) => !current.has(task.id)).map((task) => task.id))
}

function categoryTaskState(tasks: TaskDescriptor[]) {
  return selectionState(tasks.map((task) => task.id), selected.value)
}

function toggleTaskCategory(tasks: TaskDescriptor[], value: boolean): void {
  const next = new Set(props.selectedIds)
  for (const task of tasks) {
    if (value) next.add(task.id)
    else next.delete(task.id)
  }
  updateSelected([...next])
}
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title">
      <h3><SectionIcon name="puzzle" /> 清理能力（{{ tasks.length }}）</h3>
      <div class="cc-actions">
        <span class="cc-faint">已选 {{ selectedIds.length }} 个任务</span>
        <el-button size="small" text @click="selectSafeTasks">全选安全任务</el-button>
        <el-button size="small" text @click="updateSelected([])">清空</el-button>
      </div>
    </div>
    <div class="task-tools">
      <el-input v-model="taskSearch" size="small" placeholder="搜索任务名 / 说明 / id" clearable style="width: 210px" />
      <el-select v-model="taskRiskFilter" size="small" style="width: 118px">
        <el-option label="全部风险" value="all" />
        <el-option label="安全" value="safe" />
        <el-option label="谨慎" value="caution" />
        <el-option label="高风险" value="risky" />
      </el-select>
      <span class="cc-faint">显示 {{ filteredTaskCount }} / {{ tasks.length }} 个任务</span>
      <el-button size="small" text :disabled="disabled" @click="selectAllTasks">全选任务</el-button>
      <el-button size="small" text :disabled="disabled" @click="invertTaskSelection">反选</el-button>
      <el-button size="small" type="primary" plain :disabled="!selectedIds.length || disabled" @click="$emit('scan')">
        扫描选中任务
      </el-button>
    </div>
    <p v-if="!tasksByCategory.length" class="cc-faint task-empty">没有匹配的任务，清空搜索条件试试。</p>
    <div class="task-scroll">
      <el-checkbox-group :model-value="selectedIds as string[]" class="task-groups" @update:model-value="updateSelected($event as string[])">
        <div v-for="group in tasksByCategory" :key="group.category" class="task-group">
          <div class="group-label">
            <span class="group-dot" :style="{ background: group.meta?.color }" />
            <el-checkbox
              :model-value="categoryTaskState(group.tasks) === 'all'"
              :indeterminate="categoryTaskState(group.tasks) === 'partial'"
              :disabled="disabled"
              @change="(value: any) => toggleTaskCategory(group.tasks, !!value)"
            />
            {{ group.meta?.name ?? group.category }}
          </div>
          <div class="task-grid">
            <div v-for="task in group.tasks" :key="task.id" class="task-card">
              <div class="task-head">
                <el-checkbox :value="task.id" :disabled="disabled" />
                <span class="task-icon">{{ task.icon ?? '🧹' }}</span>
                <div class="task-title">
                  <div class="task-name">{{ task.name }}</div>
                  <div class="task-desc">{{ task.description }}</div>
                </div>
              </div>
              <div class="task-foot">
                <span class="cc-pill" :class="`risk-${task.risk}`">{{ RISK_META[task.risk].name }}</span>
                <span v-if="itemsByTask.get(task.id)" class="task-result">
                  {{ itemsByTask.get(task.id)!.count }} 项 · {{ formatBytes(itemsByTask.get(task.id)!.bytes) }}
                </span>
                <button type="button" class="mini-btn" :disabled="disabled" @click.stop="$emit('scanTask', task.id)">单独扫描</button>
              </div>
            </div>
          </div>
        </div>
      </el-checkbox-group>
    </div>
  </div>
</template>

<style scoped>
.task-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 4px 0 10px; }
.task-scroll { max-height: 460px; overflow: auto; padding-right: 4px; }
.task-empty { margin: 8px 0 4px; }
.task-groups { display: block; }
.task-group + .task-group { margin-top: 16px; }
.group-label { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--cc-text-dim); margin-bottom: 8px; }
.group-dot { width: 7px; height: 7px; border-radius: 50%; }
.task-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; }
.task-card {
  border: 1px solid var(--cc-border); border-radius: 12px; padding: 12px 14px; background: var(--cc-bg-soft);
  display: flex; flex-direction: column; gap: 12px; transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.task-card:hover { border-color: var(--cc-primary); box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06); }
.task-head { display: flex; align-items: center; gap: 10px; }
.task-icon { width: 22px; text-align: center; font-size: 17px; line-height: 1; flex: 0 0 auto; }
.task-title { flex: 1; min-width: 0; }
.task-name { font-size: 14px; font-weight: 600; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.task-desc { font-size: 11.5px; color: var(--cc-text-faint); margin-top: 2px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.task-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; margin-top: auto; }
.task-result { color: var(--cc-success); font-size: 12px; }
.mini-btn { margin-left: auto; background: transparent; border: none; color: var(--cc-primary); font-size: 11.5px; cursor: pointer; padding: 0; }
.mini-btn:hover { text-decoration: underline; }
</style>