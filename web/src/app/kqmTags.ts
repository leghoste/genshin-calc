// What a KQM note says, in the site's own words. The site does not carry KQM's prose: tools/kqm-guides/digest.py
// turns each note on a weapon, a set or a notable teammate into a few marks, and these are their names. They are
// shown as "According to KQM: ..." and link to the guide's section, where the note itself is.
import type { Lang } from '../core/engine/types'

export const KQM_TAG: Record<string, Record<Lang, string>> = {
  bis: { en: 'best in slot', ru: 'лучший вариант' },
  bisif: { en: 'best in some teams', ru: 'лучший в части отрядов' },
  default: { en: 'the default pick', ru: 'вариант по умолчанию' },
  alt: { en: 'on par with others', ru: 'наравне с другими' },
  niche: { en: 'niche', ru: 'нишевый вариант' },
  weak: { en: 'not recommended', ru: 'не советуют' },
  weakif: { en: 'not recommended everywhere', ru: 'советуют не везде' },
  f2p: { en: 'free to get', ru: 'бесплатно' },
  craft: { en: 'craftable', ru: 'крафт' },
  fish: { en: 'from fishing', ru: 'за рыбалку' },
  bp: { en: 'Battle Pass', ru: 'боевой пропуск' },
  event: { en: 'from an event', ru: 'с ивента' },
  refine: { en: 'refinement matters', ru: 'важно пробуждение' },
  cons: { en: 'depends on constellations', ru: 'зависит от созвездий' },
  er: { en: 'about ER', ru: 'про ВЭ' },
  em: { en: 'about EM', ru: 'про МС' },
  statstick: { en: 'a stat stick', ru: 'стат-стик' },
  buff: { en: 'buffs', ru: 'баффы' },
  shred: { en: 'RES shred', ru: 'срез сопротивления' },
  heal: { en: 'healing', ru: 'лечение' },
  shield: { en: 'shield', ru: 'щит' },
  apply: { en: 'applies an element', ru: 'наложение элемента' },
  group: { en: 'grouping', ru: 'стягивание врагов' },
  battery: { en: 'energy for the team', ru: 'батарейка' },
}
export const KQM_SAYS: Record<Lang, string> = { en: 'According to KQM', ru: 'По данным KQM' }
/** the marks of a row as one line: "лучший вариант · про ВЭ" */
export const kqmTagLine = (tags: string[] | undefined, lang: Lang) => (tags ?? []).map((k) => KQM_TAG[k]?.[lang]).filter(Boolean).join(' · ')
