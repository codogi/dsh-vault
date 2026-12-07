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

    // ── copy ────────────────────────────────────────────────────────────────
    const zh = {
      label: '会话仪表盘',
      'status.running': '运行中',
      'status.waiting': '待确认',
      'status.idle': '空闲',
      'status.error': '上轮失败',
      'unit.turns': '轮',
      'unit.steps': '步',
      'unit.speed': 't/s',
      'unit.queued': '条排队',
      'section.status': '状态',
      'section.time': '耗时',
      'section.tokens': 'Token',
      'section.context': '上下文',
      'section.tools': '工具',
      'section.cost': '费用',
      'section.turns': '逐轮输出',
      'row.llm': '模型',
      'row.tool': '工具',
      'row.ttft': '首字延迟',
      'row.speed': '解码速度',
      'row.input': '输入',
      'row.output': '输出',
      'row.cache': '缓存命中',
      'row.pressure': '已用',
      'row.window': '窗口',
      'row.calls': '调用',
      'row.errors': '失败',
      'row.queue': '排队',
      'row.total': '合计',
      'row.estimated': '估算',
      'empty': '还没有可统计的会话数据',
      'hint': '点击查看明细',
    }
    const en = {
      label: 'Session HUD',
      'status.running': 'running',
      'status.waiting': 'needs you',
      'status.idle': 'idle',
      'status.error': 'last turn failed',
      'unit.turns': 't',
      'unit.steps': 's',
      'unit.speed': 't/s',
      'unit.queued': 'queued',
      'section.status': 'Status',
      'section.time': 'Time',
      'section.tokens': 'Tokens',
      'section.context': 'Context',
      'section.tools': 'Tools',
      'section.cost': 'Cost',
      'section.turns': 'Output per turn',
      'row.llm': 'Model',
      'row.tool': 'Tools',
      'row.ttft': 'First token',
      'row.speed': 'Decode speed',
      'row.input': 'Input',
      'row.output': 'Output',
      'row.cache': 'Cache hit',
      'row.pressure': 'Used',
      'row.window': 'window',
      'row.calls': 'calls',
      'row.errors': 'failed',
      'row.queue': 'queued',
      'row.total': 'total',
      'row.estimated': 'estimated',
      'empty': 'No session figures yet',
      'hint': 'Click for details',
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

    function money(n) {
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
     * Fold the loaded conversation window into the per-turn chart and the tool
     * counters. Whole-session totals come from the `sessionStats` / `tokenUsage`
     * projections; only these two figures are window-scoped, and the chart says
     * so ("last N turns").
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
      return { series, max: Math.max(1, ...series), calls, errors }
    }

    // ── atoms ───────────────────────────────────────────────────────────────
    const stroke = {
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }

    const PATHS = {
      turns: h('path', { d: 'M3 4.5h10M3 8h10M3 11.5h6', ...stroke }),
      clock: h(React.Fragment, null,
        h('circle', { cx: 8, cy: 8, r: 5.5, ...stroke }),
        h('path', { d: 'M8 5v3.4l2.2 1.3', ...stroke })),
      tokens: h('path', { d: 'M5.5 2.5 4 13.5M11 2.5 9.5 13.5M2.5 6h11M2 10h11', ...stroke }),
      gauge: h(React.Fragment, null,
        h('path', { d: 'M2.5 11a5.5 5.5 0 0 1 11 0', ...stroke }),
        h('path', { d: 'M8 11 10.8 7.4', ...stroke })),
      coin: h(React.Fragment, null,
        h('circle', { cx: 8, cy: 8, r: 5.6, ...stroke }),
        h('path', { d: 'M8 4.8v6.4M10.1 6.4c-.5-.7-1.2-1-2.1-1-1 0-1.9.5-1.9 1.4 0 2 4.1 1 4.1 3 0 .9-.9 1.5-2.1 1.5-.9 0-1.7-.3-2.2-1', ...stroke })),
      bolt: h('path', { d: 'M8.8 1.8 4 9h3.4l-.6 5.2L12.2 7H8.6l.2-5.2Z', ...stroke }),
      wrench: h('path', { d: 'M10.6 2.6a3 3 0 0 0-3.9 3.9L2.8 10.4a1.3 1.3 0 0 0 1.9 1.9l3.9-3.9a3 3 0 0 0 3.9-3.9l-1.8 1.8-1.9-.3-.3-1.9 2.1-1.5Z', ...stroke }),
      chevron: h('path', { d: 'm4.5 6.5 3.5 3.5 3.5-3.5', ...stroke }),
    }

    function Glyph({ path, size }) {
      return h('svg', {
        className: 'dsh-hud-i',
        width: size || 12,
        height: size || 12,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
      }, path)
    }

    function Spark({ series, max, height, width }) {
      const barWidth = width || 3
      const gap = 1
      const total = Math.max(1, series.length * (barWidth + gap) - gap)
      return h('svg', {
        className: 'dsh-hud-spark',
        width: total,
        height: height || 12,
        viewBox: '0 0 ' + total + ' ' + (height || 12),
        'aria-hidden': 'true',
        preserveAspectRatio: 'none',
      }, series.map((value, index) => {
        const barHeight = Math.max(1.5, (value / max) * (height || 12))
        const opacity = 0.34 + (0.66 * (index + 1)) / series.length
        return h('rect', {
          key: index,
          x: index * (barWidth + gap),
          y: (height || 12) - barHeight,
          width: barWidth,
          height: barHeight,
          rx: 0.8,
          fill: 'currentColor',
          opacity,
        })
      }))
    }

    function SplitBar({ parts, width }) {
      const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
      if (total <= 0) return null
      return h('span', { className: 'dsh-hud-split', 'aria-hidden': 'true' },
        parts.map((part, index) => h('i', {
          key: index,
          style: {
            width: Math.max(1, (Math.max(0, part.value) / total) * (width || 30)),
            background: part.color,
          },
        })))
    }

    function Meter({ percent, level, width }) {
      const value = Math.max(0, Math.min(100, percent))
      return h('span', { className: 'dsh-hud-bar', style: { width: (width || 26) + 'px' }, 'aria-hidden': 'true' },
        h('i', { style: { width: value + '%', background: level } }))
    }

    function Row({ label, value, tone }) {
      return h('div', { className: 'dsh-hud-row' },
        h('span', { className: 'dsh-hud-row-label' }, label),
        h('span', { className: 'dsh-hud-row-value', 'data-tone': tone || undefined }, value))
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
      const [open, setOpen] = useState(false)
      const [rowWidth, setRowWidth] = useState(0)
      const rootRef = useRef(null)

      // The strip sits in a flex:none utility cluster: the wider it is, the
      // narrower the session title becomes. Measure the header row and drop
      // optional segments instead of letting the title disappear.
      useEffect(() => {
        const root = rootRef.current
        const row = root && root.parentElement ? root.parentElement.parentElement : null
        if (!row) return undefined
        const measure = () => setRowWidth(row.clientWidth)
        measure()
        if (typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(measure)
        observer.observe(row)
        return () => { observer.disconnect() }
      }, [])

      const density = rowWidth >= 980 ? 'full' : rowWidth >= 760 ? 'medium' : 'minimal'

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
      const spendText = spend && typeof spend.cost === 'number' ? money(spend.cost) : null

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

      const hasAny = Boolean(stats || usage || pressure || fold.series.length > 0)
      if (!hasAny) return null

      const contextLevel = contextPercent === null
        ? 'var(--dsw-alias-state-idle-primary, #94a3b8)'
        : contextPercent < 60
          ? 'linear-gradient(90deg, #34d399, #2dd4bf)'
          : contextPercent < 85
            ? 'linear-gradient(90deg, #fbbf24, #fb923c)'
            : 'linear-gradient(90deg, #fb7185, #f43f5e)'

      const label = [
        statusLabel,
        stats ? stats.turns + ' ' + t('unit.turns') + ' · ' + stats.steps + ' ' + t('unit.steps') : null,
      ].filter(Boolean).join(' · ')

      return h('span', {
        className: 'dsh-hud',
        ref: rootRef,
        'data-tone': tone,
        'data-open': open ? '1' : undefined,
      },
        h('button', {
          type: 'button',
          className: 'dsh-hud-trigger',
          'aria-expanded': open,
          'aria-label': t('label') + (label ? ' · ' + label : ''),
          title: t('label') + ' · ' + t('hint'),
          onClick: () => setOpen((value) => !value),
        },
          h('span', { className: 'dsh-hud-dot', 'aria-hidden': 'true' }),
          density === 'full' && h('span', { className: 'dsh-hud-status-label' }, statusLabel),

          stats && h('span', {
            className: 'dsh-hud-seg',
            'data-tone': 'sky',
            title: stats.turns + ' ' + t('unit.turns') + ' · ' + stats.steps + ' ' + t('unit.steps'),
          },
            h(Glyph, { path: PATHS.turns }),
            h('span', { className: 'dsh-hud-v' }, stats.turns),
            density !== 'minimal' && h('span', { className: 'dsh-hud-u' }, t('unit.turns')),
            h('span', { className: 'dsh-hud-sep' }, '·'),
            h('span', { className: 'dsh-hud-v' }, stats.steps),
            density !== 'minimal' && h('span', { className: 'dsh-hud-u' }, t('unit.steps'))),

          totalTokens !== null && h('span', { className: 'dsh-hud-seg', 'data-tone': 'teal' },
            h(Glyph, { path: PATHS.tokens }),
            h('span', { className: 'dsh-hud-v' }, compact(totalTokens)),
            cacheHit !== null && h('span', { className: 'dsh-hud-u' }, cacheHit + '%'),
            fold.series.length > 1 && h(Spark, { series: fold.series, max: fold.max })),

          contextPercent !== null && h('span', { className: 'dsh-hud-seg', 'data-tone': 'gauge' },
            h(Glyph, { path: PATHS.gauge }),
            h('span', { className: 'dsh-hud-v' }, contextPercent + '%'),
            h(Meter, { percent: contextPercent, level: contextLevel })),

          wallMs > 0 && density === 'full' && h('span', { className: 'dsh-hud-seg', 'data-tone': 'violet' },
            h(Glyph, { path: PATHS.clock }),
            h('span', { className: 'dsh-hud-v' }, duration(wallMs))),

          spendText !== null && density === 'full' && h('span', { className: 'dsh-hud-seg', 'data-tone': 'gold' },
            h(Glyph, { path: PATHS.coin }),
            h('span', { className: 'dsh-hud-v' }, spendText)),

          fold.errors > 0 && h('span', { className: 'dsh-hud-seg', 'data-tone': 'pink' },
            h(Glyph, { path: PATHS.wrench }),
            h('span', { className: 'dsh-hud-v' }, fold.errors)),

          h('svg', {
            className: 'dsh-hud-chev',
            width: 10,
            height: 10,
            viewBox: '0 0 16 16',
            fill: 'none',
            'aria-hidden': 'true',
          }, PATHS.chevron),
        ),

        open && h('div', {
          className: 'dsh-hud-panel',
          role: 'dialog',
          'aria-label': t('label'),
        },
          h('div', { className: 'dsh-hud-panel-head' },
            h('span', { className: 'dsh-hud-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'dsh-hud-panel-title' }, statusLabel),
            queued > 0 && h('span', { className: 'dsh-hud-badge' }, queued + ' ' + t('unit.queued'))),

          h('div', { className: 'dsh-hud-panel-section' },
            h('span', { className: 'dsh-hud-section-title' }, t('section.turns'))),
          h('div', { className: 'dsh-hud-chart' },
            fold.series.length > 1
              ? h(Spark, { series: fold.series, max: fold.max, height: 34, width: 8 })
              : h('span', { className: 'dsh-hud-empty' }, t('empty'))),
          stats && h('div', { className: 'dsh-hud-panel-inline' },
            h('span', null, stats.turns + ' ' + t('unit.turns')),
            h('span', { className: 'dsh-hud-sep' }, '·'),
            h('span', null, stats.steps + ' ' + t('unit.steps'))),

          stats && h('div', { className: 'dsh-hud-panel-section' },
            h('span', { className: 'dsh-hud-section-title' }, t('section.time')),
            h(SplitBar, {
              width: 120,
              parts: [
                { value: stats.llmMs, color: '#a78bfa' },
                { value: stats.toolMs, color: '#fbbf24' },
              ],
            })),
          stats && h('div', { className: 'dsh-hud-rows' },
            h(Row, { label: t('row.llm'), value: duration(stats.llmMs), tone: 'violet' }),
            h(Row, { label: t('row.tool'), value: duration(stats.toolMs), tone: 'gold' }),
            stats.ttftSteps > 0 && h(Row, {
              label: t('row.ttft'),
              value: duration(stats.ttftMs / stats.ttftSteps),
              tone: 'sky',
            }),
            speed !== null && h(Row, { label: t('row.speed'), value: Math.round(speed) + ' ' + t('unit.speed'), tone: 'orange' })),

          usage && h('div', { className: 'dsh-hud-panel-section' },
            h('span', { className: 'dsh-hud-section-title' }, t('section.tokens'))),
          usage && h('div', { className: 'dsh-hud-rows' },
            h(Row, { label: t('row.input'), value: compact(usage.uncachedInputTokens), tone: 'teal' }),
            h(Row, { label: t('row.output'), value: compact(usage.outputTokens), tone: 'teal' }),
            cacheHit !== null && h(Row, { label: t('row.cache'), value: cacheHit + '%', tone: 'teal' })),

          contextPercent !== null && h('div', { className: 'dsh-hud-panel-section' },
            h('span', { className: 'dsh-hud-section-title' }, t('section.context')),
            h(Meter, { percent: contextPercent, level: contextLevel, width: 120 })),
          contextPercent !== null && h('div', { className: 'dsh-hud-rows' },
            h(Row, { label: t('row.pressure'), value: compact(usedTokens) }),
            h(Row, { label: t('row.window'), value: compact(windowTokens) })),

          (fold.calls > 0 || spendText !== null) && h('div', { className: 'dsh-hud-panel-section' },
            h('span', { className: 'dsh-hud-section-title' },
              [fold.calls > 0 ? t('section.tools') : null, spendText !== null ? t('section.cost') : null].filter(Boolean).join(' · '))),
          h('div', { className: 'dsh-hud-rows' },
            fold.calls > 0 && h(Row, { label: t('row.calls'), value: String(fold.calls), tone: 'slate' }),
            fold.errors > 0 && h(Row, { label: t('row.errors'), value: String(fold.errors), tone: 'pink' }),
            spendText !== null && h(Row, { label: t('row.estimated'), value: spendText, tone: 'gold' })),
        ),
      )
    }

    // ── styles ──────────────────────────────────────────────────────────────
    const CSS = [
      '.dsh-hud{position:relative;display:inline-flex;align-items:center;min-width:0;max-width:min(58%,520px);font:11px/1 inherit;letter-spacing:.01em;color:var(--dsw-alias-label-secondary);z-index:3}',
      '.dsh-hud-trigger{display:inline-flex;align-items:center;gap:0;min-width:0;max-width:100%;height:24px;padding:0 8px;border-radius:7px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 16%,transparent);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#1c1c1c) 78%,transparent);color:var(--dsw-alias-label-secondary,#9aa7b8);font:inherit;cursor:pointer;overflow:hidden;white-space:nowrap;transition:background .15s ease,border-color .15s ease}',
      '.dsh-hud-trigger:hover{background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#1c1c1c) 92%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#6dbf8c) 34%,transparent)}',
      '.dsh-hud-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#6dbf8c);outline-offset:2px}',
      '.dsh-hud[data-open="1"] .dsh-hud-trigger{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#6dbf8c) 46%,transparent)}',
      '.dsh-hud-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--hud-accent,var(--dsw-alias-state-idle-primary,#94a3b8));box-shadow:0 0 6px var(--hud-accent,transparent);margin-right:5px}',
      '.dsh-hud[data-tone="run"]{--hud-accent:var(--dsw-alias-state-success-primary,#34d399)}',
      '.dsh-hud[data-tone="wait"]{--hud-accent:var(--dsw-alias-state-warn-primary,#fbbf24)}',
      '.dsh-hud[data-tone="err"]{--hud-accent:var(--dsw-alias-state-error-primary,#fb7185)}',
      '.dsh-hud[data-tone="idle"]{--hud-accent:var(--dsw-alias-state-idle-primary,#94a3b8)}',
      '.dsh-hud[data-tone="run"] .dsh-hud-dot{animation:dsh-hud-pulse 1.6s ease-in-out infinite}',
      '.dsh-hud-status-label{color:var(--hud-accent,var(--dsw-alias-label-secondary,#9aa7b8));font-weight:600;margin-right:2px}',
      '.dsh-hud-seg{display:inline-flex;align-items:center;gap:4px;flex:none;padding-left:7px;margin-left:7px;border-left:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 16%,transparent)}',
      '.dsh-hud-seg[data-tone="sky"]{--hud-seg:#38bdf8}',
      '.dsh-hud-seg[data-tone="teal"]{--hud-seg:#2dd4bf}',
      '.dsh-hud-seg[data-tone="gauge"]{--hud-seg:#60a5fa}',
      '.dsh-hud-seg[data-tone="violet"]{--hud-seg:#a78bfa}',
      '.dsh-hud-seg[data-tone="gold"]{--hud-seg:#facc15}',
      '.dsh-hud-seg[data-tone="pink"]{--hud-seg:#f472b6}',
      '.dsh-hud-seg[data-tone="slate"]{--hud-seg:#94a3b8}',
      '.dsh-hud-i{display:block;flex:none;color:var(--hud-seg,var(--dsw-alias-label-secondary,#9aa7b8))}',
      '.dsh-hud-v{color:var(--dsw-alias-label-primary,#f2f2f2);font-weight:600;font-variant-numeric:tabular-nums}',
      '.dsh-hud-u{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.6;font-size:10px;font-weight:500}',
      '.dsh-hud-sep{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.4;margin:0 -1px}',
      '.dsh-hud-spark{color:var(--hud-seg,#2dd4bf);flex:none;margin-left:2px;opacity:.95}',
      '.dsh-hud-split{display:inline-flex;gap:1px;align-items:center;height:5px;border-radius:2px;overflow:hidden;opacity:.95;flex:none}',
      '.dsh-hud-split>i{display:block;height:100%}',
      '.dsh-hud-bar{position:relative;display:block;height:4px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 20%,transparent);flex:none;margin-left:2px}',
      '.dsh-hud-bar>i{display:block;height:100%;border-radius:2px;transition:width .3s ease}',
      '.dsh-hud-chev{flex:none;margin-left:5px;opacity:.55;color:var(--dsw-alias-label-secondary,#9aa7b8);transition:transform .15s ease}',
      '.dsh-hud[data-open="1"] .dsh-hud-chev{transform:rotate(180deg)}',
      '.dsh-hud-panel{position:absolute;top:calc(100% + 6px);right:0;width:272px;max-height:min(70vh,520px);overflow:auto;padding:10px 12px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,#3a3a3a);background:var(--dsw-alias-bg-overlay,#151515);box-shadow:0 16px 44px rgba(0,0,0,.45);font:11px/1.45 inherit;color:var(--dsw-alias-label-secondary,#9aa7b8);z-index:80;cursor:default}',
      '.dsh-hud-panel-head{display:flex;align-items:center;gap:6px;margin-bottom:8px}',
      '.dsh-hud-panel-title{color:var(--hud-accent,var(--dsw-alias-label-primary,#f2f2f2));font-weight:600;font-size:12px}',
      '.dsh-hud-badge{margin-left:auto;padding:1px 6px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#fbbf24) 16%,transparent);color:var(--dsw-alias-state-warn-primary,#fbbf24);font-size:10px}',
      '.dsh-hud-panel-section{display:flex;align-items:center;gap:8px;margin:10px 0 4px}',
      '.dsh-hud-section-title{color:var(--dsw-alias-label-primary,#f2f2f2);font-size:10px;letter-spacing:.08em;text-transform:uppercase;opacity:.75;flex:none}',
      '.dsh-hud-panel-section::after{content:"";flex:1;height:1px;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#9aa7b8) 14%,transparent)}',
      '.dsh-hud-chart{display:flex;align-items:flex-end;min-height:36px;color:#2dd4bf;margin:2px 0 2px}',
      '.dsh-hud-panel-inline{display:flex;align-items:center;gap:5px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,#9aa7b8)}',
      '.dsh-hud-rows{display:flex;flex-direction:column;gap:3px}',
      '.dsh-hud-row{display:flex;align-items:baseline;gap:8px}',
      '.dsh-hud-row-label{flex:none;color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.85}',
      '.dsh-hud-row-value{margin-left:auto;color:var(--dsw-alias-label-primary,#f2f2f2);font-variant-numeric:tabular-nums;font-weight:600}',
      '.dsh-hud-row-value[data-tone="violet"]{color:#a78bfa}',
      '.dsh-hud-row-value[data-tone="gold"]{color:#facc15}',
      '.dsh-hud-row-value[data-tone="sky"]{color:#38bdf8}',
      '.dsh-hud-row-value[data-tone="orange"]{color:#fb923c}',
      '.dsh-hud-row-value[data-tone="teal"]{color:#2dd4bf}',
      '.dsh-hud-row-value[data-tone="pink"]{color:#f472b6}',
      '.dsh-hud-row-value[data-tone="slate"]{color:#94a3b8}',
      '.dsh-hud-empty{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.6}',
      '@keyframes dsh-hud-pulse{0%,100%{opacity:1}50%{opacity:.35}}',
      '@media (prefers-reduced-motion:reduce){.dsh-hud[data-tone="run"] .dsh-hud-dot{animation:none}}',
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
