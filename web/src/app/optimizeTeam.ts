// The whole team dressed at once (optimizer stage 3, concept doc "Распределение по отряду"): each member gets a list of
// its best builds with the others as they are; from the lists, the combination without a shared piece that adds the
// most to the team's damage is taken; then again with the new builds (a support's stats change what the others' stats
// are worth), while the team's damage grows. Priorities are not set by hand: a piece goes to whoever it adds most to.
import type { Lang } from '../core/engine/types'
import { simulate } from '../core/engine/rotation'
import { SLOTS, type Library } from '../core/library/types'
import { runJob, type RunHandle } from '../core/optimizer/run'
import type { Build as Found } from '../core/optimizer/search'
import { rotationOf, toCtx } from './calc'
import { memberWith, prepareJob, type OptSettings, type Prepared } from './optimizer'
import type { TeamState } from './state'

export interface TeamPick {
  member: number
  build: Found
  prep: Prepared
}

export interface TeamProgress { round: number; member: number; done: number; of: number }

export interface TeamFinal {
  /** per member: the build it gets, or null when it keeps its own */
  picks: (TeamPick | null)[]
  /** the team's damage per rotation set before, and with the picks */
  base: number
  total: number
  rounds: number
  /** every member's own search proved its list */
  proved: boolean
}

const ROUNDS = 3
const LIST = 30

/** the member's own pieces now (a library build in "Mine" mode), which another member may not take while it keeps them */
function ownPieces(t: TeamState, i: number, lib: Library): string[] {
  const m = t.members[i]
  const b = m.buildId ? lib.builds.find((x) => x.id === m.buildId) : undefined
  return b ? SLOTS.map((s) => b.arts[s]).filter((x): x is string => !!x) : []
}

function totalOf(t: TeamState, lang: Lang): number {
  const ctx = toCtx(t)
  const r = rotationOf(t, ctx, lang)
  return r ? simulate(ctx, r.rotation, lang).total : 0
}

/** the combination of one entry per member (its own build, gain 0, or one from its list) without a piece used twice,
 * with the largest sum of gains: a small branch and bound, members with the largest possible gain first */
export function pickDisjoint(options: { ids: string[]; gain: number }[][]): number[] {
  const n = options.length
  const order = [...Array(n).keys()].sort((a, b) => Math.max(...options[b].map((o) => o.gain)) - Math.max(...options[a].map((o) => o.gain)))
  const best = order.map((i) => Math.max(0, ...options[i].map((o) => o.gain)))
  const rest = order.map((_, k) => best.slice(k).reduce((a, x) => a + x, 0))
  let top = -Infinity, chosen: number[] = new Array(n).fill(0)
  const cur: number[] = new Array(n).fill(0)
  const used = new Set<string>()
  const go = (k: number, sum: number) => {
    if (k === n) { if (sum > top) { top = sum; chosen = [...cur] } return }
    if (sum + rest[k] <= top) return
    const i = order[k]
    const opts = options[i].map((o, j) => ({ o, j })).sort((a, b) => b.o.gain - a.o.gain)
    for (const { o, j } of opts) {
      if (sum + o.gain + (rest[k + 1] ?? 0) <= top) break
      if (o.ids.some((id) => used.has(id))) continue
      for (const id of o.ids) used.add(id)
      cur[i] = j
      go(k + 1, sum + o.gain)
      for (const id of o.ids) used.delete(id)
    }
  }
  go(0, 0)
  return chosen
}

export function optimizeTeam(t0: TeamState, lib: Library, s: OptSettings, lang: Lang, onProgress: (p: TeamProgress) => void): { done: Promise<TeamFinal>; cancel: () => void } {
  let cancelled = false
  let running: RunHandle | null = null
  const n = t0.members.length
  // the time for each member's search: the whole budget over the rounds and members, 5 s at least
  const each = Math.max(5, Math.round(s.budget / (ROUNDS * n)))
  const done = (async (): Promise<TeamFinal> => {
    let team = t0
    const base = totalOf(team, lang)
    let total = base
    let picks: (TeamPick | null)[] = new Array(n).fill(null)
    let proved = true, rounds = 0
    for (let round = 0; round < ROUNDS; round++) {
      rounds = round + 1
      const options: { ids: string[]; gain: number; pick: TeamPick | null }[][] = []
      let allProved = true
      for (let i = 0; i < n; i++) {
        if (cancelled) throw new Error('cancelled')
        onProgress({ round, member: i, done: i, of: n })
        // (a member keeps what it wears: the pieces picked for it in an earlier round, or its library build's)
        const own = { ids: picks[i] ? picks[i]!.build.ids.filter(Boolean) : ownPieces(team, i, lib), gain: 0, pick: picks[i] }
        const prep = prepareJob(team, i, lib, { ...s, goal: 'team', keepTeam: false, budget: each }, lang)
        if (typeof prep === 'string') { options.push([own]); continue }
        prep.job.top = LIST
        running = runJob(prep.job, () => {})
        const f = await running.done
        running = null
        if (f.status !== 'proved') allProved = false
        options.push([own, ...f.builds.map((b) => ({ ids: b.ids.filter(Boolean), gain: b.value - prep.current, pick: { member: i, build: b, prep } }))])
      }
      const choice = pickDisjoint(options)
      const wear = (ch: number[]): TeamState => ({ ...team, members: team.members.map((m, i) => { const o = options[i][ch[i]]; return o.pick && ch[i] > 0 ? memberWith(m, o.pick.build, lib, o.pick.prep.weapons) : m }) })
      let next = wear(choice)
      let nextTotal = totalOf(next, lang)
      // the gains do not always add up (two members wearing a set whose team bonus does not stack): then the best one
      // change alone, if any is a real gain
      if (nextTotal <= total * (1 + 1e-6)) {
        for (let i = 0; i < n; i++) {
          if (!(choice[i] > 0)) continue
          const one = choice.map((c, j) => (j === i ? c : 0))
          const x = wear(one), xt = totalOf(x, lang)
          if (xt > nextTotal) { next = x; nextTotal = xt; choice.splice(0, n, ...one) }
        }
      }
      if (nextTotal <= total * (1 + 1e-6)) break
      picks = options.map((o, i) => (choice[i] > 0 ? o[choice[i]].pick : picks[i]))
      team = next
      total = nextTotal
      proved = allProved
    }
    return { picks, base, total, rounds, proved }
  })()
  return { done, cancel: () => { cancelled = true; running?.cancel() } }
}
