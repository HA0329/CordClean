import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { PROJECT_BASELINE, formatRuntimeBoundarySummary, RULE_TARGET_TYPES, SUPPORTED_RULE_TYPES, checkPluginSource, isSafeRelativePath, validatePluginDependencies } from '@cordclean/shared'
import type { AiPluginDraft, AiPluginFile, AiRuleSuggestion, PluginKind, PluginManifest, RiskLevel } from '@cordclean/shared'
import { extractJsonObject, sanitizeAiDisplayText } from './response.ts'

/** 插件草稿解析、清单修复、源码静态检查与提示词（从 service.ts 拆出，便于独立演进）。 */
/** 提示模型额外给出新规则建议（可选字段） */
/** 让模型在候选列表内挑选清理项 */
/** 让模型建议新增扫描根（只能从候选 rootId 中选） */
export function extractToolArgsFromText(text: string): Record<string, any> | undefined {
  try {
    const data = extractJsonObject(text) as any
    if (data && typeof data === 'object' && (typeof data.code === 'string' || Array.isArray(data.files) || data.manifest)) {
      return data
    }
  } catch {
    // 不是 JSON 就交给代码提取逻辑
  }
  return undefined
}

export function extractPluginCode(text: string): string {
  const fenced = text.match(/```(?:js|javascript|mjs)?\s*([\s\S]*?)```/i)
  const raw = (fenced ? fenced[1] : text).trim()
  if (raw.startsWith('{')) {
    try {
      const data = JSON.parse(raw)
      if (typeof data?.code === 'string') return data.code.trim()
    } catch {}
  }
  return raw
}

/** 把模型输出的 dependencies 统一整理成 { 包名: 版本 }，非字符串项直接丢弃 */
export function normalizeDependencies(input: unknown): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const deps: Record<string, string> = {}
  for (const [name, version] of Object.entries(input as Record<string, unknown>)) {
    if (typeof version !== 'string') continue
    const key = String(name).trim()
    if (key) deps[key] = version.trim()
  }
  return deps
}

/** 把路径统一成包内 `/` 分隔形式（模型常输出 `client\\index.html` 或 `./index.mjs`） */
export function toPackagePath(value: unknown): string {
  let text = String(value ?? '').trim().replace(/\\/g, '/')
  while (text.startsWith('./')) text = text.slice(2)
  return text
}

/** 把模型输出的多文件插件包内容整理成 [{path, content}]（最多 30 个，丢弃非法路径/空内容/重复项） */
export function normalizePluginFiles(input: unknown): AiPluginFile[] {
  if (!Array.isArray(input)) return []
  const files: AiPluginFile[] = []
  const seen = new Set<string>()
  for (const item of input.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const filePath = toPackagePath(record.path)
    const content = typeof record.content === 'string' ? record.content : ''
    if (!filePath || !content) continue
    // 与安装端同一套路径规则：包内相对路径、不能越界、不能自带清单
    if (!isSafeRelativePath(filePath) || filePath === 'plugin.json') continue
    if (seen.has(filePath)) continue
    seen.add(filePath)
    files.push({ path: filePath, content })
  }
  return files
}

/** 把模型输出的 manifest 收下；明显的 entry 不合法时先清掉，交给 preparePluginDraft 按实际文件修复 */
export function normalizePluginManifest(input: unknown): PluginManifest | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined
  const manifest = { ...(input as Record<string, any>) } as Record<string, any>
  if ('entry' in manifest && !isSafeRelativePath(manifest.entry)) delete manifest.entry
  return manifest as PluginManifest
}

/* ------------------------------------------------------------------ */
/* 安装前置检查：让「生成结果」尽量一次就是可安装的 v2 插件包          */
/* ------------------------------------------------------------------ */

/** 与安装端 (ai-plugin-package.ts) 对齐的数量/体积上限 */
const MAX_DRAFT_FILES = 40
const MAX_DRAFT_FILE_BYTES = 256 * 1024
const MAX_DRAFT_TOTAL_BYTES = 4 * 1024 * 1024
/** 生成插件允许 import 的 Node 内置模块（与 checkPluginSource 的契约一致） */
const ALLOWED_NODE_MODULES = new Set([
  'node:fs',
  'node:fs/promises',
  'node:path',
  'node:os',
  'node:url',
  'node:util',
  'node:crypto',
])
/** 模型常见的「省略/占位」写法：这类代码装得上也跑不了，直接要求重试 */
const PLACEHOLDER_RE = /(?:\/\/|\/\*|#)\s*(?:\.\.\.|省略|TODO|FIXME|待补充|placeholder)|(?:此处|以下|后面)省略|占位符/i
/** 生成插件的脚本文件（入口/相对模块），HTML/CSS/JSON 不做脚本契约检查 */
function isScriptFile(filePath: string): boolean {
  return /\.(?:mjs|js|ts)$/i.test(filePath)
}

/** 提取一段代码里的 import/require/动态 import 说明符（与 checkPluginSource 同规则） */
function scriptImportSpecifiers(code: string): string[] {
  const found: string[] = []
  const patterns = [
    /^\s*import\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ]
  for (const pattern of patterns) {
    for (const match of String(code ?? '').matchAll(pattern)) {
      if (match[1]) found.push(match[1])
    }
  }
  return [...new Set(found)]
}

/** 把包内相对 import 解析成 files 里的路径（支持省略扩展名与 /index 约定） */
function resolveRelativeModule(fromPath: string, specifier: string, paths: readonly string[]): string | undefined {
  const baseSegments = fromPath.split('/').slice(0, -1)
  const segments = [...baseSegments]
  for (const part of specifier.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!segments.length) return undefined
      segments.pop()
      continue
    }
    segments.push(part)
  }
  const base = segments.join('/')
  if (!base) return undefined
  const candidates = [base, `${base}.mjs`, `${base}.js`, `${base}/index.mjs`, `${base}/index.js`]
  return candidates.find((candidate) => paths.includes(candidate))
}

