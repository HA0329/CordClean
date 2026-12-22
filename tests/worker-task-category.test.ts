import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '@cordclean/shared'
import { normalizeWorkerTaskDefinition } from '../packages/core/src/domains/kernel/native-worker-proxy.ts'

const scan = async (): Promise<void> => {}

describe('worker 任务分类规范化（v0.36.2 回归）', () => {
  it('保留共享分类表中的全部 CategoryId（含 browser/privacy/dev）', () => {
    for (const category of Object.keys(CATEGORIES)) {
      const definition = normalizeWorkerTaskDefinition(
        { id: `task-${category}`, name: category, category, risk: 'safe' },
        scan,
      )
      expect(definition.category).toBe(category)
    }
  })

  it('未知分类/风险仍安全回退到 apps/caution', () => {
    const definition = normalizeWorkerTaskDefinition(
      { id: 'task-invalid', name: 'invalid', category: 'privacy-typo', risk: 'fatal' },
      scan,
    )
    expect(definition.category).toBe('apps')
    expect(definition.risk).toBe('caution')
  })

  it('省略 defaultSelected 时保持未声明（由 CleanerService 按 risk 推导），显式 false 仍保留', () => {
    const inferred = normalizeWorkerTaskDefinition({ id: 'task-safe', name: 'safe', category: 'system', risk: 'safe' }, scan)
    expect(inferred.defaultSelected).toBeUndefined()
    const explicitFalse = normalizeWorkerTaskDefinition(
      { id: 'task-false', name: 'false', category: 'system', risk: 'safe', defaultSelected: false },
      scan,
    )
    expect(explicitFalse.defaultSelected).toBe(false)
  })
})
