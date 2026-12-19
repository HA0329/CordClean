# CordClean 插件质量强化 · 第二轮

基线：第一轮 `plugin-quality-hardening-round1` 开发树（其基线为用户上传的 `CordClean-main.zip`）。本轮继续改进现有 AI 体验，并准备 Restart Manager 后续实施，不覆盖远端仓库。

## 本轮已实施

### AI 清理顾问与上下文

1. token 估算不再把中文、日文、韩文都按 ASCII 的 3.5 字符/token 计算；CJK 字符采用更保守的估算系数，减少上下文预算低估。
2. 新增 `fitContextSectionsToBudget`：先固定系统提示词、脱敏画像、候选白名单与安全约束，再按顺序填入可选上下文；预算不足时只裁剪可选上下文，不裁剪候选白名单和安全规则。
3. 记录本次实际进入提示词的上下文采集器 ID；对被裁剪的可选上下文写入日志统计。
4. 对图片请求额外预留视觉 token 预算；输出 token 按模型上下文窗口收敛，为输入侧留出空间。
5. 用户补充说明超过 4000 字符时会显式标记截断，不再让超长日志无限挤占画像预算。
6. AI 上下文采集接口新增可选 `AbortSignal`，内置热点/软件体积扫描将取消信号传递到 `folderSize`；取消不再被当作“采集为空”吞掉。
7. AI 清理顾问不再把“下载目录”空间统计作为模型上下文，以减少模型建议触碰用户个人文件区的诱因。
8. 直答模式清空上一次上下文采集器状态，避免 UI 状态残留。

### Restart Manager 技术预研

新增 `docs/stage3-restart-manager-design.md`，确认实施边界：

- 只做 Restart Manager 查询，不调用关闭/重启进程的 API。
- 目录不能直接作为 `RmGetList` 资源查询；先受限枚举文件并批量注册。
- `ERROR_MORE_DATA` 扩容重试；权限、超时、访问拒绝和 API 不可用都归为 `unknown`。
- 智能部分清理必须把目录拆成独立子项候选；busy/unknown/protected/inaccessible 不签发删除票据；clear 子项仍走 CleanTicket 与统一执行器。

## 新增/更新测试

- `tests/ai-budget.test.ts`：CJK token 估算、可选上下文预算裁剪与固定提示词优先级。
- `tests/ai-context.test.ts`：下载目录不进入 AI 上下文、采集器接收取消信号、已取消采集拒绝继续。

## 验证边界

- 本轮修改的 TypeScript 文件已通过 `transpileModule` 语法诊断。
- 当前工作目录无 `node_modules/.bin/vitest`，Vitest、完整 TypeScript 类型检查、UI 类型检查、Electron 构建尚未运行。
- Restart Manager 尚未实现 native provider，Windows 文件句柄级检测尚未可用；本轮只完成官方 API 约束核对与实施设计。
- Windows 11 实机验证尚未执行。

## 下一步

1. 在可运行测试依赖的环境中执行 AI、上下文、插件契约相关回归。
2. 增加 AI 顾问上下文预览/来源解释与模型能力诊断 UI。
3. 对 AI 工坊增加生成文件差异审阅、依赖权限解释与错误定位。
4. 在 Windows 11 native 构建与测试环境就绪后实现 Restart Manager provider 和部分清理候选拆分。
