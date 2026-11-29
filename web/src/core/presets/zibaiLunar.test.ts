import { describe, expect, it } from 'vitest'
import { simulate } from '../engine/rotation'
import { computeTeamStats } from '../engine/aggregate'
import golden from './zibaiLunar.golden.json'
import { zibaiLunarRotation, zibaiLunarTeam } from './zibaiLunar'

type G = (typeof golden)['base']
const WHO = ['zib', 'lin', 'col', 'ill'] as const

function run(g: G) {
  const team = zibaiLunarTeam({ zibaiSig: g.zibaiSig, linneaSig: g.linneaSig }, { zibai: g.zibai, linnea: g.linnea })
  // compared without Geo Resonance (see reference/golden.py)
  team.conds['team.geoResonance'] = false
  team.conds['team.geoResonanceShred'] = false
  // model.py keeps Zibai on field for every event
  const rot = zibaiLunarRotation({ uptime: 'model' })
  rot.events = rot.events.map(({ active: _a, ...e }) => e)
  return { team, res: simulate(team, rot) }
}

describe('Zibai lunar team vs reference/model.py', () => {
  for (const [name, g] of Object.entries(golden) as [string, G][]) {
    it(`${name}: total within 0.1%`, () => {
      const { team, res } = run(g)
      const ts = computeTeamStats(team)
      const z = ts.total[0], l = ts.total[1]
      const diag = {
        total: [res.total, g.total, res.total / g.total - 1],
        Z: { def: [z.def, g.stats.Z.DEF], em: [z.eleMas, g.stats.Z.EM] },
        L: { def: [l.def, g.stats.L.DEF], em: [l.eleMas, g.stats.L.EM] },
        byWho: WHO.map((w, i) => [w, res.byMember[i] + (i === 0 ? 0 : 0), (g.byWho as Record<string, number>)[w]]),
        react: res.events.filter((e) => e.id === 'lunarcrystallize').reduce((a, e) => a + e.dmg, 0),
        reactRef: (g.byWho as Record<string, number>).react,
      }
      if (Math.abs(res.total / g.total - 1) >= 0.001) console.log(name, JSON.stringify(diag))
      expect(Math.abs(res.total / g.total - 1)).toBeLessThan(0.001)
    })
  }
  it('relative ordering of scenarios matches', () => {
    const t = Object.fromEntries(Object.entries(golden).map(([k, g]) => [k, run(g as G).res.total]))
    expect(t.base).toBeGreaterThan(t.harb)
    expect(t.base).toBeGreaterThan(t.sling)
    expect(t.harb).toBeGreaterThan(t.both)
  })
})
