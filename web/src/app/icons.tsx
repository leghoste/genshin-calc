// Game icons: vendored WebP files under public/img (built by tools/build-assets.py) and inline SVG glyphs.
import type { CSSProperties } from 'react'
import { ICON_FAINT, ICON_PATHS } from './iconPaths'

const BASE = `${import.meta.env.BASE_URL}img/`
/** Lumine ('F') or Aether ('M'): which Traveler the portraits show, kept for the whole site. In Russian the Traveler's
 * name and the words about them follow it too (travelerRu, byLook). */
export type TravelerLook = 'F' | 'M'
let traveler: TravelerLook = (typeof localStorage !== 'undefined' && localStorage.getItem('traveler') === 'M') ? 'M' : 'F'
export const travelerLook = () => traveler
export function setTravelerLook(g: TravelerLook) {
  traveler = g
  localStorage.setItem('traveler', g)
  // every portrait on the page is drawn anew (main.tsx listens)
  window.dispatchEvent(new Event('traveler-look'))
}
/** the Traveler's Russian name for the look (Max, 2026-12-02): «Путешественница» for Lumine, «Путешественник» for Aether */
export const travelerRu = () => (traveler === 'F' ? 'Путешественница' : 'Путешественник')
/** text with both forms of a word about the Traveler, {F#she}{M#he} (the game's markup, either order; the glossary's
 * Russian texts use it too): the form for the chosen look */
