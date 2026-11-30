// The GOOD import wizard (spec §3.3): what a file adds to the library, what it upgrades (was → now), what it leaves
// as it was, what the library has that the file lacks (marked, never deleted here), and the "As in the game" builds
// it changes. The player unticks what they do not want; the rest is applied in one save.
import { useState } from 'react'
import type { Lang } from '../core/engine/types'
import { applyImport, planImport, readGood, siteKey, type ImportPlan } from '../core/library/good'
import type { Library } from '../core/library/types'
import { getCharacter } from '../core/engine/registry'
import charIndex from '../data/characterIndex.json'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { STAT_LABEL } from './i18n'

const KNOWN = new Set((charIndex as { key: string }[]).map((c) => c.key))
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string> }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string> }>
const SLOT: Record<string, Record<Lang, string>> = { flower: { en: 'Flower', ru: 'Цветок' }, plume: { en: 'Plume', ru: 'Перо' }, sands: { en: 'Sands', ru: 'Часы' }, goblet: { en: 'Goblet', ru: 'Кубок' }, circlet: { en: 'Circlet', ru: 'Корона' } }

export function planFromText(lib: Library, text: string): ImportPlan {
  return planImport(lib, readGood(text), (k) => KNOWN.has(k))
}

export function ImportWizard({ lang, lib, plan: plan0, onApply, onClose }: { lang: Lang; lib: Library; plan: ImportPlan; onApply: (l: Library) => void; onClose: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [plan, setPlan] = useState(plan0)
  const flip = (list: 'chars' | 'weapons' | 'arts' | 'ingame', i: number) =>
    setPlan((p) => ({ ...p, [list]: (p[list] as { accept: boolean }[]).map((x, j) => (j === i ? { ...x, accept: !x.accept } : x)) }))
  const charName = (k: string) => { try { return getCharacter(k).name[lang] } catch { return k } }
  const charLine = (c: ImportPlan['chars'][number]) => `${charName(siteKey(c.file))}: ${t('Lv.', 'Ур.')} ${c.file.level} · C${c.file.constellation ?? 0} · ${c.file.talent?.auto}/${c.file.talent?.skill}/${c.file.talent?.burst}`
  const wLine = (w: { key: string; level: number; refinement: number }) => `${weapons[w.key]?.name[lang] ?? w.key} ${t('Lv.', 'Ур.')} ${w.level} R${w.refinement}`
  const aLine = (a: { setKey: string; slotKey: string; level: number; mainStatKey: string }) => `${sets[a.setKey]?.name[lang] ?? a.setKey} · ${SLOT[a.slotKey]?.[lang] ?? a.slotKey} +${a.level} · ${STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey}`
  const subs = (a: { substats?: { key: string; value: number }[] }) => (a.substats ?? []).map((s) => `${STAT_LABEL[s.key]?.[lang] ?? s.key} ${s.value}`).join(', ')

  const groups = [
    { list: 'chars' as const, title: t('Characters', 'Персонажи'), line: charLine, oldLine: (o: ImportPlan['chars'][number]['old']) => o && `${t('Lv.', 'Ур.')} ${o.level} · C${o.constellation} · ${o.talent.auto}/${o.talent.skill}/${o.talent.burst}` },
    { list: 'weapons' as const, title: t('Weapons', 'Оружие'), line: (w: ImportPlan['weapons'][number]) => wLine(w.file), oldLine: (o: ImportPlan['weapons'][number]['old']) => o && wLine(o) },
    { list: 'arts' as const, title: t('Artifacts', 'Артефакты'), line: (a: ImportPlan['arts'][number]) => `${aLine(a.file)}: ${subs(a.file)}`, oldLine: (o: ImportPlan['arts'][number]['old']) => o && `+${o.level}: ${subs(o)}` },
  ]
  const count = (k: 'new' | 'upgrade' | 'same') => [...plan.chars, ...plan.weapons, ...plan.arts].filter((x) => x.kind === k).length
  const ingame = plan.ingame.filter((x) => x.changed)

  return (
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label={t('Import', 'Импорт')}>
      <div className="import-box wizard">
        <h2>{t('Import into the library', 'Импорт в библиотеку')}</h2>
        <p className="wiz-sum">
          {t('New', 'Новое')}: <b>{count('new')}</b> · {t('Upgraded', 'Улучшено')}: <b>{count('upgrade')}</b> · {t('Unchanged', 'Без изменений')}: <b>{count('same')}</b>
          {plan.gone.length > 0 && <> · {t('Not in the file', 'Нет в файле')}: <b>{plan.gone.length}</b></>}
        </p>
        {plan.skipped.length > 0 && <p className="warn">{t('Not on this site (skipped)', 'Нет на сайте (пропущены)')}: {plan.skipped.join(', ')}</p>}
        {groups.map((g) => {
          const items = (plan[g.list] as { kind: string; accept: boolean; choices?: string[] }[]).map((x, i) => ({ x, i })).filter(({ x }) => x.kind !== 'same')
          if (!items.length) return null
          return (
            <details key={g.list} open={items.length <= 30}>
              <summary>{g.title}: {items.length}</summary>
              <ul className="wiz-list">
                {items.map(({ x, i }) => {
                  const it = (plan[g.list] as never[])[i]
                  return (
                    <li key={i} className={x.kind}>
                      <label><input type="checkbox" checked={x.accept} onChange={() => flip(g.list, i)} />
                        <span className="tag">{x.kind === 'new' ? t('new', 'новое') : t('upgrade', 'улучшение')}</span>
                        <span>{(g.line as (v: never) => string)(it)}{x.kind === 'upgrade' && <small> ← {(g.oldLine as (v: never) => string | undefined)((it as { old: never }).old)}</small>}
                          {x.choices && <small className="warn"> {t('several pieces could be this one; the first is taken', 'это мог быть один из нескольких; взят первый')}</small>}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </details>
          )
        })}
        {ingame.length > 0 && (
          <details open>
            <summary>{t('"As in the game" builds', 'Сборки «Как в игре»')}: {ingame.length}</summary>
            <ul className="wiz-list">
              {plan.ingame.map((x, i) => x.changed && (
                <li key={i}><label><input type="checkbox" checked={x.accept} onChange={() => flip('ingame', i)} />
                  <span>{charName(x.charKey)}: {x.buildId ? t('wears other gear in the game now', 'в игре теперь другая экипировка') : t('a new build from what they wear', 'новая сборка из того, что надето')}</span></label></li>
              ))}
            </ul>
          </details>
        )}
        {(plan.builds ?? []).length > 0 && (
          <details open>
            <summary>{t('Saved builds in the file', 'Сохранённые сборки в файле')}: {plan.builds.length}</summary>
            <ul className="wiz-list">
              {plan.builds.map((b, i) => (
                <li key={i}><label><input type="checkbox" checked={b.accept} onChange={() => setPlan((p) => ({ ...p, builds: p.builds.map((x, j) => (j === i ? { ...x, accept: !x.accept } : x)) }))} />
                  <span>{charName(b.charKey)}: {b.name || '—'}</span></label></li>
              ))}
            </ul>
          </details>
        )}
        {plan.gone.length > 0 && <p className="wiz-note">{t('Items the file does not have stay in the library, marked; the library page can remove them.', 'То, чего нет в файле, остаётся в библиотеке с пометкой; убрать можно на странице библиотеки.')}</p>}
        <div className="import-actions">
          <button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button>
          <button onClick={() => onApply(applyImport(lib, plan))}>{t('Import', 'Импортировать')}</button>
        </div>
      </div>
    </div>
  )
}
