// Editing a preset's actions (timeline stage 5): delete, duplicate and reorder the actions of a gcsim sample.
//
// The sample is cut into actions (its gcsim script: "raiden skill; xingqiu burst, attack, skill; ..."). Every hit and
// reaction of the rotation, and every buff window, belongs to the action that caused it and keeps its offset from that
// action's start. An edited list is scheduled again: a pair of actions that followed each other in the sample keeps
// gcsim's gap; a new pair takes the first action's gap corrected by its cancel table (frames.json: cancel into the new
// next action instead of the old one), and must respect the 1 s swap cooldown and Skill/Burst cooldowns.
// Energy is not modelled (plan: Bursts are available by cooldown).
import type { Rotation, RotationEvent } from '../engine/rotation'
import { getCharacter, getKit } from '../engine/registry'
import type { Talent } from '../engine/types'
import framesData from '../../data/frames.json'
import type { GcsimTimeline } from './gcsim'

type Table = Record<string, number>
interface FrameChar { measured: { abil: string[]; seq: Record<string, [string, number, number, number, string][]> }; cancels: Record<string, Table | Table[]> }
const FRAMES = (framesData as unknown as { chars: Record<string, FrameChar> }).chars

export interface Unit {
  member: number
  /** gcsim action: skill, skill[hold=1], burst, attack:N, charge, aim, high_plunge, dash */
  a: string
  /** start frame in the sample */
  f: number
  /** "member|frame" of the sample hits this action made, where they could be told apart (Normal/Charged/aimed) */
  own?: string[]
}
export type Windows = Record<string, { a: number; b: number }[]>

/** "raiden skill; xingqiu burst, attack:3 x2, (attack, charge) x2" -> [{member, a}] in order */
export function parseScript(script: string, keys: string[]): { member: number; a: string }[] {
  const out: { member: number; a: string }[] = []
  for (const part of script.split(';').map((s) => s.trim()).filter(Boolean)) {
    const sp = part.indexOf(' ')
    const name = part.slice(0, sp).toLowerCase()
    const member = keys.findIndex((k) => k.toLowerCase().includes(name))
    if (member < 0) throw new Error(`script: unknown character ${name}`)
    // split on commas outside parentheses
    const items: string[] = []
    let depth = 0, cur = ''
    for (const ch of part.slice(sp + 1)) {
      if (ch === '(') depth++
      if (ch === ')') depth--
      if (ch === ',' && !depth) { items.push(cur.trim()); cur = '' } else cur += ch
    }
    if (cur.trim()) items.push(cur.trim())
    for (const it of items) {
      const m = it.match(/^(.*?)\s+x(\d+)$/)
      const body = m ? m[1] : it
      const n = m ? +m[2] : 1
      const acts = body.startsWith('(') ? body.slice(1, -1).split(',').map((s) => s.trim()) : [body]
      for (let i = 0; i < n; i++) for (const a of acts) out.push({ member, a })
    }
  }
  return out
}

const kind = (a: string) => a.replace(/[:[].*$/, '')
const AUTO = new Set(['attack', 'charge', 'aim', 'high_plunge', 'low_plunge', 'dash', 'jump'])
const talentOf = (memberKey: string, hit: string): Talent | undefined => getKit(memberKey)?.hits.find((h) => h.id === hit)?.talent
const fitsTalent = (u: Unit, t: Talent | undefined) =>
  t === undefined ? true : t === 'auto' ? AUTO.has(kind(u.a)) : kind(u.a) === t

/** abilities (gcsim names) an action kind produces for this character, from the frame survey: abilities logged
 * after `attack`/`charge`/`aim` steps in any state, minus those that Skill/Burst steps log (coordinated attacks) */
function abilSet(key: string, k: string): { names: Set<string>; skip: Set<string>; offset: number } {
  const fc = FRAMES[key]
  const names = new Set<string>(), skip = new Set<string>(), extra = new Set<string>()
  let offset = Infinity
  for (const seq of Object.values(fc?.measured.seq ?? {}))
    for (const [act, , , , offs] of seq) {
      const ids = offs.split(' ').filter(Boolean).map((x) => { const [o, a] = x.split('.'); return { o: +o, a: fc!.measured.abil[+a] } })
      // a step's own ability is its first; others logged in the same step are extras (coordinated attacks, Surging Blade)
      if (kind(act) === k && ids.length) { names.add(ids[0].a); ids.slice(1).forEach((x) => x.a !== ids[0].a && extra.add(x.a)); offset = Math.min(offset, ids[0].o) }
      if (act === 'skill' || act === 'burst' || act.startsWith('skill[')) ids.forEach((x) => skip.add(x.a))
    }
  for (const x of skip) names.delete(x)
  for (const x of extra) if (!names.has(x) && !STEP.test(x)) skip.add(x)
  return { names, skip, offset: Number.isFinite(offset) ? offset : 0 }
}
const STEP = /Normal|Isshin \d$|Shot\) \d$/
const LIKE: Record<string, RegExp> = { attack: STEP, charge: /Charge/i, aim: /Aim|Arrow|Shell/i }

