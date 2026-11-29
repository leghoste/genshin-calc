// Port of GO libs/gi/sheets/src/Characters/Diona/index.tsx: Revelation extra Icy Paws (talent hits from the generic table).
import data from '../../data/characters/Diona.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, REVELATION_TOGGLE, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// Revelation: within 20s after the Skill, Superconduct/Stellar-Conduct/Cryo Swirl/Stellar Swirl in the party make Diona fire
// three more Icy Paws (once every 3.5s). Shown as one Icy Paw hit; count three per trigger.
export const Diona: Kit = extendGeneric(data, {
  hits: [
    { id: 'revPaw', label: t('Revelation: extra Icy Paw (3 per trigger)', 'Откровение: доп. ледяная лапа (3 за срабатывание)'), talent: 'skill', element: 'cryo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: sp.skill[0] } },
      enabled: (c) => !!num(c.cond('lockRevelation')) && (c.tally.element.electro ?? 0) + (c.tally.element.anemo ?? 0) >= 1 },
  ],
  buffs: [REVELATION_TOGGLE],
})
