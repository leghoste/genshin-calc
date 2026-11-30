import type { Lang } from '../core/engine/types'

const S = {
  title: { en: 'Team damage calculator for Genshin Impact', ru: 'Калькулятор урона отряда Genshin Impact' },
  pickCharacter: { en: 'Pick a character', ru: 'Выбери персонажа' },
  emptySlot: { en: 'Add character', ru: 'Добавить' },
  search: { en: 'Search', ru: 'Поиск' },
  all: { en: 'All', ru: 'Все' },
  remove: { en: 'Remove', ru: 'Убрать' },
  lv: { en: 'Lv.', ru: 'Ур.' },
  byRot: { en: 'rotation', ru: 'ротация' },
  detail: { en: 'Details', ru: 'Подробно' },
  detailHint: { en: 'Open or close the hit lists and damage sources everywhere', ru: 'Раскрыть или свернуть списки ударов и источники урона везде' },
  showAll: { en: 'Click to read in full', ru: 'Нажми, чтобы прочитать целиком' },
  swap: { en: 'Change character', ru: 'Сменить персонажа' },
  shareOfTeam: { en: 'Share of team damage over the rotation', ru: 'Доля урона отряда за ротацию' },
  talentAuto: { en: 'Normal Attack level', ru: 'Уровень обычной атаки' },
  talentSkill: { en: 'Elemental Skill level', ru: 'Уровень элементального навыка' },
  talentBurst: { en: 'Elemental Burst level', ru: 'Уровень взрыва стихии' },
  sands: { en: 'Sands main stat', ru: 'Основной стат часов' },
  goblet: { en: 'Goblet main stat', ru: 'Основной стат кубка' },
  circlet: { en: 'Circlet main stat', ru: 'Основной стат короны' },
  byMember: { en: 'Damage by character', ru: 'Урон по персонажам' },
  charts: { en: 'Over the rotation', ru: 'По ходу ротации' },
  teamBuffs: { en: 'Team effects', ru: 'Эффекты отряда' },
  weaponType: { en: 'Weapon type', ru: 'Тип оружия' },
  nothingFound: { en: 'Nobody matches. Clear the search or the filters.', ru: 'Никого не нашлось. Сбрось поиск или фильтры.' },
  close: { en: 'Close', ru: 'Закрыть' },
  presets: { en: 'Team presets', ru: 'Готовые отряды' },
  loadPreset: { en: 'Load', ru: 'Загрузить' },
  level: { en: 'Level', ru: 'Уровень' },
  constellation: { en: 'Constellation', ru: 'Созвездие' },
  talents: { en: 'Talents', ru: 'Таланты' },
  weapon: { en: 'Weapon', ru: 'Оружие' },
  refinement: { en: 'Refinement', ru: 'Пробуждение' },
  artifacts: { en: 'Artifact set (4pc)', ru: 'Сет артефактов (4 шт.)' },
  noSet: { en: 'No set bonus', ru: 'Без бонуса сета' },
  recommended: { en: 'recommended', ru: 'рекомендуется' },
  slotSands: { en: 'Sands', ru: 'Часы' },
  slotGoblet: { en: 'Goblet', ru: 'Кубок' },
  slotCirclet: { en: 'Circlet', ru: 'Корона' },
  recsTitle: { en: 'KQM recommendations', ru: 'Рекомендации KQM' },
  recsGuide: { en: 'guide, updated {d}', ru: 'гайд, обновлён {d}' },
  recsWeapons: { en: 'Weapons', ru: 'Оружие' },
  recsSets: { en: '4-piece sets', ru: 'Сеты (4 шт.)' },
  recsMains: { en: 'Main stats', ru: 'Основные статы' },
  recsSubs: { en: 'Substats', ru: 'Сабстаты' },
  recsErUntil: { en: 'ER to {n}%', ru: 'ER до {n}%' },
  recsApply: { en: 'Use the KQM build', ru: 'Взять сборку KQM' },
  recsRank: { en: 'Compare with this engine', ru: 'Сравнить движком' },
  recsRanking: { en: 'Comparing…', ru: 'Считаю…' },
  recsRankNote: { en: 'Team damage per rotation with each weapon (R5 for 4★ and below, R1 for 5★), relative to the best', ru: 'Урон отряда за ротацию с каждым оружием (R5 для 4★ и ниже, R1 для 5★), относительно лучшего' },
  recsRankHits: { en: 'No rotation for this team: the sum of this character\'s hits, relative to the best', ru: 'У отряда нет ротации: сумма ударов персонажа, относительно лучшего' },
  recsNone: { en: 'No KQM guide for this character yet', ru: 'Гайда KQM для этого персонажа пока нет' },
  mains: { en: 'Main stats', ru: 'Основные статы' },
  subs: { en: 'Substat rolls (KQMS liquid)', ru: 'Роллы сабстатов (свободные KQMS)' },
  optimise: { en: 'Optimise substats', ru: 'Подобрать сабстаты' },
  optimising: { en: 'Optimising…', ru: 'Подбираю…' },
  buffs: { en: 'Buffs and conditions', ru: 'Баффы и условия' },
  setByRotation: { en: 'set by the rotation', ru: 'задаётся ротацией' },
  uptime: { en: 'Uptime over the rotation', ru: 'Аптайм за ротацию' },
  uptimeHint: { en: 'Share of the rotation this buff is up (it counts at that share)', ru: 'Доля ротации, когда бафф активен (учитывается в этой доле)' },
  uptimeDefault: { en: 'Default', ru: 'По умолчанию' },
  avgUptime: { en: 'average', ru: 'в среднем' },
  team: { en: 'Team', ru: 'Отряд' },
  perRotation: { en: 'damage per rotation', ru: 'урон за ротацию' },
  dps: { en: 'DPS', ru: 'DPS' },
  rotationLen: { en: 'rotation', ru: 'ротация' },
  sec: { en: 's', ru: 'с' },
  share: { en: 'Copy link', ru: 'Скопировать ссылку' },
  copied: { en: 'Link copied', ru: 'Ссылка скопирована' },
  compare: { en: 'Add to comparison', ru: 'Добавить в сравнение' },
  comparison: { en: 'Comparison', ru: 'Сравнение' },
  current: { en: 'Current', ru: 'Текущий' },
  vsFirst: { en: 'vs first', ru: 'к первому' },
  noPreset: {
    en: 'This team has no rotation yet, so damage is shown per hit. Press “Run gcsim” in the Rotation panel below: its run becomes this team’s rotation, with totals, breakdowns, chart and timeline.',
    ru: 'У этого отряда пока нет ротации, поэтому урон показан по ударам. Нажми «Запустить gcsim» в панели «Ротация» внизу: прогон станет ротацией отряда — с итогом, разбивками, графиком и таймлайном.',
  },
  unverifiedKit: {
    en: 'Ported from Genshin Optimizer only; not yet checked against a second source (gcsim does not have this character yet).',
    ru: 'Перенесено только из Genshin Optimizer; ещё не сверено со вторым источником (в gcsim этого персонажа пока нет).',
  },
  noKit: {
    en: 'Talent multipliers only: passives, constellations and special mechanics are not modelled yet.',
    ru: 'Только множители талантов: пассивки, созвездия и особые механики ещё не перенесены.',
  },
  chartDmg: { en: 'Cumulative damage', ru: 'Накопленный урон' },
  chartBase: { en: 'Cumulative base output (MV × stat)', ru: 'Накопленный базовый аутпут (MV × стат)' },
  chartDps: { en: 'Running DPS', ru: 'Скользящий DPS' },
  hits: { en: 'Hits (average incl. crit)', ru: 'Удары (среднее с учётом крита)' },
  stats: { en: 'Stats', ru: 'Статы' },
  enemy: { en: 'Enemy: Lv{lvl}, {res}% RES', ru: 'Враг: ур. {lvl}, сопротивление {res}%' },
  enemyHp: { en: 'Enemy HP', ru: 'HP врага' },
  enemyLevel: { en: 'Enemy level', ru: 'Уровень врага' },
  enemyRes: { en: 'Base RES', ru: 'Сопротивление' },
  enemyResHint: { en: 'The enemy’s base RES to every element (10% for most enemies); shreds from the team come on top', ru: 'Базовое сопротивление врага ко всем стихиям (у большинства врагов 10%); снижение от отряда считается поверх' },
  enemyHpHint: { en: 'Empty: effects on the enemy’s HP are estimated from the share of a fight. A number: the fight lasts until the enemy dies, and those effects follow its HP (gcsim runs until the kill too).', ru: 'Пусто: эффекты от HP врага оцениваются по доле боя. Число: бой идёт до смерти врага, и эти эффекты следуют за его HP (gcsim тоже бьёт до убийства).' },
  killedIn: { en: 'killed in {s} s', ru: 'убит за {s} с' },
  notKilled: { en: 'not killed: {p}% HP left', ru: 'не убит: осталось {p}% HP' },
  rename: { en: 'Name', ru: 'Название' },
  removeFromPool: { en: 'Remove', ru: 'Убрать' },
  artCredit: {
    en: 'Game images © HoYoverse; this is a fan site, not affiliated with HoYoverse.',
    ru: 'Игровые изображения © HoYoverse; это фанатский сайт, не связанный с HoYoverse.',
  },
  sources: {
    en: 'Data: Genshin Optimizer (MIT). Formulas checked against GO, gcsim and KQM. KQMS artifact standard.',
    ru: 'Данные: Genshin Optimizer (MIT). Формулы сверены с GO, gcsim и KQM. Артефакты по стандарту KQMS.',
  },
} satisfies Record<string, Record<Lang, string>>

