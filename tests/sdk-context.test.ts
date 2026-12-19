import { describe, expect, it } from 'vitest'
import { SDK_BUNDLE } from '../packages/shared/src/sdk-generated.ts'
import { SDK_MANUAL_SAFETY } from '../packages/shared/src/sdk-manual-safety.ts'
import { checkSdkContext } from '../packages/shared/src/sdk-context.ts'

const cleanerRequirement = '写一个清理临时文件的插件'
const hashes = Object.fromEntries(SDK_BUNDLE.baseline.types.map((item) => [item.sourcePath, item.sourceHash]))

describe('48.4 五态工程上下文完整性检查', () => {
  it('当前源码与人工安全规则齐全时返回 complete', () => {
    const report = checkSdkContext({ requirement: cleanerRequirement, kind: 'cleaner' }, SDK_BUNDLE, SDK_MANUAL_SAFETY, {
      observedSourceHashes: hashes,
      observedProjectVersion: SDK_BUNDLE.baseline.projectVersion,
    })
    expect(report.status).toBe('complete')
    expect(report.canGenerate).toBe(true)
    expect(report.requiredTopics).toEqual(expect.arrayContaining(['scan', 'clean-item', 'task', 'manifest', 'rpc']))
    expect(report.requiredScope).toContain('cleanup-execution')
    expect(report.issues.filter((issue) => issue.severity === 'blocking')).toEqual([])
  })

  it('缺失关键扫描主题/符号时 insufficient，清理能力和代码生成均阻断', () => {
    const broken = { ...SDK_BUNDLE, knowledge: SDK_BUNDLE.knowledge.filter((chunk) => chunk.topic !== 'scan') }
    const report = checkSdkContext({ requirement: cleanerRequirement, kind: 'cleaner' }, broken, SDK_MANUAL_SAFETY, {
      observedSourceHashes: hashes,
      observedProjectVersion: SDK_BUNDLE.baseline.projectVersion,
    })
    expect(report.status).toBe('insufficient')
    expect(report.canGenerate).toBe(false)
    expect(report.missing).toContain('topic:scan')
    expect(report.blockedCapabilities).toEqual(expect.arrayContaining(['cleanup-execution', 'code-generation']))
  })

  it('源码哈希过期时 stale，必须刷新而不是继续生成', () => {
    const staleHashes = { ...hashes }
    staleHashes[SDK_BUNDLE.baseline.types[0]!.sourcePath] = 'deadbeef'
    const report = checkSdkContext({ requirement: cleanerRequirement, kind: 'cleaner' }, SDK_BUNDLE, SDK_MANUAL_SAFETY, {
      observedSourceHashes: staleHashes,
      observedProjectVersion: SDK_BUNDLE.baseline.projectVersion,
    })
    expect(report.status).toBe('stale')
    expect(report.canGenerate).toBe(false)
    expect(report.staleItems.length).toBeGreaterThan(0)
    expect(report.issues.some((issue) => issue.category === 'source')).toBe(true)
  })

  it('项目版本不一致时 stale', () => {
    const report = checkSdkContext({ requirement: cleanerRequirement, kind: 'cleaner' }, SDK_BUNDLE, SDK_MANUAL_SAFETY, {
      observedProjectVersion: '9.9.9',
    })
    expect(report.status).toBe('stale')
    expect(report.issues.some((issue) => issue.id === 'project-version-stale')).toBe(true)
  })

  it('人工安全规则引用不存在的源码符号时 conflict，优先于普通缺失', () => {
    const manual = {
      ...SDK_MANUAL_SAFETY,
      rules: [
        ...SDK_MANUAL_SAFETY.rules,
        { id: 'manual-bad-ref', title: '错误引用', severity: 'blocking' as const, text: '测试用', requiredSymbols: ['ThisSymbolNoLongerExists'] },
      ],
    }
    const report = checkSdkContext({ requirement: cleanerRequirement, kind: 'cleaner' }, SDK_BUNDLE, manual, {
      observedProjectVersion: SDK_BUNDLE.baseline.projectVersion,
    })
    expect(report.status).toBe('conflict')
    expect(report.conflicts).toContain('manual-bad-ref')
    expect(report.canGenerate).toBe(false)
  })

  it('缺失非关键 UI 时 partial 且受限，但保留全部问题列表', () => {
    // UI 不是删除安全的关键上下文；缺失时只允许受限生成。
    const withoutUi = { ...SDK_BUNDLE, knowledge: SDK_BUNDLE.knowledge.filter((chunk) => chunk.topic !== 'ui') }
    const report = checkSdkContext({ requirement: '做一个只展示只读信息的卡片', kind: 'widget' }, withoutUi, SDK_MANUAL_SAFETY, {
      observedProjectVersion: SDK_BUNDLE.baseline.projectVersion,
    })
    expect(report.status).toBe('partial')
    expect(report.canGenerate).toBe(true)
    expect(report.restrictedScope).toContain('ui-knowledge-missing')
    expect(report.issues.some((issue) => issue.id === 'partial-ui-knowledge')).toBe(true)
  })

  it('多个问题同时存在时保留问题列表，状态按优先级判定', () => {
    const broken = { ...SDK_BUNDLE, knowledge: SDK_BUNDLE.knowledge.filter((chunk) => chunk.topic !== 'scan') }
    const report = checkSdkContext({ requirement: cleanerRequirement, kind: 'cleaner' }, broken, SDK_MANUAL_SAFETY, {
      observedSourceHashes: hashes,
      observedProjectVersion: '9.9.9',
    })
    // 关键上下文缺失优先于过期；但 stale 问题也必须保留在 issues 中。
    expect(report.status).toBe('insufficient')
    expect(report.issues.some((issue) => issue.id === 'project-version-stale')).toBe(true)
    expect(report.issues.some((issue) => issue.id === 'missing-topic-scan')).toBe(true)
  })
})
