/**
 * startup 的可信内置 privileged worker 入口（v0.23.0）。
 * 复用 createStartupPlugin() 的 setup 与自定义 clean（注册表 .reg 备份/删除、计划任务禁用、启动文件夹 deleteInternal）。
 * worker 仍不是 OS 沙箱；registry 操作由可信内置代码在 worker 中执行，deleteInternal 由宿主执行器校验。
 */
import base from './index.ts'
export const name = base.name
export const version = base.version
export const kind = 'cleaner'
export const inject = base.inject
export const description = base.description
export const Config = base.Config
export function apply(ctx: any, config: any): any { return base.apply(ctx, config) }
