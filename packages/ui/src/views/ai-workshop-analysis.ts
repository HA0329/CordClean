import type { AiPluginDraft, AiPluginFile } from '@cordclean/shared'
import { MAX_DRAFT_FILE_CHARS, MAX_DRAFT_FILES, asRecord, isRecord, stableHash } from './ai-workshop-common.ts'
import { buildLineDiff } from './ai-workshop-history.ts'

/** 工坊本地静态安全检查、文件搜索与双栏 diff（从 ai-workshop-view-model.ts 拆出）。 */


/** 本地静态安全检查报告；不执行插件代码，也不代表运行时隔离或安装授权。 */
export interface WorkshopTestFinding {
  id: string
  severity: 'error' | 'warning' | 'info'
  message: string
  sourceFile?: string
  line?: number
  evidence?: string
}

export interface WorkshopTestReport {
  id: string
  generatedAt: number
  status: 'blocked' | 'attention' | 'passed'
  checks: Array<{ id: string; label: string; status: 'passed' | 'failed' | 'warning' }>
  findings: WorkshopTestFinding[]
  scope: 'static-only'
}

const NODE_BUILTINS = new Set([
  'assert', 'buffer', 'child_process', 'crypto', 'events', 'fs', 'http', 'https', 'module',
  'net', 'os', 'path', 'process', 'stream', 'timers', 'url', 'util', 'worker_threads',
])

/** 解析包内相对导入；只做路径/文件存在性检查，不解析或执行模块。 */
function resolveDraftRelativeImportTarget(fromPath: string, specifier: string, paths: ReadonlySet<string>): string | undefined {
  const segments = fromPath.split('/')
  segments.pop()
  for (const part of specifier.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') { if (!segments.length) return undefined; segments.pop() }
    else segments.push(part)
  }
  const base = segments.join('/')
  return [base, `${base}.mjs`, `${base}.js`, `${base}.ts`, `${base}.json`, `${base}/index.mjs`, `${base}/index.js`, `${base}/index.ts`]
    .find((candidate) => paths.has(candidate))
}

function resolveDraftRelativeImport(fromPath: string, specifier: string, paths: ReadonlySet<string>): 'resolved' | 'missing' | 'escape' {
  const segments = fromPath.split('/')
  segments.pop()
  for (const part of specifier.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!segments.length) return 'escape'
      segments.pop()
    } else {
      segments.push(part)
    }
  }
  const base = segments.join('/')
  const candidates = [base, `${base}.mjs`, `${base}.js`, `${base}.ts`, `${base}.json`,
    `${base}/index.mjs`, `${base}/index.js`, `${base}/index.ts`]
  return candidates.some((candidate) => paths.has(candidate)) ? 'resolved' : 'missing'
}

/** 移除 JS/TS 注释但保留字符串字面量，供 import 字符串提取使用。 */
function stripCommentsKeepStrings(source: string): string {
  let output = ''
  let state: 'code' | 'line-comment' | 'block-comment' | 'single' | 'double' | 'template' = 'code'
  let escaped = false
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!
    const next = source[index + 1]
    if (state === 'code') {
      if (char === '/' && next === '/') { output += '  '; index++; state = 'line-comment'; continue }
      if (char === '/' && next === '*') { output += '  '; index++; state = 'block-comment'; continue }
      output += char
      if (char === "'") { state = 'single'; escaped = false }
      else if (char === '"') { state = 'double'; escaped = false }
      else if (char === '`') { state = 'template'; escaped = false }
      continue
    }
    if (state === 'line-comment') {
      if (char === '\n') { output += '\n'; state = 'code' } else output += ' '
      continue
    }
    if (state === 'block-comment') {
      if (char === '*' && next === '/') { output += '  '; index++; state = 'code' }
      else output += char === '\n' ? '\n' : ' '
      continue
    }
    output += char
    if (escaped) { escaped = false; continue }
    if (char === '\\') { escaped = true; continue }
    if ((state === 'single' && char === "'") || (state === 'double' && char === '"') || (state === 'template' && char === '`')) state = 'code'
  }
  return output
}

