// Realms: the sites worth going to next, grouped by what a reader can do there. Every card's "i" tells what Nukvah
// itself takes from that site and under which licence (hover on a computer, tap on a phone), so the page also keeps
// the attribution the licences ask for (Fandom CC BY-SA, Genshin Optimizer MIT, gcsim AGPLv3/MIT); the legal page
// (Legal.tsx, the footer's "Details") has them all. Partners get a section of their own, first,
// once PARTNERS has anyone in it. Route: #/realms.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import { PageHead } from './parts'
import { FadeImg } from '../app/namecards'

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
  /** the banner: a picture of the site's own (public/img/realms; where it comes from is on the Legal page), and the
   *  part of it to keep in view */
  art?: { file: string; pos?: string; /** a site icon rather than a picture: shown whole, on this colour */ icon?: string }
}
interface Group { title: L; items: Realm[] }

const CC_BY_SA_3 = { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' }

const GROUPS: Group[] = [
  {
    title: { en: 'Simulate and calculate', ru: 'Симуляции и расчёты' },
    items: [
      {
        name: 'gcsim', url: 'https://gcsim.app/', code: 'https://github.com/genshinsim/gcsim',
        art: { file: 'gcsim.webp', pos: 'center 28%' },
        license: { name: 'AGPL-3.0 · MIT ≤ 2.47.2', url: 'https://github.com/genshinsim/gcsim/blob/main/LICENSE' },
        offer: {
          en: 'A tool for running your own combat simulation with custom teams, rotations and builds. It returns an analytical summary of the team’s damage, its spread and a frame-by-frame breakdown.',
          ru: 'Инструмент, позволяющий прогнать свою симуляцию боя с настраиваемыми отрядами, ротациями и сборками. На выходе даёт аналитическую сводку по урону отряда, его разбросу и разбор по кадрам.',
        },
        use: {
          en: 'Rotations simulated right in the browser, frame data, the reference for team damage.',
          ru: 'Симуляция ротаций прямо в браузере, кадровые данные, эталон урона отряда.',
        },
      },
      {
        name: 'Genshin Optimizer', url: 'https://frzyc.github.io/genshin-optimizer/', code: 'https://github.com/frzyc/genshin-optimizer',
        art: { file: 'go.webp', icon: '#1b263b' },
        license: { name: 'MIT', url: 'https://github.com/frzyc/genshin-optimizer/blob/master/LICENSE' },
        offer: {
          en: 'Your own account, in real time: track resin, keep a library of your characters, fit your playstyle to what you have and set long-term goals.',
          ru: 'Позволяет вести работу со своим аккаунтом в реальном времени: отслеживать траты смолы, вести библиотеку персонажей, адаптировать свой плейстайл под возможности и ставить долгосрочные цели.',
        },
        use: {
          en: 'Game data, damage formulas, weapon and artifact set effects; character, weapon and artifact icons.',
          ru: 'Игровые данные, формулы урона, эффекты оружия и сетов артефактов; иконки персонажей, оружия и артефактов.',
        },
      },
      {
        name: 'genshin.aspirine.su', url: 'https://genshin.aspirine.su/',
        art: { file: 'aspirine.webp', pos: 'center' },
        offer: {
          en: 'An independent calculator with its own data and formulas. Checking the numbers twice never hurts.',
          ru: 'Независимый калькулятор со своими данными и формулами. Никогда не будет лишним перепроверить цифры.',
        },
        use: {
          en: 'Talent multipliers and per-hit damage are cross-checked against it to tune the engine.',
          ru: 'По нему сверяются множители талантов и урон отдельных ударов при настройке движка.',
        },
      },
    ],
  },
  {
    title: { en: 'Analysis and guides', ru: 'Аналитика и гайды' },
    items: [
      {
        name: 'KeqingMains', url: 'https://keqingmains.com/',
        art: { file: 'kqm.webp', pos: 'left center' },
        offer: {
          en: 'Legends of guides, no exaggeration. Deep analysis and tests found nowhere else. They even made their own calculation standard.',
          ru: 'Без преувеличения легенды гайдов. Глубокая аналитика и тесты, которых больше нигде нет. Эти ребята даже создали свой стандарт расчётов.',
        },
        use: {
          en: 'Quick guides: weapons, sets, main stats and example teams on Atlas cards, recommended gear. Builds follow KQM Standards. Guide text is never copied: only short marks and links to the guide’s sections.',
          ru: 'Быстрые гайды: оружие, сеты, мейн-статы и примеры отрядов на карточках Атласа, рекомендуемое снаряжение. Сборки по стандарту KQM. Текст гайдов не копируется: только короткие метки и ссылки на разделы.',
        },
        more: [{ label: { en: 'KQM Standards', ru: 'Стандарт KQM' }, url: 'https://compendium.keqingmains.com/kqm-standards' }],
      },
      {
        name: 'KQM Theorycrafting Library', url: 'https://library.keqingmains.com/',
        art: { file: 'tcl.webp', pos: 'center' },
        offer: {
          en: 'A complete library of the game’s mechanics, the basic and the hidden ones.',
          ru: 'Полная библиотека основных и скрытых механик игры.',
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
        art: { file: 'akasha.webp' },
        offer: {
          en: 'The largest build leaderboards, per character: where your build stands and how the top players build theirs.',
          ru: 'Крупнейшие рейтинги сборок по каждому персонажу: место своей сборки и то, как собирают лучшие.',
        },
        use: { en: 'Builds into Allogenes, with their place in the leaderboard.', ru: 'Сборки в Аллогены вместе с местом в рейтинге.' },
      },
      {
        name: 'Enka.Network', url: 'https://enka.network/',
        art: { file: 'enka.webp', pos: 'center 45%' },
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
        art: { file: 'fandom.webp', pos: 'center 25%' },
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
        art: { file: 'hoyowiki.webp', pos: 'left center' },
        offer: { en: 'HoYoverse’s own database: descriptions and stats first-hand.', ru: 'Официальная база HoYoverse: описания и характеристики из первых рук.' },
        use: {
          en: 'The list of released characters, weapons and artifacts is checked against it.',
          ru: 'По ней сверяется список вышедших персонажей, оружия и артефактов.',
        },
      },
      {
        name: 'Project Amber', url: 'https://gi.yatta.moe/',
        art: { file: 'amber.webp', pos: 'center' },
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
        art: { file: 'nanoka.webp', icon: '#f4eefa' },
        offer: {
          en: 'A living database that records every known change to characters over the latest patches.',
          ru: 'Динамическая база данных, фиксирующая все известные изменения персонажей последних патчей.',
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

/** "i": what Nukvah takes from the site. Hover shows it on a computer; a click or a tap pins it until a click elsewhere,
 *  Esc or a scroll. It floats over the page (a portal with a fixed place) beside the "i": right of it, else left (not
 *  on phones, where that is the card itself), else above, else below, always inside the window, so it never covers its own card's text where there is room elsewhere. */
function UseTip({ r, lang }: { r: Realm; lang: Lang }) {
  const ru = lang === 'ru'
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const leave = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const close = () => { setOpen(false); setPinned(false) }
  const show = () => { clearTimeout(leave.current); setOpen(true) }
  const hide = () => { clearTimeout(leave.current); leave.current = setTimeout(close, 140) }
  // drawn unseen first, then put beside the "i" once its size is known
  useLayoutEffect(() => {
    const p = pop.current, bt = btn.current
    if (!open || !p || !bt) return
    const b = bt.getBoundingClientRect()
    const vw = document.documentElement.clientWidth, vh = window.innerHeight
    const w = p.offsetWidth, h = p.offsetHeight, gap = 8, side = vw > 760
    const clampY = (y: number) => Math.max(8, Math.min(y, vh - h - 8))
    const clampX = (x: number) => Math.max(8, Math.min(x, vw - w - 8))
    const [left, top] = side && b.right + gap + w <= vw - 8 ? [b.right + gap, clampY(b.top - 10)]
      : side && b.left - gap - w >= 8 ? [b.left - gap - w, clampY(b.top - 10)]
        : b.top - gap - h >= 8 ? [clampX(b.right - w), b.top - gap - h]
          : [clampX(b.right - w), Math.min(b.bottom + gap, vh - h - 8)]
    Object.assign(p.style, { left: `${left}px`, top: `${top}px`, visibility: 'visible' })
  }, [open])
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key !== 'Escape' : e.type === 'pointerdown' && (pop.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node))) return
      setOpen(false); setPinned(false)
    }
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', off); window.addEventListener('scroll', off, true); window.addEventListener('resize', off)
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', off); window.removeEventListener('scroll', off, true); window.removeEventListener('resize', off) }
  }, [open])
  useEffect(() => () => clearTimeout(leave.current), [])
  const mouse = (e: PointerEvent) => e.pointerType === 'mouse'
  const label = ru ? `Что Nukvah берёт из ${r.name}` : `What Nukvah takes from ${r.name}`
  return (
    <>
      <button ref={btn} type="button" className={`atlas-info realm-i ${open ? 'on' : ''}`} aria-label={label} aria-expanded={open}
        onPointerEnter={(e) => mouse(e) && show()} onPointerLeave={(e) => mouse(e) && !pinned && hide()}
        onClick={() => { if (pinned) close(); else { show(); setPinned(true) } }}>i</button>
      {open && createPortal(
        <div ref={pop} className="realm-tip" role="note" style={{ left: 0, top: 0, visibility: 'hidden' }}
          onPointerEnter={(e) => mouse(e) && clearTimeout(leave.current)} onPointerLeave={(e) => mouse(e) && !pinned && hide()}>
          <b>{ru ? 'На Nukvah' : 'On Nukvah'}</b>
          <span>{r.use[lang]}</span>
          {(r.license || r.code) && (
            <span className="realm-tip-foot">
              {r.license && <A href={r.license.url}>{r.license.name}</A>}
              {r.code && <A href={r.code}>{ru ? 'Код' : 'Code'}</A>}
            </span>
          )}
        </div>,
        document.body,
      )}
    </>
  )
}

function RealmCard({ r, lang }: { r: Realm; lang: Lang }) {
  return (
    <li className="realm">
      {r.art && (
        <div className={`realm-art ${r.art.icon ? 'icon' : ''}`} style={{ '--pos': r.art.pos ?? 'center', background: r.art.icon } as CSSProperties}>
          <FadeImg className="realm-art-img" src={`${import.meta.env.BASE_URL}img/realms/${r.art.file}`} />
        </div>
      )}
      <div className="realm-head">
        <div className="realm-title">
          <A href={r.url} className="realm-name">{r.name}</A>
          <span className="realm-host">{host(r.url)}</span>
        </div>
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
