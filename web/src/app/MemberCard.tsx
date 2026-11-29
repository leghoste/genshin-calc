import type { Lang, MemberInput, Stats, SubKey } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { KQMS_SUB, liquidCap, SUB_KEYS } from '../core/engine/kqms'
import { recFor } from '../core/recs'
import { KITS } from '../core/kits'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { fmtStat, STAT_LABEL, tr } from './i18n'
import { weaponsFor } from './state'
import type { CondRow } from './calc'

const weapons = weaponsJson as unknown as Record<string, { name: Record<string, string>; rarity: number }>
const sets = setsJson as unknown as Record<string, { name: Record<string, string>; rarities: number[]; setNum: number[] }>

const SANDS = ['hp_', 'atk_', 'def_', 'eleMas', 'enerRech_']
const GOBLET = ['hp_', 'atk_', 'def_', 'eleMas', 'geo_dmg_', 'hydro_dmg_', 'pyro_dmg_', 'electro_dmg_', 'cryo_dmg_', 'anemo_dmg_', 'dendro_dmg_', 'physical_dmg_']
const CIRCLET = ['critRate_', 'critDMG_', 'hp_', 'atk_', 'def_', 'eleMas', 'heal_']
const SHOWN_STATS = ['hp', 'atk', 'def', 'eleMas', 'critRate_', 'critDMG_', 'enerRech_']

