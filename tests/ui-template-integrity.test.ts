/**
 * UI 模板完整性回归：防止「批量替换/正则片段」被误写进界面文案，
 * 并守住页面级标题图标/按钮/格式化规范。
 *
 * 背景（2026-11-23 细节审查发现的问题）：
 * 1) 设置区 11 个分组标题被写成 `<h3>[^<]*🧹\ 清理行为</h3>`，正则片段直接渲染；
 * 2) 侧边栏换内联 SVG 图标后，页面标题仍在用 emoji（旧样式）；
 * 3) 26 个原生 `<button>` 漏写 `type`，设置页在 `el-form` 内的按钮可能触发原生提交；
 * 4) 插件/工坊/设置页手写 MB/KB 格式化，与共享 `formatBytes` 不一致。
 * 这些都由静态单测兜底，避免再次靠肉眼发现。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SETTINGS_GROUPS } from '../packages/ui/src/views/settings-view-model.ts'
import { ICON_ARTWORK } from '../packages/ui/src/components/icons/artwork.ts'

const UI_SRC = path.resolve('packages/ui/src')
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}]/u
const APP_ICON_TAG = /<AppIcon\b[^>]*>/g

function walk(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(full))
    else files.push(full)
  }
  return files
}

const vueFiles = walk(UI_SRC).filter((file) => file.endsWith('.vue'))
const sourceFiles = walk(UI_SRC).filter((file) => file.endsWith('.vue') || file.endsWith('.ts'))

describe('UI 模板完整性', () => {
  it('能找到待检查的 Vue 文件（防止 glob 失效导致空跑）', () => {
    expect(vueFiles.length).toBeGreaterThan(10)
  })

  it('标题标签（h1-h4）里不得出现正则片段 `[^<]` 或转义反斜杠', () => {
    const problems: string[] = []
    for (const file of vueFiles) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/)
      lines.forEach((line, index) => {
        if (!/<h[1-4][\s>]/.test(line)) return
        if (line.includes('[^<') || /\\ /.test(line)) {
          problems.push(`${path.relative(process.cwd(), file)}:${index + 1}: ${line.trim()}`)
        }
      })
    }
    expect(problems, `标题里混入了正则/转义片段：\n${problems.join('\n')}`).toEqual([])
  })

  it('UI 源码里不得出现字面量 `[^<]*`（历史上由误替换写入模板产生）', () => {
    const problems: string[] = []
    for (const file of sourceFiles) {
      const text = readFileSync(file, 'utf8')
      if (text.includes('[^<]*')) problems.push(path.relative(process.cwd(), file))
    }
    expect(problems, `源码里出现字面量 [^<]*：${problems.join(', ')}`).toEqual([])
  })

  it('设置页分组标题用 AppIcon + 纯文案（无 emoji / 正则 / 反斜杠）', () => {
    // 49.4 把设置卡片拆到 components/settings；标题规范必须同时覆盖组合层与子组件。
    const settingsFiles = [
      path.join(UI_SRC, 'views', 'SettingsView.vue'),
      path.join(UI_SRC, 'components', 'settings', 'SettingsCleanBehaviorCard.vue'),
      path.join(UI_SRC, 'components', 'settings', 'SettingsScanPerformanceCard.vue'),
      path.join(UI_SRC, 'components', 'settings', 'SettingsRulesCard.vue'),
      path.join(UI_SRC, 'components', 'settings', 'SettingsQuarantineCard.vue'),
      path.join(UI_SRC, 'components', 'settings', 'SettingsPrivacyCard.vue'),
    ]
    const settings = settingsFiles.map((file) => readFileSync(file, 'utf8')).join('\n')
    const blocks = [...settings.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map((match) => match[1])
    const iconBlocks = blocks.filter((block) => block.includes('<AppIcon'))
    expect(iconBlocks.length).toBeGreaterThanOrEqual(12)
    for (const block of iconBlocks) {
      const text = block.replace(/<AppIcon[^>]*\/>/g, '').trim()
      expect(text.length).toBeGreaterThan(0)
      expect(text).not.toMatch(EMOJI)
      expect(text).not.toContain('[^<')
      expect(text).not.toContain('\\ ')
    }
  })

  it('全局消息框保持紧凑宽度（退出确认不铺满窗口）', () => {
    const styles = readFileSync(path.join(UI_SRC, 'styles.css'), 'utf8')
    expect(styles).toContain('max-width: min(var(--el-messagebox-width, 420px), calc(100vw - 32px))')
    expect(styles).not.toContain('.el-message-box { max-width: calc(100vw - 32px); }')
  })

  it('AI 界面不展示模型来源“内置目录/内置候选”等内部兜底提示', () => {
    const aiFiles = [
      path.join(UI_SRC, 'views', 'AiView.vue'),
      path.join(UI_SRC, 'views', 'AiWorkshopView.vue'),
      path.join(UI_SRC, 'components', 'AiInterfaceSettingsCard.vue'),
      path.join(UI_SRC, 'components', 'AiWorkshopSettingsDrawer.vue'),
      path.join(UI_SRC, 'api', 'store.ts'),
    ]
    for (const file of aiFiles) {
      const text = readFileSync(file, 'utf8')
      expect(text, `${path.relative(process.cwd(), file)} 仍含模型来源/内置兜底展示`).not.toMatch(/模型来源|内置目录|内置兜底|内置候选/)
    }
  })

  it('两个 AI 页面都提供可手动编辑并清空的自定义补充提示词', () => {
    const advisor = readFileSync(path.join(UI_SRC, 'components', 'AiInterfaceSettingsCard.vue'), 'utf8')
    expect(advisor).toContain('v-model="form.systemPrompt"')
    expect(advisor).toContain('自定义补充提示词')
    expect(advisor).toContain('清空自定义提示词')
    expect(advisor).toContain('maxlength="20000"')
    expect(advisor).toContain('不能覆盖安全规则')
    const view = readFileSync(path.join(UI_SRC, 'views', 'AiView.vue'), 'utf8')
    expect(view).toContain('systemPrompt: form.systemPrompt.trim()')
    const workshop = readFileSync(path.join(UI_SRC, 'components', 'AiWorkshopSettingsDrawer.vue'), 'utf8')
    expect(workshop).toContain('v-model="config.systemPrompt"')
    expect(workshop).toContain('自定义补充提示词')
    expect(workshop).toContain('清空自定义提示词')
    expect(workshop).toContain('maxlength="20000"')
    expect(workshop).toContain('不能覆盖安全规则')
  })

  it('扫描结果的明细/详情操作按钮使用统一的软按钮样式', () => {
    // 断言里带换行：Windows 检出/缺 .gitattributes 时 .vue 会是 CRLF，这里先归一到 LF 再比。
    const clean = readFileSync(path.join(UI_SRC, 'views', 'CleanView.vue'), 'utf8').replace(/\r\n/g, '\n')
    expect(clean).toContain('查看明细')
    expect(clean).toContain('class="mini-btn detail-btn"')
    expect(clean).toContain('.mini-btn,\n.link {')
    expect(clean).toContain('.mini-btn.detail-btn,')
    expect(clean).toContain('height: 28px;')
    expect(clean).not.toContain('text-decoration: underline;')
  })

  it('宿主侧边栏由插件页面贡献驱动，页面在沙箱 iframe 主内容区打开', () => {
    const sidebar = readFileSync(path.join(UI_SRC, 'components', 'SidebarNav.vue'), 'utf8')
    expect(sidebar).toContain('buildPluginNavEntries(state.plugins, state.uiEntries)')
    expect(sidebar).toContain('data-plugin-route')
    expect(sidebar).toContain('plugin-nav-item')
    const app = readFileSync(path.join(UI_SRC, 'App.vue'), 'utf8')
    expect(app).toContain('PluginPageView')
    expect(app).toContain('parsePluginPageRoute(state.page)')
    const page = readFileSync(path.join(UI_SRC, 'views', 'PluginPageView.vue'), 'utf8')
    expect(page).toContain('sandbox="allow-scripts"')
    expect(page).toContain('pluginClientUrl')
    expect(page).toContain('resolvePluginUi')
    expect(page).toContain('parsePluginPageRoute')
    expect(readFileSync(path.join(UI_SRC, 'api', 'store.ts'), 'utf8')).toContain('refreshUiContributions')
  })

  it('壳层自托管：核心页面与插件页面统一走 shell contribution 组合，不再在 App/Sidebar 硬编码', () => {
    const sidebar = readFileSync(path.join(UI_SRC, 'components', 'SidebarNav.vue'), 'utf8')
    expect(sidebar).toContain('composeShellNavigation(CORE_SHELL_GROUPS, CORE_SHELL_PAGES, pluginEntries.value)')
    expect(sidebar).toContain('filteredGroups')
    expect(sidebar).not.toContain('groupedAreas(')
    const app = readFileSync(path.join(UI_SRC, 'App.vue'), 'utf8')
    expect(app).toContain('resolveCoreShellView')
    expect(app).not.toContain('const views: Record<string, any>')
    const coreShell = readFileSync(path.join(UI_SRC, 'shell', 'core-shell.ts'), 'utf8')
    expect(coreShell).toContain('CORE_SHELL_VIEWS')
    expect(coreShell).toContain('resolveCoreShellView')
    expect(coreShell).toContain('CORE_SHELL_PAGE_META')
    const corePages = readFileSync(path.join(UI_SRC, 'shell', 'core-pages.ts'), 'utf8')
    expect(corePages).toContain('CORE_SHELL_PAGES')
    expect(corePages).toContain("id: 'overview'")
    expect(corePages).toContain("id: 'settings'")
    const nav = readFileSync(path.join(UI_SRC, 'navigation.ts'), 'utf8')
    expect(nav).toContain("from './shell/core-pages.ts'")
    expect(nav).toContain('export const NAV_AREAS: readonly NavArea[] = CORE_SHELL_PAGES')
    const compose = readFileSync(path.join(UI_SRC, 'shell', 'compose-shell.ts'), 'utf8')
    expect(compose).toContain('composeShellNavigation')
    expect(compose).toContain('filterShellGroups')
  })

  it('两个 AI 页面展示统一流程步骤与关键信息概览', () => {
    const advisor = readFileSync(path.join(UI_SRC, 'views', 'AiView.vue'), 'utf8')
    expect(advisor).toContain('<AiFlowSteps')
    expect(advisor).toContain('id="ai-analysis-result"')
    expect(advisor).toContain('result-overview')
    expect(advisor).toContain('提示词：')
    expect(advisor).toContain('上下文 {{ form.contextProviders.length }}')
    expect(advisor).toContain('查看上次结果')
    expect(advisor).toContain('<AppIcon name="lock"')
    const workshop = readFileSync(path.join(UI_SRC, 'views', 'AiWorkshopView.vue'), 'utf8')
    expect(workshop).toContain('<AiFlowSteps')
    expect(workshop).toContain('draft-overview')
    expect(workshop).toContain('权限声明（用于审阅）')
    expect(workshop).toContain('提示词：')
    const flow = readFileSync(path.join(UI_SRC, 'components', 'AiFlowSteps.vue'), 'utf8')
    expect(flow).toContain('aria-current')
    expect(flow).toContain('is-active')
    expect(flow).toContain('is-done')
    expect(flow).toContain('is-error')
  })

  it('所有页面的 h1-h4 标题都不再用 emoji 当图标', () => {
    const problems: string[] = []
    for (const file of vueFiles) {
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .forEach((line, index) => {
          if (/<h[1-4][\s>]/.test(line) && EMOJI.test(line)) {
            problems.push(`${path.relative(process.cwd(), file)}:${index + 1}: ${line.trim()}`)
          }
        })
    }
    expect(problems, `页面标题仍有 emoji：\n${problems.join('\n')}`).toEqual([])
  })

  it('所有 <button> 都必须显式 type（避免表单内默认 submit）', () => {
    const problems: string[] = []
    for (const file of vueFiles) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(/<button\b(?:(?!>).)*>/g)) {
        if (!/type=/.test(match[0])) problems.push(`${path.relative(process.cwd(), file)}: ${match[0].trim()}`)
      }
    }
    expect(problems, `缺少 type="button" 的按钮：\n${problems.join('\n')}`).toEqual([])
  })

  it('视图不再手写 MB/KB 体积格式化（统一用 formatBytes）', () => {
    const problems: string[] = []
    for (const file of vueFiles) {
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .forEach((line, index) => {
          if (/toFixed\(\d+\)\s*\}\}\s*(MB|KB|GB)/.test(line) || /\}\}KB/.test(line) || /\/ 1024 \/ 1024\)\.toFixed/.test(line)) {
            problems.push(`${path.relative(process.cwd(), file)}:${index + 1}: ${line.trim()}`)
          }
        })
    }
    expect(problems, `手写体积格式化：\n${problems.join('\n')}`).toEqual([])
  })

  it('设置分组图标都在统一图标仓库里，且路径数据非空', () => {
    expect(SETTINGS_GROUPS.length).toBe(12)
    const known = ICON_ARTWORK as Record<string, readonly string[]>
    for (const group of SETTINGS_GROUPS) {
      expect(typeof group.icon).toBe('string')
      const paths = known[group.icon]
      expect(paths, `分组「${group.title}」的图标 ${group.icon} 未在 AppIcon 图标仓库中定义`).toBeTruthy()
      expect(paths.length).toBeGreaterThan(0)
      for (const d of paths) {
        expect(d.startsWith('M')).toBe(true)
        expect(d.length).toBeGreaterThan(3)
      }
    }
  })

  it('模板里用到的 AppIcon 名称都有路径定义', () => {
    const known = ICON_ARTWORK as Record<string, readonly string[]>
    const missing: string[] = []
    for (const file of vueFiles) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(APP_ICON_TAG)) {
        const name = match[0].match(/\sname="([a-z0-9-]+)"/)?.[1]
        if (name && !known[name]) missing.push(`${path.relative(process.cwd(), file)}: ${name}`)
      }
    }
    expect(missing, `模板引用了未定义的 AppIcon：${missing.join(', ')}`).toEqual([])
  })
})
