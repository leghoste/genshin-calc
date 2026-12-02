// Port of GO libs/gi/sheets/src/Characters/Shenhe/index.tsx.
import data from '../../data/characters/Shenhe.json'
import type { BuffCtx, Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill[2]: Icy Quill Cryo DMG bonus = ATK × skill[2] (party); dm.burst[1]: Cryo/Physical RES decrease;
// passive1: Cryo DMG +15% for the active character in the field; passive2: press -> Skill/Burst +15%, hold ->
// Normal/Charged/Plunging +15% (party); C2 Cryo CRIT DMG +15% in the field; C4 Skill DMG +5% per stack (50)
const lv = (c: BuffCtx, talent: 'skill' | 'burst') => hitTalentLevel(c.member(c.owner), boosts, talent, c.total[c.owner])

export const Shenhe: Kit = extendGeneric(data, {
  buffs: [
    { id: 'quill', label: t('Icy Quill: Cryo DMG + ATK × skill %', 'Ледяное перо: крио урон + атака × % навыка'), target: 'team',
      cond: { id: 'quill', label: t('Quill stacks available', 'Есть стаки пера'), kind: 'toggle', default: true },
      // (her ATK as the hit lands: a rotation gives the amount gcsim took for her own snapshot hits as Shenhe.quillAmount)
      value: (c) => { const amt = c.cond('quillAmount'); return { cryo_dmgInc: typeof amt === 'number' ? amt : at(S[2], lv(c, 'skill')) * ownerTotal(c, 'atk') } } },
    { id: 'burst', label: t('Burst: Cryo/Physical RES decrease', 'Взрыв: снижение крио/физ. сопротивления'), target: 'team',
      cond: { id: 'burst', label: t('Enemy in the Burst field', 'Враг в поле взрыва'), kind: 'toggle', default: true },
      value: (c) => { const r = -at(B[1], lv(c, 'burst')); return { cryo_enemyRes_: r, physical_enemyRes_: r } } },
    { id: 'a1', label: t('A1: Cryo DMG +15% in the field', 'A1: крио урон +15% в поле'), target: 'active', minAsc: 1,
      cond: { id: 'asc1', label: t('Active character in the field', 'Активный в поле'), kind: 'toggle', default: true },
      // (C2's CRIT DMG is told apart in a rotation, Shenhe.c2InField: gcsim works it out as the hit lands, the DMG bonus with the hit's stats)
      value: (c) => ({ cryo_dmg_: scalar(sp, 'passive1', 0), ...(c.member(c.owner).constellation >= 2 && c.cond('c2InField') === undefined ? { cryo_critDMG_: scalar(sp, 'passive1', 0) } : {}) }) },
    { id: 'c2', label: t('C2: Cryo CRIT DMG +15% in the Burst field', 'C2: крит. урон крио +15% в поле взрыва'), target: 'active', minConst: 2,
      value: (c) => (c.cond('c2InField') === true ? { cryo_critDMG_: scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4press', label: t('A4: Skill/Burst DMG +15% (after press)', 'A4: урон навыка/взрыва +15% (после нажатия)'), target: 'team', minAsc: 4,
      cond: { id: 'asc4', label: t('After a press Skill (10s)', 'После нажатия навыка (10 с)'), kind: 'toggle', default: true },
      value: () => ({ skill_dmg_: scalar(sp, 'passive2', 0), burst_dmg_: scalar(sp, 'passive2', 0) }) },
    { id: 'a4hold', label: t('A4: Normal/Charged/Plunging DMG +15% (after hold)', 'A4: урон обычных/заряженных/в падении +15% (после удержания)'), target: 'team', minAsc: 4,
      cond: { id: 'asc4Hold', label: t('After a hold Skill (15s)', 'После удержания навыка (15 с)'), kind: 'toggle', default: false },
      value: () => { const v = scalar(sp, 'passive2', 2); return { normal_dmg_: v, charged_dmg_: v, plunging_dmg_: v } } },
    { id: 'c4', label: t('C4: Skill DMG +5% per stack', 'C4: урон навыка +5% за стак'), target: 'self', minConst: 4,
      cond: { id: 'c4', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 50, default: 50 },
      value: (c) => ({ skill_dmg_: Math.min(50, num(c.cond('c4'))) * scalar(sp, 'constellation4', 0) }) },
  ],
})
