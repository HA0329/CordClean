/**
 * Electron 界面端到端冒烟测试（通过 Chrome DevTools Protocol）。
 *
 * 做的事情：
 * 1. 以远程调试模式启动真实的 Electron 应用（独立数据目录，不碰正式配置）；
 * 2. 依次点击 6 个侧边栏页面，检查标题渲染、收集 JS 异常与 console.error；
 * 3. 触发一次「开始扫描」，等待结果表格出现（只扫描，不清理）；
 * 4. 每页截图保存到 docs/screenshots/ui-*.png，作为论文/答辩证据。
 *
 *   node scripts/e2e-ui.mjs
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import WebSocket from 'ws'

const root = process.cwd()
const port = 9333
const dataDir = mkdtempSync(path.join(os.tmpdir(), 'cordclean-e2e-'))
const shotDir = path.join(root, 'docs', 'screenshots')
mkdirSync(shotDir, { recursive: true })

// v0.9.0 侧边栏扩展点回归 + v0.19.0 Worker-first：临时 v2 widget 插件包（cleaner/widget/active 走 worker_threads）
const demoPkg = path.join(os.tmpdir(), `cordclean-e2e-sidebar-${process.pid}`)
mkdirSync(path.join(demoPkg, 'client'), { recursive: true })
writeFileSync(path.join(demoPkg, 'plugin.json'), JSON.stringify({
  id: 'e2e-sidebar', name: '侧边栏演示插件', version: '1.0.0', description: '验证插件页面自动进入宿主侧边栏', apiVersion: 2,
  engines: { cordclean: '>=0.8.0 <1.0.0' }, kind: 'widget', entry: 'index.mjs',
  icon: 'icon.svg', locale: 'zh-CN',
  client: { mode: 'page', entry: 'client/index.html' }, permissions: { services: [], network: false, subprocess: false },
}, null, 2), 'utf8')
writeFileSync(path.join(demoPkg, 'index.mjs'), [
  "export const name = 'e2e-sidebar'",
  "export const kind = 'widget'",
  "export const inject = []",
  'export function apply() {}',
  "export const contributes = {",
  "  slots: [{",
  "    slot: 'plugins.header',",
  "    id: 'e2e-slot-demo',",
  "    type: 'text',",
  "    title: '插件页插槽演示',",
  "    description: '来自声明式 contributes.slots',",
  "    fallback: '这是由插件贡献到 plugins.header 的 slot 内容',",
  "    order: 5,",
  '  }],',
  '}',
  '',
].join('\n'), 'utf8')
writeFileSync(path.join(demoPkg, 'client', 'index.html'), '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>侧边栏演示</title><style>body{margin:0;font-family:system-ui;display:flex;min-height:100vh}aside{width:180px;padding:20px;background:#eef4ff;color:#225}main{padding:24px}p{color:#567}</style></head><body><aside><b>插件页面内导航</b><p>这是插件自己的左侧边栏</p></aside><main><h1>侧边栏演示插件</h1><p>宿主侧边栏的「插件页面」分组已挂载本页面。</p></main></body></html>', 'utf8')
writeFileSync(path.join(demoPkg, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#4176e6"/><path d="M10 12h16v4H10zm0 8h16v4H10z" fill="#fff"/></svg>', 'utf8')
mkdirSync(path.join(demoPkg, 'locale'), { recursive: true })
mkdirSync(path.join(demoPkg, 'docs'), { recursive: true })
writeFileSync(path.join(demoPkg, 'locale', 'zh-CN.json'), JSON.stringify({
  meta: { title: '侧边栏演示插件（本地化）', description: '本地化简介：来自 locale/zh-CN.json 的展示描述。', detail: 'docs/DETAIL.md' },
}), 'utf8')
writeFileSync(path.join(demoPkg, 'docs', 'DETAIL.md'), '# 演示详情\n\n详情正文来自 demo bundle 的 docs/DETAIL.md。\n\n- locale 标题\n- icon 品牌位\n', 'utf8')

const electronBin = path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe')
const mainFile = path.join(root, 'apps', 'desktop', 'dist', 'main.mjs')

const errors = []
let socket
let messageId = 0
const pending = new Map()

function send(method, params = {}) {
  const id = ++messageId
  const payload = JSON.stringify({ id, method, params })
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`CDP 超时：${method}`))
    }, 30_000)
    pending.set(id, {
      resolve: (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      reject: (error) => {
        clearTimeout(timer)
        reject(error)
      },
    })
    socket.send(payload)
  })
}

async function evaluate(expression, awaitPromise = false) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise,
    userGesture: true,
  })
  if (result.exceptionDetails) {
    throw new Error('页面脚本异常：' + (result.exceptionDetails.exception?.description ?? result.exceptionDetails.text))
  }
  return result.result?.value
}

/** 真实 CDP 键盘事件：补足合成 KeyboardEvent 无法验证的焦点/默认行为（键名与虚拟键码为 DOM KeyboardEvent 口径）。 */
async function pressKey(key, code, vk, modifiers = 0) {
  // Enter 需要带 text 的 keyDown 才会触发聚焦按钮的原生 click；方向键/Esc/组合键用 rawKeyDown 即可。
  const payload = {
    key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers,
    ...(key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}),
  }
  await send('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...payload })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...payload })
}

