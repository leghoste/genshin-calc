// One member's scenario across artifact set configurations. A configuration's damage comes from the compiled scenario
// (compile.ts) with that member wearing those sets. Most 2-piece bonuses are a fixed stat on the wearer in every state
// of the rotation (Gladiator's ATK +18%, Emblem's Energy Recharge +20%): those are not compiled, they are added to the
// artifact vector. A 2-piece bonus that depends on the moment (Obsidian Codex in Nightsoul's Blessing) and every
// 4-piece bonus get a compiled scenario of their own, made when a search first needs it.
import { computeTeamStats, condDefaults, condValue, memberBase, tallyOf, targets } from '../engine/aggregate'
import { setBuffs } from '../engine/registry'
import type { Rotation } from '../engine/rotation'
import type { BuffCtx, Conds, Stats, TeamCtx } from '../engine/types'
import { ART_KEYS, compileScenario, currentReal, vectorOf, type Compiled, type VecKeys } from './compile'

export type SetCounts = Record<string, number>

/** the set bonuses a set of pieces gives: sets with 2 or more pieces, at 2 or 4 */
export function bonusOf(counts: SetCounts): SetCounts {
  const out: SetCounts = {}
  for (const [k, n] of Object.entries(counts)) if (n >= 2) out[k] = n >= 4 ? 4 : 2
  return out
}
const keyOf = (sets: SetCounts) => Object.entries(sets).filter(([, n]) => n >= 2).sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k}:${n}`).join('+')

export interface ScenarioOptions {
  /** conditions to use with these sets (their effects' uptimes on the rotation); merged under the team's own */
  condsFor?: (sets: SetCounts) => Conds
}

export class SetScenario {
  readonly keys: VecKeys
  /** static 2-piece bonuses, as vectors in `keys` order */
  readonly static2 = new Map<string, Float64Array>()
  /** sets whose 2-piece bonus is not a fixed stat (compiled with it) */
  readonly dynamic2 = new Set<string>()
  private cache = new Map<string, Compiled>()
  compiles = 0

  readonly team: TeamCtx
  readonly rot: Rotation
  readonly member: number
  private opts: ScenarioOptions

  constructor(team: TeamCtx, rot: Rotation, member: number, sets: string[], opts: ScenarioOptions = {}) {
    this.team = team; this.rot = rot; this.member = member; this.opts = opts
    const found = new Map<string, Stats>()
    const extra = new Set<string>()
    for (const s of sets) {
      const st = staticTwoPiece(team, rot, member, s)
      if (st === undefined) { this.dynamic2.add(s); continue }
      found.set(s, st)
      for (const k of Object.keys(st)) if (!(ART_KEYS as readonly string[]).includes(k)) extra.add(k)
    }
    this.keys = [...ART_KEYS, ...[...extra].sort()]
    for (const [s, st] of found) this.static2.set(s, vectorOf(st, this.keys))
  }

  /** the member's artifact stats in the team now, as a vector */
  current(): Float64Array { return vectorOf(currentReal(this.team, this.member), this.keys) }

  /** the compiled scenario for exactly these bonuses (static 2-pieces left out: they go into the vector) */
  compiled(sets: SetCounts): Compiled {
    const k = keyOf(sets)
    let c = this.cache.get(k)
    if (!c) {
      const members = this.team.members.map((m, i) => (i === this.member ? { ...m, artifacts: { ...m.artifacts, sets: { ...sets } } } : m))
      const team: TeamCtx = { ...this.team, members, conds: { ...this.opts.condsFor?.(sets), ...this.team.conds } }
      c = compileScenario(team, this.rot, this.member, { keys: this.keys })
      this.compiles++
      this.cache.set(k, c)
    }
    return c
  }

  /** split bonuses into the compiled part and the static vector */
  split(bonus: SetCounts): { sets: SetCounts; add?: Float64Array } {
    const sets: SetCounts = {}
    let add: Float64Array | undefined
    for (const [k, n] of Object.entries(bonus)) {
      const st = n === 2 ? this.static2.get(k) : undefined
      if (st) { add ??= new Float64Array(this.keys.length); for (let i = 0; i < st.length; i++) add[i] += st[i] }
      else sets[k] = n
    }
    return { sets, add }
  }

  private buf = new Float64Array(0)
  /** damage of a build whose pieces sum to `v` and whose set counts are `counts` */
  exact(counts: SetCounts, v: ArrayLike<number>): number {
    const { sets, add } = this.split(bonusOf(counts))
    const c = this.compiled(sets)
    if (!add) return c.evaluate(v)
    if (this.buf.length !== v.length) this.buf = new Float64Array(v.length)
    for (let i = 0; i < v.length; i++) this.buf[i] = v[i] + add[i]
    return c.evaluate(this.buf)
  }
}

/** The 2-piece bonus of `set` on the member when it is the same fixed stats in every state of the rotation, read
 * nothing from anyone's stats and go to no one else; undefined otherwise. Sets without a 2-piece bonus give {}. */
export function staticTwoPiece(team: TeamCtx, rot: Rotation, member: number, set: string): Stats | undefined {
  const buffs = setBuffs({ [set]: 2 })
  if (!buffs.length) return {}
  const members = team.members.map((m, i) => (i === member ? { ...m, artifacts: { ...m.artifacts, sets: { [set]: 2 } } } : m))
  const base: TeamCtx = { ...team, members }
  const ts = computeTeamStats(base)
  const totalB = ts.total.map((s) => Object.fromEntries(Object.entries(s).map(([k, x]) => [k, x * 1.7 + 50])))
  const states = new Map<string, TeamCtx>()
  for (const e of rot.events) {
    const active = e.active ?? rot.active
    const k = `${active}|${e.conds ? JSON.stringify(e.conds) : ''}`
    if (!states.has(k)) states.set(k, { ...base, active, conds: { ...base.conds, ...e.conds } })
  }
  if (!states.size) states.set('', base)
  let want: string | undefined
  let out: Stats | undefined
  const tally = tallyOf(base)
  for (const t of states.values()) {
    const defaults = condDefaults(t)
    const sum: Stats = {}
    for (const b of buffs) {
      const cv = condValue(t, member, b)
      if (cv === false || cv === 0 || cv === undefined) continue
      const scale = b.cond?.kind === 'toggle' && typeof cv === 'number' && cv > 0 && cv < 1 ? cv : 1
      const tg = targets(b, member, t)
      const ctx = (total: Stats[], target: number): BuffCtx => ({
        team: t, owner: member, target, total, premod: total, tally, base: t.members.map((m) => memberBase(m).base), member: (i) => t.members[i],
        cond: (id) => { const k = id.startsWith('team.') ? id : `${t.members[member].key}.${id}`; return t.conds[k] ?? defaults[k] },
      })
      for (const target of tg) {
        const a = b.value(ctx(ts.total, target)), z = b.value(ctx(totalB, target))
        if (JSON.stringify(a) !== JSON.stringify(z)) return undefined
        const nonEmpty = Object.values(a).some((x) => x)
        if (!nonEmpty) continue
        if (target !== member) return undefined
        for (const [k, x] of Object.entries(a)) if (x) sum[k] = (sum[k] ?? 0) + x * scale
      }
    }
    const j = JSON.stringify(Object.entries(sum).sort())
    if (want === undefined) { want = j; out = sum } else if (j !== want) return undefined
  }
  return out
}
