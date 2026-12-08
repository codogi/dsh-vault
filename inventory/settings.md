# 配置项清单（`cordis.patch.yml`）

`profile/cordis.patch.yml` 是用户层的 patch：它在所有 bundle 之后应用，
Settings 面板里改的东西最终也写回这里。下面是当前快照里每个配置块的实际值与含义。

> 改配置的两种途径：① Settings 面板（自动写回 patch）；② 直接编辑 `cordis.patch.yml`。
> 两种都要在改完后 `bash scripts/export.sh`，再更新本文件。

---

## 1. `ui-chat` — 聊天呈现

| 键 | 值 | 含义 |
| --- | --- | --- |
| `transcriptView` | `verbose` | 对话记录展开为详细模式：工具调用、思考过程都默认可见，而不是折叠成一行 |
| `performanceUsage` | `detailed` | 性能/用量信息显示得更细 |

## 2. `ui-settings` — 设置入口

| 键 | 值 | 含义 |
| --- | --- | --- |
| `enabled` | `true` | 保留 Settings 入口 |

## 3. `ui-settings-account` — 账号引导与用量

| 键 | 值 | 含义 |
| --- | --- | --- |
| `version` / `step` | `1` / `done` | 账号引导流程已完成，不再弹新手引导 |
| `usage` | `detailed` | 账号用量按明细展示 |
| `developerTools` | `true` | 打开开发者工具相关入口 |
| `purpose` | `null` | 未选择使用目的 |
| `process` | `standard` | 标准流程 |
| `completion` | `api-key` | 以 API key 方式完成接入 |

## 4. `ui-theme` — 主题与字号

| 键 | 值 | 含义 |
| --- | --- | --- |
| `preference` | `dark` | 深色主题 |
| `fontSize` | `11` | 正文字号 |
| `codeFontSize` | `10` | 代码字号 |
| `terminalFontSize` | `10` | 终端字号 |

## 5. `llm-deepseek` — DeepSeek 接入

| 键 | 值 |
| --- | --- |
| `baseURL` | `https://www.26j.cn/v1`（自建/中转网关，替换官方地址） |
| `models[0].id` / `name` | `deepseek-v4.1-flash-1017` |
| `inputModalities` | `text`, `image` |

> **密钥不在这里。** API key 存在 `~/.dsh/.credentials.yaml` 或环境变量里，
> 属于「凭据」，永远不进入本仓库。新机器上需要单独配置。

## 6. `agent-default-model` — 默认模型

| 键 | 值 |
| --- | --- |
| `provider` | `deepseek-official` |
| `model` | `deepseek-v4.1-flash-1017` |

## 7. `ui-skin-claude-style` — Claude 风格主题包

patch 里有两段针对同一 entry 的记录：

1. `sodium: on` —— 主题包自己的参数；
2. `disabled: true`，注释 `# dsh-market` —— 插件市场写入的停用标记。

净效果：`dsh-claude-style@0.22.2` 保持安装但**不启用**。想切回就删掉 `disabled` 那段并重启。

## 8. `llm-pi-ai` — 第三方模型 provider

### `anthropic`
| 键 | 值 |
| --- | --- |
| `baseURL` | `https://www.26j.cn` |
| `models` | `claude-opus-5-5` |
| `apiKeyEnv` | `ANTHROPIC_API_KEY`（只记录变量名，不记录值） |

### `minimax-cn`
| 键 | 值 |
| --- | --- |
| `apiKeyEnv` | `MINIMAX_CN_API_KEY` |
| `cacheRetention` | `none` |
| `models[0]` | `MiniMax-M4`，上下文 1,000,000，最大输出 262,144，支持 text + image |
| `reasoningEfforts` | `low` / `medium` / `high` / `xhigh` / `max` |
| `compat.forceAdaptiveThinking` | `true` |
| `compat.allowEmptySignature` | `true` |

---

## 不在这个文件里的设置

以下内容**不会**出现在 `cordis.patch.yml`，恢复时要单独处理：

1. **凭据** — `~/.dsh/.credentials.yaml`、环境变量（`ANTHROPIC_API_KEY` 等）。
2. **插件自己的偏好与会话状态** — `dsh-better-sidebar` 的 `editorGitGutter`、`tasksViewMode`、
   `customCss`、`tabsEnabled` / `viewersEnabled` 等属于插件 Config：
   通过 Settings → Side card 修改时会以 `id: better-sidebar` 写入本文件（当前快照里没有这个 entry，
   说明偏好都是默认值）；而 Git 面板当前页签、提交图筛选等是 localStorage 里的
   `dsh-sidebar:v1:<sessionId>`，按会话记忆，不跨终端。
   详见 [`../docs/custom-ui.md`](../docs/custom-ui.md)。
3. **会话级 UI 状态** — 右侧栏宽度、每个会话的页签、缩放比例等，属于会话/客户端记忆，
   不跨终端迁移。
4. **工作区列表** — `~/.dsh/storages/workspace.json` 记录的是本机路径与历史会话，
   不是配置，不迁移。