async function waitFor(description, fn, timeoutMs = 60_000, interval = 300) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const value = await fn()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, interval))
  }
  throw new Error(`等待超时：${description}`)
}

async function capture(name) {
  const result = await send('Page.captureScreenshot', { format: 'png' })
  const file = path.join(shotDir, `ui-${name}.png`)
  writeFileSync(file, Buffer.from(result.data, 'base64'))
  return file
}

const child = spawn(electronBin, [mainFile, `--remote-debugging-port=${port}`], {
  env: { ...process.env, CORDCLEAN_DATA: dataDir, CORDCLEAN_LOG: 'warn' },
  stdio: ['ignore', 'pipe', 'pipe'],
})

const mainLog = []
child.stdout.on('data', (chunk) => mainLog.push(String(chunk)))
child.stderr.on('data', (chunk) => mainLog.push(String(chunk)))

function shutdown(code) {
  try {
    socket?.close()
  } catch {
    /* ignore */
  }
  try {
    spawn('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } catch {
    /* ignore */
  }
  try {
    rmSync(dataDir, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
  try {
    rmSync(demoPkg, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
  process.exit(code)
}

try {
  // 1. 等待调试端口就绪并找到页面 target
  const target = await waitFor('DevTools 端口', async () => {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await response.json()
      return list.find((item) => item.type === 'page' && /index\.html|localhost/.test(item.url))
    } catch {
      return undefined
    }
  }, 40_000)

  socket = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false })
  await new Promise((resolve, reject) => {
    socket.once('open', resolve)
    socket.once('error', reject)
  })

  socket.on('message', (raw) => {
    const message = JSON.parse(String(raw))
    if (message.id && pending.has(message.id)) {
      const task = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) task.reject(new Error(message.error.message))
      else task.resolve(message.result)
      return
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails
      errors.push(`[exception] ${detail.exception?.description ?? detail.text}`)
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      errors.push(`[console.error] ${message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ')}`)
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      errors.push(`[log] ${message.params.entry.text}`)
    }
  })

  await send('Runtime.enable')
  await send('Log.enable')
  await send('Page.enable')

  // 2. 等待 Vue 挂载完成
  const ready = await waitFor('界面挂载', async () => evaluate('!!document.querySelector(".sidebar")'), 40_000)
  if (!ready) throw new Error('界面未挂载')

  const transport = await evaluate('typeof window.cordclean === "object"')
  console.log('IPC 通道可用：', transport)

  // 清理上一次 UI 验收遗留的本地偏好（例如 clean 视图模式），保证分组表格一定渲染。
  // v0.36.1：只 removeItem 不会撤销 Vue 已用旧值初始化的内存状态（例如侧边栏/分组折叠）；
  // 清除后重载页面，让所有偏好从默认值重新初始化，审计不再受本机历史状态影响。
  await evaluate(`(() => { try { for (const key of ['cordclean.clean.view', 'cordclean.clean.selected', 'cordclean.clean.session', 'cordclean.nav.collapsed', 'cordclean.nav.groups', 'cordclean.nav.lastPage']) localStorage.removeItem(key) } catch {} return true })()`)
  await send('Page.reload', { ignoreCache: false })
  await new Promise((resolve) => setTimeout(resolve, 300))
  await waitFor('界面重新挂载', async () => {
    try {
      return await evaluate('!!document.querySelector(".sidebar .nav")')
    } catch {
      return false
    }
  }, 40_000)

  const navNames = await evaluate('[...document.querySelectorAll(".nav-item")].map(el => (el.querySelector(".nav-label")?.textContent ?? el.textContent).trim())')
  console.log('侧边栏：', navNames.join(' / '))

  const expected = [
    { page: 'overview', title: '系统体检' },
    { page: 'clean', title: '扫描与清理' },
    { page: 'plugins', title: '插件' },
    { page: 'workshop', title: 'AI 插件工坊', selector: '.workshop-page' },
    { page: 'ai', title: 'AI 清理顾问' },
    { page: 'history', title: '历史与隔离区' },
    { page: 'settings', title: '设置' },
  ]

  for (const item of expected) {
    // 按 data-area 定位而不是按钮序号：侧边栏分组/排序调整不应让 e2e 失效
    const clicked = await evaluate(
      `(() => { const el = document.querySelector('[data-area="${item.page}"]'); if (!el) return false; el.click(); return true })()`,
    )
    if (!clicked) throw new Error(`侧边栏缺少区域：${item.page}`)
    const title = await waitFor(`${item.title} 渲染`, async () => {
      if (item.selector) {
        return (await evaluate(`!!document.querySelector('${item.selector}')`)) ? item.title : undefined
      }
      const text = await evaluate('document.querySelector(".cc-page-title h1")?.textContent?.trim() ?? ""')
      return text === item.title ? text : undefined
    }, 10_000)
    if (item.page === 'overview') {
      const infoText = await waitFor('概览电脑信息 2.0（system-info 插件）', async () => evaluate(`(() => {
        const el = document.querySelector('[data-ui-slot="overview.system"]')
        const text = el?.textContent?.replace(/\\s+/g, ' ').trim() ?? ''
        return text.includes('实时运行时长') && text.includes('CPU 使用率') && text.includes('内存使用率')
          && text.includes('系统盘 C:') && text.includes('硬件档案') && text.includes('显卡')
          && text.includes('网络连接') && text.includes('主机运行时')
          ? text
          : undefined
      })()`), 20_000)
      const before = await evaluate(`(() => {
        const el = document.querySelector('[data-ui-slot="overview.system"]')
        return {
          uptime: el?.querySelector('.sys-uptime')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
          meta: el?.querySelector('.sys-sampling')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
        }
      })()`)
      await new Promise((resolve) => setTimeout(resolve, 1_150))
      let after = await evaluate(`(() => {
        const el = document.querySelector('[data-ui-slot="overview.system"]')
        return {
          uptime: el?.querySelector('.sys-uptime')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
          meta: el?.querySelector('.sys-sampling')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
        }
      })()`)
      if (before.meta === after.meta) {
        await new Promise((resolve) => setTimeout(resolve, 1_050))
        after = await evaluate(`(() => {
          const el = document.querySelector('[data-ui-slot="overview.system"]')
          return {
            uptime: el?.querySelector('.sys-uptime')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
            meta: el?.querySelector('.sys-sampling')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
          }
        })()`)
      }
      if (!before.uptime || !after.uptime || before.uptime === after.uptime) {
        throw new Error(`运行时长未实时走时：${before.uptime} → ${after.uptime}`)
      }
      if (!before.meta || !after.meta || before.meta === after.meta) {
        throw new Error(`电脑信息采样未自动更新：${before.meta} → ${after.meta}`)
      }
      console.log('✓ 概览电脑信息插件 2.0：实时走时', before.uptime, '→', after.uptime, '·', after.meta)
      console.log('  电脑信息内容：', infoText.slice(0, 130))
      const overviewLayout = await evaluate(`(() => {
        const grid = document.querySelector('.overview-stats')
        const cards = [...(grid?.children ?? [])]
        const tops = cards.map((card) => Math.round(card.getBoundingClientRect().top))
        const firstRow = tops.filter((top) => Math.abs(top - (tops[0] ?? 0)) <= 2).length
        const headings = [...document.querySelectorAll('.cc-card-title h3')].map((h) => h.textContent?.trim() ?? '')
        return {
          width: window.innerWidth,
          count: cards.length,
          columns: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
          firstRow,
          duplicateDiskCard: headings.some((text) => text.includes('磁盘使用情况')),
        }
      })()`)
      const expectedColumns = overviewLayout.width > 1200 ? 4 : overviewLayout.width > 820 ? 2 : 1
      if (overviewLayout.count !== 4 || overviewLayout.columns !== expectedColumns || overviewLayout.firstRow !== expectedColumns) {
        throw new Error(`概览统计卡排版异常：${JSON.stringify(overviewLayout)}，期望 ${expectedColumns} 列一行`)
      }
      if (overviewLayout.duplicateDiskCard) throw new Error('概览仍存在重复的独立磁盘使用情况卡')
      console.log('✓ 概览排版：', overviewLayout.count, '张统计卡', overviewLayout.firstRow, '张/行 · 无重复磁盘卡')
      const privacyWorkflow = await evaluate(`(() => {
        const cards = [...document.querySelectorAll('.workflow-card')]
        const card = cards.find((el) => el.querySelector('h4')?.textContent?.trim() === '隐私整理')
        const button = card?.querySelector('.workflow-action')
        return {
          found: Boolean(card),
          meta: card?.querySelector('.workflow-meta')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '',
          disabled: button ? button.disabled || button.getAttribute('aria-disabled') === 'true' : null,
        }
      })()`)
      if (!privacyWorkflow.found || !privacyWorkflow.meta.includes('5 个可用任务') || privacyWorkflow.disabled !== false) {
        throw new Error(`概览隐私整理工作流不可用：${JSON.stringify(privacyWorkflow)}（期望 5 个可用任务且按钮可点击）`)
      }
      console.log('✓ 系统体检分类：隐私整理 5 个可用任务 · 扫描按钮可点击')
    }
    const file = await capture(item.page)
    console.log(`✓ ${item.title.padEnd(8)} hash=${await evaluate('location.hash')}  截图=${path.relative(root, file)}`)
    void title
  }

  // 1.1 退出确认框应保持紧凑（全局 CSS 不能把 420px 对话框撑满窗口）
  await evaluate(`document.querySelector('.quit-btn').click()`)
  await waitFor('退出确认框', async () => evaluate(`!!document.querySelector('.el-message-box')`), 10_000)
  const quitBox = await evaluate(`(() => {
    const box = document.querySelector('.el-message-box')
    const title = box?.querySelector('.el-message-box__title')?.textContent?.trim() ?? ''
    const buttons = [...(box?.querySelectorAll('.el-message-box__btns button') ?? [])].map((el) => el.textContent.trim())
    return { width: Math.round(box?.getBoundingClientRect().width ?? 0), title, buttons }
  })()`)
  if (quitBox.width > 460) throw new Error(`退出确认框过宽：${quitBox.width}px`)
  if (!quitBox.title.includes('要退出 CordClean 吗')) throw new Error(`退出确认标题异常：${quitBox.title}`)
  console.log(`✓ 退出确认框：${quitBox.width}px · ${quitBox.title} · ${quitBox.buttons.join('/')}`)
  // 等消息框入场动画结束再截图，避免验收截图停在半透明中间帧。
  await new Promise((resolve) => setTimeout(resolve, 350))
  await capture('quit-confirm')
  await evaluate(`([...document.querySelectorAll('.el-message-box__btns button')].find((el) => el.textContent.includes('继续使用')))?.click()`)
  await waitFor('退出确认取消', async () => evaluate(`!document.querySelector('.el-message-box')`), 10_000)

  // 1.2 v0.9.0：安装一个带 client.mode=page 的临时 v2 插件包，验证宿主侧边栏插件入口
  const installedDemo = await evaluate(`window.cordclean.invoke('plugins/install-package', { path: ${JSON.stringify(demoPkg)}, acknowledgePermissions: true })`, true)
  console.log('✓ 侧边栏演示插件安装：', installedDemo?.id ?? installedDemo?.result?.id ?? 'ok')
  const demoRuntime = await evaluate(`window.cordclean.invoke('plugins/list', undefined).then((list) => { const p = list.find((item) => item.id === 'external:e2e-sidebar'); return p ? { runtime: p.runtime, status: p.status } : undefined })`, true)
  if (!['worker', 'os-sandbox'].includes(demoRuntime?.runtime) || demoRuntime?.status !== 'active') throw new Error(`外部 widget 插件运行时异常：${JSON.stringify(demoRuntime)}`)
  console.log(`✓ 外部 widget 插件运行：runtime=${demoRuntime.runtime} status=${demoRuntime.status}`)
  // 1.2a v0.31.0：bundle 展示元信息（icon/locale/detail）在插件卡片与详情弹窗中可见
  await evaluate(`document.querySelector('[data-area="plugins"]')?.click()`)
  const slotText = await waitFor('plugins.header 声明式 slot', async () => evaluate(`(() => {
    const el = document.querySelector('[data-ui-slot="plugins.header"]')
    return el?.textContent?.replace(/\\s+/g, ' ').trim() || undefined
  })()`), 15_000)
  if (!slotText.includes('插件页插槽演示') || !slotText.includes('这是由插件贡献到 plugins.header 的 slot 内容')) {
    throw new Error(`plugins.header slot 内容异常：${slotText}`)
  }
  console.log('✓ 声明式 slot：', slotText.slice(0, 110))
  await capture('plugin-slot')
  const demoCard = await waitFor('本地化插件卡片', async () => evaluate(`(() => {
    const card = document.querySelector('.plugin-card[data-plugin-id="external:e2e-sidebar"]')
    if (!card) return undefined
    const text = card.textContent.replace(/\\s+/g, ' ').trim()
    return text.includes('侧边栏演示插件（本地化）') && text.includes('本地化简介') && text.includes('zh-CN') && card.querySelector('.plugin-brand img')
      ? { text, hasArt: true }
      : undefined
  })()`), 20_000)
  console.log('✓ 插件卡展示元信息：', demoCard.text.slice(0, 120))
  await evaluate(`(() => {
    const card = document.querySelector('.plugin-card[data-plugin-id="external:e2e-sidebar"]')
    const btn = [...card.querySelectorAll('.el-button')].find((el) => el.textContent.trim() === '详情')
    btn?.click()
    return !!btn
  })()`)
  const bundleDetailText = await waitFor('bundle 详情弹窗', async () => evaluate(`(() => {
    const box = document.querySelector('.el-dialog')
    const body = box?.querySelector('.cc-detail-markdown')?.textContent?.replace(/\\s+/g, ' ').trim() ?? ''
    return body.includes('详情正文来自 demo bundle') ? body : undefined
  })()`), 10_000)
  const detailRadius = await evaluate(`Math.round(parseFloat(getComputedStyle(document.querySelector('.el-dialog')).borderTopLeftRadius))`)
  if (detailRadius !== 28) throw new Error(`模式弹窗圆角异常：${detailRadius}`)
  console.log(`✓ 插件详情弹窗：R${detailRadius} · ${bundleDetailText.slice(0, 80)}`)
  await new Promise((resolve) => setTimeout(resolve, 350))
  await capture('plugin-detail')
  await evaluate(`(() => {
    const box = document.querySelector('.el-dialog')
    const btn = [...box.querySelectorAll('.el-dialog__footer .el-button')].find((el) => el.textContent.trim() === '关闭')
    btn?.click()
    return !!btn
  })()`)
  await waitFor('详情弹窗关闭', async () => evaluate(`!document.querySelector('.cc-detail-markdown')`), 10_000)
  const pluginEntry = await waitFor('侧边栏插件页面入口', async () => evaluate(`(() => {
    const el = [...document.querySelectorAll('.sidebar .plugin-nav-item')].find((node) => node.textContent.includes('侧边栏演示插件'))
    return el ? { text: el.textContent.trim(), route: el.getAttribute('data-plugin-route'), hash: location.hash } : undefined
  })()`), 20_000)
  await evaluate(`([...document.querySelectorAll('.sidebar .plugin-nav-item')].find((node) => node.textContent.includes('侧边栏演示插件')))?.click()`)
  await waitFor('插件页面主内容区 iframe', async () => evaluate(`!!document.querySelector('.plugin-page-view .plugin-page-frame')`), 20_000)
  await new Promise((resolve) => setTimeout(resolve, 1500))
  const pluginPage = await evaluate(`(() => {
    const frame = document.querySelector('.plugin-page-view .plugin-page-frame')
    return { hash: location.hash, title: document.querySelector('.plugin-page-view h1')?.textContent?.trim() ?? '', src: frame?.getAttribute('src') ?? '', sandbox: frame?.getAttribute('sandbox') ?? '', activeCore: document.querySelectorAll('.sidebar .nav-item.active[data-area]').length }
  })()`)
  if (!pluginPage.hash.startsWith('#plugin-page/')) throw new Error(`插件页面 hash 异常：${pluginPage.hash}`)
  if (!pluginPage.title.includes('侧边栏演示插件')) throw new Error(`插件页面标题异常：${pluginPage.title}`)
  if (pluginPage.sandbox !== 'allow-scripts') throw new Error(`插件页面 iframe 沙箱异常：${pluginPage.sandbox}`)
  if (!/\/plugin-assets\/e2e-sidebar\/|cordclean-plugin:/.test(pluginPage.src)) throw new Error(`插件页面地址异常：${pluginPage.src}`)
  if (pluginPage.activeCore !== 0) throw new Error('插件页面激活时核心导航不应被误高亮')
  console.log(`✓ 宿主侧边栏插件页面：${pluginPage.title} · hash=${pluginPage.hash} · sandbox=${pluginPage.sandbox}`)
  await capture('plugin-sidebar')
  await evaluate(`window.cordclean.invoke('plugins/disable', { id: 'external:e2e-sidebar' })`, true)
  await waitFor('禁用插件后侧边栏入口移除', async () => evaluate(`![...document.querySelectorAll('.sidebar .plugin-nav-item')].some((node) => node.textContent.includes('侧边栏演示插件'))`), 20_000)
  await waitFor('禁用插件后 plugins.header slot 移除', async () => evaluate(`!document.querySelector('[data-ui-slot="plugins.header"]')`), 10_000)
  const disabledNotice = await evaluate(`document.querySelector('.plugin-page-view .plugin-page-empty')?.textContent?.trim() ?? ''`)
  if (!disabledNotice.includes('插件已停用')) throw new Error(`禁用插件后的页面提示异常：${disabledNotice}`)
  console.log('✓ 禁用插件后侧边栏入口自动移除，停留页面展示可恢复提示')

  // 2.1 第48轮：工坊工程上下文检查面板（无需真实 API Key；只读本地生成事实）
  await evaluate(`document.querySelector('[data-area="workshop"]').click()`)
  await waitFor('工坊上下文面板', async () => evaluate('!!document.querySelector(".sdk-context-card, .context-check-row")'))
  const enabledWorkshop = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('.workshop-page .el-button')].find((el) => el.textContent.trim() === '启用插件')
    if (!btn) return false
    btn.click()
    return true
  })()`)
  if (enabledWorkshop) {
    await waitFor('工坊插件启用', async () => evaluate(`!([...document.querySelectorAll('.workshop-page .el-button')].some((el) => el.textContent.trim() === '启用插件'))`), 20_000)
    console.log('✓ AI 插件工坊已启用，可执行上下文检查')
  }
  const filled = await evaluate(`(() => {
    const textarea = document.querySelector('.workshop-controls textarea')
    if (!textarea) return false
    textarea.value = '写一个清理临时文件的插件'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  if (!filled) throw new Error('未找到工坊需求输入框')
  const clickedContext = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('.workshop-controls button')].find((el) => el.textContent.includes('检查工程上下文'))
    if (!btn) return false
    btn.click()
    return true
  })()`)
  if (!clickedContext) throw new Error('未找到「检查工程上下文」按钮')
  await waitFor('工程上下文检查结果', async () => evaluate(`document.querySelector('.sdk-context-card')?.textContent?.includes('工程上下文：complete') ?? false`), 30_000)
  const contextText = await evaluate(`document.querySelector('.sdk-context-card')?.textContent?.replace(/\\s+/g, ' ').trim().slice(0, 400) ?? ''`)
  console.log('✓ 工程上下文检查：', contextText)
  await evaluate(`document.querySelector('.sdk-context-card')?.scrollIntoView({ block: 'center' }); 'ok'`)
  await new Promise((resolve) => setTimeout(resolve, 400))
  await capture('workshop-context')

  // 3. 真实扫描（只扫描，不清理）
  await evaluate(`document.querySelector('[data-area="clean"]').click()`)
  await new Promise((resolve) => setTimeout(resolve, 500))
  const clicked = await evaluate(
    `(() => { const btn = [...document.querySelectorAll('.el-button')].find(b => b.textContent.includes('开始扫描')); if (!btn) return false; btn.click(); return true })()`,
  )
  if (!clicked) throw new Error('未找到「开始扫描」按钮')

  // 扫描完成后先进入独立的扫描结果页，再显式进入清理选择页
  await waitFor('扫描结果页', async () => evaluate('!!document.querySelector(".scan-result")'), 120_000, 500)
  const scanSummary = await evaluate(
    `[...document.querySelectorAll('.scan-stats > div')].map(el => el.textContent.replace(/\\s+/g,' ').trim()).join(' | ')`,
  )
  const errorButton = await evaluate(
    `(() => { const btn = [...document.querySelectorAll('.scan-actions .el-button')].find(b => b.textContent.includes('查看错误详情')); if (!btn) return ''; btn.click(); return btn.textContent.replace(/\\s+/g,' ').trim() })()`,
  )
  if (errorButton) {
    await waitFor('扫描错误详情', async () => evaluate('!!document.querySelector(".scan-error-table")'), 10_000)
    await new Promise((resolve) => setTimeout(resolve, 450))
    const file = await capture('scan-errors')
    console.log('✓ 扫描错误详情：', errorButton, '截图=', path.relative(root, file))
    await evaluate(`(() => { const btn = [...document.querySelectorAll('.el-dialog__footer .el-button')].find(b => b.textContent.includes('关闭')); btn?.click(); return !!btn })()`)
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  const enterSelection = await evaluate(
    `(() => { const btn = [...document.querySelectorAll('.el-button')].find(b => b.textContent.includes('去选择可清理项')); if (!btn) return false; btn.click(); return true })()`,
  )
  if (!enterSelection) throw new Error('扫描结果页缺少「去选择可清理项」按钮')
  await waitFor('扫描结果分组', async () => evaluate('document.querySelectorAll(".group-row").length > 0'), 30_000, 500)
  const summary = await evaluate(
    `[...document.querySelectorAll('.cc-stat')].slice(0,4).map(el => el.textContent.replace(/\\s+/g,' ').trim()).join(' | ')`,
  )
  const selectedText = await evaluate('document.querySelector(".selected-count")?.textContent?.replace(/\\s+/g," ").trim() ?? ""')
  const recommendText = await evaluate('document.querySelector(".recommend-banner")?.textContent?.replace(/\\s+/g," ").trim().slice(0, 160) ?? ""')
  if (!selectedText || /已选\s*0\s*项/.test(selectedText)) throw new Error('默认推荐选择为空：' + selectedText)
  if (!recommendText.includes('智能推荐')) throw new Error('推荐横幅未渲染')
  console.log('扫描结果页：', scanSummary)
  console.log('扫描完成，统计卡片：', summary)
  console.log('推荐横幅：', recommendText)
  console.log('默认选择：', selectedText)
  const maintenancePlanText = await evaluate('document.querySelector(\'[data-testid="maintenance-plan-preview"]\')?.textContent?.replace(/\\s+/g, " ").trim() ?? ""')
  if (!maintenancePlanText.includes('维护计划预览') || !maintenancePlanText.includes('操作数') || !maintenancePlanText.includes('预计释放') || !maintenancePlanText.includes('恢复性')) {
    throw new Error('清理页缺少维护计划预览或关键字段：' + maintenancePlanText.slice(0, 160))
  }
  console.log('✓ 维护计划预览：', maintenancePlanText.slice(0, 140))
  const groupRows = await evaluate('document.querySelectorAll(".group-row").length')
  await evaluate(`document.querySelector('.result-card')?.scrollIntoView({block:'start'}); 'ok'`)
  await new Promise((resolve) => setTimeout(resolve, 500))
  const file = await capture('clean-result')
  console.log('✓ 扫描结果截图：', path.relative(root, file))

  // 3.1 切换逐项明细，验证分页与详情抽屉（不执行清理）
  await evaluate(`document.querySelector('.view-tab[data-view="items"]').click()`)
  await waitFor('逐项明细', async () => evaluate('document.querySelectorAll(".item-row").length > 0'), 15_000)
  const itemRows = await evaluate('document.querySelectorAll(".item-row").length')
  console.log(`✓ 视图切换：分组 ${groupRows} 行 / 明细本页 ${itemRows} 行`)
  await evaluate(`document.querySelector('.el-table')?.scrollIntoView({block:'start'}); 'ok'`)
  await new Promise((resolve) => setTimeout(resolve, 400))
  await evaluate(`document.querySelector('.item-detail-btn')?.click()`)
  await waitFor('详情抽屉', async () => evaluate('!!document.querySelector(".detail-drawer")'), 10_000)
  const detailText = await evaluate('document.querySelector(".detail-drawer")?.textContent?.replace(/\\s+/g," ").trim().slice(0, 120) ?? ""')
  if (!detailText) throw new Error('详情抽屉内容为空')
  console.log('✓ 详情抽屉：', detailText)
  await evaluate(`document.querySelector('.el-drawer__close-btn')?.click()`)
  await new Promise((resolve) => setTimeout(resolve, 400))
  const fileItems = await capture('clean-items')
  console.log('✓ 逐项明细截图：', path.relative(root, fileItems))

  // 3.2 回归：分组「明细 →」钻取后切回分组，必须恢复全部组（不能只剩一个组）
  await evaluate(`document.querySelector('.view-tab[data-view="groups"]').click()`)
  await waitFor('回到分组总览', async () => evaluate('document.querySelectorAll(".group-row").length > 0'), 10_000)
  await evaluate(`(() => { const row = document.querySelector('.group-row'); const btn = [...(row?.querySelectorAll('.mini-btn') ?? [])].find(b => b.textContent.includes('明细')); btn?.click(); return !!btn })()`)
  await waitFor('钻取任务明细', async () => evaluate('document.querySelectorAll(".item-row").length > 0'), 15_000)
  await evaluate(`document.querySelector('.view-tab[data-view="groups"]').click()`)
  await waitFor('分组全部恢复', async () => evaluate('document.querySelectorAll(".group-row").length > 0'), 10_000)
  const groupCountAfterDrill = await evaluate('document.querySelectorAll(".group-row").length')
  if (groupCountAfterDrill !== groupRows) {
    throw new Error(`分组钻取后未恢复：钻取前 ${groupRows} 组，切回后 ${groupCountAfterDrill} 组`)
  }
  console.log(`✓ 分组→明细→分组：${groupRows} 组保持一致`)

  // 4. AI 页面：启用插件并验证新配置界面渲染（无 Key 时也能渲染表单）
  await evaluate(`document.querySelectorAll('.nav-item')[4].click()`)
  await new Promise((resolve) => setTimeout(resolve, 600))
  const enabledAi = await evaluate(
    `(() => { const btn = [...document.querySelectorAll('.el-button')].find(b => b.textContent.includes('立即启用')); if (!btn) return false; btn.click(); return true })()`,
  )
  if (enabledAi) {
    await waitFor('AI 配置界面', async () => evaluate(`!!document.querySelector('.setting-form')`), 20_000)
    console.log('✓ AI 插件已启用，接口设置表单渲染成功')
      await capture('ai-enabled')
    await capture('ai-config')
  } else {
    console.log('· AI 插件已是启用状态，跳过启用步骤')
  }

  // 5. 切到插件页检查插件列表非空
  await evaluate(`document.querySelectorAll('.nav-item')[2].click()`)
  const pluginCount = await waitFor('插件卡片', async () => evaluate('document.querySelectorAll(".plugin-card").length'), 15_000)
  console.log(`✓ 插件卡片数量：${pluginCount}`)
  const largeFilesEntry = await waitFor('large-files 概览卡片入口', async () => evaluate(`(() => {
    const card = document.querySelector('.plugin-card[data-plugin-id="large-files"]')
    if (!card) return undefined
    const button = [...card.querySelectorAll('button')].find((item) => item.textContent?.includes('查看概览卡片'))
    return button ? button.textContent?.trim() : undefined
  })()`), 10_000)
  console.log('✓ large-files 2.0 声明式卡片入口：', largeFilesEntry)

  await new Promise((resolve) => setTimeout(resolve, 600))

  if (errors.length) {
    console.log(`\n❌ 捕获到 ${errors.length} 条错误：`)
    for (const error of [...new Set(errors)].slice(0, 20)) console.log('  -', error)
    shutdown(1)
  } else {
    // 主题切换：默认亮色 → 点击切到暗色 → 再切回亮色
  const themeBefore = await evaluate("document.documentElement.classList.contains('dark')")
  await evaluate("document.querySelector('.theme-toggle')?.click()")
  await new Promise((resolve) => setTimeout(resolve, 500))
  const themeAfter = await evaluate("document.documentElement.classList.contains('dark')")
  console.log(`✓ 主题切换：${themeBefore ? 'dark' : 'light'} → ${themeAfter ? 'dark' : 'light'}`)
  await capture('theme-dark')
  await evaluate("document.querySelector('.theme-toggle')?.click()")
  await new Promise((resolve) => setTimeout(resolve, 300))
  const themeBack = await evaluate("document.documentElement.classList.contains('dark')")
  console.log(`✓ 主题切回：${themeBack ? 'dark' : 'light'}`)
  // 侧边栏折叠：68px 窄轨道、图标仍在、文字标签隐藏，点击可达
  const isCollapsed = () => evaluate("document.querySelector('.sidebar')?.classList.contains('collapsed') ?? false")
  if (await isCollapsed()) {
    await evaluate("document.querySelector('.sidebar-toggle')?.click()")
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  await evaluate("document.querySelector('.sidebar-toggle')?.click()")
  // 宽度有 180ms 过渡：轮询到稳定值，避免用固定 sleep 抢在动画中间测到旧宽度
  const railWidth = await waitFor(
    '侧边栏折叠到 68px',
    async () => {
      const width = await evaluate("Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? -1)")
      return width > 0 && width <= 100 ? width : undefined
    },
    5_000,
  )
  const icons = await evaluate("document.querySelectorAll('.sidebar .nav-item .cc-icon').length")
  const labels = await evaluate("document.querySelectorAll('.sidebar .nav-label').length")
  await evaluate("document.querySelector('.sidebar [data-area=\"plugins\"]')?.click()")
  await new Promise((resolve) => setTimeout(resolve, 400))
  const railHash = await evaluate("location.hash")
  console.log(`✓ 折叠轨道：宽度=${railWidth}px，图标数=${icons}，文字标签=${labels}（应为 0），点击后 hash=${railHash}`)
  if (railWidth > 100) {
    const debug = await evaluate(`(() => { const el = document.querySelector('.sidebar'); const cs = getComputedStyle(el); return { cls: el.className, attrs: [...el.attributes].map(a => a.name), w: cs.width, basis: cs.flexBasis, v: cs.getPropertyValue('--sidebar-width'), inline: el.getAttribute('style'), count: document.querySelectorAll('.sidebar').length } })()`)
    console.log('折叠调试：', JSON.stringify(debug))
    throw new Error(`折叠后侧边栏宽度异常：${railWidth}`)
  }
  if (icons < 7) throw new Error(`折叠后图标缺失：${icons}`)
  if (labels !== 0) throw new Error(`折叠后仍有文字标签：${labels}`)
  await capture("rail")
  await evaluate("document.querySelector('.sidebar-toggle')?.click()")
  const expandedWidth = await waitFor(
    '侧边栏展开到 232px',
    async () => {
      const width = await evaluate("Math.round(document.querySelector('.sidebar')?.getBoundingClientRect().width ?? -1)")
      return width > 200 ? width : undefined
    },
    5_000,
  )
  const expandedLabels = await evaluate("document.querySelectorAll('.sidebar .nav-label').length")
  console.log(`✓ 侧边栏展开：宽度=${expandedWidth}px，文字标签=${expandedLabels} 项`)
  if (expandedWidth < 200 || expandedLabels < 7) throw new Error('侧边栏展开后宽度/标签异常')

  // 搜索（Ctrl+K 聚焦 → 输入过滤 → Esc 清空）与 Alt+数字快捷键
  await pressKey('k', 'KeyK', 75, 2)
  await new Promise((resolve) => setTimeout(resolve, 150))
  const searchFocused = await evaluate("document.activeElement?.classList?.contains('nav-search-input') ?? false")
  await evaluate(
    `(() => { const input = document.querySelector('.nav-search-input'); if (!input) return false; input.value = '插件'; input.dispatchEvent(new Event('input', { bubbles: true })); return true })()`,
  )
  await new Promise((resolve) => setTimeout(resolve, 200))
  const filteredCount = await evaluate("document.querySelectorAll('.sidebar .nav-item').length")
  await pressKey('Escape', 'Escape', 27)
  await new Promise((resolve) => setTimeout(resolve, 200))
  const clearedCount = await evaluate("document.querySelectorAll('.sidebar .nav-item').length")
  await pressKey('Escape', 'Escape', 27)
  await new Promise((resolve) => setTimeout(resolve, 120))
  const searchBlurred = await evaluate("!document.activeElement?.classList?.contains('nav-search-input')")
  await pressKey('2', 'Digit2', 50, 1)
  await waitFor('Alt+2 切换到清理页', async () => (await evaluate('location.hash')) === '#clean', 5000)
  console.log(`✓ 侧边栏搜索：真实按键 Ctrl+K 聚焦=${searchFocused}，过滤后=${filteredCount} 项，Esc 清空=${clearedCount} 项、再 Esc 失焦=${searchBlurred}；Alt+2 → #clean`)
  if (!searchFocused) throw new Error('Ctrl+K 未聚焦搜索框')
  if (filteredCount <= 0 || filteredCount >= clearedCount) throw new Error(`搜索过滤异常：${filteredCount}/${clearedCount}`)
  if (!searchBlurred) throw new Error('第二次 Esc 未让搜索框失焦')
  // 搜索键盘流：↓ 把焦点移到首个结果 → Enter 打开该页面
  await pressKey('k', 'KeyK', 75, 2)
  await new Promise((resolve) => setTimeout(resolve, 150))
  await evaluate(`(() => { const input = document.querySelector('.nav-search-input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, '插件'); input.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
  await new Promise((resolve) => setTimeout(resolve, 200))
  await pressKey('ArrowDown', 'ArrowDown', 40)
  const navFocused = await evaluate("document.activeElement?.classList?.contains('nav-item') ?? false")
  if (!navFocused) throw new Error('搜索框按 ↓ 未聚焦首个导航结果')
  await pressKey('Enter', 'Enter', 13)
  await waitFor('搜索 ↓+Enter 打开插件页', async () => (await evaluate('location.hash')) === '#plugins', 6000)
  // Alt+↑/↓ 按区域顺序切换
  await pressKey('ArrowDown', 'ArrowDown', 40, 1)
  await waitFor('Alt+↓ 到 AI 插件工坊', async () => (await evaluate('location.hash')) === '#workshop', 6000)
  await pressKey('ArrowUp', 'ArrowUp', 38, 1)
  await waitFor('Alt+↑ 回插件页', async () => (await evaluate('location.hash')) === '#plugins', 6000)
  // Alt+1…7 全量区域快捷键
  const shortcutAreas = ['overview', 'clean', 'plugins', 'workshop', 'ai', 'history', 'settings']
  for (let index = 0; index < shortcutAreas.length; index++) {
    const digit = String(index + 1)
    await pressKey(digit, 'Digit' + digit, 48 + index + 1, 1)
    await waitFor(`Alt+${digit} 到 ${shortcutAreas[index]}`, async () => (await evaluate('location.hash')) === '#' + shortcutAreas[index], 6000)
  }
  await evaluate("document.querySelector('.brand')?.click()")
  await waitFor('点击品牌返回概览', async () => (await evaluate('location.hash')) === '#overview', 6000)
  console.log('✓ 键盘导航：Ctrl+K→↓→Enter 打开插件页；Alt+↑/↓ 往返；Alt+1…7 全部 7 个区域；品牌点击回概览')

  console.log('\n✅ 界面端到端检查通过：7 个页面渲染正常、侧边栏交互（折叠/搜索/快捷键）正常、扫描全链路成功、无 JS 异常')
    shutdown(0)
  }
} catch (error) {
  console.log('\n❌ E2E 失败：', error instanceof Error ? error.message : error)
  if (mainLog.length) console.log('主进程输出：\n' + mainLog.join('').slice(-2000))
  if (errors.length) {
    console.log('页面错误：')
    for (const item of [...new Set(errors)].slice(0, 20)) console.log('  -', item)
  }
  shutdown(1)
}
