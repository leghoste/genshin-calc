// Forms of an enemy that the game counts as one archive entry but that fight as a separate body with their own
// numbers and look (Max, 3 Dec 2026: the Narwhal's Dark Shadow). Each form names the entry's variant and RES state
// it is, its own name, and a portrait: the Enemies card and Alchemy switch to it when that variant is picked, and the
// enemy search finds it by its name.
//  - Dark Shadow: the game's monster 29090202 (MonsterExcelConfigData, affix Ptahur_Phantom: HP 326.016 and ATK 70.336
//    on curve 2, 70% Electro RES), the third variant of the All-Devouring Narwhal entry and its "Dark Shadow" RES
//    table; RU name «Тёмная тень» (the game's Genius Invokation card, Fandom "Dark Shadow" other languages). It has no
//    monster icon in the game data; the portrait is cut from that card's art (Fandom Dark_Shadow_Summon.png).
import type { Lang } from '../core/engine/types'
import { galleryEnemy, type GalleryEnemy } from './enemyGallery'

export interface EnemyForm {
  /** the form's id in routes: #/enemies/<key>/<id> */
  id: string
  /** the archive entry (gallery key) it belongs to */
  key: string
  /** index of its variant in the entry, and of its RES state */
  variant: number
  state?: number
  name: Record<Lang, string>
  /** portraits under img/: 128 px tile and 256 px card */
  img: string
  imgLarge: string
}

export const ENEMY_FORMS: EnemyForm[] = [
  {
    id: 'shadow', key: 'alldevouringnarwhal', variant: 2, state: 1,
    name: { en: 'Dark Shadow', ru: 'Тёмная тень' },
    img: 'e/alldevouringnarwhal-shadow.webp', imgLarge: 'el/alldevouringnarwhal-shadow.webp',
  },
]

export const formsOf = (key?: string) => ENEMY_FORMS.filter((f) => f.key === key)
/** the form a variant of an entry is, if it is one */
export const formAt = (key: string | undefined, variant: number) => ENEMY_FORMS.find((f) => f.key === key && f.variant === variant)
export const formById = (key: string | undefined, id: string | undefined) => (id ? ENEMY_FORMS.find((f) => f.key === key && f.id === id) : undefined)

/** what a card shows for an entry at a variant: the form's name and portraits, else the entry's own */
export function looksOf(e: GalleryEnemy, variant: number): { name: Record<Lang, string>; img: string; imgLarge: string; form?: EnemyForm } {
  const f = formAt(e.key, variant)
  return f ? { name: f.name, img: f.img, imgLarge: f.imgLarge, form: f } : { name: e.name, img: e.img, imgLarge: e.imgLarge }
}

/** forms whose name matches a search (either language) */
export const formsMatching = (q: string) => ENEMY_FORMS.filter((f) => galleryEnemy(f.key) && (f.name.en.toLowerCase().includes(q) || f.name.ru.toLowerCase().includes(q)))
