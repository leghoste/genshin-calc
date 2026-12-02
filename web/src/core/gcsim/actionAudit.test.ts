/// <reference types="node" />
// AUDIT=1: every action of every character gcsim implements, run alone and in the character's Skill/Burst states, then
// computed by this engine. Reports (to AUDIT_OUT, a JSON file) what gcsim refuses, which gcsim hits no kit row matches
// (they would be left out of the rotation) and where this engine's damage differs from gcsim's.
import { describe, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import framesData from '../../data/frames.json'
import { rotationFromGcsim } from '../presets/gcsim'
import { gcsimConfig, gcsimChar } from './config'
import { fixtureFromLogs } from './fixture'
import { charTimed, gearTimed } from './gearMods'
import { specFor } from './charSpecs'
import { simulate } from '../engine/rotation'
import { getCharacter } from '../engine/registry'
import type { MemberInput, TeamCtx } from '../engine/types'

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../public/gcsim')
type G = { sample?: (cfg: string, seed: string) => string; Go: new () => { importObject: WebAssembly.Imports; run: (i: WebAssembly.Instance) => void } }
const env = (globalThis as unknown as { process: { env: Record<string, string> } }).process.env
const W: Record<string, string> = { sword: 'DullBlade', claymore: 'WasterGreatsword', polearm: 'BeginnersProtector', catalyst: 'ApprenticesNotes', bow: 'HuntersBow' }
export const auditMember = (key: string): MemberInput => ({ key, level: 90, constellation: +(env.AUDIT_CONS ?? 0), talents: { auto: 9, skill: 9, burst: 9 }, weapon: { key: W[getCharacter(key).weaponType], level: 90, refinement: 1 }, artifacts: { sets: {}, sands: 'atk_', goblet: `${getCharacter(key).element}_dmg_`, circlet: 'critRate_', liquid: { critRate_: 8, critDMG_: 8, atk_: 4 } } })
const have = fs.existsSync(path.join(DIR, 'main.wasm.gz')) && !!env.AUDIT

export const PROBES = [
  'attack:6', 'charge', 'attack, charge', 'aim', 'aim[hold=1]', 'skill', 'skill[hold=1]', 'burst', 'high_plunge', 'low_plunge', 'dash', 'jump',
  'skill, attack:6', 'skill, attack, charge', 'skill, aim', 'skill, high_plunge', 'skill, low_plunge', 'skill[hold=1], attack:6',
  'burst, attack:6', 'burst, attack, charge', 'burst, aim', 'burst, high_plunge', 'burst, skill, attack:6', 'skill, burst, attack:6, attack, charge',
  'jump, high_plunge', 'jump, low_plunge', 'burst, jump, high_plunge', 'skill, jump, high_plunge',
  // with Xianyun's Burst up, anyone can jump and plunge
  '@xianyun burst; $ jump, high_plunge', '@xianyun burst; $ jump, low_plunge',
]

describe.skipIf(!have)('action audit', () => {
  it('all characters', async () => {
    new Function(fs.readFileSync(path.join(DIR, 'wasm_exec.js'), 'utf8'))()
    const g = globalThis as unknown as G
    const go = new g.Go()
    const { instance } = await WebAssembly.instantiate(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'main.wasm.gz'))), go.importObject)
    void go.run(instance)
    const only = env.AUDIT_CHARS?.split(',')
    const keys = Object.keys((framesData as unknown as { chars: Record<string, unknown> }).chars).filter((k) => gcsimChar(k) && (!only || only.includes(k)))
    const out: Record<string, Record<string, { error?: string; hits?: number; gcsim?: number; mine?: number; unmatched?: string[]; crash?: string }>> = {}
    for (const key of keys) {
      out[key] = {}
      for (const p of PROBES) {
        const duo = p.startsWith('@') && key !== 'Xianyun'
        if (p.startsWith('@') && !duo) continue
        const team: TeamCtx = { members: duo ? [auditMember(key), auditMember('Xianyun')] : [auditMember(key)], active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
        const script = duo ? p.slice(1).replace('$', gcsimChar(key)!) + ';' : `${gcsimChar(key)} ${p};`
        const cfg = gcsimConfig(team, script, { duration: 25 }).replace('swap_delay=12', 'swap_delay=12 ignore_burst_energy=true')
        let res: { error?: string; logs: never[] }
        try { res = JSON.parse(g.sample!(cfg, '1')) } catch (e) { out[key][p] = { crash: String(e) }; continue }
        if (res.error) { out[key][p] = { error: res.error.split('\n')[0].slice(0, 200) }; continue }
        // an action gcsim could not start is logged, not returned ("could not execute"): the run then has no such action
        try {
          const fx = fixtureFromLogs(res as never)
          const all = fx.hits.reduce((a, h) => a + h.avg, 0) + fx.trans.reduce((a, h) => a + h.avg, 0)
          const sp = specFor(team), gear = gearTimed(team), chars = charTimed(team)
          const r = rotationFromGcsim({ fixture: fx, team: () => team, conds: {}, script: '', ...sp, timed: (q) => ({ ...sp.timed!(q), ...gear(q), ...chars(q) }) })
          const mine = fx.hits.length + fx.trans.length ? simulate(team, r.rotation).total : 0
          const failed = (res.logs as { msg: string; event: string }[]).filter((e) => /could not execute|failed|not implemented/.test(e.msg)).map((e) => e.msg)
          out[key][p] = { hits: fx.hits.length + fx.trans.length, gcsim: Math.round(all), mine: Math.round(mine), unmatched: r.unmatched, ...(failed.length ? { error: `log: ${[...new Set(failed)].slice(0, 2).join(' | ')}` } : {}) }
        } catch (e) { out[key][p] = { crash: String((e as Error).message ?? e).slice(0, 200) } }
      }
    }
    fs.writeFileSync(env.AUDIT_OUT ?? 'action-audit.json', JSON.stringify(out, null, 1))
    // AUDIT_WRITE=1: what the rotation editor may offer per character (data/gcsimActions.json)
    if (env.AUDIT_WRITE && !only) {
      const NI = /not implemented|key hold is invalid/
      const caps: Record<string, { charge: 0 | 1 | 2; aim: 0 | 1; hold: 0 | 1; high: string; low: string }> = {}
      for (const [k, v] of Object.entries(out)) {
        const ok = (p: string) => !!v[p] && !v[p].error && !v[p].crash
        const first = (ps: string[]) => ps.find(ok)
        const how = (p?: string) => (!p ? '' : p.startsWith('@') ? 'air' : p.startsWith('skill') ? 'skill' : p.includes('jump') ? 'jump' : 'any')
        caps[k] = {
          // 2: gcsim wants a Normal Attack right before the Charged one
          charge: ok('charge') ? 1 : ['attack, charge', 'skill, attack, charge', 'burst, attack, charge'].some(ok) ? 2 : 0,
          aim: ['aim', 'skill, aim', 'burst, aim'].some(ok) ? 1 : 0,
          hold: NI.test(v['skill[hold=1]']?.error ?? '') ? 0 : 1,
          // how the character gets airborne: 'any' at once, 'jump' after a jump, 'skill' after the Skill, 'air' only with outside help (Xianyun's Burst)
          high: how(first(['high_plunge', 'jump, high_plunge', 'burst, jump, high_plunge', 'skill, high_plunge', 'skill, jump, high_plunge', '@xianyun burst; $ jump, high_plunge'])),
          low: how(first(['low_plunge', 'jump, low_plunge', 'skill, low_plunge', '@xianyun burst; $ jump, low_plunge'])),
        }
      }
      fs.writeFileSync(path.join(DIR, '../../src/data/gcsimActions.json'), JSON.stringify({ gcsim: 'cc504297', note: 'written by core/gcsim/actionAudit.test.ts (AUDIT=1 AUDIT_WRITE=1)', chars: caps }))
    }
  }, 3600000)
})
