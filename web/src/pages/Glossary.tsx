// Glossary: the terms the calculator and the community use (data/glossary.json, 185 entries). A sidebar with search,
// a level filter and the category tree; on the right the chosen entry, or the "Start here" path when none is chosen.
// Routes: #/glossary, #/glossary/<id>.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCardIntoView, useNarrow } from '../app/narrow'
import { neighbours, StepLinks, useStepKeys, type StepItem } from '../app/StepLinks'
import type { Lang } from '../core/engine/types'
import { GLOSSARY, glossTerm, inline, type GlossTerm } from '../app/glossary'
import { galleryEnemy } from '../app/enemyGallery'
import { PageHead } from './parts'
import { Sheet } from '../app/Sheet'

const LEVELS = [1, 2, 3] as const
const img = (path: string) => `${import.meta.env.BASE_URL}img/${path}`
const go = (id?: string) => { location.hash = id ? `#/glossary/${id}` : '#/glossary' }
/** phones: a link inside an article first shows the term in a sheet (its short text), so the reader keeps their place */
let peekAt: ((id: string) => void) | null = null
const goOrPeek = (id?: string) => (id && peekAt ? peekAt(id) : go(id))

/** an entry's text: paragraphs, "- " lists and simple tables, with links and bold inside */
function Body({ text, lang }: { text: string; lang: Lang }) {
  const blocks = text.trim().split(/\n\s*\n/)
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split('\n')
        if (lines.every((l) => l.trim().startsWith('- '))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.trim().slice(2), lang, goOrPeek)}</li>)}</ul>
        if (lines.every((l) => l.trim().startsWith('|'))) {
          const rows = lines.filter((l) => !/^\s*\|[\s:|-]+\|\s*$/.test(l)).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
          return <table key={i} className="atlas-table"><thead><tr>{rows[0].map((c, j) => <th key={j}>{inline(c, lang, goOrPeek)}</th>)}</tr></thead><tbody>{rows.slice(1).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{inline(c, lang, goOrPeek)}</td>)}</tr>)}</tbody></table>
        }
        return <p key={i}>{inline(lines.join(' '), lang, goOrPeek)}</p>
      })}
    </>
  )
}

/** the formula, typeset by KaTeX (its own chunk, loaded when an entry has one); the source text shows until then */
function Formula({ tex }: { tex: string }) {
  const [html, setHtml] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setHtml(null)
    Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([k]) => { if (live) setHtml(k.default.renderToString(tex, { throwOnError: false, displayMode: true })) }).catch(() => undefined)
    return () => { live = false }
  }, [tex])
  return html ? <div className="gl-formula" dangerouslySetInnerHTML={{ __html: html }} /> : <pre className="gl-formula raw">{tex}</pre>
}

const TermLinks = ({ ids, lang }: { ids: string[]; lang: Lang }) => (
  <ul className="gl-links">
    {ids.map((id) => glossTerm(id)).filter(Boolean).map((t) => <li key={t!.id}><a href={`#/glossary/${t!.id}`}>{t!.name[lang]}</a><span>{t!.short[lang]}</span></li>)}
  </ul>
)

