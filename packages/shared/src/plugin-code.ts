/**
 * 外部插件源码与依赖声明的静态契约检查（纯函数，不依赖 Node API）。
 *
 * 当前 AI 工坊默认生成原生 Cordis v2 多文件插件包；旧式 worker cleaner 仅作兼容。
 * 外部插件不能 import 项目内部包（`@cordclean/*`）或框架包（`@cordisjs/*`）；
 * 需要第三方能力时，必须在 `dependencies` 里声明，安装流程会把依赖装到插件目录，
 * 用户确认后才会下载。生成端、安装端、测试共用这套规则。
 */

export interface PluginCodeCheck {
  ok: boolean
  errors: string[]
  warnings: string[]
}

export interface PluginCodeOptions {
  /** 声明依赖：包名 → 版本范围（semver） */
  dependencies?: Record<string, string>
  /**
   * worker = 旧式零依赖 cleaner 外部插件；
   * native = 原生 Cordis 通用插件（apply(ctx)，P1 起 AI 工坊默认）。
   */
  mode?: 'worker' | 'native'
  /**
   * v2 插件包（目录 + plugin.json）允许入口 import 包内相对文件；
   * 旧版单文件插件保持禁止（false）。相对路径的越界由安装事务的 realpath 检查兜底。
   */
  allowRelativeImports?: boolean
  /**
   * 是否要求入口形状（apply/name 或 default/setup）。默认 true。
   * 包内 helper 模块可设为 false：只做危险 API / import 画像等通用契约检查，
   * 不把 helper 当成独立 Cordis 插件，也不要求它重复导出 inject/name。
   */
  entryShape?: boolean
}

export type PluginDependencyMap = Record<string, string>

const MAX_DEPENDENCIES = 8
const PACKAGE_NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const VERSION_RE = /^[~^]?\d+(?:\.\d+){0,2}(?:[-+][0-9A-Za-z.-]+)?$/

function hasInject(code: string, service: string): boolean {
  return new RegExp(`export\\s+const\\s+inject\\s*=\\s*\\[[^\\]]*['"]${service}['"]`).test(code)
}

