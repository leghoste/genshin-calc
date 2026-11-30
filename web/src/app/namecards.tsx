// The namecard a thing sits on, for any section that shows it as a card: a character on their own namecard, a weapon
// on its owner's (app/signatureWeapons.ts) or its theme's (app/weaponThemes.ts). CardBg lays it behind a card,
// loaded only when the card comes near the screen.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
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
  const [ready, setReady] = useState(false)
  if (!cardTone(id)) return null
  // a picture already in the cache is there at once; one that has to load fades in over the card's tone
  return <img className={`card-bg fade-img ${ready ? 'in' : ''}`} src={imgUrl('n', id!)} alt="" loading="lazy" decoding="async" draggable={false}
    ref={(el) => { if (el?.complete && el.naturalWidth && !ready) setReady(true) }} onLoad={() => setReady(true)} />
}

/** a card's picture that shows only once loaded and decoded (styles: .fade-img, motion.css), so a card that changes
 * what it shows never flashes a half-drawn picture */
export function FadeImg({ src, className }: { src: string; className: string }) {
  const [ready, setReady] = useState(false)
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const img = ref.current
    if (!img) return
    let live = true
    const show = () => { (img.decode ? img.decode().catch(() => undefined) : Promise.resolve()).then(() => { if (live) setReady(true) }) }
    if (img.complete && img.naturalWidth) show(); else img.addEventListener('load', show, { once: true })
    return () => { live = false; img.removeEventListener('load', show) }
  }, [])
  return <img ref={ref} className={`${className} fade-img ${ready ? 'in' : ''}`} src={src} alt="" fetchPriority="high" decoding="async" draggable={false} />
}
