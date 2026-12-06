---
name: wishcoding-devkit
description: "Use when preparing a devkit, dividing agreed work into independently verifiable tasks, or translating approved engineering principles into project instructions. 适用于开发包、契约编号、任务依赖和工程约定。"
user-invocable: true
---

# 开发包与任务切片

单会话的中档任务可以用现有 issue、PR、规格或短计划。把目标、范围、验收、执行顺序和待定事项放在接手人能找到的地方。需要跨会话、跨团队或处理高风险契约时，用 [开发包索引](references/devkit-index.md) 展开受影响的部分。

## 材料怎么写

- 用稳定编号连起验收项、实现任务与验证证据。已有编号直接复用。
- 每个切片应当能够独立展示结果和验收，列出依赖、改动范围、观察点与证据交付方式。
- 把已确认决定、待确认问题和现有实现对应到具体位置。注明责任人、影响范围、决定来源和替代关系。
- 引用已有架构、接口清单和仓库规则。接手前只读对照当前代码、工作区和契约，指出差异。
- 任务未开始、未验证和受阻分别报告。需求变化后更新受影响的契约与任务，保留可复用部分。

## 项目规则与注释

用户明确委托维护项目规则时，读 [工程约定](references/project-rules.md)。沿用仓库已有层级和规范。规则冲突时列出分歧、影响和建议，由负责规则的人确定取舍。命令来自已核实的仓库脚本或文档。

编写或评审注释时按需读 [语言索引](references/comment-library/index.md) 和对应范本，优先沿用项目风格。保留构建指令、可执行文档和协议约定。让长期规范记住稳定要求，让任务材料记录本次决定。

若业务验收尚无法判定，回到 `wishcoding-align`。若契约与架构仍有冲突，回到 `wishcoding-arch`。其余工作交给 `wishcoding-build`。
