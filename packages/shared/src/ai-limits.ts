/**
 * AI 接口配置的上下限（单一事实来源，v0.20.2 起放宽以面向更强模型）。
 *
 * 设计原则：
 * - 这里的值是「配置预算/超时」的上下限，不是模型真实能力上限；实际请求仍会按
 *   /models 元数据或内置模型目录（modelFallback）收敛，模型能力声明较小则自动降级；
 * - 输入/输出预算下限与默认值从 60K 提升到 128K/128K（输入默认 256K），上限提升到
 *   输入 4M / 输出 1M，以容纳未来更长上下文与更长的思维链/生成代码；
 * - 超时下限 10s、默认顾问 300s / 工坊 600s、上限 30min；重试上限 10；
 * - 响应字节上限随 token 预算放宽（流式 16–256MB，非流式 4–64MB）。
 */
export const AI_INTERFACE_LIMITS = {
  maxInputTokens: { min: 131_072, default: 262_144, max: 4_194_304 },
  maxTokens: { min: 131_072, default: 131_072, max: 1_048_576 },
  timeoutMs: { min: 10_000, default: 300_000, workshopDefault: 600_000, max: 1_800_000 },
  retries: { min: 0, default: 2, max: 10 },
  temperature: { min: -1, default: -1, max: 2 },
  /** 未知模型（/models 未声明且不在内置目录）的保守回退能力（对齐 V4.1 Flash）。 */
  modelFallback: { contextWindow: 1_048_576, maxOutputTokens: 393_216 },
  streamMaxBytes: { min: 16 * 1024 * 1024, max: 256 * 1024 * 1024, perToken: 256, base: 1024 * 1024 },
  jsonMaxBytes: { min: 4 * 1024 * 1024, max: 64 * 1024 * 1024, perToken: 16, base: 1024 * 1024 },
} as const
