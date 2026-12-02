// Port of GO libs/gi/sheets/src/Characters/Odette/index.tsx (C0–C2 parts).
import data from '../../data/characters/Odette.json'
import type { BuffCtx, HitDef, Kit, Stellar } from '../engine/types'
import { ascOf } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 0 Skill, 1 Coda DoT, 2/3 Coda Stellar-Conduct/Swirl, 4 Plume, 5/6 Plume SC/SS, 7 Wing, 8/9 Wing SC/SS;
// dm.burst: 0 slash (×3), 1 final, 2 own Stellar DMG bonus. passive3 (A0): party Stellar base DMG +0.7% per 100 ATK (max 14%)
// and Radiance state; passive1 Splendor: Stellar DMG +15% per stack (4 shared between Odette and the party);
// passive2: Stellar hits ×(1 + 1.5% per 100 ATK above 1000, max +30%); C2 ATK +7% per Splendor stack
const radiance = (c: BuffCtx): Stellar | undefined => {
  const v = num(c.cond('a0StellarRadiance'))
  return v === 1 ? 'stellarconduct' : v === 2 ? 'stellarswirl' : undefined
}
const a4 = (c: BuffCtx) => (ascOf(c.member(c.owner)) >= 4
  ? 1 + Math.max(0, Math.min(scalar(sp, 'passive2', 2), (ownerTotal(c, 'atk') - scalar(sp, 'passive2', 0)) * scalar(sp, 'passive2', 1) / 100)) : 1)
// (C1: 6 stacks instead of 4, for the party as for her)
const teamStacks = (c: BuffCtx) => Math.min(c.member(c.owner).constellation >= 1 ? 6 : 4, Math.max(0, num(c.cond('a1TeamSplendor'))))
// (a rotation gives her own stacks as gcsim had them, Odette.selfSplendor)
const selfStacks = (c: BuffCtx) => { const told = c.cond('selfSplendor'); return typeof told === 'number' ? told : (c.member(c.owner).constellation >= 1 ? 6 : 4) - teamStacks(c) }
const stellar = (id: string, en: string, ru: string, v: Stellar, mv: number[], when: (c: BuffCtx) => boolean): HitDef => ({
  id, label: t(en, ru), talent: 'skill', element: 'cryo', move: 'other', kind: { type: 'stellarDirect', stellar: v, resist: 'cryo', scaling: { atk: mv } },
  special: a4, enabled: when,
})
const sc = (c: BuffCtx) => radiance(c) === 'stellarconduct'
const ss = (c: BuffCtx) => radiance(c) === 'stellarswirl'
const stellarDmg = (v: number) => ({ stellarconduct_dmg_: v, stellarswirl_dmg_: v })

