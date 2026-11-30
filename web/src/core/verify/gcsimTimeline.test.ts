// Whole-rotation check against gcsim with buff timing: the rotation presets built from gcsim sample logs
// (presets/gcsim.ts: same hits, on-field character, reactions and the conditions gcsim's log shows at each hit) are
// simulated by this engine and compared with gcsim's damage, hit by hit and in total. "all buffs on" re-runs the same
// hits with the static defaults instead of the timed conditions.
import { expect, it } from 'vitest'
import { simulate } from '../engine/rotation'
import { rotationFromGcsim, TIMELINES } from '../presets/gcsim'

const TOLERANCE: Record<string, number> = { national: 0.005, hydro: 0.01, mavuika: 0.01, hutao: 0.01, skirk: 0.01, chasca: 0.01, arle: 0.01, haitham: 0.01, nilou: 0.01, ayaka: 0.01, hyper: 0.01, clorinde: 0.01, navia: 0.01, lyney: 0.01, wanderer: 0.01, ganyu: 0.01, eula: 0.01, yoimiya: 0.01 }

for (const [name, tl] of Object.entries(TIMELINES)) it(`gcsim timeline ${name}`, () => {
  const team = tl.team()
  const { rotation, matches, unmatched } = rotationFromGcsim(tl)
  const sim = simulate(team, rotation)
  const allOn = simulate(team, { ...rotation, events: rotation.events.map((e) => ({ ...e, conds: undefined })) })
  // simulate keeps event order and skips nothing that matched, so results line up with the sorted matches
  const sorted = [...matches].sort((a, b) => a.event.t - b.event.t)
  expect(sim.events.length).toBe(sorted.length)
  const pct = (a: number, b: number) => `${((a / b - 1) * 100).toFixed(1)}%`
  const byLabel = new Map<string, { gc: number; me: number; n: number }>()
  const per = team.members.map(() => ({ gc: 0, me: 0, on: 0 }))
  sorted.forEach((m, i) => {
    const b = byLabel.get(m.label) ?? { gc: 0, me: 0, n: 0 }
    b.gc += m.gcsim; b.me += sim.events[i].dmg; b.n++
    byLabel.set(m.label, b)
    const c = 'member' in m.event ? m.event.member : m.event.owner
    per[c].gc += m.gcsim; per[c].me += sim.events[i].dmg
  })
  // the static defaults can switch hits off (Arlecchino's physical Normals with Bond on), so sum per member
  for (const e of allOn.events) per[e.member].on += e.dmg
  const gc = per.reduce((a, p) => a + p.gc, 0)
  console.log([
    `TIMELINE ${name}`,
    ...team.members.map((m, i) => `${m.key}: gcsim ${Math.round(per[i].gc)} | timed ${Math.round(per[i].me)} (${pct(per[i].me, per[i].gc)}) | all buffs on ${Math.round(per[i].on)} (${pct(per[i].on, per[i].gc)})`),
    ...[...byLabel.entries()].map(([k, b]) => `  ${k} x${b.n}: gcsim ${Math.round(b.gc)} timed ${Math.round(b.me)} (${pct(b.me, b.gc)})`),
    `unmatched: ${[...new Set(unmatched)].join('; ') || '-'}`,
    `TOTAL gcsim ${Math.round(gc)} | timed ${Math.round(sim.total)} (${pct(sim.total, gc)}) | all buffs on ${Math.round(allOn.total)} (${pct(allOn.total, gc)})`,
  ].join('\n'))
  expect([...new Set(unmatched)]).toEqual(tl.knownUnmatched ?? [])
  expect(Math.abs(sim.total / gc - 1)).toBeLessThan(TOLERANCE[name])
})
