/**
 * scheduler 的可信内置 C 类 worker 入口（v0.26.0）。
 * 复用原插件定义；经显式 C 服务桥访问宿主 cleaner/plugins/rules/settings 与宿主事件（async 事件桥），
 * 授权/撤销处理器返回新配置而非仅依赖同步 callback；定时器/串行队列在 worker 内运行，停用时按 ctx.effect 清理。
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
