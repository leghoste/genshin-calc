// gcsim's error messages (its parser and its action checks) in plain words, en/ru; anything else stays as gcsim wrote it.
import type { Lang } from '../engine/types'

const RULES: { re: RegExp; en: (m: RegExpMatchArray) => string; ru: (m: RegExpMatchArray) => string }[] = [
  { re: /expecting actions for character (\w+), got (\S+)/, en: (m) => `${m[1]} has no action “${m[2]}” (skill, burst, attack, charge, high_plunge, low_plunge, aim, dash, jump, walk, swap)`, ru: (m) => `У ${m[1]} нет действия «${m[2]}» (skill, burst, attack, charge, high_plunge, low_plunge, aim, dash, jump, walk, swap)` },
  { re: /expecting ; at end of char action statement/, en: () => 'A script line is missing its “;” or has extra text after an action', ru: () => 'В строке скрипта не хватает «;» или после действия лишний текст' },
  { re: /active char (\w+) not found in team|character (\w+) not found/, en: (m) => `${m[1] ?? m[2]} is not in the team`, ru: (m) => `Персонажа ${m[1] ?? m[2]} нет в отряде` },
  { re: /key (\w+) is invalid for action (\w+)/, en: (m) => `“${m[1]}” is not a parameter of ${m[2]}`, ru: (m) => `«${m[1]}» — не параметр действия ${m[2]}` },
  { re: /(\w+): need to use attack right before charge/, en: (m) => `${m[1]}: a Normal Attack must come right before the Charged Attack`, ru: (m) => `${m[1]}: перед заряженной атакой нужна обычная атака` },
  { re: /invalid (weapon|set|character|char) (?:name )?`?([\w-]+)`?/i, en: (m) => `gcsim does not know the ${m[1]} “${m[2]}”`, ru: (m) => `gcsim не знает ${/weapon/i.test(m[1]) ? 'оружие' : /set/i.test(m[1]) ? 'сет' : 'персонажа'} «${m[2]}»` },
]

export function gcsimErrorText(msg: string, lang: Lang): string {
  for (const r of RULES) { const m = msg.match(r.re); if (m) return r[lang](m) }
  return msg
}