export const Odette: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'cryo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } } },
    { id: 'codaDot', label: t("Coda at Dawn's Tolling DoT", 'Кода: периодический урон'), talent: 'skill', element: 'cryo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } } },
    stellar('codaSc', 'Coda: Stellar-Conduct', 'Кода: звёздная проводимость', 'stellarconduct', S[2], (c) => !ss(c)),
    stellar('codaSs', 'Coda: Stellar Swirl', 'Кода: звёздное рассеивание', 'stellarswirl', S[3], ss),
    { id: 'plume', label: t('"Plume" Dance Move', 'Танец «Перо»'), talent: 'skill', element: 'cryo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[4] } } },
    stellar('plumeSc', 'Plume: Stellar-Conduct', 'Перо: звёздная проводимость', 'stellarconduct', S[5], sc),
    stellar('plumeSs', 'Plume: Stellar Swirl', 'Перо: звёздное рассеивание', 'stellarswirl', S[6], ss),
    { id: 'wing', label: t('"Wing" Dance Move', 'Танец «Крыло»'), talent: 'skill', element: 'cryo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[7] } } },
    stellar('wingSc', 'Wing: Stellar-Conduct', 'Крыло: звёздная проводимость', 'stellarconduct', S[8], sc),
    stellar('wingSs', 'Wing: Stellar Swirl', 'Крыло: звёздное рассеивание', 'stellarswirl', S[9], ss),
    { id: 'slash', label: t('Burst: slash (each of 3)', 'Взрыв: удар (каждый из 3)'), talent: 'burst', element: 'cryo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'final', label: t('Burst: final slash', 'Взрыв: финальный удар'), talent: 'burst', element: 'cryo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    { id: 'radiance', label: t('Radiance: 1 = Stellar-Conduct, 2 = Stellar Swirl', 'Сияние: 1 = звёздная проводимость, 2 = звёздное рассеивание'), target: 'self',
      cond: { id: 'a0StellarRadiance', label: t('Radiance state', 'Состояние сияния'), kind: 'stacks', max: 2, default: 1 }, value: () => ({}) },
    { id: 'a0', label: t('A0: party Stellar base DMG +0.7% per 100 ATK (max 14%)', 'A0: базовый звёздный урон отряда +0.7% за 100 атаки (макс. 14%)'), target: 'team',
      value: (c) => { const v = Math.min(scalar(sp, 'passive3', 1), scalar(sp, 'passive3', 0) * ownerTotal(c, 'atk') / 100); return { stellarconduct_baseDmg_: v, stellarswirl_baseDmg_: v } } },
    { id: 'burst', label: t("Snow Swan's Dream: own Stellar DMG bonus", 'Сон снежного лебедя: бонус звёздного урона'), target: 'self',
      cond: { id: 'burst', label: t('After the Burst', 'После взрыва'), kind: 'toggle', default: true },
      value: (c) => stellarDmg(at(B[2], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner]))) },
    { id: 'a1team', label: t('A1: Splendor given to the party (+15% Stellar DMG each)', 'A1: великолепие отряду (+15% звёздного урона за стак)'), target: 'others', minAsc: 1,
      cond: { id: 'a1TeamSplendor', label: t('Stacks given to the party', 'Стаков отряду'), kind: 'stacks', max: 6, default: 0 },
      value: (c) => stellarDmg(teamStacks(c) * scalar(sp, 'passive1', 1)) },
    { id: 'a1self', label: t('A1: own Splendor (+15% Stellar DMG each)', 'A1: своё великолепие (+15% звёздного урона за стак)'), target: 'self', minAsc: 1,
      value: (c) => stellarDmg(selfStacks(c) * scalar(sp, 'passive1', 1)) },
    { id: 'c2', label: t('C2: ATK +7% per Splendor stack', 'C2: атака +7% за стак великолепия'), target: 'team', minConst: 2,
      value: (c) => ({ atk_: (c.target === c.owner ? selfStacks(c) : teamStacks(c)) * scalar(sp, 'constellation2', 0) }) },
    // C2, second part: in Radiance, enemies near a Solo Dance Double lose 20% Cryo RES and 20% Electro (Stellar-Conduct)
    // or Anemo (Stellar Swirl) RES
    { id: 'c2res', label: t('C2: RES −20% near a Dance Double (Radiance)', 'C2: сопротивление −20% рядом с двойником (сияние)'), target: 'team', minConst: 2,
      cond: { id: 'c2Double', label: t('Solo Dance Double on the field', 'Двойник сольного танца на поле'), kind: 'toggle', default: true },
      // (a rotation says which pair the enemy carries for a hit, c2Res: 1 Stellar-Conduct's, 2 Stellar Swirl's, 0 none)
      value: (c) => { const told = c.cond('c2Res'), r = told === undefined ? radiance(c) : told === 1 ? 'stellarconduct' : told === 2 ? 'stellarswirl' : undefined, v = -scalar(sp, 'constellation2', 1); return r ? { cryo_enemyRes_: v, [r === 'stellarconduct' ? 'electro_enemyRes_' : 'anemo_enemyRes_']: v } : {} } },
  ],
})
