// Generic kit for characters without a hand-ported one: every damage row of the talent tables
// becomes a hit, with no passives or constellations. Lets the site show per-hit numbers for everyone,
// clearly marked as "talent values only" in the UI.
import type { Element, HitDef, Kit, Move, Talent } from '../engine/types'
import type { CharacterData } from '../engine/registry'
import charMeta from '../../data/charMeta.json'

interface Row {
  label: Record<string, string>
  encoding: string
  scaling: string | null
  parts: { index: number; format: string; values: number[] | null }[]
}


function scalingStat(s: string | null): 'atk' | 'def' | 'hp' | 'eleMas' {
  if (!s) return 'atk'
  if (/DEF/.test(s)) return 'def'
  if (/HP/.test(s)) return 'hp'
  if (/Elemental Mastery/.test(s)) return 'eleMas'
  return 'atk'
}

function moveFor(talent: Talent, label: string): Move {
  if (talent === 'skill') return 'skill'
  if (talent === 'burst') return 'burst'
  if (/plunge/i.test(label)) return 'plunging'
  if (/charged|aimed|charge/i.test(label)) return 'charged'
  return 'normal'
}

function elementFor(c: CharacterData, talent: Talent, label: string): Element {
  if (talent !== 'auto') return c.element as Element
  if (c.weaponType === 'catalyst') return c.element as Element
  if (c.weaponType === 'bow' && /fully|charged aimed|charge level [12]|level [12] aimed/i.test(label)) return c.element as Element
  return 'physical'
}

type Stat = 'atk' | 'def' | 'hp' | 'eleMas'
/** Stat of each placeholder (by its raw index) from the row encoding, e.g. "{{0}}% ATK+{{1}}% DEF"; a part with no stat word takes the next one's ("{{7}}%+{{8}}% DEF").
 *  The encoding counts the game's raw params, part.index GO's (shifted for some characters): parts follow the placeholders in order. */
function partStats(r: Row): Map<number, Stat> {
  const re = /\{\{(\d+)[^}]*\}\}%([^{]*)/g
  const found: [number, Stat | null][] = []
  for (let m = re.exec(r.encoding); m; m = re.exec(r.encoding)) {
    const tail = m[2]
    found.push([+m[1], /DEF/.test(tail) ? 'def' : /HP/.test(tail) ? 'hp' : /Elemental Mastery/.test(tail) ? 'eleMas' : /ATK/.test(tail) ? 'atk' : null])
  }
  const out = new Map<number, Stat>()
  let next: Stat = scalingStat(r.scaling)
  for (let i = found.length - 1; i >= 0; i--) {
    const [idx, st] = found[i]
    if (st) next = st
    if (!out.has(idx)) out.set(idx, st ?? next)
  }
  return out
}

const cache = new Map<string, Kit>()

export function genericKit(c: CharacterData): Kit {
  const hit = cache.get(c.key)
  if (hit) return hit
  const hits: HitDef[] = []
  for (const talent of ['auto', 'skill', 'burst'] as Talent[]) {
    // rows made only of bare counts ("Energy Cost", "{{7}}") carry no damage; skipping them keeps the hit ids as they were
    const rows = ((c.talents[talent]?.rows ?? []) as Row[]).filter((r) => r.parts.some((p) => p.format !== 'flat'))
    rows.forEach((r, i) => {
      const en = r.label.en ?? ''
      // "Charged Attack" rows (Hu Tao, Yanfei, ...) and Pyro Traveler's "Blazing/Scorching Threshold" carry no "DMG" in their label
      if (!en || !/dmg|aimed shot|\bdot\b|^charged attack$|threshold$/i.test(en)) return
      // whole words: "Incineration Drive DMG" must not match "ratio"
      if (/\b(absorption|shield|heal|healing|bonus|increase|reduction|ratio|conversion)\b/i.test(en)) return
      const parts = r.parts.filter((p) => p.format.startsWith('percent') && p.values)
      if (!parts.length || r.parts.some((p) => p.format.startsWith('fixed'))) return
      // "Low/High Plunge DMG" style rows list alternatives, not hits: one hit per alternative
      const alternatives = /\//.test(r.encoding.replace(/%/g, ''))
      const pstats = partStats(r)
      const fallback = scalingStat(r.scaling)
      const raws = [...r.encoding.matchAll(/\{\{(\d+)/g)].map((m) => +m[1])
      const partStat = (p: Row['parts'][number]) => pstats.get(raws[r.parts.indexOf(p)]) ?? fallback
      const label = { en: r.label.en, ru: r.label.ru || r.label.en }
      const groups = alternatives ? parts.map((p) => [p]) : [parts]
      groups.forEach((used, k) => {
        let lab = used.length > 1 ? { en: `${label.en} (total)`, ru: `${label.ru} (сумма)` } : label
        if (alternatives && groups.length > 1) {
          // plunge rows read naturally when the slash pair is resolved ("Low/High Plunge DMG" -> "High Plunge DMG")
          const pick = (txt: string) => (/plunge|удар|падени/i.test(en) ? txt.replace(/(\S+)\/(\S+)/, (_m, a, b) => (k === 0 ? a : b)) : `${txt} (${k + 1})`)
          lab = { en: pick(label.en), ru: pick(label.ru) }
        }
        hits.push({
          id: k === 0 ? `${talent}${i}` : `${talent}${i}_${k}`,
          label: lab,
          talent,
          element: elementFor(c, talent, en),
          move: moveFor(talent, en),
          ...(used.length > 1 ? { parts: used.map((p) => p.values!) } : {}),
          kind: {
            type: 'talent',
            scaling: ({ stats, talentLevel }) =>
              used.reduce((a, p) => a + p.values![Math.min(talentLevel, p.values!.length) - 1] * (stats[partStat(p)] ?? 0), 0),
          },
        })
      })
    })
  }
  const meta = (charMeta as Record<string, { moonsign: boolean; c3: Talent; c5: Talent }>)[c.key]
  const kit: Kit = { key: c.key, isMoonsign: meta?.moonsign, c3: meta?.c3 ?? 'skill', c5: meta?.c5 ?? 'burst', hits, buffs: [], generic: true }
  cache.set(c.key, kit)
  return kit
}
