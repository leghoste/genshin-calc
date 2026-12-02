import { expect, it } from 'vitest'
import { buffCtx, computeTeamStats } from '../engine/aggregate'
import { combineContributions, evalHit, lunarReactionHit } from '../engine/damage'
import { getKit } from '../engine/registry'
import { talentLevelOf } from '../kits/util'
import { zibaiLunarTeam } from './zibaiLunar'

// gcsim.app run 2026-11-28 (commit b107b5d, 500 iterations): this team with Linnea replaced by an idle
// Noelle (gcsim has no Linnea), same KQMS stats (see gcsimExport.test.ts). Average damage per hit.
// Zibai's Burst happens early with every buff up, so it is the cleanest per-hit anchor; other hits differ
// mostly through buff uptime (Nightingale's Song stacks, SMS/NSU/NCC triggers, Lunar Domain window).
const GCSIM = { 'Zibai.burst1': 17162, 'Zibai.burst2': 256421 }

it('per-hit vs gcsim (Linnea -> idle Noelle)', () => {
  const team = zibaiLunarTeam({ zibaiSig: true, linneaSig: true })
  team.members[1] = { ...team.members[1], key: 'Noelle', weapon: { key: 'Akuoumaru', level: 90, refinement: 1 }, artifacts: { sets: {}, sands: 'def_', goblet: 'def_', circlet: 'critRate_', liquid: {} }, talents: { auto: 1, skill: 1, burst: 1 } }
  team.conds['Columbina.a1Stacks'] = 3
  team.conds['team.geoResonance'] = true
  const variants: Record<string, Record<string, boolean | number>> = {
    allOn: { 'Columbina.burstDomain': true, 'Zibai.a1Moonfall': false },
    moonfall: { 'Columbina.burstDomain': true, 'Zibai.a1Moonfall': true },
  }
  for (const [name, conds] of Object.entries(variants)) {
    // (the idle Noelle never uses her Skill or Burst: no Ascendant Gleam bonus from her)
    const ctx = { ...team, conds: { ...team.conds, 'team.gleam': false, ...conds } }
    const ts = computeTeamStats(ctx)
    const out: Record<string, number> = {}
    ctx.members.forEach((m, i) => {
      const kit = getKit(m.key)
      if (!kit) return
      const bc = buffCtx(ctx, ts, i)
      for (const h of kit.hits) {
        if (h.enabled && !h.enabled(bc)) continue
        const r = evalHit(h, ts.total[i], h.extra?.(bc), talentLevelOf(m, kit, h.talent), ctx.enemy, m.level, h.special?.(bc) ?? 1)
        out[`${m.key}.${h.id}`] = Math.round(r.avg)
      }
    })
    const hits = [0, 2, 3].map((i) => lunarReactionHit(ts.total[i], 'lunarcrystallize', 90, ctx.enemy))
    out['reaction(Z,C,I)'] = Math.round(combineContributions(hits))
    out['reaction(Z,C)'] = Math.round(combineContributions(hits.slice(0, 2)))
    console.log(name, JSON.stringify(out))
    if (name === 'allOn') for (const [k, v] of Object.entries(GCSIM)) expect(Math.abs(out[k] / v - 1)).toBeLessThan(0.01)
    const z = ts.total[0]
    console.log(name, 'Z', JSON.stringify({ def: z.def, em: z.eleMas, cr: z.critRate_, gcr: z.geo_critRate_, cd: z.critDMG_, gcd: z.geo_critDMG_, lcd: z.lunarcrystallize_dmg_, base: z.lunarcrystallize_baseDmg_, geoInc: z.geo_dmgInc, dInc: z.lunarcrystallize_directDmgInc, res: z.geo_enemyRes_ }))
  }
})
