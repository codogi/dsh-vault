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

## 2026-12-07 — 金额改为按 cost-meter 的货币显示（￥）

**改了什么**

- 费用单元不再硬编码 `$`：启动时从 `dsh-cost-meter` 的客户端服务读取
  `config.symbol / exchangeRate / decimals`，把投影里的 USD 金额换算成用户设置的货币再显示，
  当前配置是 `CNY / ¥ / 6.6706`，因此显示成 `16.20 ¥` 这种形式。
- 货币符号作为单位跟在金额后面（与其余单元一致），并加粗提亮；悬停提示补充原始 USD 金额。
- 汇率来源顺序：cost-meter 客户端服务 → 内置默认 `¥/6.6706` → `localStorage['dsh-session-hud:currency']`
  手动覆盖；都没有时按内置默认换算。

**为什么**

- 用户要求金额显示 ￥ 而不是 $；而投影本身是 USD 计价，直接换符号会把数字缩小 6.67 倍。

**影响**

- 仅客户端渲染；依赖 cost-meter 的远程服务存在（本 profile 有）。
- 验证：SSR 渲染测试通过；实机截图确认显示 `6.68 ¥`（USD 1.0 × 6.6706），
  与 cost-meter 自己的 ¥ 口径一致。

---

## 2026-12-07 — 近 5 秒速度不再显示横杠

**改了什么**

- 「近 5 秒」读数初始化为 0，任何情况下都渲染数字 + `t/s`；没有输出、空闲、
  子任务还没吐 token 时统一显示 `0 t/s`。
- 删除“空闲超过 5 秒回到 `–`”的分支与相关空值判断。

**为什么**

- 用户反馈：`0 t/s` 和 `–` 来回切换会闪动，希望没有 token 时就稳定显示 `0 t/s`。

**影响**

- 仅展示逻辑；衰减算法不变。
- 验证：SSR 渲染测试新增「live never dashes」断言（空闲态出现 `0 t/s`）。

---

## 2026-12-07 — 任务级聚合：子智能体/子任务并入总显示

**改了什么**

- 顶部读数从「当前会话」改为「整个任务树」：
  - 费用、缓存命中、Token 跨父子会话求和；
  - 近 5 秒速度 = 父会话流式字符 + 子会话 usage 增量；
  - 新增粉色「子任务」单元（总数 + 运行中），仅在存在子智能体时出现；
  - 任一子会话在跑时保持运行态与呼吸动画，读数不会突然变 `–`。
- 任务树通过每个会话的 `subagentCatalog` 投影逐层展开（最多 64 个），
  子会话的 `tokenUsage` / `costUsage` 取自会话列表行的摘要值，不需要额外 retain。
- 首字延迟、上下文占用保持只算当前会话（子会话上下文相加无意义）。

**为什么**

- 用户反馈：开子智能体/子任务时，5 秒 token 直接变 `–`；这里应当作为任务总显示。

**影响**

- 仅客户端渲染；bundle 版本、依赖不变。
- 验证：SSR 渲染测试通过（无子任务 6 项、有子任务 7 项、费用/缓存求和、运行计数）。
  未验证：真实子智能体运行时的实时增量精度（子会话 usage 按步骤结算）。

---

## 2026-12-07 — 近 5 秒速度改为滑动窗口并平滑衰减

**改了什么**

- 「近 5 秒」从「有 token 才算，否则显示 `–`」改为真正的滑动 5 秒窗口：
  每 400ms 记录一次增量，读数 = 最近 5 秒 token 总和 ÷ 5。
- 模型进入思考或开始跑工具、不再吐 token 时，读数在约 5 秒内平滑降到 0；
  只有空闲超过 5 秒才回到 `–`。加了一点指数平滑避免抖动。
- 去掉上一轮为诊断加的 `r/p/c/n` 临时调试标记。

**为什么**

- 用户反馈：模型明明在思考，这一格却直接变成 `–`，观感像坏了；应当是「慢慢降下来」。
- 诊断证据（窗口逐帧截图）：一次生成里先是 `r1·p0·c0`（首 token 之前，浏览器还没有流式内容），
  随后 `r1·p1·c349` 并开始出数，说明数据链路本身正常，问题在「无增量就直接判空」的策略。

**影响**

- 仅客户端计算与展示变化；bundle 版本、依赖、宿主行不变。
- 验证：SSR 渲染测试通过；帧序列确认 `partial` 在首 token 后会到达并驱动读数。

