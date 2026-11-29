// Read-only rotation timeline (stage 3 of the timeline plan): a time axis, one track of hits per character and one
// track per buff / debuff / condition, grouped by type, as the rotation sets them hit by hit. A buff counts for a hit
// only when its window covers the hit's moment, which is how the totals above are computed.
import { useMemo, useState } from 'react'
import type { Rotation, RotationResult } from '../core/engine/rotation'
import type { Lang, TeamCtx } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import buffWindows from '../data/buffWindows.json'
import type { CondRow } from './calc'
import { fmtInt } from './i18n'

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

const LEFT = 230, RIGHT = 1180, ROW = 22

export function RotationTimeline({ team, rotation, sim, conds, lang, eleColor }: {
  team: TeamCtx
  rotation: Rotation
  sim: RotationResult
  conds: CondRow[]
  lang: Lang
  eleColor: Record<string, string>
}) {
  const [hover, setHover] = useState<{ x: number; y: number; text: string[] } | null>(null)
  const end = Math.max(rotation.duration, ...sim.events.map((e) => e.t)) || 1
  const X = (t: number) => LEFT + (t / end) * (RIGHT - LEFT)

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
      out.push({ key: k, label: labelOf.get(k) ?? k, type: info?.type ?? 'condition', spans, info })
    }
    return out
  }, [rotation, conds])

  const groups = GROUPS.map((g) => ({ ...g, tracks: tracks.filter((t) => t.type === g.type) })).filter((g) => g.tracks.length)
  const members = team.members.map((m) => getCharacter(m.key))
  const maxHit = Math.max(1, ...sim.events.map((e) => e.dmg))

  // rows: hit tracks, then one header + tracks per group
  let y = 36
  const hitRows = members.map((c, i) => ({ c, i, y: (y += ROW) }))
  y += 14
  const groupRows = groups.map((g) => {
    const head = (y += ROW)
    const rows = g.tracks.map((t) => ({ t, y: (y += ROW) }))
    return { g, head, rows }
  })
  const H = y + 24
  const ticks = Array.from({ length: Math.floor(end) + 1 }, (_, i) => i).filter((s) => end <= 25 || s % 5 === 0)
  const fmtV = (v: number | boolean) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : '')
  const activeAt = (t: number) => tracks.filter((tr) => tr.spans.some((s) => t >= s.a - 1e-6 && t < s.b)).map((tr) => tr.label)

  return (
    <section className="rot-timeline">
      <h2>{lang === 'ru' ? 'Таймлайн ротации' : 'Rotation timeline'}</h2>
      <p className="tl-hint">{lang === 'ru'
        ? 'Удары и окна баффов по кадрам ротации. Бафф действует на удар, только если его окно накрывает момент удара. Наведите на удар, чтобы увидеть его урон и баффы.'
        : 'Hits and buff windows by the rotation\'s frames. A buff counts for a hit only when its window covers the hit. Hover a hit for its damage and buffs.'}</p>
      <div className="tl-wrap" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 1200 ${H}`} role="img" aria-label={lang === 'ru' ? 'Таймлайн ротации' : 'Rotation timeline'}>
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
              <text className="tl-label" x={12} y={ry + 4} fill={eleColor[c.element]}>{c.name[lang]}</text>
              {sim.events.filter((e) => e.member === i).map((e, j) => {
                const h = 4 + 14 * Math.sqrt(e.dmg / maxHit)
                return (
                  <rect key={j} className="tl-hit" x={X(e.t) - 1.5} y={ry - h / 2} width={3} height={h} fill={eleColor[c.element]}
                    onMouseEnter={(ev) => setHover({ x: ev.clientX, y: ev.clientY, text: [`${e.t.toFixed(2)}${lang === 'ru' ? ' с' : 's'} · ${c.name[lang]}: ${e.label}`, `${fmtInt(e.dmg, lang)}`, ...activeAt(e.t).map((l) => '+ ' + l)] })} />
                )
              })}
            </g>
          ))}
          {groupRows.map(({ g, head, rows }) => (
            <g key={g.type}>
              <text className="tl-group" x={12} y={head + 4}>{g[lang]}</text>
              {rows.map(({ t, y: ry }) => (
                <g key={t.key}>
                  <title>{t.label}{t.info?.durationS ? ` · ${t.info.durationS}${lang === 'ru' ? ' с' : 's'}` : ''}{t.info?.note ? ` · ${t.info.note}` : ''}</title>
                  <text className="tl-label" x={12} y={ry + 4}>{t.label.length > 34 ? t.label.slice(0, 33) + '…' : t.label}</text>
                  {t.spans.map((s, j) => (
                    <g key={j}>
                      <rect className={`tl-span tl-${g.type}`} x={X(s.a)} y={ry - 7} width={Math.max(2, X(s.b) - X(s.a))} height={14} rx={3} />
                      {typeof s.v === 'number' && X(s.b) - X(s.a) > 18 && <text className="tl-v" x={X(s.a) + 3} y={ry + 4}>{fmtV(s.v)}</text>}
                    </g>
                  ))}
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
