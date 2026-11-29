// Port of GO libs/gi/sheets/src/Characters/Barbara/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Barbara.json'
import type { Kit } from '../engine/types'
import { extendGeneric, t } from './util'

// GO: C2 on-field character Hydro DMG +15% during the Skill (GO constant)
export const Barbara: Kit = extendGeneric(data, {
  buffs: [
    { id: 'c2', label: t('C2: on-field Hydro DMG +15% during the Skill', 'C2: гидро урон активного +15% во время навыка'), target: 'active', minConst: 2,
      cond: { id: 'c2', label: t('Skill active', 'Навык активен'), kind: 'toggle', default: true }, value: () => ({ hydro_dmg_: 0.15 }) },
  ],
})
