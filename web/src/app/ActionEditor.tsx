// Timeline stage 5: the preset's actions in order, to delete, duplicate and move. The rotation is rebuilt from them
// (core/presets/edit.ts): hits follow their action, gaps come from gcsim's run or the cancel tables.
import type { Unit } from '../core/presets/edit'
import { getCharacter } from '../core/engine/registry'
import type { Lang, MemberInput } from '../core/engine/types'

const ACT: Record<string, { en: string; ru: string }> = {
  skill: { en: 'E', ru: 'E' }, 'skill[hold=1]': { en: 'hold E', ru: 'E (удерж.)' }, burst: { en: 'Q', ru: 'Q' },
  charge: { en: 'CA', ru: 'заряж.' }, aim: { en: 'aim', ru: 'прицел' }, high_plunge: { en: 'plunge', ru: 'падение' },
  low_plunge: { en: 'low plunge', ru: 'низкое падение' }, dash: { en: 'dash', ru: 'рывок' }, attack: { en: 'N1', ru: 'N1' },
}
const shortName = (n: string) => { const w = n.split(' '); if (n.length <= 10) return n; return /^(Shogun|Сёгун)$/.test(w.at(-1)!) ? w[0] : w.at(-1)! }
const actLabel = (a: string, lang: Lang) => (a.startsWith('attack:') ? `N${a.split(':')[1]}` : ACT[a]?.[lang] ?? a)

export function ActionEditor({ units, order, starts, members, lang, eleColor, onChange }: {
  units: Unit[]
  order: number[]
  starts?: number[]
  members: MemberInput[]
  lang: Lang
  eleColor: Record<string, string>
  onChange: (order: number[] | null) => void
}) {
  const edited = order.length !== units.length || order.some((u, i) => u !== i)
  const move = (i: number, d: number) => { const o = [...order]; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; onChange(o) }
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  return (
    <div className="actions-edit">
      <div className="actions-head">
        <b>{t('Actions', 'Действия')}</b>
        <span>{t('Delete, duplicate or move an action: its hits and buffs move with it, timing from gcsim and the cancel tables. Energy is not modelled.',
          'Удалите, повторите или передвиньте действие: его удары и баффы едут вместе с ним, тайминги из gcsim и таблиц отмен. Энергия не учитывается.')}</span>
        {edited && <button onClick={() => onChange(null)}>{t('↺ as in gcsim', '↺ как в gcsim')}</button>}
      </div>
      <ol>
        {order.map((u, i) => {
          const U = units[u]
          const c = getCharacter(members[U.member].key)
          return (
            <li key={i} style={{ borderColor: eleColor[c.element] }} title={starts ? `${(starts[i] / 60).toFixed(2)} s` : undefined}>
              <span className="who">{shortName(c.name[lang])}</span> {actLabel(U.a, lang)}
              <span className="ctl">
                <button aria-label={t('earlier', 'раньше')} onClick={() => move(i, -1)} disabled={i === 0}>◀</button>
                <button aria-label={t('later', 'позже')} onClick={() => move(i, 1)} disabled={i === order.length - 1}>▶</button>
                <button aria-label={t('repeat', 'повторить')} onClick={() => onChange([...order.slice(0, i + 1), u, ...order.slice(i + 1)])}>⧉</button>
                <button aria-label={t('delete', 'удалить')} onClick={() => onChange(order.filter((_, j) => j !== i))} disabled={order.length === 1}>✕</button>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
