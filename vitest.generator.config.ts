import { defineConfig } from 'vitest/config'
import path from 'node:path'

const root = process.cwd()
const alias = [
  { find: /^@cordclean\/shared$/, replacement: path.join(root, 'packages/shared/src/index.ts') },
  { find: /^@cordclean\/utils$/, replacement: path.join(root, 'packages/utils/src/index.ts') },
  { find: /^@cordclean\/core$/, replacement: path.join(root, 'packages/core/src/index.ts') },
  { find: /^@cordclean\/host$/, replacement: path.join(root, 'packages/host/src/index.ts') },
  { find: /^@cordclean\/plugin-(.+)$/, replacement: path.join(root, 'packages/plugins/$1/src/index.ts') },
]

/**
 * 仅用于 facts/CI 的“生成器用例计数”配置。
 * 真正执行生成器专项用 vitest.sdk.config.ts；这里只把被全量套件排除的
 * TypeScript Program 测试纳入项目事实表的用例口径，避免统计缺口。
 */
export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    include: ['tests/sdk-generator.test.ts'],
    testTimeout: 180_000,
    hookTimeout: 180_000,
    pool: 'forks',
    reporters: ['default'],
  },
})
