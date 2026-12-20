import { describe, expect, it } from 'vitest'
import { AI_WORKSHOP_PROFILES, buildWorkshopProfilePrompt } from '@cordclean/shared'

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
  })
})
