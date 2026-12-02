// Breakdowns of a simulated rotation for the results panel: by element, by attack type and by damage source.
// Read-only over the engine's result: each event is matched to its kit hit for the element and the move.
import { getCharacter, getKit } from '../core/engine/registry'
import type { RotationResult } from '../core/engine/rotation'
import type { Lang, MemberInput } from '../core/engine/types'

export type MoveKind = 'normal' | 'charged' | 'plunging' | 'skill' | 'burst' | 'other' | 'reaction'

export const MOVE_LABEL: Record<MoveKind, Record<Lang, string>> = {
  normal: { en: 'Normal Attacks', ru: 'Обычные атаки' }, charged: { en: 'Charged Attacks', ru: 'Заряженные атаки' },
  plunging: { en: 'Plunging Attacks', ru: 'Атаки в падении' }, skill: { en: 'Elemental Skill', ru: 'Элементальный навык' },
  burst: { en: 'Elemental Burst', ru: 'Взрыв стихии' }, other: { en: 'Other', ru: 'Прочее' }, reaction: { en: 'Reactions', ru: 'Реакции' },
}
export const MOVE_COLOR: Record<MoveKind, string> = {
  normal: '#8a8d99', charged: '#646b7e', plunging: '#3b4255', skill: '#2f98b5', burst: '#b5801a', other: '#b9a77f', reaction: '#8a55cf',
}
export const ELEMENT_LABEL: Record<string, Record<Lang, string>> = {
  pyro: { en: 'Pyro', ru: 'Пиро' }, hydro: { en: 'Hydro', ru: 'Гидро' }, electro: { en: 'Electro', ru: 'Электро' }, cryo: { en: 'Cryo', ru: 'Крио' },
  anemo: { en: 'Anemo', ru: 'Анемо' }, geo: { en: 'Geo', ru: 'Гео' }, dendro: { en: 'Dendro', ru: 'Дендро' }, physical: { en: 'Physical', ru: 'Физический' },
}

/** element a reaction's damage is dealt in */
const REACTION_ELEMENT: Record<string, string> = {
  lunarcrystallize: 'geo', lunarcharged: 'electro', lunarbloom: 'dendro', stellarswirl: 'anemo', stellardetonation: 'cryo',
  overloaded: 'pyro', shattered: 'physical', electrocharged: 'electro', superconduct: 'cryo', swirl: 'anemo', burning: 'pyro',
  bloom: 'dendro', burgeon: 'dendro', hyperbloom: 'dendro',
}

const REACTION_LABEL: Record<string, Record<Lang, string>> = {
  lunarcrystallize: { en: 'Lunar-Crystallize', ru: 'Лунный кристалл' }, stellarswirl: { en: 'Stellar Swirl', ru: 'Звёздное рассеивание' }, stellardetonation: { en: 'Stellar Swirl Detonation', ru: 'Детонация звёздного рассеивания' }, lunarcharged: { en: 'Lunar-Charged', ru: 'Лунный заряд' },
  lunarbloom: { en: 'Lunar-Bloom', ru: 'Лунная бутонизация' }, overloaded: { en: 'Overloaded', ru: 'Перегрузка' }, shattered: { en: 'Shattered', ru: 'Разбит' },
  electrocharged: { en: 'Electro-Charged', ru: 'Заряжен' }, superconduct: { en: 'Superconduct', ru: 'Сверхпроводник' }, swirl: { en: 'Swirl', ru: 'Рассеивание' },
  burning: { en: 'Burning', ru: 'Горение' }, bloom: { en: 'Bloom', ru: 'Бутонизация' }, burgeon: { en: 'Burgeon', ru: 'Цветение' }, hyperbloom: { en: 'Hyperbloom', ru: 'Вегетация' },
}

export interface Part { key: string; dmg: number }
export interface Source { member: number; id: string; label: string; dmg: number; count: number; element: string; move: MoveKind }
export interface Breakdown { byElement: Part[]; byMove: Part[]; sources: Source[] }

export function breakdown(sim: RotationResult, members: MemberInput[], lang: Lang): Breakdown {
  const ele = new Map<string, number>()
  const move = new Map<string, number>()
  const src = new Map<string, Source>()
  for (const e of sim.events) {
    if (!(e.dmg > 0)) continue
    const m = members[e.member]
    const hit = m ? getKit(m.key)?.hits.find((h) => h.id === e.id) : undefined
    const isReaction = !hit && e.id in REACTION_ELEMENT
    const element = hit?.element ?? REACTION_ELEMENT[e.id] ?? (m ? getCharacter(m.key).element : 'physical')
    // lunar hits of a kit ("direct" Lunar damage) are still the talent that made them
    const mv: MoveKind = isReaction ? 'reaction' : hit?.move ?? 'other'
    ele.set(element, (ele.get(element) ?? 0) + e.dmg)
    move.set(mv, (move.get(mv) ?? 0) + e.dmg)
    const k = `${e.member}|${e.id}`
    const s = src.get(k)
    if (s) { s.dmg += e.dmg; s.count += 1 } else src.set(k, { member: e.member, id: e.id, label: isReaction ? REACTION_LABEL[e.id]?.[lang] ?? e.label : e.label, dmg: e.dmg, count: 1, element, move: mv })
  }
  const sorted = (m: Map<string, number>) => [...m].map(([key, dmg]) => ({ key, dmg })).sort((a, b) => b.dmg - a.dmg)
  return { byElement: sorted(ele), byMove: sorted(move), sources: [...src.values()].sort((a, b) => b.dmg - a.dmg) }
}
