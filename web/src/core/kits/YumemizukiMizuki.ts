// Port of GO libs/gi/sheets/src/Characters/YumemizukiMizuki/index.tsx (incl. Revelation and Radiance: Stellar Swirl); cross-checked with the
// in-game text on nanoka.cc.
import data from '../../data/characters/YumemizukiMizuki.json'
import type { Kit } from '../engine/types'
import type { BuffCtx } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, RADIANCE_SS_TOGGLE, radianceSsOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const boosts = { c3: 'skill', c5: 'burst' } as const
const rev = (c: BuffCtx) => !!num(c.cond('lockRevelation'))
const cons = (c: BuffCtx) => c.member(c.owner).constellation
// Dreamdrifter effects on the party need Mizuki on the field (GO: activeCharKey = Mizuki)
const dream = (c: BuffCtx) => !!num(c.cond('skillDream')) && c.team.active === c.owner
const emHit = (k: string, i: number) => ({ stats }: { stats: Record<string, number> }) => scalar(sp, k, i) * (stats.eleMas ?? 0)
// GO dm.skill[1] / 100: Swirl DMG bonus per EM while Mizuki is in Dreamdrifter (the party's Swirls); passive2: EM +100 after a
// Pyro/Hydro/Electro/Cryo hit on an enemy; C1 Swirl +1100% EM; C2 party P/H/E/C DMG +0.04% per EM in Dreamdrifter
export const YumemizukiMizuki: Kit = extendGeneric(data, {
  drop: ['skill1'],
  hits: [
    // Continuous Attack; Revelation adds 1000% EM to it (GO lockedPassive.skillContDmgInc; gcsim applies it: flat = 10 × EM)
    { id: 'continuous', label: t('Dreamdrifter Continuous Attack', 'Периодическая атака Странницы снов'), talent: 'skill', element: 'anemo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[0] } },
      extra: (c) => (num(c.cond('lockRevelation')) && num(c.cond('revSwirl')) ? { skill_dmgInc: scalar(sp, 'lockedPassive', 0) * (num(c.cond('revEm')) || ownerTotal(c, 'eleMas')) } : {}) },
    // Radiance: Stellar Swirl: the enhanced continuous attack adds 1000% EM as Stellar Swirl DMG (GO lockedPassive.ssDmg)
    { id: 'continuousSs', label: t('Continuous Attack: Stellar Swirl hit (1000% EM)', 'Периодическая атака: Звёздное рассеивание (1000% МС)'), talent: 'skill', element: 'anemo', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarswirl', resist: 'anemo', scaling: emHit('lockedPassive', 3) }, enabled: (c) => radianceSsOn(c) && !!num(c.cond('revSwirl')) },
    // C1 (Witch’s Revelation): extra Anemo attack, 1000% EM; in Radiance: Stellar Swirl it is 400% EM Stellar Swirl DMG instead
    { id: 'c1Hit', label: t('C1: extra attack (1000% EM)', 'C1: доп. атака (1000% МС)'), talent: 'skill', element: 'anemo', move: 'other',
      kind: { type: 'talent', scaling: emHit('constellation1', 3) }, enabled: (c) => cons(c) >= 1 && rev(c) && !radianceSsOn(c) },
    { id: 'c1HitSs', label: t('C1: extra attack, Stellar Swirl (400% EM)', 'C1: доп. атака, Звёздное рассеивание (400% МС)'), talent: 'skill', element: 'anemo', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarswirl', resist: 'anemo', scaling: emHit('constellation1', 4) }, enabled: (c) => cons(c) >= 1 && radianceSsOn(c) },
  ],
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SS_TOGGLE,
    // (the 1000% EM goes to the next Continuous Attack after Mizuki triggers a Swirl in Dreamdrifter, once per 2.5s:
    // GO lockedPassive[1] = 2.5; gcsim's "dreamdrifter-buff", taken by the hit)
    { id: 'revSwirl', label: t('Witch’s Revelation: next Continuous Attack + 1000% EM', 'Пророчество ведьмы: следующая периодическая атака + 1000% МС'), target: 'self',
      cond: { id: 'revSwirl', label: t('After her Swirl in Dreamdrifter (once per 2.5s)', 'После её рассеивания в Страннице снов (раз в 2,5 с)'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'lkEm', label: t('Witch’s Revelation: party EM +10% of Mizuki’s EM (Dreamdrifter)', 'Пророчество ведьмы: МС отряда +10% МС Мидзуки (Странница снов)'), target: 'team',
      value: (c) => (rev(c) && dream(c) ? { eleMas_total: scalar(sp, 'lockedPassive', 2) * (c.premod[c.owner].eleMas ?? 0) } : {}) },
    // (the Skill's text: the Swirl DMG that nearby party members deal, so an off-field Anemo member's Swirls take it too)
    { id: 'dream', label: t('Dreamdrifter: party Swirl DMG bonus from EM', 'Странница снов: бонус рассеивания отряда от МС'), target: 'team',
      cond: { id: 'skillDream', label: t('In Dreamdrifter', 'В Страннице снов'), kind: 'toggle', default: true },
      value: (c) => {
        const lv = hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])
        return { swirl_dmg_: at(S[1], lv) / 100 * ownerTotal(c, 'eleMas'), stellarswirl_dmg_: at(S[5], lv) / 100 * ownerTotal(c, 'eleMas') }
      } },
    { id: 'a4', label: t('A4: EM +100', 'A4: МС +100'), target: 'self', minAsc: 4,
      cond: { id: 'a4Phec', label: t('After a P/H/E/C hit (4s)', 'После пиро/гидро/электро/крио удара (4 с)'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'passive2', 0) }) },
    // (any member's Anemo-triggered Swirl takes it; a rotation may tell her EM as the mark was placed: c1Em)
    { id: 'c1', label: t('C1: Swirl + 1100% EM', 'C1: рассеивание + 1100% МС'), target: 'team', minConst: 1,
      cond: { id: 'c1Awaiting', label: t('Twenty-Three Nights Awaiting', 'Двадцать три ночи ожидания'), kind: 'toggle', default: true },
      value: (c) => { const em = num(c.cond('c1Em')) || ownerTotal(c, 'eleMas'); return { swirl_dmgInc: scalar(sp, 'constellation1', 0) * em, stellarswirl_dmgInc: scalar(sp, 'constellation1', 5) * em } } },
    { id: 'c2', label: t('C2: party Pyro/Hydro/Electro/Cryo DMG from EM', 'C2: пиро/гидро/электро/крио урон отряда от МС'), target: 'team', minConst: 2,
      value: (c) => { if (!num(c.cond('skillDream'))) return {}; const v = scalar(sp, 'constellation2', 0) * ownerTotal(c, 'eleMas'); return { pyro_dmg_: v, hydro_dmg_: v, electro_dmg_: v, cryo_dmg_: v } } },
    { id: 'c2Res', label: t('C2 (Witch’s Revelation): enemy Pyro/Hydro/Electro/Cryo/Anemo RES −20%', 'C2 (Пророчество ведьмы): сопр. врага пиро/гидро/электро/крио/анемо −20%'), target: 'team', minConst: 2,
      // (a rotation tells whether the enemy still carries it, c2ResUp: each 0.7s tick lasts 1s, so it outlives Dreamdrifter a little)
      value: (c) => (rev(c) && (c.cond('c2ResUp') === undefined ? dream(c) : !!c.cond('c2ResUp')) ? Object.fromEntries(['pyro', 'hydro', 'electro', 'cryo', 'anemo'].map((e) => [`${e}_enemyRes_`, -scalar(sp, 'constellation2', 1)])) : {}) },
    { id: 'c6Swirl', label: t('C6: party Swirl can crit (30% / 100%); Stellar Swirl CRIT Rate +10%, CRIT DMG +20%', 'C6: рассеивание отряда критует (30% / 100%); Звёздное рассеивание: шанс крита +10%, крит. урон +20%'), target: 'team', minConst: 6,
      value: (c) => (dream(c) ? { swirl_critRate_: scalar(sp, 'constellation6', 0), swirl_critDMG_: 1, stellarswirl_critRate_: scalar(sp, 'constellation6', 6), stellarswirl_critDMG_: scalar(sp, 'constellation6', 7) } : {}) },
    { id: 'c6Crit', label: t('C6 (Witch’s Revelation): CRIT from EM above 500 (max 20% / 80%)', 'C6 (Пророчество ведьмы): крит от МС сверх 500 (макс. 20% / 80%)'), target: 'self', minConst: 6,
      value: (c) => {
        if (!rev(c)) return {}
        const over = Math.max(0, (c.premod[c.owner].eleMas ?? 0) - scalar(sp, 'constellation6', 1))
        return { critRate_: Math.min(scalar(sp, 'constellation6', 4), scalar(sp, 'constellation6', 2) * over), critDMG_: Math.min(scalar(sp, 'constellation6', 5), scalar(sp, 'constellation6', 3) * over) }
      } },
  ],
})
