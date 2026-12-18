<script setup lang="ts">
/**
 * 工坊项目工作区（IDE 化）：
 * 把生成/编辑中的插件包持久化为可重复打开、测试、安全检查与安装的项目。
 *
 * 三栏结构：项目列表 → 文件树 + 编辑器 → 运行/安全/安装报告。
 * 所有文件读写均通过宿主 RPC `ai/workshop/workspaces/*`，界面不直接接触磁盘。
 */
defineOptions({ name: 'AiWorkshopWorkspacePanel' })

import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { AiPluginDraft, PluginManifest, WorkshopWorkspace, WorkshopWorkspaceSummary } from '@cordclean/shared'
import {
  createWorkshopWorkspace,
  deleteWorkshopWorkspace,
  getWorkshopWorkspace,
  installWorkshopWorkspace,
  listWorkshopWorkspaces,
  saveWorkshopWorkspace,
  securityCheckWorkshopWorkspace,
  testWorkshopWorkspace,
} from '../api/store.ts'

const props = defineProps<{ currentDraft?: AiPluginDraft | null }>()

const loading = ref(false)
const busy = ref(false)
const workspaces = ref<WorkshopWorkspaceSummary[]>([])
const activeId = ref('')
const workspace = ref<WorkshopWorkspace | null>(null)
const activePath = ref('')
const editorContent = ref('')
const dirty = ref(false)
const manifestText = ref('{}')
const manifestDirty = ref(false)

const activeFile = computed(() => workspace.value?.files.find((file) => file.path === activePath.value) ?? null)
const activeSummary = computed(() => workspaces.value.find((item) => item.id === activeId.value) ?? null)
const canSave = computed(() => dirty.value || manifestDirty.value)

async function refreshList(): Promise<void> {
  loading.value = true
  try {
    workspaces.value = await listWorkshopWorkspaces()
  } catch (error) {
    ElMessage.error(`读取工作区列表失败：${errorText(error)}`)
  } finally {
    loading.value = false
  }
}

async function openWorkspace(id: string): Promise<void> {
  if (dirty.value || manifestDirty.value) {
    if (activeId.value) await saveCurrent(false)
  }
  activeId.value = id
  if (!id) {
    workspace.value = null
    return
  }
  try {
    const next = await getWorkshopWorkspace(id)
    workspace.value = next ?? null
    activePath.value = next?.files[0]?.path ?? ''
    editorContent.value = next?.files[0]?.content ?? ''
    manifestText.value = JSON.stringify(next?.manifest ?? {}, null, 2)
    dirty.value = false
    manifestDirty.value = false
  } catch (error) {
    ElMessage.error(`打开工作区失败：${errorText(error)}`)
    workspace.value = null
  }
}

function selectFile(path: string): void {
  if (dirty.value) syncEditorToWorkspace()
  activePath.value = path
  editorContent.value = workspace.value?.files.find((file) => file.path === path)?.content ?? ''
  dirty.value = false
}

function syncEditorToWorkspace(): void {
  if (!workspace.value || !activePath.value) return
  const file = workspace.value.files.find((item) => item.path === activePath.value)
  if (file) file.content = editorContent.value
}

function onEditorInput(): void {
  dirty.value = true
  syncEditorToWorkspace()
}

async function createFromDraft(): Promise<void> {
  const draft = props.currentDraft
  if (!draft) {
    ElMessage.warning('当前没有可保存的工坊草稿')
    return
  }
  busy.value = true
  try {
    const manifest = (draft.manifest ?? {}) as PluginManifest
    const entry = manifest.entry ?? 'index.mjs'
    const files = draft.files?.length
      ? draft.files.map((file) => ({ path: file.path, content: file.content }))
      : [{ path: entry, content: draft.code }]
    if (!files.some((file) => file.path === entry)) files.unshift({ path: entry, content: draft.code })
    const created = await createWorkshopWorkspace({
      name: draft.name || '未命名项目',
      requirement: draft.description ?? '',
      manifest,
      files,
    })
    ElMessage.success('已保存当前草稿为项目工作区')
    await refreshList()
    await openWorkspace(created.id)
  } catch (error) {
    ElMessage.error(`保存到工作区失败：${errorText(error)}`)
  } finally {
    busy.value = false
  }
}

async function createBlank(): Promise<void> {
  const name = `项目-${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`
  busy.value = true
  try {
    const created = await createWorkshopWorkspace({ name, requirement: '', manifest: { id: name, name, version: '0.1.0', kind: 'cleaner', entry: 'index.mjs' }, files: [{ path: 'index.mjs', content: '' }] })
    await refreshList()
    await openWorkspace(created.id)
  } catch (error) {
    ElMessage.error(`新建项目失败：${errorText(error)}`)
  } finally {
    busy.value = false
  }
}

