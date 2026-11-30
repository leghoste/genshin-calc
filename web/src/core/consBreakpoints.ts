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

/** one line on a breakpoint: what it gives and on whose word */
export function breakpointText(b: ConsBreakpoint, lang: 'en' | 'ru'): string {
  const ru = lang === 'ru'
  const parts: string[] = []
  const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`
  // listed on KQM's word or as the best of small steps, while our sim measures almost nothing: say exactly that
  const small = b.gain != null && b.gain < 0.03 && (!(b.by ?? ['sim']).includes('sim') || b.minor)
  if (small && b.minor) parts.push(ru ? `ничего крупного: лучший шаг персонажа, ${pct(b.gain!)} урона отряда` : `nothing big: the character's best step, ${pct(b.gain!)} team damage`)
  else if (small) parts.push(ru ? `сильное по оценке KQM; наш gcsim почти не видит прироста (${pct(b.gain!)} урона отряда: одна цель, ротации из базы KQM)` : `rated strong by KQM; our gcsim sees almost no gain (${pct(b.gain!)} team damage: one target, KQM database rotations)`)
  else if (b.gain != null && b.kind !== 'utility') parts.push(ru ? `+${Math.round(b.gain * 100)}% урона отряда к предыдущему созвездию` : `+${Math.round(b.gain * 100)}% team damage over the previous constellation`)
  if (b.own != null && b.kind !== 'utility' && b.own >= b.gain! + 0.03) parts.push(ru ? `свой урон +${Math.round(b.own * 100)}%` : `own damage +${Math.round(b.own * 100)}%`)
  if (b.topics?.length) parts.push(b.topics.map((x) => TOPIC[x][lang]).join(', '))
  const who = (b.backed ?? b.kqm === 'strong') ? ((b.by ?? ['sim']).includes('sim') ? (ru ? 'KQM и наш gcsim' : 'KQM and our gcsim') : 'KQM') : (ru ? 'наш расчёт gcsim' : 'our gcsim runs')
  return `${ru ? 'Переломное' : 'Breakpoint'}: ${parts.join('; ') || (ru ? 'сильное по оценке KQM' : 'rated strong by KQM')} (${who}${b.estimate ? (ru ? ', без симуляции' : ', not simulated') : ''})`
}
