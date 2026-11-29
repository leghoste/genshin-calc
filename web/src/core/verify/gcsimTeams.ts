// Teams used to cross-check kits against gcsim (gcsim.app WASM). Weapons without passives and no
// artifact sets, so only kit logic and base stats are compared.
import type { MemberInput, TeamCtx } from '../engine/types'

const m = (key: string, weapon: string, sands: string, goblet: string, circlet: string, liquid: Record<string, number>, constellation = 0): MemberInput => ({
  key, level: 90, constellation, talents: { auto: 10, skill: 10, burst: 10 },
  weapon: { key: weapon, level: 90, refinement: 1 },
  artifacts: { sets: {}, sands, goblet, circlet, liquid },
})

export const GC_WEAPON: Record<string, string> = {
  BeginnersProtector: 'beginnersprotector', ApprenticesNotes: 'apprenticesnotes', WasterGreatsword: 'wastergreatsword', HuntersBow: 'huntersbow', DullBlade: 'dullblade',
}

/** Lunar-Charged: Flins, Ineffa, Columbina, Aino */
export function teamLC(): TeamCtx {
  return {
    members: [
      m('Flins', 'BeginnersProtector', 'atk_', 'electro_dmg_', 'critRate_', { critRate_: 8, critDMG_: 8, atk_: 4 }),
      m('Ineffa', 'BeginnersProtector', 'atk_', 'electro_dmg_', 'critRate_', { critRate_: 8, critDMG_: 8, atk_: 4 }),
      m('Columbina', 'ApprenticesNotes', 'hp_', 'hp_', 'critRate_', { critRate_: 8, critDMG_: 8, hp_: 4 }),
      m('Aino', 'WasterGreatsword', 'eleMas', 'eleMas', 'eleMas', { eleMas: 8, critRate_: 6, critDMG_: 6 }),
    ],
    active: 0, conds: {}, enemy: { level: 100, res: 0.1 },
  }
}

/** Lunar-Bloom: Lauma, Columbina, Jahoda, idle Noelle (gcsim b107b5d has no Nefer) */
export function teamLB(): TeamCtx {
  return {
    members: [
      m('Lauma', 'ApprenticesNotes', 'eleMas', 'eleMas', 'eleMas', { eleMas: 8, critRate_: 6, critDMG_: 6 }),
      m('Columbina', 'ApprenticesNotes', 'hp_', 'hp_', 'critRate_', { critRate_: 8, critDMG_: 8, hp_: 4 }),
      m('Jahoda', 'HuntersBow', 'atk_', 'anemo_dmg_', 'critRate_', { critRate_: 8, critDMG_: 8, atk_: 4 }),
      { ...m('Noelle', 'Akuoumaru', 'def_', 'def_', 'critRate_', {}), talents: { auto: 1, skill: 1, burst: 1 } },
    ],
    active: 0, conds: {}, enemy: { level: 100, res: 0.1 },
  }
}