async function saveCurrent(showToast = true): Promise<boolean> {
  if (!workspace.value) return false
  let manifest: PluginManifest | null = workspace.value.manifest ?? null
  if (manifestDirty.value) {
    try {
      manifest = JSON.parse(manifestText.value) as PluginManifest
    } catch (error) {
      ElMessage.error(`清单 JSON 解析失败：${errorText(error)}`)
      return false
    }
  }
  syncEditorToWorkspace()
  busy.value = true
  try {
    const saved = await saveWorkshopWorkspace(workspace.value.id, {
      requirement: workspace.value.requirement ?? '',
      manifest,
      files: workspace.value.files.map((file) => ({ path: file.path, content: file.content })),
    })
    workspace.value = saved
    dirty.value = false
    manifestDirty.value = false
    manifestText.value = JSON.stringify(saved.manifest ?? {}, null, 2)
    await refreshList()
    if (showToast) ElMessage.success('工作区已保存')
    return true
  } catch (error) {
    ElMessage.error(`保存失败：${errorText(error)}`)
    return false
  } finally {
    busy.value = false
  }
}

async function runTest(): Promise<void> {
  if (!workspace.value) return
  if (!(await saveCurrent(false))) return
  busy.value = true
  try {
    workspace.value = await testWorkshopWorkspace(workspace.value.id)
    ElMessage[workspace.value.lastTest?.ok ? 'success' : 'warning'](workspace.value.lastTest?.ok ? '插件运行时测试通过' : '插件运行时测试未通过')
  } catch (error) {
    ElMessage.error(`运行时测试失败：${errorText(error)}`)
  } finally {
    busy.value = false
  }
}

async function runSecurity(): Promise<void> {
  if (!workspace.value) return
  if (!(await saveCurrent(false))) return
  busy.value = true
  try {
    workspace.value = await securityCheckWorkshopWorkspace(workspace.value.id)
    ElMessage[workspace.value.lastSecurity?.ok ? 'success' : 'warning'](workspace.value.lastSecurity?.ok ? '安全与契约检查通过' : '安全与契约检查未通过')
  } catch (error) {
    ElMessage.error(`安全检查失败：${errorText(error)}`)
  } finally {
    busy.value = false
  }
}

