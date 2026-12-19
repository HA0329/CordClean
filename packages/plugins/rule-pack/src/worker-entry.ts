/**
 * rule-pack 的可信内置 C 类 worker 入口（v0.25.0）。
 * 复用进程内插件定义（返回 Promise 的 setup / Schemastery Config）；规则导入与评估通过
 * 显式宿主服务桥（rules/evaluator，workerCBridge 白名单）代理，规则注册清理器随 worker 停用回收。
 * worker 仍不是 OS 沙箱；此文件是将全部 C 类迁出宿主进程的分阶段第一步。
 */
import base from './index.ts'
export const name = base.name
export const version = base.version
export const kind = 'cleaner'
export const inject = base.inject
export const description = base.description
export const Config = base.Config
export function apply(ctx: any, config: any): any { return base.apply(ctx, config) }
