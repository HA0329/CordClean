# 规则 Schema 版本化与增量目录枚举索引（v0.15.0）

## 一、规则 schema 版本化

### 版本

- `CURRENT_RULE_SCHEMA_VERSION = 2`
- `SUPPORTED_RULE_SCHEMA_VERSIONS = [1, 2]`
- v1：旧规则数据（无 `schemaVersion` 字段）；仍兼容读取。
- v2：当前版本；规则/规则包可显式声明 `schemaVersion: 2`。

### 归一化 API（`@cordclean/shared`）

```ts
import { normalizeRuleSchema } from '@cordclean/shared'

const result = normalizeRuleSchema(input[, packSchemaVersion])
// result: { schemaVersion, declaredVersion, migrated, rules, issues }
```

- 输入可为规则数组、`{ rules: [...] }`、`{ categories: [{ rules: [...] }] }`；
- 未声明版本按 v1 读取并迁移为 v2；不修改输入对象；
- 不支持的版本 / 非整数版本 → `schemaVersion: 0`、`issues` 为 error、`rules: []`；
- 单条规则 `schemaVersion` 非法 → 该规则不进入 `rules`，`issues` 含 `ruleId`；
- `validateRules` 也会对非法 `rule.schemaVersion` 给出 error。

### 接入

- `RulesService.register`：缺省 `schemaVersion` 的规则补为当前版本；
- `RulesService.importRules`：先归一化再校验；非法 schema 版本进入拒绝清单；
- `packages/plugins/rule-pack/rules/catalog.json` 与 `extra.json` 显式声明 `schemaVersion: 2`（`version: 1` 为原规则内容版本，保留不变）；
- 规则包插件 setup 时校验内置 `CATALOG` schema；规则映射带当前 `schemaVersion`；
- 结构校验仍由 `validateRules` 负责；版本化不等于规则安全审查，删除授权/路径策略/补偿链不变。

## 二、增量目录枚举索引

### 位置

- `packages/utils/src/walk-index.ts`：`createWalkIndex`、`walkIndexKey`、`touchWalkIndexEntry`、`walkIndexStats`、`clearWalkIndex`
- `packages/utils/src/walk.ts`：`WalkOptions.index?: WalkIndex`

### 行为

- 只缓存「目录 → 直接子项列表」；按目录 `mtimeMs + ctimeMs` 判断是否可复用；
- 每次遍历仍对每个文件重新 `lstat`，所以文件尺寸/修改时间始终是最新值；
- 直接子项新增/删除/改名会改变目录 mtime/ctime → 失效并重新 `readdir`；
- 目录列表缓存最多 4096 项（LRU 淘汰最旧）；
- 仅内存索引，不落盘；不缓存清理结果、规则判断、权限策略或安全票据；
- 不传 `index` 时 `walk()` 行为与之前完全一致。

### 接入

- `rule-pack` 插件在模块内维护 `sharedWalkIndex = createWalkIndex()`；
- `walkWithCoverage` 调用 `walk(root, { ...options, index: options.index ?? sharedWalkIndex })`；
- 同一插件生命周期内跨规则/跨分类扫描/跨扫描会话复用目录列表；清理后目录 mtime 变化会触发失效。

### 正确性边界

- 依赖底层文件系统在直接子项变化时更新目录 mtime/ctime；若网络盘/特殊文件系统不更新，可能复用旧列表（可传自己的 `WalkIndex`/清空索引或不用索引）；
- 索引不减少文件 `lstat`，只减少重复 `readdir` 与目录 stat 比较开销；性能提升取决于目录数量与重复扫描；
- 不改变扫描覆盖证据、路径策略、上限截断与清理链；
- 仍会逐文件 `lstat` 并走原有安全校验，不能把索引当作“未变即安全”的证明。
