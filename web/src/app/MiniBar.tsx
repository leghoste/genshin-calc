// Phones: a slim bar with the site's sections that slides in at the top when the reader scrolls back up, once the big
// header has gone off the screen, so another section is one tap away anywhere on a long page. Scrolling down hides it.
// It sets --mini-h on the page (0 or its height) for whatever sticks under it (the calculator's party strip).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { Mark } from './Brand'
import { SECTIONS } from './MainNav'
import { useNarrow } from './narrow'

export const MINI_H = 46

export function MiniBar({ lang, current }: { lang: Lang; current: string }) {
  const narrow = useNarrow()
  const [show, setShow] = useState(false)
  const strip = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!narrow) return
    let last = scrollY
    let acc = 0
    const on = () => {
      const y = scrollY
      const head = document.querySelector('.app > .top')
      const gone = head ? head.getBoundingClientRect().bottom < 0 : y > 160
      const dy = y - last
      last = y
      // a little travel either way before it moves, so a shaky thumb does not make it blink
      acc = Math.sign(dy) === Math.sign(acc) ? acc + dy : dy
      if (!gone) setShow(false)
      else if (acc < -24) setShow(true)
      else if (acc > 24) setShow(false)
    }
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [narrow])
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--mini-h', show && narrow ? `${MINI_H}px` : '0px')
  }, [show, narrow])
  // the current section in view inside the strip
  useEffect(() => {
    const on = strip.current?.querySelector<HTMLElement>('a.on')
    if (on && strip.current) strip.current.scrollLeft = on.offsetLeft - (strip.current.clientWidth - on.offsetWidth) / 2
  }, [show])
  if (!narrow) return null
  return (
    <div className={`mini-bar ${show ? 'on' : ''}`} aria-hidden={!show}>
      <button className="mini-mark" tabIndex={show ? 0 : -1} aria-label={lang === 'ru' ? 'Наверх' : 'To the top'} onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}><Mark size={28} /></button>
      <nav className="mini-strip" ref={strip}>
        {SECTIONS.map((s) => <a key={s.id} href={s.href()} tabIndex={show ? 0 : -1} className={s.id === current ? 'on' : ''}>{s[lang]}</a>)}
      </nav>
    </div>
  )
}
