# 文档单一来源与工程效率（v0.27.0「反内卷」）

> 目标：每次版本/事实变化时，**不再手工搜索替换十几份文档里的版本号、测试数、插件数、规则数**；同时保留历史发布说明的真实快照。

## 1. 单一来源

| 数据 | 唯一来源 | 生成/派生 |
| --- | --- | --- |
| 当前版本 | 根 `package.json` 的 `version` | 各 workspace package、`APP_VERSION`、`tests/workshop-runtime-test.test.ts` 的 `VERSION`、facts、SDK、worker 产物、文档标记 |
| 插件/任务/RPC/测试/规则计数 | 源码 → `docs/project-facts.json`（`pnpm facts`） | `docs/project-facts.md`、`packages/shared/src/project-baseline.generated.json`、当前口径文档标记 |
| 派生能力基线 | `docs/project-facts.json` + 源码 → `PROJECT_BASELINE` | SDK、AI 提示词上下文、内置 worker 产物（`pnpm sdk:generate` / `pnpm plugins:generate`） |
| 发布内容 | 人工写 `docs/release-notes-vX.Y.Z.md`、CHANGELOG、验证记录 | **不自动改写**；历史数字保留发布时快照 |

## 2. 当前口径文档标记

易变的数字/版本在“当前口径”文档里写成 HTML 注释标记；注释在 GitHub/Markdown/HTML 渲染中不可见，文本仍正常显示：

```text
<!--cc:version-->0.27.0<!--/cc:version-->
<!--cc:versionCode-->`0.27.0`<!--/cc:versionCode-->
<!--cc:releaseTag-->v0.27.0<!--/cc:releaseTag-->
<!--cc:testFiles-->148<!--/cc:testFiles-->
<!--cc:testCases-->1213<!--/cc:testCases-->
<!--cc:plugins-->12<!--/cc:plugins-->
<!--cc:defaultEnabledPlugins-->8<!--/cc:defaultEnabledPlugins-->
<!--cc:tasks-->38<!--/cc:tasks-->
<!--cc:rpc-->83<!--/cc:rpc-->
<!--cc:rules-->395<!--/cc:rules-->
<!--cc:ruleCategories-->37<!--/cc:ruleCategories-->
<!--cc:catalogCategories-->28<!--/cc:catalogCategories-->
<!--cc:catalogRules-->265<!--/cc:catalogRules-->
<!--cc:extraCategories-->9<!--/cc:extraCategories-->
<!--cc:extraRules-->130<!--/cc:extraRules-->
<!--cc:latestReleaseBlock-->当前版本 / 最新发布说明链接（README 顶部自动生成）<!--/cc:latestReleaseBlock-->
```

- 标记定义与当前文件清单唯一位置：`scripts/doc-markers.ts` 的 `DOC_SYNC_FILES`；
- 同步/只读校验：`pnpm docs:sync` / `pnpm docs:sync:check`（已加入 `verify:checks`）。
- `scripts/check-docs.mjs` 在旧口径检查前先剥掉标记注释，因此原有关键词/旧数字守卫继续有效；
- 同步只改标记内部；**标记外叙述文字不会被自动改写**；
- 历史快照（`docs/release-notes-*.md`、`docs/verification/**`、`CHANGELOG.md`、`docs/defect-log.md` 等）**不要加 cc 标记**，保留发布时数字。

### 当前已接标记的文档

`README.md`、`CONTRIBUTING.md`、`docs/architecture.md`、`docs/thesis-outline.md`、`docs/current-baseline.md`、`docs/benchmark.md`、`docs/ai-prompts.md`、`docs/proposal-alignment.md`、`docs/plugin-authoring.md`、`docs/rules-report.md`、`docs/mentor-brief/*.html`、`docs/test-plan.md`（清单以 `scripts/doc-markers.ts` 为准）。

### 已知仍手工的部分（明确边界）

- 规则派生但尚未进入 facts 的展示数字：默认装载 35 类 / 344 条、默认勾选 16 类 / 178 条、deepOnly 51 条、候选根 416 个、缺陷 76 条、历史提交/耗时等——这些不是“每次版本必改”的计数，暂保留叙述中的静态值；若未来开始频繁变动，应先把派生量加入 facts 再标记；
- `README` 文档索引中的历史发布/验证链接、`CHANGELOG.md`、release notes、验证记录：属于历史内容，人工维护；
- `docs/current-baseline.md` 的 §11–§20 历史章节保留当时数字（标记只用于顶部“当前状态”和标题）。

## 3. 版本升级一条命令

```powershell
pnpm version:bump 0.27.0
```

脚本（`scripts/bump-version.mjs`）自动完成：

1. 更新根/workspace `package.json`、`packages/core/src/kernel.ts` 的 `APP_VERSION`、`tests/workshop-runtime-test.test.ts` 的 `VERSION`；
2. `pnpm facts`（刷新 `project-facts.*` + `PROJECT_BASELINE`）；
3. `pnpm sdk:generate`、`pnpm plugins:generate`（刷新 SDK 与 12 个内置 worker 产物）；
4. `pnpm docs:sync`（刷新全部当前口径文档标记，包括版本、测试数、计数）。

仍必须人工完成的内容：`docs/release-notes-vX.Y.Z.md`、`CHANGELOG.md` 本条摘要、`docs/verification/**` 本次验证记录、README 文档索引的新链接（如需要）、最终 `verify:checks`/全量测试/构建/E2E、提交、tag、打包。脚本不会伪造发布说明或测试结果。

## 4. 日常改动后的最短同步路径

- 只改代码/测试 → `pnpm facts` → `pnpm docs:sync`（测试数自动进所有标记；`docs:check` 仍会拦住未标记的旧口径）；
- 改 RPC / 共享契约 → 追加 `pnpm sdk:generate`；改内置插件清单 → 追加 `pnpm plugins:generate`；
- 每次 PR / 发布前：`pnpm verify:checks`（已含 `facts:check`、`docs:check`、`docs:sync:check`、`sdk:check`、`test:sdk`、`plugins:check`、`product:baseline:check`、`ui:layout:check`）。

## 5. 为什么这样能“反内卷”

- 之前：每加 3 个测试/升一次版本，要手动改 README、CONTRIBUTING、论文大纲、导师简报、事实表、baseline 等十几处；漏一处 `docs:check` 报错，再一处一处补（v0.26.2 发布即触及约 48 个文件、500+ 行）。
- 现在：事实与版本只改一个来源；测试数变化 `pnpm facts && pnpm docs:sync` 一次落到全部标记；版本变化 `pnpm version:bump x.y.z` 一条命令跑完版本/事实/SDK/worker/标记；门禁 `docs:sync:check` 保证标记未过期，`docs:check` 继续防止手写旧口径。
- 边界：自动同步不是“自动编造内容”；release notes/CHANGELOG/验证记录、叙述性结论仍需人工负责。
