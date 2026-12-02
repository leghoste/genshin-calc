// Rotation-level comparison with gcsim.app (commit b107b5d, 500 iterations, 2026-11-28): Zibai team with Linnea
// replaced by an idle Noelle, gcsim's 21 Nightingale's Song stacks, first 18s rotation. gcsim averages per hit.
// Zibai's hits are held to 5%; the rest is logged: they depend on cast timing and Hydro aura gauge,
// which the preset approximates (see zibaiLunar.ts).
import { expect, it } from 'vitest'
import { simulate } from '../engine/rotation'
import { zibaiLunarRotation, zibaiLunarTeam } from './zibaiLunar'
const G: Record<string, number> = { 'Zibai.shift1': 7377, 'Zibai.shift2': 7137, 'Zibai.shift3': 5074, 'Zibai.shift4': 10993, 'Zibai.shift4Gleam': 50842, 'Zibai.stride1': 20557, 'Zibai.stride2': 195533, 'Zibai.burst1': 17162, 'Zibai.burst2': 256421, 'Columbina.skill': 14383, 'Columbina.ripple': 8632, 'Columbina.giCrystallize': 148587, 'Columbina.burst': 27563, 'Illuga.press': 17397, 'Illuga.burst': 22451, 'Illuga.c2Aedon': 5115, 'Zibai.lunarcrystallize': 30453 }
it('per-hit averages vs gcsim over the first rotation', () => {
  const team = zibaiLunarTeam({ zibaiSig: true, linneaSig: true })
  team.members[1] = { ...team.members[1], key: 'Noelle', weapon: { key: 'Akuoumaru', level: 90, refinement: 1 }, artifacts: { sets: {}, sands: 'def_', goblet: 'def_', circlet: 'critRate_', liquid: {} }, talents: { auto: 1, skill: 1, burst: 1 } }
  // (the idle Noelle never uses her Skill or Burst: no Ascendant Gleam bonus from her)
  team.conds = { ...team.conds, 'team.gleam': false }
  const rot = zibaiLunarRotation({ withLinnea: false, songStacks: 21 })
  rot.events = rot.events.filter((e) => e.t < 18)
  const r = simulate(team, rot)
  const agg: Record<string, [number, number]> = {}
  for (const e of r.events) { const k = `${team.members[e.member].key}.${e.id}`; agg[k] = agg[k] ?? [0, 0]; agg[k][0] += e.dmg; agg[k][1] += e.id === 'lunarcrystallize' ? e.dmg / 1 : 1 }
  const rows = Object.entries(G).map(([k, g]) => { const a = agg[k]; const mine = a ? (k.endsWith('lunarcrystallize') ? a[0] : a[0] / a[1]) : NaN; return `${k.padEnd(24)} gcsim ${String(g).padStart(7)} mine ${String(Math.round(mine)).padStart(7)} ${(((mine / g) - 1) * 100).toFixed(1)}%` })
  console.log('CMP\n' + rows.join('\n'))
  // gcsim cumulative damage, median at 22s (all actions of the rotation finished, a few extra Ripple ticks)
  const GCSIM_TOTAL = 2590008
  console.log('TOTAL18', Math.round(r.total), 'gcsim', GCSIM_TOTAL, `${((r.total / GCSIM_TOTAL - 1) * 100).toFixed(1)}%`)
  expect(Math.abs(r.total / GCSIM_TOTAL - 1)).toBeLessThan(0.03)
  for (const k of Object.keys(G).filter((k) => k.startsWith('Zibai.') && !k.endsWith('lunarcrystallize'))) {
    const a = agg[k]
    expect(Math.abs(a[0] / a[1] / G[k] - 1)).toBeLessThan(0.05)
  }
})
