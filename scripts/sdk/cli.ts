/**
 * SDK 生成器 CLI：
 *   pnpm sdk:generate   从当前源码写生成物
 *   pnpm sdk:check      只检查漂移，绝不改写仓库
 */
import { checkSdkArtifacts, generateSdk, writeSdkArtifacts } from './generate.ts'

const mode = process.argv.includes('--check') ? 'check' : 'generate'
try {
  if (mode === 'check') {
    const checked = checkSdkArtifacts()
    if (!checked.ok) {
      console.error('SDK 漂移检查失败：生成物与当前源码不一致。请运行 `pnpm sdk:generate` 并提交生成结果。')
      for (const difference of checked.differences) console.error(`  - ${difference.file}: ${difference.reason}`)
      process.exit(1)
    }
    console.log(
      `sdk:check 通过：${checked.result.bundle.knowledge.length} 个知识分块，` +
      `${checked.result.bundle.baseline.types.length} 个公开类型，` +
      `${checked.result.bundle.baseline.rpcMethods.length} 个 RPC，TS ${checked.result.bundle.baseline.typescriptVersion}`,
    )
  } else {
    const result = generateSdk()
    writeSdkArtifacts(result)
    console.log(
      `sdk:generate 完成：${result.files.size} 个内容产物，` +
      `${result.bundle.knowledge.length} 个知识分块，${result.bundle.baseline.rpcMethods.length} 个 RPC；` +
      `meta.json 记录生成时间但不参与内容哈希。`,
    )
  }
} catch (error) {
  console.error('SDK 生成失败：' + (error instanceof Error ? error.stack ?? error.message : String(error)))
  process.exit(1)
}
