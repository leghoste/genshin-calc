// Port of GO libs/gi/sheets/src/Characters/Yelan/index.tsx.
import data from '../../data/characters/Yelan.json'
import type { Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
// GO dm.charged.barb = auto[6] (Max HP, Hydro); dm.skill: 0 DMG; dm.burst: 0 press, 1 Exquisite Throw
const A1 = [0, ...(sp.passive1 as unknown as number[][]).map(([a]) => a)]

export const Yelan: Kit = extendGeneric(data, {
  drop: ['auto6'],
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'barb', label: t('Breakthrough Barb', 'Стрела прорыва'), talent: 'auto', element: 'hydro', move: 'charged', kind: { type: 'talent', scaling: { hp: A[6] } } },
    // C6: for 5 arrows after the Burst her Normal Attacks are Barbs of 156% of a Barb's DMG, which stay Charged Attack
    // DMG in the game (gcsim gives them no attack tag, so a Charged Attack bonus shows as a gap against it)
    { id: 'c6barb', label: t('C6: Mastermind Barb', 'C6: стрела «Стратега»'), talent: 'auto', element: 'hydro', move: 'charged', kind: { type: 'talent', scaling: { hp: A[6] } },
      special: () => 1.56, enabled: (c) => c.member(c.owner).constellation >= 6 },
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'talent', scaling: { hp: S[0] } } },
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[0] } } },
    { id: 'throw', label: t('Exquisite Throw (each)', 'Изящный бросок (каждый)'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[1] } } },
    { id: 'c2', label: t('C2: extra arrow', 'C2: доп. стрела'), talent: 'burst', element: 'hydro', move: 'burst',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.hp ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Max HP per distinct element in the party', 'A1: макс. HP за каждый элемент отряда'), target: 'self', minAsc: 1,
      value: (c) => ({ hp_: A1[Math.min(4, Object.keys(c.tally.element).length)] ?? 0 }) },
    // A4 only works while the Burst lasts (gcsim yelan-a4 is absent outside it)
    { id: 'burstOn', label: t('Burst active', 'Взрыв активен'), target: 'self',
      cond: { id: 'burstActive', label: t('Exquisite Throw active (15s)', 'Взрыв активен (15 с)'), kind: 'toggle', default: true }, value: () => ({}) },
    {
      // A4: active character DMG +1%, then +3.5% per second, max 50%
      id: 'a4', label: t('A4: active character DMG during Burst', 'A4: урон активного во время взрыва'), target: 'active',
      cond: { id: 'a4Stacks', label: t('Seconds into Burst', 'Секунд после взрыва'), kind: 'stacks', max: 14, default: 14 },
      // (a rotation gives −1 for a hit that lands when its character has left the field: the bonus is taken as it lands)
      value: (c) => (ascOf(c.member(c.owner)) < 4 || c.cond('burstActive') === false || num(c.cond('a4Stacks')) < 0 ? {}
        : { dmg_: scalar(sp, 'passive2', 0) + Math.min(num(c.cond('a4Stacks')), 14) * scalar(sp, 'passive2', 1) }),
    },
    { id: 'c4', label: t('C4: party Max HP per marked enemy', 'C4: макс. HP отряду за отмеченного врага'), target: 'team', minConst: 4,
      cond: { id: 'c4Stacks', label: t('Marked enemies', 'Отмечено врагов'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => ({ hp_: Math.min(num(c.cond('c4Stacks')), 4) * scalar(sp, 'constellation4', 0) }) },
  ],
})