function Article({ term, lang }: { term: GlossTerm; lang: Lang }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const parent = glossTerm(term.parent)
  const see = [...new Set([...(term.see ?? []), ...(term.seeFrom ?? [])])].filter((id) => id !== term.id)
  const aka = term.aka?.[lang] ?? []
  const foot = (
    <>
        {term.status && term.status !== 'verified' && <p className="soon">{t('Not fully verified yet.', 'Проверено не полностью.')}{term.note ? ` ${typeof term.note === 'string' ? term.note : term.note[lang]}` : ''}</p>}
        {term.sources?.length ? (
          <p className="gl-sources">{t('Sources', 'Источники')}: {term.sources.map((s, i) => {
            const src = GLOSSARY.sources[s]
            const label = src?.title ?? s.replace(/^wiki:/, 'Genshin Impact Wiki: ')
            return <span key={s}>{i > 0 && '; '}{src?.url ? <a href={src.url} target="_blank" rel="noreferrer">{label}</a> : label}</span>
          })}</p>
        ) : null}
    </>
  )
  const side = Boolean(term.enemies?.length || term.children?.length || see.length)
  return (
    <article className="panel gl-article">
      <div className={`panel-body ${side ? 'with-side' : ''}`}>
       <div className="gl-main">
        {parent && <p className="gl-crumb"><a href={`#/glossary/${parent.id}`}>{parent.name[lang]}</a> ›</p>}
        <h2>{term.name[lang]}<span className={`gl-level l${term.level}`}>{GLOSSARY.levels[term.level][lang]}</span></h2>
        {(term.official?.includes(lang) || aka.length > 0) && (
          <p className="gl-aka">{term.official?.includes(lang) && <em>{t('the game\'s own term', 'термин самой игры')}</em>}{aka.length > 0 && <>{t('Also: ', 'Ещё говорят: ')}{aka.join(', ')}</>}</p>
        )}
        <p className="gl-short">{inline(term.short[lang], lang, goOrPeek)}</p>
        {term.body?.[lang] && <div className="gl-body"><Body text={term.body[lang]} lang={lang} /></div>}
        {term.formula && <section><Formula tex={(lang === 'ru' && term.formula.texRu) || term.formula.tex} />{term.formula.where && <p className="hint-line">{term.formula.where[lang]}</p>}</section>}
        {term.example && (
          <section className="gl-example">
            <h3>{t('Example', 'Пример')}: {term.example.title[lang]}</h3>
            {term.example.steps[lang].map((s, i) => <p key={i}>{s}</p>)}
          </section>
        )}
        {term.facts?.length ? <section><h3>{t('Good to know', 'Полезно знать')}</h3><ul>{term.facts.map((f, i) => <li key={i}>{inline(f[lang], lang, goOrPeek)}</li>)}</ul></section> : null}
        {foot}
       </div>
       {side && <aside className="gl-side">
        {term.enemies?.length ? (
          <section>
            <h3>{t('Enemies', 'Противники')}</h3>
            <div className="gl-enemies">{term.enemies.map((k) => galleryEnemy(k)).filter(Boolean).map((e) => <a key={e!.key} href={`#/enemies/${e!.key}`} title={e!.name[lang]}><img src={img(e!.img)} alt="" width={40} height={40} loading="lazy" />{e!.name[lang]}</a>)}</div>
          </section>
        ) : null}
        {term.children?.length ? <section><h3>{t('More specific', 'Подробнее по частям')}</h3><TermLinks ids={term.children} lang={lang} /></section> : null}
        {see.length > 0 && <section><h3>{t('See also', 'См. также')}</h3><TermLinks ids={see} lang={lang} /></section>}
       </aside>}
      </div>
    </article>
  )
}

