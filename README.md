# dsh-vault — 我的 DeepSeek Harness 配置与魔改备份

把我在 DSH 里做过的所有自定义——装过的插件、改过的设置、写的界面魔改、模型接入——
变成可版本化、可回放、可迁移的文件。目标只有一个：

> **换一台机器（例如 Linux 终端），几条命令就能把我的 DSH 恢复成一模一样。**

- 远端（公开）：<https://github.com/codogi/dsh-vault>
- 记录时的版本：DeepSeek Harness **0.2.2-rc.5**，profile `desktop`
- 机器读的事实：[`meta.json`](meta.json)；人读的清单：[`inventory/plugins.md`](inventory/plugins.md)

---

## TL;DR（Linux 新终端）

```bash
# 1) 先安装 DSH 0.2.2-rc.5，启动一次（生成 ~/.dsh/profiles/desktop），然后完全退出
# 2) 拉取本仓库
git clone https://github.com/codogi/dsh-vault.git ~/dsh-vault
cd ~/dsh-vault
# 3) 预演，再真正恢复：备份旧 profile → 复制快照 → 重链本地魔改插件 → 安装插件
bash scripts/restore.sh --dry-run
bash scripts/restore.sh --create
# 4) 重新打开 DSH，登录账号、配置 API key（凭据不在仓库里）
# 5) 校验，期望最后一行是 ✓ vault matches the live profile
bash scripts/verify.sh
```

细节和排错见下面的第 2 节与第 8 节。

---

## 1. 这个仓库里有什么

| 内容 | 位置 | 说明 |
| --- | --- | --- |
| profile 快照 | `profile/` | 能完整回放一个 DSH profile 的 5 个文件 |
| 插件与版本 | `meta.json`、`inventory/plugins.md` | 8 个 bundle + 1 个停用包，含 `engines.dsh` 兼容范围 |
| 我的界面魔改 | `custom/plugins/dsh-session-hud/` | 顶部六项会话指标（费用/缓存/本轮速度/近5秒速度/首字/上下文），本地 bundle |
| 配置含义 | `inventory/settings.md` | `cordis.patch.yml` 每个配置块在改什么 |
| 变更历史 | `docs/changelog.md` | 每次改动的时间线 |
| 恢复/同步脚本 | `scripts/` | `export.sh` / `restore.sh` / `verify.sh` |
| agent 约定 | `AGENTS.md` | 以后继续魔改时，agent 收尾要同步这里的规则 |

`profile/` 里是：`package.json`（bundle 与插件版本）、`pnpm-lock.yaml`（精确锁定）、
`pnpm-workspace.yaml`、`cordis.yml`、`cordis.patch.yml`（主题/字号/模型/行为等全部覆盖项）。

## 2. 在 Linux 新机器上恢复（照着做）

### 2.0 前提

| 需要 | 说明 |
| --- | --- |
| DSH 0.2.2-rc.5 | 版本尽量一致；至少满足 `inventory/plugins.md` 里每个插件的 `engines.dsh` |
| git | 拉取本仓库 |
| 能访问 npm registry | 恢复时要装插件；内网可先在 `~/.npmrc` 配镜像 |
| bash | Linux 自带即可（脚本不依赖 macOS 命令） |
| Node / pnpm | 通常不用管：DSH 自带运行时；若没有内置运行时，脚本回退到 PATH 里的 `node`/`pnpm` |

### 2.1 先让 DSH 生成一个空 profile

安装 DSH 后**启动一次再完全退出**（不是最小化），确认真实存在：

```bash
ls -la ~/.dsh/profiles/
# 预期看到 desktop/（或者你实际用的 profile 名）
```

> 不同安装方式（Desktop / `dsh` CLI）的 profile 名可能不是 `desktop`。
> 后面所有命令都可以加 `--profile-dir ~/.dsh/profiles/<你的 profile>` 指定。

### 2.2 克隆仓库

```bash
git clone https://github.com/codogi/dsh-vault.git ~/dsh-vault
cd ~/dsh-vault
```

仓库是公开的，直接 clone 即可；也可以先 fork 一份改成自己的。

### 2.3 预演，再恢复

```bash
bash scripts/restore.sh --dry-run     # 只打印计划，不动任何文件
bash scripts/restore.sh --create      # 真正执行
```

它会依次：

1. 把目标 profile 里的旧文件备份到 `~/.dsh/profiles/<profile>/.vault-backup/<时间戳>/`；
2. 复制 `profile/` 下 5 个文件；
3. 把本地魔改插件 `custom/plugins/dsh-session-hud` 重新 `link` 到这台机器的路径
   （换机器后原来的绝对路径会失效，脚本会改写）；
