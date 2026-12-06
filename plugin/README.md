# WishCoding

WishCoding 为编码 Agent 提供八个可单独调用的开发技能。根据当前委托选择入口、档位与验收方式。运行时只注册技能目录和按需读取包内资料。

## 安装

1. 打开 DeepSeek Harness 的 Plugins，选择安装本地 bundle。
2. 使用本目录的绝对路径，或维护者生成的 `dsh-wishcoding-<version>.tgz`。已有 plugin manager 工具的会话也可用 `install_bundle`，以当前工具返回的安装状态为准。
3. 查看会话技能目录。完整 bundle 应出现八个技能，入口包应出现一个。插件管理器返回 `restart-required` 时重启宿主后核对。

CLI 可将本地包安装到指定 profile：

```bash
dsh plugin --profile headless add /absolute/path/dsh-wishcoding-1.0.0.tgz
dsh --profile headless --dump-config
```

只需要入口时，安装维护者生成的 `dsh-wishcoding-<version>-entry.tgz`。普通技能目录使用方式是复制完整的 `skills/<名称>/`，包含随目录发布的引用资料。

## 使用

| 需求 | 技能 |
| --- | --- |
| 选流程和投入档位 | `wishcoding` |
| 需求、已有 spec 或缺陷口径 | `wishcoding-align` |
| 架构、数据、契约或兼容 | `wishcoding-arch` |
| 任务切片、开发包或工程约定 | `wishcoding-devkit` |
| 按计划实施 | `wishcoding-build` |
| 核对验收、文档、发布与回退 | `wishcoding-prove` |
| 评审实际改动 | `wishcoding-review` |
| 交接、续作或明确委托的清理 | `wishcoding-handoff` |

中档可沿用已有 issue 或 PR 写下范围、短计划和验收，实际执行后逐项附证据。仅装入口时，其 `references/change-note.md` 可直接使用。仓库级规则写入、清理及发布遵循当前委托和项目约定。

## 覆盖与停用

DSH 同一作用域内优先使用项目和用户磁盘目录的同名技能。要停用 bundle，在 profile 的 `cordis.patch.yml` 将 `wishcoding` 行设为禁用：

```yaml
- id: wishcoding
  disabled: true
```

可参考宿主当前诊断对照安装和覆盖结果。包用标准 YAML 单行技能元数据，正文和模板为 Markdown。

MIT 许可。 [LICENSE](LICENSE)
