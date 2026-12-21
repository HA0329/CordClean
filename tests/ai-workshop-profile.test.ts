import { describe, expect, it } from 'vitest'
import { AI_WORKSHOP_PROFILES, buildWorkshopProfilePrompt } from '@cordclean/shared'
import { buildPluginProjectBrief } from '../packages/plugins/ai/src/service-context.ts'

describe('AI 工坊 Cordis 生成蓝图', () => {
  it('提供自动、清理、UI、后台、桌面与集成六种目标', () => {
    expect(AI_WORKSHOP_PROFILES.map((item) => item.id)).toEqual([
      'auto', 'cleaner', 'widget', 'active', 'desktop', 'integration',
    ])
  })

  it('清理蓝图明确禁止插件自行删除，交由安全内核处理', () => {
    const prompt = buildWorkshopProfilePrompt('cleaner')
    expect(prompt).toContain('kind 固定为 cleaner')
    expect(prompt).toContain('删除由 CordClean 安全内核执行')
    expect(prompt).toContain('apply(ctx)')
    expect(prompt).toContain('contributes.slots')
    expect(prompt).toContain('large-files 2.0')
    expect(prompt).toContain('不要把摘要 UI 当作删除入口')
  })

  it('后台蓝图要求 Cordis 生命周期清理', () => {
    const prompt = buildWorkshopProfilePrompt('active')
    expect(prompt).toContain('ctx.effect')
    expect(prompt).toContain('clear 函数')
  })

  it('界面蓝图包含具名 slots 与展示元数据契约', () => {
    const prompt = buildWorkshopProfilePrompt('widget')
    expect(prompt).toContain('contributes.slots')
    expect(prompt).toContain('overview.cards/overview.banners/overview.system/plugins.header')
    expect(prompt).toContain('metric/text/list/progress/info')
    expect(prompt).toContain('fallback')
    expect(prompt).toContain('manifest.icon')
    expect(prompt).toContain('locale/<lang>.json')
    expect(prompt).toContain('只读系统服务数据形状')
    expect(prompt).toContain('memoryTotal-memoryFree')
    expect(prompt).toContain('info/live 不提供 cpuUsagePercent')
  })

  it('运行时边界与 v0.29+ 一致：Windows 外部包默认 os-sandbox，不再声称只在 worker_threads', () => {
    const prompt = buildWorkshopProfilePrompt('widget')
    expect(prompt).toContain('Windows 默认使用 os-sandbox')
    expect(prompt).toContain('回退 worker_threads')
    expect(prompt).toContain('读、网络、Node 子进程未隔离')
    expect(prompt).not.toContain('外部 cleaner/widget/active 包在 worker_threads 中运行')
    expect(prompt).not.toContain('worker 仍非 OS 沙箱')
  })

  it('顾问侧插件生成 brief 同步 info 数据形状与显式 resolve 约定', () => {
    const brief = buildPluginProjectBrief([])
    expect(brief).toContain('info={rows:[{label,value,hint?,tone?}]}')
    expect(brief).toContain('overview.system')
    expect(brief).toContain('export const contributes = {')
    expect(brief).toContain('省略 resolve 时使用 fallback')
    expect(brief).toContain('旧 overviewCards 省略 resolve 时按 id 取数')
    expect(brief).toContain('cleaner 也可贡献只读摘要卡片')
  })
})
