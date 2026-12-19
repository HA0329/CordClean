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

/** 第48轮 SDK 专项门禁：生成器同步使用 TypeScript Program，独立于全量测试运行。 */
export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    include: [
      'tests/sdk-generator.test.ts',
      'tests/sdk-baseline.test.ts',
      'tests/sdk-context.test.ts',
      'tests/ai-workshop-context-check.test.ts',
    ],
    testTimeout: 180_000,
    hookTimeout: 180_000,
    pool: 'forks',
    reporters: ['default'],
  },
})
