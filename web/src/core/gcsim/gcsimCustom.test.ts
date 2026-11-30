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
// (Cyno/Kuki: two of Kuki's catalyzed Burst hits still do not match, -4.8%)
const TEAMS = [['Noelle', 'Gorou', 'YunJin', 'Zhongli'], ['Yanfei', 'Xingqiu', 'Bennett', 'Sucrose'], ['Ningguang', 'Lisa', 'Fischl', 'Albedo'], ['Lauma', 'Columbina', 'Nahida', 'Ineffa'], ['Flins', 'Ineffa', 'Columbina', 'Aino'], ['Xiao', 'Furina', 'Faruzan', 'Bennett'], ['Keqing', 'Furina', 'KaedeharaKazuha', 'Bennett'], ['Wriothesley', 'Furina', 'Shenhe', 'Citlali'], ['KamisatoAyato', 'Bennett', 'Xiangling', 'KaedeharaKazuha'], ['Diluc', 'Sucrose', 'Xingqiu', 'Bennett'], ['AratakiItto', 'Gorou', 'Albedo', 'Zhongli'], ['Sethos', 'Fischl', 'Nahida', 'Baizhu'], ['Emilie', 'Lyney', 'Xiangling', 'Bennett']]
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
