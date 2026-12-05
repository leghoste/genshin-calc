// T1 (the compiled scenario) must give what simulate() gives, for every preset and member, with the member's own
// artifacts and with other pieces.
import { describe, expect, it } from 'vitest'
import { PRESETS } from '../presets'
import { simulate } from '../engine/rotation'
import { compileScenario } from './compile'
import { artifactsOf } from '../library/build'
import { synthLibrary } from './synth'
import type { TeamCtx, Stats } from '../engine/types'
import type { LibArt } from '../library/types'

const withReal = (team: TeamCtx, i: number, real: Stats): TeamCtx => ({ ...team, members: team.members.map((m, j) => (j === i ? { ...m, artifacts: { ...m.artifacts, real } } : m)) })

const LIB = synthLibrary(200, ['GladiatorsFinale', 'EmblemOfSeveredFate', 'CrimsonWitchOfFlames'], 7)
const pieces = (k: number): LibArt[] => (['flower', 'plume', 'sands', 'goblet', 'circlet'] as const).map((s, i) => LIB.filter((a) => a.slotKey === s)[(k * 7 + i * 3) % 30])

describe('compiled scenario equals simulate()', () => {
  for (const p of PRESETS) {
    it(p.id, () => {
      const team = p.team(), rot = p.rotation()
      for (let i = 0; i < team.members.length; i++) {
        const c = compileScenario(team, rot, i)
        const want0 = simulate(team, rot).total
        expect(Math.abs(c.evaluate(currentOf(team, i)) / want0 - 1)).toBeLessThan(1e-9)
        for (let k = 0; k < 3; k++) {
          const real = artifactsOf(pieces(k + i * 3)).real as Stats
          const want = simulate(withReal(team, i, real), rot).total
          const got = c.evaluate(real)
          expect(Math.abs(got / want - 1), `${p.id} member ${i} candidate ${k}: ${got} vs ${want}`).toBeLessThan(1e-9)
        }
      }
    }, 60000)
  }
})

import { currentReal as currentOf } from './compile'

import { rng } from './synth'
import { ART_KEYS, vectorOf } from './compile'

describe('bounds over a box hold', () => {
  for (const p of PRESETS) {
    it(p.id, () => {
      const team = p.team(), rot = p.rotation()
      const r = rng(5)
      for (let i = 0; i < team.members.length; i++) {
        const c = compileScenario(team, rot, i)
        const base = vectorOf(currentOf(team, i))
        for (let trial = 0; trial < 4; trial++) {
          const lo = base.map((x) => x * (0.3 + 0.4 * r()))
          const hi = lo.map((x, k) => x + (ART_KEYS[k].endsWith('_') ? 0.6 * r() : ART_KEYS[k] === 'eleMas' ? 300 * r() : 2000 * r()))
          const u = new Float64Array(ART_KEYS.length)
          const b = c.bounds(lo, hi, u)
          for (let s = 0; s < 12; s++) {
            const v = lo.map((x, k) => x + (hi[k] - x) * (s === 0 ? 0 : s === 1 ? 1 : r()))
            const val = c.evaluate(v)
            let lin = b.c
            for (let k = 0; k < u.length; k++) lin += u[k] * v[k]
            expect(b.top, `${p.id} member ${i}: top`).toBeGreaterThanOrEqual(val * (1 - 1e-9))
            expect(lin, `${p.id} member ${i}: linear`).toBeGreaterThanOrEqual(val * (1 - 1e-9))
          }
        }
      }
    }, 120000)
  }
})
