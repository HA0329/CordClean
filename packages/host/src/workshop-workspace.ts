/**
 * 工坊项目工作区（IDE 化持久层）。
 *
 * 目录：<dataDir>/ai-workshop/workspaces/<id>/
 * - workspace.json：需求、工程计划、manifest、文件内容、测试/安全报告、安装历史
 * - files/：按包内相对路径物化的源码文件（便于查看与后续打包/安装）
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type {
  AiPluginFile,
  AiWorkshopEngineeringPlan,
  PluginManifest,
  WorkshopWorkspace,
  WorkshopWorkspaceFile,
  WorkshopWorkspaceSummary,
} from '@cordclean/shared'
import { runPluginTestkit } from '../../../scripts/plugin-testkit.ts'
import { runPluginRuntimeTest } from '../../../scripts/plugin-test-runner.ts'

const WORKSPACES_DIR = 'workspaces'
const MAX_FILES = 200
const MAX_FILE_BYTES = 512 * 1024

function workspacesRoot(dataDir: string): string {
  return path.join(dataDir, 'ai-workshop', WORKSPACES_DIR)
}

function workspaceDir(dataDir: string, id: string): string {
  const safe = String(id ?? '').replace(/[^a-zA-Z0-9_-]/g, '')
  if (!safe) throw new Error('工作区 id 不合法')
  const root = workspacesRoot(dataDir)
  const dir = path.join(root, safe)
  const rel = path.relative(root, dir)
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('工作区路径越界')
  return dir
}

function readWorkspaceFile(dir: string): WorkshopWorkspace {
  return JSON.parse(readFileSync(path.join(dir, 'workspace.json'), 'utf8')) as WorkshopWorkspace
}

function writeWorkspaceFile(dir: string, workspace: WorkshopWorkspace): void {
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'workspace.json'), JSON.stringify(workspace, null, 2) + '\n', 'utf8')
}

function normalizeFiles(files: AiPluginFile[] | undefined): WorkshopWorkspaceFile[] {
  const list = Array.isArray(files) ? files : []
  if (list.length > MAX_FILES) throw new Error(`工作区文件数超过上限（${MAX_FILES}）`)
  const now = Date.now()
  const seen = new Set<string>()
  return list.map((file) => {
    const rel = String(file?.path ?? '').replace(/\\/g, '/').trim()
    if (!rel || rel.startsWith('/') || rel.split('/').some((seg) => seg === '..' || seg === '')) {
      throw new Error(`非法文件路径：${String(file?.path ?? '')}`)
    }
    if (seen.has(rel)) throw new Error(`文件路径重复：${rel}`)
    seen.add(rel)
    const content = String(file?.content ?? '')
    if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) throw new Error(`文件过大：${rel}`)
    return { path: rel, content, updatedAt: now }
  })
}

function materializeFiles(dir: string, workspace: WorkshopWorkspace): void {
  const filesDir = path.join(dir, 'files')
  if (existsSync(filesDir)) rmSync(filesDir, { recursive: true, force: true })
  mkdirSync(filesDir, { recursive: true })
  if (workspace.manifest) {
    writeFileSync(path.join(filesDir, 'plugin.json'), JSON.stringify(workspace.manifest, null, 2) + '\n', 'utf8')
  }
  for (const file of workspace.files) {
    if (file.path === 'plugin.json') continue
    const target = path.resolve(filesDir, file.path)
    const root = path.resolve(filesDir)
    if (!target.startsWith(root + path.sep)) throw new Error(`文件路径越界：${file.path}`)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, file.content, 'utf8')
  }
}

export function listWorkspaces(dataDir: string): WorkshopWorkspaceSummary[] {
  const root = workspacesRoot(dataDir)
  if (!existsSync(root)) return []
  const result: WorkshopWorkspaceSummary[] = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const file = path.join(root, entry.name, 'workspace.json')
    if (!existsSync(file)) continue
    try {
      const workspace = readWorkspaceFile(path.join(root, entry.name))
      result.push({
        id: workspace.id,
        name: workspace.name,
        requirement: workspace.requirement,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
        fileCount: workspace.files.length,
        hasManifest: !!workspace.manifest,
        ...(workspace.lastTest ? { lastTestOk: workspace.lastTest.ok } : {}),
        ...(workspace.lastSecurity ? { lastSecurityOk: workspace.lastSecurity.ok } : {}),
      })
    } catch {
      /* 跳过损坏的工作区记录 */
    }
  }
  return result.sort((a, b) => b.updatedAt - a.updatedAt)
}

export function getWorkspace(dataDir: string, id: string): WorkshopWorkspace | undefined {
  const dir = workspaceDir(dataDir, id)
  const file = path.join(dir, 'workspace.json')
  if (!existsSync(file)) return undefined
  return readWorkspaceFile(dir)
}

