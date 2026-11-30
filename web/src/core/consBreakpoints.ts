// Constellations that are a big step for a character (data/consBreakpoints.json, built by tools/cons-analysis/analyze.py):
// gcsim runs of each character at C0..C6 in its most common KQM-database teams (or its KQM guide's example team), and the
// KQM quick guide's comment on each constellation. An entry is listed when the sim shows a big step for that character,
// when KQM words it strongly, or when the KQM team's rotation waits on energy / cooldowns without it.
import data from '../data/consBreakpoints.json'

export type ConsTopic = 'energy' | 'survival' | 'comfort' | 'playstyle' | 'rotation'

export interface ConsBreakpoint {
  /** the constellation (1-6) */
  c: number
  /** team DPS over the constellation before it, in the team where it gains most (0.2 = +20%); null when not measured */
  gain: number | null
  /** that team's id: a KQM gcsim database entry, 'hand:<team>' (a KQM guide example team) or a site preset */
  preset?: string
  /** how the KQM guide's comment is worded: 'strong' backs it (star, full glow) */
  kqm: 'strong' | 'neutral' | 'weak' | 'none'
  /** the KQM guide backs it (kqm === 'strong') */
  backed: boolean
  /** 'dps': a damage step; 'utility': energy, survivability, comfort, playstyle or rotation */
  kind: 'dps' | 'utility'
  /** why it is listed: the sim's big step, KQM's strong wording, the KQM rotation needing it */
  by: ('sim' | 'kqm' | 'rotation')[]
  /** what it is about besides damage */
  topics?: ConsTopic[]
  /** average team gain over all the runs of the character, and how many runs */
  avg?: number
  runs?: number
  /** the character's own DPS gain in that team (main damage dealers only) */
  own?: number
  /** that team's members (character keys) */
  team?: string[] | null
  /** where the team comes from */
  via?: 'kqm-db' | 'kqm-guide' | 'site-preset'
  /** nothing stands out for the character: its best (small) step, listed so every character has one */
  minor?: boolean
  /** no gcsim run (gcsim lacks the character): KQM's wording only */
  estimate?: boolean
  /** a link to this constellation's paragraph in the KQM guide (its tab, or the Constellations section with a text fragment) */
  kqmUrl?: string
}

const D = data as unknown as { chars: Record<string, { src: string | null; sims: number; list: ConsBreakpoint[] }> }

/** the breakpoints of a character (empty when none), and the KQM guide they were checked against */
export const consBreakpoints = (key: string): { list: ConsBreakpoint[]; src?: string } => {
  const v = D.chars[key]
  return v ? { list: v.list, src: v.src ?? undefined } : { list: [] }
}

const TOPIC: Record<ConsTopic, { en: string; ru: string }> = {
  energy: { en: 'energy', ru: 'энергия' },
  survival: { en: 'survivability', ru: 'выживаемость' },
  comfort: { en: 'comfort', ru: 'удобство' },
  playstyle: { en: 'new playstyle', ru: 'новый стиль игры' },
  rotation: { en: 'the KQM team rotation needs it', ru: 'без него ротация команды KQM ждёт энергию или откат' },
}

/** one line on a breakpoint. One KQM backs speaks with KQM's verdict only (the page links its paragraph); our own gcsim
 * numbers are shown only for the marks KQM does not cover */
export function breakpointText(b: ConsBreakpoint, lang: 'en' | 'ru'): string {
  const ru = lang === 'ru'
  const topics = b.topics?.filter((x) => x !== 'rotation').map((x) => TOPIC[x][lang]).join(', ')
  if (b.backed ?? b.kqm === 'strong') return (ru ? 'Сильное по оценке KQM' : 'Rated strong by KQM') + (topics ? `: ${topics}` : '')
  const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`
  const parts: string[] = []
  if (b.minor && b.gain != null) parts.push(ru ? `ничего крупного: лучший шаг персонажа, ${pct(b.gain)} урона отряда` : `nothing big: the character's best step, ${pct(b.gain)} team damage`)
  else if (b.gain != null && b.kind !== 'utility') parts.push(ru ? `${pct(b.gain)} урона отряда к предыдущему созвездию` : `${pct(b.gain)} team damage over the previous constellation`)
  if (b.own != null && b.gain != null && b.kind !== 'utility' && b.own >= b.gain + 0.03) parts.push(ru ? `свой урон ${pct(b.own)}` : `own damage ${pct(b.own)}`)
  if (b.topics?.length) parts.push(b.topics.map((x) => TOPIC[x][lang]).join(', '))
  return `${ru ? 'Переломное' : 'Breakpoint'}: ${parts.join('; ')} (${ru ? 'наш расчёт gcsim, KQM не выделяет' : 'our gcsim runs; KQM does not single it out'})`
}
