<script setup lang="ts">
import CcButton from './components/ui/CcButton.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { state, init, quitApp, refreshAppInfo } from './api/store.ts'
import AppIcon from './components/icons/AppIcon.vue'
import IconSprite from './components/icons/IconSprite.vue'
import { formatBytes } from '@cordclean/shared'
import SidebarNav from './components/SidebarNav.vue'
import PluginPageView from './views/PluginPageView.vue'
import { parsePluginPageRoute, pluginPageRoute, pluginPageTitle } from './plugin-nav.ts'
import { resolveCoreShellView } from './shell/core-shell.ts'
import PluginStatusItems from './components/PluginStatusItems.vue'
import { quitConfirmationCopy } from './quit-confirmation.ts'
import {
  NAV_STORAGE_KEYS,
  activeAreaId,
  initialPage,
  pageHash,
  pageTitle,
  resolvePage,
  type PageId,
} from './navigation.ts'

// 视图解析也来自 core-shell 贡献（不再在 App.vue 维护静态 views 表）。
const current = computed(() =>
  parsePluginPageRoute(state.page)
    ? PluginPageView
    : resolveCoreShellView(state.page) ?? resolveCoreShellView('overview')!,
)

/* ------------------------------------------------------------------ */
/* 路由：hash 深链接 + 浏览器前进/后退 + 上次停留页 + 标题               */
/* ------------------------------------------------------------------ */

function readLastPage(): string | null {
  try {
    return localStorage.getItem(NAV_STORAGE_KEYS.lastPage)
  } catch {
    return null
  }
}

const initialPluginRoute = parsePluginPageRoute(location.hash)
state.page = initialPluginRoute
  ? pluginPageRoute(initialPluginRoute.pluginId, initialPluginRoute.pageId)
  : initialPage(location.hash, {
      scanning: state.scanning,
      cleaning: state.cleaning,
      lastPage: readLastPage(),
    })

function navigate(target: PageId | string): void {
  const pluginRoute = parsePluginPageRoute(target)
  if (pluginRoute) {
    state.page = pluginPageRoute(pluginRoute.pluginId, pluginRoute.pageId)
    return
  }
  state.page = resolvePage(target, { scanning: state.scanning, cleaning: state.cleaning })
}

function onHashChange(): void {
  const pluginRoute = parsePluginPageRoute(location.hash)
  const next = pluginRoute
    ? pluginPageRoute(pluginRoute.pluginId, pluginRoute.pageId)
    : initialPage(location.hash, { scanning: state.scanning, cleaning: state.cleaning })
  if (next !== state.page) state.page = next
}

watch(
  () => state.page,
  (page) => {
    const pluginRoute = parsePluginPageRoute(page)
    const hash = pluginRoute ? '#' + pluginPageRoute(pluginRoute.pluginId, pluginRoute.pageId) : pageHash(page)
    if (location.hash !== hash) location.hash = hash
    document.title = `CordClean · ${pluginRoute ? pluginPageTitle(page, state.plugins, state.uiEntries) : pageTitle(page)}`
    try {
      // 只记稳定区：刷新后回到「清理页」而不是某个瞬态进度页/插件页面也合理
      localStorage.setItem(NAV_STORAGE_KEYS.lastPage, pluginRoute ? 'overview' : activeAreaId(page))
    } catch {
      /* 存储不可用不影响导航 */
    }
    // 换区域时回到内容顶部，避免长页面残留滚动位置（不规则使用下的常见困惑）
    const content = document.querySelector<HTMLElement>('.content')
    if (content) content.scrollTop = 0
  },
  { immediate: true },
)

// 插件列表/页面贡献异步加载完成后，补一次 document.title（首次直接深链接到插件页面时使用）
watch(
  () => [state.plugins, state.uiEntries] as const,
  () => {
    if (parsePluginPageRoute(state.page)) {
      document.title = `CordClean · ${pluginPageTitle(state.page, state.plugins, state.uiEntries)}`
    }
  },
)

