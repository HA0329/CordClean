/**
 * 内置插件清单（自动生成，请勿手改）。
 *
 * 生成源：scripts/plugins/builtin-plugins.json
 * 命令：pnpm plugins:generate
 * 检查：pnpm plugins:check
 */
import type { PluginManifestEntry } from './domains/kernel/plugins.ts'
import type { PluginBundleSource } from '@cordclean/shared'
import type { BundlePatchEntry } from '@cordclean/shared'

export const BUILTIN_MANIFEST: PluginManifestEntry[] = [
  {
    id: 'rule-pack',
    name: '规则库',
    description: '把 JSON 规则自动转换为清理能力：catalog 31 类/318 条 + extra 9 类/130 条，新增清理域只需加数据',
    category: 'system',
    version: '2.0.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/rule-pack.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system', 'settings', 'rules', 'evaluator'],
    workerCBridge: true,
    load: () => import('@cordclean/plugin-rule-pack'),
  },
  {
    id: 'scheduler',
    name: '定时扫描',
    description: '按计划自动扫描；默认只提醒。用户单独授权后，可自动清理未受保护的 safe 项；扫描不完整时自动阻止清理',
    category: 'system',
    version: '2.2.0',
    defaultEnabled: false,
    runtime: 'worker',
    workerEntry: 'builtin-workers/scheduler.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'settings', 'rules'],
    workerCBridge: true,
    load: () => import('@cordclean/plugin-scheduler'),
  },
  {
    id: 'shortcuts',
    name: '失效快捷方式',
    description: '纯二进制解析 .lnk，只清理目标确实不存在的死链（Startup 默认排除）',
    category: 'apps',
    version: '2.0.0',
    defaultEnabled: false,
    runtime: 'worker',
    workerEntry: 'builtin-workers/shortcuts.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system'],
    load: () => import('@cordclean/plugin-shortcuts'),
  },
  {
    id: 'recycle',
    name: '回收站',
    description: '统计并清空各磁盘回收站',
    category: 'system',
    version: '1.2.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/recycle.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system'],
    workerCustomClean: true,
    load: () => import('@cordclean/plugin-recycle'),
  },
  {
    id: 'large-files',
    name: '大文件扫描',
    description: '在指定范围中找出占用空间最大的文件，并汇总候选、最大目录/类型与较早文件；只报告不主动删除',
    category: 'disk',
    version: '2.0.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/large-files.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system', 'settings', 'ui'],
    load: () => import('@cordclean/plugin-large-files'),
  },
  {
    id: 'duplicates',
    name: '重复文件查找',
    description: '按「体积 → 头部哈希 → 全量 SHA-256」三级策略找出重复文件，并校验哈希期间文件稳定性',
    category: 'disk',
    version: '1.1.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/duplicates.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system', 'settings'],
    load: () => import('@cordclean/plugin-duplicates'),
  },
  {
    id: 'empty-dirs',
    name: '空目录清理',
    description: '找出并删除没有任何文件的空文件夹',
    category: 'disk',
    version: '1.0.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/empty-dirs.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system', 'settings'],
    load: () => import('@cordclean/plugin-empty-dirs'),
  },
  {
    id: 'leftovers',
    name: '应用残留分析',
    description: '比对注册表卸载项与实际安装目录，找出已卸载软件的残留（注册表项备份后可清理）',
    category: 'apps',
    version: '1.0.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/leftovers.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'system'],
    workerCustomClean: true,
    workerRegistryBroker: true,
    load: () => import('@cordclean/plugin-leftovers'),
  },
  {
    id: 'startup',
    name: '启动项管理',
    description: '注册表 Run/RunOnce 与启动文件夹中的自启动项，删除前自动导出 .reg 备份',
    category: 'startup',
    version: '1.2.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/startup.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'pathPolicy', 'system'],
    workerCustomClean: true,
    workerRegistryBroker: true,
    load: () => import('@cordclean/plugin-startup'),
  },
  {
    id: 'registry',
    name: '注册表问题',
    description: '失效的卸载残留项与无效的文件关联（清理前自动导出 .reg 备份）',
    category: 'system',
    version: '1.1.0',
    defaultEnabled: true,
    runtime: 'worker',
    workerEntry: 'builtin-workers/registry.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'system'],
    workerCustomClean: true,
    workerRegistryBroker: true,
    load: () => import('@cordclean/plugin-registry'),
  },
  {
    id: 'ai-workshop',
    name: 'AI 插件工坊',
    description: '独立插件：按需求生成 v2 插件包草稿；与 AI 清理顾问配置隔离，共享接口适配与模型能力',
    category: 'ai',
    version: '2.0.0',
    defaultEnabled: false,
    runtime: 'worker',
    workerEntry: 'builtin-workers/ai-workshop.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'settings'],
    workerCBridge: true,
    workerSecretEnv: ['DEEPSEEK_API_KEY', 'OPENAI_API_KEY'],
    load: () => import('@cordclean/plugin-ai-workshop'),
  },
  {
    id: 'ai',
    name: 'AI 清理顾问',
    description: '调用 DeepSeek 等大模型 API，结合本机磁盘画像给出针对性的清理建议',
    category: 'ai',
    version: '2.0.0',
    defaultEnabled: false,
    runtime: 'worker',
    workerEntry: 'builtin-workers/ai.mjs',
    workerKind: 'cleaner',
    workerServices: ['cleaner', 'system', 'settings', 'evaluator', 'egress', 'aiContext'],
    workerCBridge: true,
    workerSecretEnv: ['DEEPSEEK_API_KEY', 'OPENAI_API_KEY', 'DASHSCOPE_API_KEY'],
    load: () => import('@cordclean/plugin-ai'),
  },
  {
    id: 'system-info',
    name: '电脑信息',
    description: '在概览中实时展示运行时长、CPU、内存、磁盘与系统硬件档案等只读电脑信息',
    category: 'system',
    version: '2.0.0',
    defaultEnabled: true,
    runtime: 'in-process',
    load: () => import('@cordclean/plugin-system-info'),
  },
]

