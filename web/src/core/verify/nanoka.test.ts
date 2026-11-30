// Cross-check of the four Nod-Krai characters that aspirine.su's data does not have yet (Zibai, Linnea, Columbina,
// Illuga) against nanoka.cc's data (static.nanoka.cc/gi/7.2, the live version; taken 2026-11-30, a cross-check only:
// nanoka also carries beta data). Every talent value at levels 1-15 and the level-90 base HP/ATK/DEF must equal ours.
// The damage formulas themselves are checked against aspirine on 37 other characters (aspirine.test.ts).
import { describe, expect, it } from 'vitest'
import nk from './fixtures/nanoka-nodkrai.json'
import { getCharacter } from '../engine/registry'
import { charBaseStats, type Leveled } from '../stats'

const N = nk as Record<string, { base90: number[]; talents: number[][][] }>

describe('nanoka.cc cross-check (Nod-Krai)', () => {
  for (const [key, v] of Object.entries(N)) {
    it(key, () => {
      const c = getCharacter(key) as unknown as Leveled & { skillParam: Record<string, number[][]> }
      const ours = [c.skillParam.auto, c.skillParam.skill, c.skillParam.burst]
      let n = 0
      v.talents.forEach((levels, ti) => ours[ti].forEach((arr, pi) => {
        if (!Array.isArray(arr) || arr.length < 10) return
        arr.slice(0, 15).forEach((x, lv) => { expect(x, `${key} talent ${ti} param ${pi} lv ${lv + 1}`).toBeCloseTo(levels[lv][pi], 6); n++ })
      }))
      expect(n).toBeGreaterThan(50)
      const s = charBaseStats(c, 90, 6)
      expect(s.hp).toBeCloseTo(v.base90[0], 0)
      expect(s.atk).toBeCloseTo(v.base90[1], 0)
      expect(s.def).toBeCloseTo(v.base90[2], 0)
    })
  }
})
