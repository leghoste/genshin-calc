// An enemy with HP (enemy.hp): conditions on the enemy's HP follow the damage dealt; the rotation stays whole (the
// headline is a full rotation) and the time to kill is reported apart.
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
  it('a preset against an enemy with HP: the rotation stays whole, the time to kill is apart', () => {
    const p = PRESETS.find((x) => x.timeline)!
    const team = p.team(), rot = p.rotation()
    const full = simulate(team, rot).total
    // killed within the rotation
    const half = untilKill({ ...team, enemy: { ...team.enemy, hp: full / 2 } }, rot, 'en')
    expect(half.duration).toBe(rot.duration)
    expect(half.killedAt!).toBeLessThan(rot.duration)
    expect(half.killRotations).toBeUndefined()
    expect(simulate({ ...team, enemy: { ...team.enemy, hp: full / 2 } }, half).total).toBeGreaterThan(full * 0.9)
    // three rotations' worth of HP
    const big = untilKill({ ...team, enemy: { ...team.enemy, hp: full * 3 } }, rot, 'en')
    expect(big.duration).toBe(rot.duration)
    expect(big.killRotations!).toBeCloseTo(3, 1)
    expect(big.killedAt!).toBeCloseTo(3 * rot.duration, 0)
  })
})
