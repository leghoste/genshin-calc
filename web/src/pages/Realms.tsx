// Realms: the sites Nukvah takes its data, checks and imports from, each with what the site uses it for and the
// licence it comes under where it has one. This is also the attribution page the licences ask for (Fandom CC BY-SA,
// Genshin Optimizer MIT, gcsim AGPLv3/MIT); THIRD_PARTY_NOTICES.md in the repository has the full notices.
// Partners get a section of their own once there are any: fill PARTNERS. Route: #/realms.
import type { ReactNode } from 'react'
import type { Lang } from '../core/engine/types'
import site from '../data/site.json'
import { PageHead } from './parts'

type L = Record<Lang, string>
interface Realm {
  name: string
  url: string
  /** what Nukvah uses it for */
  use: L
  license?: string
  /** more addresses of the same source (its code, another language, a part of it) */
  more?: { label: L; url: string }[]
}
interface Group { title: L; items: Realm[] }

const GROUPS: Group[] = [
  {
    title: { en: 'Data and formulas', ru: 'Данные и формулы' },
    items: [
      {
        name: 'Genshin Optimizer', url: 'https://frzyc.github.io/genshin-optimizer/', license: 'MIT',
        use: {
          en: 'Game data, damage formulas, weapon and artifact set effects; character, weapon and artifact icons.',
          ru: 'Игровые данные, формулы урона, эффекты оружия и сетов артефактов; иконки персонажей, оружия и артефактов.',
        },
        more: [{ label: { en: 'Code', ru: 'Код' }, url: 'https://github.com/frzyc/genshin-optimizer' }],
      },
      {
        name: 'Project Amber', url: 'https://gi.yatta.moe/',
        use: {
          en: 'Game text in English and Russian, the enemy archive, enemy portraits, status icons, namecards.',
          ru: 'Тексты игры на английском и русском, архив противников, портреты противников, иконки статусов, именные карты.',
        },
      },
      {
        name: 'Genshin Impact Wiki', url: 'https://genshin-impact.fandom.com/', license: 'CC BY-SA 3.0',
        use: {
          en: 'Enemy RES by state, elemental shields, Local Legends, release dates, character roles; references for the Glossary.',
          ru: 'Сопротивления противников по состояниям, элементальные щиты, местные легенды, даты выхода, роли персонажей; справка для Глоссария.',
        },
        more: [{ label: { en: 'Russian wiki', ru: 'Вики на русском' }, url: 'https://genshin-impact.fandom.com/ru/' }],
      },
      {
        name: 'HoYoWiki', url: 'https://wiki.hoyolab.com/pc/genshin/home',
        use: {
          en: 'The official database: the list of released characters, weapons and artifacts is checked against it.',
          ru: 'Официальная база: по ней сверяется список вышедших персонажей, оружия и артефактов.',
        },
      },
    ],
  },
  {
    title: { en: 'Simulation and cross-checks', ru: 'Симуляция и сверка' },
    items: [
      {
        name: 'gcsim', url: 'https://gcsim.app/', license: 'AGPL-3.0 · MIT ≤ 2.47.2',
        use: {
          en: 'Rotations simulated right in the browser, frame data, the reference for team damage.',
          ru: 'Симуляция ротаций прямо в браузере, кадровые данные, эталон урона отряда.',
        },
        more: [{ label: { en: 'Code', ru: 'Код' }, url: 'https://github.com/genshinsim/gcsim' }],
      },
      {
        name: 'genshin.aspirine.su', url: 'https://genshin.aspirine.su/',
        use: {
          en: 'An independent calculator: talent multipliers and per-hit damage are checked against it.',
          ru: 'Независимый калькулятор: по нему сверяются множители талантов и урон отдельных ударов.',
        },
      },
      {
        name: 'nanoka.cc', url: 'https://gi.nanoka.cc/',
        use: {
          en: 'Multipliers and talent text of the newest characters, before other databases have them.',
          ru: 'Множители и тексты талантов новейших персонажей, пока их нет в других базах.',
        },
      },
    ],
  },
  {
    title: { en: 'Analytics', ru: 'Аналитика' },
    items: [
      {
        name: 'KeqingMains', url: 'https://keqingmains.com/',
        use: {
          en: 'Quick guides: weapons, sets, main stats and example teams on Atlas cards, recommended gear. Builds follow KQM Standards. Guide text is never copied: only short marks and links to the guide’s sections.',
          ru: 'Быстрые гайды: оружие, сеты, мейн-статы и примеры отрядов на карточках Атласа, рекомендуемое снаряжение. Сборки по стандарту KQM. Текст гайдов не копируется: только короткие метки и ссылки на разделы.',
        },
        more: [{ label: { en: 'KQM Standards', ru: 'Стандарт KQM' }, url: 'https://compendium.keqingmains.com/kqm-standards' }],
      },
      {
        name: 'KQM Theorycrafting Library', url: 'https://library.keqingmains.com/',
        use: {
          en: 'Game mechanics: Glossary articles and the notes on Atlas cards.',
          ru: 'Механики игры: статьи Глоссария и заметки на карточках Атласа.',
        },
      },
    ],
  },
  {
    title: { en: 'Character import', ru: 'Импорт персонажей' },
    items: [
      {
        name: 'Enka.Network', url: 'https://enka.network/',
        use: { en: 'Characters from the in-game showcase by UID, into Allogenes.', ru: 'Персонажи из витрины профиля по UID в Аллогены.' },
      },
      {
        name: 'Akasha', url: 'https://akasha.cv/',
        use: { en: 'Builds into Allogenes, with their place in the leaderboard.', ru: 'Сборки в Аллогены вместе с местом в рейтинге.' },
      },
    ],
  },
  {
    title: { en: 'Fonts', ru: 'Шрифты' },
    items: [
      {
        name: 'Golos Text', url: 'https://fonts.google.com/specimen/Golos+Text', license: 'SIL OFL 1.1',
        use: { en: 'Interface text.', ru: 'Текст интерфейса.' },
      },
      {
        name: 'Philosopher', url: 'https://fonts.google.com/specimen/Philosopher', license: 'SIL OFL 1.1',
        use: { en: 'Headings.', ru: 'Заголовки.' },
      },
    ],
  },
]

/** sites Nukvah partners with; the section shows once this has someone in it */
const PARTNERS: Realm[] = []

const host = (url: string) => new URL(url).host.replace(/^www\./, '')
const A = ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
  <a href={href} target="_blank" rel="noreferrer" className={className}>{children}</a>

function RealmCard({ r, lang }: { r: Realm; lang: Lang }) {
  return (
    <li className="realm">
      <div className="realm-head">
        <A href={r.url} className="realm-name">{r.name}</A>
        <span className="realm-host">{host(r.url)}</span>
      </div>
      <p className="realm-use">{r.use[lang]}</p>
      {(r.license || r.more) && (
        <p className="realm-foot">
          {r.license && <span className="realm-license">{r.license}</span>}
          {r.more?.map((m) => <A key={m.url} href={m.url}>{m.label[lang]}</A>)}
        </p>
      )}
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
        <p className="realms-notices">
          <A href={`${site.repo}/blob/main/THIRD_PARTY_NOTICES.md`}>{ru ? 'Полные тексты лицензий и уведомлений' : 'Full licence texts and notices'}</A>
        </p>
      </div>
    </>
  )
}
