window.__ModuleLoader__.load({
  id: 'dsh-session-hud',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    const React = require('react')
    const h = React.createElement
    const { useMemo } = React

    const name = 'dsh-session-hud'
    const inject = ['slots', 'locale']
    const NS = 'dsh-session-hud'
    const STYLE_ID = 'dsh-session-hud/styles'
    const SLOT = 'conversation.session.header.utilities'

    // ── copy ────────────────────────────────────────────────────────────────
    const zh = {
      label: '会话仪表盘',
      'status.running': '运行中',
      'status.waiting': '待确认',
      'status.idle': '空闲',
      'status.error': '上次出错',
      'unit.turns': '轮',
      'unit.steps': '步',
      'unit.calls': '工具',
      'unit.queued': '排队',
      'unit.speed': 't/s',
      'chip.turns': '轮次',
      'chip.time': '耗时',
      'chip.tokens': 'Token',
      'chip.context': '上下文',
      'chip.speed': '解码速度',
      'chip.cost': '会话费用',
      'chip.tools': '工具调用',
      'tip.llm': '模型耗时',
      'tip.tool': '工具耗时',
      'tip.ttft': '首字延迟',
      'tip.output': '输出',
      'tip.input': '输入',
      'tip.cache': '缓存命中',
      'tip.pressure': '已用',
      'tip.window': '窗口',
      'tip.errors': '失败',
      'tip.recent': '最近',
      'tip.turnsSuffix': '轮输出',
      'tip.costNote': '按当前价目表估算',
    }
    const en = {
      label: 'Session HUD',
      'status.running': 'running',
      'status.waiting': 'needs you',
      'status.idle': 'idle',
      'status.error': 'last turn failed',
      'unit.turns': 't',
      'unit.steps': 's',
      'unit.calls': 'tools',
      'unit.queued': 'queued',
      'unit.speed': 't/s',
      'chip.turns': 'Turns',
      'chip.time': 'Time',
      'chip.tokens': 'Tokens',
      'chip.context': 'Context',
      'chip.speed': 'Decode speed',
      'chip.cost': 'Session cost',
      'chip.tools': 'Tool calls',
      'tip.llm': 'Model time',
      'tip.tool': 'Tool time',
      'tip.ttft': 'First token',
      'tip.output': 'Output',
      'tip.input': 'Input',
      'tip.cache': 'Cache hit',
      'tip.pressure': 'Used',
      'tip.window': 'window',
      'tip.errors': 'failed',
      'tip.recent': 'last',
      'tip.turnsSuffix': 'turns output',
      'tip.costNote': 'estimated from the current price table',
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

    function cost(n) {
      if (!Number.isFinite(n) || n <= 0) return null
      if (n < 0.01) return '$' + n.toFixed(4)
      if (n < 1) return '$' + n.toFixed(3)
      return '$' + n.toFixed(2)
    }

    function outputTokensOf(usage) {
      if (typeof usage !== 'object' || usage === null) return null
      const value = usage.outputTokens
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
    }

    /** Read a projection key that a third-party unit may not have registered. */
    function useOptional(useProjection, key) {
      try {
        return useProjection(key)
      } catch {
        return undefined
      }
    }

    // ── derivation ──────────────────────────────────────────────────────────
    /**
     * Fold the loaded conversation window into chart series and tool counts.
     * Whole-session totals come from the `sessionStats` / `tokenUsage`
     * projections; only the per-turn sparkline and the call counters are
     * window-scoped (the window is paged, so it is labelled as "recent").
     */
    function derive(nodes) {
      const byTurnTokens = new Map()
      const byTurnSteps = new Map()
      let calls = 0
      let errors = 0

      for (const node of nodes) {
        if (node.kind === 'tool-result') {
          calls += 1
          if (node.isError) errors += 1
          continue
        }
        if (node.kind !== 'assistant') continue
        byTurnSteps.set(node.turn, (byTurnSteps.get(node.turn) || 0) + 1)
        const out = outputTokensOf(node.usage)
        if (out !== null) byTurnTokens.set(node.turn, (byTurnTokens.get(node.turn) || 0) + out)
      }

      const turns = [...byTurnSteps.keys()].sort((a, b) => a - b).slice(-18)
      let series = turns.map((turn) => byTurnTokens.get(turn) || 0)
      const hasTokens = series.some((value) => value > 0)
      if (!hasTokens) series = turns.map((turn) => byTurnSteps.get(turn) || 0)
      const max = Math.max(1, ...series)

      return { series, max, calls, errors, seriesKind: hasTokens ? 'tokens' : 'steps' }
    }

    // ── primitives ──────────────────────────────────────────────────────────
    function Icon({ path }) {
      return h('svg', {
        className: 'dsh-hud-i',
        width: 12,
        height: 12,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
      }, path)
    }

    const stroke = {
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }

    const icons = {
      turns: h('path', { d: 'M3 4.5h10M3 8h10M3 11.5h6', ...stroke }),
      clock: h(React.Fragment, null,
        h('circle', { cx: 8, cy: 8, r: 5.5, ...stroke }),
        h('path', { d: 'M8 5v3.4l2.2 1.3', ...stroke })),
      tokens: h(React.Fragment, null,
        h('path', { d: 'M5.5 2.5 4 13.5M11 2.5 9.5 13.5M2.5 6h11M2 10h11', ...stroke })),
      gauge: h(React.Fragment, null,
        h('path', { d: 'M2.5 11a5.5 5.5 0 0 1 11 0', ...stroke }),
        h('path', { d: 'M8 11 10.8 7.4', ...stroke })),
      bolt: h('path', { d: 'M8.8 1.8 4 9h3.4l-.6 5.2L12.2 7H8.6l.2-5.2Z', ...stroke }),
      coin: h(React.Fragment, null,
        h('circle', { cx: 8, cy: 8, r: 5.6, ...stroke }),
        h('path', { d: 'M8 4.8v6.4M10.1 6.4c-.5-.7-1.2-1-2.1-1-1 0-1.9.5-1.9 1.4 0 2 4.1 1 4.1 3 0 .9-.9 1.5-2.1 1.5-.9 0-1.7-.3-2.2-1', ...stroke })),
      wrench: h('path', { d: 'M10.6 2.6a3 3 0 0 0-3.9 3.9L2.8 10.4a1.3 1.3 0 0 0 1.9 1.9l3.9-3.9a3 3 0 0 0 3.9-3.9l-1.8 1.8-1.9-.3-.3-1.9 2.1-1.5Z', ...stroke }),
    }

    function Spark({ series, max }) {
      const width = 3
      const gap = 1
      const total = Math.max(1, series.length * (width + gap) - gap)
      return h('svg', {
        className: 'dsh-hud-spark',
        width: total,
        height: 12,
        viewBox: '0 0 ' + total + ' 12',
        'aria-hidden': 'true',
        preserveAspectRatio: 'none',
      }, series.map((value, index) => {
        const height = Math.max(1.5, (value / max) * 12)
        const opacity = 0.34 + (0.66 * (index + 1)) / series.length
        return h('rect', {
          key: index,
          x: index * (width + gap),
          y: 12 - height,
          width,
          height,
          rx: 0.8,
          fill: 'currentColor',
          opacity,
        })
      }))
    }

    function SplitBar({ parts }) {
      const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
      if (total <= 0) return null
      return h('span', { className: 'dsh-hud-split', 'aria-hidden': 'true' },
        parts.map((part, index) => h('i', {
          key: index,
          style: {
            width: Math.max(1, (Math.max(0, part.value) / total) * 30),
            background: part.color,
          },
        })))
    }

    function Bar({ percent, level }) {
      const width = Math.max(0, Math.min(100, percent))
      return h('span', { className: 'dsh-hud-bar', 'aria-hidden': 'true' },
        h('i', { style: { width: width + '%', background: level } }))
    }

    function StatusChip({ tone, label, queued }) {
      return h('span', {
        className: 'dsh-hud-status',
        'data-tone': tone,
        title: label + (queued ? ' · ' + queued + ' ' + t('unit.queued') : ''),
      },
        h('span', { className: 'dsh-hud-dot', 'aria-hidden': 'true' }),
        h('span', { className: 'dsh-hud-status-label' }, label),
        queued > 0 && h('span', { className: 'dsh-hud-u' }, queued))
    }

    function Chip({ id, tone, title, children, optional }) {
      return h('span', {
        className: 'dsh-hud-chip',
        'data-tone': tone,
        'data-opt': optional || undefined,
        title,
      }, children)
    }

    // ── the strip ───────────────────────────────────────────────────────────
    function SessionHud(props) {
      const useProjection = props.useProjection
      const useChat = props.useChat
      const useSession = props.useSession
      const useSessionStatus = props.useSessionStatus
      const sessionId = props.sessionId

      const stats = useOptional(useProjection, 'sessionStats')
      const usage = useOptional(useProjection, 'tokenUsage')
      const pressure = useOptional(useProjection, 'contextPressure')
      const spend = useOptional(useProjection, 'costUsage')

      // Primitive selectors: no object identity to break getSnapshot caching.
      const running = useSession((snapshot) => snapshot.running === true)
      const queued = useSession((snapshot) => snapshot.pendingSubmissions.length)
      const lastError = useSession((snapshot) => snapshot.lastAgentError)
      const waiting = useSessionStatus((map) => {
        if (sessionId === undefined) return false
        const status = map.get(sessionId)
        return Boolean(status && status.pendingInteraction)
      })
      const nodes = useChat((snapshot) => snapshot.legacy.nodes)

      const fold = useMemo(() => derive(nodes), [nodes])

      let tone = 'idle'
      let statusLabel = t('status.idle')
      if (waiting) {
        tone = 'wait'
        statusLabel = t('status.waiting')
      } else if (running) {
        tone = 'run'
        statusLabel = t('status.running')
      } else if (lastError) {
        tone = 'err'
        statusLabel = t('status.error')
      }

      const totalTokens = usage
        ? usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens + usage.outputTokens
        : null
      const billedInput = usage
        ? usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
        : 0
      const cacheHit = usage && billedInput > 0
        ? Math.round((usage.cacheReadTokens / billedInput) * 100)
        : null

      const wallMs = stats ? stats.llmMs + stats.toolMs : 0
      const speed = stats && stats.decodeMs > 0 ? stats.decodeTokens / (stats.decodeMs / 1000) : null
      const windowTokens = pressure && pressure.contextWindow > 0 ? pressure.contextWindow : 0
      const usedTokens = pressure
        ? (typeof pressure.projectedTokens === 'number' ? pressure.projectedTokens : pressure.pressureTokens)
        : undefined
      const contextPercent = windowTokens > 0 && typeof usedTokens === 'number'
        ? Math.min(100, Math.round((usedTokens / windowTokens) * 100))
        : null
      const money = spend && typeof spend.cost === 'number' ? cost(spend.cost) : null

      if (!stats && !usage && fold.series.length === 0) return null

      const turnsText = stats
        ? String(stats.turns) + ' ' + t('unit.turns') + ' · ' + stats.steps + ' ' + t('unit.steps')
        : null
      const turnsTitle = stats
        ? [t('chip.turns'), turnsText].join(' · ')
        : null

      const timeTitle = stats
        ? [
          t('tip.llm') + ' ' + duration(stats.llmMs),
          t('tip.tool') + ' ' + duration(stats.toolMs),
          stats.ttftSteps > 0 ? t('tip.ttft') + ' ' + duration(stats.ttftMs / stats.ttftSteps) : null,
        ].filter(Boolean).join(' · ')
        : null

      const tokenTitle = usage
        ? [
          t('tip.output') + ' ' + compact(usage.outputTokens),
          t('tip.input') + ' ' + compact(usage.uncachedInputTokens),
          cacheHit !== null ? t('tip.cache') + ' ' + cacheHit + '%' : null,
          fold.series.length > 0 ? t('tip.recent') + ' ' + fold.series.length + ' ' + t('tip.turnsSuffix') : null,
        ].filter(Boolean).join(' · ')
        : null

      const contextTitle = contextPercent !== null
        ? t('chip.context') + ' · ' + t('tip.pressure') + ' ' + compact(usedTokens) + ' / ' + compact(windowTokens)
        : t('chip.context')

      const contextLevel = contextPercent === null
        ? 'var(--dsw-alias-state-idle-primary, #94a3b8)'
        : contextPercent < 60
          ? 'linear-gradient(90deg, #34d399, #2dd4bf)'
          : contextPercent < 85
            ? 'linear-gradient(90deg, #fbbf24, #fb923c)'
            : 'linear-gradient(90deg, #fb7185, #f43f5e)'

      const toolTitle = fold.calls > 0
        ? t('chip.tools') + ' · ' + fold.calls + (fold.errors > 0 ? ' · ' + t('tip.errors') + ' ' + fold.errors : '')
        : null

      return h('div', {
        className: 'dsh-hud',
        role: 'group',
        'aria-label': t('label'),
        'data-hud': 'session',
      },
        h(StatusChip, { tone, label: statusLabel, queued }),

        turnsText !== null && h(Chip, {
          tone: 'sky',
          title: turnsTitle,
          children: [
            h(Icon, { key: 'i', path: icons.turns }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, stats.turns),
            h('span', { key: 'a', className: 'dsh-hud-u' }, t('unit.turns')),
            h('span', { key: 's', className: 'dsh-hud-sep' }, '·'),
            h('span', { key: 'b', className: 'dsh-hud-v' }, stats.steps),
            h('span', { key: 'c', className: 'dsh-hud-u' }, t('unit.steps')),
          ],
        }),

        wallMs > 0 && h(Chip, {
          tone: 'violet',
          title: timeTitle,
          children: [
            h(Icon, { key: 'i', path: icons.clock }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, duration(wallMs)),
            h(SplitBar, {
              key: 'bar',
              parts: [
                { value: stats.llmMs, color: '#a78bfa' },
                { value: stats.toolMs, color: '#fbbf24' },
              ],
            }),
          ],
        }),

        totalTokens !== null && h(Chip, {
          tone: 'teal',
          title: tokenTitle,
          children: [
            h(Icon, { key: 'i', path: icons.tokens }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, compact(totalTokens)),
            cacheHit !== null && h('span', { key: 'c', className: 'dsh-hud-u' }, cacheHit + '%'),
            fold.series.length > 1 && h(Spark, { key: 's', series: fold.series, max: fold.max }),
          ],
        }),

        contextPercent !== null && h(Chip, {
          tone: 'gauge',
          title: contextTitle,
          children: [
            h(Icon, { key: 'i', path: icons.gauge }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, contextPercent + '%'),
            h(Bar, { key: 'b', percent: contextPercent, level: contextLevel }),
          ],
        }),

        speed !== null && h(Chip, {
          tone: 'orange',
          title: t('chip.speed'),
          optional: 2,
          children: [
            h(Icon, { key: 'i', path: icons.bolt }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, String(Math.round(speed))),
            h('span', { key: 'u', className: 'dsh-hud-u' }, t('unit.speed')),
          ],
        }),

        money !== null && h(Chip, {
          tone: 'gold',
          title: t('chip.cost') + ' · ' + t('tip.costNote'),
          optional: 1,
          children: [
            h(Icon, { key: 'i', path: icons.coin }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, money),
          ],
        }),

        fold.calls > 0 && h(Chip, {
          tone: fold.errors > 0 ? 'pink' : 'slate',
          title: toolTitle,
          optional: 2,
          children: [
            h(Icon, { key: 'i', path: icons.wrench }),
            h('span', { key: 'v', className: 'dsh-hud-v' }, fold.calls),
            fold.errors > 0 && h('span', { key: 'e', className: 'dsh-hud-err' }, fold.errors),
          ],
        }),
      )
    }

    // ── styles ──────────────────────────────────────────────────────────────
    const CSS = [
      '.dsh-hud{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;font:11px/1 inherit;letter-spacing:.01em;color:var(--dsw-alias-label-secondary)}',
      '.dsh-hud-chip{display:inline-flex;align-items:center;gap:5px;flex:none;height:22px;padding:0 7px;border-radius:6px;border:1px solid color-mix(in srgb,var(--hud-accent,#8b9bb4) 26%,transparent);background:color-mix(in srgb,var(--hud-accent,#8b9bb4) 9%,var(--dsw-alias-bg-layer-1,#1c1c1c));white-space:nowrap;transition:background .15s ease,border-color .15s ease}',
      '.dsh-hud-chip:hover{background:color-mix(in srgb,var(--hud-accent,#8b9bb4) 17%,var(--dsw-alias-bg-layer-1,#1c1c1c));border-color:color-mix(in srgb,var(--hud-accent,#8b9bb4) 48%,transparent)}',
      '.dsh-hud-i{display:block;flex:none;color:var(--hud-accent,var(--dsw-alias-label-secondary,#9aa7b8))}',
      '.dsh-hud-v{color:var(--dsw-alias-label-primary,#f2f2f2);font-weight:600;font-variant-numeric:tabular-nums}',
      '.dsh-hud-u{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.66;font-size:10px;font-weight:500}',
      '.dsh-hud-sep{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.4;margin:0 -1px}',
      '.dsh-hud-err{color:#fb7185;font-weight:700;font-variant-numeric:tabular-nums}',
      '.dsh-hud-status{display:inline-flex;align-items:center;gap:5px;flex:none;height:22px;padding:0 8px 0 7px;border-radius:6px;border:1px solid color-mix(in srgb,var(--hud-accent,#8b9bb4) 30%,transparent);background:color-mix(in srgb,var(--hud-accent,#8b9bb4) 12%,var(--dsw-alias-bg-layer-1,#1c1c1c));color:var(--hud-accent,#8b9bb4);font-weight:600}',
      '.dsh-hud-status-label{color:var(--hud-accent,#8b9bb4)}',
      '.dsh-hud-dot{width:6px;height:6px;border-radius:50%;flex:none;background:currentColor;box-shadow:0 0 6px currentColor}',
      '.dsh-hud-status[data-tone="run"] .dsh-hud-dot{animation:dsh-hud-pulse 1.6s ease-in-out infinite}',
      '.dsh-hud-spark{color:var(--hud-accent,#2dd4bf);flex:none;margin-left:1px;opacity:.95}',
      '.dsh-hud-split{display:inline-flex;gap:1px;align-items:center;height:5px;border-radius:2px;overflow:hidden;margin-left:1px;opacity:.9}',
      '.dsh-hud-split>i{display:block;height:100%}',
      '.dsh-hud-bar{position:relative;display:block;width:26px;height:4px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 22%,transparent);flex:none}',
      '.dsh-hud-bar>i{display:block;height:100%;border-radius:2px;transition:width .3s ease}',
      '.dsh-hud [data-tone="run"]{--hud-accent:var(--dsw-alias-state-success-primary,#34d399)}',
      '.dsh-hud [data-tone="wait"]{--hud-accent:var(--dsw-alias-state-warn-primary,#fbbf24)}',
      '.dsh-hud [data-tone="err"]{--hud-accent:var(--dsw-alias-state-error-primary,#fb7185)}',
      '.dsh-hud [data-tone="idle"]{--hud-accent:var(--dsw-alias-state-idle-primary,#94a3b8)}',
      '.dsh-hud [data-tone="sky"]{--hud-accent:#38bdf8}',
      '.dsh-hud [data-tone="violet"]{--hud-accent:#a78bfa}',
      '.dsh-hud [data-tone="teal"]{--hud-accent:#2dd4bf}',
      '.dsh-hud [data-tone="gauge"]{--hud-accent:#60a5fa}',
      '.dsh-hud [data-tone="orange"]{--hud-accent:#fb923c}',
      '.dsh-hud [data-tone="gold"]{--hud-accent:#facc15}',
      '.dsh-hud [data-tone="pink"]{--hud-accent:#f472b6}',
      '.dsh-hud [data-tone="slate"]{--hud-accent:#94a3b8}',
      '@keyframes dsh-hud-pulse{0%,100%{opacity:1}50%{opacity:.35}}',
      '@container (max-width:1050px){.dsh-hud [data-opt="1"]{display:none}}',
      '@container (max-width:900px){.dsh-hud [data-opt="2"]{display:none}.dsh-hud-spark{display:none}}',
      '@container (max-width:760px){.dsh-hud-status-label{display:none}}',
      '@media (prefers-reduced-motion:reduce){.dsh-hud-status[data-tone="run"] .dsh-hud-dot{animation:none}}',
    ].join('\n')

    function installStyles() {
      try {
        if (document.getElementById(STYLE_ID)) return
        const tag = document.createElement('style')
        tag.id = STYLE_ID
        tag.dataset.plugin = 'dsh-session-hud'
        tag.textContent = CSS
        document.head.appendChild(tag)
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
