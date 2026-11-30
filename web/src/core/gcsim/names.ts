// Readable names for gcsim's status and modifier keys ("xingqiu-a4", "nob-4pc", "athousandblazingsuns-buff"):
// the character, weapon or set it belongs to, then the rest of the key in words.
import framesData from '../../data/frames.json'
import weaponsJson from '../../data/weapons.json'
import setsJson from '../../data/artifactSets.json'
import { getCharacter } from '../engine/registry'
import type { Lang } from '../engine/types'

type Named = Record<string, { name: Record<Lang, string> }>
const CHAR = new Map<string, string>()
for (const [k, v] of Object.entries((framesData as unknown as { chars: Record<string, { gcsim: string; approximate?: unknown }> }).chars)) if (!v.approximate) CHAR.set(v.gcsim, k)
// gcsim's short names
const ALIAS: Record<string, string> = { raiden: 'RaidenShogun', kazuha: 'KaedeharaKazuha', ayaka: 'KamisatoAyaka', ayato: 'KamisatoAyato', kokomi: 'SangonomiyaKokomi', itto: 'AratakiItto', heizou: 'ShikanoinHeizou', sara: 'KujouSara', kuki: 'KukiShinobu', yae: 'YaeMiko', childe: 'Tartaglia', mizuki: 'YumemizukiMizuki' }
const ITEM = new Map<string, Record<Lang, string>>()
for (const [k, v] of Object.entries(weaponsJson as unknown as Named)) ITEM.set(k.toLowerCase(), v.name)
for (const [k, v] of Object.entries(setsJson as unknown as Named)) ITEM.set(k.toLowerCase(), v.name)
// gcsim's set abbreviations
const SET_ALIAS: Record<string, string> = { nob: 'noblesseoblige', vv: 'viridescentvenerer', troupe: 'goldentroupe', mh: 'marechausseehunter', emblem: 'emblemofseveredfate', cw: 'crimsonwitchofflames', tom: 'tenacityofthemillelith', totm: 'tenacityofthemillelith', hod: 'heartofdepth', sr: 'shimenawasreminiscence', scroll: 'scrolloftheheroofcindercity', obsidiancodex: 'obsidiancodex', freedom: 'freedomsworn', millennial: 'freedomsworn', eternalflow: 'tomeoftheeternalflow' }

const WORDS: Record<string, Record<Lang, string>> = {
  burst: { en: 'Q', ru: 'Q' }, skill: { en: 'E', ru: 'E' }, e: { en: 'E', ru: 'E' }, q: { en: 'Q', ru: 'Q' },
  field: { en: 'field', ru: 'поле' }, buff: { en: 'buff', ru: 'бафф' }, shred: { en: 'shred', ru: 'снижение сопр.' },
  res: { en: 'RES', ru: 'сопр.' }, damage: { en: 'DMG', ru: 'урон' }, 'atk%': { en: 'ATK%', ru: 'сила атаки %' }, 'hp%': { en: 'HP%', ru: 'HP %' }, team: { en: 'team', ru: 'отряд' }, dmg: { en: 'DMG', ru: 'урон' }, hp: { en: 'HP', ru: 'HP' },
  atk: { en: 'ATK', ru: 'сила атаки' }, nightsoul: { en: 'Nightsoul', ru: 'Ночной дух' }, stack: { en: 'stack', ru: 'стак' },
  pyro: { en: 'Pyro', ru: 'Пиро' }, hydro: { en: 'Hydro', ru: 'Гидро' }, cryo: { en: 'Cryo', ru: 'Крио' }, electro: { en: 'Electro', ru: 'Электро' },
  anemo: { en: 'Anemo', ru: 'Анемо' }, geo: { en: 'Geo', ru: 'Гео' }, dendro: { en: 'Dendro', ru: 'Дендро' },
}

export function statusName(key: string, lang: Lang): string {
  const k = key.replace(/^gcsim:/, '')
  if (/^(pyro|hydro|cryo|electro|anemo|geo|dendro)-res/.test(k)) return lang === 'ru' ? `Резонанс: ${WORDS[k.split('-')[0]].ru}` : `${WORDS[k.split('-')[0]].en} Resonance`
  const vv = k.match(/^vv(pyro|hydro|cryo|electro)$/)
  if (vv) return lang === 'ru' ? `Изумрудная тень: −сопр. ${WORDS[vv[1]].ru}` : `Viridescent Venerer: ${WORDS[vv[1]].en} RES shred`
  const parts = k.split(/[-_ ]+/).filter(Boolean)
  const head = parts[0].toLowerCase()
  const charKey = ALIAS[head] ?? CHAR.get(head)
  let who: string | undefined
  if (charKey) { try { who = getCharacter(charKey).name[lang] } catch { /* not ours */ } }
  const item = ITEM.get(SET_ALIAS[head] ?? head)
  const rest = parts.slice(1).map((p) => {
    const w = WORDS[p.toLowerCase()]
    if (w) return w[lang]
    const m = p.match(/^(a|c)(\d)$/i) ?? p.match(/^(\d)(pc)$/i)
    if (m) return m[2] === 'pc' || m[2]?.toLowerCase() === 'pc' ? (lang === 'ru' ? `${m[1]} шт.` : `${m[1]}pc`) : p.toUpperCase()
    return p
  }).join(' ')
  const name = who ?? item?.[lang]
  return name ? (rest ? `${name}: ${rest}` : name) : k
}
