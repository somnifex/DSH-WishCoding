# 宿主兼容与跨会话使用

| 宿主或入口 | 放在哪里 | 如何调用或核对 |
| --- | --- | --- |
| DeepSeek Harness bundle | 插件管理器或 profile 安装 tarball | 会话技能目录、宿主支持的斜杠调用、`--dump-config` |
| DeepSeek Harness 普通目录 | 项目 `.dsh/skills/` 或宿主已配置的技能目录 | 逐个核对发现及读取，保留技能完整目录 |
| Codex CLI | 项目 `.agents/skills/` | 用 `$wishcoding` 或具体技能名显式引用，也可在 CLI 事件里核对自动读取 |
| 其他支持技能的宿主 | 宿主指定的项目或用户技能目录 | 核对技能名、描述、正文与引用资料。需要时使用宿主自己的调用语法 |
| 无技能加载器 | 保留完整仓库或通用 Skill 目录 | 请 Agent 读取根目录的 `SKILL.md`，再按任务打开所需资料 |

先用一个小任务确认宿主能读取正文和引用资料。模型调用受宿主的技能选择机制影响，显式调用适合可重复的工作。评审需独立上下文时，可使用宿主已有的新会话或审阅者。若缺少相应工具，把原始验收、实际变更和验证证据交给下一会话核对，并记录实际评审方式。

旧版 spec、README、任务卡和开发包都能直接作为输入。接手时沿用原编号和引用，核对历史结论是否匹配当前工作区。复用同名技能目录更新时一并复制 `references/`。见 [示例](examples/list-export.md)。

## 安装通用 Skill 入口

在宿主的技能发现目录下创建 `wishcoding-workflow/`。复制仓库根目录的 `SKILL.md` 和完整的 `plugin/skills/`，保留各阶段的 `references/`。以下以 Codex 的项目目录为例。

```text
.agents/skills/wishcoding-workflow/
├── SKILL.md
└── plugin/
    └── skills/
        ├── wishcoding/
        │   ├── SKILL.md
        │   └── references/
        └── … 其余阶段技能目录
```

安装后调用 `wishcoding-workflow`。Codex 中可用 `$wishcoding-workflow`。支持递归发现的宿主也可能列出 `wishcoding` 和各阶段技能。入口按任务读取已安装的 Markdown 文件。