export function MemberCard({ lang, index, m, stats, conds, condValue, onChange, onCond, onRemove }: {
  lang: Lang
  index: number
  m: MemberInput
  stats: Stats
  conds: CondRow[]
  condValue: (r: CondRow) => number | boolean | string | undefined
  onChange: (m: MemberInput) => void
  onCond: (key: string, v: number | boolean) => void
  onRemove: () => void
}) {
  const c = getCharacter(m.key)
  const rec = recFor(m.key)
  const set = (patch: Partial<MemberInput>) => onChange({ ...m, ...patch })
  const art = m.artifacts
  const setArt = (patch: Partial<MemberInput['artifacts']>) => set({ artifacts: { ...art, ...patch } })
  const setKey = Object.keys(art.sets)[0] ?? ''
  const fourPc = Object.entries(sets).filter(([, s]) => s.setNum.includes(4) && s.rarities.includes(5)).map(([k]) => k)
  const setOrder = [...rec.sets.filter((k) => sets[k]), ...fourPc.filter((k) => !rec.sets.includes(k)).sort((a, b) => sets[a].name[lang].localeCompare(sets[b].name[lang], lang))]
  const weaponOrder = weaponsFor(c.weaponType, rec.weapons)
  const liquidUsed = SUB_KEYS.reduce((a, k) => a + (art.liquid[k] ?? 0), 0)
  const myConds = conds.filter((r) => r.owner === index)

  return (
    <section className={`member ele-${c.element}`} aria-label={c.name[lang]}>
      <header className="member-head">
        <h3>{c.name[lang]}</h3>
        {!KITS[m.key] && <span className="hint">{tr(lang, 'noKit')}</span>}
        <button className="ghost small" onClick={onRemove}>{tr(lang, 'remove')}</button>
      </header>

      <div className="row">
        <label>{tr(lang, 'level')}
          <select value={m.level} onChange={(e) => set({ level: +e.target.value })}>
            {[90, 95, 100, 80].map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <label>{tr(lang, 'constellation')}
          <select value={m.constellation} onChange={(e) => set({ constellation: +e.target.value })}>
            {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>C{n}</option>)}
          </select>
        </label>
        <label>{tr(lang, 'talents')}
          <span className="talents">
            {(['auto', 'skill', 'burst'] as const).map((tk) => (
              <select key={tk} aria-label={tk} value={m.talents[tk]} onChange={(e) => set({ talents: { ...m.talents, [tk]: +e.target.value } })}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
              </select>
            ))}
          </span>
        </label>
      </div>

      <div className="row">
        <label className="grow">{tr(lang, 'weapon')}
          <select value={m.weapon.key} onChange={(e) => set({ weapon: { ...m.weapon, key: e.target.value, refinement: (weapons[e.target.value]?.rarity ?? 5) <= 4 ? 5 : 1 } })}>
            {weaponOrder.map((k) => (
              <option key={k} value={k}>
                {'★'.repeat(weapons[k].rarity)} {weapons[k].name[lang]}{rec.weapons.includes(k) ? ` · ${tr(lang, 'recommended')}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label>{tr(lang, 'refinement')}
          <select value={m.weapon.refinement} onChange={(e) => set({ weapon: { ...m.weapon, refinement: +e.target.value } })}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>R{n}</option>)}
          </select>
        </label>
      </div>

      <div className="row">
        <label className="grow">{tr(lang, 'artifacts')}
          <select value={setKey} onChange={(e) => setArt({ sets: e.target.value ? { [e.target.value]: 4 } : {} })}>
            <option value="">{tr(lang, 'noSet')}</option>
            {setOrder.map((k) => (
              <option key={k} value={k}>{sets[k].name[lang]}{rec.sets.includes(k) ? ` · ${tr(lang, 'recommended')}` : ''}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="row mains" aria-label={tr(lang, 'mains')}>
        {([['sands', SANDS], ['goblet', GOBLET], ['circlet', CIRCLET]] as const).map(([slot, opts]) => (
          <select key={slot} aria-label={slot} value={art[slot]} onChange={(e) => setArt({ [slot]: e.target.value })}>
            {opts.map((o) => <option key={o} value={o}>{STAT_LABEL[o]?.[lang] ?? o}</option>)}
          </select>
        ))}
      </div>

      <details className="subs">
        <summary>{tr(lang, 'subs')}: {liquidUsed}/20</summary>
        <div className="sub-grid">
          {SUB_KEYS.map((k: SubKey) => (
            <label key={k}>
              <span>{STAT_LABEL[k]?.[lang] ?? k} <small>+{fmtStat(k, KQMS_SUB[k], lang)}</small></span>
              <input
                type="number" min={0} max={liquidCap(art, k)} value={art.liquid[k] ?? 0}
                onChange={(e) => setArt({ liquid: { ...art.liquid, [k]: Math.max(0, Math.min(liquidCap(art, k), +e.target.value || 0)) } })}
              />
            </label>
          ))}
        </div>
      </details>

      <dl className="statline">
        {SHOWN_STATS.map((k) => (
          <div key={k}><dt>{STAT_LABEL[k][lang]}</dt><dd>{fmtStat(k, stats[k] ?? 0, lang)}</dd></div>
        ))}
      </dl>

      {myConds.length > 0 && (
        <fieldset className="conds">
          <legend>{tr(lang, 'buffs')}</legend>
          {myConds.map((r) => <CondControl key={r.key} lang={lang} row={r} value={condValue(r)} onCond={onCond} />)}
        </fieldset>
      )}
    </section>
  )
}

export function CondControl({ lang, row, value, onCond }: {
  lang: Lang
  row: CondRow
  value: number | boolean | string | undefined
  onCond: (key: string, v: number | boolean) => void
}) {
  if (row.def.kind === 'stacks') {
    return (
      <label className="cond">
        <span>{row.label}</span>
        {/* a rotation sets the value per hit, so no single number applies */}
        {row.byRotation ? <select disabled value="-"><option value="-">–</option></select> : (
          <select value={Number(value ?? 0)} onChange={(e) => onCond(row.key, +e.target.value)}>
            {Array.from({ length: (row.def.max ?? 1) + 1 }, (_, i) => <option key={i} value={i}>{row.def.options ? (i ? row.def.options[i - 1][lang] : '–') : i}</option>)}
          </select>
        )}
        {row.byRotation && <em>{tr(lang, 'setByRotation')}</em>}
      </label>
    )
  }
  // a toggle's value may be a fraction 0..1: the buff's average uptime (it counts at that share)
  const frac = typeof value === 'number' ? value : value ? 1 : 0
  const pct = Math.round(frac * 100)
  return (
    <div className="cond">
      <input type="checkbox" checked={frac > 0} disabled={row.byRotation} aria-label={row.label}
        onChange={(e) => onCond(row.key, e.target.checked)} />
      <span>{row.label}</span>
      {row.byRotation ? <em>{tr(lang, 'setByRotation')}{typeof row.dflt === 'number' ? ` · ${tr(lang, 'avgUptime')} ${Math.round(row.dflt * 100)}%` : ''}</em> : (
        <details className="uptime">
          <summary title={tr(lang, 'uptimeHint')}>{pct}%</summary>
          <div className="uptime-menu">
            <label>
              {tr(lang, 'uptime')}
              <input type="range" min={0} max={100} step={5} value={pct}
                onChange={(e) => { const v = +e.target.value / 100; onCond(row.key, v >= 1 ? true : v <= 0 ? false : v) }} />
              <output>{pct}%</output>
            </label>
            {row.dflt !== undefined && (
              <button type="button" onClick={() => onCond(row.key, row.dflt as number | boolean)}>
                {tr(lang, 'uptimeDefault')}: {Math.round((typeof row.dflt === 'number' ? row.dflt : row.dflt ? 1 : 0) * 100)}%
              </button>
            )}
          </div>
        </details>
      )}
    </div>
  )
}
