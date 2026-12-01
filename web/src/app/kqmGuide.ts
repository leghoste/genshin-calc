// The KQM quick guides (data/kqmGuides.json, tools/kqm-guides/build.py): each character's weapons and sets in the
// guide's order with KQM's own notes, main stats, ER needs and example teams. 3 MB, so its own chunk, loaded the first
// time a guide is opened.
import { useEffect, useState } from 'react'

/** build / group: guides with several builds (On-field / Off-field...) say which one an entry is for */
export interface KqmPick { label: string; note?: string; src?: string; build?: string; group?: string }
export interface KqmGuide {
  src: string
  updated?: string
  weapons?: (KqmPick & { weapons: string[]; refinement?: string })[]
  /** sets: one key = that set (pieces 4, or 2 for a 2pc), two keys = 2pc + 2pc, none = a free-form 2pc mix */
  sets?: (KqmPick & { sets: string[]; pieces?: number })[]
  stats?: { mains?: Record<string, string>; substats?: string; notes?: string; src?: string; build?: string }[]
  er?: { table?: string[][]; text?: string; src?: string; build?: string }[]
}

let all: Promise<Record<string, KqmGuide>> | undefined
export const loadKqmGuides = () => (all ??= import('../data/kqmGuides.json').then((m) => (m.default as unknown as { chars: Record<string, KqmGuide> }).chars))

/** the guide of a character, once `on` (null while loading or when KQM has none) */
export function useKqmGuide(key: string, on: boolean): KqmGuide | null {
  const [g, setG] = useState<{ key: string; g: KqmGuide | null } | null>(null)
  useEffect(() => {
    if (!on) return
    let live = true
    loadKqmGuides().then((c) => { if (live) setG({ key, g: c[key] ?? null }) }, () => {})
    return () => { live = false }
  }, [key, on])
  return g && g.key === key ? g.g : null
}
