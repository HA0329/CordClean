import { describe, expect, it } from 'vitest'
import type { PluginRuntime, TaskDescriptor } from '@cordclean/shared'
import { buildHealthWorkflowModel, taskAvailable } from '../packages/ui/src/components/health-workflow.ts'

function task(id: string, pluginId: string, category: TaskDescriptor['category'], risk: TaskDescriptor['risk'] = 'safe'): TaskDescriptor {
  return { id, pluginId, name: id, category, risk, defaultSelected: true, targets: [], tips: [] }
}

const plugins = [
  { id: 'rule-pack', enabled: true },
  { id: 'scheduler', enabled: false },
  { id: 'large-files', enabled: true },
  { id: 'startup', enabled: true },
] as unknown as PluginRuntime[]

describe('系统体检与维护工作流（49.4 回归）', () => {
  it('内核内置任务的 pluginId=builtin 仍计入可用任务', () => {
    expect(taskAvailable({ pluginId: 'builtin' }, plugins)).toBe(true)
    const tasks = [
      task('rule:extra_office', 'builtin', 'apps'),
      task('rule:comm_caches', 'builtin', 'apps'),
      task('large-files', 'builtin', 'disk'),
      task('startup', 'builtin', 'startup'),
    ]
    const model = buildHealthWorkflowModel(tasks, plugins)
    expect(model.availableTaskIds).toHaveLength(4)
    const maintenance = model.cards.find((card) => card.id === 'maintenance')!
    expect(maintenance.tasks).toHaveLength(2)
    expect(maintenance.available).toBe(true)
    expect(maintenance.risk).toBe('safe')
    expect(model.cards.find((card) => card.id === 'storage')!.available).toBe(true)
    expect(model.cards.find((card) => card.id === 'startup')!.available).toBe(true)
    expect(model.cards.find((card) => card.id === 'privacy')!.available).toBe(false)
  })

  it('已登记插件 id 且被禁用的任务不会进入工作流', () => {
    const tasks = [task('scheduler-plan', 'scheduler', 'system'), task('large-files', 'large-files', 'disk', 'caution')]
    const model = buildHealthWorkflowModel(tasks, plugins)
    expect(model.availableTaskIds).toEqual(['large-files'])
    expect(model.cards.find((card) => card.id === 'storage')!.risk).toBe('caution')
    expect(model.cards.find((card) => card.id === 'maintenance')!.available).toBe(false)
  })

  it('未知外部 pluginId 由 tasks/list 的已注册状态决定，不再被插件匹配误杀', () => {
    const model = buildHealthWorkflowModel([task('ext-clean', 'external:custom', 'disk')], plugins)
    expect(model.cards.find((card) => card.id === 'storage')!.available).toBe(true)
  })
})
