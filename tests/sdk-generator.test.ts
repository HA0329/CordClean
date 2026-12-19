import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkSdkArtifacts, generateSdk, SDK_GENERATED_MODULE } from '../scripts/sdk/generate.ts'
import { SDK_WHITELIST } from '../scripts/sdk/whitelist.ts'
import { SDK_MANUAL_SAFETY } from '../packages/shared/src/sdk-manual-safety.ts'

const root = process.cwd()
const sha = (value: string): string => createHash('sha256').update(value.replace(/\r\n/g, '\n'), 'utf8').digest('hex')
let cachedSdk: ReturnType<typeof generateSdk> | undefined
function sdk(): ReturnType<typeof generateSdk> { return (cachedSdk ??= generateSdk({ root, write: false })) }

describe('48.1 SDK 生成器', () => {
  it('只从显式白名单生成公开类型与知识分块', () => {
    const result = sdk()
    const expected = SDK_WHITELIST.map((item) => item.symbol).sort()
    expect(result.bundle.knowledge.map((item) => item.symbol).sort()).toEqual(expected)
    expect(result.bundle.baseline.types.map((item) => item.symbol).sort()).toEqual(expected)
    // 未登记的导出类型不能悄悄进入生成物。
    expect(result.bundle.knowledge.some((item) => item.symbol === 'CategoryMeta')).toBe(false)
    for (const chunk of result.bundle.knowledge) {
      expect(chunk.sourcePath).toMatch(/^packages\/(shared|utils)\/src\//)
      expect(chunk.sourceHash).toMatch(/^[0-9a-f]{64}$/)
      expect(chunk.sdkVersion).toMatch(/^sdk-[0-9a-f]{16}$/)
      expect(chunk.schemaVersion).toBe(1)
      expect(chunk.sdkVersion).toBe(result.bundle.sdkVersion)
    }
  })

  it('从真实 TypeScript 源码生成可追溯的字段、Schema 与声明文件', () => {
    const result = sdk()
    const taskScan = result.bundle.knowledge.find((item) => item.symbol === 'TaskScanContext')!
    expect(taskScan.topic).toBe('scan')
    expect(taskScan.fields.map((field) => field.name)).toContain('reportRoot')
    expect(taskScan.fields.find((field) => field.name === 'signal')?.readonly).toBe(true)
    expect(taskScan.fields.find((field) => field.name === 'config')?.readonly).toBe(true)

    const schema = JSON.parse(result.files.get('sdk/generated/schema.json')!) as any
    expect(schema.types.ScanCompleteness.properties.status.enum).toEqual(['complete', 'partial', 'limited', 'cancelled'])
    expect(schema.types.TaskScanContext.properties.reportRoot).toBeTruthy()
    expect(schema.types.TaskScanContext.properties.env.properties.platform.enum).toContain('win32')

    const dts = result.files.get('sdk/generated/sdk.d.ts')!
    expect(dts).toContain('export interface TaskScanContext')
    expect(dts).toContain('export interface ScanCoverage')
    expect(dts).toContain('export interface ScanCompleteness')
    expect(dts).toContain('export interface TaskLogger')
  })

  it('sourceHash 对应真实源码内容，而不是手写摘要', () => {
    const result = sdk()
    for (const type of result.bundle.baseline.types) {
      const actual = sha(readFileSync(path.join(root, type.sourcePath), 'utf8'))
      expect(actual, type.sourcePath).toBe(type.sourceHash)
    }
  })

  it('相同源码重复生成内容稳定，时间戳只进入 meta', () => {
    const first = sdk()
    const second = generateSdk({ root, generatedAt: new Date('2026-12-13T01:00:00.000Z') })
    expect([...first.files.entries()]).toEqual([...second.files.entries()])
    expect(first.meta.generatedAt).not.toBe(second.meta.generatedAt)
    for (const content of first.files.values()) expect(content).not.toContain('2026-12-13T01:00:00.000Z')
    expect(first.files.has(SDK_GENERATED_MODULE)).toBe(true)
  })

  it('基线包含 RPC 与执行契约，且知识哈希可复算', () => {
    const result = sdk()
    expect(result.bundle.baseline.rpcMethods.length).toBeGreaterThan(70)
    expect(result.bundle.baseline.rpcMethods.some((item) => item.name === 'clean/start' && item.risk === 'high')).toBe(true)
    expect(result.bundle.baseline.executionContracts.map((item) => item.name)).toEqual(['CleanerLike', 'CompensateLike', 'ExecutorLike', 'PathPolicyLike'])
    expect(result.bundle.baseline.knowledgeHash).toMatch(/^[0-9a-f]{64}$/)
    expect(result.bundle.baseline.typescriptVersion).toBe('5.9.3')
  })

  it('sdk:check 检测生成物漂移，不自动改写', () => {
    expect(checkSdkArtifacts({ root }, sdk()).ok).toBe(true)
    const file = path.join(root, 'sdk/generated/knowledge.json')
    const original = readFileSync(file, 'utf8')
    try {
      writeFileSync(file, original + '\n// intentional test drift\n', 'utf8')
      const checked = checkSdkArtifacts({ root }, sdk())
      expect(checked.ok).toBe(false)
      expect(checked.differences.some((item) => item.file === 'sdk/generated/knowledge.json')).toBe(true)
      expect(readFileSync(file, 'utf8')).toContain('intentional test drift')
    } finally {
      writeFileSync(file, original, 'utf8')
    }
    expect(checkSdkArtifacts({ root }, sdk()).ok).toBe(true)
  })

  it('48.7 覆盖 CleanItem/TaskDefinition/Manifest/权限/RPC/UI 契约', () => {
    const result = sdk()
    const symbols = new Set(result.bundle.knowledge.map((item) => item.symbol))
    for (const symbol of ['CleanItem', 'TaskDefinition', 'PluginManifest', 'PluginPermissions', 'PluginUiContributions', 'ApiMap']) {
      expect(symbols.has(symbol), symbol).toBe(true)
    }
    expect(result.bundle.baseline.manifest.map((item) => item.field)).toEqual(expect.arrayContaining(['permissions', 'entry', 'kind']))
    expect(result.bundle.baseline.permissions.map((item) => item.name)).toEqual(expect.arrayContaining(['network', 'subprocess', 'services']))
    const apiMap = result.bundle.knowledge.find((item) => item.symbol === 'ApiMap')!
    expect(apiMap.topic).toBe('rpc')
    expect(apiMap.fields.length).toBeGreaterThan(70)
    expect(apiMap.fields.some((field) => field.name === 'clean/start')).toBe(true)
    const schema = JSON.parse(result.files.get('sdk/generated/schema.json')!) as any
    expect(schema.types.CleanItem.properties.risk).toBeTruthy()
    expect(schema.types.PluginUiContributions.properties.commands).toBeTruthy()
  })

  it('49.3 覆盖文件系统/执行/补偿/隔离区/插件生命周期/错误/原生契约', () => {
    const result = sdk()
    const symbols = new Set(result.bundle.knowledge.map((item) => item.symbol))
    for (const symbol of [
      'PathPolicyLike',
      'PathPolicyCheck',
      'ExecutorLike',
      'CompensateLike',
      'CleanReport',
      'QuarantineLike',
      'QuarantineRecord',
      'PluginManagerLike',
      'PluginRuntimeInfo',
      'UiContributionApi',
      'RpcFailure',
      'RpcError',
      'NativeDeleteResult',
      'WindowsNativeFsCapabilities',
    ]) {
      expect(symbols.has(symbol), symbol).toBe(true)
    }
    expect(result.bundle.knowledge.length).toBeGreaterThanOrEqual(45)
    const dts = result.files.get('sdk/generated/sdk.d.ts')!
    expect(dts).toContain('export interface NativeDeleteResult')
    expect(dts).toContain('export interface PathPolicyLike')
    expect(dts).not.toMatch(/import\(['"]\.\//)
    const schema = JSON.parse(result.files.get('sdk/generated/schema.json')!) as any
    expect(schema.types.NativeDeleteResult.properties.status.enum).toContain('deleted')
    expect(schema.types.PathPolicyCheck.properties.allowed).toBeTruthy()
  })

  it('人工安全语义独立于生成知识，且引用当前 SDK 符号', () => {
    const result = sdk()
    expect(SDK_MANUAL_SAFETY.version).toMatch(/^round4[89]/)
    expect(SDK_MANUAL_SAFETY.rules.some((rule) => rule.id === 'scan-coverage-is-not-delete-authorization')).toBe(true)
    const symbols = new Set(result.bundle.knowledge.map((item) => item.symbol))
    for (const rule of SDK_MANUAL_SAFETY.rules) {
      for (const symbol of rule.requiredSymbols ?? []) expect(symbols.has(symbol), `${rule.id}: ${symbol}`).toBe(true)
    }
    // 人工规则文本不能出现在自动生成的知识分块里。
    const generatedText = JSON.stringify(result.bundle.knowledge)
    expect(generatedText).not.toContain('扫描覆盖证据不是删除授权')
  })
})