export const byLook = (s: string) => s
  .replace(/\{F#([^}]*)\}\{M#([^}]*)\}/g, (_, f, m) => (traveler === 'F' ? f : m))
  .replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g, (_, m, f) => (traveler === 'F' ? f : m))
/** the Traveler's portraits come in both looks, and the Cryo Traveler wears their own outfit */
const portraitKey = (key: string) => (key.startsWith('Traveler') && !/^Traveler[FM]/.test(key) ? `Traveler${traveler}${key === 'TravelerCryo' ? 'Cryo' : ''}` : key)

export const imgUrl = (kind: 'c' | 'cl' | 's' | 'n' | 't' | 'w' | 'wl' | 'a' | 'al' | 'ui', key: string) => `${BASE}${kind}/${kind === 'c' || kind === 'cl' || kind === 's' ? portraitKey(key) : key}.webp`

/** element or stat glyph, coloured by `currentColor` */
export function Glyph({ name, size = 16, className, title }: { name: string; size?: number; className?: string; title?: string }) {
  const d = ICON_PATHS[name]
  if (!d) return null
  return (
    <svg className={`glyph ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      {ICON_FAINT[name] && <path d={ICON_FAINT[name]} opacity=".5" />}
      <path d={d} />
    </svg>
  )
}

export const ElementIcon = ({ element, size = 18, title }: { element: string; size?: number; title?: string }) =>
  <Glyph name={element} size={size} className={`ele-ink ele-${element}`} title={title} />

const GAME_ELE: Record<string, string> = { pyro: 'Fire', hydro: 'Water', anemo: 'Wind', electro: 'Electric', dendro: 'Grass', cryo: 'Ice', geo: 'Rock' }
/** the game's own coloured element icon (the aura icon over an enemy's HP bar); a glyph for Physical */
export function GameElement({ element, size = 20, title }: { element: string; size?: number; title?: string }) {
  const n = GAME_ELE[element]
  if (!n) return <ElementIcon element={element} size={size} title={title} />
  return <img className="game-ele" src={imgUrl('ui', `Element_${n}`)} alt={title ?? ''} title={title} width={size} height={size} draggable={false} />
}

const ELE_SHORT: Record<string, string> = { pyro: 'Fire', hydro: 'Water', anemo: 'Wind', electro: 'Elect', dendro: 'Grass', cryo: 'Ice', geo: 'Rock' }
/** the game's status icon that fits a buff, read from its text: ATK up, CRIT, DEF, element DMG, RES, healing; a sparkle otherwise */
export function statusIconFor(label: string, element?: string): string {
  const l = label.toLowerCase()
  const ele = Object.keys(ELE_SHORT).find((e) => l.includes(e) || l.includes({ pyro: 'пиро', hydro: 'гидро', anemo: 'анемо', electro: 'электро', dendro: 'дендро', cryo: 'крио', geo: 'гео' }[e]!)) ?? element
  if (/res|сопротивл/.test(l) && ele && ELE_SHORT[ele]) return `Item_Def_Resistance_${ELE_SHORT[ele]}`
  if (/crit|крит/.test(l)) return 'Item_Atk_CritRate'
  if (/atk|атак/.test(l)) return 'Item_Atk_Add'
  if (/def|защит/.test(l)) return 'Item_Def_Add'
  if (/heal|лечен/.test(l)) return 'Item_Recovery_HpAdd'
  if (/dmg|урон/.test(l) && ele && ELE_SHORT[ele]) return `Item_Atk_ElementHurt_${ELE_SHORT[ele]}`
  return 'Item_SpecialEffect'
}
export const StatusIcon = ({ name, size = 22 }: { name: string; size?: number }) =>
  <img className="status-icon" src={imgUrl('ui', name)} alt="" width={size} height={size} draggable={false} />

const STAT_GLYPH: Record<string, string> = {
  hp: 'hp', hp_: 'hp', atk: 'atk', atk_: 'atk', def: 'def', def_: 'def', eleMas: 'eleMas', enerRech_: 'enerRech',
  critRate_: 'critRate', critDMG_: 'critDmg', heal_: 'healingBonus',
  pyro_dmg_: 'pyro', hydro_dmg_: 'hydro', electro_dmg_: 'electro', cryo_dmg_: 'cryo', anemo_dmg_: 'anemo', geo_dmg_: 'geo', dendro_dmg_: 'dendro', physical_dmg_: 'physical',
}
export function StatIcon({ stat, size = 15 }: { stat: string; size?: number }) {
  const g = STAT_GLYPH[stat]
  if (!g) return null
  const ele = stat.endsWith('_dmg_') ? stat.slice(0, -5) : null
  return <Glyph name={g} size={size} className={ele ? `ele-ink ele-${ele}` : 'stat-glyph'} />
}

/** square item tile on a rarity gradient: a character face, a weapon */
export function Tile({ src, rarity, size = 48, className, alt = '' }: { src: string; rarity: number; size?: number; className?: string; alt?: string }) {
  return (
    <span className={`tile r${rarity} ${className ?? ''}`} style={{ width: size, height: size }}>
      <img src={src} alt={alt} loading="lazy" decoding="async" draggable={false} />
    </span>
  )
}

const strip = (kind: 't' | 'a' | 'al', key: string, index: number, cells: number, size: number): CSSProperties => ({
  width: size, height: size, backgroundImage: `url(${imgUrl(kind, key)})`, backgroundSize: `${cells * size}px ${size}px`, backgroundPosition: `${-index * size}px 0`,
})

export const TALENT_CELLS = ['skill', 'burst', 'passive1', 'passive2', 'passive3', 'constellation1', 'constellation2', 'constellation3', 'constellation4', 'constellation5', 'constellation6'] as const
export type TalentCell = (typeof TALENT_CELLS)[number]
/** a talent, passive or constellation icon in the game's dark round badge; `auto` shows the weapon type */
export function TalentIcon({ char, cell, weaponType, size = 28, element }: { char: string; cell: TalentCell | 'auto'; weaponType?: string; size?: number; element?: string }) {
  const inner = Math.round(size * 0.82)
  return (
    <span className={`talent-badge ${element ? `ele-${element}` : ''}`} style={{ width: size, height: size }}>
      {cell === 'auto'
        ? <img src={imgUrl('ui', weaponType ?? 'sword')} alt="" width={inner} height={inner} loading="lazy" />
        : <span style={strip('t', char, TALENT_CELLS.indexOf(cell), TALENT_CELLS.length, inner)} />}
    </span>
  )
}

export const SLOT_CELLS = ['flower', 'plume', 'sands', 'goblet', 'circlet'] as const
/** an artifact piece; above 72 px it comes from the 160 px strips (img/al) */
export function ArtifactIcon({ set, slot = 'flower', size = 40 }: { set: string; slot?: (typeof SLOT_CELLS)[number]; size?: number }) {
  return <span className="art-icon" style={strip(size > 72 ? 'al' : 'a', set, SLOT_CELLS.indexOf(slot), SLOT_CELLS.length, size)} />
}

/** the game's neutral slot pictogram (the inventory filter's white silhouette), coloured by `currentColor` */
export function SlotIcon({ slot, size = 24 }: { slot: (typeof SLOT_CELLS)[number]; size?: number }) {
  const url = `url(${imgUrl('ui', `Slot_${slot}`)})`
  return <span className="slot-icon" aria-hidden style={{ width: size, height: size, WebkitMaskImage: url, maskImage: url }} />
}

/** better / worse marker, the way the game compares equipment: green up, red down */
export function Delta({ value, digits = 1 }: { value: number; digits?: number }) {
  const flat = Math.abs(value) < 0.5 * 10 ** -digits
  const cls = flat ? 'flat' : value > 0 ? 'up' : 'down'
  return (
    <span className={`delta ${cls}`}>
      {!flat && (
        <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
          <path d={value > 0 ? 'M6 1 L11 7 H8 V11 H4 V7 H1 Z' : 'M6 11 L11 5 H8 V1 H4 V5 H1 Z'} fill="currentColor" />
        </svg>
      )}
      {flat ? '=' : `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(digits)}%`}
    </span>
  )
}