/** The sample's actions with their start frames. */
export function presetUnits(tl: GcsimTimeline): Unit[] {
  const keys = tl.team().members.map((m) => m.key)
  const used = new Set<number>()
  const takenHit = new Set<number>()
  const units: Unit[] = []
  let prev = 0
  for (const { member, a } of parseScript(tl.script, keys)) {
    const k = kind(a)
    // recorded by gcsim (Skill, Burst, some Charged, plunge, dash): its frame
    const exact = tl.fixture.actions.findIndex((x, j) => !used.has(j) && x.c === member && x.a === a.replace(/:\d+$/, '') && x.f >= prev)
    const j = exact >= 0 || !['skill', 'burst'].includes(k) ? exact : tl.fixture.actions.findIndex((x, j) => !used.has(j) && x.c === member && kind(x.a) === k && x.f >= prev)
    let f: number
    const own0: string[] = []
    if (j >= 0) { used.add(j); f = tl.fixture.actions[j].f }
    else {
      // not recorded (Normal combos, aimed shots, Charged in some states): its own hits, from the first one less its offset
      const { names, skip, offset } = abilSet(keys[member], k)
      const own = (h: GcsimTimeline['fixture']['hits'][number], i: number) => !takenHit.has(i) && h.c === member && h.f > prev && !skip.has(h.abil) && (names.has(h.abil) || !!LIKE[k]?.test(h.abil))
      const first = tl.fixture.hits.findIndex(own)
      if (first < 0) f = prev + 1
      else {
        f = Math.max(prev + 1, tl.fixture.hits[first].f - offset)
        // consume this action's hits: N steps for attack:N (a step = a run of one ability) up to the character's next
        // Charged/aimed hit; the hits within half a second for a Charged or aimed shot
        const t0 = tl.fixture.hits[first].f
        if (k !== 'attack') tl.fixture.hits.forEach((h, i) => { if (own(h, i) && h.f <= t0 + 30) { takenHit.add(i); own0.push(`${h.c}|${h.f}`) } })
        else {
          const steps = +(a.split(':')[1] ?? 1) || 1
          const other = new Set([...abilSet(keys[member], 'charge').names, ...abilSet(keys[member], 'aim').names].filter((x) => !names.has(x) && !LIKE.attack.test(x)))
          let n = 0, last = '', stop = false, lastStep = t0
          tl.fixture.hits.forEach((h, i) => {
            if (stop || h.c !== member || h.f < t0) return
            if (other.has(h.abil) || ((LIKE.charge.test(h.abil) || LIKE.aim.test(h.abil)) && !names.has(h.abil) && !LIKE.attack.test(h.abil))) { stop = true; return }
            if (!own(h, i)) return
            // a step is a new Normal Attack hit name; other hits of the combo (mirrors) ride along while it lasts
            if (STEP.test(h.abil) || names.has(h.abil)) { if (h.abil !== last) { n++; last = h.abil }; lastStep = h.f }
            else if (h.f > lastStep + 30) return
            if (n > steps) { stop = true; return }
            takenHit.add(i); own0.push(`${h.c}|${h.f}`)
          })
        }
      }
    }
    f = Math.max(f, prev)
    units.push({ member, a, f, own: own0.length ? own0 : undefined })
    prev = f
  }
  return units
}

