import { RISK_META, type CategoryId, type PluginRuntime, type RiskLevel, type TaskDescriptor } from '@cordclean/shared'
import type { IconName } from './icons/artwork.ts'

export interface HealthWorkflow {
  id: string
  title: string
  description: string
  categoryIds: CategoryId[]
  icon: IconName
}

export interface HealthWorkflowCard extends HealthWorkflow {
  tasks: TaskDescriptor[]
  risk: RiskLevel
  available: boolean
}

export interface HealthWorkflowModel {
  cards: HealthWorkflowCard[]
  availableTaskIds: string[]
}

export const HEALTH_WORKFLOWS: HealthWorkflow[] = [
  { id: 'maintenance', title: '系统维护', description: '整理系统缓存、临时文件及常见维护数据。', categoryIds: ['system', 'apps', 'dev'], icon: 'toolbox' },
  { id: 'storage', title: '磁盘空间', description: '定位大文件、重复文件和可释放的磁盘空间。', categoryIds: ['disk'], icon: 'disk' },
  { id: 'privacy', title: '隐私整理', description: '检查浏览器数据与隐私痕迹，逐项确认处理范围。', categoryIds: ['privacy', 'browser'], icon: 'shield' },
  { id: 'startup', title: '启动与应用', description: '检查启动项及应用残留相关任务。', categoryIds: ['startup'], icon: 'rocket' },
]

/**
 * 内置任务由内核注册时统一标记 pluginId='builtin'（不是具体插件 id）；
 * 外部任务可能带具体插件 id。不能用 plugin.id === task.pluginId 过滤内置任务，
 * 否则体检卡片永远显示 0 个可用任务。tasks/list 只返回当前已注册（启用）任务，
 * 因此内置/未匹配到插件 id 的任务按已注册即可用处理；已知插件 id 仍尊重 enabled。
 */
export function taskAvailable(task: Pick<TaskDescriptor, 'pluginId'>, plugins: ReadonlyArray<Pick<PluginRuntime, 'id' | 'enabled'>>): boolean {
  if (!task.pluginId || task.pluginId === 'builtin') return true
  const owner = plugins.find((plugin) => plugin.id === task.pluginId)
  return owner ? owner.enabled : true
}

export function buildHealthWorkflowModel(
  tasks: ReadonlyArray<TaskDescriptor>,
  plugins: ReadonlyArray<Pick<PluginRuntime, 'id' | 'enabled'>>,
): HealthWorkflowModel {
  const activeTasks = tasks.filter((task) => taskAvailable(task, plugins))
  const cards: HealthWorkflowCard[] = HEALTH_WORKFLOWS.map((workflow) => {
    const matched = activeTasks.filter((task) => workflow.categoryIds.includes(task.category))
    const riskWeight = Math.max(0, ...matched.map((task) => RISK_META[task.risk]?.weight ?? 0))
    const risk: RiskLevel = riskWeight >= 2 ? 'risky' : riskWeight === 1 ? 'caution' : 'safe'
    return { ...workflow, tasks: matched, risk, available: matched.length > 0 }
  })
  return { cards, availableTaskIds: activeTasks.map((task) => task.id) }
}
