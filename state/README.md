# state/ —— 客户端 UI 状态快照

这里放**不进 profile 配置**、但丢失后界面会变样的东西，主要是 Electron localStorage 里的
非会话级键（右侧栏布局偏好、面板页签、插件自己的客户端开关等）。

## 文件

| 文件 | 内容 |
| --- | --- |
| `client-ui.json` | 按 `docs/custom-ui.md` 里的片段导出的 `localStorage` 键值（自动排除 `session-` / `draft` 键） |

## 约定

- 导出/恢复方法见 [`../docs/custom-ui.md`](../docs/custom-ui.md)。
- 这些文件**可以入库**：它们只包含界面偏好。导出后仍建议扫一眼有没有 token 之类的残留。
- 会话级状态（每个会话的页签、草稿、滚动位置）不导出，也不该跨终端同步。
- 换机器恢复顺序：`restore.sh` → 重开 DSH → 导入 `client-ui.json` → 刷新页面。
