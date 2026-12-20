/**
 * CordClean 逐页布局审计（v0.31.0，真实 Electron + CDP）。
 *
 * 覆盖：7 个宿主页面 × 亮/暗 × 宽/中/窄视口，检查：
 * - 页面无横向溢出，卡片/网格不超出内容区；
 * - 卡片 R20（设置卡片与全部断点）、0.5px 发丝线由语义层定义；
 * - 设置网格 2 列 ↔ 1 列；模式弹窗 R28、0 边框 + 0.5px elevation、窄屏不越界。
 *
 * 用法：node scripts/e2e-layout-audit.mjs [--shots <dir>]
 * 重要：960 / 600 宽度是 CDP `Emulation.setDeviceMetricsOverride` 的 Web 响应式
 * viewport 模拟，不是原生窗口尺寸（Electron 桌面壳 minWidth=1080）。模拟不会改变
 * 原生窗口表面；若窗口可见，未绘制的右侧/底部会露出 BrowserWindow 的深色底
 * （#0b0f16），看起来像“黑块”。因此本脚本以 CORDCLEAN_E2E_HIDDEN=1 在后台渲染，
 * 不在用户桌面显示测试窗口；同时清空 device metrics override 以恢复默认视口。
 * 只读真实应用页面；不执行扫描、清理或设置保存。使用独立临时数据目录。
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import WebSocket from 'ws'

const root = process.cwd()
const port = 9345
const dataDir = mkdtempSync(path.join(os.tmpdir(), 'cordclean-layout-'))
const shotArg = process.argv.indexOf('--shots')
const shotDir = shotArg >= 0 ? path.resolve(process.argv[shotArg + 1] ?? '.run/layout-audit') : ''
if (shotDir) mkdirSync(shotDir, { recursive: true })

const child = spawn(path.join(root, 'node_modules/electron/dist/electron.exe'), [
  path.join(root, 'apps/desktop/dist/main.mjs'), `--remote-debugging-port=${port}`,
], {
  env: { ...process.env, CORDCLEAN_DATA: dataDir, CORDCLEAN_LOG: 'warn', CORDCLEAN_E2E_HIDDEN: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
const mainLog = []
child.stdout.on('data', (chunk) => mainLog.push(String(chunk)))
child.stderr.on('data', (chunk) => mainLog.push(String(chunk)))

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let socket
let messageId = 0
const pending = new Map()
const pageErrors = []

function send(method, params = {}) {
  const id = ++messageId
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`CDP 超时：${method}`))
    }, 30_000)
    pending.set(id, {
      resolve: (value) => { clearTimeout(timer); resolve(value) },
      reject: (error) => { clearTimeout(timer); reject(error) },
    })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression, awaitPromise = false) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true })
  if (result.exceptionDetails) throw new Error('页面脚本异常：' + (result.exceptionDetails.exception?.description ?? result.exceptionDetails.text))
  return result.result?.value
}

async function waitFor(description, fn, timeoutMs = 30_000, interval = 250) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const value = await fn()
    if (value) return value
    await sleep(interval)
  }
  throw new Error(`等待超时：${description}`)
}

async function capture(name) {
  if (!shotDir) return
  const result = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(path.join(shotDir, `${name}.png`), Buffer.from(result.data, 'base64'))
}

const PAGES = ['overview', 'clean', 'plugins', 'workshop', 'ai', 'history', 'settings']
const MODES = [
  { name: 'light-wide', width: 1304, height: 841, theme: 'light' },
  { name: 'dark-wide', width: 1304, height: 841, theme: 'dark' },
  { name: 'light-mid', width: 960, height: 800, theme: 'light' },
  { name: 'light-narrow', width: 600, height: 900, theme: 'light' },
  { name: 'dark-narrow', width: 600, height: 900, theme: 'dark' },
]

async function setViewport(mode) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: mode.width,
    height: mode.height,
    deviceScaleFactor: 1,
    mobile: false,
  })
}

async function setTheme(theme) {
  const isDark = await evaluate("document.documentElement.classList.contains('dark')")
  if ((theme === 'dark') !== isDark) {
    await evaluate("document.querySelector('.theme-toggle')?.click()")
    await waitFor(`主题切到 ${theme}`, async () => evaluate(`document.documentElement.classList.contains('dark') === ${theme === 'dark'}`), 4_000)
  }
  await sleep(180)
}

async function navigate(page) {
  const clicked = await evaluate(`(() => { const el = document.querySelector('[data-area="${page}"]'); if (!el) return false; el.click(); return true })()`)
  if (!clicked) throw new Error(`侧边栏缺少区域：${page}`)
  await waitFor(`页面 ${page}`, async () => (await evaluate('location.hash')) === `#${page}`, 5_000)
  await sleep(850)
}

async function auditPage(page, mode) {
  const data = await evaluate(`(() => {
    const issues = []
    const innerWidth = window.innerWidth
    const docOverflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth
    if (docOverflow > 1) issues.push('文档横向溢出 ' + Math.round(docOverflow) + 'px')
    const pageRoot = document.querySelector('.cc-page, .workshop-page')
    if (!pageRoot) issues.push('缺少页面根容器')
    const content = document.querySelector('.content')
    if (pageRoot && content) {
      const cr = content.getBoundingClientRect(), pr = pageRoot.getBoundingClientRect()
      if (pr.left < cr.left - 1 || pr.right > cr.right + 1) issues.push('页面根超出内容区')
    }
    const cards = [...document.querySelectorAll('.cc-page .cc-card, .workshop-page .cc-card')]
      .filter((el) => el.offsetWidth > 0 && el.offsetHeight > 0)
    const radii = new Set(), borders = new Set()
    const cardOffenders = []
    for (const card of cards) {
      const r = card.getBoundingClientRect()
      const cs = getComputedStyle(card)
      radii.add(Math.round(parseFloat(cs.borderTopLeftRadius)))
      borders.add(cs.borderTopWidth)
      if (r.right > innerWidth + 1 || r.left < -1) cardOffenders.push((card.className || 'card').toString().slice(0, 60))
    }
    if (cardOffenders.length) issues.push('卡片越出视口：' + cardOffenders.slice(0, 4).join(' | '))
    for (const radius of radii) if (radius !== 20) issues.push('卡片圆角非 R20：' + [...radii].join(','))
    for (const border of borders) if (border !== '0.5px' && border !== '1px') issues.push('卡片边框非 0.5px 语义发丝线：' + [...borders].join(','))
    for (const sel of ['.settings-grid', '.plugin-grid', '.cc-grid', '.cc-grid-2', '.cc-grid-3', '.cc-grid-4']) {
      for (const grid of document.querySelectorAll(sel)) {
        if (grid.offsetWidth > 0 && grid.scrollWidth > grid.clientWidth + 1) issues.push(sel + ' 横向溢出')
      }
    }
    let settingsCols = null
    let settingsCardRadii = []
    const settingsGrid = document.querySelector('.settings-grid')
    if (settingsGrid) {
      settingsCols = getComputedStyle(settingsGrid).gridTemplateColumns.split(' ').filter(Boolean).length
      settingsCardRadii = [...settingsGrid.querySelectorAll(':scope > .cc-card')].map((el) => Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius)))
      if (settingsCols !== (innerWidth >= 1200 ? 2 : 1)) issues.push('设置网格列数异常：' + settingsCols + ' @' + innerWidth)
      for (const radius of settingsCardRadii) if (radius !== 20) issues.push('设置卡片圆角非 R20：' + radius)
    }
    const pageTitle = document.querySelector('.cc-page-title, .workshop-head')
    let titleOverflow = false
    if (pageTitle) {
      for (const child of pageTitle.children) {
        const r = child.getBoundingClientRect()
        if (r.right > innerWidth + 1 || r.left < -1) titleOverflow = true
      }
      if (titleOverflow) issues.push('页面标题区越出视口')
    }
    const sidebar = document.querySelector('.sidebar')?.getBoundingClientRect()
    const topbar = document.querySelector('.topbar')?.getBoundingClientRect()
    const sidebarWidth = sidebar ? Math.round(sidebar.width) : null
    const expectedSidebar = innerWidth <= 900 ? 68 : 232
    if (sidebarWidth !== null && Math.abs(sidebarWidth - expectedSidebar) > 1) issues.push('侧栏宽度异常：' + sidebarWidth + '（期望 ' + expectedSidebar + '）')
    return {
      innerWidth, innerHeight: window.innerHeight, docOverflow: Math.round(docOverflow),
      cards: cards.length, radii: [...radii], borders: [...borders], settingsCols, settingsCardRadii,
      titleOverflow, sidebar: sidebarWidth, topbarHeight: topbar ? Math.round(topbar.height) : null,
      issues: [...new Set(issues)],
    }
  })()`)
  return data
}

async function auditModal() {
  await setViewport({ width: 1304, height: 841 })
  await sleep(250)
  await setTheme('light')
  await navigate('settings')
  const opened = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('.cc-page-title .el-button')].find((el) => el.textContent.trim() === '导入')
    if (!btn) return false
    btn.click()
    return true
  })()`)
  if (!opened) throw new Error('未找到设置页「导入」按钮')
  await waitFor('导入设置弹窗', async () => evaluate("!!document.querySelector('.el-dialog .cc-detail-markdown, .el-dialog .cc-input, .el-dialog')"), 10_000)
  await sleep(300)
  const inspect = async (label) => evaluate(`(() => {
    const dialog = document.querySelector('.el-dialog')
    if (!dialog) return { error: 'no dialog' }
    const r = dialog.getBoundingClientRect()
    const cs = getComputedStyle(dialog)
    return {
      label: ${JSON.stringify(label)}, innerWidth: window.innerWidth,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      radius: Math.round(parseFloat(cs.borderTopLeftRadius)), borderTopWidth: cs.borderTopWidth,
      boxShadow: cs.boxShadow, maxWidth: cs.maxWidth,
      fits: r.left >= -1 && r.right <= window.innerWidth + 1,
    }
  })()`)
  const wide = await inspect('wide')
  await capture('modal-import-wide')
  await setViewport({ width: 600, height: 900 })
  await sleep(350)
  const narrow = await inspect('narrow')
  await capture('modal-import-narrow')
  const issues = []
  for (const value of [wide, narrow]) {
    if (value.error) { issues.push(value.label + ': 弹窗缺失'); continue }
    if (value.radius !== 28) issues.push(`${value.label}: 弹窗圆角 ${value.radius} != 28`)
    if (value.borderTopWidth !== '0px') issues.push(`${value.label}: 弹窗仍有 border:${value.borderTopWidth}`)
    if (!/0\.5px/.test(value.boxShadow)) issues.push(`${value.label}: elevation 未包含 0.5px 发丝线`)
    if (!value.fits) issues.push(`${value.label}: 弹窗越出视口`)
  }
  await evaluate("document.querySelector('.el-dialog__headerbtn')?.click()")
  await waitFor('导入弹窗关闭', async () => evaluate(`![...document.querySelectorAll('.el-dialog')].some((el) => getComputedStyle(el).display !== 'none' && el.offsetParent !== null)`), 5_000)
  await setViewport({ width: 1304, height: 841 })
  return { wide, narrow, issues }
}

async function main() {
  const target = await waitFor('DevTools 端口', async () => {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      return list.find((item) => item.type === 'page' && /index\.html|localhost/.test(item.url))
    } catch {
      return undefined
    }
  }, 40_000)
  socket = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false })
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })
  socket.on('message', (raw) => {
    const message = JSON.parse(String(raw))
    if (message.id && pending.has(message.id)) {
      const task = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) task.reject(new Error(message.error.message))
      else task.resolve(message.result)
      return
    }
    if (message.method === 'Runtime.exceptionThrown') pageErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text)
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') pageErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
  })
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Page.enable')
  await waitFor('界面挂载', async () => evaluate('!!document.querySelector(".sidebar")'), 40_000)
  await evaluate(`(() => { try { for (const key of ['cordclean.clean.view', 'cordclean.nav.collapsed', 'cordclean.nav.groups', 'cordclean.nav.lastPage']) localStorage.removeItem(key) } catch {} location.hash = '#overview'; return true })()`)
  await sleep(1200)

  const rows = []
  const violations = []
  for (const mode of MODES) {
    await setViewport(mode)
    await sleep(250)
    await setTheme(mode.theme)
    for (const page of PAGES) {
      await navigate(page)
      // 隐藏窗口下 CSS 过渡可能延迟到下一次绘制才推进；等侧栏响应式宽度落定再测量。
      await waitFor(`侧栏宽度稳定（${mode.name}/${page}）`, async () => {
        const state = await evaluate("({ innerWidth: window.innerWidth, width: document.querySelector('.sidebar')?.getBoundingClientRect().width ?? 0 })")
        const expected = state.innerWidth <= 900 ? 68 : 232
        return Math.abs(state.width - expected) <= 1
      }, 4_000)
      const result = await auditPage(page, mode)
      const row = { mode: mode.name, page, ...result }
      rows.push(row)
      await capture(`${mode.name}-${page}`)
      if (row.issues.length) violations.push(`${mode.name}/${page}: ${row.issues.join('；')}`)
      console.log(`${row.issues.length ? '✗' : '✓'} ${mode.name}/${page} cards=${row.cards} R=${row.radii.join('/')} overflow=${row.docOverflow}${row.settingsCols ? ` settingsCols=${row.settingsCols}` : ''}`)
    }
  }
  await setTheme('light')
  const modal = await auditModal()
  if (modal.issues.length) violations.push(...modal.issues.map((issue) => `modal: ${issue}`))
  console.log(`✓ modal wide=R${modal.wide.radius} fits=${modal.wide.fits}; narrow=R${modal.narrow.radius} fits=${modal.narrow.fits}`)
  // 视口模拟只在隐藏测试窗口内使用；结束时清空 override，避免任何残留。
  await send('Emulation.clearDeviceMetricsOverride')

  const report = { generatedAt: new Date().toISOString(), modes: MODES, rows, modal: { wide: modal.wide, narrow: modal.narrow, issues: modal.issues }, pageErrors, violations }
  if (shotDir) writeFileSync(path.join(shotDir, 'audit.json'), JSON.stringify(report, null, 2), 'utf8')
  if (violations.length || pageErrors.length) {
    console.error('\n布局审计失败：')
    for (const issue of [...violations, ...pageErrors.map((error) => `JS: ${error}`)]) console.error('  - ' + issue)
    throw new Error('布局审计未通过')
  }
  console.log(`\n✅ 布局审计通过：${rows.length} 个页面状态 + 亮/暗模式弹窗；无横向溢出，卡片 R20，弹窗 R28`)
}

function shutdown(code) {
  try { socket?.close() } catch {}
  try { spawn('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) } catch {}
  try { rmSync(dataDir, { recursive: true, force: true }) } catch {}
  process.exit(code)
}

try {
  await main()
  shutdown(0)
} catch (error) {
  console.error('\n❌ 布局审计失败：', error instanceof Error ? error.message : error)
  if (mainLog.length) console.error(mainLog.join('').slice(-1500))
  shutdown(1)
}
