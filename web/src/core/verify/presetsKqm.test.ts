// The gcsim presets as the site shows them: KQM guides' gear and the rotation of gcsim's run with that gear
// (fixtures/kqm-*.json). This engine's total against gcsim's total for that run.
import { describe, expect, it } from 'vitest'
import { PRESETS } from '../presets'
import { simulate } from '../engine/rotation'

describe('presets (KQM gear) against their gcsim run', () => {
  for (const p of PRESETS.filter((x) => x.timeline)) {
    it(`${p.id}: within 3%`, () => {
      const fx = p.timeline!.fixture
      const gcsim = fx.hits.reduce((a, h) => a + h.avg, 0) + fx.trans.reduce((a, h) => a + h.avg, 0)
      const mine = simulate(p.team(), p.rotation()).total
      ;(globalThis as unknown as { process: { stdout: { write: (s: string) => void } } }).process.stdout.write(`PRESET ${p.id}: ${(mine / 1e3).toFixed(1)}k vs gcsim ${(gcsim / 1e3).toFixed(1)}k (${((mine / gcsim - 1) * 100).toFixed(2)}%)\n`)
      expect(Math.abs(mine / gcsim - 1)).toBeLessThan(0.03)
    }, 60000)
  }
})
