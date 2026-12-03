// The personal library "Allogenes" (spec-stats-library §3): the player's characters, weapons, artifacts and builds,
// stored on this device. Fields follow GOOD (keys, substat percentages in percent as in the file) so an import and an
// export lose nothing; the engine's fractions are made in one place (build.ts).

export type Slot = 'flower' | 'plume' | 'sands' | 'goblet' | 'circlet'
export const SLOTS: Slot[] = ['flower', 'plume', 'sands', 'goblet', 'circlet']
export type Src = 'manual' | 'good' | 'enka' | 'paimon'

interface Item {
  id: string
  src: Src
  updatedAt: number
  /** not in the last import (time); kept until the player removes it */
  gone?: number
}

export interface LibChar extends Item {
  /** GOOD key: one "Traveler", whose element is `element` */
  key: string
  level: number
  ascension: number
  constellation: number
  talent: { auto: number; skill: number; burst: number }
  element?: string
}

export interface LibWeapon extends Item {
  key: string
  level: number
  ascension: number
  refinement: number
  lock?: boolean
  /** the player's tags (ArtTag ids; one tag list for artifacts, weapons and builds) */
  tags?: string[]
}

export interface LibArt extends Item {
  setKey: string
  slotKey: Slot
  rarity: number
  level: number
  mainStatKey: string
  /** GOOD units: percentages in percent (CRIT Rate 3.9) */
  substats: { key: string; value: number }[]
  lock?: boolean
  /** the player's own name for it (Allogenes, «My artifacts») */
  name?: string
  /** the player's tags (ArtTag ids) */
  tags?: string[]
}

/** a tag the player made for artifacts, weapons and builds: a name and a colour (kept in the meta record "artTags", app/artTags.ts) */
export interface ArtTag {
  id: string
  name: string
  color: string
}

export interface Build {
  id: string
  name: string
  charId: string
  /** this site's character key (the Traveler with an element: TravelerAnemo...) */
  charKey: string
  weaponId?: string
  arts: Partial<Record<Slot, string>>
  /** "As in the game": what the character wears, kept up to date by imports (one per character) */
  ingame?: boolean
  note?: string
  /** the player's tags (ArtTag ids) */
  tags?: string[]
  rev: number
  updatedAt: number
}

export interface Library {
  chars: LibChar[]
  weapons: LibWeapon[]
  arts: LibArt[]
  builds: Build[]
}

export const emptyLibrary = (): Library => ({ chars: [], weapons: [], arts: [], builds: [] })

export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)
