// A fight until the enemy dies (enemy.hp): conditions on the enemy's HP follow the damage dealt, the rotation ends at
// the kill.
import { describe, expect, it } from 'vitest'
import { enemyHpThreshold } from '../gear/goGear'
import { untilKill } from '../../app/calc'
import { PRESETS } from '../presets'
import { simulate } from '../engine/rotation'

describe('enemy HP', () => {
  it('reads thresholds from condition texts', () => {
    expect(enemyHpThreshold('Enemy HP less than 30%')).toEqual({ below: true, x: 0.3 })
    expect(enemyHpThreshold('A1: Transient Blossom +25% vs enemies below 50% HP Enemy HP below 50%')).toEqual({ below: true, x: 0.5 })
    expect(enemyHpThreshold('Enemy HP greater than 50%')).toEqual({ below: false, x: 0.5 })
    expect(enemyHpThreshold('C6: Burst DMG +15% vs enemies with a lower HP % Enemy HP % lower than Chongyun’s')).toBeUndefined()
  })
  it('a preset until the kill: the damage dealt is the HP, the rotation ends at the kill', () => {
    const p = PRESETS.find((x) => x.timeline)!
    const team = p.team(), rot = p.rotation()
    const full = simulate(team, rot).total
    const ctx = { ...team, enemy: { ...team.enemy, hp: full / 2 } }
    const r = untilKill(ctx, rot, 'en')
    expect(r.killedAt).toBeDefined()
    expect(r.duration).toBeLessThan(rot.duration)
    const dealt = simulate(ctx, r).total
    expect(dealt).toBeGreaterThanOrEqual(full / 2 * 0.98)
    expect(dealt).toBeLessThan(full)
  })
})
