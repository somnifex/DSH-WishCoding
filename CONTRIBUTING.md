# 参与

## 加一个技能

在 `plugin/skills/` 下建一个目录，目录名用小写字母、数字和连字符，里面放一个 `SKILL.md`。

frontmatter 只认这几个键：

```yaml
---
name: wishcoding-something        # 必须与目录名一致
description: Use when ...         # 单行，必填，决定什么时候加载
user-invocable: true              # 可选，默认 true
---
```

`description` 必须单行。provider 的 frontmatter 解析器只认顶层 `key: value`，多行值会被截断；不引入 YAML 依赖的代价落在这里。

正文用中文，写给 Agent 读，用祈使句。写完跑：

```bash
node tools/verify-plugin.mjs
```

它会检查名字语法、描述是否单行、正文长度、禁用词、locale 与磁盘技能是否一一对应、正文能否加载、frontmatter 有没有漏进正文。

技能可以带 `references/`，放提示词、模板这类正文不直接展开的材料。正文用 `references/文件名` 的相对路径引用，校验器会检查引到的文件在盘上。`package.json` 的 `files` 已经包含整个 `skills/`，加资产不用改 manifest。

## 改方法论

`docs/methodology.md` 与 `docs/checklists.md` 是散文，改完自己读一遍。

- 数字与出处要能追溯。没有来源的判断直接写出来，不标成「研究表明」。
- 具体项目名、组织名、内部地址不入库。例子用通用名称或脱敏后的名称。
- 清单与表格可以检索性排版，正文段落写完整句子，一句讲一件事，不用「首先、其次、最后」这类结构词。

## 提交

```bash
node tools/verify-plugin.mjs && git status
```

改动技能或 manifest 时，同步更新 `plugin/locale/zh.json` 与 `plugin/locale/en.json` 里的描述，校验器会比对键集合。发版前在 `plugin/CHANGELOG.md` 记一条，版本号怎么改见 [`docs/building.md`](docs/building.md)。

## 边界

这套方法有意不提供门禁，没有强制检查命令，没有 hook，不写系统提示词。新增的功能不做成阻塞，除非属于安全类（凭据、生产数据、破坏性操作）。
