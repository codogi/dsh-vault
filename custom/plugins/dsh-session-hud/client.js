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
      label: '会话指标',
      cost: '本会话费用（估算）',
      cache: '缓存命中率',
      cacheDetail: '缓存读取 {read} / 输入 {input}',
      turn: '本轮解码速度',
      turnDetail: '{tokens} tokens / {ms}',
      live: '近 5 秒输出速度（按本会话字/token 比估算）',
      first: '首字延迟（平均）',
      context: '上下文占用',
      contextDetail: '已用 {used} / 窗口 {window}',
      none: '暂无数据',
      unit: 't/s',
    }
    const en = {
      label: 'Session metrics',
      cost: 'Session cost (estimated)',
      cache: 'Cache hit rate',
      cacheDetail: 'cache read {read} / prompt {input}',
      turn: 'Decode speed, last turn',
      turnDetail: '{tokens} tokens / {ms}',
      live: 'Output speed over the last 5s (estimated from this session\u2019s chars-per-token)',
      first: 'First-token latency (average)',
      context: 'Context occupancy',
      contextDetail: '{used} used / {window} window',
      none: 'No data yet',
      unit: 't/s',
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
      if (!Number.isFinite(n) || n <= 0) return '0.00'
      if (n < 0.01) return n.toFixed(4)
      if (n < 1) return n.toFixed(3)
      return n.toFixed(2)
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

    // ── derivation ──────────────────────────────────────────────────────────
    /**
     * Read the last settled assistant step: its decode speed and the
     * characters-per-token ratio used to turn live stream growth into a
     * tokens/second estimate.
     */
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
            tokens,
            decodeMs,
            charsPerToken: tokens > 0 && chars > 0 ? chars / tokens : null,
          }
        }
        return { speed: null, tokens, decodeMs: 0, charsPerToken: tokens > 0 && chars > 0 ? chars / tokens : null }
      }
      return { speed: null, tokens: null, decodeMs: 0, charsPerToken: null }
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

    function Metric({ tone, path, value, unit, title, aria, pulse, children }) {
      return h('span', {
        className: 'dsh-hud-metric',
        'data-tone': tone,
        'data-pulse': pulse ? '1' : undefined,
        title,
        'aria-label': aria || title,
        role: 'img',
      },
        h(Glyph, { path, className: pulse ? 'dsh-hud-pulse' : undefined }),
        h('span', { className: 'dsh-hud-v' }, value),
        unit ? h('span', { className: 'dsh-hud-u' }, unit) : null,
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

      const stats = useOptional(useProjection, 'sessionStats')
      const usage = useOptional(useProjection, 'tokenUsage')
      const pressure = useOptional(useProjection, 'contextPressure')
      const spend = useOptional(useProjection, 'costUsage')

      const running = useSession((snapshot) => snapshot.running === true)
      const nodes = useChat((snapshot) => snapshot.legacy.nodes)
      const partial = useChat((snapshot) => snapshot.legacy.partial)

      const step = useMemo(() => lastStep(nodes), [nodes])
      const liveChars = useMemo(() => (partial ? textLengthOf(partial.blocks) : 0), [partial])

      // Rolling 5s output rate. The stream only exposes growing text, so the
      // character delta is converted with the last step's chars-per-token
      // ratio; a step without usage falls back to a mixed-language estimate.
      const liveRef = useRef({ chars: liveChars, ratio: 0.55 })
      liveRef.current.chars = liveChars
      liveRef.current.ratio = step.charsPerToken || 0.55

      const [rate5, setRate5] = useState(null)
      const runningRef = useRef(running)
      runningRef.current = running

      // Sliding 5-second window: every tick records the tokens produced since
      // the previous tick, drops samples older than 5s, and divides the window
      // sum by 5. Output that stops (thinking, tool calls) therefore tapers to
      // zero over five seconds instead of snapping to a dash.
      useEffect(() => {
        const samples = []
        let lastChars = liveRef.current.chars
        let lastAt = Date.now()
        const id = setInterval(() => {
          const now = Date.now()
          const chars = liveRef.current.chars
          const seconds = (now - lastAt) / 1000
          const deltaChars = chars - lastChars
          lastChars = chars
          lastAt = now
          // A new step resets the stream length; start a fresh baseline.
          if (seconds > 0 && deltaChars > 0) {
            samples.push({ at: now, tokens: deltaChars * (liveRef.current.ratio || 0.55) })
          }
          while (samples.length > 0 && now - samples[0].at > 5000) samples.shift()
          const windowTokens = samples.reduce((sum, sample) => sum + sample.tokens, 0)
          const next = samples.length > 0 ? windowTokens / 5 : 0
          setRate5((previous) => {
            if (previous === null) return next
            if (!runningRef.current && next === 0) return null
            // Light smoothing keeps per-tick jitter out of the reading.
            return previous * 0.45 + next * 0.55
          })
        }, 400)
        return () => { clearInterval(id) }
      }, [])

      const billedInput = usage
        ? usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
        : 0
      const cacheHit = usage && billedInput > 0
        ? Math.round((usage.cacheReadTokens / billedInput) * 100)
        : null

      const windowTokens = pressure && pressure.contextWindow > 0 ? pressure.contextWindow : 0
      const usedTokens = pressure
        ? (typeof pressure.projectedTokens === 'number' ? pressure.projectedTokens : pressure.pressureTokens)
        : undefined
      const contextPercent = windowTokens > 0 && typeof usedTokens === 'number'
        ? Math.min(100, Math.round((usedTokens / windowTokens) * 100))
        : null

      const spendValue = spend && typeof spend.cost === 'number' ? money(spend.cost) : null
      const ttft = stats && stats.ttftSteps > 0 ? stats.ttftMs / stats.ttftSteps : null
      // Last settled step first; a window without timing falls back to the
      // whole-session decode rate so the slot never reads empty mid-session.
      const turnSpeed = step.speed !== null
        ? step.speed
        : (stats && stats.decodeMs > 0 ? stats.decodeTokens / (stats.decodeMs / 1000) : null)
      const contextLevel = contextPercent === null
        ? 'var(--dsw-alias-state-idle-primary, #94a3b8)'
        : contextPercent < 60
          ? 'linear-gradient(90deg, #34d399, #2dd4bf)'
          : contextPercent < 85
            ? 'linear-gradient(90deg, #fbbf24, #fb923c)'
            : 'linear-gradient(90deg, #fb7185, #f43f5e)'

      const hasAny = Boolean(usage || pressure || spend || nodes.length > 0)
      if (!hasAny) return null

      return h('div', {
        className: 'dsh-hud',
        role: 'group',
        'aria-label': t('label'),
        'data-running': running ? '1' : undefined,
      },
        h(Metric, {
          tone: 'gold',
          path: PATHS.coin,
          value: spendValue === null ? '–' : '$' + spendValue,
          title: t('cost'),
          aria: t('cost') + ': ' + (spendValue === null ? t('none') : '$' + spendValue),
        }),

        h(Metric, {
          tone: 'teal',
          path: PATHS.cache,
          value: cacheHit === null ? '–' : cacheHit + '%',
          title: cacheHit === null
            ? t('cache') + ' · ' + t('none')
            : t('cacheDetail').split('{read}').join(compact(usage.cacheReadTokens)).split('{input}').join(compact(billedInput)),
          aria: t('cache') + ': ' + (cacheHit === null ? t('none') : cacheHit + '%'),
        }),

        h(Metric, {
          tone: 'sky',
          path: PATHS.turn,
          value: turnSpeed === null ? '–' : String(Math.round(turnSpeed)),
          unit: turnSpeed === null ? null : t('unit'),
          title: turnSpeed === null ? t('turn') + ' · ' + t('none') : t('turn'),
          aria: t('turn') + ': ' + (turnSpeed === null ? t('none') : Math.round(turnSpeed) + ' ' + t('unit')),
        }),

        h(Metric, {
          tone: 'orange',
          path: PATHS.live,
          value: rate5 === null ? '–' : String(Math.round(rate5)),
          unit: rate5 === null ? null : t('unit'),
          pulse: running,
          title: t('live'),
          aria: t('live') + ': ' + (rate5 === null ? t('none') : Math.round(rate5) + ' ' + t('unit')),
        }),

        h(Metric, {
          tone: 'violet',
          path: PATHS.first,
          value: ttft === null ? '–' : duration(ttft),
          title: t('first'),
          aria: t('first') + ': ' + (ttft === null ? t('none') : duration(ttft)),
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
      '.dsh-hud-metric[data-tone="gauge"]{--hud-accent:#60a5fa}',
      '.dsh-hud-i{display:block;flex:none;color:var(--hud-accent,var(--dsw-alias-label-secondary,#9aa7b8));opacity:.95}',
      '.dsh-hud-v{color:var(--dsw-alias-label-primary,#f2f2f2);font-weight:600;font-variant-numeric:tabular-nums;font-size:11.5px}',
      '.dsh-hud-u{color:var(--dsw-alias-label-secondary,#9aa7b8);opacity:.55;font-size:9.5px;font-weight:500;margin-left:-1px}',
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
