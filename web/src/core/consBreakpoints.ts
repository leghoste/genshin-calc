// Constellations that are a big step for a character (data/consBreakpoints.json, built by tools/kqm-recs/build_cons.py):
// at least 8% more team damage than the constellation before it in this site's gcsim run of a preset ("our sim"), and
// the KQM quick guide does not call it weak. Characters without a preset have none listed.
import data from '../data/consBreakpoints.json'

export interface ConsBreakpoint {
  /** the constellation (1-6) */
  c: number
  /** team damage over the constellation before it, in the preset where it gains most (0.2 = +20%) */
  gain: number
  /** that preset's id */
  preset: string
  /** 'strong': the KQM guide's comment uses strong wording; 'neutral': it neither praises nor dismisses it */
  kqm: 'strong' | 'neutral'
}

const D = data as unknown as { chars: Record<string, { src: string; list: ConsBreakpoint[] }> }

/** the breakpoints of a character (empty when none), and the KQM guide they were checked against */
export const consBreakpoints = (key: string): { list: ConsBreakpoint[]; src?: string } => D.chars[key] ?? { list: [] }
