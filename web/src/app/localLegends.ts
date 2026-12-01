// Local Legends (data/localLegends.json, built by tools/enemies/local_legends.py): the named, stronger foes of the open
// world. They are not in the in-game archive, so their numbers come from one source, the Fandom wiki (its tables are
// read the same way as for the archive enemies, checked on 33 base enemies). Same stat model as the gallery:
// statsAt(block, level) from ./enemyGallery works on a stat block.
import data from '../data/localLegends.json'
import type { Element, Lang } from '../core/engine/types'
import type { EnemyState, Res } from './enemyGallery'

type L10n = Record<Lang, string>

export interface LegendStats {
  /** the wiki table: 'Local Legend', or one per form / member ('Local Legend (Cryo)', '"Ironclaw"') */
  label: L10n
  /** base value and curve name (a key of enemyGallery's curves) */
  hp: [number, string]
  atk: [number, string]
  def: number
  /** RES in the first state */
  res: Record<Element, number | 'immune'>
  /** RES by state where it changes in combat (shielded, paralyzed, during a skill...) */
  states?: (Omit<EnemyState, 'res'> & { res: Res })[]
  note?: { en: string; ru: string | null }
}

export interface LocalLegend {
  key: string
  name: L10n
  /** false: the Russian name is a transliteration (no achievement or wiki source for it) */
  ruChecked?: false
  /** the epithet after the name ('Ladler of Broth'); no Russian yet */
  title?: { en: string; ru: string | null }
  /** the two names of a pair fought together */
  members?: string[]
  region: L10n
  /** gallery key of the regular enemy it is a version of (its portrait and its archive card) */
  base?: string
  /** the Fandom wiki page with its stats */
  wiki: string
  /** portrait paths under img/: 128 px tile and 256 px card (the base enemy's, or ll-<key> from the wiki's image) */
  img: string
  imgLarge: string
  /** null: the wiki has no Local Legend stats for it yet */
  stats?: LegendStats[]
  /** namecard behind its card (img/n/<card>.webp) and why */
  theme: [string, string]
  /** its numbers come from the wiki alone (no game data to check them against) */
  singleSource?: boolean
}

const D = data as unknown as { note: string; legends: LocalLegend[] }
export const LOCAL_LEGENDS = D.legends
export const localLegend = (key?: string) => (key ? LOCAL_LEGENDS.find((l) => l.key === key) : undefined)
