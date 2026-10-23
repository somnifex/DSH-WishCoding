# 构建与发版

这份文件说明怎么把 `plugin/` 做成可分发的包，以及版本号改在哪里。

## 环境

Node 22 及以上。插件本身零依赖，不需要 `npm install`，也没有构建步骤：改完文件就是最终产物。

## 本地循环

```bash
node tools/verify-plugin.mjs     # 改完先跑这个
```

校验器用一个桩 `ctx` 实际跑一遍 provider，检查 manifest、patch、locale、图标、技能候选字段、正文能否加载、正文引用的 `references/` 资产是否存在、版本号与变更记录是否一致，以及文风红线。哪里不对会逐条列出，退出码非零。

它是这个仓库自己的自检，不面向使用者设门禁。

## 打包

```bash
cd plugin
npm pack --pack-destination ../dist
```

产出 `dist/dsh-wishcoding-<version>.tgz`。打包前确认两点：

- `package.json` 的 `files` 覆盖了 `lib`、`skills`、`cordis.patch.yml`、`locale/*.json`、`icon.svg`。漏了会让装出来的包缺文件，而校验器只查工作区，查不到包里。
- 打完比对一次内容：

```bash
TARBALL=$(ls dist/*.tgz | head -1)
for f in wishcoding wishcoding-align wishcoding-build wishcoding-devkit \
         wishcoding-handoff wishcoding-prove wishcoding-review; do
  a=$(tar -xzOf "$TARBALL" "package/skills/$f/SKILL.md" | sha256sum | cut -d' ' -f1)
  b=$(sha256sum "plugin/skills/$f/SKILL.md" | cut -d' ' -f1)
  [ "$a" = "$b" ] || echo "DIFF $f"
done

# 带 references/ 的技能，资产也要在包里
for f in $(cd plugin/skills/wishcoding-devkit/references && find . -name '*.md' | sed 's|^\./||'); do
  a=$(tar -xzOf "$TARBALL" "package/skills/wishcoding-devkit/references/$f" | sha256sum | cut -d' ' -f1)
  b=$(sha256sum "plugin/skills/wishcoding-devkit/references/$f" | cut -d' ' -f1)
  [ "$a" = "$b" ] || echo "DIFF references/$f"
done
```

## 装进 Harness

三条路，任选。

**界面。** Plugins 里安装本地 bundle，指向 `plugin/` 的绝对路径。

**会话里。** 环境有 `plugin_manager` 工具时，用 `install_bundle`，`target` 传 `plugin/` 的绝对路径。

**命令行。** 发布到 registry 之后：

```bash
dsh plugin --profile <profile 名> add dsh-wishcoding
```

读返回里的 `application` 字段判断是否真的生效：`applied` 是生效，`restart-required` 要重启，`failed` 按报错查。日志和进程列表都不能替代这个字段。

## 改版本号

只有一处是来源，`plugin/package.json` 的 `version`。

`plugin/CHANGELOG.md` 顶部那条 `## x.y.z` 必须与它相同，校验器会比对，不一致直接报错。发版时按这个顺序：

1. 改 `plugin/package.json` 的 `version`
2. 在 `plugin/CHANGELOG.md` 顶部加同名小节，写下这一版做了什么
3. `node tools/verify-plugin.mjs`
4. `npm pack`

不要在多处写版本号。文档里也不写「共 N 项校验」这类会变大的数字，校验器自己会打印。

## 首次发布到 npm 前

`plugin/package.json` 的这三项已经填好。换仓库或换署名时一起改，不要留空也不要填占位：

- `repository`：`https://github.com/somnifex/DSH-WishCoding`
- `author`：`somnifex`
- `bugs`：仓库的 issues 地址

另外确认包名 `dsh-wishcoding` 在目标 registry 上可用。发私有 scope 也可以，把 `name` 改成 `@<scope>/wishcoding`，同时改 `cordis.patch.yml` 里那行的 `name`。

## 常见故障

**技能装了但不出现。**

先看目录结构：`skills/` 下只能是一层技能目录，每个技能目录里一个 `SKILL.md`；散装的 `.md` 会被当成平铺技能，嵌套多层则完全找不到。技能目录里可以带 `references/` 这类子目录，provider 只看 `skills/` 的直接子目录，不会把它当成技能。

再看 frontmatter：`name` 必须与目录名一致，`description` 必须单行且非空。不满足的文件会被跳过，跳过时模型侧看不到任何提示，所以安装前要跑校验器。

**改了技能但没生效。**

装载新包能热更新，替换已安装的同名包需要重启才能加载新的一代模块。

**校验器报 locale 与磁盘不一致。**

加了或删了技能，就要同步 `plugin/locale/zh.json` 与 `plugin/locale/en.json` 里 `skills` 那组键。

**Windows 上文件换行变成 CRLF。**

仓库用 `.gitattributes` 统一成 LF。本地若被 `core.autocrlf` 改成 CRLF，会让技能正文的校验与打包内容对不上，先 `git add --renormalize .` 再提交。

## 这个包刻意不做的事

不加 hook，不写系统提示词，不挂 MCP，不在会话启动时做任何事。加功能时不要把建议做成阻塞，除非它属于安全类（凭据、生产数据、破坏性操作）。
