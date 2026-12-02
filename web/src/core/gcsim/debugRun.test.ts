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
import { withSpec } from './charSpecs'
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
    const p = PRESETS.find((x) => x.id === id)!, t0 = p.team()
    // DBG_CONS="Mavuika:2,Citlali:2": constellations for the run
    const cons = Object.fromEntries((proc.env.DBG_CONS ?? '').split(',').filter(Boolean).map((x) => x.split(':')).map(([k, v]) => [k, Number(v)]))
    const team = { ...t0, members: t0.members.map((m) => ({ ...m, constellation: cons[m.key] ?? m.constellation })) }
    // (with constellations changed, the characters' own rules join the preset's, as in the constellation check; DBG_SPEC=0 keeps the preset's alone)
    const tl = proc.env.DBG_CONS && proc.env.DBG_SPEC !== '0' ? withSpec(p.timeline!, team) : p.timeline!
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
      proc.stdout.write(`${(m.event.t * 60).toFixed(0).padStart(5)} ${m.label.padEnd(44)} gcsim ${m.gcsim.toFixed(0).padStart(8)} here ${mine.toFixed(0).padStart(8)} ${Math.abs(d) > 0.5 ? d.toFixed(1) + '%  <<<' : ''}${proc.env.DBG_CONDS && (Math.abs(d) > 0.5 || proc.env.DBG_CONDS === 'all') ? ' ' + JSON.stringify(m.event.conds) : ''}\n`)
    }
    // DBG_AT=<frame>[,<frame>]: gcsim's own record of the member's hits on those frames (on-field character, modifiers)
    for (const f of (proc.env.DBG_AT ?? '').split(',').filter(Boolean).map(Number))
      for (const h of fx.hits.filter((x) => x.f === f && (only === undefined || String(x.c) === only)))
        proc.stdout.write(`AT ${f} ${h.abil} a=${h.a} src=${h.src ?? '-'} sa=${h.sa ?? '-'} off=${JSON.stringify(h.off ?? [])} ${Object.entries(h.modStats ?? {}).map(([k, v]) => `${k}:${Object.entries(v).filter(([x]) => x !== 'expiry_frame').map(([x, y]) => `${x}=${y}`).join('/')}`).join(' ')}\n`)
    // DBG_LOG=<regex>[@from-to]: gcsim's raw log lines of the shown pass whose message matches (frames as shown above)
    if (proc.env.DBG_LOG) {
      const [re, span] = proc.env.DBG_LOG.split('@'), [lo, hi] = (span ?? '').split('-').map(Number)
      for (const e of (out.logs as { frame: number; msg: string; char_index: number; logs: unknown }[]).filter((e) => e.frame >= pass.a && e.frame < pass.b && new RegExp(re, 'i').test(e.msg) && (!span || (e.frame - pass.a >= lo && e.frame - pass.a <= hi))))
        proc.stdout.write(`LOG ${e.frame - pass.a} c=${e.char_index} ${e.msg} ${JSON.stringify(e.logs).slice(0, Number(proc.env.DBG_LOGW ?? 300))}\n`)
    }
    proc.stdout.write(`unmatched: ${r.unmatched.join(' ; ')}\n`)
  }, 120000)
})
