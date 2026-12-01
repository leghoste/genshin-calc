// Building blocks shared by the section pages.
import type { ReactNode } from 'react'

export function PageHead({ title, lede, note }: { title: string; lede?: string; note?: string }) {
  return (
    <header className="page-head">
      <h2>{title}</h2>
      {lede && <p>{lede}</p>}
      {note && <p className="preview-note">{note}</p>}
    </header>
  )
}

/** a row of tabs; `value` is the chosen key */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly { key: T; name: string; count?: number }[]; value: T; onChange: (k: T) => void; label: string }) {
  return (
    <div className="tabs page-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} className={value === t.key ? 'on' : ''} onClick={() => onChange(t.key)}>
          {t.name}{t.count !== undefined && <small> {t.count}</small>}
        </button>
      ))}
    </div>
  )
}

export function Panel({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className ?? ''}`}>
      {title && <div className="panel-head">{title}</div>}
      <div className="panel-body">{children}</div>
    </section>
  )
}
