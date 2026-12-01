/// <reference types="node" />
// The aura model (engine/aura.ts) on whole gcsim runs: fed only the hits' applications, it must keep the same auras
// as gcsim's element log through decay, Electro-Charged and Burning ticks, Freeze and Quicken, and name the same
// reactions. Runs when the gcsim build is present (tools/build-gcsim.sh).
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { gcsimConfig } from './config'
import { AuraSim, type AuraKey } from '../engine/aura'
import { getCharacter } from '../engine/registry'
import type { Element, MemberInput, TeamCtx } from '../engine/types'

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../public/gcsim')
type G = { sample?: (cfg: string, seed: string) => string; Go: new () => { importObject: WebAssembly.Imports; run: (i: WebAssembly.Instance) => void } }
const W: Record<string, string> = { sword: 'DullBlade', claymore: 'WasterGreatsword', polearm: 'BeginnersProtector', catalyst: 'ApprenticesNotes', bow: 'HuntersBow' }
const mem = (key: string): MemberInput => ({ key, level: 90, constellation: 0, talents: { auto: 9, skill: 9, burst: 9 }, weapon: { key: W[getCharacter(key).weaponType], level: 90, refinement: 1 }, artifacts: { sets: {}, sands: 'atk_', goblet: 'atk_', circlet: 'critRate_', liquid: { critRate_: 8, critDMG_: 8 } } })
const have = fs.existsSync(path.join(DIR, 'main.wasm.gz'))
const NAME: Record<string, AuraKey> = { electro: 'electro', pyro: 'pyro', cryo: 'cryo', hydro: 'hydro', dendro: 'dendro', quicken: 'quicken', frozen: 'frozen', burning: 'burning', 'dendro-fuel': 'fuel' }
const parse = (v: unknown) => Object.fromEntries((Array.isArray(v) ? v : []).map((x) => { const [k, d] = String(x).split(': '); return [NAME[k] ?? k, +d] })) as Partial<Record<AuraKey, number>>

const TEAMS: [string, string[], string][] = [
  ['Electro-Charged', ['RaidenShogun', 'Xingqiu', 'Fischl', 'Sucrose'], 'raidenshogun skill; fischl skill; xingqiu skill, burst, attack; sucrose skill, attack:3; raidenshogun burst, attack:5, attack:5, attack:5;'],
  ['Freeze', ['KamisatoAyaka', 'Mona', 'Diona', 'Venti'], 'mona skill, burst; diona skill; venti skill, burst; kamisatoayaka dash, skill, burst, attack:3, dash, attack:3, dash, attack:3;'],
  ['Quicken and Hyperbloom', ['Nahida', 'Xingqiu', 'KukiShinobu', 'Fischl'], 'nahida skill, burst; xingqiu skill, burst, attack; fischl skill; kukishinobu skill; nahida attack:4, attack:4, attack:4, attack:4;'],
  ['Burning and Burgeon', ['Nahida', 'Xiangling', 'Bennett', 'Xingqiu'], 'nahida skill; bennett skill, burst; xiangling skill, burst; nahida attack:4, attack:4; xingqiu skill, burst, attack; nahida attack:4, attack:4, attack:4;'],
  ['Melt and Overloaded', ['Ganyu', 'Xiangling', 'Bennett', 'Fischl'], 'fischl skill; bennett skill, burst; xiangling skill, burst; ganyu skill, burst, aim, aim, aim, aim;'],
  ['Crystallize and Superconduct', ['Ningguang', 'Rosaria', 'Fischl', 'Zhongli'], 'zhongli skill[hold=1]; fischl skill; rosaria skill, burst; ningguang skill, attack:3, charge, attack:3, charge, attack:3, charge;'],
  ['Shatter', ['Noelle', 'Xingqiu', 'Kaeya', 'Albedo'], 'albedo skill; xingqiu skill, burst, attack; kaeya skill, burst; noelle skill, burst, attack:4, attack:4, attack:4;'],
  ['Vaporize both ways', ['HuTao', 'Xingqiu', 'Yelan', 'Xiangling'], 'xiangling skill, burst; yelan skill, burst; xingqiu skill, burst, attack; hutao skill, attack:1, charge, attack:1, charge, attack:1, charge, attack:1, charge, attack:1, charge;'],
]
/** durability (25 = 1U) the model may differ by: a frame or two of decay */
const TOL = 0.5
const KIND: Record<string, string> = { overload: 'overloaded', electrocharged: 'electrocharged', superconduct: 'superconduct', shatter: 'shattered', burning: 'burning' }

