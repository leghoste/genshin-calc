// One optimizer job as it travels to a worker: plain data (the team, the frozen rotation, the pool), and the search
// one worker runs on its share of the work units.
import type { Rotation } from '../engine/rotation'
import type { Conds, TeamCtx, WeaponInput } from '../engine/types'
import type { LibArt } from '../library/types'
import { gearUptimes } from '../gear/uptime'
import { SetScenario, type SetCounts } from './scenario'
import { pieceOf } from './pieces'
import { prepareSearch, type Build } from './search'

export interface Job {
  team: TeamCtx
  rotation: Rotation
  member: number
  /** the rotation's actions with their start frames (preset teams): when set effects can trigger */
  units?: { member: number; a: string; f: number }[]
  /** the pool, already filtered */
  arts: LibArt[]
  top?: number
  budgetMs?: number
  /** when the search must stop: wall-clock time (Date.now()); a worker's performance clock starts at its own moment */
  deadline?: number
  /** minimum stats of the character (Energy Recharge...), by stat key */
  minimums?: Record<string, number>
  /** what the character has of those stats outside the artifacts, per weapon (one entry without `weapons`) */
  outside?: Record<string, number>[]
  sets4?: string[]
  free?: boolean
  fixed?: Record<number, string>
  /** weapons to try on the member (default: the one it holds); a build names its weapon by index */
  weapons?: WeaponInput[]
  /** the member's own pieces (ids by slot), the search's starting point */
  seed?: string[]
}

export interface JobResult {
  builds: Build[]
  status: 'proved' | 'timeout'
  /** the largest bound among the units not finished (timeout) */
  openBound?: number
  evals: number
  units: number
  done: number
}

/** the uptimes of the member's set (and weapon) effects with these sets on the rotation, as the calculator works out
 * the current ones */
export function condsForSets(job: Pick<Job, 'team' | 'rotation' | 'member' | 'units'>) {
  return (sets: SetCounts): Conds => {
    const team = { ...job.team, members: job.team.members.map((m, i) => (i === job.member ? { ...m, artifacts: { ...m.artifacts, sets } } : m)) }
    const key = job.team.members[job.member].key + '.'
    const own = [...Object.keys(sets), job.team.members[job.member].weapon.key]
    return Object.fromEntries(Object.entries(gearUptimes(team, job.rotation, job.units)).filter(([k]) => k.startsWith(key) && own.some((s) => k.startsWith(`${key}${s}.`))))
  }
}

/** the team with the member holding this weapon (the player's settings for the old weapon's conditions stay behind) */
export function withWeapon(team: TeamCtx, member: number, w: WeaponInput): TeamCtx {
  const old = team.members[member]
  const prefix = `${old.key}.${old.weapon.key}.`
  const conds = old.weapon.key === w.key ? team.conds : Object.fromEntries(Object.entries(team.conds).filter(([k]) => !k.startsWith(prefix)))
  return { ...team, conds, members: team.members.map((m, i) => (i === member ? { ...m, weapon: { ...w } } : m)) }
}

export function scenarioOf(job: Job): SetScenario {
  const sets = [...new Set(job.arts.map((a) => a.setKey))]
  return new SetScenario(job.team, job.rotation, job.member, sets, { condsFor: condsForSets(job) })
}

/** run worker w's part of the job (of W workers); `threshold` reads the best K-th value other workers found; `pause`
 * lets the caller take messages between units. With several weapons each has its own search; their units run in one
 * order (best bound first) and every search prunes with the best K-th value over all of them. */
export async function runShare(job: Job, w: number, W: number, threshold: () => number, pause: () => Promise<void>,
  progress: (r: JobResult) => void): Promise<JobResult> {
  const deadline = job.deadline !== undefined ? performance.now() + (job.deadline - Date.now()) : undefined
  const top = job.top ?? 10
  let local = -Infinity
  const kth = () => Math.max(threshold(), local)
  const weapons = job.weapons?.length ? job.weapons : [undefined]
  const searches = weapons.map((wp, wi) => {
    const j = wp ? { ...job, team: withWeapon(job.team, job.member, wp) } : job
    const sc = scenarioOf(j)
    const pool = job.arts.map((a) => pieceOf(a, sc.keys))
    const minimums = Object.entries(job.minimums ?? {}).map(([k, min]) => ({ index: sc.keys.indexOf(k), min: min - (job.outside?.[wi]?.[k] ?? 0) })).filter((c) => c.index >= 0)
    return { wi, s: prepareSearch(sc, pool, { top, deadline, budgetMs: job.budgetMs, constraints: minimums, sets4: job.sets4, free: job.free, fixed: job.fixed, threshold: kth, part: { w, W }, seed: wi === 0 ? job.seed : undefined }) }
  })
  const units = searches.flatMap(({ s }) => s.units.map((u, i) => ({ s, i, bound: u.bound }))).sort((a, b) => b.bound - a.bound)
  const merged = (): Build[] => {
    const all = searches.flatMap(({ s, wi }) => s.builds.map((b) => ({ ...b, weapon: job.weapons?.length ? wi : undefined })))
    return all.sort((a, b) => b.value - a.value).slice(0, top)
  }
  let open = -Infinity, done = 0, last = performance.now()
  const stopped = () => searches.some(({ s }) => s.stopped)
  const evals = () => searches.reduce((a, { s }) => a + s.evals, 0)
  const result = (): JobResult => ({ builds: merged(), status: stopped() ? 'timeout' : 'proved', openBound: stopped() ? open : undefined, evals: evals(), units: units.length, done })
  progress(result())
  for (const u of units) {
    if (stopped()) { open = Math.max(open, u.bound); continue }
    if (u.s.run(u.i)) done++
    else open = Math.max(open, u.bound)
    if (searches.length > 1) { const m = merged(); if (m.length >= top) local = Math.max(local, m[m.length - 1].value) }
    if (performance.now() - last > 60) {
      progress(result())
      await pause()
      last = performance.now()
    }
  }
  return result()
}