4. 用 DSH 内置运行时（或 PATH 里的）pnpm 安装插件树；有本地 link 时不会再强制 frozen lockfile。

看到 `✓ plugins installed` 即成功。

### 2.4 重新打开 DSH，补凭据

**凭据不在仓库里**，必须单独配。按 `inventory/settings.md` 里的记录：

| 用途 | 需要配置的位置 |
| --- | --- |
| DeepSeek（自建 baseURL `https://www.26j.cn/v1`） | DSH 设置里的 API key，或 `~/.dsh/.credentials.yaml` |
| Claude（provider `anthropic`） | 环境变量 `ANTHROPIC_API_KEY` |
| MiniMax（provider `minimax-cn`） | 环境变量 `MINIMAX_CN_API_KEY` |

登录账号、确认主题/字号/聊天展开方式与旧机器一致。

### 2.5 校验

```bash
bash scripts/verify.sh
```

期望结尾：`✓ vault matches the live profile`。
若提示 drift（文件与快照不一致），先 `git diff` 看是不是自己刚改的；是的话执行
`bash scripts/export.sh` 再提交。

### 2.6 可选：恢复客户端界面状态

面板页签、布局这类 localStorage 状态不会随 `restore.sh` 迁移。
之前导出过 `state/client-ui.json` 的话，按 [`docs/custom-ui.md`](docs/custom-ui.md) 里的片段导入。

## 3. 我做过的魔改，在 Linux 上会怎样

| 魔改 | 恢复方式 | 说明 |
| --- | --- | --- |
| 插件（market / ops / cost-meter / better-sidebar / ui-zoom） | `restore.sh` 按 lockfile 安装 | 版本与 macOS 上完全一致 |
| 停用 Claude 主题包 | `cordis.patch.yml` 里的 `disabled: true` | 会自动带上 |
| 主题、字号、聊天展开、模型接入 | `cordis.patch.yml` | 自动带上 |
| 本地 bundle `dsh-session-hud`（19 项指标可编排（9 个展示位）、任务级统计（速度/无输出）、实时状态徽标、顺畅度信号塔、子任务汇总、标题行 sa/tasks） | `restore.sh` 自动 relink | 源码在本仓库，改完热更新 |
| 客户端 localStorage 状态 | 不自动 | 需要 `state/client-ui.json`（可选） |
| 会话/工作区列表 | 不迁移 | 属于本机数据，不是配置 |

## 4. 两台机器怎么保持同步

任何一台机器上改完配置（装插件、调设置、改魔改插件源码），都走同一套收尾：

```bash
cd ~/dsh-vault
bash scripts/export.sh        # 抓取当前 profile（改的是插件源码时也会进 git diff）
git diff                      # 确认只有预期改动；发现密钥立刻回滚
bash scripts/verify.sh        # 应为 ✓
git add -A && git commit -m "说明这次改了什么"
git push
```

在另一台机器开工前先 `git pull`，避免两台机器各自覆盖。

> **顺序很重要**：先 `pull` → 再改 → 再 `export` → 再 `push`。
> 如果 `export.sh` 报凭据命中，说明有 key 被写进了配置，先清理再导出。

## 5. 仓库结构

```text
dsh-vault/
├── profile/                     # 可回放的 profile 定义（唯一真源）
├── meta.json                    # DSH 版本、bundle、每个插件的解析版本与 engines.dsh
├── inventory/
│   ├── plugins.md / plugins.json
│   └── settings.md              # 每个配置块的含义
├── custom/
│   ├── plugins/dsh-session-hud/ # 本地魔改插件源码（六项会话指标）
│   └── profile/                 # 手工覆盖（一般用不到）
├── docs/
│   ├── custom-ui.md             # 界面自定义登记表 + 客户端状态导出方法
│   ├── changelog.md             # 变更时间线
│   └── restore-on-new-machine.md
├── scripts/
│   ├── export.sh                # 快照 → 仓库
│   ├── restore.sh               # 仓库 → profile
│   ├── verify.sh                # 漂移 / 版本 / 兼容性 / 凭据扫描
│   ├── relink-local-plugins.mjs # 换机后重写本地插件 link 路径
│   └── apply-custom.sh          # custom/profile 覆盖落盘
├── state/                       # 可选：客户端 UI 状态快照
└── AGENTS.md                    # 以后继续同步的协作约定
```

## 6. 安全边界

- 只记录「**怎么配置**」，不记录「**密钥是什么**」。
- 永不入库：`~/.dsh/.credentials.yaml`、API key、Cookie、OAuth token、私钥。
- `export.sh` 会扫描凭据特征（`sk-…`、`ghp_…`、私钥头等），命中即中止。
- 仓库是**公开**的：任何人都能看到这份配置（不含凭据）。你自己 fork 后往里写配置时，同样别把 key 写进去。

