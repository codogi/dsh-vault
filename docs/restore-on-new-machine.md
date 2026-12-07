# 换机器 / 新终端：完整恢复步骤

前提：本仓库记录的是 **DSH 0.2.2-rc.5** 的配置。DSH 大版本变化时，
先看 `inventory/plugins.md` 里每个插件的 `engines.dsh`。

---

## 0. 准备

- 目标机器已安装 **DeepSeek Harness Desktop**（版本尽量与 `meta.json` 的 `dshVersion` 一致）。
- 目标机器能访问 npm registry（或你的私有镜像）——`restore.sh` 要装插件。
- 本仓库已 clone 到本地任意位置（下称 `<vault>`）：
  `git clone https://github.com/codogi/dsh-vault.git`（私有仓库，需先登录 GitHub）。

## 1. 先让 DSH 生成默认 profile

首次启动 DSH，随便打开一次即退出（**完全退出**，macOS 用 `Cmd+Q`，不是关窗口）。
这会创建 `~/.dsh/profiles/desktop/` 及 `cordis.yml` 等基础文件。

## 2. 确认目标 profile

```bash
echo "$DSH_PROFILE_DIR"          # DSH 终端里才有；普通终端可能为空
ls ~/.dsh/profiles/              # 一般是 desktop
```

如果不是 `desktop`，恢复时用 `--profile-dir` 指定。

## 3. 恢复

```bash
bash <vault>/scripts/restore.sh --dry-run     # 先看会做什么
bash <vault>/scripts/restore.sh               # 真正执行
```

它会：

1. 备份目标 profile 现有文件到 `<profile>/.vault-backup/<时间戳>/`；
2. 复制 `profile/` 下 5 个文件；
3. 用 DSH 内置的 Node + pnpm 按 `pnpm-lock.yaml` 安装插件树。

如果目标是全新的空目录，加 `--create`。
如果只想拷文件、自己装依赖，加 `--no-install`。

## 4. 重新打开 DSH

- 确认插件都加载了（Settings → Plugins / 插件市场里能看到）。
- 重新登录账号。
- 配置凭据（见下一节）。
- 主题、字号、聊天展开方式应当与快照一致。

## 5. 凭据（本仓库不包含）

按 `inventory/settings.md` 里记录的变量名配置：

- `~/.dsh/.credentials.yaml` —— DSH 自己的凭据存储，从私密备份恢复或重新登录生成；
- `ANTHROPIC_API_KEY`、`MINIMAX_CN_API_KEY` —— 写进 shell 环境或 DSH 的凭据设置。

> 校验：`bash <vault>/scripts/verify.sh` 通过后，再发一条消息确认模型能正常调用。

## 6. 客户端 UI 状态（可选）

如果之前导出过 `state/client-ui.json`，按 [`custom-ui.md`](custom-ui.md) 里的片段导入。
这一步只影响面板布局、页签等"记忆型"状态，不影响配置本身。

## 7. 校验

```bash
bash <vault>/scripts/verify.sh
```

期望结尾：`✓ vault matches the live profile`。
若提示 drift，说明恢复后有人（或 DSH）改了 profile —— 先看 `git diff`，
确认是预期变化再 `export.sh`。

---

## 排错

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `profile directory not found` | 没先启动过 DSH | 先启动一次再退出，或加 `--create` |
| `not a DSH profile (no package.json)` | 目标目录不是 profile | 检查 `--profile-dir` |
| pnpm install 失败 | 网络 / registry 不可达 / Node 版本不符 | 用 `--no-install` 先拷文件，再在 profile 目录手动 `pnpm install` |
| 插件显示 missing | 安装没完成 | 在 profile 目录运行 `pnpm install`，重启 DSH；仍失败则看 `verify.sh` 第 3 节 |
| `dsh X does NOT satisfy >=…` | 插件与当前 DSH 不兼容 | 升级/降级插件版本，或回到记录中的 DSH 版本 |
| 设置回来了但界面没变 | 属于 C 类客户端状态 | 按 `docs/custom-ui.md` 导入 `state/client-ui.json` |
| 想回到恢复前的状态 | 需要旧 profile | 从 `<profile>/.vault-backup/<时间戳>/` 拷回，重启 |

## Windows 说明

`restore.sh` 依赖 bash；在 Windows 上用 Git Bash 执行，路径写 `~/.dsh/profiles/desktop`。
若内置 pnpm 检测失败，先 `--no-install` 拷文件，再在 PowerShell 里进 profile 目录执行
DSH 自带运行时的 `pnpm install`（`%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies`）。
