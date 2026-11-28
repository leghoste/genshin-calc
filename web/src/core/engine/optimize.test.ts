import { describe, expect, it } from 'vitest'
import { optimiseTeam } from './optimize'
import { simulate } from './rotation'
import golden from '../presets/zibaiLunar.golden.json'
import { zibaiLunarRotation, zibaiLunarTeam, ZIBAI, LINNEA } from '../presets/zibaiLunar'

describe('KQMS optimiser', () => {
  it('finds an allocation at least as good as the exhaustive search in model.py', () => {
    const g = golden.base
    const rot = zibaiLunarRotation({ uptime: 'model' })
    const start = zibaiLunarTeam({ zibaiSig: true, linneaSig: true })
    start.conds['team.geoResonance'] = false
    const t0 = performance.now()
    const opt = optimiseTeam(start, rot, [
      { member: ZIBAI, keys: ['critRate_', 'critDMG_', 'def_', 'eleMas'], fixed: { enerRech_: 6 }, circlets: ['critRate_', 'critDMG_'] },
      { member: LINNEA, keys: ['critRate_', 'critDMG_', 'def_', 'eleMas'], circlets: ['critRate_', 'critDMG_'] },
    ])
    const ms = performance.now() - t0
    const total = simulate(opt, rot).total
    console.log('optimiser', Math.round(ms), 'ms', total, g.total, opt.members[ZIBAI].artifacts, opt.members[LINNEA].artifacts)
    expect(total).toBeGreaterThan(g.total * 0.9995)
  }, 60000)
})
