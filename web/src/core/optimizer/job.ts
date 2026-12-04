// One optimizer job as it travels to a worker: plain data (the team, the frozen rotation, the pool), and the search
// one worker runs on its share of the work units.
import type { Rotation } from '../engine/rotation'
import type { Conds, TeamCtx } from '../engine/types'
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
  /** minimum stat sums of the pieces, by stat key (the caller takes the rest of the stat off) */
  minimums?: Record<string, number>
  sets4?: string[]
  free?: boolean
  fixed?: Record<number, string>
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

/** the uptimes of the member's set effects with these sets on the rotation (what the calculator gives the current ones) */
export function condsForSets(job: Pick<Job, 'team' | 'rotation' | 'member' | 'units'>) {
  return (sets: SetCounts): Conds => {
    const team = { ...job.team, members: job.team.members.map((m, i) => (i === job.member ? { ...m, artifacts: { ...m.artifacts, sets } } : m)) }
    const key = job.team.members[job.member].key + '.'
    const own = Object.keys(sets)
    return Object.fromEntries(Object.entries(gearUptimes(team, job.rotation, job.units)).filter(([k]) => k.startsWith(key) && own.some((s) => k.startsWith(`${key}${s}.`))))
  }
}

export function scenarioOf(job: Job): SetScenario {
  const sets = [...new Set(job.arts.map((a) => a.setKey))]
  return new SetScenario(job.team, job.rotation, job.member, sets, { condsFor: condsForSets(job) })
}

/** run worker w's part of the job (of W workers); `threshold` reads the best K-th value other workers found; `pause`
 * lets the caller take messages between units */
export async function runShare(job: Job, w: number, W: number, threshold: () => number, pause: () => Promise<void>,
  progress: (r: JobResult) => void, sc = scenarioOf(job)): Promise<JobResult> {
  const pool = job.arts.map((a) => pieceOf(a, sc.keys))
  const minimums = Object.entries(job.minimums ?? {}).map(([k, min]) => ({ index: sc.keys.indexOf(k), min })).filter((c) => c.index >= 0)
  const deadline = job.deadline !== undefined ? performance.now() + (job.deadline - Date.now()) : undefined
  const s = prepareSearch(sc, pool, { top: job.top, deadline, budgetMs: job.budgetMs, constraints: minimums, sets4: job.sets4, free: job.free, fixed: job.fixed, threshold, part: { w, W } })
  let open = -Infinity, done = 0, last = performance.now()
  const result = (): JobResult => ({ builds: s.builds, status: s.stopped ? 'timeout' : 'proved', openBound: s.stopped ? open : undefined, evals: s.evals, units: s.units.length, done })
  progress(result())
  for (let i = 0; i < s.units.length; i++) {
    if (s.stopped) { open = Math.max(open, s.units[i].bound); continue }
    if (s.run(i)) done++
    else open = Math.max(open, s.units[i].bound)
    if (performance.now() - last > 60) {
      progress(result())
      await pause()
      last = performance.now()
    }
  }
  return result()
}
