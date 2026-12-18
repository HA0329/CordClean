import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  listWorkspaces,
  runWorkspaceRuntimeTest,
  runWorkspaceSecurityCheck,
  saveWorkspace,
} from '../packages/host/src/workshop-workspace.ts'

const dataDir = mkdtempSync(path.join(os.tmpdir(), 'cc-workspace-test-'))
afterAll(() => rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const manifest = {
  id: 'workspace-demo',
  name: 'Workspace Demo',
  version: '1.0.0',
  apiVersion: 2,
  kind: 'cleaner',
  entry: 'index.mjs',
  engines: { cordclean: '>=0.10.0 <1.0.0' },
  description: 'workspace demo',
  permissions: { services: ['cleaner'], fsRoots: [], network: false, subprocess: false },
}

const entry = `export const name = 'workspace-demo'
export const kind = 'cleaner'
export const inject = ['cleaner']
export const description = 'workspace demo'
export function apply(ctx) {
  ctx.effect(() => ctx.cleaner.define({
    id: 'workspace-demo-task',
    name: 'Workspace 任务',
    category: 'disk',
    risk: 'safe',
    async scan() {},
  }))
}
`

describe('工坊项目工作区（IDE 持久层）', () => {
  it('创建工作区、保存 manifest/文件、列出摘要，并真实运行测试与安全检查', async () => {
    const workspace = createWorkspace(dataDir, {
      name: '演示项目',
      requirement: '做一个演示清理插件',
      manifest: manifest as any,
      files: [{ path: 'index.mjs', content: entry }],
    })
    expect(workspace.id).toMatch(/^ws-/)
    expect(getWorkspace(dataDir, workspace.id)?.files).toHaveLength(1)
    expect(listWorkspaces(dataDir)[0]?.name).toBe('演示项目')

    const tested = await runWorkspaceRuntimeTest(dataDir, workspace.id)
    expect(tested.lastTest?.executed).toBe(true)
    expect(tested.lastTest?.ok).toBe(true)
    expect(tested.lastTest?.tasks[0]?.taskId).toBe('workspace-demo-task')

    const secured = await runWorkspaceSecurityCheck(dataDir, workspace.id)
    expect(secured.lastSecurity?.ok).toBe(true)

    // 编辑文件为语法错误后，安全检查应失败
    const broken = saveWorkspace(dataDir, workspace.id, {
      files: [{ path: 'index.mjs', content: 'export function apply( {' }],
    })
    expect(broken.updatedAt).toBeGreaterThanOrEqual(workspace.updatedAt)
    const securedBroken = await runWorkspaceSecurityCheck(dataDir, workspace.id)
    expect(securedBroken.lastSecurity?.ok).toBe(false)
  })

  it('保存时拒绝越界路径，删除工作区后不可再读取', () => {
    const workspace = createWorkspace(dataDir, { name: '越界测试', manifest: manifest as any, files: [{ path: 'index.mjs', content: entry }] })
    expect(() => saveWorkspace(dataDir, workspace.id, { files: [{ path: '../evil.mjs', content: 'x' }] })).toThrow(/非法文件路径/)
    deleteWorkspace(dataDir, workspace.id)
    expect(getWorkspace(dataDir, workspace.id)).toBeUndefined()
  })
})