/** 将注释与字符串字面量替换为空格并保留换行/列位置，降低静态 API 扫描的文本误报。 */
function maskNonCode(source: string): string {
  let output = ''
  let state: 'code' | 'line-comment' | 'block-comment' | 'single' | 'double' | 'template' = 'code'
  let escaped = false
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!
    const next = source[index + 1]
    if (state === 'code') {
      if (char === '/' && next === '/') { output += '  '; index++; state = 'line-comment'; continue }
      if (char === '/' && next === '*') { output += '  '; index++; state = 'block-comment'; continue }
      if (char === "'") { output += ' '; state = 'single'; escaped = false; continue }
      if (char === '"') { output += ' '; state = 'double'; escaped = false; continue }
      if (char === '`') { output += '`'; state = 'template'; escaped = false; continue }
      output += char
      continue
    }
    if (state === 'line-comment') {
      if (char === '\n') { output += '\n'; state = 'code' } else output += ' '
      continue
    }
    if (state === 'block-comment') {
      if (char === '*' && next === '/') { output += '  '; index++; state = 'code' }
      else output += char === '\n' ? '\n' : ' '
      continue
    }
    if (state === 'template') {
      output += char
      if (escaped) { escaped = false; continue }
      if (char === '\\') { escaped = true; continue }
      if (char === '`') state = 'code'
      continue
    }
    if (char === '\n') output += '\n'
    else output += ' '
    if (escaped) { escaped = false; continue }
    if (char === '\\') { escaped = true; continue }
    if ((state === 'single' && char === "'") || (state === 'double' && char === '"')) state = 'code'
  }
  return output
}

/**
 * 对草稿文件做本地、确定性的静态检查。正则扫描可能有误报/漏报；不解析完整 AST，
 * 不加载依赖、不运行入口、不调用宿主 API。报告只描述实际检查过的文件与文本证据。
 */
