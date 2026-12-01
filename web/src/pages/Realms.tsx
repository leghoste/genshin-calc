// Realms: the sites worth going to next, grouped by what a reader can do there. Every card's "i" tells what Nukvah
// itself takes from that site and under which licence (hover on a computer, tap on a phone), so the page also keeps
// the attribution the licences ask for (Fandom CC BY-SA, Genshin Optimizer MIT, gcsim AGPLv3/MIT); the legal page
// (Legal.tsx, the footer's "Details") has them all. Partners get a section of their own, first,
// once PARTNERS has anyone in it. Route: #/realms.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Lang } from '../core/engine/types'
import { PageHead } from './parts'

type L = Record<Lang, string>
interface Link { label: L; url: string }
interface Realm {
  name: string
  url: string
  /** what a reader can do there */
  offer: L
  /** what Nukvah takes from it (the "i") */
  use: L
  license?: { name: string; url: string }
  /** more of the same site for a reader (another language, a part of it) */
  more?: Link[]
  /** the site's code, shown with the licence */
  code?: string
}
interface Group { title: L; items: Realm[] }

const CC_BY_SA_3 = { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' }

const GROUPS: Group[] = [
  {
    title: { en: 'Simulate and calculate', ru: 'Симуляции и расчёты' },
    items: [
      {
        name: 'gcsim', url: 'https://gcsim.app/', code: 'https://github.com/genshinsim/gcsim',
        license: { name: 'AGPL-3.0 · MIT ≤ 2.47.2', url: 'https://github.com/genshinsim/gcsim/blob/main/LICENSE' },
        offer: {
          en: 'A combat simulation of your own: the team, rotation and builds are written as a script; the result is the team’s damage, its spread and a frame-by-frame log.',
          ru: 'Своя симуляция боя: отряд, ротация и сборки задаются скриптом, на выходе урон отряда, его разброс и разбор по кадрам.',
        },
        use: {
          en: 'Rotations simulated right in the browser, frame data, the reference for team damage.',
          ru: 'Симуляция ротаций прямо в браузере, кадровые данные, эталон урона отряда.',
        },
      },
      {
        name: 'Genshin Optimizer', url: 'https://frzyc.github.io/genshin-optimizer/', code: 'https://github.com/frzyc/genshin-optimizer',
        license: { name: 'MIT', url: 'https://github.com/frzyc/genshin-optimizer/blob/master/LICENSE' },
        offer: {
          en: 'Your own account, live: characters and artifacts imported from the game, the best builds out of the artifacts you have, the damage of every talent.',
          ru: 'Работа со своим аккаунтом в реальном времени: персонажи и артефакты из игры, лучшие сборки из своих артефактов, урон каждого таланта.',
        },
        use: {
          en: 'Game data, damage formulas, weapon and artifact set effects; character, weapon and artifact icons.',
          ru: 'Игровые данные, формулы урона, эффекты оружия и сетов артефактов; иконки персонажей, оружия и артефактов.',
        },
      },
      {
        name: 'genshin.aspirine.su', url: 'https://genshin.aspirine.su/',
        offer: {
          en: 'An independent damage calculator with its own data and formulas: what Nukvah does not count, and a second opinion on its numbers.',
          ru: 'Независимый калькулятор урона со своими данными и формулами: посчитать то, чего нет на Nukvah, и перепроверить его цифры.',
        },
        use: {
          en: 'Talent multipliers and per-hit damage are checked against it.',
          ru: 'По нему сверяются множители талантов и урон отдельных ударов.',
        },
      },
    ],
  },
  {
    title: { en: 'Analysis and guides', ru: 'Аналитика и гайды' },
    items: [
      {
        name: 'KeqingMains', url: 'https://keqingmains.com/',
        offer: {
          en: 'Character and team guides, deep analysis and tests found nowhere else; the KQM Standards for comparing builds fairly.',
          ru: 'Гайды по персонажам и отрядам, глубокая аналитика и тесты, которых больше нигде нет; стандарт KQM для честного сравнения сборок.',
        },
        use: {
          en: 'Quick guides: weapons, sets, main stats and example teams on Atlas cards, recommended gear. Builds follow KQM Standards. Guide text is never copied: only short marks and links to the guide’s sections.',
          ru: 'Быстрые гайды: оружие, сеты, мейн-статы и примеры отрядов на карточках Атласа, рекомендуемое снаряжение. Сборки по стандарту KQM. Текст гайдов не копируется: только короткие метки и ссылки на разделы.',
        },
        more: [{ label: { en: 'KQM Standards', ru: 'Стандарт KQM' }, url: 'https://compendium.keqingmains.com/kqm-standards' }],
      },
      {
        name: 'KQM Theorycrafting Library', url: 'https://library.keqingmains.com/',
        offer: {
          en: 'Game mechanics written down with their evidence: formulas, frame data, tests.',
          ru: 'Механики игры, записанные вместе с доказательствами: формулы, кадровые данные, тесты.',
        },
        use: {
          en: 'Game mechanics: Glossary articles and the notes on Atlas cards.',
          ru: 'Механики игры: статьи Глоссария и заметки на карточках Атласа.',
        },
      },
    ],
  },
  {
    title: { en: 'Other players’ builds', ru: 'Сборки других игроков' },
    items: [
      {
        name: 'Akasha', url: 'https://akasha.cv/',
        offer: {
          en: 'The largest build leaderboards, per character: where your build stands and how the top players build theirs.',
          ru: 'Крупнейшие рейтинги сборок по каждому персонажу: место своей сборки и то, как собирают лучшие.',
        },
        use: { en: 'Builds into Allogenes, with their place in the leaderboard.', ru: 'Сборки в Аллогены вместе с местом в рейтинге.' },
      },
      {
        name: 'Enka.Network', url: 'https://enka.network/',
        offer: {
          en: 'Any player’s showcase by UID: characters, weapons, artifacts and their stats, as cards to share.',
          ru: 'Витрина любого игрока по UID: персонажи, оружие, артефакты и их характеристики, карточками, которыми можно поделиться.',
        },
        use: { en: 'Characters from the in-game showcase by UID, into Allogenes.', ru: 'Персонажи из витрины профиля по UID в Аллогены.' },
      },
    ],
  },
  {
    title: { en: 'Game databases', ru: 'Справочники' },
    items: [
      {
        name: 'Genshin Impact Wiki', url: 'https://genshin-impact.fandom.com/', license: CC_BY_SA_3,
        offer: {
          en: 'Everything about the game in one place: characters, weapons, enemies, quests, events and the history of changes.',
          ru: 'Общая информация об игре: персонажи, оружие, противники, квесты, события и история изменений.',
        },
        use: {
          en: 'Enemy RES by state, elemental shields, Local Legends, release dates, character roles; references for the Glossary.',
          ru: 'Сопротивления противников по состояниям, элементальные щиты, местные легенды, даты выхода, роли персонажей; справка для Глоссария.',
        },
        more: [{ label: { en: 'Russian wiki', ru: 'Вики на русском' }, url: 'https://genshin-impact.fandom.com/ru/' }],
      },
      {
        name: 'HoYoWiki', url: 'https://wiki.hoyolab.com/pc/genshin/home',
        offer: { en: 'HoYoverse’s own database: descriptions and stats first-hand.', ru: 'Официальная база HoYoverse: описания и характеристики из первых рук.' },
        use: {
          en: 'The list of released characters, weapons and artifacts is checked against it.',
          ru: 'По ней сверяется список вышедших персонажей, оружия и артефактов.',
        },
      },
      {
        name: 'Project Amber', url: 'https://gi.yatta.moe/',
        offer: {
          en: 'The game’s data as it is: talents, weapons, enemies, the archive and the game text in many languages.',
          ru: 'Данные игры как они есть: таланты, оружие, противники, архив и тексты игры на многих языках.',
        },
        use: {
          en: 'Game text in English and Russian, the enemy archive, enemy portraits, status icons, namecards.',
          ru: 'Тексты игры на английском и русском, архив противников, портреты противников, иконки статусов, именные карты.',
        },
      },
      {
        name: 'nanoka.cc', url: 'https://gi.nanoka.cc/',
        offer: {
          en: 'Multipliers and talent text of new characters right after their release.',
          ru: 'Множители и тексты талантов новых персонажей сразу после выхода.',
        },
        use: {
          en: 'The newest characters’ multipliers and talent text, before other databases have them.',
          ru: 'Множители и тексты талантов новейших персонажей, пока их нет в других базах.',
        },
      },
    ],
  },
]

/** sites Nukvah partners with; their section shows, first, once this has someone in it */
const PARTNERS: Realm[] = []

const host = (url: string) => new URL(url).host.replace(/^www\./, '')
const A = ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
  <a href={href} target="_blank" rel="noreferrer" className={className}>{children}</a>

/** "i": what Nukvah takes from the site. Hover shows it on a computer; a click or a tap pins it until a click elsewhere. */
function UseTip({ r, lang }: { r: Realm; lang: Lang }) {
  const ru = lang === 'ru'
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [open])
  const label = ru ? `Что Nukvah берёт из ${r.name}` : `What Nukvah takes from ${r.name}`
  return (
    <span ref={ref} className={`realm-tip-wrap ${open ? 'open' : ''}`}>
      <button type="button" className="atlas-info realm-i" aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>i</button>
      <span className="realm-tip" role="note">
        <b>{ru ? 'На Nukvah' : 'On Nukvah'}</b>
        <span>{r.use[lang]}</span>
        {(r.license || r.code) && (
          <span className="realm-tip-foot">
            {r.license && <A href={r.license.url}>{r.license.name}</A>}
            {r.code && <A href={r.code}>{ru ? 'Код' : 'Code'}</A>}
          </span>
        )}
      </span>
    </span>
  )
}