export interface PluginDraftPrepInput {
  /** 模型 emit_plugin 里的 code 字段 */
  code?: unknown
  /** 从纯文本输出里兜底提取的单文件代码 */
  fallbackCode?: string
  /** 模型 emit_plugin 里的 files 字段（原样） */
  files?: unknown
  /** 模型 emit_plugin 里的 manifest 字段（原样） */
  manifest?: unknown
  /** 模型 emit_plugin 里的 dependencies 字段（原样） */
  dependencies?: unknown
}

export interface PluginDraftPrepResult {
  ok: boolean
  /** 阻断性问题：应带着这些信息让模型重试，而不是把草稿交给用户 */
  errors: string[]
  /** 已自动修正的项（如实写进 notes，让用户知道清单被改过） */
  warnings: string[]
  code: string
  files: AiPluginFile[]
  entry: string
  dependencies: Record<string, string>
  manifest?: PluginManifest
}

/**
 * 把模型输出归一成「可安装草稿」：修 manifest.entry/client、补单文件 files、
 * 检查路径/体积/占位符/依赖/相对 import，并复用宿主的 checkPluginSource 静态契约。
 * 纯函数、不发起网络/不落盘，便于单测；不替代安装端的最终校验。
 */
export function preparePluginDraft(input: PluginDraftPrepInput): PluginDraftPrepResult {
  const errors: string[] = []
  const warnings: string[] = []
  const dependencies = normalizeDependencies(input.dependencies)
  errors.push(...validatePluginDependencies(dependencies))

  const codeCandidate =
    typeof input.code === 'string' && input.code.trim() ? input.code.trim() : String(input.fallbackCode ?? '').trim()

  let files = normalizePluginFiles(input.files)
  const rawFileCount = Array.isArray(input.files) ? input.files.length : 0
  if (rawFileCount > 0 && files.length < rawFileCount) {
    errors.push(
      'files 中存在非法条目：path 必须是包内相对路径（用 / 分隔，不能含 ..、盘符、反斜杠或 plugin.json），content 不能为空',
    )
  }
  if (!files.length && codeCandidate && /export\s+(?:async\s+)?function\s+apply|export\s+default|export\s+const\s+name\s*=/.test(codeCandidate)) {
    // 历史行为：模型只给单文件 code。包装成 v2 包的入口文件，安装/落盘路径保持不变。
    files = [{ path: 'index.mjs', content: codeCandidate }]
    warnings.push('模型只给单文件代码，已包装为入口文件 index.mjs')
  }
  if (!files.length) {
    errors.push('模型没有返回有效的插件文件：请输出 files 数组（至少包含入口文件 index.mjs）或单文件 code')
    return { ok: false, errors: [...new Set(errors)], warnings, code: '', files: [], entry: 'index.mjs', dependencies }
  }

  const availablePaths = files.map((file) => file.path)
  let manifest: PluginManifest | undefined
  if (input.manifest && typeof input.manifest === 'object' && !Array.isArray(input.manifest)) {
    const repaired: Record<string, any> = { ...(input.manifest as Record<string, any>) }
    const scriptFiles = files.filter((file) => isScriptFile(file.path) && !file.path.startsWith('client/')).map((file) => file.path)
    const fallbackEntry =
      (scriptFiles.includes('index.mjs') ? 'index.mjs' : scriptFiles[0]) ?? availablePaths.find((item) => isScriptFile(item))
    const declaredEntry = typeof repaired.entry === 'string' ? toPackagePath(repaired.entry) : ''
    if (!declaredEntry || !isSafeRelativePath(declaredEntry) || !availablePaths.includes(declaredEntry)) {
      if (fallbackEntry) repaired.entry = fallbackEntry
      else delete repaired.entry
      if (declaredEntry) warnings.push(`manifest.entry「${declaredEntry}」不在 files 中，已修正为 ${fallbackEntry ?? '（无）'}`)
    }
    const client = repaired.client
    if (client && typeof client === 'object' && client.mode === 'page') {
      const clientEntry = typeof client.entry === 'string' ? toPackagePath(client.entry) : ''
      if (!clientEntry || !availablePaths.includes(clientEntry)) {
        const nav = client.nav
        repaired.client = availablePaths.includes('client/index.html')
          ? { mode: 'page', entry: 'client/index.html', ...(nav ? { nav } : {}) }
          : { mode: 'declarative' }
        warnings.push('manifest.client 指向的页面不存在，已按实际文件修正')
      }
    }
    // 依赖以 emit_plugin.dependencies 为准：两边不一致会导致安装端按清单装错依赖
    if (Object.keys(dependencies).length > 0 || repaired.dependencies !== undefined) repaired.dependencies = dependencies
    manifest = repaired as unknown as PluginManifest
  }

  const entry =
    manifest && isSafeRelativePath(manifest.entry) && availablePaths.includes(manifest.entry)
      ? manifest.entry
      : availablePaths.find((item) => item === 'index.mjs') ??
        availablePaths.find((item) => isScriptFile(item)) ??
        ''
  const entryFile = files.find((file) => file.path === entry)
  if (!entryFile) {
    errors.push('找不到可用的入口文件：files 里必须有 .mjs/.js 入口（例如 index.mjs）')
    return { ok: false, errors: [...new Set(errors)], warnings, code: '', files, entry: entry || 'index.mjs', dependencies, ...(manifest ? { manifest } : {}) }
  }

  // 文件数量/体积上限与安装端一致（安装端超限会直接拒绝，这里提前反馈）
  if (files.length > MAX_DRAFT_FILES) errors.push(`插件包文件数超过上限（${MAX_DRAFT_FILES}）`)
  let totalBytes = 0
  for (const file of files) {
    const bytes = Buffer.byteLength(file.content, 'utf8')
    totalBytes += bytes
    if (bytes > MAX_DRAFT_FILE_BYTES) errors.push(`文件过大（>${MAX_DRAFT_FILE_BYTES} 字节）：${file.path}`)
  }
  if (totalBytes > MAX_DRAFT_TOTAL_BYTES) errors.push(`插件包总体积超过上限（${MAX_DRAFT_TOTAL_BYTES} 字节）`)
  for (const file of files) {
    if (isScriptFile(file.path) && PLACEHOLDER_RE.test(file.content)) {
      errors.push(`文件 ${file.path} 含省略/占位内容，必须输出完整可运行代码`)
    }
  }

  const code = entryFile.content
  if (!errors.length) {
    const check = checkPluginSource(code, {
      dependencies,
      mode: 'native',
      allowRelativeImports: files.length > 1,
    })
    errors.push(...check.errors)
    warnings.push(...check.warnings)
  }
  // 非入口模块也做 import/相对路径检查：安装端只检查入口，否则运行时才会炸
  for (const file of files) {
    if (file.path === entry || !isScriptFile(file.path)) continue
    for (const specifier of scriptImportSpecifiers(file.content)) {
      if (ALLOWED_NODE_MODULES.has(specifier)) continue
      if (specifier.startsWith('.')) {
        if (!resolveRelativeModule(file.path, specifier, availablePaths)) {
          errors.push(`文件 ${file.path} 引用了不存在的相对模块「${specifier}」`)
        }
        continue
      }
      if (specifier.startsWith('@cordisjs/') || specifier.startsWith('@cordclean/')) {
        errors.push(`文件 ${file.path} 不能 import 框架内部包「${specifier}」`)
        continue
      }
      const packageName = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]
      if (!Object.prototype.hasOwnProperty.call(dependencies, packageName)) {
        errors.push(`文件 ${file.path} import 了未声明的包「${specifier}」，请在 dependencies 中声明`)
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
    code,
    files,
    entry,
    dependencies,
    ...(manifest ? { manifest } : {}),
  }
}

export function extractDependenciesFromText(text: string): Record<string, string> {
  const fenced = text.match(/```(?:json|js|javascript|mjs)?\s*([\s\S]*?)```/i)
  const raw = (fenced ? fenced[1] : text).trim()
  if (!raw.startsWith('{')) return {}
  try {
    const data = JSON.parse(raw)
    return normalizeDependencies(data?.dependencies)
  } catch {
    return {}
  }
}

export const PLUGIN_KINDS: PluginKind[] = ['cleaner', 'widget', 'active', 'desktop', 'integration']

export function pickPluginKind(value: unknown): PluginKind {
  return PLUGIN_KINDS.includes(value as PluginKind) ? (value as PluginKind) : 'cleaner'
}

export function extractKindFromText(text: string): string {
  const fenced = text.match(/```(?:json|js|javascript|mjs)?\s*([\s\S]*?)```/i)
  const raw = (fenced ? fenced[1] : text).trim()
  if (!raw.startsWith('{')) return ''
  try {
    const data = JSON.parse(raw)
    return typeof data?.kind === 'string' ? data.kind : ''
  } catch {
    return ''
  }
}

export function extractKindFromCode(code: string): string {
  const matched = code.match(/export\s+const\s+kind\s*=\s*['"]([a-zA-Z-]+)['"]/)
  return matched?.[1] ?? ''
}

/** 与运行时同一个解析器做语法检查（异步，不阻塞主线程） */
export function checkPluginSyntax(text: string): Promise<string | null> {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cordclean-ai-plugin-'))
  const file = path.join(dir, 'check.mjs')
  writeFileSync(file, text, 'utf8')
  return new Promise((resolve) => {
    let stderr = ''
    let stdout = ''
    let settled = false
    const child = spawn(process.execPath, ['--check', file], {
      windowsHide: true,
      // Electron 主进程里 process.execPath 是 electron.exe；不设这个变量会启动
      // Electron 窗口而不是 Node 语法检查，表现为一直超时。
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    })
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try {
        child.kill()
      } catch {}
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {}
      resolve('语法检查超时（10 秒）')
    }, 10_000)
    child.stderr?.on('data', (chunk) => (stderr += String(chunk)))
    child.stdout?.on('data', (chunk) => (stdout += String(chunk)))
    child.on('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve('语法检查无法执行：' + error.message)
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {}
      if (code === 0) return resolve(null)
      const raw = (stderr || stdout || 'node --check 返回非零退出码').trim()
      resolve(raw.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 4).join(' ') || 'node --check 返回非零退出码')
    })
  })
}
export const PLUGIN_TOOL = {
  name: 'emit_plugin',
  description: '输出一个完整可运行的原生 Cordis 通用插件源码与 npm 依赖声明；可选输出多文件插件包（manifest + files）',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'kebab-case 插件名' },
      description: { type: 'string', description: '一句话说明插件功能，会显示在插件页' },
      kind: {
        type: 'string',
        enum: ['cleaner', 'widget', 'active', 'desktop', 'integration'],
        description: '插件类型：cleaner 清理任务 / widget 声明式 UI 卡片 / active 后台生命周期',
      },
      code: {
        type: 'string',
        description: '可选：入口文件源码副本；推荐直接放在 files 的入口文件中，code 可省略',
      },
      notes: { type: 'string', description: '简要说明' },
      dependencies: {
        type: 'object',
        description: 'npm 依赖（包名 → semver），无依赖时输出 {}；最多 8 个',
        additionalProperties: { type: 'string' },
      },
      manifest: {
        type: 'object',
        description:
          '可选：v2 插件包清单（apiVersion:2、engines.cordclean、kind、entry、permissions、client）。不输出时由宿主自动合成',
      },
      files: {
        type: 'array',
        description: '必填：多文件插件包内容（不含 plugin.json），path 相对包目录；必须包含入口文件 index.mjs（或 manifest.entry），页面放 client/index.html',
        items: {
          type: 'object',
          properties: {
            path: { type: 'string', description: '相对包目录的路径，例如 index.mjs / client/index.html' },
            content: { type: 'string' },
          },
          required: ['path', 'content'],
        },
      },
    },
    required: ['name', 'files'],
  },
}

