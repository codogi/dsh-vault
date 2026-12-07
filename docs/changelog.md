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

## 2026-12-07 — 发布到私有远端 + Git 面板说明

**改了什么**

- 建立私有仓库 `https://github.com/codogi/dsh-vault`（分支 `main`），
  本机 `origin` 已指向它。
- `docs/custom-ui.md` 补全 better-sidebar Git 面板的「两层状态」说明：
  持久偏好（patch entry `better-sidebar`）可回放，会话级状态
  （localStorage `dsh-sidebar:v1:<sessionId>`）不迁移。
- README / 恢复文档中的 clone 地址换成真实远端。

**为什么**

- 只有本地仓库无法实现「其他终端快速恢复」；远端是换机流程的前提。
- 把"改 git 展示方式"这类界面调整归位，避免以后误以为丢了配置。

**影响**

- 无插件/版本变化；其他终端可直接 `git clone` → `restore.sh`。

**回退**

- 远端仓库可改名或删除；本地历史不受影响。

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
