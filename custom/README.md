# custom/ —— 标准快照装不下的手工覆盖

`profile/` 只保存 5 个「可回放」文件。如果你在 profile 目录里放了别的东西
（额外的本地文件、手工补丁），放在这里，由 `scripts/apply-custom.sh` 落盘。

## 用法

```bash
# custom/profile/ 下的路径 = 相对 profile 目录的路径
mkdir -p custom/profile/some-subdir
cp ~/.dsh/profiles/desktop/some-subdir/file.js custom/profile/some-subdir/file.js

bash scripts/apply-custom.sh --dry-run   # 先看会覆盖什么
bash scripts/apply-custom.sh             # 执行（旧文件会备份到 .vault-backup/）
```

## 什么时候用 / 不用

**用**：
- profile 目录里出现了 `profile/` 不覆盖的额外文件，且你希望换机器也带上；
- 需要给某个插件塞一个本地配置文件。

**不用**：
- 主题、字号、模型、插件启停 → 这些本来就在 `cordis.patch.yml`，`profile/` 已经覆盖，
  在这里再放一份只会产生两份真源。
- 修改 `node_modules/<插件>/...` 里的代码 → 下次 `pnpm install` 会被覆盖，
  升级也会丢。正确做法是做成插件（见 `docs/custom-ui.md` 的 B 类），
  或者接受"每次升级后重新打补丁"并在 `docs/changelog.md` 里记录补丁内容。

## 本地插件源码

如果以后真的做了本地插件（不是从 npm 安装的 bundle）：

- 源码放 `custom/plugins/<包名>/`；
- 在 `inventory/plugins.md` 记录安装命令；
- `restore.sh` 不会自动链接本地包，需要手动 `pnpm add file:...`。
  细节见 `docs/custom-ui.md` 的「B 类：本地插件源码」。
