// The hit rows a party member deals: its own kit's, and the rows a teammate's kit lends the party (HitDef.lend: Nicole's
// Arcane Projections, which the game counts as dealt by the character they strike for).
import { buffCtx, type TeamStats } from './aggregate'
import { getCharacter, getKit } from './registry'
import type { BuffCtx, Element, HitDef, TeamCtx } from './types'
import { hitTalentLevel } from '../kits/util'

export interface Row {
  hit: HitDef
  /** the member whose kit the row comes from (the dealer itself for its own rows) */
  lender: number
}

/** a lent row's id on the member dealing it: the lender's key before the row's own id ("Nicole.projection") */
export const lentId = (lenderKey: string, id: string) => `${lenderKey}.${id}`

export function rowsOf(team: TeamCtx, i: number): Row[] {
  const out: Row[] = (getKit(team.members[i].key)?.hits ?? []).map((hit) => ({ hit, lender: i }))
  const element = getCharacter(team.members[i].key).element as Element
  team.members.forEach((m, l) => {
    if (l === i || m.ghost) return
    for (const h of getKit(m.key)?.hits ?? []) if (h.lend) out.push({ lender: l, hit: { ...h, id: lentId(m.key, h.id), label: h.lend.label, element } })
  })
  return out
}

export const rowOf = (team: TeamCtx, i: number, id: string): Row | undefined => rowsOf(team, i).find((r) => r.hit.id === id)

/** what the row's extra/special/enabled see: its lender as owner, the member dealing it as target */
export function rowCtx(team: TeamCtx, ts: TeamStats, i: number, row: Row, own?: BuffCtx): BuffCtx {
  if (row.lender === i) return own ?? buffCtx(team, ts, i)
  return { ...buffCtx(team, ts, row.lender), target: i }
}

/** the row's talent level: the lender's */
export function rowLevel(team: TeamCtx, ts: TeamStats, row: Row): number {
  const m = team.members[row.lender]
  return hitTalentLevel(m, getKit(m.key)!, row.hit.talent, ts.total[row.lender])
}
