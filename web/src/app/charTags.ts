// Character tags (Max, 2026-12-02): the groups a character's kit puts them in, shown as a game icon on the Atlas card
// and on the picker's tiles, and as a filter in the picker. Each group comes from the kit's own passive: Moonsign
// Benediction (charMeta.moonsign), Stellar Jubilee, Night Realm's Gift, Hexerei (the engine's HEXEREI set), and the
// Arkhe of Fontaine's characters (Fandom, Arkhe). charTags.test.ts checks the lists against the characters' data.
// Icons: white glyphs like the element ones. The game's Hexerei icon, the Snezhnaya emblem, the moon glyph from Max (whole
// for the characters whose Benediction turns a reaction Lunar, without its centre for the others), and the game's Vision
// icons (Fandom: Vision_Fontaine_*, Vision_Natlan_*, Vision_Stellar_*) turned white. PROTOTYPE: three styles of the
// Vision ones to choose from (localStorage 'tagStyle'): the frame alone, the frame with a plain gem, or the whole icon.
import type { Lang } from '../core/engine/types'
import { HEXEREI } from '../core/engine/aggregate'
import metaJson from '../data/charMeta.json'
import indexJson from '../data/characterIndex.json'
import { glossTerm } from './glossary'

type L10n = Record<Lang, string>
export type TagId = 'moonsign' | 'stellar' | 'nightsoul' | 'hexerei' | 'pneuma' | 'ousia'

const BASE = `${import.meta.env.BASE_URL}img/tag/`
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const STYLE = (() => { try { return localStorage.getItem('tagStyle') } catch { return null } })() ?? 'silhouette'
/** a Vision turned white: one per group in the outline and silhouette styles, one per element in the mono one */
const vision = (group: 'Pneuma' | 'Ousia' | 'Natlan' | 'Stellar', el = group === 'Natlan' ? 'Pyro' : group === 'Stellar' ? 'Cryo' : 'Hydro') =>
  STYLE === 'mono' ? `mono/${group === 'Pneuma' || group === 'Ousia' ? `Fontaine_${el}_${group}` : `${group}_${el}`}` : `${STYLE}/${group}`

/** the groups, in the filter's order, with the article each one opens and the icon the filter shows */
export const TAGS: Record<TagId, { name: L10n; gloss: string; icon: string }> = {
  moonsign: { name: { en: 'Moonsign', ru: 'Лунное знамение' }, gloss: 'moonsign', icon: 'Moon_Full' },
  stellar: { name: { en: 'Stellar Jubilee', ru: 'Звёздное торжество' }, gloss: 'stellar-glimmer', icon: vision('Stellar') },
  nightsoul: { name: { en: 'Nightsoul', ru: 'Ночной дух' }, gloss: 'nightsoul', icon: vision('Natlan') },
  hexerei: { name: { en: 'Hexerei', ru: 'Ведьмовство' }, gloss: 'hexerei', icon: 'Icon_Hexerei' },
  pneuma: { name: { en: 'Pneuma', ru: 'Пневма' }, gloss: 'arkhe', icon: vision('Pneuma') },
  ousia: { name: { en: 'Ousia', ru: 'Усия' }, gloss: 'arkhe', icon: vision('Ousia') },
}
export const TAG_IDS = Object.keys(TAGS) as TagId[]
export const tagIcon = (file: string) => `${BASE}${file}.webp`

/** the Lunar reactions a Moonsign Benediction converts (its passive's text); the others only raise the Moonsign */
export const LUNAR: Record<string, string[]> = {
  Ineffa: ['lunar-charged'], Flins: ['lunar-charged'],
  Lauma: ['lunar-bloom'], Nefer: ['lunar-bloom'],
  Zibai: ['lunar-crystallize'], Linnea: ['lunar-crystallize'],
  Columbina: ['lunar-charged', 'lunar-bloom', 'lunar-crystallize'],
}
/** Stellar Jubilee (the passive of Snezhnaya's characters and the Cryo Traveler) */
export const STELLAR = ['Sandrone', 'Odette', 'Vesna', 'Mitya', 'TravelerCryo']
/** Night Realm's Gift (Natlan) */
export const NIGHTSOUL = ['Chasca', 'Citlali', 'Iansan', 'Ifa', 'Kachina', 'Kinich', 'Mavuika', 'Mualani', 'Ororon', 'Varesa', 'Xilonen']
/** Arkhe alignment (Fandom, Arkhe); Furina has both */
export const ARKHE: Record<string, ('pneuma' | 'ousia')[]> = {
  Charlotte: ['pneuma'], Emilie: ['pneuma'], Freminet: ['pneuma'], Lyney: ['pneuma'], Neuvillette: ['pneuma'], TravelerHydro: ['pneuma'],
  Chevreuse: ['ousia'], Clorinde: ['ousia'], Escoffier: ['ousia'], Lynette: ['ousia'], Navia: ['ousia'], Sigewinne: ['ousia'], Wriothesley: ['ousia'],
  Furina: ['pneuma', 'ousia'],
}

const META = metaJson as Record<string, { moonsign?: boolean }>
const ELEMENT: Record<string, string> = Object.fromEntries((indexJson as { key: string; element: string }[]).map((c) => [c.key, c.element]))

export interface CharTag { id: TagId; icon: string; name: L10n; gloss: string }

/** the tags of one character, each with its icon (the Vision of the character's element where the game has one) */
export function charTags(key: string): CharTag[] {
  const el = cap(ELEMENT[key] ?? 'anemo')
  const out: CharTag[] = []
  if (META[key]?.moonsign) {
    const lunar = LUNAR[key] ?? []
    const via = lunar.map((id) => glossTerm(id)?.name).filter(Boolean) as L10n[]
    out.push({
      id: 'moonsign', icon: tagIcon(lunar.length ? 'Moon_Full' : 'Moon_Hollow'), gloss: 'moonsign',
      // the reaction it turns Lunar after the name (Columbina turns all three)
      name: via.length > 1 ? { en: `${TAGS.moonsign.name.en} · all Lunar reactions`, ru: `${TAGS.moonsign.name.ru} · все Лунные реакции` }
        : via.length ? { en: `${TAGS.moonsign.name.en} · ${via[0].en}`, ru: `${TAGS.moonsign.name.ru} · ${via[0].ru}` } : TAGS.moonsign.name,
    })
  }
  if (STELLAR.includes(key)) out.push({ id: 'stellar', icon: tagIcon(key.startsWith('Traveler') ? 'Emblem_Snezhnaya_White' : vision('Stellar', el)), gloss: TAGS.stellar.gloss, name: TAGS.stellar.name })
  if (NIGHTSOUL.includes(key)) out.push({ id: 'nightsoul', icon: tagIcon(vision('Natlan', el)), gloss: TAGS.nightsoul.gloss, name: TAGS.nightsoul.name })
  if (HEXEREI.has(key)) out.push({ id: 'hexerei', icon: tagIcon('Icon_Hexerei'), gloss: TAGS.hexerei.gloss, name: TAGS.hexerei.name })
  for (const a of ARKHE[key] ?? []) out.push({ id: a, icon: tagIcon(vision(cap(a) as 'Pneuma' | 'Ousia', el)), gloss: TAGS[a].gloss, name: TAGS[a].name })
  return out
}

export const hasTag = (key: string, id: TagId) => charTags(key).some((t) => t.id === id)
