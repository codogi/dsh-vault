# 变更日志

只记录**配置层**的改动（插件、设置、界面、模型接入），不记录日常对话内容。
每条尽量写清：改了什么、为什么、影响哪些文件、怎么回退。

---

## 2026-12-07 — 建立 dsh-vault

**改了什么**

- 新建本仓库，作为 DSH 个人配置的版本化记忆库。
- 首次快照：DSH `0.2.2-rc.5`，profile `desktop`。
- 记录 7 个启用 bundle（`dsh-base`、`dsh-web-app`、`dshmarket`、`dsh-ops`、
  `dsh-cost-meter`、`dsh-better-sidebar`、`dsh-ui-zoom`）与 1 个停用包
  （`dsh-claude-style@0.22.2`）。
- 记录 `cordis.patch.yml` 全部 8 个配置块：深浅主题/字号、聊天展开、
  账号引导、自建 DeepSeek baseURL 与默认模型、Claude/MiniMax provider、主题包停用。

**为什么**

- 换终端/换机器时能一键恢复，而不是凭记忆重装插件、重调设置。
- DSH 升级后按清单核对，避免"我创造模式下自定义的界面突然失效"却不知道丢在哪。
- 每次改动留下 diff 和时间线。

**影响**

- 新增：`profile/`、`scripts/`、`inventory/`、`docs/`、`custom/`、`meta.json`。
- 不包含：`~/.dsh/.credentials.yaml`、任何 API key 或 Cookie（凭据单独保管）。

**回退**

- 文件层：`git revert` 对应提交。
- 本机配置：`restore.sh` 会把旧 profile 文件备份到 `<profile>/.vault-backup/<时间戳>/`。

---

## 模板（下次照抄）

```md
## YYYY-MM-DD — 一句话标题

**改了什么**
- …

**为什么**
- …

**影响**
- 文件 / 插件 / 版本变化
- 是否需要新机器额外操作（凭据、本地插件、环境变量）

**回退**
- …
```
