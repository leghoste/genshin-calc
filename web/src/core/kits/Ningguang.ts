// Port of GO libs/gi/sheets/src/Characters/Ningguang/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Ningguang.json'
import type { Kit } from '../engine/types'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): characters passing through the Jade Screen gain Geo DMG +12% for 10s
export const Ningguang: Kit = extendGeneric(data, {
  buffs: [
    { id: 'a4', label: t('A4: Geo DMG +12% after passing the Jade Screen', 'A4: гео урон +12% после прохода через нефритовую ширму'), target: 'team', minAsc: 4,
      cond: { id: 'a4Screen', label: t('Passed through the Jade Screen (10s)', 'Прошёл через ширму (10 с)'), kind: 'toggle', default: true },
      value: () => ({ geo_dmg_: scalar(sp, 'passive2', 0) }) },
  ],
})
