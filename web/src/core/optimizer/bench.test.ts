/// <reference types="node" />
// Stage 0 of the build optimizer: the measurements its design rests on. Run with
//   BENCH=1 npx vitest run src/core/optimizer/bench.test.ts
// Prints, per preset: the rotation's events and condition states, the cost of one simulate() with cached and with
// fresh gear, and of one computeTeamStats(); then the cost of one gcsim run (needs public/gcsim, tools/build-gcsim.sh).
import { describe, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { PRESETS } from '../presets'
import { simulate } from '../engine/rotation'
import { computeTeamStats } from '../engine/aggregate'
import { artifactStatsOf } from '../engine/kqms'
import type { TeamCtx } from '../engine/types'
import { expandScript, gcsimConfig } from '../gcsim/config'

const BENCH = !!process.env.BENCH
const now = () => performance.now()

/** member 0 with its artifact stats nudged, so no cache holds it (as each candidate build would be) */
function fresh(team: TeamCtx, i: number, k: number): TeamCtx {
  const m = team.members[0]
  const real = { ...artifactStatsOf(m.artifacts) }
  real.critRate_ = (real.critRate_ ?? 0) + 1e-6 * (i + 1) * k
  return { ...team, members: [{ ...m, artifacts: { ...m.artifacts, real } }, ...team.members.slice(1)] }
}

describe.skipIf(!BENCH)('optimizer stage 0: engine costs', () => {
  it('simulate() and computeTeamStats() per preset', () => {
    const rows: string[] = []
    for (const p of PRESETS) {
      const team = p.team(), rot = p.rotation()
      const states = new Set(rot.events.map((e) => `${e.active ?? rot.active}|${e.conds ? JSON.stringify(e.conds) : ''}`))
      simulate(team, rot)
      let n = 0, t0 = now()
      while (now() - t0 < 300) { simulate(team, rot); n++ }
      const warm = (now() - t0) / n
      n = 0; t0 = now()
      while (now() - t0 < 600) { simulate(fresh(team, n, 1), rot); n++ }
      const cold = (now() - t0) / n
      n = 0; t0 = now()
      while (now() - t0 < 300) { computeTeamStats(fresh(team, n, 2)); n++ }
      const cts = (now() - t0) / n
      rows.push(`${p.id.padEnd(22)} events ${String(rot.events.length).padStart(4)}  states ${String(states.size).padStart(4)}  simulate cached ${warm.toFixed(2).padStart(7)} ms  fresh ${cold.toFixed(2).padStart(7)} ms  computeTeamStats ${cts.toFixed(3)} ms`)
    }
    console.log('\n' + rows.join('\n'))
  }, 120000)
})

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../public/gcsim')
const haveGcsim = fs.existsSync(path.join(DIR, 'main.wasm.gz'))
type G = { sample?: (cfg: string, seed: string) => string; Go: new () => { importObject: WebAssembly.Imports; run: (i: WebAssembly.Instance) => void } }

describe.skipIf(!BENCH || !haveGcsim)('optimizer stage 0: gcsim', () => {
  it('one gcsim run', async () => {
    const t0 = now()
    new Function(fs.readFileSync(path.join(DIR, 'wasm_exec.js'), 'utf8'))()
    const g = globalThis as unknown as G
    const go = new g.Go()
    const { instance } = await WebAssembly.instantiate(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'main.wasm.gz'))), go.importObject)
    void go.run(instance)
    const load = now() - t0
    const rows: string[] = [`gcsim load ${load.toFixed(0)} ms`]
    for (const p of PRESETS.filter((x) => x.timeline && x.script)) {
      const team = p.team()
      const script = expandScript(p.script!)
      for (const [label, cfg] of [['40 s', gcsimConfig(team, script, { duration: 40 })], ['120 s loop', gcsimConfig(team, script, { duration: 120, loop: true })]] as const) {
        g.sample!(cfg, '1')
        let n = 0; const t1 = now()
        while (n < 3) { g.sample!(cfg, String(n + 2)); n++ }
        rows.push(`${p.id.padEnd(22)} ${label.padEnd(11)} ${((now() - t1) / n).toFixed(0).padStart(5)} ms`)
      }
    }
    console.log('\n' + rows.join('\n'))
  }, 600000)
})

import { compileScenario, currentReal } from './compile'

describe.skipIf(!BENCH)('optimizer stage 0: compiled scenario (T1)', () => {
  it('T1 cost per evaluation', () => {
    const rows: string[] = []
    for (const p of PRESETS) {
      const team = p.team(), rot = p.rotation()
      const cells: string[] = []
      for (let i = 0; i < team.members.length; i++) {
        const t0 = now()
        const c = compileScenario(team, rot, i)
        const compileMs = now() - t0
        const real = currentReal(team, i)
        let n = 0; const t1 = now()
        while (now() - t1 < 150) { real.critRate_ = (real.critRate_ ?? 0) + 1e-9; c.evaluate(real); n++ }
        const us = ((now() - t1) / n) * 1000
        cells.push(`${team.members[i].key.slice(0, 10).padEnd(10)} dep ${c.dependent.length} live buffs ${String(c.livePairs).padStart(3)} terms ${String(c.liveTerms).padStart(3)} ${us.toFixed(0).padStart(5)} us (compile ${compileMs.toFixed(0)} ms)`)
      }
      rows.push(`${p.id} (${rot.events.length} events)\n    ` + cells.join('\n    '))
    }
    console.log('\n' + rows.join('\n'))
  }, 300000)
})
