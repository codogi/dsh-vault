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

## 2026-12-07 — 顶部会话遥测带（dsh-session-hud）

**改了什么**

- 新增本地 bundle `dsh-session-hud@0.1.0`，源码在 `custom/plugins/dsh-session-hud/`，
  通过 `link:` 装入 profile，宿主半为空、浏览器半注册到
  `conversation.session.header.utilities`（order 4）。
- 把底部统计（轮次/速度、Token/缓存、上下文）与轨迹里没露出的数据（模型/工具耗时、首字延迟、
  工具调用与失败、费用）整合成顶部一条遥测带：状态点、轮次/步数、Token+缓存+逐轮柱图、
  上下文占用条；点击展开完整明细面板。
- 按标题行宽度自动三档密度（<760 / 760–980 / ≥980px），宽度不足时先牺牲次要信息，
  保证会话标题不会被挤掉。
- 恢复流程：`restore.sh` 新增本地插件 relink（`scripts/relink-local-plugins.mjs`），
  换机器后 `link:` 会指向本机仓库路径。
- 顺带记录本次漂移：`ui-chat` 的 `transcriptView` 由 `verbose` 变为 `standard`（用户在 Settings 里改的）。

**为什么**

- 底部输入框下方的信息离视线中心远，且轨迹/日志里的耗时、首字、工具失败等从未展示；
  顶部标题行是视觉中心，适合做常驻总览。
- 按需展开明细，避免为了信息量牺牲会话标题与可点击区域。

**影响**

- 新增 profile 依赖 `dsh-session-hud`（本地 link），bundle 列表增加一项。
- 不影响底部原有统计与 cost-meter；停用本插件即恢复原状。
- 验证：SSR 渲染测试（运行/待确认/失败/空数据/紧凑宽度、面板展开）全部通过；
  已安装并在当前会话顶部实测渲染（截图核对），槽位 occupant `dsh-session-hud` active。
  未验证：不同窗口宽度下的三档密度切换（需手动缩放窗口确认）。

**回退**

- 插件页停用 `Session HUD`，或 `plugin_manager` 移除 `dsh-session-hud`；
  历史配置可用 `git revert` 回到上一条提交。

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
