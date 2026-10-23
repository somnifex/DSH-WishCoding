# WishCoding

许愿式编程的缩写，名字带自嘲。对着 Agent 说一句「帮我加个导出功能」再期待它做对，那是许愿；多数时候灵验，少数时候给你一个能跑但不是你要的东西。

这套东西打包成 DeepSeek Harness 的技能包，装上之后编码 Agent 会在需要的时候加载对应阶段的技能。它只做一件事，把许愿改成提需求。

要解决的问题只有一个。Agent 写代码的速度通常快于人理解它的速度，技术债按这个速度差累积。所以这里只有让写出来的代码能被养的约束，没有让模型写得更多的技巧。

## 装进去的是什么

八个技能，对应一个需求从提出到合并的几个时刻。

| 技能 | 什么时候会加载 |
| --- | --- |
| `wishcoding` | 入口。判断这件事该走轻、中、重哪一档，再路由到下面的技能 |
| `wishcoding-align` | 把一句话收敛成一份能直接交给 Agent 的需求文档 |
| `wishcoding-arch` | 定全局架构：七个问题、七个视角，默认建议可以覆盖 |
| `wishcoding-devkit` | 把方案写成带编号、带约束、能派活的契约文档，并把工程原则与注释要求落成项目 AGENTS.md |
| `wishcoding-build` | 把能独立验收的切片交给 Agent，只在五个检查点上介入 |
| `wishcoding-prove` | 定义完成、收集证据、跑阶段门禁 |
| `wishcoding-review` | 换一个上下文评审，双轴核对，按级别关闭问题 |
| `wishcoding-handoff` | 落盘交接、清掉仓库里的过程残留、给流程做减法 |

八个技能都设了 `user-invocable: true`，所以在支持斜杠命令的界面上，`/wishcoding`、`/wishcoding-review` 这类名字可以直接调用。

## 安装

### 本地目录安装（不发布也能用）

把整个 `plugin/` 目录作为 bundle 装进当前 profile，任选一种方式：

**从界面装。** 打开 Plugins，选择安装本地 bundle，把它指向 `plugin/` 目录的绝对路径。

**从会话里装。** 环境里有 `plugin_manager` 工具时，让它装这个目录：

```
plugin_manager  action: install_bundle   target: <plugin 目录的绝对路径>
```

装完后看 `application` 字段。它显示 `applied` 才算生效，`restart-required` 要重启 Harness，`failed` 要按报错排查。

手工改 profile 的 `package.json` 或 `cordis.patch.yml` 来模拟安装没有必要。这个包的 `package.json` 声明了 `dsh.bundle.patch`，安装器会把这些步骤做完。

### 从包管理器安装

发布到 registry 之后：

```bash
dsh plugin --profile <profile 名> add dsh-wishcoding
```

## 装完怎么确认

看会话的技能目录里是否出现 `wishcoding` 与另外七个 `wishcoding-*`。目录里只有名字与截断后的描述，加载某个技能才会读正文。

想不装就先自检这个包，在仓库根目录跑：

```bash
node tools/verify-plugin.mjs
```

它用一个桩 `ctx` 真跑一遍 provider，按注册表的规则校验每个候选（名字语法、描述非空、provider 匹配、rank、资源目录存在、正文能加载且已剥掉 frontmatter）。此外检查 manifest、patch、locale、图标、版本号与变更记录是否一致，技能正文引用的 `references/` 文件是否在盘上，以及技能正文的文风红线。退出码 0 表示全过。

它证明的是包能装、目录结构对、候选字段合法、正文没有触犯文风红线，不证明模型照着做时不走偏；那一层没有测评过。

## 项目无关，平台无关，不装插件也能用

方法不假设语言、框架、目录结构或构建工具，命令从项目自己的脚本里取，示例名都是占位。技能是纯 Markdown 加 YAML frontmatter，正文不依赖 DeepSeek Harness：复制 `skills/` 下的目录到任意 agent 的技能发现路径（宿主格式不同时补一层元数据），或者直接读 `SKILL.md`，都能用。`plugin/` 这一层只是把它接进 DeepSeek Harness 的 bundle 格式，换宿主时正文不用改。

