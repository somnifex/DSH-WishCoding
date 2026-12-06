# 构建与发版

维护环境使用 Node 22 及以上和 npm。插件包没有运行时依赖。锁文件中的 YAML 与 tar 依赖供维护者校验。

```sh
npm ci
npm test
npm run check
npm run check:package
npm run check:package -- --entry-only
```

源目录检查使用标准 YAML，核对 bundle 元数据、技能和 locale、正文、递归引用、候选注册及读取。发布检查生成一次实际 tarball，解包复验并比较应发布文件的字节差异。成功的完整包与入口包输出到 `dist/`。可在 `npm run check:package --` 后指定输出目录。入口包裁剪在临时副本执行。

校验已有目录可运行 `node tools/verify-plugin.mjs <目录>`。校验入口目录时追加 `--entry-only`。控制台逐条显示检查结果，存在失败时以非零状态退出。

## 真实宿主检查

Windows 上安装 DeepSeek Harness 后，在仓库根目录运行以下命令。脚本安装到临时 profile，核对合成补丁、真实技能注册和读取、普通目录加载及同名项目覆盖。

```powershell
pwsh -File tools/smoke-dsh.ps1
pwsh -File tools/smoke-dsh.ps1 -EntryOnly
```

可用 `-Archive` 指定制品，`-InstallDir` 指定宿主目录。维护宿主接口时可用 `node tools/asar_extract.mjs <asar> <内部文件> <输出文件>` 提取包内文件。

发布前更新 `plugin/package.json` 版本与 `plugin/CHANGELOG.md` 顶部对应标题。确认目标 registry 和包名后，沿用仓库发布流程。行为回归命令及评分口径见 [评测说明](../evals/README.md)。
