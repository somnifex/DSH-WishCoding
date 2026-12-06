# 参与 WishCoding

维护依赖安装在仓库根目录。运行 `npm ci` 后使用 `npm test`、`npm run check` 和 `npm run check:package`。运行时插件位于 `plugin/`，可由维护者单独打包。

## 修改技能

在技能目录内使用合法的单行 YAML 标量。含冒号、井号或特殊字符的描述使用引号，布尔字段用 `true` 或 `false`。元数据以顶层字段描述能力与触发边界。

```yaml
---
name: wishcoding
# 用引号保护描述中的 YAML 标点
description: "Use when the user asks for a WishCoding workflow."
user-invocable: true
---
```

正文写给 Agent，先写输入、适用范围和可检查产出。阶段详情放在本技能的 `references/`，用相对 Markdown 链接。随技能调整 `plugin/locale/zh.json` 与 `plugin/locale/en.json`。调整官方技能清单时同步改维护者校验与用户文档。

修改流程判据时同时检查方法论和清单。为行为变化加可区分的评测场景，报告实际证据及适用版本。发版更新 changelog 和 manifest。 [构建与发版](docs/building.md)