const FORBIDDEN: Array<{ pattern: RegExp; message: string }> = [
  { pattern: /child_process/, message: '禁止使用 child_process（不能起子进程）' },
  { pattern: /process\.exit/, message: '禁止调用 process.exit' },
  { pattern: /\beval\s*\(|\bnew\s+Function\s*\(/, message: '禁止动态代码执行（eval / new Function），静态契约无法审查动态生成代码' },
  { pattern: /\b(fs|require\(['"]node:fs['"]\))\.(rm|rmSync|unlink|unlinkSync|rmdir|rmdirSync)\b/, message: '禁止直接删除文件，删除必须交给内核' },
  { pattern: /\b(rmSync|unlinkSync|rmdirSync)\s*\(/, message: '禁止直接删除文件，删除必须交给内核' },
  { pattern: /\b(fetch|axios|XMLHttpRequest)\b|from ['"]node:https?['"]/, message: '禁止插件内发起网络请求' },
  { pattern: /\bexecSync\b|\bspawnSync\b|\bshell\s*:/, message: '禁止起子进程或 shell' },
]

/** 生成插件允许 import 的 Node 内置模块 */
const ALLOWED_NODE_MODULES = new Set([
  'node:fs',
  'node:fs/promises',
  'node:path',
  'node:os',
  'node:url',
  'node:util',
  'node:crypto',
])

/** 校验依赖声明：包名合法、版本是 semver 范围、数量受限，禁止 file/git/URL 规格 */
export function validatePluginDependencies(input: unknown): string[] {
  const errors: string[] = []
  if (input === undefined || input === null) return errors
  if (typeof input !== 'object' || Array.isArray(input)) return ['dependencies 必须是 { 包名: 版本 } 对象']
  const entries = Object.entries(input as Record<string, unknown>)
  if (entries.length > MAX_DEPENDENCIES) errors.push(`依赖最多 ${MAX_DEPENDENCIES} 个，当前 ${entries.length} 个`)
  for (const [name, version] of entries) {
    if (!PACKAGE_NAME_RE.test(name)) {
      errors.push(`非法依赖包名：${name}（只允许 npm 包名，不能是路径/URL/git 规格）`)
      continue
    }
    if (name.startsWith('@cordisjs/') || name.startsWith('@cordclean/')) {
      errors.push(`不允许依赖框架内部包：${name}`)
      continue
    }
    if (typeof version !== 'string' || !VERSION_RE.test(version.trim())) {
      errors.push(`依赖 ${name} 的版本必须是 semver 范围（如 ^1.2.3），当前：${String(version)}`)
    }
  }
  return errors
}

function dependencyPackageName(specifier: string): string {
  if (specifier.startsWith('@')) return specifier.split('/').slice(0, 2).join('/')
  return specifier.split('/')[0]
}

function isDeclaredDependency(specifier: string, dependencies: PluginDependencyMap): boolean {
  const pkg = dependencyPackageName(specifier)
  return Object.prototype.hasOwnProperty.call(dependencies, pkg)
}

function importSpecifiers(code: string): string[] {
  const found: string[] = []
  const patterns = [
    /^\s*import\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ]
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      if (match[1]) found.push(match[1])
    }
  }
  return [...new Set(found)]
}

/**
 * 检查插件源码是否满足「可安装的外部插件」契约。
 * 只做文本/语法形状检查，不执行代码；执行层面的验证由安装流程在 worker 里完成。
 */
export function checkPluginSource(code: string, options: PluginCodeOptions = {}): PluginCodeCheck {
  const errors: string[] = []
  const warnings: string[] = []
  const text = String(code ?? '')
  const dependencies = options.dependencies ?? {}
  const mode = options.mode ?? 'worker'

  if (!text.trim()) return { ok: false, errors: ['代码为空'], warnings }

  errors.push(...validatePluginDependencies(dependencies))

  if (options.entryShape !== false) {
  if (mode === 'native') {
    // 原生 Cordis 插件契约：apply(ctx) / 命名导出 name；可直接使用 ctx 服务
    if (!/export\s+(?:async\s+)?function\s+apply\s*\(/.test(text) && !(/export\s+default\b/.test(text) && /\bapply\s*\(/.test(text))) {
      errors.push('缺少 apply(ctx)（原生 Cordis 插件必须导出 apply 函数）')
    }
    if (!/export\s+const\s+name\s*=/.test(text) && !/\bname\s*:/.test(text)) {
      errors.push('缺少 name（请使用 export const name = "kebab-case"）')
    }
    if (/\bsetup\s*\(/.test(text)) {
      warnings.push('原生 Cordis 插件应使用 apply(ctx)，setup 是旧式 worker 插件字段')
    }
    if (!/export\s+const\s+description\s*=/.test(text) && !/\bdescription\s*:/.test(text)) {
      warnings.push('建议 export const description = "一句话说明插件功能"，否则插件页只能显示兜底说明')
    }
    const kindMatch = text.match(/export\s+const\s+kind\s*=\s*['"]([a-zA-Z-]+)['"]/)
    const pluginKind = kindMatch?.[1] ?? ''
    if (['widget', 'active', 'desktop'].includes(pluginKind)) {
      const hasCommandContribution = /\bcommands\s*:\s*\[/.test(text)
      const hasCommandHandler = /\bctx\.ui\.command\s*\(/.test(text)
      if (!hasCommandContribution || !hasCommandHandler) {
        warnings.push('widget/active/desktop 插件应至少提供一个 commands 按钮（如刷新/运行）并在 apply 中用 ctx.ui.command 注册，否则插件页没有手动入口')
      }
    }
    // 这是硬错误：Cordis 读取未 inject 的 ctx 属性会直接抛错，警告不够。
    // 典型踩坑：只 inject ui，却在代码里 if (ctx.cleaner) 探测能力。
    const requiredInject = [
      'ui',
      'cleaner',
      'window',
      'settings',
      'system',
      'pathPolicy',
      'rules',
      'evaluator',
      'history',
      'quarantine',
      'compensate',
      'executor',
      'recycleBin',
      'ai',
      'aiContext',
      'egress',
    ]
    for (const service of requiredInject) {
      if (new RegExp(`\\bctx\\.${service}\\b`).test(text) && !hasInject(text, service)) {
        errors.push(
          `使用了 ctx.${service}，但没有在 inject 中声明 "${service}"；Cordis 会直接抛错。不要用 if (ctx.${service}) 探测能力，只使用已 inject 的服务。`,
        )
      }
    }
  } else {
    if (!/export\s+default\b/.test(text)) {
      errors.push('缺少 export default（外部插件必须默认导出一个插件对象）')
    }
    if (!/\bsetup\s*\(/.test(text)) {
      errors.push('缺少 setup(ctx, config)（外部插件必须提供 setup 函数）')
    }
    if (!/\bname\s*:/.test(text)) {
      errors.push('缺少 name（插件必须有 kebab-case 名称）')
    }
    if (options.dependencies && Object.keys(dependencies).length === 0) {
      warnings.push('dependencies 为空对象；如果不需要第三方包，可以省略该字段')
    }
  }
  }

  // 外部插件契约：直接导出对象/模块，不能使用项目内部 helper
  if (/\bdefineCleanerPlugin\b/.test(text)) {
    errors.push(
      '外部插件不能使用 defineCleanerPlugin（该 helper 来自 @cordclean/shared，生成文件无法解析）；原生插件直接 export function apply(ctx)，worker 插件直接 export default { name, capabilities, Config, setup }',
    )
  }

  // import 画像：Node 内置白名单 + 已声明依赖；框架包/未声明包/相对路径一律拒绝
  for (const specifier of importSpecifiers(text)) {
    if (ALLOWED_NODE_MODULES.has(specifier)) continue
    if (specifier.startsWith('@cordisjs/') || specifier.startsWith('@cordclean/')) {
      errors.push(
        `不能 import "${specifier}"：外部插件不能依赖框架内部包；请用普通对象契约，不要使用 defineCleanerPlugin`,
      )
      continue
    }
    if (specifier.startsWith('.')) {
      if (options.allowRelativeImports) continue
      errors.push(`不能 import 相对路径 "${specifier}"：外部插件必须是单文件，不能引用本地其它文件`)
      continue
    }
    if (!isDeclaredDependency(specifier, dependencies)) {
      errors.push(
        `不能 import "${specifier}"：请在 dependencies 中声明它（例如 "${dependencyPackageName(specifier)}": "^x.y.z"），安装时会下载并放到插件目录`,
      )
    }
  }

  for (const rule of FORBIDDEN) {
    if (rule.pattern.test(text)) errors.push(rule.message)
  }

  if (mode === 'worker') {
    if (!/\bcapabilities\s*:/.test(text)) {
      warnings.push('建议在插件对象中声明 capabilities.fsRoots（支持 %TEMP% 等模板），否则目标路径无法通过辖区校验')
    }
    if (!/\b(ctx|scanCtx)\.cleaner\.define\s*\(/.test(text) && !/\bctx\.cleaner\.define\s*\(/.test(text)) {
      warnings.push('没有找到 ctx.cleaner.define(...)，插件可能不会注册清理任务')
    }
    if (!/\bscan\s*\(/.test(text)) {
      warnings.push('没有找到 scan(...)，插件不会产生可清理项')
    }
  }
  if (/\bprocess\.env\b/.test(text)) {
    warnings.push('建议用 ctx.system.env.get(...) 读取环境变量，而不是 process.env')
  }
  if (options.entryShape !== false) {
    for (const dep of Object.keys(dependencies)) {
      const imported = importSpecifiers(text).some((specifier) => dependencyPackageName(specifier) === dep)
      if (!imported) warnings.push(`依赖 ${dep} 已声明但代码里没有 import，安装后可能用不到`)
    }
  }

  return { ok: errors.length === 0, errors, warnings }
}

/**
 * 校验 v2 插件包中的包内相对模块引用是否能解析。
 * 保持为 shared 纯函数，生成端、宿主安装端与测试使用同一规则。
 */
export function validatePluginRelativeImports(files: readonly { path: string; content: string }[]): string[] {
  const paths = new Set(files.map((file) => file.path))
  const errors: string[] = []
  const importPattern = /\b(?:from\s*|import\s*(?:\(\s*)?)(['"])(\.{1,2}\/[^'"]+)\1/g
  for (const file of files) {
    if (!/\.(?:mjs|js)$/i.test(file.path) || file.path.startsWith('client/')) continue
    for (const match of file.content.matchAll(importPattern)) {
      const specifier = match[2]
      const segments = file.path.split('/').slice(0, -1)
      let escaped = false
      for (const part of specifier.split('/')) {
        if (!part || part === '.') continue
        if (part === '..') {
          if (!segments.length) { escaped = true; break }
          segments.pop()
        } else {
          segments.push(part)
        }
      }
      const resolved = segments.join('/')
      // Node 原生 ESM 不会自动补 .mjs/.js 或 /index；必须与包内文件路径精确一致。
      if (escaped || !paths.has(resolved)) {
        errors.push(`文件 ${file.path} 的相对模块引用 ${specifier} 无法在插件包内解析`)
      }
    }
  }
  return [...new Set(errors)]
}
