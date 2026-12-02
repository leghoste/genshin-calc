// Port of GO libs/gi/sheets/src/Characters/Kirara/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Kirara.json'
import type { Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): Skill DMG +0.4% and Burst DMG +0.3% per 1000 Max HP; C4 extra 200% ATK Dendro hit; C6 party all
// Elemental DMG +12% after her Skill/Burst
const ELE = ['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro'] as const
export const Kirara: Kit = extendGeneric(data, {
  hits: [
    { id: 'c4', label: t('C4: Steed of Skanda (200% ATK)', 'C4: скакун Сканды (200% атаки)'), talent: 'skill', element: 'dendro', move: 'burst',   // (counts as Elemental Burst DMG)
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation4', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 4 },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Skill/Burst DMG +0.4%/0.3% per 1000 Max HP', 'A4: урон навыка/взрыва +0,4%/0,3% за 1000 макс. HP'), target: 'self', minAsc: 4,
      value: (c) => (ascOf(c.member(c.owner)) >= 4 ? { skill_dmg_: scalar(sp, 'passive2', 0) * ownerTotal(c, 'hp') / 1000, burst_dmg_: scalar(sp, 'passive2', 1) * ownerTotal(c, 'hp') / 1000 } : {}) },
    { id: 'c6', label: t('C6: party Elemental DMG +12% after her Skill/Burst', 'C6: элементальный урон отряда +12% после её навыка/взрыва'), target: 'team', minConst: 6,
      cond: { id: 'c6AfterSkillBurst', label: t('After her Skill/Burst (15s)', 'После её навыка/взрыва (15 с)'), kind: 'toggle', default: true },
      // (gcsim adds Physical to the list, which the game's "All Elemental DMG Bonus" does not have)
      value: () => Object.fromEntries(ELE.map((e) => [`${e}_dmg_`, scalar(sp, 'constellation6', 0)])) },
  ],
})