---

## 2026-12-07 — 仓库公开

**改了什么**

- 仓库可见性从 private 改为 public；README 增加「给想复用这套做法的人」与 License 小节。
- 新增 MIT `LICENSE`（脚本、文档、`custom/plugins/dsh-session-hud`）。
- 公开前清理了提交内容里的机器路径：`profile/package.json`、`pnpm-lock.yaml`、
  `meta.json`、`inventory/plugins.json` 里的本地插件 `link:` 改为可移植占位
  （`link:../../../dsh-vault/custom/plugins/dsh-session-hud`），`restore.sh` 会按本机重写。
- `gen-meta.mjs` 不再把本机绝对路径写进 `meta.json`。
- 全量扫描了工作区与 git 历史：没有任何 `sk-…` / `ghp_…` / AKIA / 私钥内容。

**为什么**

- 需要让其他人查看、复用这套配置记录方法与本地魔改插件。

**影响**

- 公开后配置内容（主题、模型网关地址、插件组合）对外可见；**不含任何凭据**。
- git 历史里仍保留早期提交中的本机绝对路径（`/Users/pengyuanak/...`）与提交邮箱；
  这是历史记录，未做改写（改写会变更所有 commit SHA）。
- 验证：`verify.sh` 通过；从仓库副本恢复仍能正确重链本地插件。

---

## 2026-12-07 — 为 Linux 迁移收尾

**改了什么**

- README 重写：新增 Linux TL;DR、六步恢复流程、两台机器同步顺序、Linux 排错表。
- `lib.sh`：DSH 版本检测改为先读 `~/.dsh/dsh-runtimes/.../runtime.json`（跨平台），
  macOS `Info.plist` 只作兜底；`pnpm_cli` 在没有内置运行时时回退到 PATH 里的 pnpm。
- `restore.sh`：检测到 `custom/plugins` 时始终用普通 `pnpm install`，让 pnpm 重新解析本地 link；
  支持 PATH 里的 pnpm（不再假定必须以 node 运行 pnpm.cjs）。
- `relink-local-plugins.mjs`：除改写 `package.json` 的 `link:` 外，删除 `pnpm-lock.yaml` 里
  针对本机路径的旧 link 条目，交给 pnpm 重新生成——修复了换机器后 `node_modules` 符号链接悬空。
- `export.sh` / `verify.sh`：比较 profile 文件时忽略 `link:` 的具体路径，
  换机后不会再误报 drift。

**为什么**

- 要在 Linux 另一台终端上恢复这套魔改；原脚本有 macOS 假设，且 `link:` 依赖跨机不可移植。

**影响**

- 已在「复制仓库到另一路径 + 无内置运行时」的模拟环境完整跑通：
  restore → relink → pnpm install → verify（`✓ vault matches the live profile`），
  且本地插件符号链接可解析（版本 0.1.0）。
- 未在真实 Linux 主机上跑过；差异点仅剩 DSH 安装方式与 npm 网络。

---

## 2026-12-07 — 会话指标改版：六项读数、去掉胶囊

**改了什么**

- `dsh-session-hud` 0.1.0 重做表面：不再用一个胶囊包住全部信息，
  改为六项独立「图标 + 数值」单元：本会话费用、缓存命中率、本轮解码速度、
  近 5 秒输出速度、首字延迟、上下文占用；组首加一条细竖线成组。
- 去掉点击展开的明细面板，口径改由每项的悬停提示说明。
- 新增实时「近 5 秒速度」：订阅流式 `partial` 的字符增量，按最近一步的字/token 比换算，
  无产出时显示 `–`；运行中该图标呼吸。
- 本轮速度缺计时时回退为全会话解码速度；无数据项统一显示 `–`，不隐藏以免跳动。

**为什么**

- 用户明确只需要这六项，且不希望被一个胶囊裹住、把信息藏进展开面板。
- 六项并排放在标题行，宽度约 315pt，仍给会话标题留出可见空间。

**影响**

- 仅改客户端渲染（`client.js`、locale、DETAIL）；bundle 版本、profile 依赖、宿主行不变。
- 验证：SSR 渲染测试通过（六项计数、数值、占位符、运行态脉冲、空数据返回 null）；
  实机截图确认在当前 1280pt 窗口中渲染正常。
  未验证：流式期间「近 5 秒」的实际数值精度（需要一次长输出观察）。

**回退**

- 插件页停用 `Session HUD`；或用 git 回到上一提交。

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
