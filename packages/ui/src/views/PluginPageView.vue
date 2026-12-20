<script setup lang="ts">
import CcButton from '../components/ui/CcButton.vue'
/**
 * 插件页面宿主视图（v0.9.0）。
 *
 * 侧边栏的「插件页面」入口统一导航到这里，在主内容区打开：
 * - v2 插件包：manifest.client.mode=page → 通过 plugins/client-url 获取地址；
 * - 运行时 UI 贡献：contributes.pages[] iframe html → data URL。
 *
 * 安全边界：页面始终运行在 sandbox="allow-scripts" 的 iframe 内，不注入宿主 DOM；
 * 页面通过 cordclean/plugin-page postMessage 协议请求 resolve 数据。插件禁用/卸载后
 * 侧边栏入口自动消失；停留在该路由时展示可恢复的“页面不可用”提示。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '../components/icons/AppIcon.vue'
import { pluginClientUrl, resolvePluginUi, state } from '../api/store.ts'
import { buildPluginPageResponse, parsePluginPageRequest } from '../api/plugin-page-bridge.ts'
import { parsePluginPageRoute, pluginPageTitle } from '../plugin-nav.ts'

const frameRef = ref<HTMLIFrameElement>()
const packageUrl = ref('')
const loading = ref(false)
const loadError = ref('')

const route = computed(() => parsePluginPageRoute(state.page))
const plugin = computed(() => state.plugins.find((item) => item.id === route.value?.pluginId))
const runtimePage = computed(() => {
  const current = route.value
  if (!current?.pageId) return undefined
  return state.uiEntries
    .find((entry) => entry.pluginId === current.pluginId)
    ?.contributions.pages?.find((page) => page.id === current.pageId)
})
const title = computed(() => pluginPageTitle(state.page, state.plugins, state.uiEntries))
const runtimeHtmlSrc = computed(() => {
  const page = runtimePage.value
  return page?.mode === 'iframe' && page.html ? 'data:text/html;charset=utf-8,' + encodeURIComponent(page.html) : ''
})
const iframeSrc = computed(() => packageUrl.value || runtimeHtmlSrc.value)
const missingReason = computed(() => {
  const current = route.value
  if (!current) return '插件页面路由无效。'
  if (!plugin.value) return '插件不存在，可能已被卸载。'
  if (!plugin.value.enabled) return '插件已停用，重新启用后可从左侧「插件页面」再次打开。'
  if (current.pageId) {
    if (!runtimePage.value) return '插件页面不存在，可能已在插件更新后移除。'
    if (!runtimeHtmlSrc.value) return '该页面是声明式 UI 贡献，没有可嵌入的独立页面 HTML。'
    return ''
  }
  if (plugin.value.manifest?.client?.mode !== 'page') return '该插件没有声明 client.mode=page 独立页面。'
  return ''
})

async function loadPackagePage(): Promise<void> {
  packageUrl.value = ''
  loadError.value = ''
  const current = route.value
  if (!current || current.pageId) return
  if (!plugin.value?.enabled || plugin.value.manifest?.client?.mode !== 'page') return
  loading.value = true
  try {
    const info = await pluginClientUrl(current.pluginId)
    // 异步返回时用户可能已经切走，不能把旧页面地址覆盖到新路由。
    if (parsePluginPageRoute(state.page)?.pluginId === current.pluginId && !parsePluginPageRoute(state.page)?.pageId) {
      packageUrl.value = info.url
    }
  } catch (error) {
    if (parsePluginPageRoute(state.page)?.pluginId === current.pluginId) {
      loadError.value = error instanceof Error ? error.message : String(error)
    }
  } finally {
    loading.value = false
  }
}

watch(
  () => [state.page, plugin.value?.enabled, plugin.value?.manifest?.client?.mode] as const,
  () => { void loadPackagePage() },
  { immediate: true },
)

function onMessage(event: MessageEvent): void {
  const frame = frameRef.value
  const current = route.value
  if (!frame || !current || event.source !== frame.contentWindow) return
  const request = parsePluginPageRequest(event.data)
  if (!request) return
  void resolvePluginUi(current.pluginId, request.resolverId, request.params)
    .then((value) => {
      frame.contentWindow?.postMessage(buildPluginPageResponse(request, { ok: true, value }), '*')
    })
    .catch((error: unknown) => {
      frame.contentWindow?.postMessage(
        buildPluginPageResponse(request, {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        }),
        '*',
      )
    })
}

function backToPlugins(): void {
  state.page = 'plugins'
}

onMounted(() => window.addEventListener('message', onMessage))
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>

<template>
  <div class="plugin-page-view">
    <div class="cc-page-title">
      <div>
        <h1><AppIcon name="puzzle" /> {{ title }}</h1>
        <p>插件页面 · 独立 iframe 沙箱渲染；禁用或卸载插件后入口自动移除。</p>
      </div>
      <div class="cc-actions">
        <CcButton size="small" @click="backToPlugins">返回插件管理</CcButton>
      </div>
    </div>

    <div class="cc-card plugin-page-card">
      <div v-if="missingReason" class="plugin-page-empty">
        <p>{{ missingReason }}</p>
        <CcButton type="primary" plain @click="backToPlugins">返回插件管理</CcButton>
      </div>
      <div v-else-if="loadError && !iframeSrc" class="plugin-page-empty">
        <p>插件页面加载失败：{{ loadError }}</p>
        <CcButton type="primary" plain @click="backToPlugins">返回插件管理</CcButton>
      </div>
      <div v-else-if="loading && !iframeSrc" class="plugin-page-empty">
        <p>正在加载插件页面…</p>
      </div>
      <iframe
        v-if="iframeSrc && !missingReason"
        ref="frameRef"
        class="plugin-page-frame"
        sandbox="allow-scripts"
        referrerpolicy="no-referrer"
        :src="iframeSrc"
        :title="title"
      />
    </div>
  </div>
</template>

<style scoped>
.plugin-page-view { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.plugin-page-card {
  padding: 0;
  overflow: hidden;
  border-radius: var(--cc-radius-xl);
  background: var(--cc-panel-solid, var(--cc-bg-soft));
}
.plugin-page-frame {
  display: block;
  width: 100%;
  height: calc(100vh - 220px);
  min-height: 520px;
  border: 0;
  background: var(--cc-on-primary);
}
.plugin-page-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 260px;
  padding: 32px 24px;
  text-align: center;
  color: var(--cc-text-dim);
  font-size: 13px;
}
.plugin-page-empty p { margin: 0; max-width: 560px; line-height: 1.7; }
</style>
