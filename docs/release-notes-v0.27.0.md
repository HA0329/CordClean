# CordClean v0.27.0 发布说明

> 发布日期：2026-12-20 · 主题：**文档/工程效率“反内卷”**——把版本号、插件/任务/RPC/测试/规则计数从十几份手写文档中收敛为单一来源 + `<!--cc:token-->` 自动标记；新增 `docs:sync` / `docs:sync:check` 与 `pnpm version:bump`，一次改源、自动落盘、只读门禁防漂移。无产品行为变更，无新 RPC（仍 83）。

## 一、为什么做

此前每次发布或测试数变化，都要手工搜索替换：根/8 个 workspace `package.json`、`APP_VERSION`、workshop 测试 VERSION、`docs/project-facts.*`、SDK、12 个 worker 产物，以及 README、CONTRIBUTING、架构、论文大纲、导师简报、当前基线、benchmark、提示词文档等十几份文档里的版本/计数。v0.26.2 发布单次就触及约 48 个文件；漏改一处会被 `docs:check` 或人眼发现，但修复仍是手工逐处补。`README` 顶部还曾不断膨胀成一个跨版本长摘要段落，文档里的展示数字也有两份（HTML `data-count` 与文本）。

## 二、实现

### 1. 标记工具与清单（`scripts/doc-markers.ts`）

- 当前口径文档中的易变值写成不可见 HTML 注释包围的标记：
  `<!--cc:version-->0.27.0<!--/cc:version-->`、`<!--cc:testCases-->1213<!--/cc:testCases-->`、`<!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->` 等 17 个 token（version/versionCode/releaseTag、plugins/defaultEnabledPlugins/tasks/rpc、rules/ruleCategories/catalog*/extra*、testFiles/testCases、latestReleaseBlock）；
- `DOC_SYNC_FILES` 明确列出 16 个“当前口径”文档；历史快照（release notes / verification / CHANGELOG / defect-log 等）不在清单，保留发布时数字、不能加标记；
- `replaceDocMarkers` 只替换标记内部，标记外叙述文字不动；未知 token 报错；`stripDocMarkers` 供旧 `docs:check` 在检查前剥离标记，既有关键词/旧口径守卫继续有效。

### 2. 同步/只读校验（`scripts/sync-docs.ts`，`pnpm docs:sync` / `docs:sync:check`）

- 读取唯一来源：根 `package.json.version` + `docs/project-facts.json`（`pnpm facts` 生成）；版本不一致先失败并提示；
- `--check` 只读校验所有标记是否与当前事实一致；已加入 `verify:checks`（`facts:check && docs:check && docs:sync:check && sdk:check && test:sdk && plugins:check && product:baseline:check && ui:layout:check`）；CI 不再可能让标记过期通过；
- 当前迁移结果：**113 处标记 / 16 个文档**（含 `README` 顶部改为自动 `latestReleaseBlock`，删除不断膨胀的跨版本长摘要——历史摘要统一看 CHANGELOG；导师简报数字滚动改读文本标记，移除重复 `data-count` 静态副本；`docs/current-baseline.md` 仅顶部“当前状态”和标题加标记，§11–§20 历史章节保持原样）。

### 3. 版本升级一条命令（`scripts/bump-version.mjs`，`pnpm version:bump <x.y.z>`）

自动：更新根/8 个 workspace package.json、`packages/core/src/kernel.ts` 的 `APP_VERSION`、`tests/workshop-runtime-test.test.ts` 的 `VERSION` → `pnpm facts` → `pnpm sdk:generate` → `pnpm plugins:generate`（12 个 worker 产物）→ `pnpm docs:sync`。发布说明、CHANGELOG 条目、验证记录仍需人工写（内容不是可推导事实）。

### 4. 文档与入口

- 新增 [docs/doc-single-source.md](doc-single-source.md)：单一来源表、全部标记说明、已接入文档、仍手工的部分、最短同步路径；
- 更新 `docs/release-process.md` 必做清单（版本一条命令、`docs:sync`、`verify:checks` 加 `docs:sync:check`）；`CONTRIBUTING.md` 加文档效率说明与指引；README 文档索引加链接。
- 仍手工的边界：尚未进入 facts 的派生展示数字（默认装载 35 类/344 条、默认勾选 16 类/178 条、deepOnly 51 条、候选根 416、缺陷 76、历史耗时等）、历史发布/验证链接、release notes/CHANGELOG/验证记录。它们不是每次版本必改项；未来若频繁变动应先把派生量纳入 facts。

## 三、验证

- 新增 `tests/doc-sync.test.ts` 3 用例（token 派生/版本不一致报错、camelCase 标记替换与未知 token、`strip` 渲染文本/幂等）；facts 由 **147 文件 / 1210 用例** 自动变为 **148 文件 / 1213 用例**，运行 `pnpm facts && pnpm docs:sync` 后文档标记自动更新且 `docs:check` 通过——验证也“吃了自己的狗粮”；
- 用 `pnpm version:bump 0.27.0` 从 0.26.2 实际升级：自动更新版本/SDK/worker/标记（docs:sync 更新 11 个文件 / 113 处标记），`docs:check`、`docs:sync:check`、`typecheck` 通过；
- 待最终回填：全量 vitest、verify:checks、typecheck:ui、build、E2E、源码包。

## 四、已知限制与后续

- 标记解决的是“可推导的易变事实”，不试图自动生成发布说明/结论；历史快照仍保留发布时数字；
- `check-docs.mjs` 里仍保留旧版手工 `STALE_CLAIMS` 等特定校验；后续可继续把其中手写旧数字迁移成动态标记校验（本轮先以 `docs:sync:check` 防过期 + 旧检查剥标记兼容为主）；
- 标记为 HTML 注释；在代码块/普通文本中提到标记语法时不会被同步（清单内文件才处理）；不支持标记嵌套。
- 无产品运行时逻辑变更；AI 提示词/worker 行为不变（版本号随 bump 更新）。
