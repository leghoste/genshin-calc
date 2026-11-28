// KQMS liquid substat allocation: hill climbing on the rotation total.
// Greedy roll-by-roll fill, then pairwise moves until no single move improves the result.
// Several members are optimised in turn (coordinate descent), since their stats feed each other.
import { liquidCap, KQMS_LIQUID } from './kqms'
import { simulate, type Rotation } from './rotation'
import type { SubKey, TeamCtx } from './types'

export interface OptimizeSpec {
  member: number
  /** substats the optimiser may move rolls into */
  keys: SubKey[]
  /** rolls fixed before optimisation (e.g. ER to meet an energy requirement) */
  fixed?: Partial<Record<SubKey, number>>
  /** circlet main stats to try */
  circlets?: string[]
}

function clone(team: TeamCtx): TeamCtx {
  return structuredClone(team)
}

function evaluate(team: TeamCtx, rot: Rotation) {
  return simulate(team, rot).total
}

function optimiseMember(team: TeamCtx, rot: Rotation, spec: OptimizeSpec): TeamCtx {
  let best: TeamCtx | null = null
  let bestVal = -Infinity
  const circlets = spec.circlets ?? [team.members[spec.member].artifacts.circlet]
  for (const circlet of circlets) {
    const t = clone(team)
    const art = t.members[spec.member].artifacts
    art.circlet = circlet
    const fixed = spec.fixed ?? {}
    const pool = KQMS_LIQUID - Object.values(fixed).reduce((a, b) => a + (b ?? 0), 0)
    const caps = Object.fromEntries(spec.keys.map((k) => [k, liquidCap(art, k) - (fixed[k] ?? 0)])) as Record<SubKey, number>
    const alloc: Partial<Record<SubKey, number>> = {}
    const apply = () => { art.liquid = { ...fixed }; for (const k of spec.keys) art.liquid[k] = (fixed[k] ?? 0) + (alloc[k] ?? 0) }

    // greedy fill
    for (let r = 0; r < pool; r++) {
      let pick: SubKey | null = null
      let pickVal = -Infinity
      for (const k of spec.keys) {
        if ((alloc[k] ?? 0) >= caps[k]) continue
        alloc[k] = (alloc[k] ?? 0) + 1
        apply()
        const v = evaluate(t, rot)
        alloc[k]! -= 1
        if (v > pickVal) { pickVal = v; pick = k }
      }
      if (!pick) break
      alloc[pick] = (alloc[pick] ?? 0) + 1
    }
    apply()
    let cur = evaluate(t, rot)
    // pairwise moves of 1..2 rolls
    for (let improved = true; improved;) {
      improved = false
      for (const from of spec.keys) for (const to of spec.keys) {
        if (from === to) continue
        for (const step of [2, 1]) {
          if ((alloc[from] ?? 0) < step || (alloc[to] ?? 0) + step > caps[to]) continue
          alloc[from]! -= step; alloc[to] = (alloc[to] ?? 0) + step
          apply()
          const v = evaluate(t, rot)
          if (v > cur + 1e-9) { cur = v; improved = true; break }
          alloc[from]! += step; alloc[to]! -= step
          apply()
        }
      }
    }
    if (cur > bestVal) { bestVal = cur; best = clone(t) }
  }
  return best!
}

export function optimiseTeam(team: TeamCtx, rot: Rotation, specs: OptimizeSpec[], rounds = 3): TeamCtx {
  let t = clone(team)
  for (let i = 0; i < rounds; i++) {
    const before = evaluate(t, rot)
    for (const s of specs) t = optimiseMember(t, rot, s)
    if (evaluate(t, rot) <= before + 1e-6 && i > 0) break
  }
  return t
}