export function Glossary({ lang, route }: { lang: Lang; route: string }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const id = decodeURIComponent(route.split('?')[0].split('/')[2] ?? '')
  const term = glossTerm(id)
  const [q, setQ] = useState('')
  const [levels, setLevels] = useState<number[]>(() => { try { const v = JSON.parse(localStorage.getItem('glossLevels') ?? ''); return Array.isArray(v) && v.length ? v : [1, 2, 3] } catch { return [1, 2, 3] } })
  const [openCat, setOpenCat] = useState<string | null>(term?.category ?? null)
  useEffect(() => { if (term) setOpenCat(term.category) }, [term])
  useEffect(() => { localStorage.setItem('glossLevels', JSON.stringify(levels)) }, [levels])
  const pageRef = useRef<HTMLDivElement>(null)
  useCardIntoView(pageRef, id)
  const ql = q.trim().toLowerCase()
  const visible = useMemo(() => GLOSSARY.terms.filter((x) => levels.includes(x.level) && (!ql || [x.name.en, x.name.ru, x.short.en, x.short.ru, ...(x.aka?.en ?? []), ...(x.aka?.ru ?? [])].some((s) => s.toLowerCase().includes(ql)))), [levels, ql])
  const groups = GLOSSARY.categories.filter((c) => !c.parent)
  const termsOf = (cat: string) => visible.filter((x) => x.category === cat)
  const Item = ({ x }: { x: GlossTerm }) => (
    <li className={x.parent ? 'child' : ''}><a href={`#/glossary/${x.id}`} className={x.id === term?.id ? 'on' : ''}><i className={`gl-dot l${x.level}`} title={GLOSSARY.levels[x.level][lang]} />{x.name[lang]}</a></li>
  )
  // top-level entries in order, each followed by its children
  const ordered = (list: GlossTerm[]) => { const ids = new Set(list.map((x) => x.id)); return list.filter((x) => !x.parent || !ids.has(x.parent)).flatMap((x) => [x, ...list.filter((c) => c.parent === x.id)]) }

  // stepping through the articles in the list's order (the start page first), as the filters and the search leave it
  const narrow = useNarrow()
  const [peek, setPeek] = useState<string | null>(null)
  useEffect(() => { peekAt = narrow ? setPeek : null; return () => { peekAt = null } }, [narrow])
  const peekTerm = peek ? glossTerm(peek) : undefined
  const steps: StepItem[] = [{ href: '#/glossary', label: t('Start here', 'С чего начать') },
    ...(ql ? ordered(visible) : groups.flatMap((g) => GLOSSARY.categories.filter((c) => c.parent === g.id).flatMap((c) => ordered(termsOf(c.id)))))
      .map((x) => ({ href: `#/glossary/${x.id}`, label: x.name[lang] }))]
  const stepAt = steps.findIndex((s) => s.href === (term ? `#/glossary/${term.id}` : '#/glossary'))
  const around = neighbours(steps, stepAt)
  useStepKeys(around.prev, around.next)
  const step = <StepLinks {...around} pos={stepAt >= 0 ? `${stepAt + 1} / ${steps.length}` : `${steps.length}`} lang={lang} />

  return (
    <>
      <PageHead title={t('Glossary', 'Глоссарий')} />
      <div className={`split-view glossary ${term ? 'picked' : ''}`} ref={pageRef}>
        <aside className="panel term-list">
          <div className="panel-body">
            <input type="search" className="picker-search" placeholder={t('Search terms', 'Поиск по терминам')} value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="gl-levels" role="group" aria-label={t('Depth', 'Глубина')}>
              {LEVELS.map((l) => (
                <button key={l} className={`l${l} ${levels.includes(l) ? 'on' : ''}`} aria-pressed={levels.includes(l)}
                  onClick={() => setLevels(levels.includes(l) ? (levels.length > 1 ? levels.filter((x) => x !== l) : levels) : [...levels, l].sort())}>{GLOSSARY.levels[l][lang]}</button>
              ))}
            </div>
            {ql ? (
              <ul className="gl-terms">{ordered(visible).map((x) => <Item key={x.id} x={x} />)}{!visible.length && <li className="empty-note">{t('No such term.', 'Такого термина нет.')}</li>}</ul>
            ) : (
              <nav className="gl-tree">
                <a href="#/glossary" className={`gl-start ${!term ? 'on' : ''}`}>{t('Start here', 'С чего начать')}</a>
                {groups.map((g) => (
                  <div key={g.id}>
                    <h4>{g.name[lang]}</h4>
                    {GLOSSARY.categories.filter((c) => c.parent === g.id).map((c) => {
                      const list = termsOf(c.id)
                      if (!list.length) return null
                      const open = openCat === c.id
                      return (
                        <div key={c.id} className={`gl-cat ${open ? 'open' : ''}`}>
                          <button aria-expanded={open} onClick={() => setOpenCat(open ? null : c.id)}>{c.name[lang]}<small>{list.length}</small></button>
                          {open && <ul className="gl-terms">{ordered(list).map((x) => <Item key={x.id} x={x} />)}</ul>}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </nav>
            )}
          </div>
        </aside>
        <div className="gl-col">
        {narrow && step}
        {term ? <Article key={term.id} term={term} lang={lang} /> : (
          <article className="panel gl-article">
            <div className="panel-body">
              <h2>{t('Start here', 'С чего начать')}</h2>
              <ol className="gl-path">
                {GLOSSARY.startHere.map((sid) => glossTerm(sid)).filter(Boolean).map((x) => <li key={x!.id}><a href={`#/glossary/${x!.id}`}>{x!.name[lang]}</a><span>{x!.short[lang]}</span></li>)}
              </ol>
            </div>
          </article>
        )}
        {step}
        </div>
      </div>
      {peekTerm && (
        <Sheet onClose={() => setPeek(null)} label={peekTerm.name[lang]} className="gloss-sheet"
          title={<><b>{peekTerm.name[lang]}</b><span className={`gl-level l${peekTerm.level}`}>{GLOSSARY.levels[peekTerm.level][lang]}</span></>}
          foot={<button onClick={() => { location.replace(`#/glossary/${peekTerm.id}`); setPeek(null) }}>{t('Open the article', 'Открыть статью')}</button>}>
          <p>{inline(peekTerm.short[lang], lang, (id) => setPeek(id))}</p>
        </Sheet>
      )}
    </>
  )
}
