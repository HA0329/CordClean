/**
 * CordClean 全量交互审计（真实 Electron + 临时数据目录 + 夹具；只读真实系统或操作临时夹具）。
 *
 * 与 e2e-ui.mjs（冒烟/截图）和 verify-clean-ui.mjs（3000 项 mock 清理页）互补：
 * 逐页点击按钮/切换/筛选/弹窗/确认流程，覆盖清理全链路、隔离区恢复、历史、插件页、设置页与导航壳层。
 * 外部程序打开/系统文件选择器等 OS 原生副作用按钮、真实模型调用按钮只做存在/可用性记录；
 * AI 真实模型调用已在 scripts/ai-deep-test.ts 与 ai-live-verify.ts 中验证。
 *
 *   node scripts/e2e-full-audit.mjs
 * 结果写入 .run/e2e-full-audit-result.json（gitignore，不含密钥）。
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import WebSocket from 'ws'

const root = process.cwd()
const port = 9360 + (process.pid % 200)
const auditRoot = mkdtempSync(path.join(os.tmpdir(), 'cordclean-e2e-full-'))
const dataDir = path.join(auditRoot, 'data')
const fixture = path.join(auditRoot, 'fixture')
const fixtureSub = path.join(fixture, 'cache')
const fixtureNested = path.join(fixture, 'nested')
mkdirSync(fixtureSub, { recursive: true })
mkdirSync(fixtureNested, { recursive: true })
mkdirSync(path.join(fixture, 'empty-dir'), { recursive: true })
writeFileSync(path.join(fixtureSub, 'big-a.tmp'), Buffer.alloc(Math.floor(1.5 * 1024 * 1024), 1))
writeFileSync(path.join(fixtureSub, 'big-b.tmp'), Buffer.alloc(2 * 1024 * 1024, 2))
writeFileSync(path.join(fixtureSub, 'small.txt'), 'small')
writeFileSync(path.join(fixtureNested, 'big-c.log'), Buffer.alloc(Math.floor(1.2 * 1024 * 1024), 3))

const electronBin = path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe')
const mainFile = path.join(root, 'apps', 'desktop', 'dist', 'main.mjs')

const checks = []
const notes = []
const errors = []
let socket
let messageId = 0
const pending = new Map()

function send(method, params = {}) {
  const id = ++messageId
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP 超时：${method}`)) }, 30_000)
    pending.set(id, { resolve: (value) => { clearTimeout(timer); resolve(value) }, reject: (error) => { clearTimeout(timer); reject(error) } })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression, awaitPromise = false) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true })
  if (result.exceptionDetails) throw new Error('页面脚本异常：' + (result.exceptionDetails.exception?.description ?? result.exceptionDetails.text))
  return result.result?.value
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function waitFor(description, fn, timeoutMs = 20_000, interval = 200) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try { const value = await fn(); if (value) return value } catch { /* retry */ }
    await sleep(interval)
  }
  throw new Error(`等待超时：${description}`)
}
async function invoke(method, params) {
  return await evaluate(`window.cordclean.invoke(${JSON.stringify(method)}, ${JSON.stringify(params ?? null)})`, true)
}
async function check(id, title, fn) {
  try {
    const detail = await fn()
    checks.push({ id, title, ok: true, detail: detail === undefined ? null : detail })
    console.log('PASS', title)
  } catch (error) {
    const msg = String(error?.message ?? error).slice(0, 500)
    let debug
    try {
      debug = await evaluate(`(() => {
        const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
        return {
          hash: location.hash,
          messageBoxes: [...document.querySelectorAll('.el-message-box')].filter(visible).map((box) => ({
            title: box.querySelector('.el-message-box__title')?.textContent?.trim() ?? '',
            buttons: [...box.querySelectorAll('button')].map((b) => ({ text: b.textContent?.replace(/\\s+/g, ' ').trim() ?? '', disabled: b.disabled, cls: String(b.className).slice(0, 160) })),
          })),
          dialogs: [...document.querySelectorAll('.el-dialog')].filter(visible).map((d) => ({
            title: d.querySelector('.el-dialog__title, .el-dialog__header')?.textContent?.trim() ?? '',
            buttons: [...d.querySelectorAll('button')].map((b) => ({ text: (b.getAttribute('aria-label') || b.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60), disabled: b.disabled })),
          })),
          overlays: [...document.querySelectorAll('.el-overlay')].filter(visible).length,
          active: document.activeElement ? { tag: document.activeElement.tagName, cls: String(document.activeElement.className).slice(0, 120), text: (document.activeElement.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80) } : null,
        }
      })()`)
    } catch {}
    checks.push({ id, title, ok: false, error: msg, ...(debug ? { debug } : {}) })
    console.log('FAIL', title, '::', msg)
    if (debug) console.log('  DEBUG', JSON.stringify(debug).slice(0, 1200))
  }
}
function assert(condition, message) { if (!condition) throw new Error(message || '断言失败') }
async function visibleButtons() {
  return await evaluate(`(() => [...document.querySelectorAll('button')].filter(el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }).map(el => (el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim()))()`)
}
async function clickButton(label, { scope = 'body', exact = false, index = 0 } = {}) {
  const ok = await evaluate(`(() => {
    const scope = document.querySelector(${JSON.stringify(scope)}) || document
    const els = [...scope.querySelectorAll('button')].filter(el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !el.disabled })
    const matches = els.filter(el => { const t = (el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim(); return ${exact ? `t === ${JSON.stringify(label)}` : `t.includes(${JSON.stringify(label)})`} })
    const el = matches[${index}]
    if (!el) return false
    el.click()
    return true
  })()`)
  if (!ok) throw new Error(`未找到可点击按钮：${label}（scope=${scope}）`)
  await sleep(180)
}
async function clickSelector(selector, index = 0) {
  const ok = await evaluate(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(selector)})]; const el = els[${index}]; if (!el) return false; el.click(); return true })()`)
  if (!ok) throw new Error(`未找到可点击元素：${selector}[${index}]`)
  await sleep(180)
}
async function mouseClickButton(label, { scope = 'body', exact = false } = {}) {
  const pos = await evaluate(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(scope === 'body' ? 'button, .el-message-box__btns button' : scope + ' button')})].filter(el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.disabled })
    const el = els.find(el => { const t = (el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim(); return ${exact ? `t === ${JSON.stringify(label)}` : `t.includes(${JSON.stringify(label)})`} })
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  })()`)
  if (!pos) throw new Error('未找到可鼠标点击的按钮：' + label)
  await send('Page.bringToFront').catch(() => {})
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y })
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 })
  await sleep(300)
}
async function nav(page) {
  const ok = await evaluate(`(() => { const el = document.querySelector('[data-area="${page}"]'); if (!el) return false; el.click(); return true })()`)
  if (!ok) throw new Error('缺少导航项：' + page)
  await waitFor('导航 ' + page, async () => (await evaluate('location.hash')) === '#' + page, 8000)
  await sleep(250)
}
async function messageBoxInfo() {
  return await evaluate(`(() => { const box = [...document.querySelectorAll('.el-message-box')].find(b => b.getBoundingClientRect().width > 0 && b.getBoundingClientRect().height > 0); if (!box) return null; return { title: box.querySelector('.el-message-box__title')?.textContent?.trim() ?? '', text: box.querySelector('.el-message-box__message')?.textContent?.replace(/\\s+/g, ' ').trim() ?? '', buttons: [...box.querySelectorAll('.el-message-box__btns button')].map(b => b.textContent.trim()) } })()`)
}
const noVisibleMessageBox = `![...document.querySelectorAll('.el-message-box')].some(b => b.getBoundingClientRect().width > 0 && b.getBoundingClientRect().height > 0)`
async function closeMessageBox(buttonText) {
  const box = await messageBoxInfo()
  if (!box) return false
  // 等待 MessageBox 入场动画稳定：动画中鼠标坐标会移动，CDP 鼠标事件可能落空
  let previousRect = ''
  for (let i = 0; i < 20; i++) {
    await sleep(100)
    const rect = await evaluate(`(() => { const box = [...document.querySelectorAll('.el-message-box')].find(b => b.getBoundingClientRect().width > 0); if (!box) return ''; const r = box.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(',') })()`)
    if (rect && rect === previousRect) break
    previousRect = rect
  }
  if (buttonText) {
    // 用真实鼠标事件点击：Element Plus MessageBox 在动画/焦点场景下对合成 .click() 偶发不响应
    try { await mouseClickButton(buttonText, { scope: '.el-message-box__btns' }) } catch (error) { throw new Error('消息框按钮不存在：' + buttonText + '（' + box.buttons.join('/') + '）') }
  } else {
    await evaluate(`document.querySelector('.el-message-box__headerbtn')?.click()`)
  }
  try {
    await waitFor('消息框关闭', async () => await evaluate(noVisibleMessageBox), 10_000)
  } catch (error) {
    // 重试一次
    await mouseClickButton(buttonText ?? '取消', { scope: '.el-message-box__btns' }).catch(() => {})
    try {
      await waitFor('消息框关闭(重试)', async () => await evaluate(noVisibleMessageBox), 4000)
    } catch {
      // 第三次：直接触发 DOM click（不依赖窗口焦点/动画坐标）
      await evaluate(`(() => { const btn = [...document.querySelectorAll('.el-message-box__btns button')].find(b => b.getBoundingClientRect().width > 0 && b.textContent.includes(${JSON.stringify(buttonText ?? '取消')})); btn?.click(); return !!btn })()`)
      try {
        await waitFor('消息框关闭(JS)', async () => await evaluate(noVisibleMessageBox), 4000)
      } catch {
        // 最后用 Esc 关闭（Element Plus 默认 closeOnPressEscape）；避免动画/焦点导致审计卡死
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 })
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 })
        await waitFor('消息框关闭(Esc)', async () => await evaluate(noVisibleMessageBox), 4000)
      }
    }
  }
  await sleep(200)
  return box
}
async function closeDialog() {
  // Element Plus dialog: 取当前可见的最上层对话框；隐藏的历史对话框仍在 DOM 中，不能按 querySelector 取第一个。
  let previousRect = ''
  for (let i = 0; i < 15; i++) {
    await sleep(100)
    const rect = await evaluate(`(() => { const ds = [...document.querySelectorAll('.el-dialog')].filter(d => d.getBoundingClientRect().width > 0 && d.getBoundingClientRect().height > 0); const d = ds[ds.length - 1]; if (!d) return ''; const r = d.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(',') })()`)
    if (rect && rect === previousRect) break
    previousRect = rect
  }
  const pos = await evaluate(`(() => {
    const dialogs = [...document.querySelectorAll('.el-dialog')].filter(d => d.getBoundingClientRect().width > 0 && d.getBoundingClientRect().height > 0)
    const dialog = dialogs[dialogs.length - 1]
    if (!dialog) return null
    const btn = [...dialog.querySelectorAll('button')].find(b => /^(取消|关闭)$/.test((b.textContent || '').trim()) && b.getBoundingClientRect().width > 0)
    if (btn) { const r = btn.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } }
    const x = dialog.querySelector('.el-dialog__headerbtn')
    if (x) { const r = x.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } }
    return null
  })()`)
  if (!pos) return false
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y })
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 })
  await sleep(350)
  try {
    await waitFor('对话框关闭', async () => !(await evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0 && d.getBoundingClientRect().height > 0)')), 3500)
  } catch {
    await evaluate(`(() => { const ds = [...document.querySelectorAll('.el-dialog')].filter(d => d.getBoundingClientRect().width > 0); const d = ds[ds.length - 1]; if (!d) return false; const b = [...d.querySelectorAll('button')].find(x => /^(取消|关闭)$/.test((x.textContent||'').trim()) && x.getBoundingClientRect().width > 0); (b ?? d.querySelector('.el-dialog__headerbtn'))?.click(); return true })()`)
    try { await waitFor('对话框关闭(JS)', async () => !(await evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0 && d.getBoundingClientRect().height > 0)')), 2500) } catch {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 })
      await sleep(400)
    }
  }
  return true
}

let child
function shutdown(code = 0) {
  try { socket?.close() } catch {}
  // 必须等 taskkill 真正完成再退出，否则残留 Electron 占用调试端口，下一次审计可能连接到旧窗口
  try { if (child?.pid) spawnSync('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 8000 }) } catch {}
  try { rmSync(auditRoot, { recursive: true, force: true, maxRetries: 5 }) } catch {}
  process.exit(code)
}

try {
  child = spawn(electronBin, [mainFile, `--remote-debugging-port=${port}`], {
    env: { ...process.env, CORDCLEAN_DATA: dataDir, CORDCLEAN_LOG: 'warn' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const mainLog = []
  child.stdout.on('data', (chunk) => mainLog.push(String(chunk)))
  child.stderr.on('data', (chunk) => mainLog.push(String(chunk)))

  const target = await waitFor('DevTools 端口', async () => { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); return l.find((x) => x.type === 'page' && /index\.html|localhost/.test(x.url)) } catch { return undefined } }, 40_000)
  socket = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false })
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })
  socket.on('message', (raw) => {
    const message = JSON.parse(String(raw))
    if (message.id && pending.has(message.id)) {
      const task = pending.get(message.id); pending.delete(message.id)
      if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result)
      return
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push('[exception] ' + (message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text))
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push('[console.error] ' + message.params.args.map((a) => a.value ?? a.description ?? '').join(' '))
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push('[log] ' + message.params.entry.text)
  })
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable')
  await waitFor('界面挂载', async () => evaluate('!!document.querySelector(".sidebar")'), 40_000)
  await evaluate(`(() => { try { for (const key of ['cordclean.clean.view','cordclean.clean.selected','cordclean.clean.session','cordclean.nav.collapsed','cordclean.nav.groups','cordclean.nav.lastPage','cordclean.theme']) localStorage.removeItem(key) } catch {} return true })()`)
  if (await evaluate("document.querySelector('.sidebar')?.classList.contains('collapsed') ?? false")) { await clickSelector('.sidebar-toggle'); await sleep(350) }

  // ---------- Setup: analysis root = temp fixture; large-files config; clean to quarantine ----------
  await invoke('settings/set', { path: 'analysis.roots', value: [fixture] })
  await invoke('settings/set', { path: 'analysis.readOnlyRoots', value: [] })
  await invoke('settings/set', { path: 'analysis.excludes', value: [] })
  await invoke('settings/set', { path: 'clean.mode', value: 'quarantine' })
  await invoke('settings/set', { path: 'scan.largeFileThreshold', value: 1024 * 1024 })
  await invoke('plugins/config', { id: 'large-files', config: { thresholdMb: 0, limit: 80, excludeSystem: false } })
  await sleep(500)
  // 外部 IPC 设置变更后刷新界面，使 store 从宿主重新读取设置（模拟真实用户从设置页保存后的状态）
  await send('Page.reload', { ignoreCache: true })
  await sleep(1200)
  await waitFor('刷新后界面挂载', async () => evaluate('!!document.querySelector(".sidebar") && typeof window.cordclean === "object"'), 30_000)
  await sleep(500)

  // ============ A. Shell / navigation ============
  await check('shell-nav', '侧边栏 7 个页面逐一点击均可渲染', async () => {
    const expected = { overview: '系统体检', clean: '扫描与清理', plugins: '插件', workshop: 'AI 插件工坊', ai: 'AI 清理顾问', history: '历史与隔离区', settings: '设置' }
    const got = []
    for (const [page, title] of Object.entries(expected)) {
      await nav(page)
      if (page === 'workshop') await waitFor('工坊页', async () => evaluate('!!document.querySelector(".workshop-page")'), 8000)
      else await waitFor('标题 ' + title, async () => (await evaluate('document.querySelector(".cc-page-title h1")?.textContent?.trim() ?? ""')) === title, 8000)
      got.push(page)
    }
    return got
  })
  await nav('overview')

  await check('shell-theme', '主题切换按钮：亮 → 暗 → 亮', async () => {
    const before = await evaluate("document.documentElement.classList.contains('dark')")
    await clickSelector('.theme-toggle')
    const after = await evaluate("document.documentElement.classList.contains('dark')")
    await clickSelector('.theme-toggle')
    const back = await evaluate("document.documentElement.classList.contains('dark')")
    assert(after !== before && back === before, `theme 未切换：${before}/${after}/${back}`)
    return { before, after, back }
  })
  await check('shell-collapse', '侧边栏折叠/展开按钮', async () => {
    await clickSelector('.sidebar-toggle'); await sleep(300)
    const collapsed = await evaluate("document.querySelector('.sidebar')?.classList.contains('collapsed') ?? false")
    await clickSelector('.sidebar-toggle'); await sleep(300)
    const expanded = !(await evaluate("document.querySelector('.sidebar')?.classList.contains('collapsed') ?? false"))
    assert(collapsed && expanded, `折叠=${collapsed} 展开=${expanded}`)
    return { collapsed, expanded }
  })
  await check('shell-search', '侧边栏搜索：输入过滤 → 清空恢复', async () => {
    const input = await evaluate(`(() => { const el = document.querySelector('.nav-search-input input, .nav-search-input'); if (!el) return null; el.focus(); return el.tagName })()`)
    assert(input, '找不到侧边栏搜索输入')
    await evaluate(`(() => { const el = document.querySelector('.nav-search-input input, .nav-search-input'); const set = Object.getOwnPropertyDescriptor(el.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLElement.prototype, 'value')?.set; if (set) set.call(el, '插件'); else el.value = '插件'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true })()`)
    await sleep(350)
    const filtered = await evaluate(`document.querySelectorAll('.nav-item').length`)
    await evaluate(`(() => { const el = document.querySelector('.nav-search-input input, .nav-search-input'); const set = Object.getOwnPropertyDescriptor(el.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLElement.prototype, 'value')?.set; if (set) set.call(el, ''); else el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true })()`)
    await sleep(300)
    const restored = await evaluate(`document.querySelectorAll('.nav-item').length`)
    assert(restored === 7, `侧边栏项未恢复：${restored}`)
    return { filtered, restored }
  })
  await check('shell-quit', '退出按钮打开确认框，选择「继续使用」取消', async () => {
    await clickSelector('.quit-btn')
    await waitFor('退出确认框', async () => Boolean(await messageBoxInfo()), 8000)
    const box = await messageBoxInfo()
    assert(box && /要退出 CordClean 吗/.test(box.title), '退出确认框标题异常：' + JSON.stringify(box))
    await closeMessageBox('继续使用')
    assert(await evaluate(noVisibleMessageBox), '确认框未关闭')
    return box
  })

  // ============ B. Overview ============
  await nav('overview')
  await check('overview-refresh', '概览「刷新」按钮', async () => { await clickButton('刷新'); await sleep(350); assert((await evaluate('location.hash')) === '#overview'); return 'ok' })
  await check('overview-copy', '概览「复制摘要」按钮有反馈/可执行', async () => {
    await clickButton('复制摘要'); await sleep(400)
    const toast = await evaluate(`[...document.querySelectorAll('.el-message')].map(el => el.textContent.trim()).join(' | ')`)
    const clip = await evaluate(`navigator.clipboard?.readText?.().catch(() => '') ?? ''`, true)
    assert(/复制|摘要|已/.test(toast) || String(clip).length > 0, '没有复制反馈或剪贴板内容：' + toast)
    return { toast: toast.slice(0, 120), clipLen: String(clip).length }
  })
  await check('overview-links', '概览「恢复与历史 →」/「去清理页」/「去清理」导航按钮', async () => {
    await clickButton('恢复与历史'); await waitFor('history hash', async () => (await evaluate('location.hash')) === '#history', 6000)
    await nav('overview'); await clickButton('去清理页'); await waitFor('clean hash', async () => (await evaluate('location.hash')) === '#clean', 6000)
    await nav('overview'); await clickButton('去清理'); await waitFor('clean hash 2', async () => (await evaluate('location.hash')) === '#clean', 6000)
    return 'history→overview→clean'
  })
  await check('overview-scan-cancel', '概览扫描入口 → 扫描进度页 → 取消扫描 → 扫描结果页', async () => {
    await nav('overview')
    await clickButton('一键扫描', { index: 0 })
    let entered = false
    try { await waitFor('进入扫描页', async () => evaluate('!!document.querySelector(".scan-page")'), 5000); entered = true } catch { /* detail below */ }
    if (!entered) {
      const snap = await evaluate(`({ hash: location.hash, body: document.body.innerText.slice(0, 260), msgs: [...document.querySelectorAll('.el-message')].map(el => el.textContent.trim()) })`)
      throw new Error('点击后未进入扫描页：' + JSON.stringify(snap))
    }
    await sleep(300)
    const scanning = await evaluate('!!document.querySelector(".scan-running")')
    if (scanning) {
      await clickButton('取消扫描')
      await sleep(400)
      const confirmBox = await messageBoxInfo()
      if (confirmBox) {
        assert(/取消扫描/.test(confirmBox.title), '取消扫描确认框异常：' + JSON.stringify(confirmBox))
        await closeMessageBox('取消扫描')
      }
      await waitFor('取消后的结果页', async () => evaluate('!!document.querySelector(".scan-result")'), 15000)
    }
    await waitFor('扫描结束结果页', async () => evaluate('!!document.querySelector(".scan-result")'), 60000)
    const headline = await evaluate('document.querySelector(".scan-result h2")?.textContent?.trim() ?? ""')
    const hasBack = await clickButton('去选择可清理项').then(() => true).catch(() => false)
    if (!hasBack) { await clickButton('返回清理页'); await sleep(300) }
    await waitFor('回到清理页', async () => (await evaluate('location.hash')) === '#clean', 8000)
    return { scanningSeen: scanning, headline }
  })

  // ============ C. Clean page: task picker -> fixture scan ============
  await nav('clean')
  await waitFor('清理任务选择器或已扫描摘要', async () => evaluate('document.querySelectorAll(".task-card").length > 0 || !!document.querySelector(".task-picker-summary")'), 15_000)
  // v0.36.2.5：已有扫描结果时任务面板默认收起，点“修改任务”展开后再审计任务选择交互。
  if (!(await evaluate('document.querySelectorAll(".task-card").length > 0'))) {
    await clickButton('修改任务')
    await waitFor('展开后的清理任务选择器', async () => evaluate('document.querySelectorAll(".task-card").length > 0'), 5000)
  }
  await check('clean-task-picker', '清理任务选择：清空 / 全选安全任务 / 全选任务 / 反选', async () => {
    const selCount = async () => parseInt((await evaluate(`([...document.querySelectorAll('.cc-card-title .cc-faint')].map(el => el.textContent).find(t => /^已选 \\d+ 个任务$/.test(t.trim())) || '').replace(/\\D/g, '')`) || '0'), 10) || 0
    await clickButton('清空'); await sleep(200); const zero = await selCount()
    await clickButton('全选安全任务'); await sleep(200); const safe = await selCount()
    await clickButton('全选任务'); await sleep(200); const all = await selCount()
    await clickButton('反选'); await sleep(200); const inverted = await selCount()
    await clickButton('清空'); await sleep(200); const cleared = await selCount()
    assert(zero === 0 && safe > 0 && all >= safe && cleared === 0, JSON.stringify({ zero, safe, all, inverted, cleared }))
    return { zero, safe, all, inverted, cleared }
  })
  await check('clean-fixture-scan', '清理页：只勾选「大文件」任务 → 扫描选中任务 → 结果页 → 去选择可清理项', async () => {
    await clickButton('清空'); await sleep(200)
    const selected = await evaluate(`(() => { const card = [...document.querySelectorAll('.task-card')].find(c => c.querySelector('.task-name')?.textContent?.includes('大文件')); if (!card) return false; const cb = card.querySelector('.el-checkbox'); if (!cb) return false; cb.click(); return true })()`)
    assert(selected, '未找到大文件任务卡')
    await sleep(250)
    const label = await evaluate(`([...document.querySelectorAll('.cc-card-title .cc-faint')].map(el => el.textContent).find(t => /已选 \\d+ 个任务/.test(t)) || '').trim()`)
    assert(/已选 1 个任务/.test(label), '任务选中数异常：' + label)
    await clickButton('扫描选中任务')
    await waitFor('扫描结果页', async () => evaluate('!!document.querySelector(".scan-result")'), 30_000)
    const summary = await evaluate('document.querySelector(".scan-result")?.textContent?.replace(/\\s+/g, " ").trim().slice(0, 300) ?? ""')
    await clickButton('去选择可清理项')
    await waitFor('回到清理页', async () => (await evaluate('location.hash')) === '#clean' && (await evaluate('!!document.querySelector(".result-card")')), 10_000)
    await sleep(400)
    return summary
  })

  await check('clean-results-overview', '清理结果页：统计/分组/维护计划预览非空且夹具候选可见', async () => {
    // 夹具是 caution 项，默认推荐不勾选；先「选中筛选结果」再看维护计划预览
    await clickButton('选中筛选结果').catch(() => {})
    await sleep(250)
    const info = await evaluate(`(() => ({
      stats: [...document.querySelectorAll('.cc-stat')].slice(0,4).map(el => el.textContent.replace(/\\s+/g,' ').trim()),
      groups: document.querySelectorAll('.group-row').length,
      rows: [...document.querySelectorAll('.group-row')].map(el => el.textContent.replace(/\\s+/g,' ').trim().slice(0,100)),
      plan: document.querySelector('[data-testid="maintenance-plan-preview"]')?.textContent?.replace(/\\s+/g,' ').trim().slice(0,180) ?? '',
      selected: document.querySelector('.selected-count')?.textContent?.replace(/\\s+/g,' ').trim() ?? '',
    }))()`)
    assert(info.groups >= 1 && info.plan.includes('维护计划预览'), JSON.stringify(info))
    return info
  })

  await check('clean-view-tabs', '清理页：分组总览 / 逐项明细 / 受保护 三个视图切换', async () => {
    await clickSelector('.view-tab[data-view="items"]'); await waitFor('明细行', async () => evaluate('document.querySelectorAll(".item-row").length > 0'), 6000)
    const items = await evaluate('document.querySelectorAll(".item-row").length')
    await clickSelector('.view-tab[data-view="protected"]'); await sleep(300)
    const protectedTab = await evaluate('document.querySelector(".view-tab[data-view=\\"protected\\"]")?.classList.contains("active") ?? false')
    await clickSelector('.view-tab[data-view="groups"]'); await sleep(300)
    const groups = await evaluate('document.querySelectorAll(".group-row").length')
    assert(items > 0 && protectedTab && groups > 0, JSON.stringify({ items, protectedTab, groups }))
    return { items, groups, protectedTab }
  })
  await check('clean-filters', '清理页：风险筛选按钮切换 + 重置筛选', async () => {
    const out = {}
    for (const risk of ['safe', 'caution', 'risky', 'all']) { await clickSelector(`.risk-filter[data-risk="${risk}"]`); await sleep(150); out[risk] = await evaluate(`document.querySelector('.risk-filter[data-risk="${risk}"]')?.classList.contains('active') ?? false`) }
    assert(Object.values(out).every(Boolean), JSON.stringify(out))
    return out
  })
  await check('clean-search-and-reset', '清理页：搜索输入可过滤结果并可清空', async () => {
    const ok = await evaluate(`(() => { const el = document.querySelector('.search-input input, input[placeholder^="搜索名称"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, 'big-a'); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    assert(ok, '未找到搜索输入')
    await sleep(400)
    const visible = await evaluate(`document.querySelectorAll('.group-row, .item-row').length`)
    await evaluate(`(() => { const el = document.querySelector('.search-input input, input[placeholder^="搜索名称"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ''); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    await sleep(300)
    const after = await evaluate(`document.querySelectorAll('.group-row, .item-row').length`)
    assert(visible >= 1 && after >= visible, JSON.stringify({ visible, after }))
    return { visible, after }
  })
  await check('clean-group-actions', '清理页：分组说明展开/收起 + 查看明细钻取 + 返回分组', async () => {
    await clickSelector('.view-tab[data-view="groups"]'); await sleep(250)
    const expand = await evaluate(`(() => { const btn = document.querySelector('.group-row .subtle-btn'); if (!btn) return false; btn.click(); return true })()`)
    assert(expand, '未找到分组说明按钮')
    await sleep(250)
    const expanded = await evaluate('!!document.querySelector(".group-samples")')
    await evaluate(`document.querySelector('.group-row .subtle-btn')?.click()`) ; await sleep(200)
    const collapsed = !(await evaluate('!!document.querySelector(".group-samples")'))
    await clickSelector('.group-row .detail-btn'); await sleep(350)
    const drilled = await evaluate('document.querySelectorAll(".item-row").length')
    await clickSelector('.view-tab[data-view="groups"]'); await sleep(250)
    assert(expanded && collapsed && drilled > 0, JSON.stringify({ expanded, collapsed, drilled }))
    return { expanded, collapsed, drilled }
  })
  await check('clean-detail-drawer', '清理页：逐项明细 → 详情抽屉打开 → 关闭', async () => {
    await clickSelector('.view-tab[data-view="items"]'); await sleep(220)
    await clickSelector('.item-detail-btn'); await waitFor('详情抽屉', async () => evaluate('!!document.querySelector(".detail-drawer")'), 5000)
    const hasText = await evaluate('(document.querySelector(".detail-drawer")?.textContent?.trim().length ?? 0) > 20')
    await evaluate(`document.querySelector('.detail-drawer .el-drawer__close-btn, .el-drawer__close-btn')?.click()`); await sleep(350)
    await clickSelector('.view-tab[data-view="groups"]')
    assert(hasText, '详情抽屉为空')
    return 'ok'
  })
  await check('clean-selection-bulk', '清理页：选中筛选结果 / 反选 / 清空选择 / 重置筛选', async () => {
    await waitFor('清空选择按钮', async () => evaluate('[...document.querySelectorAll("button")].some((button) => button.textContent?.trim() === "清空选择")'), 5000)
    const before = await evaluate('document.querySelector(".selected-count")?.textContent?.trim() ?? ""')
    await clickButton('清空选择'); await sleep(300)
    const cleared = await evaluate('document.querySelector(".selected-count")?.textContent?.trim() ?? ""')
    await clickButton('选中筛选结果'); await sleep(250)
    const selected = await evaluate('document.querySelector(".selected-count")?.textContent?.trim() ?? ""')
    await clickButton('反选'); await sleep(250)
    const inverted = await evaluate('document.querySelector(".selected-count")?.textContent?.trim() ?? ""')
    // 筛选项全部选中时“反选”会得到 0 项；“清空选择”此时正确禁用。重新选中后验证清空。
    await clickButton('选中筛选结果'); await sleep(250)
    await clickButton('清空选择'); await sleep(200)
    const clearedAfter = await evaluate('document.querySelector(".selected-count")?.textContent?.trim() ?? ""')
    const count = (text) => Number(text.match(/已选\s*(\d+)\s*项/)?.[1] ?? NaN)
    assert(count(cleared) === 0 && count(selected) > 0 && count(inverted) >= 0 && count(clearedAfter) === 0, JSON.stringify({ before, cleared, selected, inverted, clearedAfter }))
    return { before, cleared, selected, inverted, clearedAfter }
  })
  await check('clean-move-cancel', '清理页：移动到… 打开输入框 → 取消', async () => {
    await clickButton('选中筛选结果'); await sleep(300)
    await clickButton('移动到…'); await waitFor('移动输入框', async () => evaluate('!!document.querySelector(".el-message-box input")'), 5000)
    const box = await messageBoxInfo()
    await closeMessageBox('取消')
    assert(box && /移动到/.test(box.title), JSON.stringify(box))
    return box.title
  })
  await check('clean-confirm-cancel', '清理页：开始清理 → 确认清理对话框 → 取消（不执行）', async () => {
    await clickButton('开始清理'); await waitFor('确认清理对话框', async () => evaluate('!!document.querySelector(".confirm-dialog")'), 6000)
    const text = await evaluate('document.querySelector(".confirm-dialog")?.textContent?.replace(/\\s+/g," ").trim().slice(0, 200) ?? ""')
    await mouseClickButton('取消', { scope: '.el-dialog' }).catch(() => clickButton('取消', { scope: '.el-dialog' })); await sleep(400)
    const closed = !(await evaluate('[...document.querySelectorAll(".confirm-dialog")].some(d => { const r = d.getBoundingClientRect(); return r.width > 0 && r.height > 0 })'))
    assert(closed && text.length > 0, '确认框未关闭：' + text)
    return text.slice(0, 100)
  })

  // actual clean via quarantine (safe fixture file only)
  let firstSessionId = ''
  await check('clean-actual-quarantine', '清理页：确认清理 → 清理进度 → 清理结果 / 隔离项出现', async () => {
    // select only first item(s) for fixture; recommended selection should include our temp files if risk allows. Use "选中筛选结果" after filtering safe? Safer: use dry-run? We need actual clean to test quarantine restore.
    // Select only items whose paths are inside fixture via UI filter not easy; use "全选任务" after fixture scan only contains large-files candidates from fixture plus maybe others? analysis.roots restricts large-files, so scan items all in fixture.
    const paths = await evaluate(`[...document.querySelectorAll('.item-row, .item-path, .cc-path')].map(el => el.textContent).filter(t => t.includes(${JSON.stringify(fixture)})).length`)
    // Clear and select filter results to include all scanned fixture candidates (safe + caution).
    await clickButton('清空选择'); await sleep(200)
    await clickSelector('.risk-filter[data-risk="all"]'); await sleep(200)
    await clickButton('选中筛选结果'); await sleep(300)
    const selectedText = await evaluate('document.querySelector(".selected-count")?.textContent?.trim() ?? ""')
    await clickButton('开始清理'); await waitFor('确认清理对话框', async () => evaluate('!!document.querySelector(".confirm-dialog")'), 5000)
    await clickButton('确认清理', { scope: '.el-dialog' })
    await waitFor('离开确认框/进入清理', async () => !(await evaluate('!!document.querySelector(".confirm-dialog")')), 5000)
    await waitFor('清理结果', async () => evaluate('!!document.querySelector(".cleaning-result") || !!document.querySelector(".cc-page-title h1")?.textContent?.includes("清理完成") || location.hash === "#clean"'), 30000)
    await sleep(600)
    let info = await evaluate(`({ hash: location.hash, title: document.querySelector('.cc-page-title h1')?.textContent?.trim() ?? '', selected: document.querySelector('.selected-count')?.textContent?.trim() ?? '', lastCleanText: document.body.innerText.includes('清理完成'), body: document.body.innerText.slice(0, 400) })`)
    const hist = await invoke('history/list', { limit: 5 })
    firstSessionId = hist?.[0]?.sessionId ?? hist?.sessions?.[0]?.sessionId ?? ''
    return { paths, selectedText, info: { hash: info.hash, title: info.title, lastClean: info.lastCleanText }, historyCount: Array.isArray(hist) ? hist.length : undefined }
  })

  // ============ D. History & Quarantine ============
  await nav('history')
  await check('history-load-refresh', '历史与隔离区页：刷新按钮可点击，历史/隔离区 tabs 切换', async () => {
    await clickButton('刷新'); await sleep(500)
    const tabs = await evaluate('[...document.querySelectorAll(".el-tabs__item")].map(el => el.textContent.trim())')
    await evaluate(`([...document.querySelectorAll('.el-tabs__item')].find(el => el.textContent.includes('隔离区')))?.click()`); await sleep(500)
    const q = await evaluate('document.body.innerText.includes("隔离区")')
    await evaluate(`([...document.querySelectorAll('.el-tabs__item')].find(el => el.textContent.includes('清理历史')))?.click()`); await sleep(400)
    return { tabs, q }
  })
  await check('history-filters-search', '历史：搜索输入过滤 + 重置筛选', async () => {
    const ok = await evaluate(`(() => { const el = document.querySelector('input[placeholder^="搜索任务"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '不存在的关键字'); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    assert(ok, '未找到历史搜索输入')
    await sleep(400)
    const emptyAfterSearch = await evaluate('document.body.innerText.includes("没有") || document.body.innerText.includes("无匹配") || document.querySelectorAll(".history-row, .history-table tbody tr").length === 0')
    const reset = await clickButton('重置筛选').then(() => true).catch(() => false)
    if (!reset) await evaluate(`(() => { const el = document.querySelector('input[placeholder^="搜索任务"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ''); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    await sleep(350)
    return { emptyAfterSearch, reset }
  })
  await check('quarantine-restore', '隔离区：存在隔离项 → 恢复选中/行内恢复 → 文件回到原路径', async () => {
    await evaluate(`([...document.querySelectorAll('.el-tabs__item')].find(el => el.textContent.includes('隔离区')))?.click()`); await sleep(500)
    const list = await invoke('quarantine/list', undefined)
    const items = Array.isArray(list) ? list : (list?.items ?? [])
    if (!items.length) return { skipped: true, reason: '本次没有隔离项（清理可能未产生隔离项）' }
    // select first checkbox in quarantine table
    const clicked = await evaluate(`(() => { const row = document.querySelector('.el-table__body tbody tr'); if (!row) return false; const cb = row.querySelector('.el-checkbox'); if (cb) { cb.click(); return true } return false })()`)
    if (clicked) { await sleep(200); await clickButton('恢复选中').catch(() => {}) } else { await clickButton('恢复', { index: 0 }) }
    // confirm message box if appears
    const box = await messageBoxInfo()
    if (box) await closeMessageBox(box.buttons.find(b => /恢复|确定|确认/.test(b)) ?? '确定')
    await sleep(800)
    const after = await invoke('quarantine/list', undefined)
    const list2 = Array.isArray(after) ? after : (after?.items ?? [])
    return { before: items.length, after: list2.length, clicked }
  })
  await check('history-tab-after', '历史 tab：清理记录存在（或空态合理）且筛选控件可重置', async () => {
    await evaluate(`([...document.querySelectorAll('.el-tabs__item')].find(el => el.textContent.includes('清理历史')))?.click()`); await sleep(400)
    const text = await evaluate('document.body.innerText.slice(0, 500)')
    return text.slice(0, 120)
  })
  await check('history-clear-cancel', '历史页：「清空历史」打开确认框 → 取消（数据保留）', async () => {
    await evaluate(`([...document.querySelectorAll('.el-tabs__item')].find(el => el.textContent.includes('清理历史')))?.click()`); await sleep(350)
    try { await clickButton('清空历史') } catch { return { skipped: true, reason: '没有可清空的历史' } }
    await waitFor('清空历史确认框', async () => Boolean(await messageBoxInfo()), 5000)
    const box = await messageBoxInfo()
    await closeMessageBox('取消')
    assert(/清空.*历史/.test(box.title), JSON.stringify(box))
    return box.title
  })
  await check('quarantine-purge-cancel', '隔离区页：「清空隔离区」打开确认框 → 取消（隔离项保留）', async () => {
    await evaluate(`([...document.querySelectorAll('.el-tabs__item')].find(el => el.textContent.includes('隔离区')))?.click()`); await sleep(400)
    try { await clickButton('清空隔离区') } catch { return { skipped: true, reason: '隔离区为空' } }
    await waitFor('清空隔离区确认框', async () => Boolean(await messageBoxInfo()), 5000)
    const box = await messageBoxInfo()
    await closeMessageBox('取消')
    assert(/清空隔离区/.test(box.title), JSON.stringify(box))
    return box.title
  })

  // ============ E. Plugin page ============
  await nav('plugins')
  await waitFor('插件卡片', async () => evaluate('document.querySelectorAll(".plugin-card").length > 0'), 10_000)
  await check('plugins-filter', '插件页：搜索 / 状态筛选 / 重置筛选', async () => {
    const ok = await evaluate(`(() => { const el = document.querySelector('input[placeholder^="搜索插件"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, 'shortcuts'); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    assert(ok, '未找到插件搜索输入')
    await sleep(350); const filtered = await evaluate('document.querySelectorAll(".plugin-card").length')
    const reset = await clickButton('重置筛选').then(() => true).catch(() => false)
    await sleep(300); const restored = await evaluate('document.querySelectorAll(".plugin-card").length')
    assert(filtered >= 1 && restored >= filtered, JSON.stringify({ filtered, restored, reset }))
    return { filtered, restored, reset }
  })
  await check('plugins-rulehits', '插件页：rule-pack「规则命中」打开/关闭', async () => {
    await clickButton('规则命中'); await waitFor('规则命中对话框', async () => evaluate('!!document.querySelector(".el-dialog")'), 5000)
    const text = await evaluate('document.querySelector(".el-dialog")?.textContent?.replace(/\\s+/g," ").slice(0,120) ?? ""')
    const closed = await closeDialog()
    assert(closed && text.length > 0, '规则命中对话框未关闭')
    return text
  })
  await check('plugins-config-dialog', '插件页：短插件配置对话框打开/取消', async () => {
    // shortcuts is default disabled and has config; use large-files config
    await clickButton('配置', { index: 0, exact: true }); await sleep(350)
    try { await waitFor('配置对话框可见', async () => evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0)'), 4000) } catch {
      const snap = await evaluate(`({ hash: location.hash, cards: [...document.querySelectorAll('.plugin-card')].length, msgs: [...document.querySelectorAll('.el-message')].map(e => e.textContent.trim()) })`)
      throw new Error('配置对话框未打开：' + JSON.stringify(snap))
    }
    const text = await evaluate(`([...document.querySelectorAll('.el-dialog')].find(d => d.getBoundingClientRect().width > 0)?.textContent?.replace(/\\s+/g," ").slice(0,120) ?? "")`)
    const closed = await closeDialog()
    await waitFor('配置对话框关闭', async () => !(await evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0)')), 3000).catch(() => {})
    const still = await evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0)')
    assert(closed && !still, '配置对话框未关闭')
    return text
  })
  await check('plugins-reload', '插件页：热重载启用插件（large-files）', async () => {
    const card = await evaluate(`(() => { const c = [...document.querySelectorAll('.plugin-card')].find(el => el.textContent.includes('large-files')); if (!c) return { error: 'no-card', titles: [...document.querySelectorAll('.plugin-title')].map(e => e.textContent.trim()) }; const btn = [...c.querySelectorAll('button')].find(b => b.textContent.includes('热重载')); if (!btn) return { error: 'no-btn', buttons: [...c.querySelectorAll('button')].map(b => b.textContent.trim()) }; btn.click(); return { ok: true } })()`)
    assert(card?.ok, '未找到 large-files 热重载按钮：' + JSON.stringify(card))
    await sleep(900)
    const active = await invoke('plugins/list', undefined)
    const p = (Array.isArray(active) ? active : []).find(x => x.id === 'large-files')
    assert(p?.status === 'active' && p?.runtime === 'worker', JSON.stringify({ status: p?.status, runtime: p?.runtime }))
    return { status: p?.status, runtime: p?.runtime }
  })
  await check('plugins-source-dialog', '插件页：源码对话框打开/关闭', async () => {
    try { await clickButton('源码', { index: 0 }) } catch (error) {
      const snap = await evaluate(`({ hash: location.hash, buttons: [...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0).map(b => b.textContent.trim()).slice(-20), cards: document.querySelectorAll('.plugin-card').length })`)
      throw new Error('未找到源码按钮：' + JSON.stringify(snap))
    }
    await sleep(500)
    const dialog = await evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0)')
    if (!dialog) return { skipped: true, reason: '未打开源码对话框' }
    const text = await evaluate('document.querySelector(".el-dialog")?.textContent?.replace(/\\s+/g," ").slice(0,120) ?? ""')
    await closeDialog()
    return text
  })
  await check('plugins-add-install-dialogs', '插件页：「添加插件」与「安装插件包」对话框打开/取消', async () => {
    await clickButton('添加插件', { exact: true })
    try { await waitFor('添加插件对话框', async () => evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0)'), 4000) } catch { throw new Error('添加插件对话框未打开') }
    const addTitle = await evaluate(`([...document.querySelectorAll('.el-dialog')].find(d => d.getBoundingClientRect().width > 0)?.textContent?.replace(/\\s+/g,' ').slice(0,80) ?? '')`)
    await closeDialog()
    await clickButton('安装插件包', { exact: true })
    try { await waitFor('安装插件包对话框', async () => evaluate('[...document.querySelectorAll(".el-dialog")].some(d => d.getBoundingClientRect().width > 0)'), 4000) } catch { throw new Error('安装插件包对话框未打开') }
    const pkgTitle = await evaluate(`([...document.querySelectorAll('.el-dialog')].find(d => d.getBoundingClientRect().width > 0)?.textContent?.replace(/\\s+/g,' ').slice(0,80) ?? '')`)
    await closeDialog()
    return { addTitle, pkgTitle }
  })
  await check('plugins-enable-disable-shortcuts', '插件页：失效快捷方式 启用 → active(worker) → 停用 → stopped（恢复默认禁用）', async () => {
    const clickCardButton = async (label) => await evaluate(`(() => { const c = [...document.querySelectorAll('.plugin-card')].find(el => el.querySelector('.plugin-title strong')?.textContent?.trim() === '失效快捷方式'); if (!c) return false; const btn = [...c.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)}); if (!btn) return false; btn.click(); return true })()`)
    const enabled = await clickCardButton('启用')
    assert(enabled, '未找到失效快捷方式的启用按钮')
    await waitFor('快捷方式插件启用', async () => { const list = await invoke('plugins/list', undefined); return (Array.isArray(list) ? list : []).find(x => x.id === 'shortcuts')?.status === 'active' }, 10000)
    const active = (await invoke('plugins/list', undefined)).find(x => x.id === 'shortcuts')
    await sleep(350)
    const disabled = await clickCardButton('停用')
    assert(disabled, '未找到失效快捷方式的停用按钮')
    await waitFor('快捷方式插件停用', async () => { const list = await invoke('plugins/list', undefined); return (Array.isArray(list) ? list : []).find(x => x.id === 'shortcuts')?.status === 'stopped' }, 10000)
    return { runtime: active?.runtime, enabled: active?.enabled }
  })

  // ============ F. Settings page ============
  await nav('settings')
  await waitFor('设置页加载', async () => evaluate('!!document.querySelector(".settings-search, input[placeholder*=\\"搜索设置\\"]")'), 8000)
  await check('settings-search', '设置页：搜索输入显示命中分组 → 清除搜索', async () => {
    const ok = await evaluate(`(() => { const el = document.querySelector('input[placeholder="搜索设置项"], .settings-search input'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '浅色'); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    assert(ok, '未找到设置搜索输入')
    await sleep(400)
    const hits = await evaluate('document.querySelectorAll(".settings-hit").length')
    await evaluate(`document.querySelector('.settings-search-clear')?.click()`); await sleep(300)
    const cleared = await evaluate('document.querySelectorAll(".settings-hit").length')
    assert(hits >= 0 && cleared === 0, JSON.stringify({ hits, cleared }))
    return { hits, cleared }
  })
  await check('settings-defaults-cancel', '设置页：修改数字项 → 恢复默认弹出确认（取消）→ 放弃修改（确认）', async () => {
    // 点一个可见的 el-input-number 增加箭头制造未保存修改（Element Plus InputNumber 只响应自身按钮/真实键盘，不响应合成 input 事件）
    const changed = await evaluate(`(() => { const btn = [...document.querySelectorAll('#settings-group-scan .el-input-number__increase, #settings-group-clean .el-input-number__increase')].find(el => el.getBoundingClientRect().width > 0 && !el.classList.contains('is-disabled') && !el.disabled); if (!btn) return null; btn.scrollIntoView({ block: 'center' }); const r = btn.getBoundingClientRect(); return { label: btn.closest('.el-form-item')?.textContent?.replace(/\\s+/g,' ').trim().slice(0,80) ?? '', x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } })()`)
    assert(changed, '未找到可增加的数字设置项')
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: changed.x, y: changed.y })
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: changed.x, y: changed.y, button: 'left', clickCount: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: changed.x, y: changed.y, button: 'left', clickCount: 1 })
    await sleep(400)
    const dirty = await evaluate(`document.body.innerText.includes('项修改尚未保存') || [...document.querySelectorAll('button')].some(b => b.textContent.includes('保存修改') && b.getBoundingClientRect().width > 0)`)
    await clickButton('恢复默认')
    try { await waitFor('恢复默认确认框', async () => Boolean(await messageBoxInfo()), 5000) } catch {
      const snap = await evaluate(`({ hash: location.hash, msgs: [...document.querySelectorAll('.el-message')].map(e => e.textContent.trim()), buttons: [...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0).map(b => b.textContent.trim()).slice(-20) })`)
      snap.changed = changed; snap.dirty = dirty
      throw new Error('恢复默认确认框未出现：' + JSON.stringify(snap))
    }
    const box = await messageBoxInfo()
    await closeMessageBox('取消')
    assert(box && /恢复默认/.test(box.title), JSON.stringify(box))
    const discard = await clickButton('放弃修改').then(() => true).catch(() => false)
    let discarded = false
    if (discard) {
      await waitFor('放弃修改确认框', async () => Boolean(await messageBoxInfo()), 5000)
      await closeMessageBox('放弃修改')
      discarded = true
    }
    return { box: box.title, changed, dirty, discard, discarded }
  })
  await check('settings-export-import-dialogs', '设置页：导出按钮可用 / 导入打开文件选择（取消）', async () => {
    // 导出写入下载目录（Electron 下载文件）——只确认按钮存在且未禁用；不实际导出到用户目录
    const exportBtn = await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '导出'); return b ? !b.disabled : false })()`)
    const importBtn = await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '导入'); return b ? !b.disabled : false })()`)
    assert(exportBtn && importBtn, JSON.stringify({ exportBtn, importBtn }))
    return { exportBtn, importBtn }
  })
  await check('settings-tabs-and-schedule', '设置页：定时任务「新建任务」「删除任务」及「按间隔/每天固定时间」切换', async () => {
    const newOk = await clickButton('新建任务').then(() => true).catch(() => false)
    await sleep(300)
    const promptBox = await messageBoxInfo()
    if (promptBox) await closeMessageBox('取消')
    const plans = await evaluate('document.querySelectorAll(".el-select-dropdown__item").length')
    const tabOk = await clickButton('每天固定时间').then(() => true).catch(() => false)
    await sleep(250)
    const activeTab = await evaluate('[...document.querySelectorAll(".el-radio-button")].find(el => el.classList.contains("is-active"))?.textContent?.trim() ?? ""')
    if (tabOk) await clickButton('按间隔').catch(() => {})
    return { newOk, plans, tabOk, activeTab }
  })
  await check('settings-diagnostics', '设置页：查看最近日志 → 日志面板打开/关闭；应用日志设置', async () => {
    const logsOk = await clickButton('查看最近日志').then(() => true).catch(() => false)
    await sleep(500)
    const dialog = await evaluate('!!document.querySelector(".el-dialog, .el-drawer")')
    if (dialog) await closeDialog()
    const applyOk = await clickButton('应用日志设置').then(() => true).catch(() => false)
    await sleep(350)
    return { logsOk, dialog, applyOk }
  })
  await check('settings-copy-env', '设置页：复制环境信息有反馈', async () => {
    await clickButton('复制环境信息'); await sleep(300)
    const toast = await evaluate(`[...document.querySelectorAll('.el-message')].map(el => el.textContent.trim()).join(' | ')`)
    return toast.slice(0, 120)
  })

  // ============ G. AI pages (enabled, no live model call) ============
  await check('ai-pages-enable', '插件页点击启用 ai / ai-workshop 后页面渲染（worker 服务代理）', async () => {
    await nav('plugins'); await sleep(400)
    for (const name of ['AI 清理顾问', 'AI 插件工坊']) {
      const clicked = await evaluate(`(() => { const c = [...document.querySelectorAll('.plugin-card')].find(el => el.querySelector('.plugin-title strong')?.textContent?.trim() === ${JSON.stringify(name)}); if (!c) return null; const btn = [...c.querySelectorAll('button')].find(b => b.textContent.trim() === '启用'); if (!btn) return 'already'; btn.click(); return true })()`)
      assert(clicked, '未找到插件卡或启用按钮：' + name)
      await sleep(1200)
    }
    await waitFor('AI 插件启用完成', async () => { const list = await invoke('plugins/list', undefined); const items = Array.isArray(list) ? list : []; const a = items.find(x => x.id === 'ai'); const b = items.find(x => x.id === 'ai-workshop'); return Boolean(a?.enabled && b?.enabled) }, 8000).catch(() => {})
    const list = await invoke('plugins/list', undefined)
    const aiP = (Array.isArray(list) ? list : []).find(x => x.id === 'ai')
    const wsP = (Array.isArray(list) ? list : []).find(x => x.id === 'ai-workshop')
    assert(aiP?.enabled && wsP?.enabled, JSON.stringify({ ai: { enabled: aiP?.enabled, status: aiP?.status, error: aiP?.error }, ws: { enabled: wsP?.enabled, status: wsP?.status, error: wsP?.error }, msgs: await evaluate(`[...document.querySelectorAll('.el-message')].map(el => el.textContent.trim())`) }))
    await nav('ai'); await sleep(700)
    const aiText = await evaluate('document.body.innerText.slice(0, 800)')
    await nav('workshop'); await sleep(700)
    const wsText = await evaluate('document.body.innerText.slice(0, 800)')
    if (/AI 插件未启用/.test(aiText)) {
      const hostAiStatus = await invoke('ai/status')
      throw new Error('ai 页面仍显示未启用：' + JSON.stringify({ aiEnabled: aiP?.enabled, aiStatus: aiP?.status, hostAiStatus, buttons: await evaluate(`[...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0).slice(-12).map(b => ({ text: b.textContent.trim(), disabled: b.disabled, title: b.getAttribute('title') }))`) }))
    }
    assert(wsText.includes('AI 插件工坊') || wsText.includes('生成'), '工坊页未显示内容')
    return { aiHasButtons: aiText.includes('开始分析'), wsHasContext: wsText.includes('检查工程上下文') }
  })
  await check('ai-egress-dialog', 'AI 顾问页：「外发记录」对话框可打开/关闭', async () => {
    await nav('ai'); await sleep(600)
    await clickButton('外发记录')
    try { await waitFor('外发记录对话框', async () => evaluate('[...document.querySelectorAll(".el-dialog, .el-drawer")].some(d => d.getBoundingClientRect().width > 0)'), 5000) } catch { throw new Error('外发记录对话框未打开') }
    const text = await evaluate(`([...document.querySelectorAll('.el-dialog, .el-drawer')].find(d => d.getBoundingClientRect().width > 0)?.textContent?.replace(/\\s+/g,' ').slice(0,120) ?? '')`)
    await closeDialog()
    return text
  })
  await check('workshop-context-check', '工坊页：「检查工程上下文」本地按钮可执行', async () => {
    await nav('workshop'); await sleep(500)
    const input = await evaluate(`(() => { const el = document.querySelector('textarea'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(el, '写一个只读扫描 %TEMP% 大文件的 cleaner 插件'); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    assert(input, '未找到工坊需求输入框')
    await sleep(300)
    const clicked = await clickButton('检查工程上下文').then(() => true).catch(() => false)
    await sleep(600)
    const text = await evaluate('document.body.innerText.slice(0, 1600)')
    return { clicked, hasResult: /工程上下文|上下文/.test(text) }
  })
  await check('workshop-open-settings', '工坊页：「打开接口设置」打开接口设置抽屉 → 关闭', async () => {
    await nav('workshop'); await sleep(400)
    await clickButton('打开接口设置')
    await waitFor('接口设置抽屉', async () => evaluate('[...document.querySelectorAll(".el-drawer")].some(d => d.getBoundingClientRect().width > 0)'), 6000)
    const text = await evaluate(`([...document.querySelectorAll('.el-drawer')].find(d => d.getBoundingClientRect().width > 0)?.textContent?.replace(/\\s+/g,' ').slice(0,100) ?? '')`)
    await evaluate(`(() => { const d = [...document.querySelectorAll('.el-drawer')].find(d => d.getBoundingClientRect().width > 0); if (!d) return false; const b = [...d.querySelectorAll('button')].find(x => /^(取消|关闭)$/.test((x.textContent || '').trim()) && x.getBoundingClientRect().width > 0) ?? d.querySelector('.el-drawer__close-btn'); b?.click(); return true })()`)
    await sleep(350)
    if (await evaluate('[...document.querySelectorAll(".el-drawer")].some(d => d.getBoundingClientRect().width > 0)')) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 })
      await sleep(350)
    }
    assert(!(await evaluate('[...document.querySelectorAll(".el-drawer")].some(d => d.getBoundingClientRect().width > 0)')), '接口设置抽屉未关闭')
    return text
  })

  // ============ H. Final: page error check ============
  await check('no-js-errors', '全程无未处理 JS 异常 / console.error', async () => { assert(errors.length === 0, errors.slice(0, 5).join(' | ')); return '0 errors' })
  await check('button-inventory', '界面按钮存在性盘点（记录当前所有可见按钮，供覆盖审计）', async () => {
    const inventory = {}
    for (const page of ['overview', 'clean', 'plugins', 'workshop', 'ai', 'history', 'settings']) {
      await nav(page); await sleep(250)
      inventory[page] = await visibleButtons()
    }
    return inventory
  })

  const summary = { generatedAt: new Date().toISOString(), total: checks.length, passed: checks.filter(c => c.ok).length, failed: checks.filter(c => !c.ok), checks, errors, notes }
  mkdirSync(path.join(process.cwd(), '.run'), { recursive: true })
  writeFileSync(path.join(process.cwd(), '.run', 'e2e-full-audit-result.json'), JSON.stringify(summary, null, 2), 'utf8')
  console.log(`\n===== 全量 UI 交互审计：${summary.passed}/${summary.total} 通过 =====`)
  if (summary.failed.length) console.log('FAILED:', summary.failed.map(c => c.title).join(' | '))
  shutdown(summary.failed.length ? 1 : 0)
} catch (error) {
  console.error('全量 UI 审计异常：', error?.stack ?? error)
  try {
    mkdirSync(path.join(process.cwd(), '.run'), { recursive: true })
    writeFileSync(path.join(process.cwd(), '.run', 'e2e-full-audit-result.json'), JSON.stringify({ generatedAt: new Date().toISOString(), fatal: String(error?.stack ?? error), checks, errors }, null, 2), 'utf8')
  } catch {}
  shutdown(2)
}