export function analyzeWorkshopDraft(
  draft: Pick<AiPluginDraft, 'code' | 'dependencies' | 'manifest' | 'files' | 'format'>,
  generatedAt = Date.now(),
): WorkshopTestReport {
  const findings: WorkshopTestFinding[] = []
  const files = (draft.files?.length ? draft.files : [{ path: String(draft.manifest?.entry ?? 'index.mjs'), content: draft.code }])
  const paths = new Set<string>()
  const allPaths = new Set(files.map((file) => file.path))
  const declared = new Set(Object.keys(draft.dependencies ?? {}))
  const moduleFiles = new Set(files.filter((file) => /\.(?:mjs|cjs|js|ts|mts|cts)$/.test(file.path)).map((file) => file.path))
  const importGraph = new Map<string, string[]>()
  const add = (finding: WorkshopTestFinding) => findings.push(finding)
  const safePath = (path: string) => Boolean(path) && !path.startsWith('/') && !/^[A-Za-z]:/.test(path)
    && !path.includes('\\') && path.split('/').every((part) => part !== '' && part !== '.' && part !== '..')

  for (const file of files) {
    if (!safePath(file.path)) add({ id: 'unsafe-path', severity: 'error', sourceFile: file.path, message: '文件路径必须是规范的包内相对路径，不能包含绝对路径、反斜杠或目录穿越。', evidence: file.path.slice(0, 160) })
    if (paths.has(file.path)) add({ id: 'duplicate-path', severity: 'error', sourceFile: file.path, message: '存在重复文件路径。', evidence: file.path })
    paths.add(file.path)
    if (file.content.length > MAX_DRAFT_FILE_CHARS) add({ id: 'file-too-large', severity: 'error', sourceFile: file.path, message: `文件超过 ${MAX_DRAFT_FILE_CHARS.toLocaleString()} 字符上限。` })
    const lines = file.content.split(/\r?\n/)
    const codeLines = maskNonCode(file.content).split(/\r?\n/)
    const importLines = stripCommentsKeepStrings(file.content).split(/\r?\n/)
    const resolvedImports: string[] = []
    const patterns: Array<{ id: string; severity: 'error' | 'warning'; pattern: RegExp; message: string }> = [
      { id: 'eval', severity: 'error', pattern: /\beval\s*\(|\bnew\s+Function\s*\(/, message: '发现动态代码执行 API；需要人工审查，不能视为安全代码。' },
      { id: 'child-process', severity: 'error', pattern: /\b(?:exec|execSync|spawn|spawnSync|fork)\s*\(/, message: '发现子进程调用；插件具备宿主权限，必须审查其用途。' },
      { id: 'direct-fs-mutation', severity: 'error', pattern: /\b(?:writeFile|writeFileSync|appendFile|appendFileSync|unlink|unlinkSync|rm|rmSync|rmdir|rmdirSync|rename|renameSync)\s*\(/, message: '发现直接文件系统写入/删除 API；应使用宿主受控服务并审查权限。' },
      { id: 'dynamic-import', severity: 'warning', pattern: /\bimport\s*\(/, message: '发现动态 import，静态依赖清单无法完整推导。' },
      { id: 'network-api', severity: 'warning', pattern: /\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\s*\(/, message: '发现网络访问 API；核对 manifest 网络权限与数据外发风险。' },
      { id: 'process-env', severity: 'warning', pattern: /\bprocess\.env\b/, message: '直接读取 process.env；请核对是否暴露敏感环境变量。' },
    ]
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index]!
      const codeLine = codeLines[index] ?? ''
      for (const rule of patterns) if (rule.pattern.test(codeLine)) add({
        id: rule.id, severity: rule.severity, sourceFile: file.path, line: index + 1,
        message: rule.message, evidence: line.trim().slice(0, 180),
      })
      const importPattern = /\b(?:from\s*|import\s*|require\s*\(\s*)['"]([^'"]+)['"]/g
      const importLine = importLines[index] ?? ''
      for (const match of importLine.matchAll(importPattern)) {
        const specifier = match[1]!
        if (specifier.startsWith('.') || specifier.startsWith('/')) {
          const resolution = resolveDraftRelativeImport(file.path, specifier, allPaths)
          if (resolution === 'resolved') {
            const target = resolveDraftRelativeImportTarget(file.path, specifier, allPaths)
            if (target && moduleFiles.has(target)) resolvedImports.push(target)
          }
          if (resolution === 'escape') add({ id: 'relative-import-escape', severity: 'error', sourceFile: file.path, line: index + 1, message: `相对导入 ${specifier} 试图越出插件包目录。`, evidence: match[0].slice(0, 180) })
          else if (resolution === 'missing') add({ id: 'unresolved-relative-import', severity: 'error', sourceFile: file.path, line: index + 1, message: `包内相对导入 ${specifier} 找不到对应文件。`, evidence: match[0].slice(0, 180) })
          continue
        }
        const packageName = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]!
        if (NODE_BUILTINS.has(packageName.replace(/^node:/, '')) || specifier.startsWith('node:')) {
          add({ id: 'node-builtin', severity: 'warning', sourceFile: file.path, line: index + 1, message: `使用 Node.js 内置模块 ${specifier}；这类模块拥有直接系统能力，需人工审查。`, evidence: match[0].slice(0, 180) })
        } else if (!declared.has(packageName)) {
          add({ id: 'undeclared-import', severity: 'error', sourceFile: file.path, line: index + 1, message: `外部依赖 ${packageName} 未出现在依赖声明中。`, evidence: match[0].slice(0, 180) })
        }
      }
    }
    if (moduleFiles.has(file.path)) importGraph.set(file.path, resolvedImports)
  }

  const entry = String(draft.manifest?.entry ?? 'index.mjs')
  if (moduleFiles.has(entry)) {
    const reachable = new Set<string>()
    const pending = [entry]
    while (pending.length) {
      const current = pending.pop()!
      if (reachable.has(current)) continue
      reachable.add(current)
      for (const target of importGraph.get(current) ?? []) if (!reachable.has(target)) pending.push(target)
    }
    for (const modulePath of moduleFiles) {
      if (modulePath !== entry && !reachable.has(modulePath)) add({
        id: 'unreachable-module', severity: 'info', sourceFile: modulePath,
        message: '该模块未从 manifest.entry 的静态相对导入链路到达；如果由宿主约定或动态加载使用，请人工确认。',
        evidence: modulePath,
      })
    }
  }
  if (!files.some((file) => file.path === entry)) add({ id: 'missing-entry', severity: 'error', sourceFile: entry, message: 'manifest.entry 指向的入口文件不存在。', evidence: entry })
  if (files.length > MAX_DRAFT_FILES) add({ id: 'too-many-files', severity: 'error', message: `文件数量超过 ${MAX_DRAFT_FILES} 个上限。` })
  const hasClient = files.some((file) => file.path.startsWith('client/'))
  if (hasClient && !draft.manifest?.client) add({ id: 'client-manifest', severity: 'warning', message: '存在 client/ 文件，但 manifest 未声明 client 页面入口；请核对包结构。' })
  const errorCount = findings.filter((item) => item.severity === 'error').length
  const warningCount = findings.filter((item) => item.severity === 'warning').length
  const checks = [
    { id: 'paths', label: '文件路径与重复项', status: findings.some((item) => ['unsafe-path', 'duplicate-path'].includes(item.id)) ? 'failed' as const : 'passed' as const },
    { id: 'limits', label: '文件数量与大小', status: findings.some((item) => ['file-too-large', 'too-many-files'].includes(item.id)) ? 'failed' as const : 'passed' as const },
    { id: 'entry', label: '插件入口', status: findings.some((item) => item.id === 'missing-entry') ? 'failed' as const : 'passed' as const },
    { id: 'imports', label: '依赖与导入', status: findings.some((item) => ['undeclared-import', 'unresolved-relative-import', 'relative-import-escape'].includes(item.id)) ? 'failed' as const : findings.some((item) => item.id === 'node-builtin' || item.id === 'dynamic-import') ? 'warning' as const : 'passed' as const },
    { id: 'module-graph', label: '入口可达性', status: findings.some((item) => item.id === 'unreachable-module') ? 'warning' as const : 'passed' as const },
    { id: 'apis', label: '敏感 API 文本扫描', status: findings.some((item) => item.severity === 'error' && ['eval', 'child-process', 'direct-fs-mutation'].includes(item.id)) ? 'failed' as const : findings.some((item) => item.severity === 'warning') ? 'warning' as const : 'passed' as const },
  ]
  return {
    id: `static-${stableHash(JSON.stringify({ files: files.map((file) => [file.path, file.content]), manifest: draft.manifest ?? null, dependencies: draft.dependencies ?? {} }))}`,
    generatedAt,
    status: errorCount ? 'blocked' : warningCount ? 'attention' : 'passed',
    checks,
    findings,
    scope: 'static-only',
  }
}

export interface WorkshopFileSearchItem {
  path: string
  content: string
}

/** 按相对路径或文件内容过滤工作区文件；查询为空时返回全部文件。 */
export function filterWorkshopFiles<T extends WorkshopFileSearchItem>(files: readonly T[], query: unknown): T[] {
  const needle = typeof query === 'string' ? query.trim().toLocaleLowerCase() : ''
  if (!needle) return [...files]
  return files.filter((file) => file.path.toLocaleLowerCase().includes(needle) || file.content.toLocaleLowerCase().includes(needle))
}

export interface WorkshopSideBySideDiffRow {
  oldLine?: number
  newLine?: number
  left: string
  right: string
  kind: 'same' | 'add' | 'remove'
}

/** 将统一 Diff 转为双栏行；新增/删除行分别落在右/左栏，保持原始行号。 */
export function buildSideBySideDiff(before: string, after: string): WorkshopSideBySideDiffRow[] {
  return buildLineDiff(before, after).map((row) => ({
    oldLine: row.oldLine,
    newLine: row.newLine,
    left: row.kind === 'add' ? '' : row.line,
    right: row.kind === 'remove' ? '' : row.line,
    kind: row.kind,
  }))
}
export { scanRiskyApis, summarizeValidation } from './ai-workshop-validation.ts'

