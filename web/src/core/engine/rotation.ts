// Rotation simulation: a list of timed events, each a hit, a lunar reaction or a transformative reaction, with condition overrides.
import { buffCtx, computeTeamStats, type TeamStats } from './aggregate'
import { combineContributions, enemyRes, evalHit, lunarReactionHit, transformativeHit, type AmpOrCatalyze, type Transformative } from './damage'
import { resMult } from '../formulas'
import { getKit } from './registry'
import type { Conds, Element, Lunar, TeamCtx } from './types'
import { hitTalentLevel } from '../kits/util'

export interface HitEvent {
  t: number
  member: number
  hit: string
  /** number of identical hits (e.g. 2 for a ×2 row) */
  count?: number
  conds?: Conds
  /** on-field character at this moment; defaults to the rotation's */
  active?: number
  /** amplifying or catalyze reaction this hit triggers */
  reaction?: AmpOrCatalyze
  /** this event is one of several equal parts of the hit ("67.6%+67.6%"): its multiplier is scaled by `share`, while
   * flat additions (Aggravate/Spread, dmgInc) count in full, as they do per game hit */
  share?: number
  /** the hit's element when it differs from the kit row's: a Normal/Charged/Plunging Attack infused by someone else
   * (Candace's Burst, Chongyun's field, Bennett C6), as gcsim logged it */
  element?: Element
}

export interface ReactionEvent {
  t: number
  reaction: Lunar
  /** members whose individual hits are combined (0.6 / 0.3 / 0.05 / 0.05) */
  contributors: number[]
  /** number of reaction hits at this moment (may be fractional when a rate is averaged) */
  count: number
  /** member credited in breakdowns */
  owner: number
  conds?: Conds
  active?: number
}

/** A transformative reaction (Overloaded, Swirl, ...) triggered by `member` */
export interface TransEvent {
  t: number
  trans: Transformative
  member: number
  /** element swirled (Swirl only) */
  swirlEle?: Element
  count?: number
  conds?: Conds
  active?: number
}

/** Damage from a flat amount that only the enemy's RES reduces (no DEF, crit or bonuses): Ocean-Hued Clam's Sea-Dyed
 * Foam, 90% of the healing it gathered, as gcsim logs it for that foam */
export interface FlatEvent {
  t: number
  member: number
  flat: number
  element: Element
  label: string
  conds?: Conds
  active?: number
  /** `flat` is gcsim's own expected damage of a hit no kit row matches: counted as it is (RES already applied), so
   * the hit is not lost; the page says how many such hits a run has */
  raw?: boolean
}

export type RotationEvent = HitEvent | ReactionEvent | TransEvent | FlatEvent
export const isReaction = (e: RotationEvent): e is ReactionEvent => 'contributors' in e
export const isTrans = (e: RotationEvent): e is TransEvent => 'trans' in e
export const isFlat = (e: RotationEvent): e is FlatEvent => 'flat' in e

export interface Rotation {
  /** seconds covered by `events` */
  duration: number
  /** how many rotations `events` contains (results are shown per rotation) */
  rotations: number
  active: number
  events: RotationEvent[]
  /** what gcsim logged over the rotation per character, for the timeline: HP % ('hp'), Bond of Life % of Max HP
   * ('bond'), Furina's Fanfare ('fanfare') and healing received ('heal', one point per heal) */
  /** seconds into the rotation when the enemy died (a fight until the kill, enemy.hp set) */
  killedAt?: number
  /** enemy not killed within the rotation: how many rotations it takes (estimate; killedAt is then that many rotations) */
  killRotations?: number
  meters?: { member: number; kind: 'hp' | 'bond' | 'fanfare' | 'heal'; pts: { t: number; v: number }[] }[]
}

export interface EventResult {
  t: number
  member: number
  id: string
  label: string
  dmg: number
  base: number
}

export interface RotationResult {
  total: number
  dps: number
  events: EventResult[]
  byMember: number[]
}

export function simulate(team: TeamCtx, rot: Rotation, lang: 'en' | 'ru' = 'en'): RotationResult {
  const cache = new Map<string, TeamStats>()
  const statsFor = (conds: Conds | undefined, active: number) => {
    const key = `${active}|${conds ? JSON.stringify(conds) : ''}`
    let ts = cache.get(key)
    if (!ts) {
      ts = computeTeamStats({ ...team, active, conds: { ...team.conds, ...conds } })
      cache.set(key, ts)
    }
    return { ts, ctxTeam: { ...team, active, conds: { ...team.conds, ...conds } } }
  }

  const events: EventResult[] = []
  for (const e of rot.events) {
    const active = e.active ?? rot.active
    const { ts, ctxTeam } = statsFor(e.conds, active)
    if (isTrans(e)) {
      const n = e.count ?? 1
      const dmg = transformativeHit(ts.total[e.member], e.trans, team.members[e.member].level, team.enemy, e.swirlEle) * n
      events.push({ t: e.t, member: e.member, id: e.trans, label: e.trans, dmg, base: dmg })
      continue
    }
    if (isFlat(e)) {
      const dmg = e.raw ? e.flat : e.flat * resMult(enemyRes(ts.total[e.member], team.enemy, e.element))
      events.push({ t: e.t, member: e.member, id: e.raw ? 'gcsim' : 'flat', label: e.label, dmg, base: dmg })
      continue
    }
    if (isReaction(e)) {
      const hits = e.contributors.map((i) => lunarReactionHit(ts.total[i], e.reaction, team.members[i].level, team.enemy))
      const one = combineContributions(hits)
      events.push({ t: e.t, member: e.owner, id: e.reaction, label: e.reaction, dmg: one * e.count, base: 0 })
      continue
    }
    const m = team.members[e.member]
    const kit = getKit(m.key)
    const hit = kit?.hits.find((h) => h.id === e.hit)
    if (!kit || !hit) throw new Error(`Unknown hit ${m.key}.${e.hit}`)
    const ctx = buffCtx(ctxTeam, ts, e.member)
    if (hit.enabled && !hit.enabled(ctx)) continue
    const extra = hit.extra?.(ctx)
    const special = (hit.special?.(ctx) ?? 1) * (e.share ?? 1)
    const lv = hitTalentLevel(m, kit, hit.talent, ts.total[e.member])
    const r = evalHit(e.element ? { ...hit, element: e.element } : hit, ts.total[e.member], extra, lv, team.enemy, m.level, special, e.reaction)
    const n = e.count ?? 1
    events.push({ t: e.t, member: e.member, id: hit.id, label: hit.label[lang], dmg: r.avg * n, base: r.base * n })
  }
  const total = events.reduce((a, e) => a + e.dmg, 0)
  const byMember = team.members.map((_, i) => events.filter((e) => e.member === i).reduce((a, e) => a + e.dmg, 0))
  return { total, dps: total / rot.duration, events, byMember }
}
