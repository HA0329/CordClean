/**
 * 热门应用规则库扩展：NVIDIA App 驱动更新下载缓存、WorkBuddy / CodeBuddy 缓存与日志。
 * 目标：防止以后误删 NVIDIA 已安装驱动/设置，或误清 WorkBuddy/CodeBuddy 的会话、工作空间、登录态与配置。
 */
import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'

const catalog = JSON.parse(await readFile('packages/plugins/rule-pack/rules/catalog.json', 'utf8'))
const categories: any[] = catalog.categories

function category(key: string) {
  const found = categories.find((item) => item.key === key)
  if (!found) throw new Error(`missing category: ${key}`)
  return found
}

describe('NVIDIA 驱动更新下载缓存规则', () => {
  const c = category('nvidia_driver_cache')

  it('作为谨慎分类提供，默认不自动勾选', () => {
    expect(c.risk).toBe('caution')
    expect(c.categoryId).toBe('system')
    expect(c.rules.length).toBe(6)
  })

  it('覆盖 NVIDIA App grd/crd/nvapp、旧版 Downloader 与 C:\\NVIDIA 解压残留', () => {
    const paths = c.rules.map((rule: any) => rule.target.path)
    expect(paths).toContain('%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/UpdateFramework/ota-artifacts/grd')
    expect(paths).toContain('%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/UpdateFramework/ota-artifacts/crd')
    expect(paths).toContain('%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/UpdateFramework/ota-artifacts/nvapp')
    expect(paths).toContain('%PROGRAMDATA%/NVIDIA Corporation/Downloader')
    expect(paths).toContain('%SYSTEMDRIVE%/NVIDIA')
    for (const rule of c.rules) {
      expect(rule.target.type).toBe('clear_dir')
      expect(rule.target.path).not.toMatch(/NVIDIA App\/UpdateFramework$/i)
      expect(rule.target.path).not.toMatch(/NVIDIA Corporation$/i)
      expect(rule.target.skipIfInUse).toBe(true)
      expect(rule.target.requiresAdmin).toBe(true)
    }
  })
})

describe('WorkBuddy / CodeBuddy 缓存与日志规则', () => {
  const c = category('ai_tool_caches')

  it('作为谨慎分类提供，只清理缓存/日志/traces/诊断目录', () => {
    expect(c.risk).toBe('caution')
    expect(c.categoryId).toBe('apps')
    expect(c.rules.length).toBe(46)
    const paths: string[] = c.rules.map((rule: any) => String(rule.target.path))
    for (const expected of [
      '%USERPROFILE%/.workbuddy/logs',
      '%USERPROFILE%/.workbuddy/traces',
      '%USERPROFILE%/.workbuddy/cache',
      '%LOCALAPPDATA%/WorkBuddy/logs',
      '%LOCALAPPDATA%/WorkBuddy/Cache',
      '%APPDATA%/CodeBuddy/logs',
      '%USERPROFILE%/.codebuddy/logs',
      '%LOCALAPPDATA%/Doubao/User Data/Default/Cache',
      '%LOCALAPPDATA%/Doubao/User Data/Crashpad',
      '%APPDATA%/Trae/Logs',
      '%APPDATA%/Trae CN/Logs',
      '%APPDATA%/Claude/Cache',
      '%LOCALAPPDATA%/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude/Cache',
      '%APPDATA%/Cursor/Cache',
      '%APPDATA%/Windsurf/logs',
    ]) {
      expect(paths).toContain(expected)
    }
    for (const rule of c.rules) {
      expect(rule.target.type).toBe('clear_dir')
      expect(rule.target.skipIfInUse).toBe(true)
      expect(rule.risk).toBe('caution')
    }
  })

  it('绝不触碰 WorkBuddy/CodeBuddy/豆包/Claude/Cursor/Windsurf 的用户数据、登录态与配置', () => {
    const paths: string[] = c.rules.map((rule: any) => String(rule.target.path).toLowerCase())
    for (const target of paths) {
      expect(target).not.toMatch(/\.workbuddy$/i)
      expect(target).not.toMatch(/\.workbuddy\/(projects|workspace|sessions|auth|skills|memory|binaries|plugins)(\/|$)/i)
      expect(target).not.toMatch(/\/workbuddy$|~\/workbuddy(\/|$)/i)
      expect(target).not.toMatch(/\.codebuddy$/i)
      expect(target).not.toMatch(/\.codebuddy\/(projects|settings|plugins|memories|history\.jsonl)(\/|$)/i)
      expect(target).not.toMatch(/doubao\/user data\/(network|cookies|local storage|session storage|indexeddb|doubaostorage|local extension settings)(\/|$)/i)
      expect(target).not.toMatch(/doubao\/user data\/default\/(network|cookies|local storage|session storage|indexeddb|doubaostorage|service worker)(\/|$)/i)
      expect(target).not.toMatch(/\/(trae|trae cn)\/(modulardata|user)(\/|$)/i)
      expect(target).not.toMatch(/\/claude\/(claude_desktop_config\.json|extensions|local-agent-mode-sessions|claude-code-sessions)(\/|$)/i)
      expect(target).not.toMatch(/\/cursor\/(user|history|backups)(\/|$)/i)
      expect(target).not.toMatch(/\/windsurf\/user(\/|$)/i)
    }
  })
})

describe('AMD 驱动安装残留规则', () => {
  const c = category('amd_driver_cache')

  it('仅清理 C:\\AMD 解压安装缓存，需管理员且不默认勾选', () => {
    expect(c.risk).toBe('caution')
    expect(c.categoryId).toBe('system')
    expect(c.rules.length).toBe(1)
    expect(c.rules[0].target).toMatchObject({
      type: 'clear_dir',
      path: '%SYSTEMDRIVE%/AMD',
      skipIfInUse: true,
      requiresAdmin: true,
    })
  })
})
