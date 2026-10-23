# WishCoding

WishCoding 是「许愿式编程」的缩写，名字带自嘲。

对着 Agent 说一句「帮我加个导出功能」，然后期待它做对，这是许愿。多数时候灵验，少数时候给你一个能跑但不是你要的东西。整套方法只做一件事，把许愿改成提需求。名字留着，是因为许愿这件事很难戒。

它管的问题只有一个。Agent 写代码的速度通常快于人理解它的速度，技术债按这个速度差累积。所以这里不教怎么让模型写得更多，只讲怎么让写出来的东西能被养。

方法是建议形态的。跑得顺的地方不必改，某处反复出问题就挑对应的一条试试。

## 非侵入式修改

方法不假设语言、框架、目录结构或构建工具。命令一律从项目自己的脚本里取，示例里的名字是占位，换成自己的项目即可。方法和技能都是纯 Markdown，技能带一段 frontmatter，可以直接读，也可以复制到别的 agent 的技能目录里用，不装插件也能用；宿主格式不同时只需补一层元数据。`plugin/` 只是把它接进 DeepSeek Harness 的一条通路，换模型、换 harness、换操作系统，正文不用改。

上下文占用按需发生。技能目录里只多几个名字和一句描述，正文在模型判断相关时才读；开发包的注释范本按语言拆开，一次只读用到的一两份。插件不写系统提示词，不注册 hook，不挂 MCP，不在会话启动时做任何事，也不联网。

它是建议，不是门禁。没有强制检查命令，没有放行条件，不阻塞任何一步；跑得顺的地方可以不改，可以只装入口，也可以关掉或卸载，插件本身不往仓库里写文件。程序能检查的规则仍然留在 lint、测试与 CI，它只放需要人判断的做法。

它也有边界：适合需要长期维护、并且能用测试或可检查的结果表达对错的项目。正确性只能靠人看、需求每次重来的探索，不适合套这套流程。

## 文档

| 位置                                          | 内容                                                 |
| --------------------------------------------- | ---------------------------------------------------- |
| [`docs/methodology.md`](docs/methodology.md) | 方法论正文，16 章，另附速查与出处                    |
| [`docs/checklists.md`](docs/checklists.md)   | 可直接复制的指令、模板、检查表                       |
| [`docs/building.md`](docs/building.md)       | 构建、打包、安装、改版本号、常见故障                 |
| [`docs/faq.md`](docs/faq.md)                 | 会不会改工作流、为什么没有检查命令、不装插件能不能用 |
| [`plugin/`](plugin/)                         | DeepSeek Harness 插件。8 个技能，按需加载            |

只想要最轻的一种用法的，读方法论的第一、二章就够了，不必装插件。

## 装插件

```bash
node tools/verify-plugin.mjs          # 先自检这个包
```

在 Harness 的 Plugins 里安装本地 bundle，指向 `plugin/` 的绝对路径。装完确认技能目录里出现 `wishcoding` 与另外七个 `wishcoding-*`。

也可以只装入口：删掉 `plugin/skills/` 里除 `wishcoding` 外的目录再装。那条路径验证过，只剩一个技能时入口照常可用。

不装插件也能用：把 `plugin/skills/<name>/SKILL.md` 复制到任意 agent 的技能目录，或者直接读正文；技能不依赖 DeepSeek Harness。

装完之后唯一的变化是技能目录里多几行名字，模型判断相关时才读正文。

安装细节、关闭方式与设计取舍写在 [`plugin/README.md`](plugin/README.md)。

## 八个技能

| 技能                   | 内容                                                                             |
| ---------------------- | -------------------------------------------------------------------------------- |
| `wishcoding`         | 入口。最小用法、三种投入程度、五个值得先想清楚的地方                             |
| `wishcoding-align`   | 把一句话收敛成一份能交给 Agent 的需求文档                                        |
| `wishcoding-arch`    | 定全局架构：七个问题、七个视角，默认建议可覆盖                                   |
| `wishcoding-devkit`  | 把定下来的架构写成带编号、能派活的契约，并把工程原则与注释要求落成项目 AGENTS.md |
| `wishcoding-build`   | 把切片交给 Agent，只在五个检查点看一眼                                           |
| `wishcoding-prove`   | 定义完成、留下证据、核验文档、发布与回退                                         |
| `wishcoding-review`  | 换一个上下文评审，双轴核对，按级别关闭问题                                       |
| `wishcoding-handoff` | 落盘交接、清掉仓库里的过程残留、给流程做减法                                     |

八个都设了 `user-invocable`，支持斜杠命令的界面上可以直接调。

## 仓库结构

```
docs/                  方法论、可复制清单、构建说明、常见问题
plugin/                插件包（bundle，零依赖，无构建步骤）
  ├─ package.json      dsh.bundle.patch
  ├─ cordis.patch.yml  插入一行 skill provider
  ├─ lib/index.js      provider：扫 skills/，解析 frontmatter，按需读正文
  └─ skills/<name>/
       ├─ SKILL.md
       └─ references/  可选，正文按相对路径引用
tools/
  ├─ verify-plugin.mjs 结构校验：桩 ctx 真跑 provider，加 manifest、版本一致性、references 资产与文风红线
  └─ asar_extract.mjs  从 Electron asar 里取文件的小工具
```

加一个技能就是把一个带 `SKILL.md` 的目录放进 `plugin/skills/`，不用改 manifest，也不用改 `lib/index.js`。改完跑一次 `node tools/verify-plugin.mjs`。

## 出处

方法论整理自作者几年的编码实践与一份内部交流材料，另外综合了以下公开材料。

- [`somnifex/RepoMeld.skills`](https://github.com/somnifex/RepoMeld.skills)，仓库痕迹判定、注释规则与注释范本、L0–L5 分级与幂等验收线。
- [`somnifex/MakeWiki.skills`](https://github.com/somnifex/MakeWiki.skills)，声明绑定、分层验证、四态结论与摘要绑定。
- Steve Krouse《Vibe code is legacy code》（Val Town），技术债与生成速度的关系。
- Contieri《AI Coding Tip 019: Tell the AI Why, Not Just What》，写约束要带理由。

外部数据取自 DORA 2025、Stack Overflow Developer Survey 2025、METR 2025-07、Chroma《Context Rot》2025、arXiv:2307.03172、arXiv:2607.21652。

## 参与

见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。缺陷与建议走 issue。

## 许可

MIT，见 [`LICENSE`](LICENSE)。
