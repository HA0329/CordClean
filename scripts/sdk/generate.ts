/**
 * 第48轮 SDK 生成器。
 *
 * 只做“从源码提取事实”，不做安全语义推断：
 * - 用项目锁定的 TypeScript Compiler API + TypeChecker；
 * - 只读取显式白名单中的公开符号；
 * - 生成可追溯的 .d.ts、JSON Schema、知识分块和项目基线；
 * - 生成结果排序固定，重复运行字节级稳定；
 * - 时间戳只写 meta.json，不参与内容哈希。
 *
 * CLI：`pnpm sdk:generate` / `pnpm sdk:check`
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import type {
  SdkBaseline,
  SdkBaselineType,
  SdkBundle,
  SdkExecutionContract,
  SdkFieldFact,
  SdkKnowledgeChunk,
  SdkManifestContract,
  SdkPermissionContract,
  SdkRpcMethod,
  SdkTopic,
} from '../../packages/shared/src/sdk-context.ts'
import { SDK_CONTEXT_SCHEMA_VERSION } from '../../packages/shared/src/sdk-context.ts'
import { SDK_EXECUTION_CONTRACTS, SDK_WHITELIST, type SdkWhitelistEntry } from './whitelist.ts'

export const SDK_GENERATOR_VERSION = '48.1.0'
export const SDK_GENERATED_MODULE = 'packages/shared/src/sdk-generated.ts'
export const SDK_GENERATED_DIR = 'sdk/generated'

const CONTENT_OUTPUTS = new Set([
  'sdk/generated/sdk.d.ts',
  'sdk/generated/schema.json',
  'sdk/generated/knowledge.json',
  'sdk/generated/baseline.json',
  SDK_GENERATED_MODULE,
])

export interface SdkGenerateOptions {
  /** 默认 process.cwd()；测试可注入。 */
  root?: string
  /** 只生成内容，不写文件。 */
  write?: boolean
  /** 覆盖当前时间戳（仅 meta.json；测试可用）。 */
  generatedAt?: Date
}

export interface SdkGenerateResult {
  root: string
  files: Map<string, string>
  meta: Record<string, unknown>
  bundle: SdkBundle
}

interface ProgramContext {
  root: string
  program: ts.Program
  checker: ts.TypeChecker
  options: ts.CompilerOptions
  configPath: string
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

function normalizeFile(value: string): string {
  return value.replace(/\\/g, '/')
}

function readText(file: string): string {
  // 生成物统一写 LF；Windows autocrlf 检出会把文件变成 CRLF。
  // 检查时先规范化，避免“同一提交在不同工作区”被误判为漂移。
  return readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
}

function normalizeNewlines(value: string): string {
  return value.replace(/\r\n/g, '\n')
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n'
}

function sortObject<T>(value: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
}

function createProgramContext(root: string): ProgramContext {
  const configPath = ts.findConfigFile(root, ts.sys.fileExists, 'tsconfig.json')
  if (!configPath) throw new Error('找不到 tsconfig.json；SDK 生成器必须在项目根目录运行')
  const config = ts.readConfigFile(configPath, ts.sys.readFile)
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'))
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath))
  const program = ts.createProgram(parsed.fileNames, parsed.options)
  return { root, program, checker: program.getTypeChecker(), options: parsed.options, configPath }
}

function sourceFileFor(ctx: ProgramContext, relative: string): ts.SourceFile {
  const wanted = normalizeFile(relative)
  const found = ctx.program
    .getSourceFiles()
    .find((file) => normalizeFile(path.relative(ctx.root, file.fileName)) === wanted)
  if (!found) throw new Error(`白名单源码文件不存在：${relative}`)
  return found
}

function exportedSymbol(ctx: ProgramContext, sourceFile: ts.SourceFile, name: string): ts.Symbol {
  const moduleSymbol = ctx.checker.getSymbolAtLocation(sourceFile)
  if (!moduleSymbol) throw new Error(`无法读取模块导出：${normalizeFile(sourceFile.fileName)}`)
  const symbol = ctx.checker
    .getExportsOfModule(moduleSymbol)
    .find((item) => item.name === name)
  if (!symbol) throw new Error(`白名单符号不是导出符号：${name}`)
  return symbol
}

function declarationOf(symbol: ts.Symbol): ts.Declaration {
  const declaration = symbol.declarations?.[0]
  if (!declaration) throw new Error(`符号缺少声明：${symbol.name}`)
  return declaration
}

