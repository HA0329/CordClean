/**
 * ai 的可信内置 C 类 worker 入口（v0.26.0）。
 * 复用原插件定义（AiService extends Service）；worker ctx.reflect.provide 将服务方法表登记给宿主，
 * 宿主建立 async Service 代理（ctx.ai）；通过显式 C 服务桥访问 cleaner/aiContext/egress/evaluator/system/settings。
 * worker 仍不是 OS 沙箱；宿主审计记录 c.* 调用。
 */
import base from './index.ts'
export const name = base.name
export const version = base.version
export const kind = 'cleaner'
export const inject = base.inject
export const description = base.description
export const Config = base.Config
export function apply(ctx: any, config: any): any { return base.apply(ctx, config) }
