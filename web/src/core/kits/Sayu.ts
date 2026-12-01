// Port of GO libs/gi/sheets/src/Characters/Sayu/index.tsx (other talent hits from the generic table).
import data from '../../data/characters/Sayu.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { absorbedElement, extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const RU: Record<string, string> = { pyro: 'пиро', hydro: 'гидро', electro: 'электро', cryo: 'крио' }
// GO dm.skill: 0 Windwheel, 1 Windwheel Elemental, 2 Kick press, 3 Kick hold, 4 Kick Elemental (absorbed element); C2 Kick DMG +3.3% (press)
// or +3.3% per 0.5s held (20 stacks); C6 Daruma DMG + 0.2% ATK per EM (up to 2000 EM, GO c6[1] / c6[0])
const kickC2 = (c: BuffCtx): Record<string, number> => (c.member(c.owner).constellation >= 2 ? { skill_dmg_: Math.min(20, num(c.cond('c2SkillStack'))) * scalar(sp, 'constellation2', 0) } : {})
const ele = (e: 'pyro' | 'hydro' | 'electro' | 'cryo', id: string, en: string, ru: string, arr: number[], kick: boolean): HitDef => ({
  id: `${id}_${e}`, label: t(`${en} (${e})`, `${ru} (${RU[e]})`), talent: 'skill', element: e, move: 'skill',
  kind: { type: 'talent', scaling: { atk: arr } }, extra: kick ? kickC2 : undefined, enabled: (c) => absorbedElement(c) === e,
})

export const Sayu: Kit = extendGeneric(data, {
  drop: ['skill2', 'skill3', 'skill4', 'burst2'],
  hits: [
    { id: 'kickHold', label: t('Fuufuu Whirlwind Kick Hold DMG', 'Удар вихря (удержание)'), talent: 'skill', element: 'anemo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[3] } }, extra: kickC2 },
    ...(['pyro', 'hydro', 'electro', 'cryo'] as const).flatMap((e) => [
      ele(e, 'wheelEle', 'Windwheel Elemental DMG', 'Элементальный урон колеса', S[1], false),
      ele(e, 'kickEle', 'Whirlwind Kick Elemental DMG', 'Элементальный урон удара вихря', S[4], true),
    ]),
    { id: 'daruma', label: t('Muji-Muji Daruma DMG', 'Урон Мудзи-Мудзи Дарумы'), talent: 'burst', element: 'anemo', move: 'burst',
      kind: { type: 'talent', scaling: { atk: sp.burst[3] } },
      extra: (c) => (c.member(c.owner).constellation >= 6 ? { burst_dmgInc: Math.min(ownerTotal(c, 'eleMas'), scalar(sp, 'constellation6', 1) / scalar(sp, 'constellation6', 0)) * scalar(sp, 'constellation6', 0) * ownerTotal(c, 'atk') } : {}) },
  ],
  buffs: [
    { id: 'c2', label: t('C2: Kick DMG +3.3% per 0.5s held', 'C2: урон удара +3,3% за 0,5 с удержания'), target: 'self', minConst: 2,
      cond: { id: 'c2SkillStack', label: t('Stacks (press = 1)', 'Стаки (нажатие = 1)'), kind: 'stacks', max: 20, default: 1 }, value: () => ({}) },
  ],
})
