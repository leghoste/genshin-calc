// Results panel analytics: the rotation's damage split by element and by attack type, and its biggest sources.
import { useMemo, useState } from 'react'
import type { RotationResult } from '../core/engine/rotation'
import type { Lang, MemberInput } from '../core/engine/types'
import { breakdown, ELEMENT_LABEL, MOVE_COLOR, MOVE_LABEL, type MoveKind, type Part } from './breakdown'
import { fmtShort } from './i18n'
import { GameElement, imgUrl } from './icons'
import { Fold } from './Fold'

function Split({ title, parts, total, color, label, perRot, lang }: {
  title: string
  parts: Part[]
  total: number
  color: (k: string) => string
  label: (k: string) => string
  perRot: number
  lang: Lang
}) {
  return (
    <section className="split">
      <h2>{title}</h2>
      <div className="stack" role="img" aria-label={parts.map((p) => `${label(p.key)} ${((p.dmg / total) * 100).toFixed(1)}%`).join(', ')}>
        {parts.map((p) => <span key={p.key} style={{ width: `${(p.dmg / total) * 100}%`, background: color(p.key) }} title={`${label(p.key)}: ${fmtShort(p.dmg / perRot, lang)}`} />)}
      </div>
      <ul className="legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="swatch" style={{ background: color(p.key) }} />
            <span className="legend-name">{label(p.key)}</span>
            <span className="num">{fmtShort(p.dmg / perRot, lang)}</span>
            <span className="num pct">{((p.dmg / total) * 100).toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Analytics({ sim, members, perRot, lang, eleColor, detail }: {
  /** open the list of damage sources */
  detail: boolean
  sim: RotationResult
  members: MemberInput[]
  perRot: number
  lang: Lang
  eleColor: Record<string, string>
}) {
  const b = useMemo(() => breakdown(sim, members, lang), [sim, members, lang])
  const [all, setAll] = useState(false)
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const shown = all ? b.sources : b.sources.slice(0, 8)
  const top = b.sources[0]?.dmg ?? 1
  return (
    <>
      <div className="splits">
        <Split title={t('By element', 'По элементам')} parts={b.byElement} total={sim.total} perRot={perRot} lang={lang}
          color={(k) => eleColor[k] ?? '#70788a'} label={(k) => ELEMENT_LABEL[k]?.[lang] ?? k} />
        <Split title={t('By attack type', 'По типам атак')} parts={b.byMove} total={sim.total} perRot={perRot} lang={lang}
          color={(k) => MOVE_COLOR[k as MoveKind]} label={(k) => MOVE_LABEL[k as MoveKind][lang]} />
      </div>
      <Fold open={detail} className="sources" title={t('Biggest damage sources', 'Главные источники урона')} note={b.sources[0] ? `${b.sources[0].label}, ${((b.sources[0].dmg / sim.total) * 100).toFixed(0)}%` : undefined}>
        <table>
          <tbody>
            {shown.map((s) => (
              <tr key={`${s.member}-${s.id}`}>
                <td className="src-who"><img className="side" src={imgUrl('s', members[s.member].key)} alt="" width={24} height={24} /></td>
                <td className="src-ele"><GameElement element={s.element} size={18} title={ELEMENT_LABEL[s.element]?.[lang]} /></td>
                <td className="src-label">
                  {s.label}{Math.round(s.count / perRot) > 1 && <small> ×{Math.round(s.count / perRot)}</small>}
                  <span className="hit-bar" style={{ width: `${(s.dmg / top) * 100}%`, background: eleColor[s.element] }} />
                </td>
                <td className="num">{fmtShort(s.dmg / perRot, lang)}</td>
                <td className="num pct">{((s.dmg / sim.total) * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        {b.sources.length > 8 && (
          <button className="ghost small more" onClick={() => setAll(!all)}>
            {all ? t('Show the top 8', 'Показать первые 8') : t(`Show all ${b.sources.length}`, `Показать все ${b.sources.length}`)}
          </button>
        )}
      </Fold>
    </>
  )
}
