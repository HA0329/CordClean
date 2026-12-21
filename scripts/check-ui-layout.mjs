/**
 * 关键页面布局回归门禁（无浏览器依赖）。
 * 检查逐页响应式修复是否仍然存在，并检测 Vue/CSS 源文件的括号平衡。
 * 这不是截图或真实视口渲染测试；完整视觉回归仍需浏览器自动化。
 */
import { readFileSync } from 'node:fs'

const required = [
  ['packages/ui/src/App.vue', ['@media (max-width: 1100px)', '.topbar-left { flex: 1 1 100%', '.topbar-right { margin-left: auto']],
  ['packages/ui/src/views/PluginsView.vue', ['minmax(min(100%, 320px), 1fr)', '@media (max-width: 900px)']],
  ['packages/ui/src/views/AiView.vue', ['.setting-form { grid-template-columns: repeat(2', '@media (max-width: 560px)']],
  ['packages/ui/src/views/AiWorkshopView.vue', ['@media (max-width: 760px)', '.file-sidebar { max-height: 220px']],
  ['packages/ui/src/views/SettingsView.vue', ['.schedule-form { grid-template-columns: minmax(0, 1fr)', '@media (max-width: 900px)']],
  ['packages/ui/src/views/CleanView.vue', ['.result-actions :deep(.el-input)', '@media (max-width: 560px)']],
  ['packages/ui/src/views/HistoryView.vue', ['.history-toolbar { flex-direction: column', '@media (max-width: 560px)']],
  ['packages/ui/src/views/OverviewView.vue', ['@media (max-width: 1200px)', '.overview-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }', '.overview-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }', '@media (max-width: 560px)']],
  ['packages/ui/src/components/UiSlotOutlet.vue', ['@media (max-width: 980px)', '.ui-slot-info-grid { grid-template-columns: minmax(0, 1fr)']],
  ['packages/ui/src/views/ScanningView.vue', ['.scan-stats { grid-template-columns: repeat(2', '@media (max-width: 560px)']],
]

const failures = []
for (const [file, needles] of required) {
  const source = readFileSync(file, 'utf8')
  for (const needle of needles) {
    if (!source.includes(needle)) failures.push(`${file}: 缺少布局回归规则 ${needle}`)
  }
  // 对 style 块做轻量花括号平衡检查，忽略注释和字符串中的花括号。
  const styles = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
  let depth = 0
  let quote = ''
  let comment = false
  for (let i = 0; i < styles.length; i++) {
    const c = styles[i], n = styles[i + 1]
    if (comment) { if (c === '*' && n === '/') { comment = false; i++ } continue }
    if (quote) { if (c === '\\') { i++; continue } if (c === quote) quote = ''; continue }
    if (c === '/' && n === '*') { comment = true; i++; continue }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue }
    if (c === '{') depth++
    if (c === '}') depth--
    if (depth < 0) break
  }
  if (depth !== 0 || quote || comment) failures.push(`${file}: style 块结构不平衡`)
}

if (failures.length) {
  console.error('ui:layout:check 失败：')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}
console.log(`ui:layout:check 通过：${required.length} 个页面的响应式规则与 style 结构检查完成（非浏览器视觉测试）`)
