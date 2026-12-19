/**
 * registry 的可信内置 privileged worker 入口（v0.23.0）。
 * 复用进程内插件定义与自定义 clean（清理前重新扫描确认、.reg 备份、注册表删除）；
 * worker 仍不是 OS 沙箱；registry 操作由可信内置代码在 worker 中执行。
 */
import base from './index.ts'
export const name = base.name
export const version = base.version
export const kind = 'cleaner'
export const inject = base.inject
export const description = base.description
export const Config = base.Config
export function apply(ctx: any, config: any): any { return base.apply(ctx, config) }