export function createWorkspace(
  dataDir: string,
  input: {
    name?: string
    requirement?: string
    plan?: AiWorkshopEngineeringPlan
    manifest?: PluginManifest
    files?: AiPluginFile[]
  } = {},
): WorkshopWorkspace {
  const now = Date.now()
  const id = `ws-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`
  const workspace: WorkshopWorkspace = {
    id,
    name: String(input.name ?? '').trim().slice(0, 80) || `未命名插件项目 ${new Date(now).toLocaleString('zh-CN')}`,
    requirement: String(input.requirement ?? '').slice(0, 4000),
    createdAt: now,
    updatedAt: now,
    ...(input.plan ? { plan: input.plan } : {}),
    ...(input.manifest ? { manifest: input.manifest } : {}),
    files: normalizeFiles(input.files),
    installHistory: [],
  }
  const dir = workspaceDir(dataDir, id)
  mkdirSync(dir, { recursive: true })
  writeWorkspaceFile(dir, workspace)
  try {
    materializeFiles(dir, workspace)
  } catch (error) {
    rmSync(dir, { recursive: true, force: true })
    throw error
  }
  return workspace
}

export function saveWorkspace(
  dataDir: string,
  id: string,
  patch: {
    name?: string
    requirement?: string
    plan?: AiWorkshopEngineeringPlan
    manifest?: PluginManifest | null
    files?: AiPluginFile[]
  },
): WorkshopWorkspace {
  const dir = workspaceDir(dataDir, id)
  const workspace = getWorkspace(dataDir, id)
  if (!workspace) throw new Error(`工作区不存在：${id}`)
  if (patch.name !== undefined) workspace.name = String(patch.name).trim().slice(0, 80) || workspace.name
  if (patch.requirement !== undefined) workspace.requirement = String(patch.requirement).slice(0, 4000)
  if (patch.plan !== undefined) workspace.plan = patch.plan
  if (patch.manifest !== undefined) {
    if (patch.manifest === null) delete workspace.manifest
    else workspace.manifest = patch.manifest
  }
  if (patch.files !== undefined) workspace.files = normalizeFiles(patch.files)
  workspace.updatedAt = Date.now()
  writeWorkspaceFile(dir, workspace)
  materializeFiles(dir, workspace)
  return workspace
}

export function deleteWorkspace(dataDir: string, id: string): void {
  const dir = workspaceDir(dataDir, id)
  if (!existsSync(dir)) return
  rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 })
}

export function recordWorkspaceInstall(dataDir: string, id: string, record: { pluginId: string; version?: string; action: 'install' | 'uninstall' }): WorkshopWorkspace | undefined {
  const dir = workspaceDir(dataDir, id)
  const workspace = getWorkspace(dataDir, id)
  if (!workspace) return undefined
  workspace.installHistory.push({ at: Date.now(), ...record })
  workspace.updatedAt = Date.now()
  writeWorkspaceFile(dir, workspace)
  return workspace
}

function materializeToTempPackage(workspace: WorkshopWorkspace): { dir: string; cleanup: () => void } {
  if (!workspace.manifest) throw new Error('工作区还没有 manifest（plugin.json），无法运行测试/安全检查')
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cc-workshop-ws-'))
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(workspace.manifest, null, 2) + '\n', 'utf8')
  for (const file of workspace.files) {
    if (file.path === 'plugin.json') continue
    const target = path.resolve(dir, file.path)
    if (!target.startsWith(path.resolve(dir) + path.sep)) continue
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, file.content, 'utf8')
  }
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }) }
}

export function materializeWorkspaceTemp(dataDir: string, id: string): { workspace: WorkshopWorkspace; dir: string; cleanup: () => void } {
  const workspace = getWorkspace(dataDir, id)
  if (!workspace) throw new Error(`工作区不存在：${id}`)
  const temp = materializeToTempPackage(workspace)
  return { workspace, ...temp }
}

export async function runWorkspaceRuntimeTest(dataDir: string, id: string): Promise<WorkshopWorkspace> {
  const dir = workspaceDir(dataDir, id)
  const workspace = getWorkspace(dataDir, id)
  if (!workspace) throw new Error(`工作区不存在：${id}`)
  const temp = materializeToTempPackage(workspace)
  try {
    const report = await runPluginRuntimeTest(temp.dir)
    workspace.lastTest = {
      at: Date.now(),
      ok: report.ok,
      executed: report.executed,
      ...(report.skipped ? { skipped: report.skipped } : {}),
      errors: report.errors,
      violations: report.violations,
      tasks: report.tasks.map((task) => ({ taskId: task.taskId, drafts: task.drafts, bytes: task.bytes, errors: task.errors, elapsedMs: task.elapsedMs })),
      logs: report.logs,
    }
    workspace.updatedAt = Date.now()
    writeWorkspaceFile(dir, workspace)
    return workspace
  } finally {
    temp.cleanup()
  }
}

export async function runWorkspaceSecurityCheck(dataDir: string, id: string): Promise<WorkshopWorkspace> {
  const dir = workspaceDir(dataDir, id)
  const workspace = getWorkspace(dataDir, id)
  if (!workspace) throw new Error(`工作区不存在：${id}`)
  const temp = materializeToTempPackage(workspace)
  try {
    const report = await runPluginTestkit(temp.dir, { stage: false })
    workspace.lastSecurity = {
      at: Date.now(),
      ok: report.ok,
      errors: report.errors,
      warnings: report.warnings,
      checks: report.checks,
    }
    workspace.updatedAt = Date.now()
    writeWorkspaceFile(dir, workspace)
    return workspace
  } finally {
    temp.cleanup()
  }
}