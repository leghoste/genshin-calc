// Port of GO libs/gi/sheets/src/Characters/Xianyun/index.tsx.
import data from '../../data/characters/Xianyun.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill: 0 Skyladder, 1..3 Driftcloud Wave after the 1st/2nd/3rd leap (Plunging impact); passive1: party Plunging CRIT
// Rate +4/6/8/10% by Cloud Transmogrification stacks; passive2: party plunge impact + 200% of Xianyun's ATK (ATK counted up to
// 4500; C2 ×2); C2 ATK +20%; C6 Driftcloud Wave CRIT DMG +15/35/70%
const leap = (n: number): HitDef => ({
  id: `wave${n}`, label: t(`Driftcloud Wave after leap ${n}`, `Волна облаков после прыжка ${n}`), talent: 'skill', element: 'anemo', move: 'plunging',
  kind: { type: 'talent', scaling: { atk: S[n] } },
  extra: (c) => (c.member(c.owner).constellation >= 6 ? { plunging_critDMG_: scalar(sp, 'constellation6', n - 1) } : {}),
})

export const Xianyun: Kit = extendGeneric(data, {
  drop: ['skill1', 'skill1_1', 'skill1_2'],
  hits: [leap(1), leap(2), leap(3)],
  buffs: [
    { id: 'a1', label: t('A1: party Plunging CRIT Rate by stacks', 'A1: шанс крита в падении отряду по стакам'), target: 'team', minAsc: 1,
      cond: { id: 'a1Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => { const n = Math.min(4, num(c.cond('a1Stacks'))); return n ? { plunging_critRate_: scalar(sp, 'passive1', n - 1) } : {} } },
    { id: 'a4', label: t("A4: party plunge impact + 200% of Xianyun's ATK", 'A4: удар в падении отряда + 200% атаки Сянь Юнь'), target: 'team', minAsc: 4,
      cond: { id: 'a4HasStacks', label: t('Stormcloud stacks left', 'Есть стаки облака'), kind: 'toggle', default: true },
      value: (c: BuffCtx) => {
        if (ascOf(c.member(c.owner)) < 4) return {}
        const mult = scalar(sp, 'passive2', 0) * (c.member(c.owner).constellation >= 2 ? 1 + scalar(sp, 'constellation2', 2) : 1)
        // (a rotation gives the amount gcsim took, from her ATK as the plunge lands, as Xianyun.a4Amount)
        const amt = c.cond('a4Amount')
        return { plunging_dmgInc: typeof amt === 'number' ? amt : mult * Math.min(ownerTotal(c, 'atk'), scalar(sp, 'passive2', 1)) }
      } },
    { id: 'c2', label: t('C2: ATK +20% after the Skill', 'C2: атака +20% после навыка'), target: 'self', minConst: 2,
      cond: { id: 'c2AfterSkill', label: t('After the Skill (15s)', 'После навыка (15 с)'), kind: 'toggle', default: true },
      value: () => ({ atk_: scalar(sp, 'constellation2', 0) }) },
  ],
})
