// gcsim's error messages (its parser and its action checks) in plain words, en/ru; anything else stays as gcsim wrote it.
import type { Lang } from '../engine/types'
import gcsimActions from '../../data/gcsimActions.json'

const RULES: { re: RegExp; en: (m: RegExpMatchArray) => string; ru: (m: RegExpMatchArray) => string }[] = [
  { re: /expecting actions for character (\w+), got (\S+)/, en: (m) => `${m[1]} has no action “${m[2]}” (skill, burst, attack, charge, high_plunge, low_plunge, aim, dash, jump, walk, swap)`, ru: (m) => `У ${m[1]} нет действия «${m[2]}» (skill, burst, attack, charge, high_plunge, low_plunge, aim, dash, jump, walk, swap)` },
  { re: /expecting ; at end of char action statement/, en: () => 'A script line is missing its “;” or has extra text after an action', ru: () => 'В строке скрипта не хватает «;» или после действия лишний текст' },
  { re: /active char (\w+) not found in team|character (\w+) not found/, en: (m) => `${m[1] ?? m[2]} is not in the team`, ru: (m) => `Персонажа ${m[1] ?? m[2]} нет в отряде` },
  { re: /key (\w+) is invalid for action (\w+)/, en: (m) => `“${m[1]}” is not a parameter of ${m[2]}`, ru: (m) => `«${m[1]}» — не параметр действия ${m[2]}` },
  { re: /(\w+): action (\w+) not implemented/, en: (m) => `gcsim has no ${ACT_EN[m[2]] ?? m[2]} for ${m[1]}${m[2] === 'charge' && isBow(m[1]) ? ' (a bow’s Charged Attack is “aim”)' : ''}`, ru: (m) => `В gcsim у ${m[1]} нет действия «${ACT_RU[m[2]] ?? m[2]}»${m[2] === 'charge' && isBow(m[1]) ? ' (заряженная атака лучника — «прицел», aim)' : ''}` },
  { re: /(high|low)_plunge can only be used while airborne|only plunge after using jump|plunge should be preceded|plunge can only be used after/, en: () => 'A Plunging Attack needs the character in the air first: a jump under Xianyun’s Burst, or the character’s own way up (Xiao’s jump in his Burst, Kazuha’s or Venti’s Skill)', ru: () => 'Для атаки в падении персонаж должен быть в воздухе: прыжок под взрывом стихии Сянь Юнь или собственный подъём (прыжок Сяо во взрыве, навык Кадзухи или Венти)' },
  { re: /(\w+)?:? ?(?:charge|aim) called when not in (melee|ranged) stance/, en: (m) => `Tartaglia: this attack needs the ${m[2]} stance (the Skill switches it)`, ru: (m) => `Тарталья: для этой атаки нужна стойка ${m[2] === 'melee' ? 'ближнего' : 'дальнего'} боя (переключается навыком)` },
  { re: /could not execute (\S+); action not ready/, en: (m) => `“${m[1]}” was not ready (cooldown or Energy)`, ru: (m) => `Действие «${m[1]}» не было готово (откат или энергия)` },
  { re: /(\w+): need to use attack right before charge/, en: (m) => `${m[1]}: a Normal Attack must come right before the Charged Attack`, ru: (m) => `${m[1]}: перед заряженной атакой нужна обычная атака` },
  { re: /invalid (weapon|set|character|char) (?:name )?`?([\w-]+)`?/i, en: (m) => `gcsim does not know the ${m[1]} “${m[2]}”`, ru: (m) => `gcsim не знает ${/weapon/i.test(m[1]) ? 'оружие' : /set/i.test(m[1]) ? 'сет' : 'персонажа'} «${m[2]}»` },
]

const AIMS = new Set(Object.entries((gcsimActions as unknown as { chars: Record<string, { aim: number }> }).chars).filter(([, c]) => c.aim).map(([k]) => k.toLowerCase()))
const isBow = (gcsimKey: string) => AIMS.has(gcsimKey.toLowerCase())
const ACT_EN: Record<string, string> = { charge: 'Charged Attack', aimed: 'aimed shot', high_plunge: 'high Plunging Attack', low_plunge: 'low Plunging Attack', attack: 'Normal Attack', skill: 'Skill', burst: 'Burst' }
const ACT_RU: Record<string, string> = { charge: 'заряженная атака', aimed: 'прицельный выстрел', high_plunge: 'атака в падении с высоты', low_plunge: 'низкая атака в падении', attack: 'обычная атака', skill: 'навык', burst: 'взрыв стихии' }

export function gcsimErrorText(msg: string, lang: Lang): string {
  for (const r of RULES) { const m = msg.match(r.re); if (m) return r[lang](m) }
  return msg
}