export const BUILTIN_BUNDLE: PluginBundleSource = {
  "schemaVersion": 1,
  "id": "official",
  "locale": "zh-CN",
  "iconDataUrl": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzNiAzNiIgcm9sZT0iaW1nIiBhcmlhLWxhYmVsPSJDb3JkQ2xlYW4gb2ZmaWNpYWwgYnVuZGxlIj4NCiAgPHJlY3Qgd2lkdGg9IjM2IiBoZWlnaHQ9IjM2IiByeD0iOSIgZmlsbD0iIzQxNzZlNiIvPg0KICA8cGF0aCBkPSJNMTggOC41IDI4IDEzLjcgMTggMTguOSA4IDEzLjdaIiBmaWxsPSIjZmZmZmZmIi8+DQogIDxwYXRoIGQ9Ik04IDE4LjIgMTggMjMuNCAyOCAxOC4yIiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBvcGFjaXR5PSIuODIiLz4NCiAgPHBhdGggZD0iTTggMjIuNCAxOCAyNy42IDI4IDIyLjQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIG9wYWNpdHk9Ii41OCIvPg0KPC9zdmc+DQo=",
  "pluginIds": [
    "rule-pack",
    "scheduler",
    "shortcuts",
    "recycle",
    "large-files",
    "duplicates",
    "empty-dirs",
    "leftovers",
    "startup",
    "registry",
    "ai-workshop",
    "ai",
    "system-info"
  ],
  "locales": {
    "en-US": {
      "title": "CordClean official cleanup bundle",
      "description": "Trusted built-in plugins for computer information, rules, recycle bin, large files, duplicates, leftovers and AI assistants.",
      "detail": {
        "source": "docs/DETAIL.en-US.md",
        "content": "# CordClean official cleanup bundle\r\n\r\nThis bundle is the set of trusted built-in plugins shipped with CordClean. It covers system junk, the recycle bin, disk space, application leftovers, startup entries and AI assistance.\r\n\r\n## What is inside\r\n\r\n- **Rule pack** turns JSON rules into cleanup tasks for system, browser and developer caches.\r\n- **Scheduled scan** runs on an interval or a fixed time; automatic cleanup requires separate authorization.\r\n- **Broken shortcuts** only reports `.lnk` targets that no longer exist.\r\n- **Recycle bin**, **large files**, **empty directories** and **duplicates** help you review space before deleting anything.\r\n- **Leftover analysis** and **startup** inspect applications and startup entries.\r\n- **AI Plugin Workshop** and **AI Cleanup Advisor** are optional and require a configured model endpoint.\r\n\r\n## Manifest and safety\r\n\r\n- Membership is declared in `bundle.json` and may reference only already registered built-in plugins.\r\n- The bundle adds no permissions and executes no code from its manifest, locale files or icon.\r\n- Icon, title, description and this document are display metadata only.\r\n\r\n## Maintaining the bundle\r\n\r\n1. Add existing built-in plugin ids to `plugins` in `bundles/official/bundle.json`.\r\n2. Keep `meta.title`, `meta.description` and `meta.detail` in `bundles/official/locale/*.json`.\r\n3. Run `pnpm plugins:generate`; it validates membership against `scripts/plugins/builtin-plugins.json`.\r\n4. Run `pnpm verify:checks` and the full test suite.\r\n"
      }
    },
    "zh-CN": {
      "title": "CordClean 官方清理套件",
      "description": "内置可信插件集合：电脑信息、规则库、回收站、大文件、重复文件、应用残留与 AI 助手，共 13 个插件。",
      "detail": {
        "source": "docs/DETAIL.zh-CN.md",
        "content": "# CordClean 官方清理套件\r\n\r\n这一套件是 CordClean 随应用发布的可信内置插件，覆盖系统垃圾、回收站、磁盘空间、应用残留、启动项与 AI 辅助。\r\n\r\n## 套件包含什么\r\n\r\n- **规则库**：把 JSON 规则转换为清理任务，是系统、浏览器、开发缓存等类别的主要来源。\r\n- **定时扫描**：按间隔或固定时间执行扫描；自动清理需要单独授权。\r\n- **失效快捷方式**：只清理目标不存在的 `.lnk` 文件。\r\n- **回收站**：统计并清空磁盘回收站，适合先复核再释放空间。\r\n- **大文件扫描 / 空目录清理 / 重复文件查找**：只报告候选，删除仍需人工选择。\r\n- **应用残留分析 / 启动项**：发现卸载残留和启动项，不直接改动系统服务。\r\n- **AI 插件工坊 / AI 清理顾问**：在配置模型接口后才可用；工坊产出的插件包需人工审阅与安装。\r\n\r\n## 清单与安全\r\n\r\n- 本页的成员清单来自声明式 `bundle.json`，只引用已经登记的可信内置插件，不会扫描或执行任意目录中的代码。\r\n- 每个内置插件仍按自己的清单运行在 worker 或受信任宿主路径中；bundle 只描述分组与展示，不授予额外权限。\r\n- 图标、标题与这份说明属于展示元信息；它们不参与权限判定或执行。\r\n\r\n## 如何维护\r\n\r\n1. 在 `bundles/official/bundle.json` 的 `plugins` 中登记已存在的内置插件 id；\r\n2. 在 `bundles/official/locale/*.json` 维护 `meta.title`、`meta.description` 与 `meta.detail`；\r\n3. 运行 `pnpm plugins:generate`，生成器会校验成员均属于 `scripts/plugins/builtin-plugins.json` 并生成只读 bundle 信息；\r\n4. 运行 `pnpm verify:checks` 与全量测试确认清单、locale、图标和产物一致。\r\n"
      }
    }
  },
  "diagnostics": []
}

