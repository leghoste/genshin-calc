// Port of GO libs/gi/sheets/src/Characters/Jahoda/index.tsx. Meow and robot hits take the party's most
// common element among Pyro/Hydro/Electro/Cryo (ties: Pyro > Hydro > Electro > Cryo), as in GO.
import data from '../../data/characters/Jahoda.json'
import type { BuffCtx, Element, Kit } from '../engine/types'
import { getKit } from '../engine/registry'
import { ascensionFor } from '../stats'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const ELE = data.element as Element
// GO dm.skill: 0 bomb, 1 unfilled flask, 2 filled flask, 4 meow; dm.burst: 0 skill, 1 robot
const ORDER = ['pyro', 'hydro', 'electro', 'cryo'] as const
function ranked(c: BuffCtx): string[] {
  const n = (e: string) => c.tally.element[e] ?? 0
  return [...ORDER].filter((e) => n(e) > 0).sort((a, b) => n(b) - n(a) || ORDER.indexOf(a) - ORDER.indexOf(b))
}
const teamEle = (c: BuffCtx) => ranked(c)[0] as Element | undefined

export const Jahoda: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'bomb', label: t('Skill: bomb', 'Навык: бомба'), talent: 'skill', element: ELE, move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } } },
    { id: 'unfilled', label: t('Skill: unfilled flask', 'Навык: пустая колба'), talent: 'skill', element: ELE, move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } } },
    { id: 'filled', label: t('Skill: filled flask', 'Навык: полная колба'), talent: 'skill', element: ELE, move: 'skill', kind: { type: 'talent', scaling: { atk: S[2] } } },
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: ELE, move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    ...ORDER.map((e) => ({
      id: `meow_${e}`, label: t(`Skill: Meow (${e})`, `Навык: Мяу (${e})`), talent: 'skill' as const, element: e as Element, move: 'skill' as const,
      kind: { type: 'talent' as const, scaling: { atk: S[4] } },
      enabled: (c: BuffCtx) => c.tally.moonsign >= 2 && teamEle(c) === e,
    })),
    ...ORDER.map((e) => ({
      id: `robot_${e}`, label: t(`Burst: robot (${e})`, `Взрыв: робот (${e})`), talent: 'burst' as const, element: e as Element, move: 'burst' as const,
      kind: { type: 'talent' as const, scaling: { atk: B[1] } },
      enabled: (c: BuffCtx) => c.tally.moonsign >= 2 && teamEle(c) === e,
      // A1: robot DMG ×1.3 when Pyro is the party's top element (or second one at C2 with Ascendant Gleam)
      special: (c: BuffCtx) => {
        const m = c.member(c.owner)
        if (ascensionFor(m.level) < 1) return 1
        const r = ranked(c)
        const pyro = r[0] === 'pyro' || (m.constellation >= 2 && c.tally.moonsign >= 2 && r[1] === 'pyro')
        return pyro ? scalar(sp, 'passive1', 0) : 1
      },
    })),
  ],
  buffs: [
    { id: 'a4', label: t('A4: EM +100 to the active character', 'A4: МС +100 активному'), target: 'active', minAsc: 4,
      cond: { id: 'a4Heal', label: t('After a robot heal (6s)', 'После лечения роботом (6 с)'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'passive2', 0) }) },
    { id: 'c6', label: t('C6: CRIT for Moonsign characters', 'C6: крит персонажам Лунного знака'), target: 'team', minConst: 6,
      cond: { id: 'c6FlaskFull', label: t('Flask filled', 'Колба заполнена'), kind: 'toggle', default: true },
      value: (c) => (c.tally.moonsign >= 2 && getKit(c.member(c.target).key)?.isMoonsign
        ? { critRate_: scalar(sp, 'constellation6', 0), critDMG_: scalar(sp, 'constellation6', 1) } : {}) },
  ],
})
