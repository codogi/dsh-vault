# dsh-vault — DeepSeek Harness 配置记忆库

把「我在 DSH 里做过的所有自定义」变成**可版本化、可回放、可迁移**的文件：
装过哪些插件、改过哪些设置、界面调成什么样、模型怎么接的。

> 目标：换一台机器 / 换一个终端，三条命令恢复原样；DSH 升级后按清单逐项核对，
> 界面不会"莫名失效"；每次改动都留下 diff 和日期。

---

## 目录结构

| 路径 | 作用 |
| --- | --- |
| `profile/` | **唯一真源**：能完整回放一个 profile 的 5 个文件（`package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`cordis.yml`、`cordis.patch.yml`） |
| `meta.json` | 快照元数据：DSH 版本、profile 名、bundle 列表、每个插件的解析版本与 `engines.dsh` |
| `inventory/plugins.md` | 人读的插件清单：版本、启停、用途、来源、注意事项 |
| `inventory/plugins.json` | 机器读的插件清单（`export.sh` 自动生成） |
| `inventory/settings.md` | `cordis.patch.yml` 里每个配置块的含义（改了什么、为什么） |
| `docs/custom-ui.md` | 界面自定义登记表 + 客户端状态导出/恢复方法 |
| `docs/changelog.md` | 配置变更时间线（每次同步都追加一条） |
| `docs/restore-on-new-machine.md` | 换机器 / 新终端的完整步骤 |
| `scripts/` | `export.sh` / `verify.sh` / `restore.sh` / `apply-custom.sh` |
| `state/` | 客户端 UI 状态快照（localStorage 里非会话级的部分），可选 |
| `custom/` | 无插件机制能表达的手工覆盖（见 `custom/README.md`） |
| `AGENTS.md` | 给未来会话里的 agent 的协作约定 |

## 现在记录了什么（2026-12-07）

- DSH **0.2.2-rc.5**，profile `desktop`（`~/.dsh/profiles/desktop`）
- 8 个 bundle：`dsh-base`、`dsh-web-app`、`dshmarket`、`dsh-ops`、`dsh-cost-meter`、`dsh-better-sidebar`、`dsh-ui-zoom`，以及本地 bundle `dsh-session-hud`（顶部会话遥测带，源码在 `custom/plugins/`）
- 1 个已安装但停用：`dsh-claude-style`（0.22.2）
- 主题/字号、聊天展开方式、模型接入（含自建 baseURL 与 Claude/MiniMax provider）等全部配置

细节见 [`inventory/plugins.md`](inventory/plugins.md) 与 [`inventory/settings.md`](inventory/settings.md)。

## 三条命令

```bash
# 1. 把当前 DSH 配置抓进仓库（改完配置后运行）
bash scripts/export.sh

# 2. 校验：文件是否漂移、插件版本是否一致、每个插件是否还兼容当前 DSH
bash scripts/verify.sh

# 3. 恢复到某个 profile（先退出 DSH）
bash scripts/restore.sh --profile-dir ~/.dsh/profiles/desktop
```

`export.sh` 默认读取 `$DSH_PROFILE_DIR`，没有就退回 `~/.dsh/profiles/${DSH_PROFILE:-desktop}`。
所有脚本都支持 `--help`。

## 换一台机器

1. 安装**同版本**的 DSH（至少满足 `inventory/plugins.md` 里的 `engines.dsh`），启动一次让它生成默认 profile，然后**完全退出**。
2. `git clone https://github.com/codogi/dsh-vault.git dsh-vault`
3. `bash dsh-vault/scripts/restore.sh --create`（目标默认是 `~/.dsh/profiles/desktop`）
4. 重新打开 DSH：登录账号、填 API key（**凭据不在本仓库**）
5. `bash dsh-vault/scripts/verify.sh`

完整版（含 Windows / 多 profile / 排错）见 [`docs/restore-on-new-machine.md`](docs/restore-on-new-machine.md)。

## 安全边界

- 本仓库只记录「**怎么配置**」，不记录「**密钥是什么**」。
- 永不入库：`~/.dsh/.credentials.yaml`、任何 API key、Cookie、OAuth token。
- `export.sh` 会扫描凭据特征（`sk-…`、`ghp_…`、私钥头等），命中就中止；确认无误才加 `--allow-secrets`。
- 建议推送到**私有**仓库。

## DSH 升级时

1. 升级前跑一次 `bash scripts/verify.sh`，确认当前是干净的。
2. 升级后 `verify.sh` 会对比 `meta.json` 记录的版本，并逐个检查插件的 `engines.dsh` 是否仍满足。
3. 某个插件不兼容时：更新它并重新 `export.sh`，或固定回旧版本；在 `docs/changelog.md` 记一笔。
4. 客户端 UI 自定义项见 `docs/custom-ui.md`，按登记表逐项核对。

## 和工作流的关系

以后每次在这个工作区里通过「创造模式」加东西（新插件、改界面、调模型），
收尾约定是：**改完 → `export.sh` → 更新 `inventory/` 与 `docs/changelog.md` → commit**。
agent 侧的细则写在 [`AGENTS.md`](AGENTS.md)。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DSH_HOME` | `~/.dsh` | DSH 用户目录 |
| `DSH_PROFILE` | `desktop` | profile 名 |
| `DSH_PROFILE_DIR` | `$DSH_HOME/profiles/$DSH_PROFILE` | 直接指定 profile 目录（优先） |
| `DSH_VERSION` | 读取安装包 | 覆盖脚本检测到的 DSH 版本 |
