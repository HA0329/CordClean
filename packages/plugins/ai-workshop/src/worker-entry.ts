/**
 * ai-workshop 的可信内置 C 类 worker 入口（v0.26.0）。
 * 复用原插件定义（AiWorkshopService extends Service）；worker ctx.reflect.provide 登记宿主 async 服务代理 ctx.aiWorkshop；
 * 通过显式 C 服务桥访问 cleaner.list/plugins.list/settings 与宿主事件 emit（ai/workshop/progress）；worker 仍不是 OS 沙箱。
 */
import base from './index.ts'
export const name = base.name
export const version = base.version
export const kind = 'cleaner'
export const inject = base.inject
export const description = base.description
export const Config = base.Config
export function apply(ctx: any, config: any): any { return base.apply(ctx, config) }