/** cancel table of an action (attack:N -> the N-th hit's row) */
function table(key: string, a: string): Table | undefined {
  const c = FRAMES[key]?.cancels
  if (!c) return undefined
  const pick = (v: Table | Table[] | undefined, i: number) => (Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v)
  const k = kind(a)
  if (k === 'attack') return pick(c.attackFrames, (+(a.split(':')[1] ?? 1) || 1) - 1)
  if (k === 'charge') return pick(c.chargeFrames, 0)
  if (k === 'aim') return pick(c.aimedFrames, 99)
  if (k === 'high_plunge') return pick(c.highPlungeFrames, 0)
  if (k === 'low_plunge') return pick(c.lowPlungeFrames, 0)
  if (k === 'dash') return pick(c.dashFrames, 0)
  if (k === 'burst') return pick(c.burstFrames, 0)
  if (k === 'skill') return a.includes('hold') ? pick(c.skillHoldFrames, 0) ?? pick(c.skillFrames, 1) : pick(c.skillPressFrames, 0) ?? pick(c.skillFrames, 0)
  return undefined
}
const NEXT: Record<string, string> = { attack: 'Attack', charge: 'Charge', aim: 'Aim', skill: 'Skill', burst: 'Burst', dash: 'Dash', jump: 'Jump', high_plunge: 'Attack', low_plunge: 'Attack' }
const cancelInto = (t: Table, prev: Unit, next: Unit | undefined) =>
  !next ? t.default : t[prev.member === next.member ? NEXT[kind(next.a)] ?? 'default' : 'Swap'] ?? t.default

/** Skill/Burst cooldown in frames from the talent's CD row (hold Skills use the second value when there is one) */
function cooldown(key: string, a: string): number {
  const k = kind(a)
  if (k !== 'skill' && k !== 'burst') return 0
  type Row = { label: { en: string }; parts: { values: number[] | null }[] }
  const tal = (getCharacter(key) as unknown as { talents: Record<string, { rows: Row[] } | undefined> }).talents[k]
  const row = tal?.rows.find((r) => r.label.en === 'CD')
  const parts = (row?.parts.filter((p) => p.values?.length) ?? []) as { values: number[] }[]
  const p = a.includes('hold') && parts[1] ? parts[1] : parts[0]
  return p ? Math.round(p.values[0] * 60) : 0
}

