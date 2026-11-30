// The Enemies section's data (data/enemyGallery.json, built by tools/enemies/build_gallery.py): every combat entry of
// the in-game Living Beings archive with its variants' HP / ATK / DEF and level curves, RES per element, RES by state
// (shields, stuns, phases, Abyss variants: from the wiki), immunities, elemental shields and ability tags, en + ru.
// Descriptions and tips are in a separate file, loaded on demand (loadEnemyText).
import data from '../data/enemyGallery.json'
import type { Element, Enemy, Lang } from '../core/engine/types'

export type Res = Record<Element, number | 'immune'>
type L10n = Record<Lang, string>

export interface EnemyVariant {
  /** the game's monster ids that share these numbers */
  ids: number[]
  boss: boolean
  /** base value and curve name (a key of `curves`) */
  hp: [number, string]
  atk?: [number, string]
  def?: number
  /** RES as the game data hold it (one set; `states` has what changes in combat) */
  res: Record<Element, number>
  /** gcsim's key for this variant, for 'test my team on it' */
  gcsim: string | null
  /** event-only numbers */
  event?: boolean
}

export interface EnemyState {
  state: L10n
  res: Res
  /** the wiki table it comes from where a page has several (Phase 2, Local Legend, Stygian Onslaught...) */
  table?: L10n
  /** this row equals the game data's numbers */
  data?: true
}

export interface GalleryEnemy {
  id: number
  key: string
  /** portrait paths under img/: 128 px tile and 256 px card */
  img: string
  imgLarge: string
  icon: string
  /** archive section: BOSS ELEMENTAL HILICHURL ABYSS FATUI AUTOMATRON HUMAN BEAST, and its in-game name */
  family: string
  familyName: L10n
  /** wiki class: common, elite, boss (normal boss), weekly, quest, special */
  tier?: 'common' | 'elite' | 'boss' | 'weekly' | 'quest' | 'special'
  group?: string
  name: L10n
  title?: L10n
  specialName?: L10n
  /** game version it came out in ('6.3' for Luna IV) */
  since?: string
  variants: EnemyVariant[]
  /** index of the variant shown by default: the archive entry's own (open-world) one, which the calculator's picker (data/enemies.json) uses */
  primary: number
  immune?: Element[]
  states?: EnemyState[]
  shields?: { element: string; gauge: number | null; name?: string }[]
  abilities?: L10n[]
  wikiNotes?: L10n[]
  /** the Fandom wiki page */
  wiki?: string
  checks: { gcsim: boolean; wiki: boolean }
  /** where the wiki and the game data disagree (the game data are what is shown) */
  notes?: string[]
}

const D = data as unknown as { notes: Record<string, L10n>; abilityInfo: Record<string, L10n & { wiki?: string }>; curves: Record<string, number[]>; enemies: GalleryEnemy[] }
export const GALLERY = D.enemies
export const GALLERY_NOTES = D.notes
/** what an ability tag means, by its English name (abilities[i].en), with the wiki page it comes from: for a tooltip on the chip */
export const ABILITY_INFO = D.abilityInfo
export const galleryEnemy = (key?: string) => (key ? GALLERY.find((e) => e.key === key) : undefined)

const at = (curve: string, level: number) => {
  const c = D.curves[curve]
  return c ? c[Math.min(Math.max(Math.round(level), 1), c.length) - 1] : 1
}

/** open-world HP, ATK and DEF of a variant at a level (1..200) */
export function statsAt(v: Pick<EnemyVariant, 'hp' | 'atk' | 'def'>, level: number) {
  return {
    hp: v.hp[0] * at(v.hp[1], level),
    atk: v.atk ? v.atk[0] * at(v.atk[1], level) : undefined,
    def: v.def !== undefined ? v.def * at('def', level) : undefined,
  }
}

/** the calculator's Enemy for a variant, with the game data's RES; immune elements (the entry's own, or 'immune' in
 *  the variant's RES) go to Enemy.immune, where they deal no damage. */
export function asTarget(base: Enemy, e: GalleryEnemy, variant = e.primary): Enemy {
  const v = e.variants[variant]
  const imm = new Set<string>([...(e.immune ?? []), ...Object.entries(v.res as Record<string, unknown>).filter(([, x]) => x === 'immune').map(([k]) => k)])
  const res: Record<string, number> = Object.fromEntries(Object.entries(v.res).filter(([, x]) => typeof x === 'number')) as Record<string, number>
  const vals = Object.values(res)
  const common = [...vals].sort((a, b) => vals.filter((x) => x === b).length - vals.filter((x) => x === a).length)[0]
  const resBy = Object.fromEntries(Object.entries(res).filter(([, x]) => x !== common)) as Partial<Record<Element, number>>
  // kind is the picker's key (team.enemy.kind, data/enemies.json), which is the gallery key, not the variant's gcsim key:
  // 48 entries have no gcsim key on their default variant and would drop out of the picker
  return { ...base, kind: e.key, res: common, resBy: Object.keys(resBy).length ? resBy : undefined, immune: imm.size ? ([...imm] as Element[]) : undefined }
}

export interface EnemyText { description: L10n; tips?: Record<Lang, string[] | null> }
let text: Promise<Record<string, EnemyText>> | undefined
/** descriptions and in-game tips (660 KB, its own chunk) */
export const loadEnemyText = () => (text ??= import('../data/enemyGallery.text.json').then((m) => m.default as unknown as Record<string, EnemyText>))
