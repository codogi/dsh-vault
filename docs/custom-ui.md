# 界面自定义登记表

DSH 的界面自定义有三种落点，恢复能力完全不同。**每次改界面前先判断属于哪一类**，
再决定要不要登记、怎么导出。

| 类型 | 落点 | 能否自动回放 | 记录方式 |
| --- | --- | --- | --- |
| **A. 配置型** | `profile/cordis.patch.yml`（主题、字号、聊天展开、侧栏偏好等） | ✅ 能，`restore.sh` 直接带走 | `export.sh` 自动捕获 |
| **B. 插件型** | 一个 npm 包（bundle）+ 它的 Config | ✅ 能，前提是版本兼容 | `inventory/plugins.md` + `meta.json` |
| **C. 客户端状态** | 浏览器 localStorage（Electron 的 `Local Storage/leveldb`） | ⚠️ 不能自动，需手动导出/导入 | 本文件登记 + `state/client-ui.json` |

判断方法：改完之后看 `bash scripts/export.sh --check`。
有 diff 就是 A/B；没有 diff 但界面确实变了，就是 C。

---

## 现有自定义登记

| 日期 | 自定义项 | 类型 | 落点 / 键 | 恢复方式 | 备注 |
| --- | --- | --- | --- | --- | --- |
| 2026-12-07 | 顶部任务指标 `dsh-session-hud` | B | 本地 bundle：`custom/plugins/dsh-session-hud/`，注册进 `conversation.session.header.utilities`（order 4）＋ header actions 紧凑单元 | `restore.sh` 自动 relink 本地插件 | 19 个指标、9 格拖拽编排抽屉、实时状态徽标、顺畅度信号塔、任务级统计；左侧改为 `N sa` / `N tasks` 并隐藏费用明细 |
| 2026-12-07 | better-sidebar 的 Git 面板展示 | B + C | 持久偏好 → patch entry `better-sidebar`；会话级状态 → localStorage `dsh-sidebar:v1:<sessionId>` | 持久偏好随 `restore.sh`；会话级状态不迁移 | 见下方「Git 面板的两层状态」 |
| 2026-12-07 | 深色主题 / 字号 16 / 代码 14 / 终端 15 | A | `ui-theme` | `restore.sh` | — |
| 2026-12-07 | 聊天详细展开 + 用量明细 | A | `ui-chat` | `restore.sh` | — |
| 2026-12-07 | 自建 DeepSeek baseURL + 默认模型 | A | `llm-deepseek`、`agent-default-model` | `restore.sh` + 单独配 key | — |
| 2026-12-07 | Claude / MiniMax provider | A | `llm-pi-ai` | `restore.sh` + 环境变量 | key 只记变量名 |
| 2026-11-25 | Claude 风格主题包（已停用） | B | `dsh-claude-style` + `ui-skin-claude-style` | `restore.sh` | 保留安装 |

### Git 面板的两层状态（better-sidebar）

`dsh-better-sidebar` 的 Git 相关能力分两层，**恢复策略不同**：

**① 持久偏好 → 会进 `cordis.patch.yml`**

Settings → Side card 里的开关（`editorGitGutter`、`tasksViewMode`、`customCss`、
`tabsEnabled` / `viewersEnabled`、`explorerExclude` 等）由 DSH 的 settings 服务写回 profile patch，
entry id 是 `better-sidebar`。这类改动 `export.sh` 能自动捕获，`restore.sh` 能原样带回。

> 当前快照里**没有** `better-sidebar` entry —— 说明这些偏好目前全是默认值
> （例如 `editorGitGutter` 默认开启）。

**② 会话级界面状态 → 只存在客户端**

Git 面板里当前停在「Git / 本轮文件」哪个页签、提交图的分支筛选、面板宽度等，
存在 localStorage 的 `dsh-sidebar:v1:<sessionId>` 里，**按会话独立记忆**。
这类状态：