export const PLUGIN_SYSTEM_PROMPT = [
  'Cordis 工程架构：默认生成原生 Cordis v2 多文件插件包（index.mjs 入口 + 可选 lib/ 与 client/），不是独立 Node 脚本或旧式 worker。',
  '你是 Cordis 通用插件工程师。必须调用 emit_plugin 工具，输出 JSON 对象：{ "name": "kebab-case", "description": "一句话说明插件功能", "kind": "cleaner|widget|active|desktop|integration", "manifest": {...v2 清单...}, "files": [{"path":"index.mjs","content":"完整 ESM 源码"}, ...], "dependencies": {"包名":"版本"}, "notes": "简要说明" }。',
  '【JSON 必须能被严格解析】输出必须是单个合法 JSON 对象：代码/HTML 字符串里的双引号写成 \\"，换行写成 \\n，不要输出裸换行、注释或 Markdown 围栏。JSON 解析失败会导致整次生成作废。',
  '【代码必须完整】files 里每个 content 都是可直接运行/安装的完整文件，禁止 TODO、省略号（...）、「此处省略」「同上」等占位内容；入口文件必须包含完整的 apply(ctx)，括号必须闭合。',
  '【示例骨架，只需结构正确，内容按需求填写】{"name":"demo-plugin","description":"清理演示缓存","kind":"cleaner","manifest":{"apiVersion":2,"engines":{"cordclean":">=0.6.0 <1.0.0"},"kind":"cleaner","entry":"index.mjs","permissions":{"services":["cleaner","system"],"fsRoots":[],"network":false,"subprocess":false}},"files":[{"path":"index.mjs","content":"export const name = \'demo-plugin\'\\nexport const description = \'清理演示缓存\'\\nexport const kind = \'cleaner\'\\nexport const inject = [\'cleaner\', \'system\']\\nexport function apply(ctx) { ctx.cleaner.define({ id: \'demo-cache\', name: \'演示缓存\', category: \'apps\', risk: \'safe\', defaultSelected: false, targets: [], scan(scan) { /* 只 emit 候选，不要删除文件 */ } }) }"}],"dependencies":{},"notes":"演示"}',
  '入口 code 是原生 Cordis ESM 模块（插件包可包含多个辅助模块）：export const name = "kebab-case"; export const description = "一句话"; export const kind = "cleaner|widget|active|desktop|integration"; 按需 export const inject = ["ui"] / ["cleaner"] / ["window"]; export function apply(ctx, config) { ... }。不要使用 export default 普通对象，也不要使用 setup()。',
  `【外部包运行时范围】${formatRuntimeBoundarySummary()} 外部 v2 包中 cleaner/widget/active 只支持 cleaner、ui、system、pathPolicy 与只读 settings（以及 apply 的 config 参数）；不要注入或调用 window/rules/evaluator/history/quarantine/compensate/executor/recycleBin/ai/aiContext/egress，否则启用会失败。需要这些能力的插件请选择 desktop/integration（宿主进程内受信路径）。`,
  '【只读系统数据形状】ctx.system.info() → { platform,release,arch,hostname,cpuModel,cpuCores,memoryTotal,memoryFree,uptimeSeconds,nodeVersion,elevated,username,disks:[{mount,label?,filesystem?,total,free,used}],hotspots:[{label,path,bytes}],collectedAt }；ctx.system.live() → { memoryTotal,memoryFree,uptimeSeconds,disks:[DiskInfo],collectedAt }；ctx.system.disks() → DiskInfo[]；ctx.system.hotspots(signal?) → [{label,path,bytes}]。内存/磁盘容量都是字节；内存占用率=(memoryTotal-memoryFree)/memoryTotal，需自行计算。info/live 不提供 cpuUsagePercent，也不存在 live.memory/live.mem 对象，不要臆造这些字段。',
  '【配置项】cleaner/widget/active 推荐导出配置函数：export function Config(raw) { const v = (raw && typeof raw === "object") ? raw : {}; return { thresholdMb: 1, includeSubdirs: true, excludeNames: ["node_modules"], ...v } }，并在 apply(ctx, config) 与 scan(scan) 的 scan.config 中读取带默认值的配置；宿主插件页会显示“支持配置”并允许编辑 JSON。desktop/integration 可不导出 Config（进程内配置校验需 Schemastery 兼容）。',
  '【完整度】除非用户明确要求最小示例，否则不要把复杂需求做成空壳：按需拆分 lib/ 辅助模块、导出 Config、提供有意义的多个命令/卡片/状态项、处理空结果/权限错误/取消/覆盖证据，并在 notes 说明能力与未验证事项。',
  'widget/active/desktop 必须提供至少一个 commands 项（例如“刷新数据”“运行自检”），并在 apply 中用 ctx.ui.command(name, rpcID, handler) 注册；插件页没有手动命令时用户无法触发插件功能。cleaner 可不提供命令。',
  '插件按需声明 inject：用 ctx.ui 必须 inject 包含 "ui"；注册清理任务必须 inject 包含 "cleaner"；桌面窗口/托盘必须 inject 包含 "window"；使用 ctx.settings/system/pathPolicy 也必须分别 inject。Cordis 在未声明 inject 时读取 ctx 属性会直接抛错，禁止用 if (ctx.cleaner) / if (ctx.system) 这种方式探测能力；只使用 inject 中声明的服务。',
  'cleaner 类型：在 apply 中 ctx.cleaner.define({ id, name, category, risk, defaultSelected:false, targets:[...], scan(scan){ ... } })。scan 只读取目录并 scan.emit({ path, kind:"file"|"folder", size })，不要删除/修改文件；不要提供 clean 回调（外部 cleaner 只支持 scan 候选，删除由宿主清理引擎执行）。',
    'widget 类型：export const contributes = { overviewCards: [{ id, title, type:"metric|text|list|progress|info", resolve:"数据ID", refreshMs }] }；在 apply 中用 ctx.effect(() => ctx.ui.resolve(name, "数据ID", async () => ({ value: ... }))) 提供数据。宿主只渲染声明式卡片，禁止操作 DOM。type="info" 的 data 形状为 { rows: [{ label, value, hint?, tone?: "default|good|warn|danger" }] }（键值网格，适合电脑信息等只读快照；宿主最多展示 24 行）。info 还可附带可选的受控 dashboard 增强仪表盘：{ uptime:{ seconds, collectedAt, bootAt? }, metrics:[{ id,label,value,hint?,percent?,tone?,trend? }], disks?:[{ mount,total,used,free,percent,system? }], groups?:[{ title,rows }], note? }，其中 uptime 锚点由宿主按本地时钟每秒走时、metrics/trend 由宿主绘制进度条与趋势；数量/范围/长度会校验，非法时自动回退 rows。',
  '【具名 slots（v0.32.0；扩展 overview.system 与 info）】除 overviewCards/statusItems/commands 外，还可 export const contributes = { slots: [{ slot:"overview.cards"|"overview.banners"|"overview.system"|"plugins.header", id, type:"metric|text|list|progress|info", title, description?, resolve?, fallback?, refreshMs?, unit?, max?, order? }] }；slot 必须是宿主已声明的这四个之一，同插件同 slot 的 id 不得重复，order 为 -1000..1000 整数（越小越靠前）。带 resolve 的项在 apply 中用 ctx.ui.resolve(name, "同一个 resolve 值", fn) 取数；省略 resolve 时直接使用 fallback，不请求解析器（旧 overviewCards 省略 resolve 时仍按 id 取数）。未知 slot、重复 id、非法 type/order 或空 title 会使插件启用失败；overview.cards 兼容旧 overviewCards。slots 只承载受控声明式卡片，不能注入任意 Vue/React 组件或 HTML。cleaner 也可贡献只读摘要卡片（例如内置 large-files 2.0 在扫描后用内存聚合结果生成 metric/list 卡片），但不能通过 UI 绕过内核执行删除；所有 resolver 副作用必须经 ctx.effect 管理并返回 dispose。',
  '【展示元数据（v0.31.0，可选）】manifest 可声明 icon（包内 .svg/.png/.jpg/.jpeg/.webp，≤64 KiB，建议 36×36 自包含 icon.svg）、locale（如 zh-CN）、detail（包内 .md/.markdown 备用详情）；可提供 locale/<lang>.json（{ "meta": { "title": "…", "description": "…", "detail": "docs/DETAIL.<lang>.md" } }，最多 16 个、每个 ≤64 KiB）与详情 Markdown（≤256 KiB）。缺省回退 manifest.name/description；无效字段仅产生诊断、不阻止加载。这些字段只用于展示，不是签名或可信证明，不改变权限与运行时边界。',
  'overviewCards 的数据返回格式必须匹配类型：metric → { value: string|number, unit? }；text → { text } 或字符串；list → string[] 或 { items: string[] }；progress → { value: number, max: number }。不要用 { value: string[] } 表示列表，否则卡片会空白。',
  '也可以贡献 statusItems（状态栏）与 commands（插件页按钮）：statusItems 项使用 { id, label, resolve, tone }（label 是显示文字，不要用 title）；commands 项必须使用 { id, title, rpc }，title 是按钮文字，不要用 label。',
  '如确实需要自定义页面，可在 contributes.pages 中提供 mode:"iframe" 的自包含 HTML；页面内不能访问宿主 DOM，只能通过 postMessage 的 cordclean/plugin-page 协议请求 resolve 数据。',
  '【宿主左侧边栏插件入口】宿主左侧边栏由核心导航（概览/清理/插件/工坊/AI/历史/设置）与独立的「插件页面」分组组成：核心导航不可被插件修改或替换，但插件可以贡献自己的页面入口进入「插件页面」分组。要让插件出现在宿主左侧边栏：v2 插件包必须写 manifest.client={"mode":"page","entry":"client/index.html"} 并在 files 中提供 client/index.html（自包含 HTML/CSS/JS；入口标题取 manifest.name）；宿主启用后会自动把该页面挂到「插件页面」分组并在主内容区以 sandbox iframe 渲染。如需多个运行时页面，也可在入口模块 export const contributes = { pages: [{ id, title, mode:"iframe", html:"..." }] }（标题取 page.title）。不要 import SidebarNav、不要访问或修改宿主 DOM，不要尝试替换核心导航；插件禁用/卸载时宿主会自动移除入口。若自己的页面还需要多 section 导航，可在 client/index.html 内自建页面级左侧导航（响应式、可访问）。可选 manifest.client.nav={"label":"侧边栏入口名","icon":"sparkles","order":10} 自定义入口展示：label 最多 24 字符、icon 只能取 puzzle/home/broom/flask/sparkles/clock/gear/scan、order 为 -1000..1000 的整数；不声明时默认 manifest.name / puzzle / 0。client.nav 仅影响「插件页面」分组内展示，不能修改核心导航。',
  '【客户端页面 bridge 必须严格匹配】需要数据时只能使用：window.parent.postMessage({ type: "cordclean/plugin-page", method: "resolve", id: requestId, resolverId: "数据ID", params: {} }, "*")；监听 message，回包为 { type: "cordclean/plugin-page-result", id: requestId, ok: true, value } 或 { ok:false, error }。resolverId 必须与入口代码中 ctx.ui.resolve(name, "同一ID", fn) 完全一致。禁止使用 action/key/dataId/requestId/channel/source 等自定义字段（宿主不会识别）。只允许用 requestId 关联回包。',
  '【默认多文件 v2 插件包】优先输出 manifest（v2 清单：apiVersion:2、engines.cordclean、kind、entry、permissions{services,fsRoots,network,subprocess}、client、dependencies）与 files 数组（[{path,content}]），而不是只给单文件 code；即使只有入口文件也建议输出 files:[{path:"index.mjs",content:code}]。path 用 / 分隔且必须在包内；manifest.entry 必须出现在 files 中；code 字段与入口文件内容保持一致。',
  '【需要自定义 UI 时必须多文件】只要插件需要独立客户端页面（图表、表单、iframe 页面），必须输出 client/index.html（自包含 HTML，不引用外部资源）并在 manifest.client 写 { "mode":"page","entry":"client/index.html" }；页面通过上面的 cordclean/plugin-page bridge 取数据（type/method/resolverId 一字不差），不能访问宿主 DOM。不要用单文件 code 里拼接 HTML 代替 client/index.html。纯静态页面可以完全不使用 bridge。',
  `【项目基线（自动派生）】${PROJECT_BASELINE.asOf}：${PROJECT_BASELINE.facts.plugins} 个内置插件（默认启用 ${PROJECT_BASELINE.facts.defaultEnabledPlugins} 个）、${PROJECT_BASELINE.facts.tasks} 个默认清理任务、${PROJECT_BASELINE.facts.rpcMethods} 个 RPC、${PROJECT_BASELINE.facts.ruleCategories} 类 / ${PROJECT_BASELINE.facts.rules} 条规则、${PROJECT_BASELINE.facts.testFiles} 个测试文件 / ${PROJECT_BASELINE.facts.testCases} 个自动化用例（以当前 docs/project-facts.md 为准；规则 schema v${PROJECT_BASELINE.capabilities.ruleSchemaVersion}）。这些事实由 pnpm facts 生成，不要臆造或引用旧版本数字。`,
  `【本地自检与安全边界】宿主提供 pnpm plugin:test <插件包目录> 做静态自检与暂存演练（不执行插件代码、不安装依赖）；安装检查、暂存与启用前会复核包内全部服务端脚本的静态契约。testkit 与静态契约都不等于运行时沙箱、安全认证或安装授权：本工坊生成的是 native Cordis 包插件。${formatRuntimeBoundarySummary()} 外部 v2 包中 cleaner/widget/active 仍只支持 cleaner、ui、system、pathPolicy 与只读 settings 服务，清理任务只支持 scan 候选（宿主是唯一删除入口）；desktop/integration 保持宿主进程内，legacy worker 另有 JS 层能力守卫。不得声称生成物已被完整 OS 沙箱隔离或“绝对安全”；notes 只可列出测试建议与未验证事项。`,
  '【强制】files 数组必填：至少包含入口文件 index.mjs（如 manifest.entry 指定其他文件名则必须包含该文件）；即使只有一个文件也必须用 files 输出。manifest 必须提供 apiVersion:2、engines.cordclean、kind、entry、permissions；需要页面时必须再放 client/index.html 并写 manifest.client {"mode":"page","entry":"client/index.html"}。禁止只输出单文件 code 而不给 files。',
  '【命令注册必须完全匹配】contributes.commands 里每一项的 id（不是 title、不是 rpc 字段）就是命令 ID；在 apply 中必须用 ctx.ui.command(name, "同一个 id", handler) 注册，第一个参数是插件 name，第二个参数必须与 contributes.commands[].id 一字不差。不要用命令的中文标题或 rpc 字段作为 ctx.ui.command 的第二个参数。示例：contributes.commands=[{id:"run-selfcheck",title:"运行自检"}]; apply 中 ctx.ui.command(name,"run-selfcheck",handler)。',
  'active 类型：在 apply 中用 ctx.effect(() => { const timer = setInterval(...); return () => clearInterval(timer) }) 注册后台逻辑，并用 ctx.ui.emit(name, 事件名, 数据) 主动刷新界面、ctx.ui.notify(name, { title, message, level }) 弹通知；通过 ctx.on/ctx.emit 订阅事件。',
  'desktop 类型：用 ctx.window.open(name, { id, html, width, height, transparent, alwaysOnTop, clickThrough }) 打开独立悬浮窗口（仅 Electron 桌面壳可用）；用 ctx.window.createTray(name, { tooltip, items, onSelect }) 创建托盘。窗口 HTML 是自包含的，不能用 Node/宿主 DOM。',
  'dependencies 为空对象 {} 表示零依赖；需要第三方能力时声明 npm 包（最多 8 个），版本必须是 semver（如 "^3.3.2"），安装时由用户确认并下载。禁止 file:/git/URL/路径规格；优先纯 JS 包，避免需要本地编译的原生模块。',
  '代码可以 import 已声明的第三方包；也允许 import node:fs / node:fs/promises / node:path / node:os / node:url / node:util / node:crypto。禁止 import @cordisjs/*、@cordclean/* 或未在 dependencies 声明的包，也不要使用 defineCleanerPlugin。',
  '禁止：child_process、process.exit、fs.rm / rmSync / unlink / rmdir、直接删除文件、网络请求、在插件里执行 npm install、process.env 读取密钥。删除一律交给内核（只 emit 候选）。',
  '清理目标的路径模板：%TEMP%、%USERPROFILE%、%LOCALAPPDATA%、%APPDATA%、%WINDIR%；代码里用 ctx.system.env.get("TEMP") 等取实际路径，不要硬编码用户名。',
  '用 ctx.logger 记录关键日志；除了 JSON 外不要输出解释性文字。',
].join('\n')
export const PLUGIN_USER_PREFIX = '需求：'