## 7. DSH 升级时

1. 升级前 `bash scripts/verify.sh`，确认是干净的。
2. 升级后 `verify.sh` 会用 `meta.json` 对比版本，并逐个检查插件的 `engines.dsh`。
3. 不兼容的插件：升级它并重新 `export.sh`，或回退到记录的版本，在 `docs/changelog.md` 记一笔。
4. 三个第三方插件都要求 `<0.3.0`；`dsh-ops` 更严格（`<0.2.3-0`）。跨到 0.3 之前必须逐个核对。

## 8. Linux 排错

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `profile directory not found` | 没先启动过 DSH | 启动一次再退出，或用 `--create` 新建 |
| `does not look like a DSH profile` | 目标目录不是 profile | 用 `--profile-dir` 指到 `~/.dsh/profiles/<name>` |
| pnpm install 失败 | 网络 / 镜像 / pnpm 版本 | 设好 `~/.npmrc` 镜像；或先 `--no-install` 拷文件，再在 profile 目录手动 `pnpm install` |
| 插件显示 missing | 安装未完成 | 在 profile 目录跑 `pnpm install`，重启 DSH，再 `verify.sh` |
| `dsh X does NOT satisfy …` | 插件与 DSH 版本不兼容 | 升级/固定插件版本，或回到 0.2.2-rc.5 |
| 顶部指标没出现 | client 模块没加载 | 刷新页面（`Ctrl+R`）；仍不行看插件页里是否启用 |
| 费用显示 `–` | `dsh-cost-meter` 未装或还没发生调用 | 确认插件启用；调用一次模型后出现 |
| `verify.sh` 提示无法检测 DSH 版本 | 没有内置运行时 | 用 `DSH_VERSION=0.2.2-rc.5 bash scripts/verify.sh` 显式指定 |

## 9. 环境变量与脚本参数

| 变量 / 参数 | 默认 | 说明 |
| --- | --- | --- |
| `DSH_HOME` | `~/.dsh` | DSH 用户目录 |
| `DSH_PROFILE` | `desktop` | profile 名 |
| `DSH_PROFILE_DIR` | `$DSH_HOME/profiles/$DSH_PROFILE` | 直接指定 profile 目录（优先） |
| `DSH_VERSION` | 自动检测 | 覆盖版本检测结果 |
| `restore.sh --profile-dir X` | 见上 | 恢复到指定 profile |
| `restore.sh --create` | 关 | 目标目录不存在时创建 |
| `restore.sh --dry-run` | 关 | 只打印计划 |
| `restore.sh --no-install` | 关 | 只拷文件，不装插件 |
| `restore.sh --relaxed` | 关 | 忽略 lockfile（仅在它确实不同步时用） |
| `export.sh --check` | 关 | 不写入，只检查仓库与现场是否一致（有漂移退出码 3） |

所有脚本都支持 `--help`。更完整的换机说明（含 Windows）见
[`docs/restore-on-new-machine.md`](docs/restore-on-new-machine.md)。

## 10. 给想复用这套做法的人

这个仓库是一个人真实在用的配置，不是通用模板。直接 `restore.sh` 会得到**我的**模型网关、
主题、插件组合和本地魔改，所以更推荐「拿方法和脚本，换成自己的值」：

1. **模型接入**：`profile/cordis.patch.yml` 里的 `baseURL` 是我用的第三方中转
   （`https://www.26j.cn/v1`），不保证对你可用、也不代表推荐；换成你自己的地址。
   `provider` / 模型 id / 上下文窗口同理。
2. **凭据**：仓库里没有任何 key；你的 DSH 账号、API key 需要自己配。
3. **本地魔改插件**：`custom/plugins/dsh-session-hud` 可以直接用，
   口径说明在它的 `docs/DETAIL.md`；想改就改 `client.js`，热更新生效。
4. **脚本**：`scripts/` 只依赖 profile 的文件布局（`package.json` + `cordis.patch.yml` + lockfile），
   与具体插件无关，可以整体搬到你的 dotfiles 仓库。
5. **版本**：插件版本锁在 `pnpm-lock.yaml`；想升级就在自己机器上 `export.sh` 后提交。

如果你也维护类似的仓库，欢迎参考 `AGENTS.md` 的收尾约定：
改完 → `export.sh` → 更新清单/变更日志 → `verify.sh` → 提交。

## 11. License

[MIT](LICENSE) © 2026 pengyuanak

脚本、文档与 `custom/plugins/dsh-session-hud` 的源码适用 MIT。
配置里引用的第三方插件各自遵循其许可证（见 `inventory/plugins.md`）。

