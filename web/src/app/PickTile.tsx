// What makes a picker's tile a small card of its character: the weapon type on a corner (the element is on the
// other), the rarity as stars over the art's foot, and the game's Theater roles under the name. The tile itself takes
// the classes of richPick(): its art then stands on the element's colour (styles: .pick.rich in App.css).
import type { Lang } from '../core/engine/types'
import rolesJson from '../data/roles.json'
import { imgUrl } from './icons'

const ROLES = rolesJson as unknown as { roles: Record<string, Record<Lang, string>>; chars: Record<string, string[]> }

export const richPick = (element: string, rarity: number) => `pick rich ele-${element} r${rarity}`

/** inside .pick-art, after the element badge. `low`: the upper right corner is taken (kit tags), so the weapon sits
 *  under the element */
export function PickExtras({ weaponType, rarity, low }: { weaponType?: string; rarity: number; low?: boolean }) {
  return (
    <>
      {weaponType && <span className={`pick-weapon ${low ? 'low' : ''}`}><img src={imgUrl('ui', weaponType)} alt="" width={16} height={16} /></span>}
      <span className="pick-stars" aria-hidden="true">{'★'.repeat(rarity)}</span>
    </>
  )
}

/** after .pick-name: the roles' icons in a row of their own (kept when empty, so every tile lines up) */
export function PickRoles({ id, lang }: { id: string; lang: Lang }) {
  return <span className="pick-roles">{(ROLES.chars[id] ?? []).map((r) => <img key={r} src={imgUrl('ui', `Role_${r}`)} alt={ROLES.roles[r]?.[lang]} title={ROLES.roles[r]?.[lang]} width={18} height={18} loading="lazy" />)}</span>
}
