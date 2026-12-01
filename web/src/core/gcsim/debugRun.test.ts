/// <reference types="node" />
// DBG_PRESET=<preset id> [DBG_MEMBER=<slot>]: a fresh looped gcsim run of the preset as the site shows it, each hit with
// gcsim's damage, this engine's and the row it was matched to (for hunting per-hit differences).
import { describe, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { PRESETS } from '../presets'
import { rotationFromGcsim } from '../presets/gcsim'
import { expandScript, gcsimConfig } from './config'
import { fixtureFromLogs, windowFixture } from './fixture'
import { charTimed, gearTimed } from './gearMods'
import { passWindow } from './parse'
import { simulate } from '../engine/rotation'

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../public/gcsim')
type G = { sample?: (cfg: string, seed: string) => string; Go: new () => { importObject: WebAssembly.Imports; run: (i: WebAssembly.Instance) => void } }
const proc = (globalThis as unknown as { process: { env: Record<string, string>; stdout: { write: (s: string) => void } } }).process
const id = proc.env.DBG_PRESET

describe.skipIf(!id || !fs.existsSync(path.join(DIR, 'main.wasm.gz')))('debug a preset run', () => {
  it(String(id), async () => {
    new Function(fs.readFileSync(path.join(DIR, 'wasm_exec.js'), 'utf8'))()
    const g = globalThis as unknown as G
    const go = new g.Go()
    const { instance } = await WebAssembly.instantiate(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'main.wasm.gz'))), go.importObject)
    void go.run(instance)
    const p = PRESETS.find((x) => x.id === id)!, tl = p.timeline!, team = p.team()
    const out = JSON.parse(g.sample!(gcsimConfig(team, expandScript(tl.script), { duration: 120, loop: true }), '1'))
    const pass = passWindow(out)!
    const fx = windowFixture(fixtureFromLogs(out), pass.a, pass.b)
    const gear = gearTimed(team), chars = charTimed(team)
    const r = rotationFromGcsim({ ...tl, team: () => team, fixture: fx, timed: (q) => ({ ...tl.timed?.(q), ...gear(q), ...chars(q) }) })
    const only = proc.env.DBG_MEMBER
    for (const m of [...r.matches].sort((a, b) => a.event.t - b.event.t)) {
      const mem = 'member' in m.event ? m.event.member : m.event.owner
      if (only !== undefined && String(mem) !== only) continue
      const mine = simulate(team, { ...r.rotation, events: [m.event] }).total
      const d = (mine / m.gcsim - 1) * 100
      proc.stdout.write(`${(m.event.t * 60).toFixed(0).padStart(5)} ${m.label.padEnd(44)} gcsim ${m.gcsim.toFixed(0).padStart(8)} here ${mine.toFixed(0).padStart(8)} ${Math.abs(d) > 0.5 ? d.toFixed(1) + '%  <<<' : ''}${proc.env.DBG_CONDS && Math.abs(d) > 0.5 ? ' ' + JSON.stringify(m.event.conds) : ''}\n`)
    }
    proc.stdout.write(`unmatched: ${r.unmatched.join(' ; ')}\n`)
  }, 120000)
})
