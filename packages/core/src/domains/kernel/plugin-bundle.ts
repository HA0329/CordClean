/** 内置声明式 bundle 的只读查询入口（v0.31.0）。 */
import { PLUGIN_DISPLAY_DEFAULT_LOCALE, resolvePluginBundle, type PluginBundleInfo } from '@cordclean/shared'
import { BUILTIN_BUNDLE } from '../../manifest.ts'

export function getBuiltinBundle(language: unknown = PLUGIN_DISPLAY_DEFAULT_LOCALE): PluginBundleInfo {
  return resolvePluginBundle(BUILTIN_BUNDLE, language)
}

export { BUILTIN_BUNDLE }
