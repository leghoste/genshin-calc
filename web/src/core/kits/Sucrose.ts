// Port of GO libs/gi/sheets/src/Characters/Sucrose/index.tsx (without the Hexerei "Homework" locked passive).
import data from '../../data/characters/Sucrose.json'
import type { HitDef, Kit } from '../engine/types'
import { getCharacter } from '../engine/registry'
import { absorbedElement, extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
// GO dm.burst: 0 DoT, 1 absorbed-element DMG; passive1: EM +50 to party members of the swirled element;
// passive2: party EM + 20% of Sucrose's EM after her Skill/Burst hits; C6 absorbed-element DMG +20% for the party.
// Absorbed element here = first Pyro/Hydro/Electro/Cryo teammate in party order.
const ABS = ['pyro', 'hydro', 'electro', 'cryo'] as const

export const Sucrose: Kit = extendGeneric(data, {
  drop: ['burst1'],
  hits: ABS.map((e): HitDef => ({
    id: `absorb_${e}`, label: t(`Burst: absorbed ${e} DMG`, `Взрыв: поглощённый урон (${e})`), talent: 'burst', element: e, move: 'burst',
    kind: { type: 'talent', scaling: { atk: B[1] } }, enabled: (c) => absorbedElement(c) === e,
  })),
  buffs: [
    { id: 'a1', label: t('A1: EM +50 to members of the swirled element', 'A1: МС +50 персонажам рассеянной стихии'), target: 'others', minAsc: 1,
      cond: { id: 'swirl', label: t('After a Swirl (8s)', 'После рассеивания (8 с)'), kind: 'toggle', default: true },
      value: (c) => (getCharacter(c.team.members[c.target].key)?.element === absorbedElement(c) ? { eleMas: scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4', label: t("A4: party EM + 20% of Sucrose's EM", 'A4: МС отряда + 20% МС Сахарозы'), target: 'others', minAsc: 4,
      cond: { id: 'skillHit', label: t('After her Skill/Burst hits (8s)', 'После попадания навыком/взрывом (8 с)'), kind: 'toggle', default: true },
      value: (c) => ({ eleMas: scalar(sp, 'passive2', 0) * (c.premod[c.owner].eleMas ?? 0) }) },
    { id: 'c6', label: t('C6: absorbed-element DMG +20%', 'C6: урон поглощённой стихии +20%'), target: 'team', minConst: 6,
      value: (c) => { const e = absorbedElement(c); return e ? { [`${e}_dmg_`]: scalar(sp, 'constellation6', 0) } : {} } },
  ],
})
