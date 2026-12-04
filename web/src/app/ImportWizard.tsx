// The GOOD import wizard (spec §3.3): what a file adds to the library, what it upgrades (was → now), what it leaves
// as it was, what the library has that the file lacks (marked, never deleted here), and the "As in the game" builds
// it changes. The player unticks what they do not want; the rest is applied in one save.
import { useState } from 'react'
import { useBackdropClose } from './backdrop'
import type { Lang } from '../core/engine/types'
import { applyImport, planImport, readGood, siteKey, type Good, type ImportPlan } from '../core/library/good'
import { akashaToGood, readAkasha, type AkashaExport } from '../core/library/akasha'
import { fromGo } from '../core/library/go'
import type { Library } from '../core/library/types'
import { getCharacter } from '../core/engine/registry'
import charIndex from '../data/characterIndex.json'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { STAT_LABEL } from './i18n'
import { ArtifactIcon, imgUrl, Tile } from './icons'
import type { ReactNode } from 'react'

const KNOWN = new Set((charIndex as { key: string }[]).map((c) => c.key))
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string> }>
const SLOT: Record<string, Record<Lang, string>> = { flower: { en: 'Flower', ru: 'Цветок' }, plume: { en: 'Plume', ru: 'Перо' }, sands: { en: 'Sands', ru: 'Часы' }, goblet: { en: 'Goblet', ru: 'Кубок' }, circlet: { en: 'Circlet', ru: 'Корона' } }

/** an Akasha export (the builds the player kept) as an import plan */
export function planFromAkasha(lib: Library, x: AkashaExport): ImportPlan {
  const { good, unknown } = akashaToGood(x)
  const plan = planImport(lib, good, (k) => KNOWN.has(k))
  return { ...plan, skipped: [...plan.skipped, ...unknown] }
}

/** a GOOD file, or an Akasha export made by the bookmarklet (core/library/akasha.ts) */
export function planFromText(lib: Library, text: string): ImportPlan {
  if (text.slice(0, 200).includes('nukvah-akasha')) return planFromAkasha(lib, readAkasha(text))
  return planFromGood(lib, fromGo(readGood(text)))
}

/** a GOOD file already read (another device's library in a transfer, app/transfer.ts) */
export const planFromGood = (lib: Library, good: Good): ImportPlan => planImport(lib, good, (k) => KNOWN.has(k), { weapon: (k) => !!weapons[k], set: (k) => !!sets[k] })

const ruTeams = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'отряд' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'отряда' : 'отрядов')

/** `teams`: the calculator's saved teams in the file (they come in with the import); `title` and `action` name
 * where it comes from and what applying does when that is not a file (a transfer from another device) */
