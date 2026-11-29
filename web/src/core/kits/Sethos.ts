// Port of GO libs/gi/sheets/src/Characters/Sethos/index.tsx.
import data from '../../data/characters/Sethos.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const B = sp.burst
const boosts = { c3: 'auto', c5: 'burst' } as const
// GO dm.charged: auto 6/7 Shadowpiercing Shot (ATK/EM, Electro Charged); passive2: +700% EM to it (Sandshade);
// dm.burst[0]: Dusk Bolts (Normal attacks turned into Electro Charged DMG) + burst[0] × EM; C1 Shadowpiercing CRIT Rate +15%;
// C2 Electro DMG +15% per stack (2); C4 party EM +80
const dusk = (c: BuffCtx) => ({ charged_dmgInc: at(B[0], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])) * ownerTotal(c, 'eleMas') })
const bolt = (n: string, i: number): HitDef => ({
  id: `dusk${n}`, label: t(`Dusk Bolt ${n}`, `Сумеречный болт ${n}`), talent: 'auto', element: 'electro', move: 'charged',
  kind: { type: 'talent', scaling: { atk: A[i] } }, extra: dusk, enabled: (c) => !!num(c.cond('burst')),
})

export const Sethos: Kit = extendGeneric(data, {
  drop: ['auto5'],
  hits: [
    { id: 'shadow', label: t('Shadowpiercing Shot', 'Пронзающий тень выстрел'), talent: 'auto', element: 'electro', move: 'charged',
      kind: { type: 'talent', scaling: { atk: A[6], eleMas: A[7] } },
      extra: (c) => {
        const out: Record<string, number> = {}
        if (ascensionFor(c.member(c.owner).level) >= 4 && num(c.cond('a4Sandshade'))) out.charged_dmgInc = scalar(sp, 'passive2', 1) * ownerTotal(c, 'eleMas')
        if (c.member(c.owner).constellation >= 1) out.charged_critRate_ = scalar(sp, 'constellation1', 0)
        return out
      } },
    bolt('N1', 0), bolt('N2a', 1), bolt('N2b', 2), bolt('N3', 3),
  ],
  buffs: [
    { id: 'burst', label: t('Twilight Meditation: Dusk Bolts', 'Сумеречная медитация: сумеречные болты'), target: 'self',
      cond: { id: 'burst', label: t('In Twilight Meditation', 'В сумеречной медитации'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a4', label: t('A4: Shadowpiercing Shot +700% EM', 'A4: выстрел +700% МС'), target: 'self',
      cond: { id: 'a4Sandshade', label: t('Sandshade active', 'Песчаная тень активна'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c2', label: t('C2: Electro DMG +15% per stack', 'C2: электро урон +15% за стак'), target: 'self', minConst: 2,
      cond: { id: 'c2Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 2, default: 2 },
      value: (c) => ({ electro_dmg_: Math.min(2, num(c.cond('c2Stacks'))) * scalar(sp, 'constellation2', 0) }) },
    { id: 'c4', label: t('C4: party EM +80', 'C4: МС отряда +80'), target: 'team', minConst: 4,
      cond: { id: 'c4Strike', label: t('After hitting 2+ enemies', 'После попадания по 2+ врагам'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'constellation4', 0) }) },
  ],
})