function RealmCard({ r, lang }: { r: Realm; lang: Lang }) {
  return (
    <li className="realm">
      <div className="realm-head">
        <A href={r.url} className="realm-name">{r.name}</A>
        <span className="realm-host">{host(r.url)}</span>
        <UseTip r={r} lang={lang} />
      </div>
      <p className="realm-use">{r.offer[lang]}</p>
      {r.more && <p className="realm-foot">{r.more.map((m) => <A key={m.url} href={m.url}>{m.label[lang]}</A>)}</p>}
    </li>
  )
}

function Section({ title, items, lang }: { title: string; items: Realm[]; lang: Lang }) {
  return (
    <section className="realm-group">
      <h3>{title}</h3>
      <ul className="realm-grid">{items.map((r) => <RealmCard key={r.url} r={r} lang={lang} />)}</ul>
    </section>
  )
}

export function Realms({ lang }: { lang: Lang }) {
  const ru = lang === 'ru'
  return (
    <>
      <PageHead title={ru ? 'Миры' : 'Realms'} />
      <div className="realms">
        {PARTNERS.length > 0 && <Section title={ru ? 'Партнёры' : 'Partners'} items={PARTNERS} lang={lang} />}
        {GROUPS.map((g) => <Section key={g.title.en} title={g.title[lang]} items={g.items} lang={lang} />)}
      </div>
    </>
  )
}
