# WishCoding

WishCoding 帮编码 Agent 把一句愿望变成可检查的改动。先根据委托和风险决定需要多少规划，再用实际验证结果交付。常规开发从短计划开始，跨模块、迁移和对外契约按影响补设计与评审。

| 档位 | 示例 | 交付 |
| --- | --- | --- |
| 轻 | 文案修复、可逆原型 | 改动与适用检查 |
| 中 | 常规功能、局部缺陷修复 | 目标与范围、短计划、逐项验收和证据 |
| 重 | 权限、数据、兼容性、多人接力 | 按影响补契约、决策、独立评审、发布与回退 |

## 上手

- **完整 bundle**。在 DeepSeek Harness 的 Plugins 中选择本地 bundle，指向 `plugin/` 的绝对路径。也可用本地 tarball。 [安装与核对](plugin/README.md)
- **通用 Skill 入口**。将仓库根目录的 `SKILL.md` 和 `plugin/skills/` 按原布局放到宿主的 `wishcoding-workflow/` 技能目录，即可通过一个入口使用完整流程。 [技能入口](SKILL.md) · [安装目录示例](docs/compatibility.md#安装通用-skill-入口)
- **只装入口**。维护者运行 `npm ci` 和 `npm run check:package -- --entry-only`，然后安装生成的入口 tarball。入口附带变更单，可以独立使用。 [构建与发版](docs/building.md)
- **普通技能目录**。将需要的整个技能目录复制到宿主发现路径，保留 `references/`。DSH 和 Codex 的示例路径见兼容说明。 [兼容与续作](docs/compatibility.md)

明确提到 WishCoding，或者在宿主支持的界面中调用 `/wishcoding`。例如“按 WishCoding 处理这个已有 issue 的修复。复用验收项，改完用仓库命令实际验证”。只想评审时，可以直接调用对应技能并限定任务范围。

## 八个技能

| 技能 | 用途 |
| --- | --- |
| `wishcoding` | 识别委托、选档位，提供轻档和中档最短做法 |
| `wishcoding-align` | 收敛新需求、既有规格和缺陷复现口径 |
| `wishcoding-arch` | 评估边界、数据、契约与回退 |
| `wishcoding-devkit` | 准备切片、契约和接手材料，按委托维护工程规则 |
| `wishcoding-build` | 按短计划或完整开发包执行与验证切片 |
| `wishcoding-prove` | 逐项验收、证据、文档核验和发布回退 |
| `wishcoding-review` | 对照需求与规范做独立评审 |
| `wishcoding-handoff` | 交接、续作和明确委托的仓库清理 |

## 文档与维护

- 原则、实践背景与出处。 [方法论](docs/methodology.md)
- 可复制的检查方式与指令。 [清单](docs/checklists.md)
- 从已有 issue 到需求变化、交付和跨会话续作。 [列表导出示例](docs/examples/list-export.md)
- 使用边界和安装问题。 [常见问题](docs/faq.md)
- 发布验证、行为对照与贡献约定。 [构建与发版](docs/building.md) · [行为评测](evals/README.md) · [贡献说明](CONTRIBUTING.md)

插件运行时使用 Node 内置模块。自动化检查和行为评测供维护者按需运行。项目里的授权、验证和合并由任务与仓库约定决定。

MIT 许可。 [LICENSE](LICENSE)
