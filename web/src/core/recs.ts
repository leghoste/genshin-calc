// Recommended gear and KQMS defaults per character (sources: KQM quick guides linked in the brief).
// Characters without an entry get generic defaults.
import type { SubKey } from './engine/types'

export interface Rec {
  weapons: string[]
  sets: string[]
  mains: { sands: string; goblet: string; circlet: string }
  /** substats the optimiser may use */
  subs: SubKey[]
  /** fixed liquid rolls (e.g. ER requirement) */
  fixed?: Partial<Record<SubKey, number>>
  /** starting liquid allocation before optimisation */
  liquid: Partial<Record<SubKey, number>>
  constellation?: number
}

export const RECS: Record<string, Rec> = {
  Zibai: {
    weapons: ['LightbearingMoonshard', 'HarbingerOfDawn'],
    sets: ['NightOfTheSkysUnveiling', 'SilkenMoonsSerenade'],
    mains: { sands: 'def_', goblet: 'def_', circlet: 'critRate_' },
    subs: ['critRate_', 'critDMG_', 'def_', 'eleMas'],
    fixed: { enerRech_: 6 },
    liquid: { critRate_: 5, critDMG_: 9, enerRech_: 6 },
  },
  Linnea: {
    weapons: ['GoldenFrostboundOath', 'Slingshot'],
    sets: ['AubadeOfMorningstarAndMoon', 'SilkenMoonsSerenade'],
    mains: { sands: 'def_', goblet: 'def_', circlet: 'critRate_' },
    subs: ['critRate_', 'critDMG_', 'def_', 'eleMas'],
    liquid: { critRate_: 8, critDMG_: 6, def_: 6 },
  },
  Columbina: {
    weapons: ['NocturnesCurtainCall'],
    sets: ['AubadeOfMorningstarAndMoon', 'SilkenMoonsSerenade'],
    mains: { sands: 'hp_', goblet: 'hp_', circlet: 'critRate_' },
    subs: ['critRate_', 'critDMG_', 'hp_', 'eleMas'],
    liquid: { hp_: 6, critRate_: 6, critDMG_: 8 },
  },
  Illuga: {
    weapons: ['DragonsBane'],
    sets: ['SilkenMoonsSerenade', 'AubadeOfMorningstarAndMoon'],
    mains: { sands: 'eleMas', goblet: 'eleMas', circlet: 'eleMas' },
    subs: ['critRate_', 'critDMG_', 'eleMas', 'def_'],
    fixed: { enerRech_: 2 },
    liquid: { critRate_: 10, critDMG_: 4, eleMas: 4, enerRech_: 2 },
    constellation: 6,
  },
}

export const GENERIC_REC: Rec = {
  weapons: [],
  sets: [],
  mains: { sands: 'atk_', goblet: 'atk_', circlet: 'critRate_' },
  subs: ['critRate_', 'critDMG_', 'atk_', 'eleMas'],
  liquid: { critRate_: 8, critDMG_: 8, atk_: 4 },
}

export const recFor = (key: string): Rec => RECS[key] ?? GENERIC_REC
