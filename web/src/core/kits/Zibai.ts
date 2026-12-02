// Port of GO libs/gi/sheets/src/Characters/Zibai/index.tsx (commit in data/meta.json).
import data from '../../data/characters/Zibai.json'
import type { Kit } from '../engine/types'
import { autoRows, ownerTotal, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill indices: 0 stride1, 1 stride2, 2 shift4 gleam, 3 duration, 4 cd, 5 shift1, 6 shift2, 8 shift3 (x2), 9 shift4, 11 shiftCA (x2)
const LCR = 'lunarcrystallize'

export const Zibai: Kit = {
  key: 'Zibai',
  isMoonsign: true,
  c3: 'skill',
  c5: 'burst',
  hits: [
    ...autoRows(data),
    { id: 'shift1', label: t('Lunar Phase Shift 1-Hit', 'Сдвиг лунных фаз: удар 1'), talent: 'skill', element: 'geo', move: 'normal', kind: { type: 'talent', scaling: { def: S[5] } } },
    { id: 'shift2', label: t('Lunar Phase Shift 2-Hit', 'Сдвиг лунных фаз: удар 2'), talent: 'skill', element: 'geo', move: 'normal', kind: { type: 'talent', scaling: { def: S[6] } } },
    { id: 'shift3', label: t('Lunar Phase Shift 3-Hit (each)', 'Сдвиг лунных фаз: удар 3 (каждый)'), talent: 'skill', element: 'geo', move: 'normal', kind: { type: 'talent', scaling: { def: S[8] } } },
    { id: 'shift4', label: t('Lunar Phase Shift 4-Hit', 'Сдвиг лунных фаз: удар 4'), talent: 'skill', element: 'geo', move: 'normal', kind: { type: 'talent', scaling: { def: S[9] } } },
    {
      id: 'shift4Gleam', label: t('4-Hit Additional DMG (Lunar)', 'Удар 4: доп. урон (лунный)'), talent: 'skill', element: 'geo', move: 'normal',
      kind: { type: 'lunarDirect', lunar: LCR, scaling: { def: S[2] } },
      enabled: (c) => c.tally.moonsign >= 2,
      special: (c) => (c.member(c.owner).constellation >= 4 && num(c.cond('c4Splendor')) ? scalar(sp, 'constellation4', 0) : 1),
    },
    { id: 'shiftCA', label: t('Lunar Phase Shift Charged (each)', 'Сдвиг лунных фаз: заряженная (каждый)'), talent: 'skill', element: 'geo', move: 'charged', kind: { type: 'talent', scaling: { def: S[11] } } },
    { id: 'stride1', label: t("Spirit Steed's Stride 1-Hit", 'Поступь духа-скакуна: удар 1'), talent: 'skill', element: 'geo', move: 'skill', kind: { type: 'talent', scaling: { def: S[0] } } },
    {
      id: 'stride2', label: t("Spirit Steed's Stride 2-Hit (Lunar)", 'Поступь духа-скакуна: удар 2 (лунный)'), talent: 'skill', element: 'geo', move: 'skill',
      kind: { type: 'lunarDirect', lunar: LCR, scaling: { def: S[1] } },
      extra: (c) => {
        const m = c.member(c.owner)
        const moonfall = num(c.cond('a1Moonfall'))
        const def = ownerTotal(c, 'def')
        const out: Record<string, number> = {}
        let inc = 0
        if (moonfall) inc += scalar(sp, 'passive1', 0) * def
        if (moonfall && m.constellation >= 2 && c.tally.moonsign >= 2) inc += scalar(sp, 'constellation2', 1) * def
        if (inc) out[`${LCR}_dmgInc`] = inc
        if (m.constellation >= 1 && num(c.cond('c1FirstStride'))) out[`${LCR}_dmg_`] = scalar(sp, 'constellation1', 0)
        return out
      },
    },
    { id: 'burst1', label: t('Burst 1-Hit', 'Взрыв стихии: удар 1'), talent: 'burst', element: 'geo', move: 'burst', kind: { type: 'talent', scaling: { def: B[0] } } },
    { id: 'burst2', label: t('Burst 2-Hit (Lunar)', 'Взрыв стихии: удар 2 (лунный)'), talent: 'burst', element: 'geo', move: 'burst', kind: { type: 'lunarDirect', lunar: LCR, scaling: { def: B[1] } } },
  ],
  buffs: [
    {
      id: 'a0Base', label: t('Moonsign: Base DMG Bonus from DEF', 'Лунное знамение: базовый бонус от защиты'), target: 'team',
      value: (c) => ({ [`${LCR}_baseDmg_`]: Math.min(scalar(sp, 'passive3', 0) * ownerTotal(c, 'def') / 100, scalar(sp, 'passive3', 1)) }),
    },
    {
      id: 'a4', label: t('A4: DEF per Geo ally, EM per Hydro ally', 'A4: защита за гео, МС за гидро союзников'), target: 'self', minAsc: 4,
      value: (c) => ({
        def_: ((c.tally.element.geo ?? 0) - 1) * scalar(sp, 'passive2', 0),
        eleMas: (c.tally.element.hydro ?? 0) * scalar(sp, 'passive2', 1),
      }),
    },
    {
      id: 'c2Shift', label: t('C2: Lunar-Crystallize DMG in Shift mode', 'C2: урон лунного кристалла в режиме'), target: 'team', minConst: 2,
      cond: { id: 'c2ShiftMode', label: t('In Lunar Phase Shift', 'В режиме сдвига лунных фаз'), kind: 'toggle', default: true },
      value: () => ({ [`${LCR}_dmg_`]: scalar(sp, 'constellation2', 0) }),
    },
    {
      id: 'c6', label: t('C6: Elevation per point', 'C6: Возвышение за очко'), target: 'self', minConst: 6,
      cond: { id: 'c6Point', label: t('Points spent', 'Потрачено очков'), kind: 'stacks', max: 30, default: 0 },
      value: (c) => ({ [`${LCR}_specialDmg_`]: scalar(sp, 'constellation6', 0) * num(c.cond('c6Point')) }),
    },
  ],
}

export const ZIBAI_CONDS = {
  a1Moonfall: { id: 'a1Moonfall', label: t('Selenic Descent (after E or Moondrift Harmony, 4s)', 'Лунное нисхождение (4 с после E или гармонии)') },
  c1FirstStride: { id: 'c1FirstStride', label: t('C1: first Stride', 'C1: первая поступь') },
}
