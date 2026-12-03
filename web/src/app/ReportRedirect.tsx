// "Let me know!" and "Found a problem" don't throw the reader into a messenger at once (Max, 2026-12-03): a small window
// with Albedo inviting to sit with him on his stool says it is a redirect, lets the reader pick Discord or Telegram
// (app/messengers.ts) and opens the link only on "Go". Its big button copies the debug log (app/debugLog.ts) to paste
// into the message.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import { useBackdropClose } from './backdrop'
import { copyDebug } from './debugLog'
import { VIA, VIAS, reportVia, saveVia, type Via } from './messengers'

export function ReportRedirect({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const ru = lang === 'ru'
  const backdrop = useBackdropClose(onClose)
  const go = useRef<HTMLAnchorElement>(null)
  const [log, setLog] = useState<'copied' | 'saved' | null>(null)
  const [via, setVia] = useState<Via>(reportVia)
  const pick = (v: Via) => { setVia(v); saveVia(v) }
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])
  // "Go" takes the focus when the window opens, so Enter follows the link; Escape closes the window
  useEffect(() => {
    go.current?.focus()
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  // the arrows move along the choice, as in any group of radio buttons
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = VIAS[(VIAS.indexOf(via) + step + VIAS.length) % VIAS.length]
    pick(next)
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-via="${next}"]`)?.focus()
  }
  const { url, name, Mark } = VIA[via]
  return createPortal(
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label={`${ru ? 'Переадресация' : 'Redirect'}: ${name}`} {...backdrop}>
      <div className="import-box redirect-box">
        <img className="redirect-art" src={`${import.meta.env.BASE_URL}img/ui/chibi-bench.webp`} alt="" width={254} height={239} />
        {VIAS.length > 1
          ? <>
              <h3>{ru ? 'Переадресация' : 'Redirect'}</h3>
              <div className="redirect-via" role="radiogroup" aria-label={ru ? 'Куда написать' : 'Where to write'} onKeyDown={arrows}>
                {VIAS.map((v) => {
                  const M = VIA[v].Mark
                  return (
                    <button key={v} type="button" role="radio" aria-checked={v === via} tabIndex={v === via ? 0 : -1} data-via={v} className={v === via ? 'on' : ''} onClick={() => pick(v)}>
                      <M size={19} />{VIA[v].name}
                    </button>
                  )
                })}
              </div>
            </>
          : <h3>{ru ? 'Переадресация:' : 'Redirect:'} <span className="redirect-to" data-via={via}><Mark size={22} />{name}</span></h3>}
        <button type="button" className={`ghost redirect-log ${log ? 'done' : ''}`} onClick={() => void copyDebug().then(setLog)}>
          {log === 'copied' ? (ru ? 'Лог скопирован' : 'Log copied') : log === 'saved' ? (ru ? 'Лог сохранён файлом' : 'Log saved as a file') : (ru ? 'Скопировать лог' : 'Copy the log')}
        </button>
        <div className="import-actions">
          <button type="button" className="ghost" onClick={onClose}>{ru ? 'Отмена' : 'Cancel'}</button>
          <a ref={go} className="btn-go" href={url} target="_blank" rel="noreferrer" onClick={onClose}>{ru ? 'Перейти' : 'Go'}</a>
        </div>
      </div>
    </div>,
    document.body,
  )
}
