// Read-only rotation timeline (stage 3 of the timeline plan): a time axis, one track of hits per character and one
// track per buff / debuff / condition, grouped by type, as the rotation sets them hit by hit. A buff counts for a hit
// only when its window covers the hit's moment, which is how the totals above are computed.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Rotation, RotationResult } from '../core/engine/rotation'
import type { Lang, TeamCtx } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import buffWindows from '../data/buffWindows.json'
import type { CondRow } from './calc'
import { fmtInt } from './i18n'
import { imgUrl } from './icons'

type BuffInfo = { type?: string; durationS?: number; cooldownS?: number; note?: string; source?: string }
const WINDOWS = (buffWindows as { buffs: Record<string, BuffInfo> }).buffs

const GROUPS: { type: string; en: string; ru: string }[] = [
  { type: 'timed', en: 'Timed buffs', ru: 'Баффы с таймером' },
  { type: 'state', en: 'States and forms', ru: 'Состояния и формы' },
  { type: 'onfield', en: 'On-field / in the area', ru: 'На поле / в зоне' },
  { type: 'enemy', en: 'Debuffs on the enemy', ru: 'Дебаффы на враге' },
  { type: 'stacks', en: 'Stacks', ru: 'Стаки' },
  { type: 'charges', en: 'Charges', ru: 'Заряды' },
  { type: 'condition', en: 'Conditions', ru: 'Условия' },
]

interface Span { a: number; b: number; v: number | boolean }
interface Track { key: string; label: string; type: string; spans: Span[]; info?: BuffInfo }

const ROW = 22
/** rough width of a 12px label character, to size the left column and cut what still does not fit */
const CHAR = 6.5

