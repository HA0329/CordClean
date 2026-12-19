# 插件质量加固第十轮

## 本轮目标

让 AI 插件工坊可以接手已经安装的外部 Cordis v2 插件，并在不触碰原安装目录的前提下形成可审阅、可修改的本地工作副本。

## 已实现

- 新增 `ai/workshop/import-installed` RPC 与严格入参校验。
- 工坊页面可从已安装外部插件列表选择插件，并导入为工作副本。
- 导入保留 `plugin.json` 清单、入口源码、依赖声明及受支持的多文件源码；不导入 `node_modules`、`.git`、缓存目录。
- 导入后以导入版本建立逐文件 Diff 基线，并立即重新执行现有工坊校验；后续可继续使用多轮修改和文件定点修复。
- 覆盖当前草稿前先保存本地版本快照；导入操作不写入、不覆盖原插件目录。
- 宿主导入边界：只接受 `external:<id>` 外部插件；源目录必须位于 `dataDir/plugins` 内；拒绝符号链接和越界文件；最多 50 个文件、单文件 300 KB、总源码 1.5 MB；入口文件必须存在。

## 安全边界

- 导入只读复制源码，不执行插件代码。
- 不在生产 Cordis Context 中执行 AI 生成代码作为“试运行”。Node 原生插件拥有宿主进程权限，静态校验或临时目录均不构成安全沙箱。
- 本轮没有宣称完成隔离式 Cordis staging 运行测试，也没有新增自动升级/回滚安装操作；安装仍走现有人工审阅与确认流程。

## 验证状态

- 修改的 5 个 TypeScript 文件及 `AiWorkshopView.vue` 的 `<script setup>` 均通过 TypeScript `transpileModule` 语法诊断（0 诊断）。
- `node scripts/check-docs.mjs` 通过：13 个文档文件、12 插件、38 任务、73 RPC、107 文件、946 用例、395 条规则。
- 未安装项目依赖时，未运行 `vue-tsc`、Vitest、UI/Electron 完整构建及 Windows 实机验证；语法诊断不等同于完整类型检查或集成测试。
- 导入辅助函数通过临时目录冒烟测试：成功导入入口与 `client/index.html`，并确认跳过 `node_modules`。
- ZIP 完整性检查通过（`unzip -t` 无错误）。