describe.skipIf(!have)('aura model on whole gcsim runs', () => {
  for (const [name, keys, script] of TEAMS) {
    it(name, async () => {
      if (!(globalThis as unknown as G).sample) {
        new Function(fs.readFileSync(path.join(DIR, 'wasm_exec.js'), 'utf8'))()
        const go = new (globalThis as unknown as G).Go()
        const { instance } = await WebAssembly.instantiate(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'main.wasm.gz'))), go.importObject)
        void go.run(instance)
      }
      const team: TeamCtx = { members: keys.map(mem), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
      const res = JSON.parse((globalThis as unknown as G).sample!(gcsimConfig(team, script, { duration: 30 }).replace('swap_delay=12', 'swap_delay=12 ignore_burst_energy=true hitlag=false'), '1')) as { error?: string; logs: { event: string; frame: number; msg: string; char_index: number; logs: Record<string, unknown> }[] }
      expect(res.error).toBeUndefined()
      const want: Record<string, number> = {}, got: Record<string, number> = {}
      const count = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1 }
      let worst = 0, steps = 0
      const offs: string[] = []
      const take = (rs: ReturnType<AuraSim['apply']>) => { for (const r of rs) if (r.dmg || ['freeze', 'quicken', 'crystallize'].includes(r.kind)) count(got, r.kind) }
      let first: number | undefined
      // hits of one frame react in gcsim's order, which the log does not keep (it lists reacted hits first): the
      // model is run in every order of the frame's hits and must match the frame's last logged state in one of them
      type App = { e: (typeof res.logs)[number]; before: Partial<Record<AuraKey, number>>; after: Partial<Record<AuraKey, number>> }
      const frames: { f: number; shatter: number[]; apps: App[] }[] = []
      const frameOf = (f: number) => { let x = frames.at(-1); if (!x || x.f !== f) frames.push((x = { f, shatter: [], apps: [] })); return x }
      for (const e of res.logs) {
        const L = e.logs
        if (e.event === 'damage') {
          const abil = String(L.abil).toLowerCase()
          if (typeof L.target === 'number' && first !== undefined && L.target !== first) continue
          const tr = abil.match(/^(overload|electrocharged|superconduct|shatter|burning|swirl)(-\w+)?$/)
          if (tr) count(want, KIND[tr[1]] ?? tr[1])
          if (L.amp) count(want, String(L.amp))
          if (L.cata) count(want, String(L.cata))
          // the hit that shattered may be physical and so absent from the element log: the model is told it was blunt
          if (tr?.[1] === 'shatter') frameOf(e.frame).shatter.push(e.char_index)
          continue
        }
        if (e.event !== 'element') continue
        if (/crystallize shard spawned$/.test(e.msg)) count(want, 'crystallize')
        if (e.msg !== 'application' || typeof L.target !== 'number') continue
        first ??= L.target
        if (L.target !== first) continue
        // Burning's own Pyro ticks are the model's to produce
        if (String(L.abil) === 'burning') continue
        const before = parse(L.existing), after = parse(L.after)
        if ((after.frozen ?? 0) > (before.frozen ?? 0) + 1e-6) count(want, 'freeze')
        if ((after.quicken ?? 0) > (before.quicken ?? 0) + 1e-6 && ['dendro', 'electro'].includes(String(L.applied_ele))) count(want, 'quicken')
        frameOf(e.frame).apps.push({ e, before, after })
      }
      const perms = <T,>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])))
      const sim = new AuraSim()
      for (const fr of frames) {
        sim.advance(fr.f)
        take(sim.pending); sim.pending = []
        const saved = sim.save()
        let best: { state: ReturnType<AuraSim['save']>; rs: ReturnType<AuraSim['apply']>; gap: number; where: string } | undefined
        for (const order of perms(fr.apps).slice(0, 24)) {
          const s2 = sim
          s2.load(saved)
          const rs: ReturnType<AuraSim['apply']> = []
          for (const c of fr.shatter) rs.push(...s2.apply({ f: fr.f, member: c, element: 'physical', dur: 0, blunt: true }))
          for (const { e, before } of order) {
            const L = e.logs
            // a blunt Geo hit (Noelle) on a nearly thawed enemy breaks Frozen by poise, without Shattered: gcsim logs no
            // poise, so the hit is recognised by its outcome
            const poised = String(L.applied_ele) === 'geo' && s2.dur.frozen > 0 && !before.frozen && !fr.shatter.includes(e.char_index)
            rs.push(...s2.apply({ f: fr.f, member: e.char_index, element: String(L.applied_ele) as Element, dur: Number(L.dur), ...(poised ? { blunt: true, poise: 1e4 } : {}) }))
          }
          s2.settle()
          let gap = 0, where = ''
          const last = fr.apps.at(-1)
          if (last) for (const k of new Set([...Object.keys(last.after), ...Object.keys(s2.dur)]) as Set<AuraKey>) {
            if (!(k in s2.dur)) throw new Error(`unknown aura ${k}`)
            const d = Math.abs((s2.dur[k] ?? 0) - (last.after[k] ?? 0))
            if (d > gap) { gap = d; where = `f${fr.f} ${k}: gcsim ${(last.after[k] ?? 0).toFixed(2)}, model ${s2.dur[k].toFixed(2)} (after ${fr.apps.map((x) => `${x.e.logs.applied_ele} ${x.e.logs.dur} ${x.e.logs.abil}`).join(' + ')})` }
          }
          if (!best || gap < best.gap) best = { state: s2.save(), rs, gap, where }
          if (gap <= TOL) break
        }
        sim.load(best!.state)
        take(best!.rs)
        steps += fr.apps.length
        worst = Math.max(worst, best!.gap)
        if (best!.gap > TOL) offs.push(best!.where)
        if (process.env.AURA_DBG === name) console.log(`f${fr.f} ${fr.apps.map((x) => `${x.e.logs.applied_ele} ${x.e.logs.dur} ${x.e.logs.abil} | gcsim ${JSON.stringify(x.e.logs.existing)} -> ${JSON.stringify(x.e.logs.after)}`).join(' ; ')} | model ${JSON.stringify(Object.fromEntries(Object.entries(sim.dur).filter(([, v]) => v > 0).map(([k, v]) => [k, +v.toFixed(2)])))}`)
      }
      sim.advance(30 * 60)
      take(sim.pending)
      console.log(`AURA ${name}: ${steps} applications, worst gauge gap ${(worst / 25).toFixed(3)}U; gcsim ${JSON.stringify(want)} model ${JSON.stringify(got)}`)
      expect(offs.slice(0, 8)).toEqual([])
      for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) if (k !== 'bloom') expect(`${k} ${got[k] ?? 0}`).toBe(`${k} ${want[k] ?? 0}`)
    }, 120000)
  }
})
