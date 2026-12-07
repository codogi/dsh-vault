window.__ModuleLoader__.load({
  id: 'dsh-session-hud',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    const React = require('react')
    const h = React.createElement
    const { useMemo, useState, useRef, useEffect } = React

    const name = 'dsh-session-hud'
    const inject = ['slots', 'locale']
    const NS = 'dsh-session-hud'
    const STYLE_ID = 'dsh-session-hud/styles'
    const SLOT = 'conversation.session.header.utilities'
    const ACTIONS_SLOT = 'conversation.session.header.actions'
    let jobsClient = null
    const MAX_TREE = 64
    const SLOT_COUNT = 6
    const LAYOUT_KEY = 'dsh-session-hud:layout'
    const CURRENCY_KEY = 'dsh-session-hud:currency'
    const DEFAULT_LAYOUT = ['cost', 'cache', 'turn', 'live', 'ttft', 'context']
    const DEFAULT_CURRENCY = { symbol: '¥', rate: 6.6706, decimals: 2 }

    // ── copy ────────────────────────────────────────────────────────────────
    const zh = {
      label: '会话指标',
      'compact.subagents': '{count} 个子智能体',
      'compact.tasks': '{count} 个后台任务',
      'compact.tasksLive': '{count} 个运行中（共 {total} 个后台任务）',
      'compact.sa': 'SA',
      'compact.tasksUnit': 'tasks',
      'layout.title': '指标编排',
      'layout.reset': '恢复默认',
      'layout.available': '可选指标',
      'layout.slots': '展示位',
      'layout.foot': '拖动排序 · 拖到下方移除 · 点击卡片填入空位',
      'layout.empty': '空位',
      'layout.emptySlot': '拖入指标',
      'layout.hint': '拖动指标卡片排序；把下方指标拖进空位或已有位置即可替换/交换；拖回下方移除。',
      'layout.open': '指标编排',
      'cost.label': '任务费用',
      'cost.desc': '当前会话 + 子任务的总费用，按 cost-meter 的货币与汇率换算',
      'cache.label': '缓存命中',
      'cache.desc': '缓存读取 ÷（未缓存输入 + 缓存读 + 缓存写），含子任务',
      'turn.label': '本轮速度',
      'turn.desc': '最近一个已完成步骤的输出速度；无计时时回退为全会话解码速度',
      'live.label': '近 5 秒速度',
      'live.desc': '滑动 5 秒平均输出速度，含子任务增量；无输出时显示 0 t/s',
      'ttft.label': '首字延迟',
      'ttft.desc': '当前会话平均首字延迟（ttftMs / ttftSteps）',
      'context.label': '上下文占用',
      'context.desc': '下次请求占上下文窗口的百分比，带微型进度条',
      'tokens.label': 'Token 总量',
      'tokens.desc': '输入 + 输出 + 缓存读写的 token 总量，含子任务',
      'turns.label': '轮次/步数',
      'turns.desc': '本会话已完成的轮数与步骤数',
      'llm.label': '模型耗时',
      'llm.desc': '本会话模型调用的累计墙钟时间',
      'tool.label': '工具耗时',
      'tool.desc': '本会话工具调用的累计墙钟时间',
      'calls.label': '工具调用',
      'calls.desc': '已加载对话窗口里的工具调用数；悬停看失败数',
      'subagents.label': '子任务',
      'subagents.desc': '当前任务树里的子智能体/子任务数；悬停看运行中数量',
      'contextTokens.label': '上下文用量',
      'contextTokens.desc': '已用 / 窗口的绝对 token 数（如 68k/128k）',
      'model.label': '模型',
      'model.desc': '最近一次请求使用的模型 id',
      'none': '暂无数据',
      unit: 't/s',
      detailCalls: '调用 {total} · 失败 {failed}',
      detailChildren: '{total} 个子任务，{running} 个运行中',
      detailTokens: '输入 {input} · 输出 {output} · 缓存 {cache}',
      detailContext: '已用 {used} / 窗口 {window}',
    }
    const en = {
      label: 'Session metrics',
      'compact.subagents': '{count} subagents',
      'compact.tasks': '{count} background tasks',
      'compact.tasksLive': '{count} running ({total} background tasks)',
      'compact.sa': 'SA',
      'compact.tasksUnit': 'tasks',
      'layout.title': 'Arrangement',
      'layout.reset': 'Reset',
      'layout.available': 'Available metrics',
      'layout.slots': 'Slots',
      'layout.foot': 'Drag to reorder · drop below to remove · click a card to fill an empty slot',
      'layout.empty': 'empty',
      'layout.emptySlot': 'drop a metric here',
      'layout.hint': 'Drag cards to reorder; drag a metric below into a slot to replace or swap; drag back down to remove.',
      'layout.open': 'Arrange metrics',
      'cost.label': 'Task cost',
      'cost.desc': 'Session + subagents, converted with the cost-meter currency and rate',
      'cache.label': 'Cache hit',
      'cache.desc': 'cache read / prompt input, subagents included',
      'turn.label': 'Last turn speed',
      'turn.desc': 'Decode speed of the last settled step; falls back to the session rate',
      'live.label': 'Live 5s speed',
      'live.desc': 'Sliding 5s average including subagent deltas; 0 t/s when idle',
      'ttft.label': 'First token',
      'ttft.desc': 'Average first-token latency of this session',
      'context.label': 'Context',
      'context.desc': 'Share of the context window the next request would use',
      'tokens.label': 'Tokens',
      'tokens.desc': 'Input + output + cache tokens, subagents included',
      'turns.label': 'Turns/steps',
      'turns.desc': 'Closed turns and steps of this session',
      'llm.label': 'Model time',
      'llm.desc': 'Accumulated model wall time of this session',
      'tool.label': 'Tool time',
      'tool.desc': 'Accumulated tool wall time of this session',
      'calls.label': 'Tool calls',
      'calls.desc': 'Calls in the loaded window; hover for failures',
      'subagents.label': 'Subtasks',
      'subagents.desc': 'Subagents in this task tree; hover for the running count',
      'contextTokens.label': 'Context tokens',
      'contextTokens.desc': 'Used / window in absolute tokens',
      'model.label': 'Model',
      'model.desc': 'Model id of the latest request',
      'none': 'No data',
      unit: 't/s',
      detailCalls: '{total} calls · {failed} failed',
      detailChildren: '{total} subagents, {running} running',
      detailTokens: 'in {input} · out {output} · cache {cache}',
      detailContext: '{used} used / {window} window',
    }

    let translate = (key) => key
    const t = (key) => translate(key)
    const fill = (key, vars) => {
      let text = t(key)
      for (const [name, value] of Object.entries(vars)) text = text.split('{' + name + '}').join(String(value))
      return text
    }

    // ── formatting ──────────────────────────────────────────────────────────
    function compact(n) {
      if (!Number.isFinite(n) || n <= 0) return '0'
      if (n < 1000) return String(Math.round(n))
      if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
      if (n < 1000000) return Math.round(n / 1000) + 'k'
      return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M'
    }

    function duration(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return '0s'
      const s = ms / 1000
      if (s < 10) return (Math.round(s * 10) / 10) + 's'
      if (s < 60) return Math.round(s) + 's'
      const whole = Math.round(s)
      const m = Math.floor(whole / 60)
      const rest = whole % 60
      if (m < 60) return rest === 0 ? m + 'm' : m + 'm' + String(rest).padStart(2, '0') + 's'
      return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0') + 'm'
    }

    function amount(value, format) {
      if (!Number.isFinite(value) || value <= 0) return '0'
      const converted = value * (Number.isFinite(format.rate) ? format.rate : 1)
      if (converted >= 100) return converted.toFixed(0)
      if (converted >= 1) return converted.toFixed(2)
      if (converted >= 0.01) return converted.toFixed(3)
      return converted.toFixed(4)
    }

    function outputTokensOf(usage) {
      if (typeof usage !== 'object' || usage === null) return null
      const value = usage.outputTokens
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
    }

    function textLengthOf(blocks) {
      if (!Array.isArray(blocks)) return 0
      let total = 0
      for (const block of blocks) {
        if (block && typeof block.text === 'string') total += block.text.length
      }
      return total
    }

    function useOptional(useProjection, key) {
      try {
        return useProjection(key)
      } catch {
        return undefined
      }
    }

    const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

    // ── currency ────────────────────────────────────────────────────────────
    function storedCurrency() {
      try {
        const raw = window.localStorage.getItem(CURRENCY_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed.symbol === 'string' && Number(parsed.rate) > 0) {
          return { symbol: parsed.symbol, rate: Number(parsed.rate), decimals: Number(parsed.decimals) || 2 }
        }
      } catch { /* ignore malformed overrides */ }
      return null
    }

    let currency = storedCurrency() || DEFAULT_CURRENCY
    const currencyListeners = new Set()

    function setCurrency(next) {
      currency = next
      for (const listener of currencyListeners) listener()
    }

    function useCurrency() {
      const [, force] = useState(0)
      useEffect(() => {
        const listener = () => force((value) => value + 1)
        currencyListeners.add(listener)
        return () => { currencyListeners.delete(listener) }
      }, [])
      return currency
    }

    // ── task tree ───────────────────────────────────────────────────────────
    function taskTree(byId, rootId, rootCatalog) {
      const ids = []
      const seen = new Set()
      const queue = [rootId]
      const first = Array.isArray(rootCatalog) ? rootCatalog : null

      while (queue.length > 0 && ids.length < MAX_TREE) {
        const id = queue.shift()
        if (seen.has(id)) continue
        seen.add(id)
        ids.push(id)

        const row = byId ? byId[id] : undefined
        const catalog = id === rootId && first
          ? first
          : (row && row.projectionValues ? row.projectionValues.subagentCatalog : undefined)
        if (!Array.isArray(catalog)) continue
        for (const child of catalog) {
          if (child && typeof child.id === 'string' && !seen.has(child.id)) queue.push(child.id)
        }
      }
      return ids
    }

    function aggregateChildren(byId, ids) {
      let cost = 0
      let input = 0
      let cacheRead = 0
      let cacheWrite = 0
      let output = 0
      let running = 0

      for (let index = 1; index < ids.length; index += 1) {
        const row = byId ? byId[ids[index]] : undefined
        if (!row) continue
        if (row.running === true) running += 1
        const values = row.projectionValues || {}
        const usage = values.tokenUsage
        if (usage) {
          input += num(usage.uncachedInputTokens)
          cacheRead += num(usage.cacheReadTokens)
          cacheWrite += num(usage.cacheWriteTokens)
          output += num(usage.outputTokens)
        }
        const spend = values.costUsage
        if (spend) cost += num(spend.cost)
      }
      return { cost, input, cacheRead, cacheWrite, output, running }
    }

    function lastStep(nodes) {
      for (let index = nodes.length - 1; index >= 0; index -= 1) {
        const node = nodes[index]
        if (node.kind !== 'assistant') continue
        const timing = node.timing
        const tokens = outputTokensOf(node.usage)
        const chars = textLengthOf(node.blocks)
        if (timing && timing.firstTokenTime !== null && timing.completedTime > timing.firstTokenTime && tokens !== null) {
          const decodeMs = timing.completedTime - timing.firstTokenTime
          return {
            speed: decodeMs > 0 ? tokens / (decodeMs / 1000) : null,
            charsPerToken: tokens > 0 && chars > 0 ? chars / tokens : null,
            model: node.providerMetadata && node.providerMetadata.model
              ? String(node.providerMetadata.model)
              : null,
          }
        }
        return {
          speed: null,
          charsPerToken: tokens > 0 && chars > 0 ? chars / tokens : null,
          model: node.providerMetadata && node.providerMetadata.model
            ? String(node.providerMetadata.model)
            : null,
        }
      }
      return { speed: null, charsPerToken: null, model: null }
    }

    function toolCounts(nodes) {
      let calls = 0
      let errors = 0
      for (const node of nodes) {
        if (node.kind !== 'tool-result') continue
        calls += 1
        if (node.isError) errors += 1
      }
      return { calls, errors }
    }

    // ── atoms ───────────────────────────────────────────────────────────────
    const stroke = {
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }

    const PATHS = {
      coin: h(React.Fragment, null,
        h('circle', { cx: 8, cy: 8, r: 5.6, ...stroke }),
        h('path', { d: 'M8 4.9v6.2M10.1 6.5c-.5-.7-1.2-1-2.1-1-1 0-1.9.5-1.9 1.3 0 1.9 4.1 1 4.1 2.9 0 .9-.9 1.4-2.1 1.4-.9 0-1.7-.3-2.2-1', ...stroke })),
      cache: h(React.Fragment, null,
        h('ellipse', { cx: 8, cy: 4.6, rx: 5, ry: 2, ...stroke }),
        h('path', { d: 'M3 4.6v6.8c0 1.1 2.2 2 5 2s5-.9 5-2V4.6', ...stroke }),
        h('path', { d: 'M3 8c0 1.1 2.2 2 5 2s5-.9 5-2', ...stroke })),
      turn: h(React.Fragment, null,
        h('path', { d: 'M2.6 11.4a5.4 5.4 0 1 1 10.8 0', ...stroke }),
        h('path', { d: 'M8 11.4 10.7 7.4', ...stroke }),
        h('circle', { cx: 8, cy: 11.4, r: 0.9, fill: 'currentColor' })),
      live: h('path', { d: 'M1.8 8.4h2.1l1.4-4.2 2 7.6 1.6-5 1.2 2.6h2.9', ...stroke }),
      first: h(React.Fragment, null,
        h('circle', { cx: 8, cy: 8, r: 5.6, ...stroke }),
        h('path', { d: 'M8 4.9v3.3l2.2 1.3', ...stroke })),
      context: h(React.Fragment, null,
        h('path', { d: 'M8 2.6a5.4 5.4 0 1 1-5.2 6.9', ...stroke }),
        h('path', { d: 'M8 5.4v2.6l1.9 1.3', ...stroke })),
      branch: h(React.Fragment, null,
        h('path', { d: 'M5 3.4v9.2M5 6.2c0-1.4 1.1-2.4 2.4-2.4h1.4M5 10.4c0 1.3 1 2.2 2.3 2.2h1.3', ...stroke }),
        h('circle', { cx: 4.9, cy: 2.9, r: 1.1, ...stroke }),
        h('circle', { cx: 10.8, cy: 4, r: 1.1, ...stroke }),
        h('circle', { cx: 10.8, cy: 12.4, r: 1.1, ...stroke })),
      tokens: h('path', { d: 'M5.5 2.5 4 13.5M11 2.5 9.5 13.5M2.5 6h11M2 10h11', ...stroke }),
      layers: h('path', { d: 'M3 4.5h10M3 8h10M3 11.5h6', ...stroke }),
      wrench: h('path', { d: 'M10.6 2.6a3 3 0 0 0-3.9 3.9L2.8 10.4a1.3 1.3 0 0 0 1.9 1.9l3.9-3.9a3 3 0 0 0 3.9-3.9l-1.8 1.8-1.9-.3-.3-1.9 2.1-1.5Z', ...stroke }),
      cube: h(React.Fragment, null,
        h('path', { d: 'M8 2.2 13 5v6L8 13.8 3 11V5l5-2.8Z', ...stroke }),
        h('path', { d: 'M3 5l5 2.8L13 5M8 7.8v6', ...stroke })),
      chevron: h('path', { d: 'm6.2 4 4 4-4 4', ...stroke }),
      terminal: h(React.Fragment, null,
        h('rect', { x: 2.2, y: 3.2, width: 11.6, height: 9.6, rx: 1.6, ...stroke }),
        h('path', { d: 'M4.8 6.4 6.8 8l-2 1.6M8.6 10h2.6', ...stroke })),
    }

    function Glyph({ path }) {
      return h('svg', {
        className: 'dsh-hud-i',
        width: 12,
        height: 12,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
      }, path)
    }

    function Metric({ tone, path, value, unit, unitStrong, title, aria, extra, pulse }) {
      return h('span', {
        className: 'dsh-hud-metric',
        'data-tone': tone,
        title,
        'aria-label': aria || title,
        role: 'img',
      },
        h(Glyph, { path }),
        h('span', { className: 'dsh-hud-v' }, value),
        unit ? h('span', { className: 'dsh-hud-u' + (unitStrong ? ' dsh-hud-ccy' : '') }, unit) : null,
        extra || null,
        pulse ? h('span', { className: 'dsh-hud-live-dot', 'aria-hidden': 'true' }) : null)
    }

    function Meter({ percent, level }) {
      const value = Math.max(0, Math.min(100, percent))
      return h('span', { className: 'dsh-hud-bar', 'aria-hidden': 'true' },
        h('i', { style: { width: value + '%', background: level } }))
    }

    // ── metric catalog ──────────────────────────────────────────────────────
    const METRIC_IDS = [
      'cost', 'cache', 'turn', 'live', 'ttft', 'context',
      'tokens', 'turns', 'llm', 'tool', 'calls', 'subagents', 'contextTokens', 'model',
    ]

    function metricLabel(id) {
      return t(id + '.label')
    }

    function readMetric(id, d) {
      const none = { value: '–', unit: null, title: metricLabel(id) + ' · ' + t('none') }
      switch (id) {
        case 'cost': {
          if (d.totalCost <= 0) return none
          const formatted = amount(d.totalCost, d.currency)
          return {
            value: formatted,
            unit: d.currency.symbol,
            unitStrong: true,
            tone: 'gold',
            icon: PATHS.coin,
            title: metricLabel(id) + ' · ' + d.currency.symbol + formatted
              + (d.currency.symbol === '$' ? '' : ' (≈$' + d.totalCost.toFixed(2) + ')')
              + (d.childCount > 0 ? ' · ' + fill('detailChildren', { total: d.childCount, running: d.childRunning }) : ''),
          }
        }
        case 'cache': {
          if (d.cacheHit === null) return none
          return {
            value: d.cacheHit + '%',
            tone: 'teal',
            icon: PATHS.cache,
            title: metricLabel(id) + ' · ' + fill('detailTokens', {
              input: compact(d.billedInput),
              output: compact(d.outputTokens),
              cache: compact(d.cacheRead),
            }),
          }
        }
        case 'turn': {
          if (d.turnSpeed === null) return none
          return {
            value: String(Math.round(d.turnSpeed)),
            unit: t('unit'),
            tone: 'sky',
            icon: PATHS.turn,
            title: metricLabel(id),
          }
        }
        case 'live': {
          return {
            value: String(Math.round(d.rate5)),
            unit: t('unit'),
            tone: 'orange',
            icon: PATHS.live,
            pulse: d.taskRunning,
            title: metricLabel(id),
          }
        }
        case 'ttft': {
          if (d.ttft === null) return none
          return {
            value: duration(d.ttft),
            tone: 'violet',
            icon: PATHS.first,
            title: metricLabel(id),
          }
        }
        case 'context': {
          if (d.contextPercent === null) return none
          return {
            value: d.contextPercent + '%',
            tone: 'gauge',
            icon: PATHS.context,
            title: metricLabel(id) + ' · ' + fill('detailContext', {
              used: compact(d.usedTokens),
              window: compact(d.windowTokens),
            }),
            extra: h(Meter, { percent: d.contextPercent, level: d.contextLevel }),
          }
        }
        case 'tokens': {
          if (d.totalTokens <= 0) return none
          return {
            value: compact(d.totalTokens),
            tone: 'teal',
            icon: PATHS.tokens,
            title: metricLabel(id) + ' · ' + fill('detailTokens', {
              input: compact(d.inputTokens),
              output: compact(d.outputTokens),
              cache: compact(d.cacheRead + d.cacheWrite),
            }),
          }
        }
        case 'turns': {
          if (!d.stats) return none
          return {
            value: d.stats.turns + ' / ' + d.stats.steps,
            tone: 'sky',
            icon: PATHS.layers,
            title: metricLabel(id) + ' · ' + d.stats.turns + ' ' + t('unit.turnWord') + ' / ' + d.stats.steps + ' ' + t('unit.stepWord'),
          }
        }
        case 'llm': {
          if (!d.stats || d.stats.llmMs <= 0) return none
          return {
            value: duration(d.stats.llmMs),
            tone: 'violet',
            icon: PATHS.turn,
            title: metricLabel(id),
          }
        }
        case 'tool': {
          if (!d.stats || d.stats.toolMs <= 0) return none
          return {
            value: duration(d.stats.toolMs),
            tone: 'gold',
            icon: PATHS.wrench,
            title: metricLabel(id),
          }
        }
        case 'calls': {
          if (d.calls <= 0) return none
          return {
            value: String(d.calls),
            unit: '×',
            tone: d.errors > 0 ? 'pink' : 'slate',
            icon: PATHS.wrench,
            title: metricLabel(id) + ' · ' + fill('detailCalls', { total: d.calls, failed: d.errors }),
          }
        }
        case 'subagents': {
          if (d.childCount <= 0) return none
          return {
            value: String(d.childCount),
            unit: d.childRunning > 0 ? String(d.childRunning) : null,
            tone: 'pink',
            icon: PATHS.branch,
            pulse: d.childRunning > 0,
            title: metricLabel(id) + ' · ' + fill('detailChildren', { total: d.childCount, running: d.childRunning }),
          }
        }
        case 'contextTokens': {
          if (d.windowTokens <= 0) return none
          return {
            value: compact(d.usedTokens) + '/' + compact(d.windowTokens),
            tone: 'gauge',
            icon: PATHS.context,
            title: metricLabel(id) + ' · ' + fill('detailContext', {
              used: compact(d.usedTokens),
              window: compact(d.windowTokens),
            }),
          }
        }
        case 'model': {
          if (!d.model) return none
          const short = d.model.length > 14 ? d.model.slice(0, 13) + '…' : d.model
          return {
            value: short,
            tone: 'slate',
            icon: PATHS.cube,
            title: metricLabel(id) + ' · ' + d.model,
          }
        }
        default:
          return null
      }
    }

    // ── layout ──────────────────────────────────────────────────────────────
    function normalizeLayout(input) {
      const known = new Set(METRIC_IDS)
      const seen = new Set()
      const out = []
      for (let index = 0; index < SLOT_COUNT; index += 1) {
        const id = Array.isArray(input) ? input[index] : undefined
        if (typeof id === 'string' && known.has(id) && !seen.has(id)) {
          seen.add(id)
          out.push(id)
        } else {
          out.push('')
        }
      }
      return out
    }

    function loadLayout() {
      try {
        const raw = window.localStorage.getItem(LAYOUT_KEY)
        if (!raw) return DEFAULT_LAYOUT.slice()
        const parsed = JSON.parse(raw)
        const normalized = normalizeLayout(parsed)
        return normalized.some(Boolean) ? normalized : DEFAULT_LAYOUT.slice()
      } catch {
        return DEFAULT_LAYOUT.slice()
      }
    }

    function saveLayout(layout) {
      try {
        window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
      } catch { /* storage unavailable */ }
    }

    // ── drawer ──────────────────────────────────────────────────────────────
    function chipOf(id, data, key, title) {
      const reading = readMetric(id, data)
      if (!reading) return null
      const label = title || reading.title
      return h(Metric, {
        key,
        tone: reading.tone || 'slate',
        path: reading.icon,
        value: reading.value,
        unit: reading.unit,
        unitStrong: reading.unitStrong,
        title: label,
        aria: label,
        extra: reading.extra,
        pulse: reading.pulse,
      })
    }

    function Drawer({ layout, onChange, onReset, data }) {
      const dragRef = useRef(null)
      const [dragging, setDragging] = useState(null)
      const [over, setOver] = useState(null)

      const settle = () => {
        dragRef.current = null
        setDragging(null)
        setOver(null)
      }

      const startSlot = (event, index) => {
        dragRef.current = { kind: 'slot', index }
        setDragging({ kind: 'slot', index })
        try {
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', String(index))
        } catch { /* ignore */ }
      }

      const startAvailable = (event, id) => {
        dragRef.current = { kind: 'available', id }
        setDragging({ kind: 'available', id })
        try {
          event.dataTransfer.effectAllowed = 'copyMove'
          event.dataTransfer.setData('text/plain', id)
        } catch { /* ignore */ }
      }

      const dragOverSlot = (event, index) => {
        if (!dragRef.current) return
        event.preventDefault()
        try { event.dataTransfer.dropEffect = 'move' } catch { /* ignore */ }
        if (!over || over.kind !== 'slot' || over.index !== index) setOver({ kind: 'slot', index })
      }

      const dropSlot = (event, index) => {
        event.preventDefault()
        const from = dragRef.current
        const next = layout.slice()
        settle()
        if (!from) return
        if (from.kind === 'slot') {
          if (from.index === index) return
          const moving = next[from.index]
          next[from.index] = next[index]
          next[index] = moving
        } else {
          const id = from.id
          const existing = next.indexOf(id)
          if (existing >= 0 && existing !== index) next[existing] = next[index]
          next[index] = id
        }
        onChange(next)
      }

      const dragOverAvailable = (event) => {
        if (!dragRef.current || dragRef.current.kind !== 'slot') return
        event.preventDefault()
        try { event.dataTransfer.dropEffect = 'move' } catch { /* ignore */ }
        if (!over || over.kind !== 'available') setOver({ kind: 'available' })
      }

      const dropAvailable = (event) => {
        event.preventDefault()
        const from = dragRef.current
        settle()
        if (!from || from.kind !== 'slot') return
        const next = layout.slice()
        next[from.index] = ''
        onChange(next)
      }

      const addFirst = (id) => {
        const index = layout.indexOf('')
        if (index < 0) return
        const next = layout.slice()
        next[index] = id
        onChange(next)
      }

      const clearSlot = (index) => {
        const next = layout.slice()
        next[index] = ''
        onChange(next)
      }

      const used = new Set(layout.filter(Boolean))
      const available = METRIC_IDS.filter((id) => !used.has(id))
      const filled = used.size

      return h('div', { className: 'dsh-hud-drawer', role: 'dialog', 'aria-label': t('layout.title') },
        h('div', { className: 'dsh-hud-drawer-head' },
          h('span', { className: 'dsh-hud-mark', 'aria-hidden': 'true' }),
          h('span', { className: 'dsh-hud-drawer-title' }, t('layout.title')),
          h('span', { className: 'dsh-hud-drawer-count' }, filled + ' / ' + SLOT_COUNT),
          h('button', { type: 'button', className: 'dsh-hud-link', onClick: onReset }, t('layout.reset'))),
        h('p', { className: 'dsh-hud-drawer-hint' }, t('layout.hint')),

        h('div', { className: 'dsh-hud-section' },
          h('span', { className: 'dsh-hud-section-label' }, t('layout.slots')),
          h('span', { className: 'dsh-hud-section-line', 'aria-hidden': 'true' })),

        h('div', { className: 'dsh-hud-slotgrid' },
          layout.map((id, index) => h('div', {
            key: index,
            className: 'dsh-hud-slot',
            draggable: Boolean(id),
            'data-filled': id ? '1' : undefined,
            'data-drag': dragging && dragging.kind === 'slot' && dragging.index === index ? '1' : undefined,
            'data-over': over && over.kind === 'slot' && over.index === index ? '1' : undefined,
            'data-tone': id ? ((readMetric(id, data) || {}).tone || 'slate') : undefined,
            onDragStart: (event) => startSlot(event, index),
            onDragEnd: settle,
            onDragOver: (event) => dragOverSlot(event, index),
            onDrop: (event) => dropSlot(event, index),
          },
            h('span', { className: 'dsh-hud-slot-no' }, String(index + 1)),
            id
              ? h('span', { className: 'dsh-hud-slot-chip' }, chipOf(id, data, 'chip', metricLabel(id) + ' · ' + t(id + '.desc')))
              : h('span', { className: 'dsh-hud-slot-empty' }, t('layout.emptySlot')),
            id
              ? h('button', {
                type: 'button',
                className: 'dsh-hud-slot-clear',
                'aria-label': t('layout.empty'),
                title: t('layout.empty'),
                onClick: (event) => { event.stopPropagation(); clearSlot(index) },
              }, '×')
              : null))),

        h('div', { className: 'dsh-hud-section' },
          h('span', { className: 'dsh-hud-section-label' }, t('layout.available')),
          h('span', { className: 'dsh-hud-section-line', 'aria-hidden': 'true' })),

        h('div', {
          className: 'dsh-hud-avail',
          'data-over': over && over.kind === 'available' ? '1' : undefined,
          onDragOver: dragOverAvailable,
          onDrop: dropAvailable,
        },
          available.map((metric) => {
            const reading = readMetric(metric, data)
            return h('div', {
              key: metric,
              className: 'dsh-hud-card',
              draggable: true,
              'data-tone': (reading && reading.tone) || 'slate',
              'data-drag': dragging && dragging.kind === 'available' && dragging.id === metric ? '1' : undefined,
              title: t(metric + '.desc'),
              onDragStart: (event) => startAvailable(event, metric),
              onDragEnd: settle,
              onClick: () => addFirst(metric),
            },
              h('div', { className: 'dsh-hud-card-head' },
                h('span', { className: 'dsh-hud-card-grip', 'aria-hidden': 'true' }, '⠿'),
                h('span', { className: 'dsh-hud-card-name' }, metricLabel(metric)),
                h('span', { className: 'dsh-hud-card-preview' },
                  chipOf(metric, data, 'chip', metricLabel(metric) + ' · ' + t(metric + '.desc')))),
              h('div', { className: 'dsh-hud-card-desc' }, t(metric + '.desc')))
          })),

        h('div', { className: 'dsh-hud-drawer-foot' }, t('layout.foot')),
      )
    }

    // ── the strip ───────────────────────────────────────────────────────────
    function SessionHud(props) {
      const useProjection = props.useProjection
      const useChat = props.useChat
      const useSession = props.useSession
      const useSessions = props.useSessions
      const sessionId = props.sessionId

      const stats = useOptional(useProjection, 'sessionStats')
      const usage = useOptional(useProjection, 'tokenUsage')
      const pressure = useOptional(useProjection, 'contextPressure')
      const spend = useOptional(useProjection, 'costUsage')
      const catalog = useOptional(useProjection, 'subagentCatalog')

      const rows = useSessions((snapshot) => snapshot.byId)
      const running = useSession((snapshot) => snapshot.running === true)
      const nodes = useChat((snapshot) => snapshot.legacy.nodes)
      const partial = useChat((snapshot) => snapshot.legacy.partial)
      const format = useCurrency()

      const [layout, setLayout] = useState(loadLayout)
      const [open, setOpen] = useState(false)
      const rootRef = useRef(null)

      useEffect(() => {
        if (!open) return undefined
        const onDown = (event) => {
          const root = rootRef.current
          if (root && event.target instanceof Node && root.contains(event.target)) return
          setOpen(false)
        }
        const onKey = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('pointerdown', onDown, true)
        document.addEventListener('keydown', onKey, true)
        return () => {
          document.removeEventListener('pointerdown', onDown, true)
          document.removeEventListener('keydown', onKey, true)
        }
      }, [open])

      const tree = useMemo(() => taskTree(rows, sessionId, catalog), [rows, sessionId, catalog])
      const children = useMemo(() => aggregateChildren(rows, tree), [rows, tree])
      const childCount = Math.max(0, tree.length - 1)
      const taskRunning = running || children.running > 0
      const counts = useMemo(() => toolCounts(nodes), [nodes])
      const step = useMemo(() => lastStep(nodes), [nodes])
      const liveChars = useMemo(() => (partial ? textLengthOf(partial.blocks) : 0), [partial])

      const parentInput = usage ? num(usage.uncachedInputTokens) : 0
      const parentCacheRead = usage ? num(usage.cacheReadTokens) : 0
      const parentCacheWrite = usage ? num(usage.cacheWriteTokens) : 0
      const parentOutput = usage ? num(usage.outputTokens) : 0
      const inputTokens = parentInput + children.input
      const cacheRead = parentCacheRead + children.cacheRead
      const cacheWrite = parentCacheWrite + children.cacheWrite
      const outputTokens = parentOutput + children.output
      const billedInput = inputTokens + cacheRead + cacheWrite
      const cacheHit = billedInput > 0 ? Math.round((cacheRead / billedInput) * 100) : null
      const totalTokens = billedInput + outputTokens
      const totalCost = (spend ? num(spend.cost) : 0) + children.cost

      const windowTokens = pressure && pressure.contextWindow > 0 ? pressure.contextWindow : 0
      const usedTokens = pressure
        ? (typeof pressure.projectedTokens === 'number' ? pressure.projectedTokens : pressure.pressureTokens)
        : undefined
      const contextPercent = windowTokens > 0 && typeof usedTokens === 'number'
        ? Math.min(100, Math.round((usedTokens / windowTokens) * 100))
        : null
      const contextLevel = contextPercent === null
        ? 'var(--dsw-alias-state-idle-primary, #94a3b8)'
        : contextPercent < 60
          ? 'linear-gradient(90deg, #34d399, #2dd4bf)'
          : contextPercent < 85
            ? 'linear-gradient(90deg, #fbbf24, #fb923c)'
            : 'linear-gradient(90deg, #fb7185, #f43f5e)'

      const ttft = stats && stats.ttftSteps > 0 ? stats.ttftMs / stats.ttftSteps : null
      const turnSpeed = step.speed !== null
        ? step.speed
        : (stats && stats.decodeMs > 0 ? stats.decodeTokens / (stats.decodeMs / 1000) : null)

      const treeOutput = parentOutput + children.output
      const liveRef = useRef({ chars: liveChars, ratio: 0.55, treeOutput, parentOutput })
      liveRef.current.chars = liveChars
      liveRef.current.ratio = step.charsPerToken || 0.55
      liveRef.current.treeOutput = treeOutput
      liveRef.current.parentOutput = parentOutput

      const [rate5, setRate5] = useState(0)

      useEffect(() => {
        const samples = []
        let lastChars = liveRef.current.chars
        let lastTree = liveRef.current.treeOutput
        let lastParent = liveRef.current.parentOutput
        let lastAt = Date.now()
        const id = setInterval(() => {
          const now = Date.now()
          const seconds = (now - lastAt) / 1000
          const chars = liveRef.current.chars
          const tree = liveRef.current.treeOutput
          const parent = liveRef.current.parentOutput
          const deltaChars = chars - lastChars
          const deltaParent = parent - lastParent
          const deltaChild = Math.max(0, (tree - lastTree) - deltaParent)
          lastChars = chars
          lastTree = tree
          lastParent = parent
          lastAt = now
          if (seconds > 0) {
            const parentTokens = deltaChars > 0 ? deltaChars * (liveRef.current.ratio || 0.55) : 0
            const tokens = parentTokens + deltaChild
            if (tokens > 0) samples.push({ at: now, tokens })
          }
          while (samples.length > 0 && now - samples[0].at > 5000) samples.shift()
          const windowTokens = samples.reduce((sum, sample) => sum + sample.tokens, 0)
          const next = samples.length > 0 ? windowTokens / 5 : 0
          setRate5((previous) => previous * 0.45 + next * 0.55)
        }, 400)
        return () => { clearInterval(id) }
      }, [])

      const hasAny = Boolean(usage || pressure || spend || stats || tree.length > 1 || nodes.length > 0)
      if (!hasAny) return null

      const data = {
        currency: format,
        totalCost,
        cacheHit,
        cacheRead,
        cacheWrite,
        billedInput,
        inputTokens,
        outputTokens,
        totalTokens,
        turnSpeed,
        rate5,
        ttft,
        contextPercent,
        contextLevel,
        usedTokens,
        windowTokens,
        stats,
        calls: counts.calls,
        errors: counts.errors,
        childCount,
        childRunning: children.running,
        taskRunning,
        model: step.model,
      }

      const applyLayout = (next) => {
        const normalized = normalizeLayout(next)
        setLayout(normalized)
        saveLayout(normalized)
      }

      const reset = () => {
        const next = DEFAULT_LAYOUT.slice()
        setLayout(next)
        saveLayout(next)
      }

      return h('div', {
        className: 'dsh-hud',
        ref: rootRef,
        role: 'group',
        'aria-label': t('label'),
        'data-running': taskRunning ? '1' : undefined,
      },
        layout.map((id, index) => (id ? chipOf(id, data, index + ':' + id) : null)),

        h('button', {
          type: 'button',
          className: 'dsh-hud-more',
          'aria-expanded': open,
          'aria-label': t('layout.open'),
          title: t('layout.open'),
          onClick: () => setOpen((value) => !value),
        }, h('svg', { className: 'dsh-hud-more-chev', width: 10, height: 10, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
          PATHS.chevron)),

        open && h(Drawer, { layout, onChange: applyLayout, onReset: reset, data }),
      )
    }

    // ── compact header actions ──────────────────────────────────────────────
    /**
     * Hide the shipped header chips the compact replacements stand in for.
     * The slot rejects id overrides, so this matches their rendered text
     * inside the title-adjacent actions row only, and re-applies after any
     * React re-render through a cheap debounced MutationObserver.
     */
    let requestActionScan = () => {}

    function compactHeaderActions(shouldHideJobs) {
      let scheduled = false
      const patterns = [
        /^\s*\d+\s*个子智能体\s*$/,
        /^\s*\d+\s*subagents?\s*$/i,
      ]
      const jobPatterns = [
        /^\s*\d+\s*个后台任务\s*$/,
        /^\s*\d+\s*background tasks?\s*$/i,
      ]
      const scan = () => {
        scheduled = false
        for (const button of document.querySelectorAll('[class*="headerActions"] button')) {
          if (button.dataset.dshHudHidden === '1') continue
          const text = (button.textContent || '').trim()
          if (!text) continue
          const hide = text === '费用明细'
            || text === 'Cost details'
            || patterns.some((pattern) => pattern.test(text))
            || (shouldHideJobs() && jobPatterns.some((pattern) => pattern.test(text)))
          if (!hide) continue
          button.dataset.dshHudHidden = '1'
          button.style.display = 'none'
        }
      }
      const schedule = () => {
        if (scheduled) return
        scheduled = true
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(scan)
        else setTimeout(scan, 16)
      }
      const observer = new MutationObserver(schedule)
      observer.observe(document.body, { childList: true, subtree: true, characterData: true })
      requestActionScan = schedule
      scan()
      return () => {
        requestActionScan = () => {}
        observer.disconnect()
        for (const button of document.querySelectorAll('[data-dsh-hud-hidden="1"]')) {
          button.style.removeProperty('display')
          delete button.dataset.dshHudHidden
        }
      }
    }

    function CompactSubagents(props) {
      const catalog = useOptional(props.useProjection, 'subagentCatalog')
      const count = Array.isArray(catalog) ? catalog.length : 0
      if (count <= 0) return null
      return h(Metric, {
        tone: 'pink',
        path: PATHS.branch,
        value: String(count),
        unit: t('compact.sa'),
        title: fill('compact.subagents', { count }),
        aria: fill('compact.subagents', { count }),
      })
    }

    function CompactJobs(props) {
      const sessionId = props.sessionId
      const [snapshot, setSnapshot] = useState(jobsClient ? jobsClient.state.getSnapshot() : null)

      useEffect(() => {
        if (!jobsClient) return undefined
        const off = jobsClient.state.subscribe(() => setSnapshot(jobsClient.state.getSnapshot()))
        const stop = typeof jobsClient.watchRows === 'function' ? jobsClient.watchRows(sessionId) : undefined
        return () => {
          off()
          if (stop) stop()
        }
      }, [sessionId])

      const rows = snapshot && snapshot.rows ? snapshot.rows[sessionId] : undefined
      const list = Array.isArray(rows) ? rows : []
      if (list.length === 0) return null
      const live = list.filter((row) => row.status === 'running' || row.status === 'stopping').length
      const count = live > 0 ? live : list.length
      const title = live > 0
        ? fill('compact.tasksLive', { count: live, total: list.length })
        : fill('compact.tasks', { count: list.length })
      return h(Metric, {
        tone: 'slate',
        path: PATHS.terminal,
        value: String(count),
        unit: count === 1 ? 'task' : t('compact.tasksUnit'),
        title,
        aria: title,
      })
    }

    // ── styles ──────────────────────────────────────────────────────────────
    const CSS = [
      '.dsh-hud{position:relative;display:inline-flex;align-items:center;gap:2px;min-width:0;margin-left:6px;padding-left:10px;box-shadow:inset 1px 0 0 color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 16%,transparent);font:11px/1 inherit;letter-spacing:.01em;color:var(--dsw-alias-label-secondary,#9aa7b8)}',
      '.dsh-hud-metric{display:inline-flex;align-items:center;gap:4px;flex:none;height:22px;padding:0 6px;border-radius:6px;white-space:nowrap;transition:background .15s ease}',
      '.dsh-hud-metric:hover{background:color-mix(in srgb,var(--hud-accent,#8b9bb4) 13%,transparent)}',
      '.dsh-hud-metric[data-tone="gold"]{--hud-accent:#facc15}',
      '.dsh-hud-metric[data-tone="teal"]{--hud-accent:#2dd4bf}',
      '.dsh-hud-metric[data-tone="sky"]{--hud-accent:#38bdf8}',
      '.dsh-hud-metric[data-tone="orange"]{--hud-accent:#fb923c}',
      '.dsh-hud-metric[data-tone="violet"]{--hud-accent:#a78bfa}',
      '.dsh-hud-metric[data-tone="pink"]{--hud-accent:#f472b6}',
      '.dsh-hud-metric[data-tone="gauge"]{--hud-accent:#60a5fa}',
      '.dsh-hud-metric[data-tone="slate"]{--hud-accent:#94a3b8}',
      '.dsh-hud-i{display:block;flex:none;color:var(--hud-accent,var(--dsw-alias-label-secondary,#9aa7b8));opacity:.95}',
      '.dsh-hud-v{color:var(--dsw-alias-label-primary,#f2f2f2);font-weight:600;font-variant-numeric:tabular-nums;font-size:11.5px;max-width:150px;overflow:hidden;text-overflow:ellipsis}',
      '.dsh-hud-u{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.55;font-size:9.5px;font-weight:500;margin-left:-1px}',
      '.dsh-hud-ccy{opacity:.85;font-size:10.5px;font-weight:600;color:var(--hud-accent,#facc15)}',
      '.dsh-hud-bar{position:relative;display:block;width:20px;height:3px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 22%,transparent);flex:none;margin-left:2px}',
      '.dsh-hud-bar>i{display:block;height:100%;border-radius:2px;transition:width .3s ease}',
      '.dsh-hud-live-dot{width:4px;height:4px;border-radius:50%;background:var(--hud-accent,#fb923c);margin-left:1px;animation:dsh-hud-pulse 1.5s ease-in-out infinite}',
      '.dsh-hud-more{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;margin-left:2px;padding:0;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.7;cursor:pointer}',
      '.dsh-hud-more:hover{opacity:1;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 14%,transparent)}',
      '.dsh-hud-more:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#6dbf8c);outline-offset:2px}',
      '.dsh-hud-more[aria-expanded="true"]{opacity:1;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 16%,transparent)}',
      '.dsh-hud-more[aria-expanded="true"] .dsh-hud-more-chev{transform:rotate(90deg)}',
      '.dsh-hud-drawer{position:absolute;top:calc(100% + 8px);right:0;width:424px;max-width:calc(100vw - 32px);max-height:min(78vh,620px);overflow:auto;padding:14px 16px 12px;border-radius:14px;border:1px solid color-mix(in srgb,#38bdf8 16%,var(--dsw-alias-border-l2,#333));background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,#38bdf8 10%,transparent),transparent 55%),radial-gradient(100% 80% at 0% 100%,color-mix(in srgb,#a78bfa 8%,transparent),transparent 60%),linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-bg-overlay,#161a20) 92%,#0a0f14),color-mix(in srgb,var(--dsw-alias-bg-overlay,#161a20) 96%,#05070a));box-shadow:0 28px 64px rgba(0,0,0,.55),0 0 0 1px rgba(56,189,248,.05),0 0 28px rgba(56,189,248,.07);backdrop-filter:blur(18px) saturate(1.25);-webkit-backdrop-filter:blur(18px) saturate(1.25);font:11px/1.5 inherit;color:var(--dsw-alias-label-secondary,#9aa7b8);z-index:80;cursor:default}',
      '.dsh-hud-drawer::before{content:"";position:absolute;top:0;left:12px;right:12px;height:1px;background:linear-gradient(90deg,transparent,rgba(56,189,248,.7),rgba(167,139,250,.55),transparent);opacity:.9;pointer-events:none}',
      '.dsh-hud-drawer::-webkit-scrollbar{width:6px}',
      '.dsh-hud-drawer::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 22%,transparent);border-radius:3px}',
      '.dsh-hud-drawer::-webkit-scrollbar-track{background:transparent}',
      '.dsh-hud-drawer-head{display:flex;align-items:center;gap:7px;margin-bottom:2px}',
      '.dsh-hud-mark{width:13px;height:13px;border-radius:4px;flex:none;background:conic-gradient(from 140deg,#38bdf8,#a78bfa,#2dd4bf,#38bdf8);box-shadow:0 0 10px rgba(56,189,248,.45)}',
      '.dsh-hud-drawer-title{font-size:12.5px;font-weight:650;letter-spacing:.02em;color:var(--dsw-alias-label-primary,#f2f2f2)}',
      '.dsh-hud-drawer-count{padding:0 6px;border-radius:999px;font-size:9.5px;font-variant-numeric:tabular-nums;color:#38bdf8;background:color-mix(in srgb,#38bdf8 12%,transparent);border:1px solid color-mix(in srgb,#38bdf8 24%,transparent)}',
      '.dsh-hud-link{margin-left:auto;padding:3px 8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 16%,transparent);border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary,#9aa7b8);font:inherit;font-size:10px;cursor:pointer;transition:color .15s ease,border-color .15s ease,background .15s ease}',
      '.dsh-hud-link:hover{color:var(--dsw-alias-label-primary,#f2f2f2);border-color:color-mix(in srgb,#38bdf8 40%,transparent);background:color-mix(in srgb,#38bdf8 8%,transparent)}',
      '.dsh-hud-drawer-hint{margin:4px 0 2px;font-size:10px;opacity:.55}',
      '.dsh-hud-section{display:flex;align-items:center;gap:8px;margin:11px 0 7px}',
      '.dsh-hud-section-label{font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;color:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 88%,transparent)}',
      '.dsh-hud-section-line{flex:1;height:1px;background:linear-gradient(90deg,color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 18%,transparent),transparent)}',
      '.dsh-hud-slotgrid{display:grid;grid-template-columns:1fr 1fr;gap:7px}',
      '.dsh-hud-slot{position:relative;display:flex;align-items:center;gap:6px;min-height:38px;padding:5px 8px;border-radius:9px;border:1px dashed color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 24%,transparent);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#1c1c1c) 22%,transparent);cursor:grab;transition:border-color .16s ease,background .16s ease,box-shadow .16s ease,transform .16s ease}',
      '.dsh-hud-slot[data-filled="1"]{border-style:solid;border-color:color-mix(in srgb,var(--slot-accent,#8b9bb4) 22%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--slot-accent,#8b9bb4) 9%,transparent),color-mix(in srgb,var(--dsw-alias-bg-layer-1,#1c1c1c) 30%,transparent))}',
      '.dsh-hud-slot:hover{border-color:color-mix(in srgb,var(--slot-accent,#8b9bb4) 45%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--slot-accent,#8b9bb4) 18%,transparent),0 6px 18px rgba(0,0,0,.28)}',
      '.dsh-hud-slot[data-over="1"]{border-color:#38bdf8;box-shadow:0 0 0 1px rgba(56,189,248,.55),0 0 18px rgba(56,189,248,.25)}',
      '.dsh-hud-slot[data-drag="1"]{opacity:.3}',
      '.dsh-hud-slot-no{flex:none;width:14px;height:14px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;font-size:9px;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 14%,transparent);color:var(--dsw-alias-label-secondary,#9aa7b8);font-variant-numeric:tabular-nums}',
      '.dsh-hud-slot-chip{display:flex;min-width:0;overflow:hidden}',
      '.dsh-hud-slot-chip .dsh-hud-metric{height:auto;padding:0;gap:4px}',
      '.dsh-hud-slot-empty{font-size:10px;opacity:.38}',
      '.dsh-hud-slot-clear{margin-left:auto;flex:none;width:16px;height:16px;padding:0;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:0;cursor:pointer;font:12px/1 inherit;transition:opacity .15s ease,background .15s ease,color .15s ease}',
      '.dsh-hud-slot:hover .dsh-hud-slot-clear{opacity:.7}',
      '.dsh-hud-slot-clear:hover{opacity:1;background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#fb7185) 22%,transparent);color:var(--dsw-alias-state-error-primary,#fb7185)}',
      '.dsh-hud-avail{display:grid;grid-template-columns:1fr 1fr;gap:7px;padding:7px;margin:0 -7px;border-radius:10px;border:1px dashed transparent;transition:border-color .16s ease,background .16s ease}',
      '.dsh-hud-avail[data-over="1"]{border-color:rgba(56,189,248,.5);background:rgba(56,189,248,.05)}',
      '.dsh-hud-card{display:flex;flex-direction:column;gap:3px;padding:7px 9px 8px;border-radius:10px;border:1px solid color-mix(in srgb,var(--card-accent,#8b9bb4) 14%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-bg-layer-2,#202020) 55%,transparent),color-mix(in srgb,var(--dsw-alias-bg-layer-1,#1c1c1c) 30%,transparent));cursor:grab;transition:border-color .16s ease,transform .16s ease,box-shadow .16s ease}',
      '.dsh-hud-card:hover{border-color:color-mix(in srgb,var(--card-accent,#8b9bb4) 42%,transparent);transform:translateY(-1px);box-shadow:0 8px 20px rgba(0,0,0,.3),0 0 14px color-mix(in srgb,var(--card-accent,#8b9bb4) 12%,transparent)}',
      '.dsh-hud-card[data-drag="1"]{opacity:.35}',
      '.dsh-hud-card-head{display:flex;align-items:center;gap:6px;min-width:0}',
      '.dsh-hud-card-grip{flex:none;font-size:10px;opacity:.35}',
      '.dsh-hud-card-name{font-weight:600;color:var(--dsw-alias-label-primary,#f2f2f2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.dsh-hud-card-preview{margin-left:auto;flex:none;display:flex}',
      '.dsh-hud-card-preview .dsh-hud-metric{height:auto;padding:0;gap:3px}',
      '.dsh-hud-card-desc{font-size:9.5px;line-height:1.45;opacity:.62;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.dsh-hud-drawer-foot{margin-top:11px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 12%,transparent);font-size:9.5px;opacity:.5;text-align:center}',
      '.dsh-hud-slot[data-tone="gold"],.dsh-hud-card[data-tone="gold"]{--slot-accent:#facc15;--card-accent:#facc15}',
      '.dsh-hud-slot[data-tone="teal"],.dsh-hud-card[data-tone="teal"]{--slot-accent:#2dd4bf;--card-accent:#2dd4bf}',
      '.dsh-hud-slot[data-tone="sky"],.dsh-hud-card[data-tone="sky"]{--slot-accent:#38bdf8;--card-accent:#38bdf8}',
      '.dsh-hud-slot[data-tone="orange"],.dsh-hud-card[data-tone="orange"]{--slot-accent:#fb923c;--card-accent:#fb923c}',
      '.dsh-hud-slot[data-tone="violet"],.dsh-hud-card[data-tone="violet"]{--slot-accent:#a78bfa;--card-accent:#a78bfa}',
      '.dsh-hud-slot[data-tone="pink"],.dsh-hud-card[data-tone="pink"]{--slot-accent:#f472b6;--card-accent:#f472b6}',
      '.dsh-hud-slot[data-tone="gauge"],.dsh-hud-card[data-tone="gauge"]{--slot-accent:#60a5fa;--card-accent:#60a5fa}',
      '.dsh-hud-slot[data-tone="slate"],.dsh-hud-card[data-tone="slate"]{--slot-accent:#94a3b8;--card-accent:#94a3b8}',
      '@keyframes dsh-hud-pulse{0%,100%{opacity:.95}50%{opacity:.3}}',
      '@media (prefers-reduced-motion:reduce){.dsh-hud-live-dot{animation:none}}',
    ].join('\n')

    function installStyles() {
      try {
        let tag = document.getElementById(STYLE_ID)
        if (!tag) {
          tag = document.createElement('style')
          tag.id = STYLE_ID
          tag.dataset.plugin = 'dsh-session-hud'
          document.head.appendChild(tag)
        }
        tag.textContent = CSS
      } catch { /* no document outside the browser */ }
    }

    function removeStyles() {
      try {
        const tag = document.getElementById(STYLE_ID)
        if (tag) tag.remove()
      } catch { /* ignore */ }
    }

    // ── plugin ──────────────────────────────────────────────────────────────
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-session-hud: dictionaries')
      translate = ctx.locale.bind(NS)
      ctx.effect(() => {
        installStyles()
        return removeStyles
      }, 'dsh-session-hud: styles')
      ctx.effect(() => {
        let disposed = false
        let attempts = 0
        const load = () => {
          let remote
          try {
            remote = typeof ctx.get === 'function' ? ctx.get('remote.costMeter') : undefined
          } catch {
            remote = undefined
          }
          if (!remote) {
            try {
              const registry = typeof ctx.get === 'function' ? ctx.get('remote') : undefined
              if (registry && typeof registry === 'object' && registry.costMeter) remote = registry.costMeter
            } catch { /* ignore */ }
          }
          if (remote && typeof remote.getState === 'function') {
            remote.getState().then((state) => {
              if (disposed) return
              const config = (state && state.config)
                || (state && state.state && state.state.config)
                || null
              if (!config) return
              const rate = Number(config.exchangeRate)
              if (!Number.isFinite(rate) || rate <= 0) return
              setCurrency({
                symbol: typeof config.symbol === 'string' && config.symbol.length > 0 ? config.symbol : '¥',
                rate,
                decimals: Number.isFinite(config.decimals) ? config.decimals : 2,
              })
            }).catch(() => {
              if (disposed) return
              if (attempts < 10) {
                attempts += 1
                setTimeout(load, 1200)
              }
            })
            return
          }
          if (attempts < 10) {
            attempts += 1
            setTimeout(load, 800)
          }
        }
        load()
        return () => { disposed = true }
      }, 'dsh-session-hud: currency')
      ctx.slots.inject(SLOT, () => ctx.slots.register({
        name: SLOT,
        id: 'dsh-session-hud',
        order: 4,
      }, SessionHud))

      // The shipped header chips cannot be replaced by id (the slot rejects an
      // override), so add compact counterparts and hide the originals.
      const resolveJobs = () => {
        try {
          const service = typeof ctx.get === 'function' ? ctx.get('jobs') : null
          return service && service.state ? service : null
        } catch {
          return null
        }
      }
      jobsClient = resolveJobs()

      ctx.slots.inject(ACTIONS_SLOT, () => ctx.slots.register({
        name: ACTIONS_SLOT,
        id: 'hud-subagents',
        order: 10.5,
      }, CompactSubagents))

      ctx.effect(() => compactHeaderActions(() => Boolean(jobsClient)), 'dsh-session-hud: compact actions')

      // The jobs client service can register after this bundle on a cold boot;
      // retry briefly, then add the compact chip and rehide the original.
      ctx.effect(() => {
        let timer = 0
        let attempts = 0
        let dispose = null
        const attempt = () => {
          if (dispose) return
          jobsClient = resolveJobs()
          if (!jobsClient) {
            if (attempts < 20) {
              attempts += 1
              timer = setTimeout(attempt, 500)
            }
            return
          }
          try {
            dispose = ctx.slots.register({ name: ACTIONS_SLOT, id: 'hud-jobs', order: 20.5 }, CompactJobs)
          } catch {
            dispose = null
            if (attempts < 20) {
              attempts += 1
              timer = setTimeout(attempt, 500)
            }
            return
          }
          requestActionScan()
        }
        attempt()
        return () => {
          if (timer) clearTimeout(timer)
          if (dispose) dispose()
        }
      }, 'dsh-session-hud: compact jobs')
    }

    exports.name = name
    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