/** Rebuild the rotation for an edited action list (indices into `units`, in the new order; repeats allowed). */
export function editRotation(tl: GcsimTimeline, rot: Rotation, windows: Windows, units: Unit[], order: number[]): { rotation: Rotation; windows: Windows; starts: number[] } {
  const keys = tl.team().members.map((m) => m.key)
  const byHit = new Map<string, number>()
  units.forEach((u, i) => u.own?.forEach((h) => byHit.set(h, i)))
  // owner unit of each event: the member's latest action of the matching talent at or before it
  const owner = (e: RotationEvent): number => {
    const f = e.t * 60 + 1e-6
    const m = 'member' in e ? e.member : e.owner
    const t = 'hit' in e ? talentOf(keys[m], e.hit) : undefined
    const latest = (ok: (u: Unit) => boolean) => { let r = -1; units.forEach((u, i) => { if (u.f <= f && ok(u)) r = i }); return r }
    if ('trans' in e || 'contributors' in e) return latest(() => true)
    const tagged = byHit.get(`${m}|${Math.round(e.t * 60)}`)
    if (tagged !== undefined) return tagged
    const r = latest((u) => u.member === m && fitsTalent(u, t))
    return r >= 0 ? r : latest((u) => u.member === m) >= 0 ? latest((u) => u.member === m) : latest(() => true)
  }
  const evOwner = rot.events.map(owner)
  const winOwner: Record<string, number[]> = {}
  for (const [k, ws] of Object.entries(windows)) winOwner[k] = ws.map((w) => { let r = 0; units.forEach((u, i) => { if (u.f <= w.a * 60 + 1e-6) r = i }); return r })

  // cooldowns as the sample shows them (A1/A4/constellation reductions): never longer than its shortest recast
  const effCd = (U: Unit) => {
    const raw = cooldown(keys[U.member], U.a)
    const same = units.filter((x) => x.member === U.member && kind(x.a) === kind(U.a))
    const seen = Math.min(...same.slice(1).map((x, i) => x.f - same[i].f))
    return Math.min(raw, seen)
  }
  // schedule
  const starts: number[] = []
  let lastSwap = -Infinity
  const lastCast = new Map<string, number>()
  order.forEach((u, i) => {
    const U = units[u]
    let f: number
    if (i === 0) f = units[order[0]].f
    else {
      const p = order[i - 1], P = units[p]
      const origNext = units[p + 1]
      let gap = (origNext?.f ?? P.f + 60) - P.f
      if (p + 1 !== u) {
        const tb = table(keys[P.member], P.a)
        if (tb) gap += cancelInto(tb, P, U) - cancelInto(tb, P, origNext)
      }
      f = starts[i - 1] + Math.max(1, gap)
      if (P.member !== U.member && p + 1 !== u) f = Math.max(f, lastSwap + 60)
    }
    const cdKey = `${U.member}|${kind(U.a)}`
    const cd = effCd(U)
    if (cd && lastCast.has(cdKey)) f = Math.max(f, lastCast.get(cdKey)! + cd)
    if (i > 0 && units[order[i - 1]].member !== U.member) lastSwap = f
    if (cd) lastCast.set(cdKey, f)
    starts.push(f)
  })

  // windowed buffs: a hit has the buff when a window covers it and it qualified in the sample (it had the buff, or
  // was outside the buff's windows while its character did get the buff elsewhere)
  const wkeys = Object.keys(windows)
  const inside = (ws: { a: number; b: number }[] | undefined, t: number) => !!ws?.some((w) => t >= w.a - 1e-6 && t <= w.b + 1e-6)
  const who = (e: RotationEvent) => ('member' in e ? e.member : e.owner)
  const gets = new Map(wkeys.map((k) => [k, new Set(rot.events.filter((e) => e.conds?.[k] === true).map(who))]))
  const qual = rot.events.map((e) => Object.fromEntries(wkeys.map((k) => [k, e.conds?.[k] === true || (!inside(windows[k], e.t) && gets.get(k)!.has(who(e)))])))

  // hits, reactions and windows move with their action
  const moved: { e: RotationEvent; q: Record<string, boolean> }[] = []
  const out: Windows = {}
  order.forEach((u, i) => {
    const dt = (starts[i] - units[u].f) / 60
    rot.events.forEach((e, j) => { if (evOwner[j] === u) moved.push({ e: { ...e, t: e.t + dt }, q: qual[j] }) })
    for (const [k, ws] of Object.entries(windows)) ws.forEach((w, j) => { if (winOwner[k][j] === u) (out[k] ??= []).push({ a: w.a + dt, b: w.b + dt }) })
  })
  moved.sort((a, b) => a.e.t - b.e.t)
  const merged: Windows = {}
  for (const [k, ws] of Object.entries(out)) {
    const m: { a: number; b: number }[] = []
    for (const w of ws.sort((p, q) => p.a - q.a)) { const last = m.at(-1); if (last && w.a <= last.b + 1e-6) last.b = Math.max(last.b, w.b); else m.push({ ...w }) }
    merged[k] = m
  }
  const events = moved.map(({ e, q }) => {
    if (!e.conds) return e
    const conds = { ...e.conds }
    for (const k of wkeys) if (typeof conds[k] === 'boolean') conds[k] = q[k] && inside(merged[k], e.t)
    return { ...e, conds }
  })
  const end = Math.max(0, ...events.map((e) => e.t), ...starts.map((f) => f / 60))
  // (the logged auras belong to the sample's order of hits: an edited list has none until it is run again)
  return { rotation: { ...rot, duration: Math.max(1, Math.ceil(end)), events, auras: undefined, marks: undefined }, windows: merged, starts }
}
