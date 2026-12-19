import { describe, expect, it } from 'vitest'
import { validateParams } from '../packages/host/src/validation.ts'

describe('RPC 入参校验', () => {
  it('拒绝缺少必填字段的请求', () => {
    expect(validateParams('plugins/enable', {}).ok).toBe(false)
    expect(validateParams('clean/start', {}).ok).toBe(false)
    expect(validateParams('settings/patch', { patch: [] }).ok).toBe(false)
  })


  it('工程计划 RPC 接受有界计划并拒绝越权权限与超限文件树', () => {
    const plan = {
      schemaVersion: 1, summary: '临时日志扫描器', kind: 'cleaner', services: ['cleaner'],
      permissions: { network: false, subprocess: false }, dependencies: [],
      files: [{ path: 'index.mjs', purpose: '插件入口' }], scanScope: ['%TEMP% 下的 .log 文件'],
      ui: 'none', risks: [], tests: ['验证只扫描不删除'],
    }
    expect(validateParams('ai/workshop/plan', { requirement: '生成日志扫描插件', profile: 'cleaner' }).ok).toBe(true)
    expect(validateParams('ai/workshop/draft', { requirement: '生成日志扫描插件', profile: 'cleaner', plan }).ok).toBe(true)
    expect(validateParams('ai/workshop/draft', { requirement: '生成日志扫描插件', plan: { ...plan, permissions: { network: true, subprocess: false } } }).ok).toBe(false)
    expect(validateParams('ai/workshop/draft', { requirement: '生成日志扫描插件', plan: { ...plan, files: Array.from({ length: 51 }, (_, index) => ({ path: `lib/${index}.mjs`, purpose: '模块' })) } }).ok).toBe(false)
  })

  it('接受合法参数与非对象空参', () => {
    expect(validateParams('plugins/enable', { id: 'ai' }).ok).toBe(true)
    expect(validateParams('clean/start', { itemIds: ['a'] }).ok).toBe(true)
    expect(validateParams('app/quit', undefined).ok).toBe(true)
  })
})
