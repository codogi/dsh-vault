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
    const MAX_TREE = 64

    // ── copy ────────────────────────────────────────────────────────────────
    const zh = {
      label: '会话指标',
      cost: '本任务费用（会话 + 子智能体，估算）',
      cache: '本任务缓存命中率',
      cacheDetail: '缓存读取 {read} / 输入 {input}',
      turn: '本轮解码速度',
      live: '近 5 秒平均输出速度（会话 + 子智能体）；停止吐 token 后约 5 秒降到 0',
      first: '首字延迟（平均）',
      context: '上下文占用',
      contextDetail: '已用 {used} / 窗口 {window}',
      children: '子智能体 / 子任务',
      childrenDetail: '{total} 个，{running} 个运行中',
      none: '暂无数据',
      unit: 't/s',
      'unit.agents': '个',
    }
    const en = {
      label: 'Task metrics',
      cost: 'Task cost (session + subagents, estimated)',
      cache: 'Task cache hit rate',
      cacheDetail: 'cache read {read} / prompt {input}',
      turn: 'Decode speed, last turn',
      live: 'Output speed over the last 5s (session + subagents); decays to 0 about 5s after output stops',
      first: 'First-token latency (average)',
      context: 'Context occupancy',
      contextDetail: '{used} used / {window} window',
      children: 'Subagents / subtasks',
      childrenDetail: '{total} total, {running} running',
      none: 'No data yet',
      unit: 't/s',
      'unit.agents': '',
    }

    /** Bound by apply(); components read it through `t`. */
    let translate = (key) => key
    const t = (key) => translate(key)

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

    // The `costUsage` projection is denominated in the cost-meter pricing
    // currency (USD); the display symbol, rate and precision come from that
    // plugin's live config once it is reachable.
    const CURRENCY_KEY = 'dsh-session-hud:currency'
    const DEFAULT_CURRENCY = { symbol: '¥', rate: 6.6706, decimals: 2 }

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

    /** Read a projection key that a third-party unit may not have registered. */
    function useOptional(useProjection, key) {
      try {
        return useProjection(key)
      } catch {
        return undefined
      }
    }

    const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

    // ── task tree ───────────────────────────────────────────────────────────
    /**
     * Walk the direct-child catalog of this session and its descendants.
     * `subagentCatalog` is a projection on each parent, so a Session row's
     * summary values already carry the direct children of that row.
     */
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

    /** Sum the descendants' token and cost summaries plus their running count. */
    function aggregateChildren(byId, ids) {
      let cost = 0
      let input = 0
      let cacheRead = 0
      let cacheWrite = 0
      let output = 0
      let running = 0
      let known = 0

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
          known += 1
        }
        const spend = values.costUsage
        if (spend) cost += num(spend.cost)
      }
      return { cost, input, cacheRead, cacheWrite, output, running, known }
    }

    /** Read the last settled assistant step: speed and a chars-per-token ratio. */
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
          }
        }
        return { speed: null, charsPerToken: tokens > 0 && chars > 0 ? chars / tokens : null }
      }
      return { speed: null, charsPerToken: null }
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
    }

    function Glyph({ path, className }) {
      return h('svg', {
        className: 'dsh-hud-i' + (className ? ' ' + className : ''),
        width: 12,
        height: 12,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
      }, path)
    }

    function Metric({ tone, path, value, unit, unitStrong, title, aria, pulse, children }) {
      return h('span', {
        className: 'dsh-hud-metric',
        'data-tone': tone,
        title,
        'aria-label': aria || title,
        role: 'img',
      },
        h(Glyph, { path, className: pulse ? 'dsh-hud-pulse' : undefined }),
        h('span', { className: 'dsh-hud-v' }, value),
        unit ? h('span', { className: 'dsh-hud-u' + (unitStrong ? ' dsh-hud-ccy' : '') }, unit) : null,
        children)
    }

    function Meter({ percent, level }) {
      const value = Math.max(0, Math.min(100, percent))
      return h('span', { className: 'dsh-hud-bar', 'aria-hidden': 'true' },
        h('i', { style: { width: value + '%', background: level } }))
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
      const format = useCurrency()

      const rows = useSessions((snapshot) => snapshot.byId)
      const running = useSession((snapshot) => snapshot.running === true)
      const nodes = useChat((snapshot) => snapshot.legacy.nodes)
      const partial = useChat((snapshot) => snapshot.legacy.partial)

      const tree = useMemo(() => taskTree(rows, sessionId, catalog), [rows, sessionId, catalog])
      const children = useMemo(() => aggregateChildren(rows, tree), [rows, tree])
      const childCount = Math.max(0, tree.length - 1)
      const taskRunning = running || children.running > 0

      const step = useMemo(() => lastStep(nodes), [nodes])
      const liveChars = useMemo(() => (partial ? textLengthOf(partial.blocks) : 0), [partial])

      const totalCost = (spend ? num(spend.cost) : 0) + children.cost
      const billedInput = (usage
        ? num(usage.uncachedInputTokens) + num(usage.cacheReadTokens) + num(usage.cacheWriteTokens)
        : 0) + children.input + children.cacheRead + children.cacheWrite
      const cacheRead = (usage ? num(usage.cacheReadTokens) : 0) + children.cacheRead
      const cacheHit = billedInput > 0 ? Math.round((cacheRead / billedInput) * 100) : null

      const windowTokens = pressure && pressure.contextWindow > 0 ? pressure.contextWindow : 0
      const usedTokens = pressure
        ? (typeof pressure.projectedTokens === 'number' ? pressure.projectedTokens : pressure.pressureTokens)
        : undefined
      const contextPercent = windowTokens > 0 && typeof usedTokens === 'number'
        ? Math.min(100, Math.round((usedTokens / windowTokens) * 100))
        : null

      const ttft = stats && stats.ttftSteps > 0 ? stats.ttftMs / stats.ttftSteps : null
      const turnSpeed = step.speed !== null
        ? step.speed
        : (stats && stats.decodeMs > 0 ? stats.decodeTokens / (stats.decodeMs / 1000) : null)

      const parentOutput = usage ? num(usage.outputTokens) : 0
      const treeOutput = parentOutput + children.output

      // Live sampling state: the parent's stream is fine-grained (chars), the
      // children only report usage when a step settles, so their token delta
      // is added as a coarse contribution.
      const liveRef = useRef({ chars: liveChars, ratio: 0.55, treeOutput, parentOutput })
      liveRef.current.chars = liveChars
      liveRef.current.ratio = step.charsPerToken || 0.55
      liveRef.current.treeOutput = treeOutput
      liveRef.current.parentOutput = parentOutput
      liveRef.current.taskRunning = taskRunning

      const [rate5, setRate5] = useState(0)

      // Sliding 5-second window: each tick records the tokens produced since
      // the previous tick, drops samples older than 5s, and divides the window
      // sum by 5. Output that stops (thinking, tool calls, a child that is
      // still spinning) therefore tapers to zero instead of snapping to a dash.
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
          const deltaParentTokens = parent - lastParent
          const deltaChildTokens = Math.max(0, (tree - lastTree) - deltaParentTokens)
          lastChars = chars
          lastTree = tree
          lastParent = parent
          lastAt = now

          if (seconds > 0) {
            const parentTokens = deltaChars > 0 ? deltaChars * (liveRef.current.ratio || 0.55) : 0
            const tokens = parentTokens + deltaChildTokens
            if (tokens > 0) samples.push({ at: now, tokens })
          }
          while (samples.length > 0 && now - samples[0].at > 5000) samples.shift()
          const windowTokens = samples.reduce((sum, sample) => sum + sample.tokens, 0)
          const next = samples.length > 0 ? windowTokens / 5 : 0
          // Never fall back to a dash: a number that decays to 0 reads as
          // "no output right now", while 0/- alternation flickers.
          setRate5((previous) => previous * 0.45 + next * 0.55)
        }, 400)
        return () => { clearInterval(id) }
      }, [])

      const hasAny = Boolean(usage || pressure || spend || stats || tree.length > 1 || nodes.length > 0)
      if (!hasAny) return null

      const spendValue = totalCost > 0 ? amount(totalCost, format) : null
      const contextLevel = contextPercent === null
        ? 'var(--dsw-alias-state-idle-primary, #94a3b8)'
        : contextPercent < 60
          ? 'linear-gradient(90deg, #34d399, #2dd4bf)'
          : contextPercent < 85
            ? 'linear-gradient(90deg, #fbbf24, #fb923c)'
            : 'linear-gradient(90deg, #fb7185, #f43f5e)'

      const costTitle = [
        t('cost'),
        childCount > 0 ? t('childrenDetail').split('{total}').join(childCount).split('{running}').join(children.running) : null,
      ].filter(Boolean).join(' · ')

      return h('div', {
        className: 'dsh-hud',
        role: 'group',
        'aria-label': t('label'),
        'data-running': taskRunning ? '1' : undefined,
      },
        h(Metric, {
          tone: 'gold',
          path: PATHS.coin,
          value: spendValue === null ? '–' : spendValue,
          unit: spendValue === null ? null : format.symbol,
          unitStrong: true,
          title: costTitle + (spendValue === null
            ? ''
            : ' · ' + format.symbol + spendValue + (format.symbol === '$' ? '' : ' (≈$' + totalCost.toFixed(2) + ')')),
          aria: t('cost') + ': ' + (spendValue === null ? t('none') : format.symbol + spendValue),
        }),

        h(Metric, {
          tone: 'teal',
          path: PATHS.cache,
          value: cacheHit === null ? '–' : cacheHit + '%',
          title: cacheHit === null
            ? t('cache') + ' · ' + t('none')
            : t('cacheDetail').split('{read}').join(compact(cacheRead)).split('{input}').join(compact(billedInput)),
          aria: t('cache') + ': ' + (cacheHit === null ? t('none') : cacheHit + '%'),
        }),

        h(Metric, {
          tone: 'sky',
          path: PATHS.turn,
          value: turnSpeed === null ? '–' : String(Math.round(turnSpeed)),
          unit: turnSpeed === null ? null : t('unit'),
          title: t('turn'),
          aria: t('turn') + ': ' + (turnSpeed === null ? t('none') : Math.round(turnSpeed) + ' ' + t('unit')),
        }),

        h(Metric, {
          tone: 'orange',
          path: PATHS.live,
          value: String(Math.round(rate5)),
          unit: t('unit'),
          pulse: taskRunning,
          title: t('live'),
          aria: t('live') + ': ' + Math.round(rate5) + ' ' + t('unit'),
        }),

        h(Metric, {
          tone: 'violet',
          path: PATHS.first,
          value: ttft === null ? '–' : duration(ttft),
          title: t('first'),
          aria: t('first') + ': ' + (ttft === null ? t('none') : duration(ttft)),
        }),

        childCount > 0 && h(Metric, {
          tone: 'pink',
          path: PATHS.branch,
          value: String(childCount),
          unit: children.running > 0 ? String(children.running) : null,
          pulse: children.running > 0,
          title: t('childrenDetail').split('{total}').join(childCount).split('{running}').join(children.running),
          aria: t('children') + ': ' + t('childrenDetail').split('{total}').join(childCount).split('{running}').join(children.running),
        }),

        h(Metric, {
          tone: 'gauge',
          path: PATHS.context,
          value: contextPercent === null ? '–' : contextPercent + '%',
          title: contextPercent === null
            ? t('context') + ' · ' + t('none')
            : t('contextDetail').split('{used}').join(compact(usedTokens)).split('{window}').join(compact(windowTokens)),
          aria: t('context') + ': ' + (contextPercent === null ? t('none') : contextPercent + '%'),
        },
          contextPercent !== null && h(Meter, { percent: contextPercent, level: contextLevel })),
      )
    }

    // ── styles ──────────────────────────────────────────────────────────────
    const CSS = [
      '.dsh-hud{display:inline-flex;align-items:center;gap:2px;min-width:0;margin-left:6px;padding-left:10px;box-shadow:inset 1px 0 0 color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 16%,transparent);font:11px/1 inherit;letter-spacing:.01em;color:var(--dsw-alias-label-secondary,#9aa7b8)}',
      '.dsh-hud-metric{display:inline-flex;align-items:center;gap:4px;flex:none;height:22px;padding:0 6px;border-radius:6px;white-space:nowrap;transition:background .15s ease}',
      '.dsh-hud-metric:hover{background:color-mix(in srgb,var(--hud-accent,#8b9bb4) 13%,transparent)}',
      '.dsh-hud-metric[data-tone="gold"]{--hud-accent:#facc15}',
      '.dsh-hud-metric[data-tone="teal"]{--hud-accent:#2dd4bf}',
      '.dsh-hud-metric[data-tone="sky"]{--hud-accent:#38bdf8}',
      '.dsh-hud-metric[data-tone="orange"]{--hud-accent:#fb923c}',
      '.dsh-hud-metric[data-tone="violet"]{--hud-accent:#a78bfa}',
      '.dsh-hud-metric[data-tone="pink"]{--hud-accent:#f472b6}',
      '.dsh-hud-metric[data-tone="gauge"]{--hud-accent:#60a5fa}',
      '.dsh-hud-i{display:block;flex:none;color:var(--hud-accent,var(--dsw-alias-label-secondary,#9aa7b8));opacity:.95}',
      '.dsh-hud-v{color:var(--dsw-alias-label-primary,#f2f2f2);font-weight:600;font-variant-numeric:tabular-nums;font-size:11.5px}',
      '.dsh-hud-u{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.55;font-size:9.5px;font-weight:500;margin-left:-1px}',
      '.dsh-hud-ccy{opacity:.85;font-size:10.5px;font-weight:600;color:var(--hud-accent,#facc15)}',
      '.dsh-hud-bar{position:relative;display:block;width:20px;height:3px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 22%,transparent);flex:none;margin-left:2px}',
      '.dsh-hud-bar>i{display:block;height:100%;border-radius:2px;transition:width .3s ease}',
      '.dsh-hud[data-running="1"] .dsh-hud-pulse{animation:dsh-hud-pulse 1.5s ease-in-out infinite}',
      '@keyframes dsh-hud-pulse{0%,100%{opacity:.95}50%{opacity:.3}}',
      '@media (prefers-reduced-motion:reduce){.dsh-hud[data-running="1"] .dsh-hud-pulse{animation:none}}',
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
        // The projection is priced in USD; the symbol, rate and precision are
        // the cost-meter plugin's own display settings.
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
    }

    exports.name = name
    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