// 顶栏运行时信息：来自 app/info，不在前端硬编码
const platformText = computed(() => {
  const app = state.app
  if (!app) return '检测中…'
  return app.platformLabel ?? (app.platform === 'win32' ? 'Windows' : app.platform)
})
const platformTitle = computed(() => {
  const app = state.app
  if (!app) return ''
  return [app.osVersion, app.osRelease, app.arch].filter(Boolean).join(' · ')
})
const nodeText = computed(() => {
  const app = state.app
  if (!app) return 'Node 检测中…'
  if (app.systemNode) return `Node ${app.systemNode}（系统）`
  return `Node ${app.node}${app.nodeRuntime === 'electron' ? '（内置）' : ''}`
})
const nodeTitle = computed(() => {
  const app = state.app
  if (!app) return ''
  const runtime = app.nodeRuntime === 'electron' ? 'Electron 内置 Node' : '当前 Node 进程'
  const lines = [`应用运行时：${runtime} ${app.node}`]
  if (app.systemNode) lines.push(`系统 PATH Node：${app.systemNode}`)
  if (app.electron) lines.push(`Electron ${app.electron}`)
  return lines.join('\n')
})
const elevationTitle = computed(() => {
  const app = state.app
  if (!app) return ''
  const at = app.elevatedCheckedAt ? new Date(app.elevatedCheckedAt).toLocaleTimeString() : '启动时'
  return `Windows Mandatory Label 检测（${at}）：${app.elevated ? 'High/System 完整性' : 'Medium/未提升'}`
})
const shellText = computed(() => {
  if (state.app?.shell) return state.app.shell === 'desktop' ? '桌面外壳' : '浏览器外壳'
  return state.transport?.kind === 'electron' ? '桌面外壳' : '浏览器外壳'
})
const shellTitle = computed(() => {
  if (state.app?.shell === 'desktop' || state.transport?.kind === 'electron') {
    return `Electron ${state.app?.electron ?? ''} · IPC`.trim()
  }
  return 'HTTP + WebSocket'
})

// 主题：默认亮色，手动切换并记忆（index.html 已做首屏防闪）
type Theme = 'light' | 'dark'
const theme = ref<Theme>('light')
try {
  if (localStorage.getItem('cordclean.theme') === 'dark') theme.value = 'dark'
} catch {}
function applyTheme(value: Theme) {
  document.documentElement.classList.toggle('dark', value === 'dark')
  try {
    localStorage.setItem('cordclean.theme', value)
  } catch {}
}
watch(theme, applyTheme)
onMounted(() => applyTheme(theme.value))
function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
}

const bootError = ref<string>()
const loading = ref(true)

async function bootstrap() {
  loading.value = true
  bootError.value = undefined
  try {
    await init()
  } catch (error) {
    bootError.value = error instanceof Error ? error.message : String(error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  window.addEventListener('hashchange', onHashChange)
  bootstrap()
  // 切回窗口时重新检查一次真实运行时信息（Node/OS/权限/外壳）
  window.addEventListener('focus', () => void refreshAppInfo().catch(() => {}))
})

async function quitCordClean() {
  const copy = quitConfirmationCopy({ scanning: state.scanning, cleaning: state.cleaning })
  try {
    await ElMessageBox.confirm(copy.message, copy.title, {
      type: copy.type,
      confirmButtonText: copy.confirmButtonText,
      cancelButtonText: copy.cancelButtonText,
      distinguishCancelAndClose: true,
    })
  } catch {
    return
  }
  try {
    await quitApp()
    ElMessage.success('CordClean 已退出，可以关闭此页面')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error))
  }
}
</script>

