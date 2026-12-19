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

export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 180_000,
    hookTimeout: 180_000,
    pool: 'forks',
    reporters: ['default'],
    // TypeScript Compiler API 生成器测试会同步遍历整个项目，单独放到 `pnpm test:sdk`，
    // 避免全量套件并行时占满 worker 的 RPC 事件循环。
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/sdk-generator.test.ts'],
  },
})