- 不会进 `export.sh`；
- 换终端不会带走；
- 但也**不属于"配置"**——每个会话重新点一下即可，不影响功能；
- 升级 DSH 时可能因键名版本变化（`v1` → `v2`）而重置，属于正常现象。

**怎么判断自己改的是哪层？**

改完之后立刻执行：

```bash
bash scripts/export.sh --check
```

- 出现 `cordis.patch.yml` 的 diff → ① 类，`export.sh` 后提交即可；
- 没有任何 diff → ② 类会话状态，不需要记录（登记表里留一行说明就行）。

**已知的特殊情况**：`dsh-claude-style` 的停用标记同时写在 `cordis.patch.yml` 和
插件市场的 `.dsh-market/state.json` 里；恢复时以 patch 为准。

---

## C 类：导出 / 恢复客户端状态

### 导出

在 DSH 窗口里打开 DevTools（菜单 View → Toggle Developer Tools，或 `Cmd+Option+I`），
在 Console 执行：

```js
(() => {
  const keep = Object.fromEntries(
    Object.entries(localStorage).filter(([k]) =>
      k.startsWith('dsh') && !k.includes('session-') && !k.includes('draft'))
  )
  copy(JSON.stringify(keep, null, 2))
  return Object.keys(keep)
})()
```

把复制到的 JSON 存成 `state/client-ui.json`（本仓库）。

### 恢复

1. 先 `restore.sh` 恢复 A/B 类。
2. 打开 DSH，DevTools Console：

```js
(async () => {
  const snapshot = JSON.parse(await navigator.clipboard.readText()) // 或手动粘贴 state/client-ui.json 内容
  for (const [k, v] of Object.entries(snapshot)) {
    try { localStorage.setItem(k, v) } catch (e) { console.warn('skip', k, e) }
  }
  location.reload()
})()
```

> 注意：`localStorage` 按 Electron userData 目录隔离（`~/Library/Application Support/@deepseek-ai/dsh-desktop`）。
> 换机器时它不会被 `restore.sh` 带走，只能靠 `state/client-ui.json`。

### 从磁盘直接取证（不进 DSH 也能看）

```bash
strings ~/Library/Application\ Support/@deepseek-ai/dsh-desktop/Local\ Storage/leveldb/*.log \
  | grep -E '^(dsh|dshmarket|better-sidebar|cost-meter)' | sort -u
```

LevelDB 是追加写 + 压缩的，这个命令只能看到「近期写入的键」，适合确认某个键是否存在，
不适合当作可靠的备份手段。

---

## B 类：本地插件源码

界面以**本地 bundle** 形式存在（不是从 npm 安装）时：

1. 源码放 `custom/plugins/<包名>/`，自带 `package.json`、`cordis.patch.yml`、`client.js`、`index.js`；
2. 用 `plugin_manager` 的 `install_bundle` 指向该目录安装，profile 里会得到一条 `link:` 依赖；
3. 在 `inventory/plugins.md` 记录用途与版本；
4. `restore.sh` 会自动处理换机问题：它先复制快照，再调用
   `scripts/relink-local-plugins.mjs` 把 `link:` 重写成本机仓库路径，然后用非 frozen 的
   `pnpm install` 让 lockfile 跟上；
5. 修改 `client.js` 后客户端 HMR 会热更新；`export.sh` 不会记录插件源码（源码本来就在仓库里，
   直接 git diff 即可）。

当前的例子：`dsh-session-hud`（顶部会话遥测带）。

---

## 升级核对清单

DSH 升级后，按顺序检查：

1. `bash scripts/verify.sh` —— 插件 `engines.dsh` 是否还满足；
2. 打开 DSH，确认主题、字号、聊天展开、模型还在；
3. 打开 Settings → Side card（better-sidebar），逐项对照本表；
4. 若 C 类项丢失，用上面的恢复片段重新导入；
5. 有变化的，更新本表 + `docs/changelog.md`，再 `export.sh` 提交。
