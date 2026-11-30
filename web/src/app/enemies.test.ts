import { describe, expect, it } from 'vitest'
import { ENEMIES, enemyByKey, enemyWith } from './enemies'
import { enemyRes } from '../core/engine/damage'
import { expandScript, gcsimConfig } from '../core/gcsim/config'
import { defaultMember } from './state'

describe('enemies', () => {
  it('has the list with RES agreed by gcsim and Project Amber', () => {
    expect(ENEMIES.length).toBeGreaterThan(300)
    const n = enemyByKey('alldevouringnarwhal')!
    expect(n.res.hydro).toBe(0.7)
    const e = enemyWith({ level: 100, res: 0.1 }, n)
    expect(e.res).toBe(0.1)
    expect(e.resBy).toEqual({ hydro: 0.7 })
    expect(enemyRes({}, e, 'hydro')).toBeCloseTo(0.7, 9)
    expect(enemyRes({}, e, 'pyro')).toBeCloseTo(0.1, 9)
  })
  it('passes per-element RES to gcsim on top of the base', () => {
    const e = enemyWith({ level: 100, res: 0.1 }, enemyByKey('alldevouringnarwhal'))
    const cfg = gcsimConfig({ members: [defaultMember('Bennett')], active: 0, conds: {}, enemy: e }, expandScript('bennett skill;'))
    expect(cfg).toMatch(/target lvl=100 resist=0\.1 hydro=0\.6;/)
  })
})
