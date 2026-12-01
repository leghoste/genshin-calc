// The KQM quick guides (tools/kqm-guides/build.py, split.py): each character's weapons and sets in the guide's order
// with marks of what KQM's notes say, main stats, ER needs and example teams, one file per character in public/kqm/<Key>.json
// (shared with the Atlas tabs, app/KqmTabs.tsx), fetched the first time a character's guide is opened.
import { useEffect, useState } from 'react'
import { hasKqmGuide } from './KqmTabs'

/** build / group: guides with several builds (On-field / Off-field...) say which one an entry is for */
export interface KqmPick { label: string; /** what KQM's note says, as marks (kqmTags.ts) */ tags?: string[]; src?: string; build?: string; group?: string }
export interface KqmGuide {
  src: string
  updated?: string
  weapons?: (KqmPick & { weapons: string[]; refinement?: string })[]
  /** sets: one key = that set (pieces 4, or 2 for a 2pc), two keys = 2pc + 2pc, none = a free-form 2pc mix */
  sets?: (KqmPick & { sets: string[]; pieces?: number })[]
  stats?: { mains?: Record<string, string>; substats?: string; src?: string; build?: string }[]
  er?: { table?: string[][]; src?: string; build?: string }[]
}

const cache = new Map<string, Promise<KqmGuide | null>>()
export function loadKqmGuide(key: string): Promise<KqmGuide | null> {
  let p = cache.get(key)
  if (!p) {
    p = hasKqmGuide(key) ? fetch(`${import.meta.env.BASE_URL}kqm/${key}.json`).then((r) => (r.ok ? (r.json() as Promise<KqmGuide>) : null)) : Promise.resolve(null)
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

/** the guide of a character, once `on` (null while loading or when KQM has none) */
export function useKqmGuide(key: string, on: boolean): KqmGuide | null {
  const [g, setG] = useState<{ key: string; g: KqmGuide | null } | null>(null)
  useEffect(() => {
    if (!on) return
    let live = true
    loadKqmGuide(key).then((g) => { if (live) setG({ key, g }) }, () => {})
    return () => { live = false }
  }, [key, on])
  return g && g.key === key ? g.g : null
}
