// Port of GO libs/gi/sheets/src/Characters/Chasca/index.tsx.
import data from '../../data/characters/Chasca.json'
import type { BuffCtx, Element, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const ABS = ['pyro', 'hydro', 'electro', 'cryo'] as const
// GO dm.skill: 0 activation, 1 Multitarget Fire tap (Normal), 2 Shadowhunt Shell (Charged, Anemo),
// 3 Shining Shadowhunt Shell (Charged, party element); dm.burst: 0 Galesplitting, 1 Soulsniper shell, 2 Radiant Soulseeker
/** Party elements among Pyro/Hydro/Electro/Cryo (C2 counts one more), up to 3. */
const phec = (c: BuffCtx) => Math.min(3, ABS.filter((e) => (c.tally.element[e] ?? 0) >= 1).length + (c.member(c.owner).constellation >= 2 ? 1 : 0))
const c6 = (c: BuffCtx): Record<string, number> => (c.member(c.owner).constellation >= 6 && num(c.cond('c6FatalRounds')) ? { critDMG_: scalar(sp, 'constellation6', 1) } : {})
const shiningExtra = (c: BuffCtx): Record<string, number> => {
  const out = c6(c)
  const n = phec(c)
  if (ascOf(c.member(c.owner)) >= 1 && num(c.cond('a1InMultitarget')) && n >= 1) out.charged_dmg_ = scalar(sp, 'passive1', 2 + n)
  return out
}
const present = (e: Element) => (c: BuffCtx) => (c.tally.element[e] ?? 0) >= 1

export const Chasca: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'activation', label: t('Skill: activation', 'Навык: активация'), talent: 'skill', element: 'anemo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } } },
    { id: 'tap', label: t('Multitarget Fire: tap', 'Многоцелевой огонь: выстрел'), talent: 'skill', element: 'anemo', move: 'normal', kind: { type: 'talent', scaling: { atk: S[1] } }, extra: c6 },
    { id: 'shell', label: t('Shadowhunt Shell', 'Снаряд охоты на тени'), talent: 'skill', element: 'anemo', move: 'charged', kind: { type: 'talent', scaling: { atk: S[2] } }, extra: c6 },
    ...ABS.map((e): HitDef => ({
      id: `shining_${e}`, label: t(`Shining Shadowhunt Shell (${e})`, `Сияющий снаряд (${e})`), talent: 'skill', element: e, move: 'charged',
      kind: { type: 'talent', scaling: { atk: S[3] } }, extra: shiningExtra, enabled: present(e),
    })),
    // A4 Intent to Cover: Burning Shadowhunt Shot on a party Nightsoul Burst, 150% of the (Shining) Shell, Charged DMG (no A1 bonus)
    { id: 'burning', label: t('A4: Burning Shadowhunt Shot (Anemo)', 'A4: горящая пуля (анемо)'), talent: 'skill', element: 'anemo', move: 'charged',
      kind: { type: 'talent', scaling: { atk: S[2] } }, special: () => scalar(sp, 'passive2', 0),
      // (Anemo when no member can convert it: C2's extra A1 stack is not an element)
      enabled: (c) => ascOf(c.member(c.owner)) >= 4 && ABS.every((e) => !present(e)(c)) },
    ...ABS.map((e): HitDef => ({
      id: `burning_${e}`, label: t(`A4: Burning Shadowhunt Shot (${e})`, `A4: горящая пуля (${e})`), talent: 'skill', element: e, move: 'charged',
      kind: { type: 'talent', scaling: { atk: S[3] } }, special: () => scalar(sp, 'passive2', 0),
      enabled: (c) => ascOf(c.member(c.owner)) >= 4 && present(e)(c),
    })),
    { id: 'galesplitting', label: t('Burst: Galesplitting Soulseeker', 'Взрыв: рассекающий ветер'), talent: 'burst', element: 'anemo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'soulseeker', label: t('Burst: Soulseeker shell', 'Взрыв: снаряд искателя душ'), talent: 'burst', element: 'anemo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
    ...ABS.map((e): HitDef => ({
      id: `radiant_${e}`, label: t(`Burst: Radiant Soulseeker (${e})`, `Взрыв: сияющий искатель (${e})`), talent: 'burst', element: e, move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[2] } }, enabled: present(e),
    })),
    // C2: once per Multitarget Fire a Shining Shell that hits also deals 400% ATK of its element around it; C4: the same
    // for a Radiant Soulseeker Shell of the Burst. Both are Charged Attack DMG.
    ...ABS.map((e): HitDef => ({
      id: `c2_${e}`, label: t(`C2: Shining Shell blast (${e})`, `C2: взрыв сияющего снаряда (${e})`), talent: 'skill', element: e, move: 'charged',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 2 && present(e)(c),
    })),
    ...ABS.map((e): HitDef => ({
      id: `c4_${e}`, label: t(`C4: Radiant Soulseeker blast (${e})`, `C4: взрыв сияющего искателя (${e})`), talent: 'burst', element: e, move: 'charged',
      kind: { type: 'talent', scaling: ({ stats }) => 4 * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 4 && present(e)(c),
    })),
  ],
  buffs: [
    { id: 'a1', label: t('A1: Shining Shell DMG by party elements', 'A1: урон сияющих снарядов за элементы отряда'), target: 'self',
      cond: { id: 'a1InMultitarget', label: t('During Multitarget Fire', 'Во время многоцелевого огня'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c6', label: t('C6: Fatal Rounds CRIT DMG', 'C6: крит. урон смертельных снарядов'), target: 'self', minConst: 6,
      cond: { id: 'c6FatalRounds', label: t('Fatal Rounds', 'Смертельные снаряды'), kind: 'toggle', default: true }, value: () => ({}) },
  ],
})
