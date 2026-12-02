// Port of GO libs/gi/sheets/src/Characters/Mualani/index.tsx.
import data from '../../data/characters/Mualani.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 0 Sharky's Bite (×HP, Normal Attack DMG), 1 bonus per Wave Momentum stack (×HP), 2 extra for Sharky's Surging Bite
// dm.burst: 0 Boomsharka-laka (×HP); passive2: 1..3 Burst DMG +15/30/45% HP; constellation1[0] first Surging Bite +66% HP
const skillLv = (c: BuffCtx) => hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])
const waveInc = (c: BuffCtx) => at(S[1], skillLv(c)) * ownerTotal(c, 'hp')

// (C1 is for the first Surging Bite; gcsim spends it on the first Bite of any kind: simInc pairs that hit, without the bonus)
function bite(id: string, en: string, ru: string, inc: (c: BuffCtx) => number, enabled?: HitDef['enabled']): HitDef {
  return {
    id, label: t(en, ru), talent: 'skill', element: 'hydro', move: 'normal',
    kind: { type: 'talent', scaling: { hp: S[0] } }, extra: (c) => ({ normal_dmgInc: inc(c) }), enabled,
    ...(/^bite\d$/.test(id) ? { simInc: (c: BuffCtx) => (c.member(c.owner).constellation >= 1 ? scalar(sp, 'constellation1', 0) : 0) } : {}),
  }
}
const surging = (c: BuffCtx) => 3 * waveInc(c) + at(S[2], skillLv(c)) * ownerTotal(c, 'hp')

export const Mualani: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    bite('bite0', "Sharky's Bite (0 stacks)", 'Укус акулы (0 стаков)', () => 0),
    bite('bite1', "Sharky's Bite (1 stack)", 'Укус акулы (1 стак)', waveInc),
    bite('bite2', "Sharky's Bite (2 stacks)", 'Укус акулы (2 стака)', (c) => 2 * waveInc(c)),
    bite('surging', "Sharky's Surging Bite", 'Мощный укус акулы', surging),
    bite('surgingC1', "Sharky's Surging Bite (C1 first)", 'Мощный укус акулы (первый, C1)',
      (c) => surging(c) + scalar(sp, 'constellation1', 0) * ownerTotal(c, 'hp'), (c) => c.member(c.owner).constellation >= 1),
    { id: 'burst', label: t('Burst: Boomsharka-laka', 'Взрыв: Бумшарка-лака'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[0] } } },
  ],
  buffs: [
    {
      id: 'a4', label: t("A4: Wavechaser's Exploits (Burst DMG by Max HP)", 'A4: подвиги охотницы за волнами (урон взрыва от HP)'), target: 'self',
      cond: { id: 'a4Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => {
        const n = Math.min(3, Math.max(0, num(c.cond('a4Stacks'))))
        return ascOf(c.member(c.owner)) >= 4 && n ? { burst_dmgInc: scalar(sp, 'passive2', n) * ownerTotal(c, 'hp') } : {}
      },
    },
    { id: 'c4', label: t('C4: Burst DMG +75%', 'C4: урон взрыва +75%'), target: 'self', minConst: 4, value: () => ({ burst_dmg_: scalar(sp, 'constellation4', 1) }) },
  ],
})
