// Mechanics an Atlas card adds to the game's own text: each with the sources it rests on (two independent ones, or a
// published test). Only what was checked; the list grows as more is.
export interface AtlasNote { en: string; ru: string; sources: { label: string; url?: string }[] }

const GCSIM = (path: string) => ({ label: 'gcsim', url: `https://github.com/genshinsim/gcsim/blob/cc504297b85e86172a4744a94ef55522bed2644f/${path}` })
const ASP = { label: 'genshin.aspirine.su', url: 'https://genshin.aspirine.su/' }
const TCL = { label: 'KQM Theorycrafting Library', url: 'https://library.keqingmains.com/' }

export const ATLAS_NOTES: Record<string, AtlasNote[]> = {
  'weapon:DarkIronSword': [{
    en: 'ATK +20/25/30/35/40% by refinement. Genshin Optimizer\'s data gives 50% at R5, which this site corrects.',
    ru: 'Атака +20/25/30/35/40% по пробуждениям. В данных Genshin Optimizer на R5 стоит 50%, сайт это исправляет.',
    sources: [GCSIM('internal/weapons/sword/darkironsword/darkironsword.go'), ASP],
  }],
  'weapon:PolarStar': [{
    en: 'Ashen Nightstar at 3 stacks gives 52.5% ATK at R4 (Genshin Optimizer\'s data has 52.8%).',
    ru: '«Пепельная звезда» на 3 стаках даёт 52,5% атаки на R4 (в данных Genshin Optimizer — 52,8%).',
    sources: [GCSIM('internal/weapons/bow/polarstar/polarstar.go'), ASP],
  }],
  'weapon:ScionOfTheBlazingSun': [{
    en: 'Sunfire Arrow: Physical DMG of 60/75/90/105/120% ATK, from a Charged Attack hit while the wielder is on the field, once every 10 s; the target then takes more Charged Attack DMG for 10 s.',
    ru: 'Стрела палящего солнца: физический урон 60/75/90/105/120% атаки от попадания заряженной атакой, пока владелец на поле, раз в 10 с; после неё цель 10 с получает больше урона от заряженных атак.',
    sources: [GCSIM('internal/weapons/bow/scionoftheblazingsun/scionoftheblazingsun.go'), ASP],
  }],
  'weapon:ThrillingTalesOfDragonSlayers': [{
    en: 'The buff goes to the character switched in and stays with them after they leave the field.',
    ru: 'Бафф получает вошедший персонаж, и он сохраняется, когда тот уходит с поля.',
    sources: [TCL, GCSIM('internal/weapons/catalyst/thrilling/thrilling.go')],
  }],
  'set:NoblesseOblige': [{
    en: 'The 4-piece ATK bonus does not stack: two wearers in a team give it once.',
    ru: 'Бонус атаки 4 предметов не складывается: два носителя в отряде дают его один раз.',
    sources: [{ label: 'game text' }, GCSIM('internal/artifacts/noblesse/noblesse.go')],
  }],
  'set:OceanHuedClam': [{
    en: 'Sea-Dyed Foam deals 90% of the healing it gathered (up to 30 000 HP) as damage reduced only by the enemy\'s Physical RES: no DEF, CRIT or DMG bonuses.',
    ru: 'Пена наносит 90% собранного лечения (до 30 000 HP) уроном, который снижает только физическое сопротивление врага: без защиты, крита и бонусов урона.',
    sources: [{ label: 'game text' }, GCSIM('internal/artifacts/oceanhuedclam/oceanhuedclam.go')],
  }],
  'char:Nahida': [{
    en: 'A1 (Compassion Illuminated) fixes its EM bonus when the Burst is cast.',
    ru: 'A1 («Просветлённое сострадание») фиксирует бонус мастерства в момент применения взрыва.',
    sources: [{ label: 'KQM TCL Evidence Vault', url: 'https://library.keqingmains.com/' }, GCSIM('internal/characters/nahida/burst.go')],
  }],
  'char:Chasca': [{
    en: 'Multitarget Fire taps use the Skill\'s own tap multiplier (36% ATK at level 1). gcsim b107b5d uses the Normal Attack multipliers here; this site follows the game.',
    ru: 'Выстрелы «Многоцелевого огня» используют множитель навыка (36% атаки на 1 уровне). gcsim b107b5d берёт здесь множители обычной атаки; сайт следует игре.',
    sources: [{ label: 'game text' }, { label: 'Genshin Optimizer' }, ASP],
  }],
  'char:Skirk': [{
    en: 'Her passive that raises Elemental Skill levels applies to the whole party; Genshin Optimizer applies it to her only.',
    ru: 'Её пассивка, повышающая уровень навыка, действует на весь отряд; Genshin Optimizer применяет её только к ней.',
    sources: [{ label: 'game text' }, GCSIM('internal/characters/skirk/skirk.go')],
  }],
}