export const BUILTIN_BUNDLE_PATCH: BundlePatchEntry[] = [
  {
    "insert": [
      {
        "id": "rule-pack",
        "name": "@cordclean/plugin-rule-pack"
      },
      {
        "id": "scheduler",
        "name": "@cordclean/plugin-scheduler",
        "disabled": true
      },
      {
        "id": "shortcuts",
        "name": "@cordclean/plugin-shortcuts",
        "disabled": true
      },
      {
        "id": "recycle",
        "name": "@cordclean/plugin-recycle"
      },
      {
        "id": "large-files",
        "name": "@cordclean/plugin-large-files"
      },
      {
        "id": "duplicates",
        "name": "@cordclean/plugin-duplicates"
      },
      {
        "id": "empty-dirs",
        "name": "@cordclean/plugin-empty-dirs"
      },
      {
        "id": "leftovers",
        "name": "@cordclean/plugin-leftovers"
      },
      {
        "id": "startup",
        "name": "@cordclean/plugin-startup"
      },
      {
        "id": "registry",
        "name": "@cordclean/plugin-registry"
      },
      {
        "id": "ai-workshop",
        "name": "@cordclean/plugin-ai-workshop",
        "disabled": true
      },
      {
        "id": "ai",
        "name": "@cordclean/plugin-ai",
        "disabled": true
      },
      {
        "id": "system-info",
        "name": "@cordclean/plugin-system-info"
      }
    ]
  }
]