export function RotationTimeline({ team, rotation, sim, conds, lang, eleColor, windows, moved, onMove, labelFor }: {
  team: TeamCtx
  rotation: Rotation
  sim: RotationResult
  conds: CondRow[]
  lang: Lang
  eleColor: Record<string, string>
  /** real buff windows (gcsim status timers) per condition key, when the preset has them */
  windows?: Record<string, { a: number; b: number }[]>
  /** windows the player moved (seconds), and the callback that stores them (null = back to gcsim's) */
  moved?: Record<string, { a: number; b: number }[]>
  onMove?: (key: string, ws: { a: number; b: number }[] | null) => void
  /** names for condition keys the rows do not cover (gcsim statuses) */
  labelFor?: (key: string) => string
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  // the drawing is as wide as its panel (1 unit = 1 px), so text keeps its size on wide screens
  const wrapRef = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(1200)
  useEffect(() => {
    if (!wrapRef.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(900, Math.round(e.contentRect.width))))
    ro.observe(wrapRef.current)
    return () => ro.disconnect()
  }, [])
  const RIGHT = W - 24
  const [drag, setDrag] = useState<{ key: string; i: number; x0: number; dt: number } | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)
  const [hover, setHover] = useState<{ x: number; y: number; text: string[] } | null>(null)
  const end = Math.max(rotation.duration, ...sim.events.map((e) => e.t)) || 1

  const tracks = useMemo(() => {
    const labelOf = new Map(conds.map((r) => [r.key, r.label]))
    const evs = [...rotation.events].sort((a, b) => a.t - b.t)
    const keys = new Set<string>()
    for (const e of evs) for (const k of Object.keys(e.conds ?? {})) keys.add(k)
    const out: Track[] = []
    for (const k of keys) {
      const spans: Span[] = []
      let cur: Span | null = null
      evs.forEach((e, i) => {
        const v = e.conds?.[k]
        const on = typeof v === 'number' ? v > 0 : !!v
        const t = e.t, next = evs.at(i + 1)?.t ?? t
        if (on && cur && cur.v === v) { cur.b = next; return }
        if (cur) { spans.push(cur); cur = null }
        if (on) cur = { a: t, b: Math.max(next, t + 0.05), v: v as number | boolean }
      })
      if (cur) spans.push(cur)
      if (!spans.length) continue
      const info = WINDOWS[k]
      let shown: Span[] = spans
      const real = moved?.[k] ?? windows?.[k]
      if (real?.length) {
        // the buff's own timer as gcsim ran it: start to expiry, whatever hits fall inside
        shown = real.map((w) => ({ a: w.a, b: w.b, v: true }))
      } else if (spans.every((x) => typeof x.v === 'boolean')) {
        // no timer from gcsim: a window starts where the buff first covers a hit and lasts its duration (game text);
        // windows that overlap or touch are one window
        const dur = info?.durationS
        const grown = spans.map((x) => ({ ...x, b: dur ? Math.max(x.b, x.a + dur) : x.b }))
        shown = []
        for (const w of grown) { const last = shown.at(-1); if (last && w.a <= last.b + (dur ? 0 : 0.5)) last.b = Math.max(last.b, w.b); else shown.push({ ...w }) }
      }
      out.push({ key: k, label: labelOf.get(k) ?? labelFor?.(k) ?? k, type: info?.type ?? 'condition', spans: shown, info })
    }
    return out
  }, [rotation, conds, windows, moved, labelFor])

  // the left column is as wide as its longest label needs, up to 40% of the panel
  const names = team.members.map((m) => getCharacter(m.key).name[lang])
  const longest = Math.max(...tracks.map((t) => t.label.length), ...names.map((n) => n.length + 20), 20)
  const LEFT = Math.round(Math.min(W * 0.4, 24 + longest * CHAR))
  const fit = Math.floor((LEFT - 24) / CHAR)
  const X = (t: number) => LEFT + (Math.min(Math.max(t, 0), end) / end) * (RIGHT - LEFT)
  const groups = GROUPS.map((g) => ({ ...g, tracks: tracks.filter((t) => t.type === g.type) })).filter((g) => g.tracks.length)
  const members = team.members.map((m) => getCharacter(m.key))
  const maxHit = Math.max(1, ...sim.events.map((e) => e.dmg))

  // rows: hit tracks, then one header + tracks per group
  let y = 36
  const hitRows = members.map((c, i) => ({ c, i, y: (y += ROW) }))
  y += 14
  // gcsim's HP, Bond of Life, Fanfare and healing per character (from the run's log)
  const KIND_LABEL = { hp: { en: 'HP %', ru: 'HP, %' }, bond: { en: 'Bond of Life, % HP', ru: 'Долг жизни, % HP' }, fanfare: { en: 'Fanfare', ru: 'Фанфары' }, heal: { en: 'Healing received', ru: 'Получено лечения' } } as const
  const meters = (rotation.meters ?? []).filter((m) => m.member < members.length)
    .sort((a, b) => a.member - b.member || ['hp', 'bond', 'fanfare', 'heal'].indexOf(a.kind) - ['hp', 'bond', 'fanfare', 'heal'].indexOf(b.kind))
  const meterHead = meters.length ? (y += ROW) : 0
  const meterRows = meters.map((m) => ({ m, y: (y += ROW + 6) }))
  const groupRows = groups.map((g) => {
    const head = (y += ROW)
    const rows = g.tracks.map((t) => ({ t, y: (y += ROW) }))
    return { g, head, rows }
  })
  const H = y + 24
  const ticks = Array.from({ length: Math.floor(end) + 1 }, (_, i) => i).filter((s) => end <= 25 || s % 5 === 0)
  const fmtV = (v: number | boolean) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : '')
  // dragging a window (stage 4): only gcsim-timed boolean buffs; same length, inside the rotation, cooldown kept
  const draggable = (k: string) => !!windows?.[k]?.length && !!onMove
  const toSec = (px: number) => { const r = svgRef.current!.getBoundingClientRect(); return (px / r.width) * W / (RIGHT - LEFT) * end }
  const finish = () => {
    if (!drag || !onMove) return setDrag(null)
    const tr = tracks.find((x) => x.key === drag.key)!
    const ws = tr.spans.map((w) => ({ a: w.a, b: w.b }))
    const w = ws[drag.i], len = w.b - w.a
    const a = Math.min(Math.max(0, w.a + drag.dt), Math.max(0, end - len))
    const cd = tr.info?.cooldownS
    const clash = cd ? ws.some((o, j) => j !== drag.i && Math.abs(o.a - a) < cd - 1e-6) : false
    if (clash) setBlocked(lang === 'ru' ? `Нельзя: откат ${cd} с между окнами` : `Not allowed: ${cd}s cooldown between windows`)
    else { setBlocked(null); ws[drag.i] = { a, b: a + len }; onMove(drag.key, ws.sort((p, q) => p.a - q.a)) }
    setDrag(null)
  }

  // which buffs actually counted for a hit: the hit's own conditions (per-hit coverage), not the drawn windows
  const labelOfKey = new Map(tracks.map((t) => [t.key, t.label]))
  const coveredAt = (t: number, member: number) => {
    const ev = rotation.events.find((e) => Math.abs(e.t - t) < 1e-6 && ('member' in e ? e.member === member : true))
    return Object.entries(ev?.conds ?? {}).filter(([, v]) => (typeof v === 'number' ? v > 0 : !!v)).map(([k, v]) => (labelOfKey.get(k) ?? k) + (typeof v === 'number' && v !== 1 ? ` (${fmtV(v)})` : ''))
  }

  return (
    <section className="rot-timeline">
      <h2>{lang === 'ru' ? 'Таймлайн ротации' : 'Rotation timeline'}</h2>
      <details className="tl-help">
        <summary>{lang === 'ru' ? 'Как читать таймлайн' : 'How to read the timeline'}</summary>
        <p className="tl-hint">{lang === 'ru'
        ? 'Удары и окна баффов по кадрам ротации (в пресетах gcsim окна — его таймеры статусов; их можно перетаскивать, урон пересчитается, ↺ вернёт как было). Бафф действует на удар, только если окно накрывает удар и удар подходит баффу. Наведите на удар: его урон и баффы, которые на него сработали.'
        : "Hits and buff windows by the rotation's frames (in gcsim presets the windows are its status timers; drag them and the damage updates, ↺ resets). A buff counts for a hit only when its window covers the hit and the hit qualifies. Hover a hit for its damage and the buffs that applied to it."}</p>
      </details>
      <div className="tl-wrap" ref={wrapRef} onMouseLeave={() => setHover(null)}>
        {blocked && <div className="tl-blocked">{blocked}</div>}
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={lang === 'ru' ? 'Таймлайн ротации' : 'Rotation timeline'}>
          <g className="tl-axis">
            {ticks.map((s) => (
              <g key={s}>
                <line x1={X(s)} x2={X(s)} y1={30} y2={H - 16} />
                <text x={X(s)} y={22} textAnchor="middle">{s}{lang === 'ru' ? ' с' : 's'}</text>
              </g>
            ))}
          </g>
          {hitRows.map(({ c, i, y: ry }) => (
            <g key={i}>
              <image href={imgUrl('s', team.members[i].key)} x={8} y={ry - 13} width={22} height={22} />
              <text className="tl-label tl-who" x={36} y={ry + 4} fill={eleColor[c.element]}>{c.name[lang]}</text>
              {sim.events.filter((e) => e.member === i).map((e, j) => {
                const h = 4 + 14 * Math.sqrt(e.dmg / maxHit)
                return (
                  <rect key={j} className="tl-hit" x={X(e.t) - 1.5} y={ry - h / 2} width={3} height={h} fill={eleColor[c.element]}
                    onMouseEnter={(ev) => setHover({ x: ev.clientX, y: ev.clientY, text: [`${e.t.toFixed(2)}${lang === 'ru' ? ' с' : 's'} · ${c.name[lang]}: ${e.label}`, `${fmtInt(e.dmg, lang)}`, ...coveredAt(e.t, i).map((l) => '+ ' + l)] })} />
                )
              })}
            </g>
          ))}
          {meters.length > 0 && <text className="tl-group" x={12} y={meterHead + 4}>{lang === 'ru' ? 'HP, лечение и долг жизни (лог gcsim)' : 'HP, healing and Bond of Life (gcsim log)'}</text>}
          {meterRows.map(({ m, y: ry }, j) => {
            const c = members[m.member]
            const top = Math.max(m.kind === 'hp' ? 100 : m.kind === 'fanfare' ? 300 : 1e-9, ...m.pts.map((p) => p.v))
            const yv = (v: number) => ry + 9 - (Math.min(v, top) / top) * 20
            const label = `${c.name[lang]}: ${KIND_LABEL[m.kind][lang]}`
            return (
              <g key={j}>
                <text className="tl-label" x={12} y={ry + 4}>{label.length > fit ? label.slice(0, fit - 1) + '…' : label}</text>
                <line className="tl-meter-base" x1={LEFT} x2={RIGHT} y1={ry + 9} y2={ry + 9} />
                {m.kind === 'heal'
                  ? m.pts.map((p, k) => <rect key={k} className="tl-heal" x={X(p.t) - 1} y={yv(p.v)} width={2} height={ry + 9 - yv(p.v)}
                      onMouseEnter={(ev) => setHover({ x: ev.clientX, y: ev.clientY, text: [`${p.t.toFixed(2)}${lang === 'ru' ? ' с' : 's'} · ${c.name[lang]}`, `+${fmtInt(p.v, lang)} HP`] })} />)
                  : <polyline className={`tl-meter tl-${m.kind}`} fill="none" stroke={eleColor[c.element]}
                      points={[{ t: 0, v: m.pts[0].v }, ...m.pts, { t: end, v: m.pts.at(-1)!.v }].flatMap((p, k, a) => (k ? [`${X(p.t)},${yv(a[k - 1].v)}`, `${X(p.t)},${yv(p.v)}`] : [`${X(p.t)},${yv(p.v)}`])).join(' ')}
                      onMouseMove={(ev) => { const r = svgRef.current!.getBoundingClientRect(); const t = ((ev.clientX - r.left) / r.width * W - LEFT) / (RIGHT - LEFT) * end; const p = [...m.pts].reverse().find((x) => x.t <= t) ?? m.pts[0]; setHover({ x: ev.clientX, y: ev.clientY, text: [`${t.toFixed(1)}${lang === 'ru' ? ' с' : 's'} · ${label}`, (Math.round(p.v * 10) / 10).toLocaleString(lang)] }) }} />}
                <text className="tl-v" x={RIGHT + 4} y={ry + 4}>{m.kind === 'heal' ? fmtInt(m.pts.reduce((a, p) => a + p.v, 0), lang) : Math.round(m.pts.at(-1)!.v)}</text>
              </g>
            )
          })}
          {groupRows.map(({ g, head, rows }) => (
            <g key={g.type}>
              <text className="tl-group" x={12} y={head + 4}>{g[lang]}</text>
              {rows.map(({ t, y: ry }) => (
                <g key={t.key}>
                  <title>{t.label}{t.info?.durationS ? ` · ${t.info.durationS}${lang === 'ru' ? ' с' : 's'}` : ''}{t.info?.note ? ` · ${t.info.note}` : ''}</title>
                  <text className="tl-label" x={12} y={ry + 4}>{t.label.length > fit ? t.label.slice(0, fit - 1) + '…' : t.label}</text>
                  {t.spans.map((s, j) => {
                    const dt = drag && drag.key === t.key && drag.i === j ? drag.dt : 0
                    return (
                    <g key={j}>
                      <rect className={`tl-span tl-${g.type}${draggable(t.key) ? ' tl-drag' : ''}`} x={X(s.a + dt)} y={ry - 7} width={Math.max(2, X(s.b + dt) - X(s.a + dt))} height={14} rx={3}
                        onPointerDown={draggable(t.key) ? (ev) => { (ev.target as Element).setPointerCapture(ev.pointerId); setDrag({ key: t.key, i: j, x0: ev.clientX, dt: 0 }) } : undefined}
                        onPointerMove={drag && drag.key === t.key && drag.i === j ? (ev) => setDrag({ ...drag, dt: toSec(ev.clientX - drag.x0) }) : undefined}
                        onPointerUp={drag && drag.key === t.key && drag.i === j ? finish : undefined} />
                      {typeof s.v === 'number' && X(s.b) - X(s.a) > 18 && <text className="tl-v" x={X(s.a) + 3} y={ry + 4}>{fmtV(s.v)}</text>}
                    </g>
                    )
                  })}
                  {moved?.[t.key] && onMove && (
                    <text className="tl-reset" x={RIGHT + 4} y={ry + 4} onClick={() => onMove(t.key, null)}>↺</text>
                  )}
                </g>
              ))}
            </g>
          ))}
        </svg>
        {hover && (
          <div className="tl-tip" style={{ left: hover.x + 12, top: hover.y + 12 }}>
            {hover.text.map((l, i) => <div key={i} className={i === 1 ? 'num' : ''}>{l}</div>)}
          </div>
        )}
      </div>
    </section>
  )
}