export const ROOT_HINT =
  '\n\n如果发现「用户目录下某一级目录体积很大、但不在当前扫描根里」，请输出 roots 数组（最多 3 条）：' +
  '[{"rootId":"候选里的 rootId","reason":"为什么建议加入扫描范围（中文，30 字内）"}]。' +
  'rootId 必须逐字来自候选列表；没有把握就输出空数组。新增扫描根需要用户确认后才会生效。'

export const SELECTION_HINT =
  '\n\n另外，请从上面「候选清理项」中挑选你认为值得清理的项，输出 selection 数组（最多 30 条）：' +
  '[{"itemId":"候选里的 id","reason":"为什么建议清理（中文，30 字内）"}]。' +
  'itemId 必须逐字来自候选列表；不确定就少选或不选。只依据体积、风险等级与任务归类判断，不要臆造路径。'

export const RULE_HINT =
  '\n\n如果发现有价值、但当前规则库未覆盖的可重建缓存，请另外输出 rules 数组（最多 5 条）：' +
  '[{"name":"名称","category":"分类key","risk":"safe|caution|risky","target":{"type":"clear_dir","path":"%LOCALAPPDATA%/某软件/Cache"},"reason":"依据"}]；没有则输出 "rules": []。' +
  '只建议可重建的缓存，不得建议删除用户数据。'

