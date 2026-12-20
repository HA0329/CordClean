/**
 * 文档单一来源标记工具（v0.27.0 文档/工程效率反内卷）。
 *
 * docs/project-facts.json（pnpm facts 生成）是计数的单一来源，package.json.version 是版本的单一来源。
 * 当前口径文档里的易变数字/版本用注释标记包起来：
 *
 *   <!--cc:version-->0.27.0<!--/cc:version-->
 *   <!--cc:testCases-->1213<!--/cc:testCases-->
 *   <!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->
 *
 * 标记注释在 GitHub/Markdown/HTML 中不可见，渲染文本保持原样；同步时只改标记内部，不动叙述文字。
 * 历史快照（release-notes-*.md、verification/、CHANGELOG.md 等）不放标记，保留发布时数字。
 */

export const DOC_MARKER_RE = /<!--\s*cc:([A-Za-z][A-Za-z0-9-]*)\s*-->([\s\S]*?)<!--\s*\/cc:\1\s*-->/g

/** 参与 docs:sync 的“当前口径”文档；历史快照文件不在其中。 */
export const DOC_SYNC_FILES = [
  'README.md',
  'CONTRIBUTING.md',
  'docs/architecture.md',
  'docs/thesis-outline.md',
  'docs/test-plan.md',
  'docs/current-baseline.md',
  'docs/benchmark.md',
  'docs/ai-prompts.md',
  'docs/proposal-alignment.md',
  'docs/plugin-authoring.md',
  'docs/rules-report.md',
  'docs/mentor-brief/01-head.html',
  'docs/mentor-brief/02-body-a.html',
  'docs/mentor-brief/03-body-b.html',
  'docs/mentor-brief/04-body-c.html',
  'docs/mentor-brief/05-script.html',
] as const

export interface DocFactsShape {
  version: string
  plugins: { total: number; defaultEnabled: number }
  tasks: number
  rpcMethods: number
  tests: { files: number; cases: number }
  rules: { totalCategories: number; totalRules: number; catalogCategories: number; catalogRules: number; extraCategories: number; extraRules: number }
}

export function buildDocTokens(pkgVersion: string, facts: DocFactsShape): Record<string, string> {
  if (facts.version !== pkgVersion) {
    throw new Error(`docs:sync 版本不一致：package.json=${pkgVersion}，docs/project-facts.json=${facts.version}；请先运行 pnpm facts`)
  }
  const version = pkgVersion
  return {
    version,
    versionCode: `\`${version}\``,
    releaseTag: `v${version}`,
    plugins: String(facts.plugins.total),
    defaultEnabledPlugins: String(facts.plugins.defaultEnabled),
    tasks: String(facts.tasks),
    rpc: String(facts.rpcMethods),
    rules: String(facts.rules.totalRules),
    ruleCategories: String(facts.rules.totalCategories),
    catalogCategories: String(facts.rules.catalogCategories),
    catalogRules: String(facts.rules.catalogRules),
    extraCategories: String(facts.rules.extraCategories),
    extraRules: String(facts.rules.extraRules),
    testFiles: String(facts.tests.files),
    testCases: String(facts.tests.cases),
    // README 顶部唯一需要随版本变化的一段自动生成文字；历史摘要统一放 CHANGELOG。
    latestReleaseBlock:
      `当前版本 \`${version}\`；最新发布：[v${version} 发布说明](docs/release-notes-v${version}.md)；` +
      '完整历史摘要见 [CHANGELOG.md](CHANGELOG.md)。',
  }
}

export interface MarkerReplaceResult {
  text: string
  /** 命中的标记数量（含未知标记） */
  count: number
  /** 命中的 token 名（去重） */
  used: string[]
  /** 未知 token 名（同步/检查都会报错） */
  unknown: string[]
}

/** 把标记内部的旧值替换为 tokens 中的当前值；不改动标记外正文。 */
export function replaceDocMarkers(text: string, tokens: Record<string, string>): MarkerReplaceResult {
  const used = new Set<string>()
  const unknown = new Set<string>()
  let count = 0
  const out = text.replace(DOC_MARKER_RE, (match, name: string) => {
    count += 1
    used.add(name)
    if (!Object.prototype.hasOwnProperty.call(tokens, name)) {
      unknown.add(name)
      return match
    }
    return `<!--cc:${name}-->${tokens[name]}<!--/cc:${name}-->`
  })
  return { text: out, count, used: [...used], unknown: [...unknown] }
}

/** 去掉标记包围，只留渲染文本（docs:check 等旧口径检查应先经过它）。 */
export function stripDocMarkers(text: string): string {
  return text.replace(DOC_MARKER_RE, '$2')
}
