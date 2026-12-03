// Port of GO libs/gi/sheets/src/Characters/Iansan/index.tsx.
import data from '../../data/characters/Iansan.json'
import type { Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.burst: 1 ATK conversion 27% of Iansan's ATK at 42+ Nightsoul points (else 0.5% per point), 3 max ATK bonus (flat,
// to the active character); passive1: ATK +20% (Precise Movement); C2 off-field: active character ATK +30%; C6 DMG +25%
export const Iansan: Kit = extendGeneric(data, {
  // (Swift Stormflight is a row of the Normal Attack table; gcsim takes the Skill's level for it)
  patch: { auto4: { simTalent: 'skill' } },
  buffs: [
    { id: 'burst', label: t('Burst: active character ATK from Iansan\'s ATK', 'Взрыв: атака активному от атаки Иансан'), target: 'active',
      // (42 points and more all give the high rate: gcsim iansan/burst.go)
      cond: { id: 'burstNs', label: t('Nightsoul points (42 = high rate)', 'Очки Ночного духа (42 = высокая ставка)'), kind: 'stacks', max: 42, default: 42 },
      value: (c) => {
        const ns = num(c.cond('burstNs'))
        if (!ns) return {}
        // (a rotation gives the amount gcsim had on the hit, as Iansan.burstAtk)
        const amt = c.cond('burstAtk')
        if (typeof amt === 'number') return { atk_total: amt }
        const atk = c.premod[c.owner].atk ?? 0
        const v = ns >= 42 ? scalar(sp, 'burst', 1) * atk : scalar(sp, 'burst', 2) * ns * atk
        return { atk_total: Math.min(v, at(B[3], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner]))) }
      } },
    { id: 'a1', label: t('A1: ATK +20%', 'A1: атака +20%'), target: 'self', minAsc: 1,
      cond: { id: 'a1Precise', label: t('Precise Movement', 'Точное движение'), kind: 'toggle', default: true },
      value: () => ({ atk_: scalar(sp, 'passive1', 0) }) },
    { id: 'c2', label: t('C2: active character ATK +30%', 'C2: атака активного +30%'), target: 'others', minConst: 2,
      value: (c) => (num(c.cond('a1Precise')) ? { atk_: scalar(sp, 'constellation2', 0) } : {}) },
    { id: 'c6', label: t('C6: DMG +25%', 'C6: урон +25%'), target: 'active', minConst: 6,
      cond: { id: 'c6Extreme', label: t('Extreme Force', 'Предельная сила'), kind: 'toggle', default: true },
      value: () => ({ dmg_: scalar(sp, 'constellation6', 2) }) },
  ],
})
