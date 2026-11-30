// The namecard a thing sits on, for any section that shows it as a card: a character on their own namecard, a weapon
// on its owner's (app/signatureWeapons.ts) or its theme's (app/weaponThemes.ts). CardBg lays it behind a card,
// loaded only when the card comes near the screen.
import type { CSSProperties } from 'react'
import { CARD_TONE } from './cardTones'
import { SIGNATURE_OWNER } from './signatureWeapons'
import { THEME_TONE, WEAPON_THEME } from './weaponThemes'
import { imgUrl } from './icons'

/** the tone of a namecard (characters and themes), if there is such a card */
export const cardTone = (id?: string): string | undefined => (id ? CARD_TONE[id] ?? THEME_TONE[id] : undefined)
/** the namecard of a weapon: its owner's, else its theme's */
export const weaponCard = (id: string): string | undefined => (cardTone(SIGNATURE_OWNER[id]) ? SIGNATURE_OWNER[id] : WEAPON_THEME[id]?.[0])

/** the frame's tone for a card lying on namecard `id` (the `--tone` the card's styles read) */
export const toneStyle = (id?: string): CSSProperties | undefined => (cardTone(id) ? ({ '--tone': cardTone(id) } as CSSProperties) : undefined)

export function CardBg({ id }: { id?: string }) {
  if (!cardTone(id)) return null
  return <img className="card-bg" src={imgUrl('n', id!)} alt="" loading="lazy" decoding="async" draggable={false} />
}
