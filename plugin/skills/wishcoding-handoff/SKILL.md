---
name: wishcoding-handoff
description: "Use when resuming interrupted work, handing work to a fresh session, or auditing repository cleanup explicitly requested by the user. 适用于续作、交接、会话截断和明确委托的仓库清理。"
user-invocable: true
---

# 交接与续作

从当前工作区、实际变更、验收记录和仍在运行的进程开始。核对历史结论是否适用于当前分支、工作区和约束。保留现存修改与证据。进程仍活跃时查最新状态，取得终态再接同一项工作。

## 让接手者从当前状态开始

按需用 [交接摘要](references/handoff-summary.md)。中档通常只需目标、当前状态、可复用证据、未完成项和第一步。跨会话或高风险任务附上路径、分支、版本、重要决定、待确认人和验证入口。使用当前任务授权的载体，已有 issue 或 PR 时可复用原处。

当前摘要可更新。历史决定和失败证据按项目约定保存并标出替代关系。交接前核对引用仍可读取、描述与实际状态相符。证据过期时指出影响的验收项。用干净上下文复核接手提示词是否能够独立定位材料。

## 明确委托清理时

先交付只读候选、引用、影响与保留理由。修改范围遵循清理委托。保留用户未完成的工作、约束背后的原因、测试和构建所需注释、有效的许可证与架构决定。待办是否关闭由其验收结果决定。

仓库卫生的风险分级、注释处理和幂等验证见 [清理参考](references/repository-cleanup.md)。收尾复核冻结的 diff，报告仍需决定的候选。续作时可回到 `wishcoding` 判断下一步的投入程度。
