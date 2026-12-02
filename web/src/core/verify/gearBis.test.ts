import { describe, expect, it } from 'vitest'
import { loadFixture, rotationFromGcsim, TIMELINES } from '../presets/gcsim'
import mavuikaN5 from '../presets/fixtures/gcsim-mavuika-n5.json'
import { simulate } from '../engine/rotation'
import type { TeamCtx } from '../engine/types'
const BIS: Record<string, [string, string, string, string, string, string]> = {
  Mavuika: ['AThousandBlazingSuns', 'athousandblazingsuns', 'ObsidianCodex', 'atk_', 'pyro_dmg_', 'critDMG_'],
  Citlali: ['StarcallersWatch', 'starcallerswatch', 'ScrollOfTheHeroOfCinderCity', 'eleMas', 'eleMas', 'eleMas'],
  Xilonen: ['PeakPatrolSong', 'peakpatrolsong', 'ScrollOfTheHeroOfCinderCity', 'def_', 'def_', 'critRate_'],
  Bennett: ['AquilaFavonia', 'aquilafavonia', 'NoblesseOblige', 'enerRech_', 'hp_', 'heal_'],
  Neuvillette: ['TomeOfTheEternalFlow', 'tomeoftheeternalflow', 'MarechausseeHunter', 'hp_', 'hydro_dmg_', 'critDMG_'],
  Furina: ['SplendorOfTranquilWaters', 'splendoroftranquilwaters', 'GoldenTroupe', 'hp_', 'hp_', 'critRate_'],
  KaedeharaKazuha: ['FreedomSworn', 'freedomsworn', 'ViridescentVenerer', 'eleMas', 'eleMas', 'eleMas'],
  Yelan: ['AquaSimulacra', 'aquasimulacra', 'EmblemOfSeveredFate', 'hp_', 'hydro_dmg_', 'critRate_'],
}
const bis = (t: TeamCtx): TeamCtx => ({ ...t, members: t.members.map((m) => { const b = BIS[m.key]; return { ...m, weapon: { ...m.weapon, key: b[0] }, artifacts: { ...m.artifacts, sets: { [b[2]]: 4 }, sands: b[3], goblet: b[4], circlet: b[5] } } }) })
const UP: Record<string, Record<string, number | boolean>> = {"mav":{"Mavuika.AThousandBlazingSuns.passive":0.95,"Mavuika.AThousandBlazingSuns.nightsoul":0.95,"Mavuika.ObsidianCodex.2NightsoulBlessing":0.9,"Mavuika.ObsidianCodex.4NightsoulConsume":0.85,"Citlali.StarcallersWatch.shield":0.8,"Xilonen.PeakPatrolSong.odeMaxed":0.903,"Bennett.NoblesseOblige.set4":0.742,"Citlali.ScrollOfTheHeroOfCinderCity.react_pyro":0.941,"Citlali.ScrollOfTheHeroOfCinderCity.react_cryo":0.941,"Citlali.ScrollOfTheHeroOfCinderCity.react_geo":0.853,"Citlali.ScrollOfTheHeroOfCinderCity.nightsoul_pyro":0.941,"Citlali.ScrollOfTheHeroOfCinderCity.nightsoul_cryo":0.941,"Citlali.ScrollOfTheHeroOfCinderCity.nightsoul_geo":0.912,"Xilonen.PeakPatrolSong.odeStacks":1},"hyd":{"KaedeharaKazuha.FreedomSworn.MillennialMovement":0.759,"Yelan.AquaSimulacra.passive":1,"KaedeharaKazuha.ViridescentVenerer.swirlhydro":0.625,"KaedeharaKazuha.ViridescentVenerer.swirlpyro":false,"KaedeharaKazuha.ViridescentVenerer.swirlcryo":false,"KaedeharaKazuha.ViridescentVenerer.swirlelectro":false,"Neuvillette.TomeOfTheEternalFlow.hpChanges":2.31,"Neuvillette.MarechausseeHunter.set4":2.552,"Furina.SplendorOfTranquilWaters.selfHpChange":2.343,"Furina.SplendorOfTranquilWaters.teamHpChange":1.786,"Furina.GoldenTroupe.set4":0.85}}

// gcsim (b107b5d, gcsim.app wasm, 20 seeds, one rotation of the preset's script, KQMS substats as artifactStatsOf) with
// the BiS gear above; UP = how often gcsim had each gear effect on the hits that can get it (its per-hit modifier logs).
// Every gear modifier value gcsim logged on those hits equals GO's formula here (ATBS 49%/35% in Nightsoul, Obsidian
// 15%/40%, Scroll 12%+28%, Peak Patrol 25.6%, Starcaller 28%, Noblesse 20%, Tome 42%, Marechaussee 36%, VV -40%...).
const GCSIM = { 'mavuika-natlan': 70757, 'neuvillette-hydro': 70245 }

describe('weapon passives and set effects (GO sheets) against gcsim, BiS gear', () => {
  for (const [id, k, tlName] of [['mavuika-natlan', 'mav', 'mavuika'], ['neuvillette-hydro', 'hyd', 'hydro']] as const) {
    it(`${id}: within 3% of gcsim at gcsim's effect uptimes`, () => {
      // the sample with the test team (the preset itself shows the KQM guides' gear and its own run)
      // (Mavuika: the sample the numbers below were taken on, the Normal Attack rotation the preset had until 2 Dec 2026)
      const tl = tlName === 'mavuika' ? { ...TIMELINES[tlName], fixture: loadFixture(mavuikaN5) } : TIMELINES[tlName]
      const t0 = bis(tl.team())
      const r = simulate({ ...t0, conds: { ...t0.conds, ...UP[k] } }, rotationFromGcsim(tl).rotation)
      // the rest is the rotation: the preset's hits come from a 1-star-gear sample, and weapon procs (Aquila) are not modelled yet
      expect(Math.abs(r.dps / GCSIM[id] - 1)).toBeLessThan(0.03)
    }, 60000)
  }
})