function documentationOf(symbol: ts.Symbol, checker: ts.TypeChecker): string {
  return ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()
}

function typeOf(ctx: ProgramContext, symbol: ts.Symbol): ts.Type {
  return ctx.checker.getDeclaredTypeOfSymbol(symbol)
}

function formattedType(ctx: ProgramContext, type: ts.Type): string {
  return ctx.checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.WriteArrayAsGenericType)
}

function isOptionalSymbol(symbol: ts.Symbol): boolean {
  return Boolean(symbol.flags & ts.SymbolFlags.Optional)
}

function isReadonlyProperty(symbol: ts.Symbol): boolean {
  return (symbol.declarations ?? []).some((decl) => {
    if (!ts.isPropertySignature(decl) && !ts.isPropertyDeclaration(decl)) return false
    return Boolean(decl.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ReadonlyKeyword))
  })
}

function propertyFacts(ctx: ProgramContext, symbol: ts.Symbol): SdkFieldFact[] {
  const type = typeOf(ctx, symbol)
  return ctx.checker
    .getPropertiesOfType(type)
    // 字符串联合类型在 TS 内部会带合成 iterator 属性（名称含随机 type id），
    // 不是公共字段；必须过滤，否则生成物跨 Program 实例不确定。
    .filter((property) => !property.name.startsWith('__@'))
    .map((property): SdkFieldFact => {
      const declaration = property.declarations?.[0] ?? declarationOf(symbol)
      // JSDoc 原文可能带 Windows CRLF；生成物必须与平台无关，先归一。
      const description = normalizeNewlines(documentationOf(property, ctx.checker))
      return {
        name: property.name,
        type: formattedType(ctx, ctx.checker.getTypeOfSymbolAtLocation(property, declaration)),
        optional: isOptionalSymbol(property),
        readonly: isReadonlyProperty(property),
        ...(description ? { description } : {}),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

const SDK_SOURCE_PREFIXES = ['packages/shared/src/', 'packages/utils/src/'] as const

/** 只收集 shared/utils 源码内、被白名单符号直接/间接引用的类型声明。 */
function collectDeclarations(ctx: ProgramContext, roots: readonly ts.Symbol[]): ts.Symbol[] {
  const result = new Map<string, ts.Symbol>()
  const queue = [...roots]
  const seen = new Set<ts.Symbol>()
  while (queue.length) {
    const symbol = queue.shift()!
    if (seen.has(symbol)) continue
    seen.add(symbol)
    const declaration = symbol.declarations?.[0]
    if (!declaration) continue
    const file = declaration.getSourceFile()
    const relative = normalizeFile(path.relative(ctx.root, file.fileName))
    // 只把 shared/utils 中的声明纳入生成类型闭包；Node/DOM/第三方保持外部引用。
    if (SDK_SOURCE_PREFIXES.some((prefix) => relative.startsWith(prefix))) result.set(symbol.name, symbol)
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node)) {
        const referenced = ctx.checker.getSymbolAtLocation(ts.isTypeReferenceNode(node) ? node.typeName : node.expression)
        if (referenced && !seen.has(referenced)) queue.push(referenced)
      }
      ts.forEachChild(node, visit)
    }
    visit(declaration)
  }
  return [...result.values()].sort((a, b) => a.name.localeCompare(b.name))
}

function printDeclarationFile(ctx: ProgramContext, roots: readonly ts.Symbol[]): string {
  const symbols = collectDeclarations(ctx, roots)
  const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed, removeComments: false })
  const generatedDir = path.join(ctx.root, 'sdk', 'generated')
  const chunks: string[] = [
    '/* AUTO-GENERATED by scripts/sdk/generate.ts. Do not edit. */',
    '/* Public CordClean SDK declarations extracted with TypeScript Compiler API. */',
    '/// <reference types="node" />',
    '',
  ]
  for (const symbol of symbols) {
    const declaration = symbol.declarations?.[0]
    if (!declaration) continue
    const source = declaration.getSourceFile()
    if (!ts.isInterfaceDeclaration(declaration) && !ts.isTypeAliasDeclaration(declaration) && !ts.isEnumDeclaration(declaration) && !ts.isClassDeclaration(declaration)) {
      continue
    }
    let text = printer.printNode(ts.EmitHint.Unspecified, declaration, source).trim()
    // 声明源文件里的 import('./x.ts') 是相对源码目录的；输出到 sdk/generated/
    // 后必须重写成相对输出路径，否则 SDK 声明文件不可解析。
    const targetDir = normalizeFile(path.relative(generatedDir, path.dirname(source.fileName)))
    text = text.replace(/import\((['"])\.\/([^'"]+)\1\)/g, `import($1${targetDir}/$2$1)`)
    if (!/^export\b/.test(text)) text = text.replace(/^(interface|type|enum|class)\b/, 'export $1')
    chunks.push(text)
    chunks.push('')
  }
  return chunks.join('\n').replace(/\n{3,}/g, '\n\n') + '\n'
}

function isExternalType(ctx: ProgramContext, type: ts.Type): boolean {
  const symbol = type.aliasSymbol ?? type.getSymbol()
  if (!symbol) return true
  const declaration = symbol.declarations?.[0]
  if (!declaration) return true
  const relative = normalizeFile(path.relative(ctx.root, declaration.getSourceFile().fileName))
  return !SDK_SOURCE_PREFIXES.some((prefix) => relative.startsWith(prefix))
}

function schemaForType(ctx: ProgramContext, type: ts.Type, depth = 0, seen = new Set<number>()): unknown {
  if (depth > 8) return { description: formattedType(ctx, type) }
  if (type.isUnion()) {
    const nonNull = type.types.filter((item) => !(item.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)) && !(item.flags & ts.TypeFlags.Void))
    if (nonNull.length === 1 && nonNull[0] !== type) return schemaForType(ctx, nonNull[0]!, depth + 1, seen)
    if (nonNull.every((item) => item.isStringLiteral() || item.isNumberLiteral() || (item.flags & ts.TypeFlags.BooleanLiteral))) {
      return {
        enum: nonNull.map((item) => {
          if (item.flags & ts.TypeFlags.BooleanLiteral) return (item as ts.Type & { intrinsicName?: string }).intrinsicName === 'true'
          return (item as ts.LiteralType).value ?? null
        }),
      }
    }
    return { anyOf: nonNull.map((item) => schemaForType(ctx, item, depth + 1, seen)) }
  }
  if (type.flags & ts.TypeFlags.StringLike) return { type: 'string' }
  if (type.flags & ts.TypeFlags.NumberLike) return { type: 'number' }
  if (type.flags & ts.TypeFlags.BooleanLike) return { type: 'boolean' }
  if (type.flags & ts.TypeFlags.BigIntLike) return { type: 'integer' }
  if (type.flags & ts.TypeFlags.Null) return { type: 'null' }
  if (type.flags & ts.TypeFlags.Undefined || type.flags & ts.TypeFlags.Void) return {}
  if (type.isStringLiteral()) return { const: type.value }
  if (type.isNumberLiteral()) return { const: type.value }
  const typeId = (type as ts.Type & { id?: number }).id ?? 0
  if (seen.has(typeId)) return { $ref: '#/x-recursive' }
  seen.add(typeId)
  try {
    if (ctx.checker.isArrayType(type) || ctx.checker.isTupleType(type)) {
      const args = ctx.checker.getTypeArguments(type as ts.TypeReference)
      return { type: 'array', items: args.length === 1 ? schemaForType(ctx, args[0]!, depth + 1, seen) : { anyOf: args.map((item) => schemaForType(ctx, item, depth + 1, seen)) } }
    }
    const callSignatures = type.getCallSignatures()
    if (callSignatures.length) return { description: 'function', 'x-typescript-signature': formattedType(ctx, type) }
    if (isExternalType(ctx, type)) {
      return { description: formattedType(ctx, type) }
    }
    if (type.flags & ts.TypeFlags.Object) {
      const properties = ctx.checker.getPropertiesOfType(type)
      if (!properties.length) return { type: 'object', description: formattedType(ctx, type) }
      const schemaProperties: Record<string, unknown> = {}
      const required: string[] = []
      for (const property of properties) {
        const declaration = property.declarations?.[0] ?? declarationOf(property)
        const propertyType = ctx.checker.getTypeOfSymbolAtLocation(property, declaration)
        schemaProperties[property.name] = schemaForType(ctx, propertyType, depth + 1, seen)
        if (!isOptionalSymbol(property)) required.push(property.name)
      }
      return {
        type: 'object',
        properties: sortObject(schemaProperties),
        ...(required.length ? { required: required.sort() } : {}),
        additionalProperties: false,
      }
    }
    return { description: formattedType(ctx, type) }
  } finally {
    seen.delete(typeId)
  }
}

function buildSchema(ctx: ProgramContext, entries: Array<{ entry: SdkWhitelistEntry; type: ts.Type }>): Record<string, unknown> {
  const types: Record<string, unknown> = {}
  for (const item of entries) {
    types[item.entry.symbol] = schemaForType(ctx, item.type)
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'cordclean://sdk/schema',
    schemaVersion: SDK_CONTEXT_SCHEMA_VERSION,
    title: 'CordClean public plugin SDK schema (generated)',
    types: sortObject(types),
  }
}

function sourceHashOf(ctx: ProgramContext, entry: SdkWhitelistEntry): string {
  const file = sourceFileFor(ctx, entry.file)
  return sha256(normalizeNewlines(file.getFullText()))
}

function sourcePathOf(entry: SdkWhitelistEntry): string {
  return entry.file
}

function classifyRpcRisk(name: string): 'low' | 'medium' | 'high' {
  if (/^(clean|scan|plugins\/install|plugins\/uninstall|settings\/set|scheduler\/authorize|ai\/workshop\/draft|ai\/plugin\/install)/.test(name)) return 'high'
  if (/^(plugins|scheduler|quarantine|history|clean\/audit|ai\/)/.test(name)) return 'medium'
  return 'low'
}

function extractRpcMethods(ctx: ProgramContext): SdkRpcMethod[] {
  const sourceFile = sourceFileFor(ctx, 'packages/shared/src/rpc.ts')
  const apiMap = exportedSymbol(ctx, sourceFile, 'ApiMap')
  const type = typeOf(ctx, apiMap)
  const sourceHash = sha256(normalizeNewlines(sourceFile.getFullText()))
  const methods: SdkRpcMethod[] = []
  for (const property of ctx.checker.getPropertiesOfType(type)) {
    const declaration = property.declarations?.[0] ?? declarationOf(apiMap)
    const methodType = ctx.checker.getTypeOfSymbolAtLocation(property, declaration)
    const params = ctx.checker.getPropertyOfType(methodType, 'params')
    const result = ctx.checker.getPropertyOfType(methodType, 'result')
    methods.push({
      name: property.name,
      sourcePath: 'packages/shared/src/rpc.ts',
      sourceHash,
      paramsSignature: params ? formattedType(ctx, ctx.checker.getTypeOfSymbolAtLocation(params, declaration)) : 'void',
      resultSignature: result ? formattedType(ctx, ctx.checker.getTypeOfSymbolAtLocation(result, declaration)) : 'void',
      risk: classifyRpcRisk(property.name),
    })
  }
  return methods.sort((a, b) => a.name.localeCompare(b.name))
}

function extractExecutionContracts(ctx: ProgramContext): SdkExecutionContract[] {
  const contracts: SdkExecutionContract[] = []
  for (const contract of SDK_EXECUTION_CONTRACTS) {
    const sourceFile = sourceFileFor(ctx, contract.file)
    const symbol = exportedSymbol(ctx, sourceFile, contract.symbol)
    contracts.push({
      name: contract.name,
      sourcePath: contract.file,
      sourceHash: sha256(normalizeNewlines(sourceFile.getFullText())),
      signature: formattedType(ctx, typeOf(ctx, symbol)),
      risk: contract.risk,
    })
  }
  return contracts.sort((a, b) => a.name.localeCompare(b.name))
}

function extractManifestContracts(ctx: ProgramContext): { manifest: SdkManifestContract[]; permissions: SdkPermissionContract[] } {
  const manifestEntry = SDK_WHITELIST.find((entry) => entry.symbol === 'PluginManifest')
  if (!manifestEntry) return { manifest: [], permissions: [] }
  const sourceFile = sourceFileFor(ctx, manifestEntry.file)
  const symbol = exportedSymbol(ctx, sourceFile, 'PluginManifest')
  const type = typeOf(ctx, symbol)
  const sourceHash = sha256(normalizeNewlines(sourceFile.getFullText()))
  const manifest = ctx.checker.getPropertiesOfType(type).map((property) => ({
    field: property.name,
    sourcePath: manifestEntry.file,
    sourceHash,
    required: !isOptionalSymbol(property),
    risk: 'high' as const,
  }))
  const permissionsEntry = SDK_WHITELIST.find((entry) => entry.symbol === 'PluginPermissions')
  let permissions: SdkPermissionContract[] = []
  if (permissionsEntry) {
    const permissionsFile = sourceFileFor(ctx, permissionsEntry.file)
    const permissionsSymbol = exportedSymbol(ctx, permissionsFile, 'PluginPermissions')
    const permissionsType = typeOf(ctx, permissionsSymbol)
    const permissionsHash = sha256(normalizeNewlines(permissionsFile.getFullText()))
    permissions = ctx.checker.getPropertiesOfType(permissionsType).map((property) => ({
      name: property.name,
      sourcePath: permissionsEntry.file,
      sourceHash: permissionsHash,
      effect: formattedType(ctx, ctx.checker.getTypeOfSymbolAtLocation(property, permissionsSymbol.declarations?.[0] ?? permissionsFile)),
      risk: 'high' as const,
    }))
  }
  return {
    manifest: manifest.sort((a, b) => a.field.localeCompare(b.field)),
    permissions: permissions.sort((a, b) => a.name.localeCompare(b.name)),
  }
}

function buildKnowledge(
  ctx: ProgramContext,
  entries: Array<{ entry: SdkWhitelistEntry; symbol: ts.Symbol; type: ts.Type; sourceHash: string }>,
  sdkVersion: string,
): SdkKnowledgeChunk[] {
  return entries.map(({ entry, symbol, type, sourceHash }) => {
    const fields = propertyFacts(ctx, symbol)
    const related = collectDeclarations(ctx, [symbol])
      .map((item) => item.name)
      .filter((name) => name !== entry.symbol)
    return {
      id: `${entry.topic}:${entry.symbol.toLowerCase()}`,
      topic: entry.topic,
      symbol: entry.symbol,
      sourcePath: sourcePathOf(entry),
      sourceHash,
      sdkVersion,
      schemaVersion: SDK_CONTEXT_SCHEMA_VERSION,
      title: entry.symbol,
      summary:
        entry.summary?.trim() ||
        normalizeNewlines(documentationOf(symbol, ctx.checker)) ||
        `公开契约 ${entry.symbol}`,
      fields,
      relatedSymbols: related.sort(),
      risk: entry.risk,
    }
  }).sort((a, b) => a.id.localeCompare(b.id))
}

function asBundle(baseline: SdkBaseline, knowledge: SdkKnowledgeChunk[]): SdkBundle {
  return { schemaVersion: SDK_CONTEXT_SCHEMA_VERSION, sdkVersion: baseline.sdkVersion, baseline, knowledge }
}

export function generateSdk(options: SdkGenerateOptions = {}): SdkGenerateResult {
  const root = path.resolve(options.root ?? process.cwd())
  const ctx = createProgramContext(root)
  const packageJson = JSON.parse(readText(path.join(root, 'package.json'))) as { version?: string }
  const entries = SDK_WHITELIST.map((entry) => {
    const sourceFile = sourceFileFor(ctx, entry.file)
    const symbol = exportedSymbol(ctx, sourceFile, entry.symbol)
    const type = typeOf(ctx, symbol)
    const sourceHash = sourceHashOf(ctx, entry)
    return { entry, symbol, type, sourceHash }
  })
  const executionContracts = extractExecutionContracts(ctx)
  const rpcMethods = extractRpcMethods(ctx)
  const sdkSeed = sha256(stableJson({
    projectVersion: packageJson.version ?? '0.0.0',
    typescriptVersion: ts.version,
    generatorVersion: SDK_GENERATOR_VERSION,
    types: entries.map(({ entry, type }) => `${entry.symbol}:${formattedType(ctx, type)}`).sort(),
    executionContracts,
    rpcMethods,
  }))
  const sdkVersion = `sdk-${sdkSeed.slice(0, 16)}`
  const knowledge = buildKnowledge(ctx, entries, sdkVersion)
  // 描述来自源码 JSDoc；Windows autocrlf 下可能带 CRLF。统一按 LF 计算哈希并写产物。
  const knowledgeHash = sha256(normalizeNewlines(stableJson(knowledge)))
  const { manifest, permissions } = extractManifestContracts(ctx)
  const baseline: SdkBaseline = {
    schemaVersion: SDK_CONTEXT_SCHEMA_VERSION,
    projectVersion: packageJson.version ?? '0.0.0',
    sdkVersion,
    typescriptVersion: ts.version,
    generatorVersion: SDK_GENERATOR_VERSION,
    knowledgeHash,
    types: entries.map(({ entry, type, sourceHash }): SdkBaselineType => ({
      symbol: entry.symbol,
      sourcePath: entry.file,
      sourceHash,
      signatureHash: sha256(`${entry.symbol}\n${formattedType(ctx, type)}`),
      topic: entry.topic,
      risk: entry.risk,
    })).sort((a, b) => a.symbol.localeCompare(b.symbol)),
    rpcMethods,
    manifest,
    permissions,
    executionContracts,
  }
  const bundle = asBundle(baseline, knowledge)
  const schema = buildSchema(ctx, entries)
  const dts = printDeclarationFile(ctx, entries.map(({ symbol }) => symbol))
  const files = new Map<string, string>(
    [
      ['sdk/generated/sdk.d.ts', dts],
      ['sdk/generated/schema.json', stableJson(schema)],
      ['sdk/generated/knowledge.json', stableJson(knowledge)],
      ['sdk/generated/baseline.json', stableJson(baseline)],
      [SDK_GENERATED_MODULE, generatedModule(bundle)],
    ].map(([relative, content]) => [relative, normalizeNewlines(content)]),
  )
  const sourceFiles = Object.fromEntries(
    [...new Set([...entries.map((item) => item.entry.file), 'packages/shared/src/rpc.ts'])]
      .sort()
      .map((file) => [file, sha256(normalizeNewlines(readText(path.join(root, file))))]),
  )
  const meta = {
    generatedAt: (options.generatedAt ?? new Date()).toISOString(),
    generatorVersion: SDK_GENERATOR_VERSION,
    typescriptVersion: ts.version,
    projectVersion: baseline.projectVersion,
    sdkVersion,
    knowledgeHash,
    sourceFiles,
    contentHash: sha256(stableJson(Object.fromEntries([...files.entries()].sort(([a], [b]) => a.localeCompare(b))))),
  }
  return { root, files, meta, bundle }
}

function generatedModule(bundle: SdkBundle): string {
  return `/* AUTO-GENERATED by scripts/sdk/generate.ts from the current TypeScript source. Do not edit. */
// Run \`pnpm sdk:generate\` to update; run \`pnpm sdk:check\` in CI to detect drift.
import type { SdkBundle } from './sdk-context.ts'

export const SDK_BUNDLE = ${JSON.stringify(bundle, null, 2)} satisfies SdkBundle
`
}

export interface SdkArtifactCheck {
  ok: boolean
  differences: Array<{ file: string; reason: string }>
  result: SdkGenerateResult
}

/** 只检查，不写文件；CI 使用这个入口，绝不自动改写产物。 */
export function checkSdkArtifacts(
  options: SdkGenerateOptions = {},
  /** 测试可传入已生成结果，避免为每个断言重复构建 TypeScript Program。 */
  generated?: SdkGenerateResult,
): SdkArtifactCheck {
  const result = generated ?? generateSdk({ ...options, write: false })
  const differences: Array<{ file: string; reason: string }> = []
  for (const [relative, expected] of result.files) {
    const absolute = path.join(result.root, relative)
    if (!existsSync(absolute)) {
      differences.push({ file: relative, reason: '生成文件缺失' })
      continue
    }
    const actual = readText(absolute)
    if (actual !== expected) differences.push({ file: relative, reason: '内容与当前源码重新生成的结果不一致' })
  }
  return { ok: differences.length === 0, differences, result }
}

/** 仅供 CLI 调用；测试更推荐 generateSdk/checkSdkArtifacts。 */
export function writeSdkArtifacts(result: SdkGenerateResult): void {
  for (const [relative, content] of result.files) {
    const absolute = path.join(result.root, relative)
    mkdirSync(path.dirname(absolute), { recursive: true })
    writeFileSync(absolute, content, 'utf8')
  }
  const metaFile = path.join(result.root, SDK_GENERATED_DIR, 'meta.json')
  mkdirSync(path.dirname(metaFile), { recursive: true })
  writeFileSync(metaFile, stableJson(result.meta), 'utf8')
}

export function isContentArtifact(relative: string): boolean {
  return CONTENT_OUTPUTS.has(normalizeFile(relative))
}
