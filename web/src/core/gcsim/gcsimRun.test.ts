/// <reference types="node" />
// The site's gcsim export (team -> config, preset shorthand -> script) reproduces each preset's gcsim sample: the same
// build of gcsim (public/gcsim, tools/build-gcsim.sh) is run here under Node; skipped when it has not been built.
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { TIMELINES } from '../presets/gcsim'
import { expandScript, gcsimConfig } from './config'

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../public/gcsim')
const have = fs.existsSync(path.join(DIR, 'main.wasm.gz'))
type G = { sample?: (cfg: string, seed: string) => string; Go: new () => { importObject: WebAssembly.Imports; run: (i: WebAssembly.Instance) => void } }

let loaded: Promise<void> | undefined
function load() {
  return (loaded ??= (async () => {
    // wasm_exec.js defines globalThis.Go
    new Function(fs.readFileSync(path.join(DIR, 'wasm_exec.js'), 'utf8'))()
    const g = globalThis as unknown as G
    const go = new g.Go()
    const { instance } = await WebAssembly.instantiate(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'main.wasm.gz'))), go.importObject)
    void go.run(instance)
  })())
}

describe.skipIf(!have)('gcsim export reproduces the presets', () => {
  for (const [name, tl] of Object.entries(TIMELINES)) {
    it(`${name}`, async () => {
      await load()
      const last = Math.max(...tl.fixture.hits.map((h) => h.f), ...tl.fixture.trans.map((h) => h.f))
      const want = tl.fixture.hits.reduce((a, h) => a + h.avg, 0) + tl.fixture.trans.reduce((a, h) => a + h.avg, 0)
      const cfg = gcsimConfig(tl.team(), expandScript(tl.script), { duration: last / 60 + 0.5 })
      const seed = tl.fixture.note.match(/seed (\d+)/)?.[1] ?? '1'
      const out = JSON.parse((globalThis as unknown as G).sample!(cfg, seed)) as { error?: string; logs: { event: string; frame: number; logs: Record<string, number> }[] }
      expect(out.error).toBeUndefined()
      // expected damage per hit (calc events), reactions from their damage events
      let got = 0
      const calcAt = new Set<string>()
      const TR = /^(overload|electrocharged|superconduct|swirl|shatter|bloom|burgeon|hyperbloom|burning)|\(self damage\)/
      for (const e of out.logs) if (e.event === 'calc' && e.frame <= last && !TR.test((e.logs as unknown as { abil: string }).abil)) { got += e.logs.avg_crit_dmg_react || e.logs.avg_crit_dmg; calcAt.add(`${e.frame}|${(e.logs as unknown as { abil: string }).abil}`) }
      for (const e of out.logs) if (e.event === 'damage' && e.frame <= last && !/\(self damage\)/.test((e.logs as unknown as { abil: string }).abil) && !calcAt.has(`${e.frame}|${(e.logs as unknown as { abil: string }).abil}`)) got += e.logs.damage
      if (Math.abs(got / want - 1) > 0.02) {
        const by = new Map<string, number>()
        for (const e of out.logs) if ((e.event === 'calc' || e.event === 'damage') && e.frame <= last) { const k = e.event + ':' + (e.logs as unknown as { abil: string }).abil; by.set(k, (by.get(k) ?? 0) + (e.event === 'calc' ? (e.logs.avg_crit_dmg_react || e.logs.avg_crit_dmg) : e.logs.damage)) }
        const fx = new Map<string, number>()
        for (const h of tl.fixture.hits) fx.set(h.abil, (fx.get(h.abil) ?? 0) + h.avg)
        for (const h of tl.fixture.trans) fx.set('T:' + h.r, (fx.get('T:' + h.r) ?? 0) + h.avg)
        console.log('DIFF ' + name + ' ' + JSON.stringify([...by].map(([k, v]) => [k, Math.round(v)])) + ' FX ' + JSON.stringify([...fx].map(([k, v]) => [k, Math.round(v)])))
      }
      console.log(`${name}: gcsim now ${got.toFixed(0)} vs sample ${want.toFixed(0)} (${((got / want - 1) * 100).toFixed(2)}%)`)
      expect(Math.abs(got / want - 1)).toBeLessThan(0.02)
    }, 60000)
  }
})
