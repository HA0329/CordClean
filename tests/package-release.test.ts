import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const sourceScript = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/package-release.mjs')
const tempDirs: string[] = []

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
})

/** 创建一个目录名/版本与发布目标同名的临时 git 仓库，scripts/package-release.mjs 使用真实副本。 */
function makeReleaseFixture(): { parent: string; repo: string } {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'cc-package-release-'))
  tempDirs.push(parent)
  const version = '9.9.9'
  const repo = path.join(parent, `CordClean-v${version}`)
  mkdirSync(path.join(repo, 'scripts'), { recursive: true })
  writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'fixture', version }, null, 2) + '\n')
  writeFileSync(path.join(repo, 'README.md'), 'sentinel\n')
  writeFileSync(path.join(repo, 'scripts', 'package-release.mjs'), readFileSync(sourceScript))
  const init = spawnSync('git', ['init', '-q'], { cwd: repo, encoding: 'utf8', windowsHide: true })
  expect(init.status).toBe(0)
  const add = spawnSync('git', ['add', '-A'], { cwd: repo, encoding: 'utf8', windowsHide: true })
  expect(add.status).toBe(0)
  return { parent, repo }
}

describe('源码包发布脚本目标保护（v0.36.2 回归）', () => {
  it('目标目录与源仓库同名时拒绝清理并保留源码/.git/脚本', () => {
    const { parent, repo } = makeReleaseFixture()
    const script = path.join(repo, 'scripts', 'package-release.mjs')
    const run = spawnSync(process.execPath, [script], { cwd: parent, encoding: 'utf8', windowsHide: true })

    expect(run.status).not.toBe(0)
    expect(run.stderr).toContain('拒绝')
    expect(existsSync(path.join(repo, '.git'))).toBe(true)
    expect(existsSync(path.join(repo, 'README.md'))).toBe(true)
    expect(readFileSync(script, 'utf8')).toContain('package-release')
  })

  it('显式输出到仓库外目录时仍正常生成发布包', () => {
    const { parent, repo } = makeReleaseFixture()
    const script = path.join(repo, 'scripts', 'package-release.mjs')
    const out = path.join(parent, 'release-out')
    const run = spawnSync(process.execPath, [script, '--out', out], { cwd: repo, encoding: 'utf8', windowsHide: true })

    expect(run.status).toBe(0)
    const target = path.join(out, 'CordClean-v9.9.9')
    expect(readFileSync(path.join(target, 'README.md'), 'utf8')).toBe('sentinel\n')
    expect(existsSync(path.join(target, 'scripts', 'package-release.mjs'))).toBe(true)
    expect(existsSync(path.join(target, '.git'))).toBe(false)
  })
})