export type Key = keyof typeof S
export const tr = (lang: Lang, k: Key, vars?: Record<string, string | number>) => {
  let s: string = S[k][lang]
  for (const [a, b] of Object.entries(vars ?? {})) s = s.replace(`{${a}}`, String(b))
  return s
}

export const STAT_LABEL: Record<string, Record<Lang, string>> = {
  hp: { en: 'HP', ru: 'HP' }, hp_: { en: 'HP%', ru: 'HP%' },
  atk: { en: 'ATK', ru: 'Атака' }, atk_: { en: 'ATK%', ru: 'Атака%' },
  def: { en: 'DEF', ru: 'Защита' }, def_: { en: 'DEF%', ru: 'Защита%' },
  eleMas: { en: 'Elemental Mastery', ru: 'Мастерство стихий' },
  enerRech_: { en: 'Energy Recharge', ru: 'Восст. энергии' },
  critRate_: { en: 'CRIT Rate', ru: 'Шанс крита' }, critDMG_: { en: 'CRIT DMG', ru: 'Крит. урон' },
  heal_: { en: 'Healing Bonus', ru: 'Бонус лечения' },
  geo_dmg_: { en: 'Geo DMG', ru: 'Гео урон' }, hydro_dmg_: { en: 'Hydro DMG', ru: 'Гидро урон' },
  pyro_dmg_: { en: 'Pyro DMG', ru: 'Пиро урон' }, electro_dmg_: { en: 'Electro DMG', ru: 'Электро урон' },
  cryo_dmg_: { en: 'Cryo DMG', ru: 'Крио урон' }, anemo_dmg_: { en: 'Anemo DMG', ru: 'Анемо урон' },
  dendro_dmg_: { en: 'Dendro DMG', ru: 'Дендро урон' }, physical_dmg_: { en: 'Physical DMG', ru: 'Физ. урон' },
}

export const fmtInt = (n: number, lang: Lang) => Math.round(n).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')
export const fmtShort = (n: number, lang: Lang) => {
  const ru = lang === 'ru'
  if (n >= 1e6) return `${(n / 1e6).toLocaleString(ru ? 'ru-RU' : 'en-US', { maximumFractionDigits: 2 })}${ru ? ' млн' : 'M'}`
  if (n >= 1e3) return `${(n / 1e3).toLocaleString(ru ? 'ru-RU' : 'en-US', { maximumFractionDigits: 1 })}${ru ? ' тыс.' : 'k'}`
  return fmtInt(n, lang)
}
export const fmtStat = (k: string, v: number, lang: Lang) =>
  k.endsWith('_') ? `${(v * 100).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 1 })}%` : fmtInt(v, lang)