上下文占用按需发生。技能目录里只留名字和一句描述，正文在相关时才读，注释范本再按语言拆开、一次读一两份。不写系统提示词，不注册 hook，不挂 MCP，不在会话启动时做任何事，不联网。

用法上它是建议，不是门禁：没有强制检查命令，没有放行条件，不阻塞任何一步；可以只装入口，也可以只挑一条用，关掉或卸载后仓库里不留东西。程序能检查的规则仍留在 lint、测试与 CI。

## 只想要最小的一份

这个包可以只装一部分。删掉 `skills/` 里除 `wishcoding` 以外的目录，重新装一次，只剩入口。入口自带三条判断、三种投入程度、五个值得先想清楚的地方、走偏十条，最短路径已经写完。

想再少，就连插件也不装。同样的内容在仓库的 `docs/methodology.md` 里，读一遍即可，不必进工作流。

反过来说，八个技能不是八个步骤。它们是一组常见卡点的展开，哪一处反复出问题就装哪一份。

## 从哪开始

起步不用重档，从投入最小的那件做起，做完一件再决定要不要做下一件。

给最常用的仓库写一份 AGENTS.md，投入半天，把项目结构、构建与测试命令、必须遵守的约束写清楚，任何一个 Agent 读完都能复述项目结构与边界，这一件就算完成。把一条重复流程写成 Skill，投入一到两天，挑最近反复出问题的环节，比如数据库变更或发布检查，验收标准是新会话按 Skill 执行、不用重新讲一遍。把一个完整任务交给 Coding Agent，投入一周以内，选边界清楚、风险低的任务，从 issue 到 PR 全程执行，并配一次独立评审，做到 PR 合并、评审意见有记录为止。

三件的顺序按投入递增，先让 Agent 读懂项目，再考虑自主执行。

三个容易走偏的地方：把 Skill 当万能机制（程序能检查的规则继续留在 lint、测试与 CI）；把 MCP 当 API 转换器（工具围绕任务设计，不暴露内部实现）；把 Vibe Coding 当目标状态（它适合原型，进生产前测试、评审、权限一项不能少）。

## 关掉而不卸载

在这个 profile 自己的 `cordis.patch.yml` 里覆盖那一行：

```yaml
- id: wishcoding
  disabled: true
```

## 设计取舍

**只提供技能，不改系统提示词。** 常驻的提示词每轮都要重付 token，而且长约束会把短约束挤掉。方法论的正文放在技能里按需加载，目录里只留名字和一句描述。稳定且普遍的规则才进 Instructions，任务方法进 Skill。

**零运行时依赖，没有构建步骤。** `lib/index.js` 只用 Node 内置模块，`npm install` 不必装任何东西，改完直接生效。代价是 frontmatter 要手写解析，描述只能是单行。

**rank 取 600，低于所有磁盘目录。** 项目 `.dsh/skills` 是 100、项目 `.agents/skills` 200、自定义 300、用户 `.dsh/skills` 400、用户 `.agents/skills` 500。同名时磁盘上的技能优先，团队可以覆盖任意一个阶段技能而不改这个包。

**技能正文里写判据，不写口号。** 例如「剩下的问题不再显著改变实现方向和验收结果」，而不是「需求要对齐好」；「删掉这条，模型会不会做错」，而不是「AGENTS.md 要精简」。

## 目录

```
plugin/
├─ package.json          dsh.bundle.patch 指向下面那份补丁
├─ cordis.patch.yml     插入一行 skill provider
├─ lib/index.js         provider：扫 skills/，解析 frontmatter，按需读正文
├─ skills/<name>/SKILL.md
├─ skills/<name>/references/  可选，正文按相对路径引用
├─ locale/{en,zh}.json  插件管理器里显示的名称与说明
└─ icon.svg
```

加一个技能就是把一个带 `SKILL.md` 的目录放进 `skills/`，不用改 manifest，也不用改 `lib/index.js`。

## 什么时候帮不上

这套方法适用于需要长期维护、并且能用测试或可检查的结果表达对错的项目。

三类事不适合套用：正确性本身说不清、只能靠人看的（界面好不好看）；需求还在快速变化、每次都要重来的探索；正确性无法用测试表达的工作。

## 许可

MIT。
