// The site's sections. The calculator keeps its team in the address (#<state>); the other sections live under #/…,
// and the calculator's last address is kept so its link returns to the same team.
import type { Lang } from '../core/engine/types'

export const SECTIONS = [
  { id: 'calc', href: () => `#${sessionStorage.getItem('calcHash') ?? ''}`, en: 'Calculator', ru: 'Калькулятор' },
  { id: 'atlas', href: () => '#/atlas', en: 'Atlas', ru: 'Атлас' },
] as const

export function MainNav({ lang, current }: { lang: Lang; current: (typeof SECTIONS)[number]['id'] }) {
  return (
    <nav className="main-nav" aria-label={lang === 'ru' ? 'Разделы сайта' : 'Site sections'}>
      {SECTIONS.map((s) => (
        <a key={s.id} href={s.href()} className={s.id === current ? 'on' : ''} aria-current={s.id === current ? 'page' : undefined}>{s[lang]}</a>
      ))}
    </nav>
  )
}

/** the language the reader last chose (the calculator keeps it in its state; other sections read it here) */
export const savedLang = (): Lang => (localStorage.getItem('lang') as Lang | null) ?? (navigator.language.startsWith('ru') ? 'ru' : 'en')
