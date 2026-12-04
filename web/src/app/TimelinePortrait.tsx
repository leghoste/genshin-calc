// Phones: the rotation timeline turned on its side. Time runs down the screen (one second per row of a thumb's height),
// one column per member with their hits as bars (longer = more damage) and their own buffs as thin stripes beside them;
// the team's and the enemy's effects run in the last column. A playhead line follows the thumb along the time ruler on
// the left (or jumps to a tap anywhere); the panel under the timeline reads out that moment: who hit with what, and
// which buffs were on. Read-only: moving buff windows stays a wide-window feature.
import { useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import type { Rotation, RotationResult } from '../core/engine/rotation'
import type { Lang, MemberInput } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import type { CondRow } from './calc'
import { fmtShort } from './i18n'
import { imgUrl } from './icons'

const PX = 44 // pixels per second

type Span = { a: number; b: number }
type Track = { key: string; label: string; owner: number; spans: Span[] }

export function TimelinePortrait({ lang, members, rotation, sim, conds, windows, eleColor }: {
  lang: Lang
  members: MemberInput[]
  rotation: Rotation
  sim: RotationResult
  conds: CondRow[]
  windows?: Record<string, Span[]>
  eleColor: Record<string, string>
}) {
  const ru = lang === 'ru'
  const end = Math.max(rotation.duration, ...sim.events.map((e) => e.t)) || 1
  const tracks = useMemo((): Track[] => {
    const byKey = new Map(conds.map((r) => [r.key, r]))
    const evs = [...rotation.events].sort((a, b) => a.t - b.t)
    const keys = new Set<string>()
    for (const e of evs) for (const k of Object.keys(e.conds ?? {})) keys.add(k)
    const out: Track[] = []
    for (const k of keys) {
      const row = byKey.get(k)
      let spans: Span[] = windows?.[k] ?? []
      if (!spans.length) {
        let cur: Span | null = null
        evs.forEach((e, i) => {
          const v = e.conds?.[k]
          const on = typeof v === 'number' ? v > 0 : !!v
          const next = evs.at(i + 1)?.t ?? e.t
          if (on && cur) { cur.b = next; return }
          if (cur) { spans.push(cur); cur = null }
          if (on) cur = { a: e.t, b: Math.max(next, e.t + 0.05) }
        })
        if (cur) spans.push(cur)
      }
      if (spans.length) out.push({ key: k, label: row?.label ?? k, owner: row?.owner ?? -1, spans })
    }
    return out
  }, [rotation, conds, windows])
  const maxHit = Math.max(1, ...sim.events.map((e) => e.dmg))
  // the stripes: only buffs that come and go (one on all rotation long says nothing about timing; it stays in the
  // reading panel), at most three per column, the ones with the most windows first
  const covered = (tr: Track) => tr.spans.reduce((a, x) => a + Math.min(end, x.b) - Math.max(0, x.a), 0) / end
  const stripes = (owner: number, n: number) => tracks.filter((tr) => tr.owner === owner && covered(tr) < 0.85).sort((a, b) => b.spans.length - a.spans.length).slice(0, n)
  const [at, setAt] = useState(Math.min(9.5, end / 2))
  const box = useRef<HTMLDivElement>(null)
  const scrub = useRef(false)
  const tAt = (clientY: number) => {
    const r = box.current!.getBoundingClientRect()
    return Math.max(0, Math.min(end, (clientY - r.top - 8) / PX))
  }
  const down = (e: RPointerEvent<HTMLElement>) => { scrub.current = true; e.currentTarget.setPointerCapture(e.pointerId); setAt(tAt(e.clientY)) }
  const move = (e: RPointerEvent<HTMLElement>) => { if (scrub.current) setAt(tAt(e.clientY)) }
  const up = () => { scrub.current = false }

  // what happened around the playhead: each member's nearest hit within a quarter second, and the buffs that were on
  const near = members.map((_, i) => sim.events.filter((e) => e.member === i && Math.abs(e.t - at) <= 0.25).sort((a, b) => b.dmg - a.dmg)[0])
  const on = tracks.filter((tr) => tr.spans.some((s) => s.a <= at && at <= s.b))
  const ticks = Array.from({ length: Math.floor(end) + 1 }, (_, i) => i)

  return (
    <section className="tlp">
      <h2>{ru ? 'Таймлайн ротации' : 'Rotation timeline'}</h2>
      <div className="tlp-heads">
        <span />
        {members.map((m, i) => (
          <span key={i} style={{ '--ele': eleColor[getCharacter(m.key).element] } as CSSProperties}><img src={imgUrl('s', m.key)} alt="" width={30} height={30} /></span>
        ))}
        <span className="tlp-team" title={ru ? 'Отряд и враг' : 'Team and enemy'}>✦</span>
      </div>
      <div className="tlp-body" ref={box} style={{ height: end * PX + 16 }} onPointerDown={(e) => { setAt(tAt(e.clientY)) }}>
        <div className="tlp-ruler" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {ticks.map((s) => <span key={s} style={{ top: s * PX + 8 }}>{s % 2 === 0 ? `${s}${ru ? ' с' : 's'}` : ''}</span>)}
        </div>
        {ticks.map((s) => <i key={s} className={`tlp-grid ${s % 5 === 0 ? 'major' : ''}`} style={{ top: s * PX + 8 }} />)}
        {members.map((m, i) => {
          const color = eleColor[getCharacter(m.key).element]
          const own = stripes(i, 3)
          return (
            <div key={i} className="tlp-col" style={{ '--ele': color, gridColumn: i + 2 } as CSSProperties}>
              {own.map((tr, j) => tr.spans.map((s, k) => <b key={`${tr.key}-${k}`} className="tlp-buff" style={{ left: 2 + j * 5, top: s.a * PX + 8, height: Math.max(3, (s.b - s.a) * PX) }} />))}
              {sim.events.filter((e) => e.member === i).map((e, k) => (
                <i key={k} className="tlp-hit" style={{ top: e.t * PX + 8, left: 4 + own.length * 5, width: `calc((100% - ${8 + own.length * 5}px) * ${Math.max(0.08, e.dmg / maxHit)})` }} />
              ))}
            </div>
          )
        })}
        <div className="tlp-col tlp-teamcol" style={{ gridColumn: members.length + 2 }}>
          {stripes(-1, 4).map((tr, j) => tr.spans.map((s, k) => <b key={`${tr.key}-${k}`} className="tlp-buff team" style={{ left: 3 + j * 6, top: s.a * PX + 8, height: Math.max(3, (s.b - s.a) * PX) }} />))}
        </div>
        <div className="tlp-head" style={{ top: at * PX + 8 }}><span>{at.toLocaleString(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}{ru ? ' с' : 's'}</span></div>
      </div>
      <div className="tlp-read">
        <div className="tlp-read-hits">
          {members.map((m, i) => {
            const e = near[i]
            return (
              <p key={i} className={e ? '' : 'none'}>
                <img src={imgUrl('s', m.key)} alt="" width={24} height={24} />
                {e ? <><span>{e.label}</span><b>{fmtShort(e.dmg, lang)}</b></> : <span>—</span>}
              </p>
            )
          })}
        </div>
        <p className="tlp-read-buffs">{on.length ? on.map((tr) => <span key={tr.key}>{tr.label}</span>) : <span>{ru ? 'Баффов нет' : 'No buffs'}</span>}</p>
      </div>
    </section>
  )
}
