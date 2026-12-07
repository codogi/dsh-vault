# 插件清单

快照时间：2026-12-07 · DSH `0.2.2-rc.5` · profile `desktop`
机器读的版本在 [`plugins.json`](plugins.json)（由 `scripts/export.sh` 生成，含每个插件的解析版本与 `engines.dsh`）。

## 已启用

| 插件 | 版本 | `engines.dsh` | 来源 | 用途 / 备注 |
| --- | --- | --- | --- | --- |
| `@deepseek-ai/dsh-base` | 0.2.2-rc.5 | 随 DSH 安装 | 内置 | 核心 Host：agent、session、工具、沙箱等 |
| `@deepseek-ai/dsh-web-app` | 0.2.2-rc.5 | 随 DSH 安装 | 内置 | Web GUI 层：HTTP/WS、客户端模块、Settings、侧边栏等 |
| `dshmarket` | 1.80.0 | 未声明 | npm | 可视化插件市场；`^1.80.0`，实际版本由 lockfile 固定 |
| `dsh-ops` | 0.5.5 | `>=0.2.2-rc.1 <0.2.3-0` | npm | 原生文件工具与 PTC 工具（本会话里 `ops_*` 系列工具来自它） |
| `dsh-cost-meter` | 1.9.87 | `>=0.2.0-rc.1 <0.3.0-0` | npm | 会话/当日费用统计、模型价格目录、订阅额度与余额查询 |
| `dsh-better-sidebar` | 0.33.0 | `>=0.2.2-rc.3 <0.3.0` | npm | 右侧工作台：文件树、编辑器、Git、任务、侧边对话、底部终端 |
| `dsh-ui-zoom` | 0.4.5 | `>=0.1.0-rc.6` | npm | Ctrl+滚轮缩放页面（60–180%，记忆） |
| `dsh-session-hud` | 0.1.0 | 未声明 | 本地 `custom/plugins/`（`link:`） | 标题行任务指标带：19 个可选指标、任务级速度与累计无输出、可调滑窗、实时状态徽标（生成/思考/工具/无输出/重试）、顺畅度评分、拖拽编排抽屉、子任务汇总；并把左侧「费用明细 / 子智能体 / 后台任务」压缩成 SA / tasks |

## 已安装、已停用

| 插件 | 版本 | 状态 | 说明 |
| --- | --- | --- | --- |
| `dsh-claude-style` | 0.22.2 | 停用（`cordis.patch.yml` 中 `ui-skin-claude-style` 被 `disabled: true`） | Claude Code 风格主题包；保留安装以便随时切回 |

## 本地 bundle

`dsh-session-hud` 不是从 npm 安装的，而是本仓库里的源码目录：

- 源码：`custom/plugins/dsh-session-hud/`（`client.js` 为浏览器端，`index.js` 为空宿主半）；
- profile 里是 `link:` 依赖，指向本仓库的绝对路径——**换机器会失效**；
- `restore.sh` 在安装前会调用 `scripts/relink-local-plugins.mjs`，把 `link:` 重写成本机仓库里的路径，
  然后用非 frozen 的 `pnpm install` 更新 lockfile；
- 改完 `client.js` 后由客户端 HMR 热更新，下次导出时 `export.sh` 会记录源码改动（git diff 可见）。

## 版本策略

- `package.json` 里 `dshmarket`、`dsh-ops` 是 `^` 范围，其余是精确版本。
- 真正的确定性来自 `profile/pnpm-lock.yaml`：恢复时按 lockfile 安装，
  所以 `^` 不会悄悄漂移。
- 升级某个插件 = 改 `package.json` 版本 / 让插件市场升级 → 重新 `export.sh`（lockfile 会一起更新）。

## 安装时间线（来自插件市场日志，供追溯）

| 日期 | 插件 |
| --- | --- |
| 2026-11-24 | `dsh-cost-meter` 1.9.87 |
| 2026-11-25 | `dsh-claude-style` 0.22.2（后停用） |
| 2026-11-30 | `dsh-better-sidebar` 0.33.0 |
| 2026-11-30 | `dsh-ui-zoom` 0.4.5 |
| 更早 | `dshmarket`、`dsh-ops`（日志未覆盖） |

## 注意事项

- `dsh-better-sidebar` 同时提供插件扩展点（`registerTab` / `registerFileViewer` 等），
  后续如果做自定义页签，源码与安装步骤要记到 `docs/custom-ui.md`。
- `dsh-ops` 要求 Node `^22.19 || >=24`，当前内置运行时是 Node 24.21.0，满足。
- 所有第三方插件都要求 DSH `<0.3.0`，所以 0.2.2-rc.x 内的升级基本安全；
  升到 0.3 之前必须逐个核对。
