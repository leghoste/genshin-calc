// Rotation simulation: a list of timed events, each a hit, a lunar reaction or a transformative reaction, with condition overrides.
import { computeTeamStats, type TeamStats } from './aggregate'
import { combineRolled, enemyRes, evalHit, lunarReactionPart, stellarSwirlPart, transformativeHit, type AmpOrCatalyze, type Transformative } from './damage'
import { resMult } from '../formulas'
import { rowCtx, rowLevel, rowOf } from './rows'
import type { Conds, Element, Lunar, TeamCtx } from './types'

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
  /** seconds into the rotation when this hit's buffs were read, when that is earlier than the hit (a snapshot) */
  snap?: number
  /** a snapshotting hit that triggers Aggravate or Spread: the conditions and on-field character at the hit itself.
   * The reaction's bonus uses the character's Elemental Mastery of that moment, not the snapshot's */
  live?: { conds: Conds; active: number }
}

export interface ReactionEvent {
  t: number
  reaction: Lunar | 'stellarswirl' | 'stellardetonation'
  /** Stellar Swirl: the hit's multiplier (0.75 for the reaction; 2 or 3 for the vortex's Detonation, by its stacks) */
  mult?: number
  /** members whose individual hits are combined (0.6 / 0.3 / 0.05 / 0.05) */
  contributors: number[]
  /** number of reaction hits at this moment (may be fractional when a rate is averaged) */
  count: number
  /** member credited in breakdowns */
  owner: number
  conds?: Conds
  /** conditions of a contributor other than the owner, where its own state differs (a rotation run by gcsim) */
  condsBy?: Record<number, Conds>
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
  /** the amplifying or catalyze reaction gcsim logged for a `raw` hit (already in its damage; kept for the counts) */
  reaction?: AmpOrCatalyze
}

/** One elemental application on the (first) enemy, as the run logged it: who applied what, how much gauge, and the
 * auras on the enemy just before and just after, in gauge units (1U = gcsim durability 25) */
export interface AuraSample {
  t: number
  member: number
  element: string
  /** gauge of the application itself (1U, 2U, 4U) */
  gauge: number
  before: Record<string, number>
  after: Record<string, number>
  abil: string
}

/** A reaction on the timeline. `kind`: vaporize, melt, aggravate, spread, the transformative ones (overloaded,
 * shattered, swirl...), the Lunar ones, and those without damage of their own (crystallize, freeze, quicken, burning) */
export interface ReactionMark { t: number; member: number; kind: string; ele?: string }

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
  /** elemental applications on the first enemy with the auras around them (the run's element log) */
  auras?: AuraSample[]
  /** reactions that are not rotation events: no damage of their own (crystallize, freeze, quicken, burning) */
  marks?: ReactionMark[]
}

const TRANS_ABIL = /^(overload|electrocharged|superconduct|swirl|shatter|bloom|burgeon|hyperbloom|burning|lunarcharged|lunarbloom|lunarcrystallize)/
const TRANS_NAME: Record<string, string> = { overload: 'overloaded', shatter: 'shattered' }

/** Every reaction of the rotation in time order: the amplified and catalyzed hits, the transformative and Lunar
 * reaction events, and the marks without damage. This list is what the timeline shows and what the reaction counts
 * are checked against gcsim with. */
export function reactionMarks(rot: Rotation): ReactionMark[] {
  const out: ReactionMark[] = [...(rot.marks ?? [])]
  for (const e of rot.events) {
    if (isTrans(e)) out.push({ t: e.t, member: e.member, kind: e.trans, ...(e.swirlEle ? { ele: e.swirlEle } : {}) })
    else if (isReaction(e)) out.push({ t: e.t, member: e.owner, kind: e.reaction })
    else if (isFlat(e)) { if (e.reaction) out.push({ t: e.t, member: e.member, kind: e.reaction }) }
    else if (e.reaction) out.push({ t: e.t, member: e.member, kind: e.reaction })
    else if (e.hit.startsWith('gcsim:')) {
      // a gcsim run shown with gcsim's own damage (gcsim/parse.ts): reactions are damage entries named after them
      const m = e.hit.slice(6).toLowerCase().match(TRANS_ABIL)
      if (m && !e.hit.includes('(self damage)') && /^gcsim:(overload|electrocharged|superconduct|swirl-\w+|shatter|bloom|burgeon|hyperbloom|burning|lunar\w+)(ed)?( \(aoe\))?$/i.test(e.hit)) out.push({ t: e.t, member: e.member, kind: TRANS_NAME[m[1]] ?? m[1], ...(m[1] === 'swirl' ? { ele: e.hit.slice(6).toLowerCase().split('-')[1]?.split(' ')[0] } : {}) })
    }
  }
  return out.sort((a, b) => a.t - b.t)
}

/** How many times each reaction happened, per member: { 0: { melt: 4 }, 2: { overloaded: 3 } } */
export function reactionCounts(rot: Rotation): Record<number, Record<string, number>> {
  const out: Record<number, Record<string, number>> = {}
  for (const m of reactionMarks(rot)) { const k = m.kind.replace(/-\w+$/, ''); (out[m.member] ??= {})[k] = (out[m.member][k] ?? 0) + 1 }
  return out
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
      const r = e.reaction
      const one = combineRolled(e.contributors.map((i) => {
        const st = (e.condsBy?.[i] ? statsFor(e.condsBy[i], active).ts : ts).total[i]
        return r === 'stellarswirl' || r === 'stellardetonation' ? stellarSwirlPart(st, team.members[i].level, team.enemy, e.mult ?? (r === 'stellarswirl' ? 0.75 : 2), r === 'stellarswirl' ? 'anemo' : 'cryo')
          : lunarReactionPart(st, r, team.members[i].level, team.enemy)
      }))
      events.push({ t: e.t, member: e.owner, id: e.reaction, label: e.reaction, dmg: one * e.count, base: 0 })
      continue
    }
    const m = team.members[e.member]
    // (its own kit's row, or one a teammate's kit lends it: Nicole's Arcane Projections)
    const row = rowOf(ctxTeam, e.member, e.hit)
    if (!row) throw new Error(`Unknown hit ${m.key}.${e.hit}`)
    const hit = row.hit
    const ctx = rowCtx(ctxTeam, ts, e.member, row)
    if (hit.enabled && !hit.enabled(ctx)) continue
    const extra = hit.extra?.(ctx)
    const special = (hit.special?.(ctx) ?? 1) * (e.share ?? 1)
    const lv = rowLevel(ctxTeam, ts, row)
    let stats = ts.total[e.member]
    if (e.live && (e.reaction === 'aggravate' || e.reaction === 'spread')) stats = { ...stats, reactEleMas: statsFor(e.live.conds, e.live.active).ts.total[e.member].eleMas ?? 0 }
    const r = evalHit(e.element ? { ...hit, element: e.element } : hit, stats, extra, lv, team.enemy, m.level, special, e.reaction)
    const n = e.count ?? 1
    events.push({ t: e.t, member: e.member, id: hit.id, label: hit.label[lang], dmg: r.avg * n, base: r.base * n })
  }
  const total = events.reduce((a, e) => a + e.dmg, 0)
  const byMember = team.members.map((_, i) => events.filter((e) => e.member === i).reduce((a, e) => a + e.dmg, 0))
  return { total, dps: total / rot.duration, events, byMember }
}
