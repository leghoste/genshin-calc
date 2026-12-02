// Port of GO libs/gi/sheets/src/Characters/Diona/index.tsx: Revelation extra Icy Paws (talent hits from the generic table).
import data from '../../data/characters/Diona.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, RADIANCE_SC_TOGGLE, RADIANCE_SS_TOGGLE, radianceScOn, radianceSsOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// Revelation: within 20s after the Skill, Superconduct/Stellar-Conduct/Cryo Swirl/Stellar Swirl in the party make Diona fire
// three more Icy Paws (once every 3.5s). Shown as one Icy Paw hit; count three per trigger.
// GO dm.constellation6: 0 healing +30% (HP ≤ 50%), 1 EM +200 (HP > 50%) for the active character in the Burst field;
// Witch's Revelation: 2 Diona HP +25%, 3 the active character in the field: Superconduct/Stellar-Conduct DMG +40% (Radiance:
// Stellar-Conduct) or Cryo Swirl/Stellar Swirl DMG +40% (Radiance: Stellar Swirl; game text, gcsim diona/cons.go)
export const Diona: Kit = extendGeneric(data, {
  hits: [
    { id: 'revPaw', label: t("Witch's Revelation: extra Icy Paw (3 per trigger)", 'Пророчество ведьмы: доп. ледяная лапа (3 за срабатывание)'), talent: 'skill', element: 'cryo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: sp.skill[0] } },
      enabled: (c) => !!num(c.cond('lockRevelation')) && (c.tally.element.electro ?? 0) + (c.tally.element.anemo ?? 0) >= 1 },
  ],
  buffs: [
    { id: 'c2', label: t('C2: Icy Paws DMG +15%', 'C2: урон ледяных лап +15%'), target: 'self', minConst: 2, value: () => ({ skill_dmg_: 0.15 }) },
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    RADIANCE_SS_TOGGLE,
    { id: 'c6Hp', label: t("C6 (Witch's Revelation): HP +25%", 'C6 (Пророчество ведьмы): HP +25%'), target: 'self', minConst: 6,
      value: (c) => (num(c.cond('lockRevelation')) ? { hp_: scalar(sp, 'constellation6', 2) } : {}) },
    { id: 'c6', label: t('C6: active character in the Burst field (HP > 50%): EM +200; Radiance: Superconduct/Stellar-Conduct (or Cryo Swirl/Stellar Swirl) DMG +40%', 'C6: активный в поле взрыва (HP > 50%): МС +200; Сияние: урон Сверхпроводника/Звёздного проводника (или Крио рассеивания/Звёздного рассеивания) +40%'), target: 'team', minConst: 6,
      cond: { id: 'Constellation6', label: t('Active character in the field, HP > 50%', 'Активный в поле, HP > 50%'), kind: 'toggle', default: true },
      // (the effect stays 2s on whoever stood in the field: a rotation names its holder for a hit (c6On: member + 1,
      // 0 nobody) and which Radiance part was on it (c6Sc, c6Ss); else it is the active character's)
      value: (c) => {
        const on = c.cond('c6On'), sc = c.cond('c6Sc'), ss = c.cond('c6Ss')
        if (c.target !== (typeof on === 'number' ? on - 1 : c.team.active)) return {}
        const v = scalar(sp, 'constellation6', 3)
        return { eleMas: scalar(sp, 'constellation6', 1), ...((sc === undefined ? radianceScOn(c) : !!sc) ? { superconduct_dmg_: v, stellarconduct_dmg_: v } : (ss === undefined ? radianceSsOn(c) : !!ss) ? { swirl_cryo_dmg_: v, stellarswirl_dmg_: v } : {}) }
      } },
  ],
})
