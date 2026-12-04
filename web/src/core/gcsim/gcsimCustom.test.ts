/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { rotationFromGcsim } from '../presets/gcsim'
import { actionsToScript, defaultActions, gcsimConfig } from './config'
import { fixtureFromLogs } from './fixture'
import { charTimed, gearTimed } from './gearMods'
import { specFor } from './charSpecs'
import { simulate } from '../engine/rotation'
import { getCharacter } from '../engine/registry'
import type { MemberInput, TeamCtx } from '../engine/types'
const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../public/gcsim')
type G = { sample?: (cfg: string, seed: string) => string; Go: new () => { importObject: WebAssembly.Imports; run: (i: WebAssembly.Instance) => void } }
const W: Record<string, string> = { sword: 'DullBlade', claymore: 'WasterGreatsword', polearm: 'BeginnersProtector', catalyst: 'ApprenticesNotes', bow: 'HuntersBow' }
const mem = (key: string): MemberInput => ({ key, level: 90, constellation: 0, talents: { auto: 9, skill: 9, burst: 9 }, weapon: { key: W[getCharacter(key).weaponType], level: 90, refinement: 1 }, artifacts: { sets: {}, sands: 'atk_', goblet: `${getCharacter(key).element === 'physical' ? 'physical' : getCharacter(key).element}_dmg_`, circlet: 'critRate_', liquid: { critRate_: 8, critDMG_: 8, atk_: 4 } } })
// teams no preset covers, default script (supports E Q, then the first member's E Q and three N3), 1-star gear
const TEAMS = [['Cyno', 'Nahida', 'Baizhu', 'KukiShinobu'], ['Noelle', 'Gorou', 'YunJin', 'Zhongli'], ['Yanfei', 'Xingqiu', 'Bennett', 'Sucrose'], ['Ningguang', 'Lisa', 'Fischl', 'Albedo'], ['Lauma', 'Columbina', 'Nahida', 'Ineffa'], ['Flins', 'Ineffa', 'Columbina', 'Aino'], ['Xiao', 'Furina', 'Faruzan', 'Bennett'], ['Keqing', 'Furina', 'KaedeharaKazuha', 'Bennett'], ['Wriothesley', 'Furina', 'Shenhe', 'Citlali'], ['KamisatoAyato', 'Bennett', 'Xiangling', 'KaedeharaKazuha'], ['Diluc', 'Sucrose', 'Xingqiu', 'Bennett'], ['AratakiItto', 'Gorou', 'Albedo', 'Zhongli'], ['Sethos', 'Fischl', 'Nahida', 'Baizhu'], ['Emilie', 'Lyney', 'Xiangling', 'Bennett'],
  // two Moonsign characters with others: the Ascendant Gleam bonus from a non-Moonsign character's Skill or Burst
  ['Zibai', 'Columbina', 'Illuga', 'Xilonen'], ['Flins', 'Ineffa', 'Columbina', 'Sucrose'], ['Lauma', 'Columbina', 'Nahida', 'Xingqiu']]
const have = fs.existsSync(path.join(DIR, 'main.wasm.gz'))
let loaded: Promise<void> | undefined
const load = () => (loaded ??= (async () => {
  new Function(fs.readFileSync(path.join(DIR, 'wasm_exec.js'), 'utf8'))()
  const g = globalThis as unknown as G
  const go = new g.Go()
  const { instance } = await WebAssembly.instantiate(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'main.wasm.gz'))), go.importObject)
  void go.run(instance)
})())

