// The search against brute force on small pools, and the set handling against simulate().
import { describe, expect, it } from 'vitest'
import { PRESETS } from '../presets'
import { simulate } from '../engine/rotation'
import { SetScenario, bonusOf, type SetCounts } from './scenario'
import { searchBuilds } from './search'
import { pieceOf, type Piece } from './pieces'
import { synthLibrary } from './synth'
import { artifactsOf } from '../library/build'
import type { LibArt } from '../library/types'

function brute(sc: SetScenario, pool: Piece[], top: number) {
  const by: Piece[][] = [[], [], [], [], []]
  for (const p of pool) by[p.slot].push(p)
  const out: { value: number; ids: string[] }[] = []
  const K = sc.keys.length
  const v = new Float64Array(K)
  const rec = (d: number, picks: Piece[]) => {
    if (d === 5) {
      v.fill(0)
      const counts: SetCounts = {}
      for (const p of picks) { counts[p.set] = (counts[p.set] ?? 0) + 1; for (let k = 0; k < K; k++) v[k] += p.v[k] }
      out.push({ value: sc.exact(counts, v), ids: picks.map((p) => p.id) })
      return
    }
    for (const p of by[d]) rec(d + 1, [...picks, p])
  }
  rec(0, [])
  return out.sort((a, b) => b.value - a.value).slice(0, top)
}

/** the same builds in the same order, values equal up to the order of summing the pieces */
function same(got: { value: number; ids: string[] }[], want: { value: number; ids: string[] }[]) {
  expect(got.length).toBe(want.length)
  got.forEach((b, i) => {
    expect(Math.abs(b.value / want[i].value - 1)).toBeLessThan(1e-12)
    expect(b.ids).toEqual(want[i].ids)
  })
}

const setup = (preset: string, member: number, sets: string[], n: number, seed: number) => {
  const p = PRESETS.find((x) => x.id === preset)!
  const team = p.team(), rot = p.rotation()
  const arts = synthLibrary(n, sets, seed)
  const sc = new SetScenario(team, rot, member, sets)
  return { team, rot, arts, sc, pool: arts.map((a) => pieceOf(a, sc.keys)) }
}

describe('build search', () => {
  it('equals brute force (Neuvillette, three sets)', () => {
    const { sc, pool } = setup('neuvillette-hydro', 0, ['MarechausseeHunter', 'HeartOfDepth', 'GladiatorsFinale'], 34, 3)
    const want = brute(sc, pool, 10)
    const got = searchBuilds(sc, pool, { top: 10 })
    expect(got.status).toBe('proved')
    same(got.builds, want)
  }, 120000)

  it('equals brute force (Raiden, converters re-run per candidate)', () => {
    const { sc, pool } = setup('raiden-national', 0, ['EmblemOfSeveredFate', 'GladiatorsFinale', 'NoblesseOblige'], 28, 5)
    const want = brute(sc, pool, 10)
    const got = searchBuilds(sc, pool, { top: 10 })
    same(got.builds, want)
  }, 300000)

  it('set bonuses as simulate() counts them', () => {
    const { team, rot, arts, sc } = setup('neuvillette-hydro', 0, ['MarechausseeHunter', 'HeartOfDepth', 'GladiatorsFinale', 'EmblemOfSeveredFate'], 120, 9)
    const bySlot = (s: string) => arts.filter((a) => a.slotKey === s)
    const builds: LibArt[][] = [
      [...['flower', 'plume', 'sands', 'goblet'].map((s) => bySlot(s).find((a) => a.setKey === 'MarechausseeHunter')!), bySlot('circlet')[0]],
      [...['flower', 'plume'].map((s) => bySlot(s).find((a) => a.setKey === 'GladiatorsFinale')!), ...['sands', 'goblet'].map((s) => bySlot(s).find((a) => a.setKey === 'EmblemOfSeveredFate')!), bySlot('circlet')[1]],
      [...['flower', 'plume', 'sands'].map((s) => bySlot(s).find((a) => a.setKey === 'HeartOfDepth')!), ...['goblet', 'circlet'].map((s) => bySlot(s).find((a) => a.setKey === 'MarechausseeHunter')!)],
    ]
    for (const b of builds) {
      const arts2 = artifactsOf(b)
      const want = simulate({ ...team, members: team.members.map((m, i) => (i ? m : { ...m, artifacts: arts2 })) }, rot).total
      const counts: SetCounts = {}
      const v = new Float64Array(sc.keys.length)
      for (const a of b) { counts[a.setKey] = (counts[a.setKey] ?? 0) + 1; const p = pieceOf(a, sc.keys); for (let k = 0; k < v.length; k++) v[k] += p.v[k] }
      expect(bonusOf(counts)).toEqual(arts2.sets)
      expect(Math.abs(sc.exact(counts, v) / want - 1)).toBeLessThan(1e-9)
    }
  }, 120000)
})

import { runShare, type Job } from './job'
import { mergeBuilds } from './run'

describe('work split between workers', () => {
  it('four shares merged give the single search', async () => {
    const p = PRESETS.find((x) => x.id === 'neuvillette-hydro')!
    const sets = ['MarechausseeHunter', 'HeartOfDepth', 'GladiatorsFinale']
    const job: Job = { team: p.team(), rotation: p.rotation(), member: 0, arts: synthLibrary(34, sets, 3), top: 10 }
    const lists = []
    let kth = -Infinity
    for (let w = 0; w < 4; w++) {
      const r = await runShare(job, w, 4, () => kth, async () => {}, () => {})
      lists.push(r.builds)
      const m = mergeBuilds(lists, 10)
      if (m.length >= 10) kth = m[9].value
      expect(r.status).toBe('proved')
    }
    const sc = new SetScenario(job.team, job.rotation, 0, sets)
    const want = brute(sc, job.arts.map((a) => pieceOf(a, sc.keys)), 10)
    same(mergeBuilds(lists, 10), want)
  }, 120000)
})

import { withWeapon } from './job'

describe('weapons tried in one job', () => {
  it('equals the best of each weapon searched alone', async () => {
    const p = PRESETS.find((x) => x.id === 'neuvillette-hydro')!
    const sets = ['MarechausseeHunter', 'HeartOfDepth', 'GladiatorsFinale']
    const arts = synthLibrary(30, sets, 4)
    const weapons = [{ key: 'PrototypeAmber', level: 90, refinement: 5 }, { key: 'MappaMare', level: 90, refinement: 5 }]
    const job: Job = { team: p.team(), rotation: p.rotation(), member: 0, arts, top: 10, weapons }
    const lists = []
    let kth = -Infinity
    for (let w = 0; w < 3; w++) {
      const r = await runShare(job, w, 3, () => kth, async () => {}, () => {})
      lists.push(r.builds)
      const m = mergeBuilds(lists, 10)
      if (m.length >= 10) kth = m[9].value
    }
    const got = mergeBuilds(lists, 10)
    const want = weapons.flatMap((wp, wi) => {
      const sc = new SetScenario(withWeapon(job.team, 0, wp), job.rotation, 0, sets)
      return brute(sc, arts.map((a) => pieceOf(a, sc.keys)), 10).map((b) => ({ ...b, weapon: wi }))
    }).sort((a, b) => b.value - a.value).slice(0, 10)
    expect(got.map((b) => b.weapon)).toEqual(want.map((b) => b.weapon))
    same(got, want)
  }, 300000)
})