function positiveRuleNumber(value: unknown, max: number): number | undefined {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return undefined
  return Math.min(max, Math.max(1, Math.trunc(number)))
}

/** 把 AI 给出的 rules 规范化成可校验的建议（最多 5 条） */
export function normalizeRuleSuggestions(input: unknown): AiRuleSuggestion[] {
  if (!Array.isArray(input)) return []
  const output: AiRuleSuggestion[] = []
  for (const item of input.slice(0, 5)) {
    if (!item || typeof item !== 'object') continue
    const target = (item as any).target
    if (!target || typeof target !== 'object') continue
    if (!RULE_TARGET_TYPES.includes(target.type) || !SUPPORTED_RULE_TYPES.includes(target.type)) continue
    if (!target.path && !target.paths?.length && !target.base && !target.bases?.length) continue
    const rawRisk = (item as any).risk
    const risk: RiskLevel = rawRisk === 'safe' || rawRisk === 'caution' || rawRisk === 'risky' ? rawRisk : 'caution'
    output.push({
      name: sanitizeAiDisplayText((item as any).name ?? 'AI 建议规则', 60),
      category: sanitizeAiDisplayText((item as any).category ?? 'ai-custom', 40),
      categoryLabel: sanitizeAiDisplayText((item as any).categoryLabel ?? (item as any).category ?? 'AI 建议', 40),
      risk,
      target: {
        type: target.type,
        ...(target.path ? { path: String(target.path).slice(0, 1024) } : {}),
        ...(Array.isArray(target.paths) ? { paths: target.paths.map(String).filter((value: string) => value.trim()).slice(0, 20) } : {}),
        ...(target.base ? { base: String(target.base).slice(0, 1024) } : {}),
        ...(Array.isArray(target.bases) ? { bases: target.bases.map(String).filter((value: string) => value.trim()).slice(0, 20) } : {}),
        ...(target.pattern ? { pattern: String(target.pattern).slice(0, 256) } : {}),
        ...(Array.isArray(target.names) ? { names: target.names.map(String).filter((value: string) => value.trim()).slice(0, 100) } : {}),
        ...(target.action === 'clear' || target.action === 'delete' ? { action: target.action } : {}),
        ...(positiveRuleNumber(target.olderThanDays, 36500) !== undefined ? { olderThanDays: positiveRuleNumber(target.olderThanDays, 36500) } : {}),
        ...(positiveRuleNumber(target.minSizeMb, 1_048_576) !== undefined ? { minSizeMb: positiveRuleNumber(target.minSizeMb, 1_048_576) } : {}),
        ...(positiveRuleNumber(target.maxDepth, 64) !== undefined ? { maxDepth: positiveRuleNumber(target.maxDepth, 64) } : {}),
      },
      reason: sanitizeAiDisplayText((item as any).reason ?? '', 160),
    })
  }
  return output
}