async function installWorkspace(): Promise<void> {
  if (!workspace.value) return
  try {
    await ElMessageBox.confirm(
      `将安装并启用工作区「${workspace.value.name}」。插件会以宿主权限运行，请确认已审阅文件与权限清单。`,
      '安装工作区插件',
      { type: 'warning', confirmButtonText: '安装并启用', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  busy.value = true
  try {
    if (!(await saveCurrent(false))) return
    const result = await installWorkshopWorkspace(workspace.value.id, true)
    ElMessage.success(`已安装 ${result.id}`)
    await openWorkspace(workspace.value.id)
    await refreshList()
  } catch (error) {
    ElMessage.error(`安装失败：${errorText(error)}`)
  } finally {
    busy.value = false
  }
}

async function removeWorkspace(): Promise<void> {
  if (!workspace.value) return
  try {
    await ElMessageBox.confirm(`删除工作区「${workspace.value.name}」及其本地文件？`, '删除工作区', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch {
    return
  }
  busy.value = true
  try {
    const id = workspace.value.id
    await deleteWorkshopWorkspace(id)
    ElMessage.success('工作区已删除')
    activeId.value = ''
    workspace.value = null
    await refreshList()
  } catch (error) {
    ElMessage.error(`删除失败：${errorText(error)}`)
  } finally {
    busy.value = false
  }
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function formatTime(ts?: number): string {
  return ts ? new Date(ts).toLocaleString('zh-CN', { hour12: false }) : '—'
}

watch(manifestText, () => {
  if (workspace.value) manifestDirty.value = true
})

onMounted(() => {
  void refreshList()
})
</script>

<template>
  <section class="ws-panel cc-card">
    <div class="ws-head">
      <div>
        <h3 class="cc-card-title">项目工作区（IDE）</h3>
        <p class="cc-hint">持久化保存插件项目，支持多文件编辑、真实运行时测试、安全与契约检查、一键安装。</p>
      </div>
      <div class="ws-head-actions">
        <el-button size="small" :disabled="!currentDraft || busy" @click="createFromDraft">当前草稿另存为项目</el-button>
        <el-button size="small" :disabled="busy" @click="createBlank">新建空白项目</el-button>
        <el-button size="small" :loading="loading" @click="refreshList">刷新</el-button>
      </div>
    </div>

    <div class="ws-grid">
      <aside class="ws-col ws-list">
        <div class="ws-col-title">项目（{{ workspaces.length }}）</div>
        <button
          v-for="item in workspaces"
          :key="item.id"
          type="button"
          class="ws-item"
          :class="{ active: item.id === activeId }"
          @click="openWorkspace(item.id)"
        >
          <span class="ws-item-name">{{ item.name }}</span>
          <span class="ws-item-meta">{{ item.fileCount }} 文件 · {{ formatTime(item.updatedAt) }}</span>
          <span v-if="item.lastTest" class="ws-tag" :class="item.lastTest.ok ? 'ok' : 'bad'">测试{{ item.lastTest.ok ? '通过' : '失败' }}</span>
        </button>
        <p v-if="!workspaces.length && !loading" class="cc-faint ws-empty">还没有工作区，可从当前草稿另存或新建空白项目。</p>
      </aside>

      <div class="ws-col ws-editor">
        <template v-if="workspace">
          <div class="ws-project-head">
            <input v-model="workspace.name" class="ws-name-input" :disabled="busy" aria-label="项目名称" @input="dirty = true">
            <span class="cc-faint">{{ workspace.id }}</span>
          </div>
          <div class="ws-editor-body">
            <div class="ws-files">
              <div class="ws-col-title">文件</div>
              <button
                v-for="file in workspace.files"
                :key="file.path"
                type="button"
                class="ws-file"
                :class="{ active: file.path === activePath }"
                @click="selectFile(file.path)"
              >
                {{ file.path }}
              </button>
              <div class="ws-col-title" style="margin-top: 10px">需求</div>
              <textarea v-model="workspace.requirement" class="ws-textarea ws-req" rows="4" :disabled="busy" placeholder="项目需求说明…" @input="dirty = true" />
            </div>
            <div class="ws-code">
              <div class="ws-code-bar">
                <span v-if="activeFile" class="ws-path">{{ activeFile.path }}<b v-if="dirty"> *</b></span>
                <span v-else class="cc-faint">选择左侧文件开始编辑</span>
              </div>
              <textarea
                v-if="activeFile"
                v-model="editorContent"
                class="ws-textarea ws-code-area"
                spellcheck="false"
                :disabled="busy"
                @input="onEditorInput"
              />
              <label class="ws-manifest-label">plugin.json 清单（可编辑）
                <textarea v-model="manifestText" class="ws-textarea ws-manifest" rows="8" spellcheck="false" :disabled="busy" />
              </label>
            </div>
          </div>
          <div class="ws-actions">
            <el-button type="primary" size="small" :loading="busy" :disabled="!canSave" @click="saveCurrent()">保存</el-button>
            <el-button size="small" :loading="busy" @click="runTest">运行插件测试</el-button>
            <el-button size="small" :loading="busy" @click="runSecurity">安全与契约检查</el-button>
            <el-button size="small" type="success" :loading="busy" @click="installWorkspace">安装并启用</el-button>
            <el-button size="small" type="danger" plain :loading="busy" @click="removeWorkspace">删除项目</el-button>
          </div>
        </template>
        <div v-else class="ws-empty-editor">
          <p>从左侧选择项目，或把上方工坊草稿另存为项目工作区。</p>
          <p v-if="activeSummary" class="cc-faint">当前：{{ activeSummary.name }}</p>
        </div>
      </div>

      <aside class="ws-col ws-report">
        <div class="ws-col-title">运行与检查报告</div>
        <template v-if="workspace">
          <div class="ws-report-block">
            <b>运行时测试</b>
            <template v-if="workspace.lastTest">
              <p :class="workspace.lastTest.ok ? 'ok-text' : 'bad-text'">
                {{ workspace.lastTest.ok ? '通过' : '未通过' }} · {{ formatTime(workspace.lastTest.at) }}
              </p>
              <p v-if="workspace.lastTest.skipped" class="cc-faint">{{ workspace.lastTest.skipped }}</p>
              <p v-for="(err, idx) in workspace.lastTest.errors" :key="`te-${idx}`" class="bad-text">✗ {{ err }}</p>
              <p v-for="(v, idx) in workspace.lastTest.violations" :key="`tv-${idx}`" class="bad-text">越界：{{ v }}</p>
              <p v-for="task in workspace.lastTest.tasks" :key="task.taskId" class="cc-faint">
                任务 {{ task.taskId }}：{{ task.drafts }} 项 / {{ task.bytes }} 字节 / 错误 {{ task.errors }} / {{ task.elapsedMs }}ms
              </p>
            </template>
            <p v-else class="cc-faint">尚未运行。</p>
          </div>
          <div class="ws-report-block">
            <b>安全与契约</b>
            <template v-if="workspace.lastSecurity">
              <p :class="workspace.lastSecurity.ok ? 'ok-text' : 'bad-text'">
                {{ workspace.lastSecurity.ok ? '通过' : '未通过' }} · {{ formatTime(workspace.lastSecurity.at) }}
              </p>
              <p v-for="(err, idx) in workspace.lastSecurity.errors" :key="`se-${idx}`" class="bad-text">✗ {{ err.code }}：{{ err.path || err.message }}</p>
            </template>
            <p v-else class="cc-faint">尚未检查。</p>
          </div>
          <div class="ws-report-block">
            <b>安装记录</b>
            <p v-if="!workspace.installHistory.length" class="cc-faint">暂无安装记录。</p>
            <p v-for="(rec, idx) in workspace.installHistory" :key="`ih-${idx}`" class="cc-faint">
              {{ formatTime(rec.at) }} · {{ rec.action === 'install' ? '安装' : '卸载' }} {{ rec.pluginId }}{{ rec.version ? `@${rec.version}` : '' }}
            </p>
          </div>
        </template>
        <p v-else class="cc-faint">选择项目后查看报告。</p>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.ws-panel { margin-top: 16px; }
.ws-head { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.ws-head-actions { display: flex; gap: 6px; flex-wrap: wrap; align-items: flex-start; }
.ws-grid { display: grid; grid-template-columns: 220px minmax(0, 1fr) 280px; gap: 12px; min-height: 360px; }
.ws-col { border: 1px solid var(--cc-border); border-radius: 10px; padding: 10px; min-width: 0; background: var(--cc-panel-2, rgba(0, 0, 0, 0.015)); overflow: auto; }
.ws-col-title { font-size: 12px; font-weight: 600; color: var(--cc-text-dim); margin-bottom: 6px; }
.ws-item { display: flex; flex-direction: column; gap: 3px; width: 100%; text-align: left; padding: 8px; border-radius: 8px; border: 1px solid transparent; background: transparent; cursor: pointer; color: var(--cc-text); }
.ws-item:hover { background: var(--cc-hover, rgba(79, 124, 255, 0.06)); }
.ws-item.active { border-color: var(--cc-accent, #4f7cff); background: var(--cc-panel, #fff); }
.ws-item-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ws-item-meta { font-size: 11px; color: var(--cc-text-faint); }
.ws-tag { font-size: 10.5px; width: fit-content; padding: 1px 5px; border-radius: 4px; }
.ws-tag.ok { background: rgba(31, 157, 85, 0.14); color: #1f9d55; }
.ws-tag.bad { background: rgba(220, 38, 38, 0.12); color: #dc2626; }
.ws-empty { font-size: 12px; }
.ws-project-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.ws-name-input { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; padding: 6px 8px; border: 1px solid var(--cc-border); border-radius: 7px; background: var(--cc-panel, #fff); color: var(--cc-text); }
.ws-editor-body { display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 10px; }
.ws-files { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ws-file { text-align: left; padding: 5px 7px; border-radius: 6px; border: 1px solid transparent; background: transparent; cursor: pointer; font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--cc-text-dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ws-file.active { border-color: var(--cc-accent, #4f7cff); color: var(--cc-text); background: var(--cc-panel, #fff); }
.ws-code { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ws-code-bar { display: flex; justify-content: space-between; font-size: 12px; }
.ws-path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.ws-textarea { width: 100%; box-sizing: border-box; border: 1px solid var(--cc-border); border-radius: 7px; padding: 8px; font-size: 12px; line-height: 1.55; background: var(--cc-panel, #fff); color: var(--cc-text); resize: vertical; }
.ws-code-area { min-height: 220px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.ws-manifest { margin-top: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.ws-manifest-label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--cc-text-dim); }
.ws-req { margin-top: 4px; }
.ws-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
.ws-empty-editor { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 300px; color: var(--cc-text-dim); font-size: 13px; text-align: center; }
.ws-report-block { padding: 8px 0; border-bottom: 1px dashed var(--cc-border); font-size: 12px; }
.ws-report-block b { display: block; margin-bottom: 4px; }
.ws-report-block p { margin: 3px 0; word-break: break-word; }
.ok-text { color: var(--cc-success, #1f9d55); }
.bad-text { color: #dc2626; }
@media (max-width: 1080px) {
  .ws-grid { grid-template-columns: 1fr; }
  .ws-editor-body { grid-template-columns: 1fr; }
}
</style>