export function ImportWizard({ lang, lib, plan: plan0, teams = 0, title, action, onApply, onClose }: { lang: Lang; lib: Library; plan: ImportPlan; teams?: number; title?: string; action?: string; onApply: (l: Library) => void; onClose: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [plan, setPlan] = useState(plan0)
  // a file is often a part of the account (GO, Akasha, Enka): hiding what it lacks is the player's call, off by default
  const [markGone, setMarkGone] = useState(false)
  const backdrop = useBackdropClose(onClose)
  const flip = (list: 'chars' | 'weapons' | 'arts' | 'ingame', i: number) =>
    setPlan((p) => ({ ...p, [list]: (p[list] as { accept: boolean }[]).map((x, j) => (j === i ? { ...x, accept: !x.accept } : x)) }))
  const charName = (k: string) => { try { return getCharacter(k).name[lang] } catch { return k } }
  const charLine = (c: ImportPlan['chars'][number]) => `${charName(siteKey(c.file))}: ${t('Lv.', 'Ур.')} ${c.file.level} · C${c.file.constellation ?? 0} · ${c.file.talent?.auto}/${c.file.talent?.skill}/${c.file.talent?.burst}`
  const wLine = (w: { key: string; level: number; refinement: number }) => `${weapons[w.key]?.name[lang] ?? w.key} ${t('Lv.', 'Ур.')} ${w.level} R${w.refinement}`
  const aLine = (a: { setKey: string; slotKey: string; level: number; mainStatKey: string }) => `${sets[a.setKey]?.name[lang] ?? a.setKey} · ${SLOT[a.slotKey]?.[lang] ?? a.slotKey} +${a.level} · ${STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey}`
  const subs = (a: { substats?: { key: string; value: number }[] }) => (a.substats ?? []).map((s) => `${STAT_LABEL[s.key]?.[lang] ?? s.key} ${s.value}`).join(', ')

  const groups = [
    { list: 'chars' as const, title: t('Characters', 'Персонажи'), icon: (c: ImportPlan['chars'][number]): ReactNode => KNOWN.has(siteKey(c.file)) && <img className="side" src={imgUrl('s', siteKey(c.file))} alt="" width={30} height={30} />, line: charLine, oldLine: (o: ImportPlan['chars'][number]['old']) => o && `${t('Lv.', 'Ур.')} ${o.level} · C${o.constellation} · ${o.talent.auto}/${o.talent.skill}/${o.talent.burst}` },
    { list: 'weapons' as const, title: t('Weapons', 'Оружие'), icon: (w: ImportPlan['weapons'][number]): ReactNode => weapons[w.file.key] && <Tile src={imgUrl('w', w.file.key)} rarity={weapons[w.file.key].rarity} size={30} />, line: (w: ImportPlan['weapons'][number]) => wLine(w.file), oldLine: (o: ImportPlan['weapons'][number]['old']) => o && wLine(o) },
    { list: 'arts' as const, title: t('Artifacts', 'Артефакты'), icon: (a: ImportPlan['arts'][number]): ReactNode => sets[a.file.setKey] && <span className={`tile r${a.file.rarity}`} style={{ width: 30, height: 30 }}><ArtifactIcon set={a.file.setKey} slot={a.file.slotKey as 'flower'} size={30} /></span>, line: (a: ImportPlan['arts'][number]) => `${aLine(a.file)}: ${subs(a.file)}`, oldLine: (o: ImportPlan['arts'][number]['old']) => o && `+${o.level}: ${subs(o)}` },
  ]
  const count = (k: 'new' | 'upgrade' | 'same') => [...plan.chars, ...plan.weapons, ...plan.arts].filter((x) => x.kind === k).length
  const ingame = plan.ingame.filter((x) => x.changed)

  return (
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label={t('Import', 'Импорт')} {...backdrop}>
      <div className="import-box wizard">
        <h2>{title ?? t('Import into the library', 'Импорт в библиотеку')}</h2>
        <div className="wiz-sum">
          <span className="new"><b>{count('new')}</b>{t('new', 'новое')}</span>
          <span className="upgrade"><b>{count('upgrade')}</b>{t('upgraded', 'улучшено')}</span>
          <span><b>{count('same')}</b>{t('unchanged', 'без изменений')}</span>
          {teams > 0 && <span className="new"><b>{teams}</b>{t(teams === 1 ? 'team' : 'teams', ruTeams(teams))}</span>}
          {plan.gone.length > 0 && markGone && <span className="gone"><b>{plan.gone.length}</b>{t('not in the file', 'нет в файле')}</span>}
        </div>
        <div className="wiz-body">
        {plan.stubWeapons && <p className="warn">{t(`Instead of weapons the file has stand-ins: ${plan.stubWeapons} level 1 starters, one per character. A scanner writes them when it did not read the weapons. They are skipped and the characters keep the weapons they had. The real ones can come in a separate file with the weapon scan: an import changes only the sections the file has.`, `В файле вместо оружия заглушки: ${plan.stubWeapons} стартовых 1★ первого уровня, по одному на персонажа. Так пишет сканер, если не считал оружие. Они пропущены, у персонажей остаётся прежнее оружие. Настоящее можно добавить отдельным файлом со сканом оружия: импорт меняет только те разделы, что есть в файле.`)}</p>}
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
                        <span className="wiz-icon">{(g.icon as (v: never) => ReactNode)(it)}</span>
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
                <li key={i} className="plain"><label><input type="checkbox" checked={x.accept} onChange={() => flip('ingame', i)} />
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
                <li key={i} className="plain"><label><input type="checkbox" checked={b.accept} onChange={() => setPlan((p) => ({ ...p, builds: p.builds.map((x, j) => (j === i ? { ...x, accept: !x.accept } : x)) }))} />
                  <span>{charName(b.charKey)}: {b.name || '—'}</span></label></li>
              ))}
            </ul>
          </details>
        )}
        {plan.gone.length > 0 && (
          <div className="wiz-gone">
            <label><input type="checkbox" checked={markGone} onChange={() => setMarkGone(!markGone)} />
              <span>{t(`Hide what the file lacks (${plan.gone.length})`, `Скрыть то, чего нет в файле (${plan.gone.length})`)}</span></label>
            <p className="wiz-note">{t('Only for a file with the whole account from the same source, such as a fresh Inventory Kamera scan. Hidden items stay in the library and come back with "Bring back".', 'Только если в файле весь аккаунт из того же источника, например свежий скан Inventory Kamera. Скрытое остаётся в библиотеке и возвращается кнопкой «Вернуть».')}</p>
          </div>
        )}
        </div>
        <div className="import-actions">
          <button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button>
          <button onClick={() => onApply(applyImport(lib, markGone ? plan : { ...plan, gone: [] }))}>{action ?? t('Import', 'Импортировать')}</button>
        </div>
      </div>
    </div>
  )
}
