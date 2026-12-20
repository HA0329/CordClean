import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildBuiltinManifest,
  checkBuiltinManifest,
  renderBuiltinManifest,
} from '../scripts/plugins/generate-builtin-manifest.ts'

const root = process.cwd()
const normalize = (value: string) => value.replace(/\r\n/g, '\n')

describe('49.1 内置插件清单自动生成', () => {
  it('信任清单、package.json 版本、运行时版本与 manifest 一致', () => {
    const build = buildBuiltinManifest(root)
    expect(build.errors).toEqual([])
    expect(build.ok).toBe(true)
    expect(build.plugins).toHaveLength(13)
    expect(build.plugins.filter((plugin) => plugin.defaultEnabled)).toHaveLength(9)
    expect(build.plugins.map((plugin) => plugin.id)).toEqual([
      'rule-pack',
      'scheduler',
      'shortcuts',
      'recycle',
      'large-files',
      'duplicates',
      'empty-dirs',
      'leftovers',
      'startup',
      'registry',
      'ai-workshop',
      'ai',
      'system-info',
    ])
    for (const plugin of build.plugins) {
      const packageJson = JSON.parse(readFileSync(path.join(root, plugin.packageDir, 'package.json'), 'utf8'))
      expect(plugin.version).toBe(packageJson.version)
      expect(plugin.packageName).toBe(packageJson.name)
    }
    const manifest = normalize(readFileSync(path.join(root, 'packages/core/src/manifest.ts'), 'utf8'))
    expect(manifest).toBe(normalize(build.content))
    expect(manifest).not.toMatch(/readdirSync|readdir\(/)
    expect(build.bundle?.id).toBe('official')
    expect(build.bundle?.pluginIds).toEqual(build.plugins.map((plugin) => plugin.id))
    expect(build.bundle?.iconDataUrl).toMatch(/^data:image\/svg\+xml;base64,/)
    expect(build.bundle?.locales['zh-CN']?.title).toBe('CordClean 官方清理套件')
    expect(build.bundle?.locales['en-US']?.detail?.source).toBe('docs/DETAIL.en-US.md')
    expect(build.bundle?.locales['zh-CN']?.detail?.content).toContain('声明式')
    expect(build.bundlePatch).toHaveLength(1)
    const insertRows = 'insert' in build.bundlePatch![0]! ? build.bundlePatch![0]!.insert : []
    expect(insertRows.map((row) => row.id)).toEqual(build.plugins.map((plugin) => plugin.id))
    expect(insertRows.filter((row) => row.disabled === true).map((row) => row.id)).toEqual(['scheduler', 'shortcuts', 'ai-workshop', 'ai'])
  })

  it('生成内容稳定，且只包含懒加载 import，不执行插件代码', () => {
    const first = buildBuiltinManifest(root)
    const second = buildBuiltinManifest(root)
    expect(second.content).toBe(first.content)
    for (const plugin of first.plugins) {
      expect(first.content).toContain(`load: () => import('${plugin.packageName}')`)
    }
    expect(first.content).not.toContain('apply(')
    expect(first.content).not.toContain('createRequire')
  })

  it('未登记的插件目录会使检查失败，不会自动加入清单', () => {
    const dir = path.join(root, 'packages/plugins/zz-unregistered-round49')
    try {
      mkdirSync(dir, { recursive: true })
      const result = buildBuiltinManifest(root)
      expect(result.ok).toBe(false)
      expect(result.errors.some((error) => error.includes('zz-unregistered-round49'))).toBe(true)
      expect(result.content).not.toContain('zz-unregistered-round49')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('--check 检测漂移时不写回生成物', () => {
    const temp = mkdtempSync(path.join(os.tmpdir(), 'cc-builtin-manifest-'))
    const file = path.join(temp, 'manifest.ts')
    try {
      const build = buildBuiltinManifest(root)
      writeFileSync(file, build.content, 'utf8')
      expect(checkBuiltinManifest(root, file).ok).toBe(true)
      const original = readFileSync(file, 'utf8')
      writeFileSync(file, `${original}\n// drift\n`, 'utf8')
      const drift = checkBuiltinManifest(root, file)
      expect(drift.ok).toBe(false)
      expect(drift.drift).toBe(true)
      expect(readFileSync(file, 'utf8')).toContain('// drift')
      expect(renderBuiltinManifest(build.plugins, build.bundle, build.bundlePatch)).toBe(build.content)
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })
})
