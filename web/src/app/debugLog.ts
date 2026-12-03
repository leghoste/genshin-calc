// A small rolling log of what the reader did and what went wrong (Max, 2026-12-03), kept in localStorage so it outlives
// a crash and a reload: the sections opened, the buttons and links pressed, window resizes, failed images and script
// errors. It keeps no field values, no team or build data from the address and no library contents: only the section
// part of the address, a button's visible label (cut short) and sizes. The error screen and the "Let me know" window
// save it as a file for us to read.
const KEY = 'nukvah.debugLog'
const MAX = 150
type Entry = [t: number, kind: string, detail: string]

let mem: Entry[] = []
const load = (): Entry[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Entry[] } catch { return [] } }

export function logDebug(kind: string, detail: string) {
  mem = [...(mem.length ? mem : load()), [Date.now(), kind, detail.replace(/\s+/g, ' ').trim().slice(0, 200)] as Entry].slice(-MAX)
  try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* storage full or blocked: the log stays in memory */ }
}

/** the section part of an address: "#/atlas/chars/Zibai" stays, a team or Alchemy state after it does not */
const place = (hash: string) => (hash.startsWith('#/') ? hash.split('?')[0].slice(0, 80) : hash.length > 1 ? '#<team>' : '#')

/** what a pressed control is called on screen, cut short */
const label = (el: Element) => ((el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim().slice(0, 40) || el.className.toString().split(' ')[0])

let started = false
/** starts recording; called once from main.tsx */
export function startDebugLog() {
  if (started) return
  started = true
  logDebug('open', `${place(location.hash)} ${innerWidth}x${innerHeight}@${devicePixelRatio}`)
  addEventListener('hashchange', () => logDebug('route', place(location.hash)))
  let t: ReturnType<typeof setTimeout> | undefined
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => logDebug('resize', `${innerWidth}x${innerHeight}@${devicePixelRatio}`), 400) })
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.('button, a, summary, select, [role="tab"], label')
    if (el) logDebug('click', `${el.tagName.toLowerCase()} ${label(el)}`)
  }, true)
  // script errors, and site files that failed to load (images, chunks)
  addEventListener('error', (e) => {
    const el = e.target as HTMLElement | null
    if (el && el !== (window as unknown) && 'src' in el) logDebug('load-fail', String((el as HTMLImageElement).src).replace(location.origin, ''))
    else logDebug('error', `${(e as ErrorEvent).message} @ ${(e as ErrorEvent).filename?.replace(location.origin, '')}:${(e as ErrorEvent).lineno}`)
  }, true)
  addEventListener('unhandledrejection', (e) => logDebug('rejection', String((e.reason as Error)?.message ?? e.reason)))
}

/** the report: the log plus what helps reading it (version, language, window and screen, browser) */
export function debugReport(): string {
  return JSON.stringify({
    site: 'Nukvah', version: __APP_VERSION__, at: new Date().toISOString(), place: place(location.hash),
    lang: localStorage.getItem('lang') ?? navigator.language, window: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
    screen: `${screen.width}x${screen.height}`, browser: navigator.userAgent,
    log: (mem.length ? mem : load()).map(([t, kind, detail]) => `${new Date(t).toISOString()} ${kind}: ${detail}`),
  }, null, 1)
}

/** saves the report as a file */
export function downloadDebug() {
  const url = URL.createObjectURL(new Blob([debugReport()], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `nukvah-debug-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.json`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** puts the report on the clipboard, to paste into a Discord or Telegram message (Discord turns a long paste into a
 * file); where the browser refuses, saves it as a file instead. Says which of the two happened. */
export async function copyDebug(): Promise<'copied' | 'saved'> {
  try {
    await navigator.clipboard.writeText(debugReport())
    return 'copied'
  } catch {
    downloadDebug()
    return 'saved'
  }
}
