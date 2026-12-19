import { describe, expect, it } from 'vitest'
import type { SdkBaseline } from '../packages/shared/src/sdk-context.ts'
import { compareSdkBaselines } from '../packages/shared/src/sdk-context.ts'

function baseline(overrides: Partial<SdkBaseline> = {}): SdkBaseline {
  return {
    schemaVersion: 1,
    projectVersion: '0.6.15',
    sdkVersion: 'sdk-old',
    typescriptVersion: '5.9.3',
    generatorVersion: '48.1.0',
    knowledgeHash: 'knowledge-old',
    types: [
      { symbol: 'ScanCoverage', sourcePath: 'packages/shared/src/index.ts', sourceHash: 'source-old', signatureHash: 'sig-old', topic: 'scan', risk: 'high' },
    ],
    rpcMethods: [
      { name: 'clean/start', sourcePath: 'packages/shared/src/rpc.ts', sourceHash: 'rpc-old', paramsSignature: 'old', resultSignature: 'CleanReport', risk: 'high' },
    ],
    manifest: [
      { field: 'permissions', sourcePath: 'packages/shared/src/plugin-manifest.ts', sourceHash: 'manifest-old', required: true, risk: 'high' },
    ],
    permissions: [
      { name: 'network', sourcePath: 'packages/shared/src/plugin-manifest.ts', sourceHash: 'permission-old', effect: 'boolean', risk: 'high' },
    ],
    executionContracts: [
      { name: 'ExecutorLike', sourcePath: 'packages/shared/src/services.ts', sourceHash: 'exec-old', signature: 'old-exec', risk: 'high' },
    ],
    ...overrides,
  }
}

describe('48.3 项目基线与差异比较器', () => {
  it('相同基线没有差异', () => {
    const diff = compareSdkBaselines(baseline(), baseline())
    expect(diff.items).toEqual([])
    expect(diff.summary).toEqual({ low: 0, medium: 0, high: 0, humanReview: 0 })
  })

  it('新增低风险、删除/签名变化高风险并要求人工审核', () => {
    const next = baseline({
      types: [
        { symbol: 'ScanCoverage', sourcePath: 'packages/shared/src/index.ts', sourceHash: 'source-new', signatureHash: 'sig-new', topic: 'scan', risk: 'high' },
        { symbol: 'TaskScanContext', sourcePath: 'packages/shared/src/task.ts', sourceHash: 'source-a', signatureHash: 'sig-a', topic: 'scan', risk: 'high' },
      ],
    })
    const diff = compareSdkBaselines(baseline(), next)
    const scan = diff.items.find((item) => item.symbol === 'ScanCoverage')!
    expect(scan.changeType).toBe('signature-changed')
    expect(scan.riskLevel).toBe('high')
    expect(scan.requiresHumanReview).toBe(true)
    expect(scan.affectedKnowledge).toContain('type:ScanCoverage')

    const added = diff.items.find((item) => item.symbol === 'TaskScanContext')!
    expect(added.changeType).toBe('added')
    expect(added.riskLevel).toBe('low')
    expect(added.requiresHumanReview).toBe(false)

    const removed = compareSdkBaselines(next, baseline()).items.find((item) => item.symbol === 'TaskScanContext')!
    expect(removed.changeType).toBe('removed')
    expect(removed.riskLevel).toBe('high')
    expect(removed.requiresHumanReview).toBe(true)
  })

  it('源码哈希变化但签名相同：识别为 source-changed 中风险', () => {
    const next = baseline({
      types: [
        { symbol: 'ScanCoverage', sourcePath: 'packages/shared/src/index.ts', sourceHash: 'source-new', signatureHash: 'sig-old', topic: 'scan', risk: 'high' },
      ],
    })
    const item = compareSdkBaselines(baseline(), next).items.find((entry) => entry.symbol === 'ScanCoverage')!
    expect(item.changeType).toBe('source-changed')
    expect(item.riskLevel).toBe('medium')
    expect(item.requiresHumanReview).toBe(false)
  })

  it('RPC 参数变化和破坏性契约变化必须人工审核', () => {
    const next = baseline({
      rpcMethods: [
        { name: 'clean/start', sourcePath: 'packages/shared/src/rpc.ts', sourceHash: 'rpc-old', paramsSignature: 'new', resultSignature: 'CleanReport', risk: 'high' },
      ],
      executionContracts: [
        { name: 'ExecutorLike', sourcePath: 'packages/shared/src/services.ts', sourceHash: 'exec-new', signature: 'new-exec', risk: 'high' },
      ],
    })
    const diff = compareSdkBaselines(baseline(), next)
    const rpc = diff.items.find((item) => item.domain === 'rpc')!
    expect(rpc.riskLevel).toBe('high')
    expect(rpc.requiresHumanReview).toBe(true)
    const execution = diff.items.find((item) => item.domain === 'execution')!
    expect(execution.riskLevel).toBe('high')
    expect(execution.requiresHumanReview).toBe(true)
  })

  it('Manifest 字段/权限新增与知识哈希变化分级正确', () => {
    const next = baseline({
      manifest: [
        { field: 'permissions', sourcePath: 'packages/shared/src/plugin-manifest.ts', sourceHash: 'manifest-old', required: false, risk: 'high' },
        { field: 'client', sourcePath: 'packages/shared/src/plugin-manifest.ts', sourceHash: 'manifest-new', required: false, risk: 'medium' },
      ],
      permissions: [
        { name: 'network', sourcePath: 'packages/shared/src/plugin-manifest.ts', sourceHash: 'permission-old', effect: 'boolean', risk: 'high' },
        { name: 'subprocess', sourcePath: 'packages/shared/src/plugin-manifest.ts', sourceHash: 'permission-new', effect: 'boolean', risk: 'high' },
      ],
      knowledgeHash: 'knowledge-new',
    })
    const diff = compareSdkBaselines(baseline(), next)
    expect(diff.items.find((item) => item.symbol === 'permissions' && item.domain === 'manifest')?.riskLevel).toBe('high')
    expect(diff.items.find((item) => item.symbol === 'client' && item.domain === 'manifest')?.riskLevel).toBe('medium')
    expect(diff.items.find((item) => item.symbol === 'subprocess' && item.domain === 'permissions')?.riskLevel).toBe('high')
    expect(diff.items.find((item) => item.domain === 'knowledge')?.changeType).toBe('knowledge-stale')
    expect(diff.summary.humanReview).toBeGreaterThan(0)
  })
})