<template>
  <div class="shell">
    <IconSprite />
    <a class="skip-link" href="#cc-main">跳到主内容</a>

    <SidebarNav :page="state.page" @navigate="navigate" />

    <main id="cc-main" class="main" tabindex="-1">
      <header class="topbar">
        <div class="topbar-left">
          <span class="cc-pill runtime-pill" :title="platformTitle" @click="refreshAppInfo">{{ platformText }}</span>
          <span class="cc-pill runtime-pill" :class="{ 'status-active': state.app?.elevated }" :title="elevationTitle" @click="refreshAppInfo">
            {{ state.app?.elevated ? '管理员权限' : '普通用户' }}
          </span>
          <span class="cc-pill runtime-pill" :title="nodeTitle" @click="refreshAppInfo">{{ nodeText }}</span>
          <span class="cc-pill runtime-pill" :title="shellTitle" @click="refreshAppInfo">{{ shellText }}</span>
          <button type="button" v-if="state.cleaning" class="cleaning-back" aria-label="查看实时清理进度" title="查看实时清理进度" @click="navigate('cleaning')">
            <AppIcon name="broom" :size="14" /> 清理中 · 查看进度
          </button>
          <button v-else-if="state.scanning" class="cleaning-back" type="button" aria-label="查看实时扫描进度" title="查看实时扫描进度" @click="navigate('scanning')">
            <AppIcon name="scan" :size="14" /> 扫描中 · 查看进度
          </button>
          <PluginStatusItems />
        </div>
        <div class="topbar-right">
          <span class="cc-faint" v-if="state.app">启动耗时 {{ state.app.bootMs }} ms</span>
          <span class="cc-faint">累计释放 {{ formatBytes(state.totals.freedBytes) }}</span>
          <button type="button" class="quit-btn" title="退出 CordClean" aria-label="退出 CordClean" @click="quitCordClean"><AppIcon name="power" :size="16" /></button>
          <button class="theme-toggle" type="button" :title="theme === 'dark' ? '切换到亮色' : '切换到暗色'" :aria-label="theme === 'dark' ? '切换到亮色' : '切换到暗色'" :aria-pressed="theme === 'dark'" @click="toggleTheme">
            <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" />
          </button>
        </div>
      </header>

      <div class="content">
        <div v-if="loading" class="center-box">
          <el-progress type="circle" :percentage="100" :status="'success'" :width="72" :show-text="false" />
          <p class="cc-muted">正在连接 CordClean 内核…</p>
        </div>

        <div v-else-if="bootError" class="center-box">
          <h2>无法连接内核</h2>
          <p class="cc-muted">{{ bootError }}</p>
          <CcButton type="primary" @click="bootstrap">重试</CcButton>
        </div>

        <KeepAlive v-else include="AiView">
          <component :is="current" />
        </KeepAlive>
      </div>
    </main>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  height: 100%;
  min-height: 100vh;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  outline: none;
}

.skip-link {
  position: fixed;
  top: -48px;
  left: 16px;
  z-index: 100;
  padding: 8px 14px;
  border-radius: var(--cc-radius-sm);
  background: var(--cc-primary-fill);
  color: var(--cc-on-primary);
  font-size: 13px;
  text-decoration: none;
  transition: top 0.16s ease;
}
.skip-link:focus {
  top: 10px;
}

.topbar {
  height: 56px;
  flex: 0 0 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 26px;
  border-bottom: 0.5px solid var(--cc-border);
  background: var(--cc-topbar-bg);
  backdrop-filter: blur(20px) saturate(140%);
}

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.runtime-pill {
  cursor: help;
}

.cleaning-back {
  padding: 6px 10px;
  border: 1px solid var(--cc-primary);
  border-radius: 999px;
  corner-shape: round;
  background: var(--cc-primary-soft);
  color: var(--cc-primary);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.cleaning-back:hover {
  background: var(--cc-primary-soft);
  color: var(--cc-primary);
}

.content {
  flex: 1;
  overflow: auto;
  padding: 24px 28px 40px;
}

.center-box {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}


@media (max-width: 1100px) {
  .topbar { padding-inline: 16px; }
  .topbar-left, .topbar-right { gap: 6px; }
  .content { padding: 20px 18px 32px; }
}

@media (max-width: 820px) {
  .topbar {
    height: auto;
    min-height: 56px;
    flex: 0 0 auto;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 14px;
  }
  .topbar-left { flex: 1 1 100%; flex-wrap: wrap; min-width: 0; }
  .topbar-right { margin-left: auto; flex-wrap: wrap; }
  .content { padding: 16px 14px 28px; }
  .runtime-pill { max-width: 100%; }
}

@media (max-width: 560px) {
  .topbar { padding: 9px 10px; }
  .content { padding: 12px 10px 24px; }
  .topbar-right .cc-faint { font-size: 10px; }
  .cleaning-back { padding: 5px 8px; }
}

</style>


<style scoped>
/* 第十三轮：运行时状态栏在中等窗口下分层换行，避免挤压主操作区 */
@media (max-width: 1100px) {
  .topbar {
    height: auto;
    min-height: 56px;
    flex: 0 0 auto;
    flex-wrap: wrap;
    row-gap: 8px;
    padding-block: 9px;
  }
  .topbar-left { flex: 1 1 100%; flex-wrap: wrap; min-width: 0; }
  .topbar-right { margin-left: auto; flex-wrap: wrap; }
  .runtime-pill { max-width: min(100%, 260px); overflow: hidden; text-overflow: ellipsis; }
}
@media (max-width: 560px) {
  .topbar-left { gap: 5px; }
  .topbar-right { width: 100%; justify-content: flex-end; }
  .topbar-right .cc-faint { max-width: 42%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
}
</style>
