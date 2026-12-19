/**
 * recycle 的可信内置 privileged worker 入口（v0.23.0）。
 * 复用进程内插件定义（含自定义 clean）；由宿主通过受控 clean 桥与 deleteInternal 代理执行；
 * worker 仍不是 OS 沙箱，registry/原生回收站删除由可信内置代码完成，deleteInternal 由宿主执行器校验。
 */
import base from './index.ts'
export const name = base.name
export const version = base.version
export const kind = 'cleaner'
export const inject = base.inject
export const description = base.description
export const Config = base.Config
export function apply(ctx: any, config: any): any { return base.apply(ctx, config) }
