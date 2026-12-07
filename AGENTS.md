# 给 agent 的协作约定（dsh-vault）

这个仓库是用户在 DeepSeek Harness 里的「个人配置记忆库」。它靠持续同步保持可信，
所以每次改动 DSH 的配置、插件或界面之后，按下面的顺序收尾。

## 什么时候要更新本仓库

以下任一情况发生，就要同步：

- 通过插件市场 / `plugin_manager` 安装了、升级了、停用了、移除了插件；
- 在 Settings 里改了主题、字号、模型、账号、行为开关；
- 通过「创造模式」新增或修改了界面 / 插件 / 客户端状态；
- 改了 `~/.dsh/profiles/<profile>/` 下任何文件；
- DSH 本体升级了。

## 同步步骤

1. `bash scripts/export.sh` —— 把 live profile 抓进 `profile/`，刷新 `meta.json` 与 `inventory/plugins.json`。
2. `git -C . diff` —— 确认 diff 里只有预期改动；**出现密钥/Token 立即回滚**。
3. 更新人读文档：
   - `inventory/plugins.md`：插件版本、启停、用途、`engines.dsh`、来源；
   - `inventory/settings.md`：新出现的配置块是什么、为什么这么设；
   - `docs/custom-ui.md`：界面自定义的落点与恢复方式；
   - `docs/changelog.md`：追加一条「日期 / 改了什么 / 为什么 / 影响」。
4. `bash scripts/verify.sh` —— 应当以 `✓ vault matches the live profile` 结束。
5. `git add -A && git commit -m "<一句话说明>"`。

## 硬性规则

- **绝不**把 `~/.dsh/.credentials.yaml`、API key、Cookie、OAuth token 写进仓库。
  `export.sh` 有凭据扫描，命中即中止；不要用 `--allow-secrets` 绕过真实密钥。
- 插件版本要**精确记录**（`meta.json` 里有解析后的版本）。恢复依赖 `pnpm-lock.yaml`，
  不要手改 lockfile。
- 升级 DSH 前先 `verify.sh`；升级后看 `verify.sh` 第 3 节里 `engines.dsh` 的结论。
- 若某个设置只存在于客户端（localStorage），它不会进 `profile/`，
  必须在 `docs/custom-ui.md` 登记，并用该文档里的片段导出到 `state/`。
- 改完配置后不要只说「改好了」——仓库里的 diff 才是证据。

## 本地 bundle（custom/plugins）

- 自己写的界面/插件源码放在 `custom/plugins/<包名>/`，用 `plugin_manager` 的
  `install_bundle` 指向该目录安装；profile 里会出现一条 `link:` 依赖。
- `restore.sh` 会先复制快照、再 relink 本地插件（`scripts/relink-local-plugins.mjs`），
  所以不要把 `link:` 的绝对路径当成可移植事实。
- 改 `client.js` 后客户端会热更新；`export.sh` 不重复记录源码，直接 `git diff` 看改动。
- 新增/修改本地插件也同样要更新 `inventory/plugins.md`、`docs/custom-ui.md`、本文件对应的说明。

## 目录速查

- 机器读的事实：`meta.json`、`inventory/plugins.json`
- 可回放的配置：`profile/`
- 人读的背景：`inventory/*.md`、`docs/`
- 手工覆盖：`custom/profile/`（`apply-custom.sh` 负责落盘）

## 恢复时的顺序

先退出 DSH → `restore.sh` → 重开 DSH → 重新登录/填 key → `verify.sh`。
凭据永远单独处理，不经过本仓库。
