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
| 2026-12-07 | Git 展示方式（具体项待确认） | ? | ? | 待补充 | 见下方「待确认」 |
| 2026-12-07 | 深色主题 / 字号 14 / 代码 13 / 终端 13 | A | `ui-theme` | `restore.sh` | — |
| 2026-12-07 | 聊天详细展开 + 用量明细 | A | `ui-chat` | `restore.sh` | — |
| 2026-12-07 | 自建 DeepSeek baseURL + 默认模型 | A | `llm-deepseek`、`agent-default-model` | `restore.sh` + 单独配 key | — |
| 2026-12-07 | Claude / MiniMax provider | A | `llm-pi-ai` | `restore.sh` + 环境变量 | key 只记变量名 |
| 2026-11-25 | Claude 风格主题包（已停用） | B | `dsh-claude-style` + `ui-skin-claude-style` | `restore.sh` | 保留安装 |

### 待确认

> **「改动 git 的展示方式」** —— 需要确认具体是：
> - `dsh-better-sidebar` 的 Git 面板设置（提交图 / 变更分组 / 编辑器 git gutter），还是
> - DSH 原生「工作区变更」面板，还是
> - git CLI 的全局配置（`~/.gitconfig`、分页器、别名）。
>
> 确认后把落点和恢复方式补进上表；如果是 C 类，用下面的片段导出。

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

## B 类：本地插件源码（未来会用到）

如果以后做的界面是以**本地插件**形式存在（而不是从 npm 安装）：

1. 源码放 `custom/plugins/<包名>/`，自带 `package.json`、`cordis.patch.yml`、`lib/`；
2. 在 `inventory/plugins.md` 记录包名、版本、`engines.dsh`、以及安装命令；
3. 新机器恢复时，`restore.sh` 只能恢复 npm 依赖；本地包需要手动：

   ```bash
   # 把 custom/plugins/<包名> 拷到 profile 目录下，然后用 pnpm 链接
   cd ~/.dsh/profiles/desktop
   pnpm add file:./custom-plugins/<包名>
   ```

4. 这条流程目前没有脚本化（`restore.sh` 不猜本地路径）。真出现本地插件时，
   在 `docs/changelog.md` 里写清安装步骤，必要时再补一个 `scripts/link-local-plugins.sh`。

---

## 升级核对清单

DSH 升级后，按顺序检查：

1. `bash scripts/verify.sh` —— 插件 `engines.dsh` 是否还满足；
2. 打开 DSH，确认主题、字号、聊天展开、模型还在；
3. 打开 Settings → Side card（better-sidebar），逐项对照本表；
4. 若 C 类项丢失，用上面的恢复片段重新导入；
5. 有变化的，更新本表 + `docs/changelog.md`，再 `export.sh` 提交。