describe.skipIf(!have)('custom teams: this engine on gcsim runs with the per-character mapping', () => {
  for (const keys of TEAMS) {
    it(`${keys.join(', ')}: within 4% of gcsim`, async () => {
      await load()
      const g = globalThis as unknown as G
      const team: TeamCtx = { members: keys.map(mem), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
      const res = JSON.parse(g.sample!(gcsimConfig(team, actionsToScript(defaultActions(team), team), { duration: 40 }), '1'))
      expect(res.error).toBeUndefined()
      const fx = fixtureFromLogs(res)
      const all = fx.hits.reduce((a, h) => a + h.avg, 0) + fx.trans.reduce((a, h) => a + h.avg, 0)
      const sp = specFor(team), gear = gearTimed(team), chars = charTimed(team)
      const r = rotationFromGcsim({ fixture: fx, team: () => team, conds: {}, script: '', ...sp, timed: (q) => ({ ...sp.timed!(q), ...gear(q), ...chars(q) }) })
      expect(Math.abs(simulate(team, r.rotation).total / all - 1)).toBeLessThan(0.04)
    }, 60000)
  }
})

// Shatter is a reaction like any other (Max, 1 Dec 2026): Geo and claymore hits on a Frozen enemy. Teams built around
// it ("Shatterbedo") must have their Shattered hits in the rotation, computed by this engine as gcsim computes them.
import { reactionCounts } from '../engine/rotation'
const SHATTER: [string[], string][] = [
  [['Albedo', 'Xingqiu', 'Kaeya', 'Rosaria'], 'xingqiu skill, burst, attack; kaeya skill, burst; rosaria skill, burst; albedo skill, attack:5, attack:5, attack:5;'],
  [['Diluc', 'Xingqiu', 'Kaeya', 'Layla'], 'xingqiu skill, burst, attack; kaeya skill, burst; layla skill; diluc attack:4, attack:4, attack:4;'],
  [['Noelle', 'Xingqiu', 'Kaeya', 'Albedo'], 'albedo skill; xingqiu skill, burst, attack; kaeya skill, burst; noelle skill, burst, attack:4, attack:4, attack:4;'],
  [['Zhongli', 'Mona', 'Ganyu', 'Xingqiu'], 'zhongli skill[hold=1]; mona skill; xingqiu skill, burst, attack; ganyu skill, burst; zhongli attack:6, attack:6;'],
]
describe.skipIf(!have)('Shatter teams: Shattered hits counted and computed', () => {
  for (const [keys, script] of SHATTER) {
    it(keys.join(', '), async () => {
      await load()
      const g = globalThis as unknown as G
      const team: TeamCtx = { members: keys.map(mem), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
      const res = JSON.parse(g.sample!(gcsimConfig(team, script, { duration: 40 }).replace('swap_delay=12', 'swap_delay=12 ignore_burst_energy=true'), '1'))
      expect(res.error).toBeUndefined()
      const fx = fixtureFromLogs(res)
      const sp = specFor(team), gear = gearTimed(team), chars = charTimed(team)
      const r = rotationFromGcsim({ fixture: fx, team: () => team, conds: {}, script: '', ...sp, timed: (q) => ({ ...sp.timed!(q), ...gear(q), ...chars(q) }) })
      const counts = reactionCounts(r.rotation)
      const shatters = Object.values(counts).reduce((a, c) => a + (c.shattered ?? 0), 0)
      const gShat = fx.trans.filter((x) => x.r === 'shatter')
      const sim = simulate(team, r.rotation)
      const mineShat = sim.events.filter((e) => e.id === 'shattered').reduce((a, e) => a + e.dmg, 0)
      const all = fx.hits.reduce((a, h) => a + h.avg, 0) + fx.trans.reduce((a, h) => a + h.avg, 0)
      ;(globalThis as unknown as { process: { stdout: { write: (s: string) => void } } }).process.stdout.write(`SHATTER ${keys.join(',')}: ${shatters} shatters, gcsim ${gShat.reduce((a, x) => a + x.avg, 0).toFixed(0)} here ${mineShat.toFixed(0)}; team ${((sim.total / all - 1) * 100).toFixed(2)}%; freezes ${Object.values(counts).reduce((a, c) => a + (c.freeze ?? 0), 0)}; ${JSON.stringify(counts)}\n`)
      expect(shatters).toBe(gShat.length)
      expect(shatters).toBeGreaterThan(0)
      expect(Math.abs(mineShat / gShat.reduce((a, x) => a + x.avg, 0) - 1)).toBeLessThan(0.005)
    }, 60000)
  }
})

// Stellar gear on a looped run, as the rotation panel runs it: Whitelake Frostfeather's stacks (one gcsim modifier per
// stack), Heart of the Furnace's 4-piece Stellar DMG for the party and Disenchantment in Deep Shadow (reaction bonuses
// gcsim logs apart from the stat modifiers). Each member with its KQM gear, the site's default.
import { defaultMember } from '../../app/state'
import { parseRun } from './parse'
import { windowFixture } from './fixture'
const STELLAR = [['Odette', 'Keqing', 'Sucrose', 'YaeMiko'], ['Mitya', 'Odette', 'Diona', 'Bennett'], ['Mitya', 'Odette', 'Valeriy', 'Sucrose']]
describe.skipIf(!have)('Stellar teams with their gear, looped as the rotation panel runs them', () => {
  for (const keys of STELLAR) {
    it(`${keys.join(', ')}: within 1% of gcsim`, async () => {
      await load()
      const g = globalThis as unknown as G
      const team: TeamCtx = { members: keys.map((k) => defaultMember(k)), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
      const script = actionsToScript(defaultActions(team), team)
      const res = JSON.parse(g.sample!(gcsimConfig(team, script, { duration: 120, loop: true }), '1'))
      expect(res.error).toBeUndefined()
      const run = parseRun(res, keys.length, 120)
      const fx = windowFixture(fixtureFromLogs(res), run.startFrame, run.endFrame)
      const sp = specFor(team), gear = gearTimed(team), chars = charTimed(team)
      const r = rotationFromGcsim({ fixture: fx, team: () => team, conds: {}, script, ...sp, timed: (q) => ({ ...sp.timed!(q), ...gear(q), ...chars(q) }) })
      expect(r.unmatched).toEqual([])
      expect(Math.abs(simulate(team, r.rotation).total / run.sim.total - 1)).toBeLessThan(0.01)
    }, 120000)
  }
})
