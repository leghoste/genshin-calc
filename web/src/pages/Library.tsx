// Library: the player's own characters, weapons, artifacts and saved builds.
// Preview: nothing is stored yet. The cards show the intended layout on sample content taken from the team presets.
import { useMemo, useState } from 'react'
import type { Lang, MemberInput } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { PRESETS } from '../core/presets'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { ArtifactIcon, GameElement, imgUrl, SLOT_CELLS, TalentIcon, Tile } from '../app/icons'
import { STAT_LABEL } from '../app/i18n'
import { PageHead, Panel, Tabs } from './parts'

type Kind = 'chars' | 'weapons' | 'artifacts' | 'builds'
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string> }>
const SLOT_NAME: Record<string, Record<Lang, string>> = {
  flower: { en: 'Flower', ru: 'Цветок' }, plume: { en: 'Plume', ru: 'Перо' }, sands: { en: 'Sands', ru: 'Часы' }, goblet: { en: 'Goblet', ru: 'Кубок' }, circlet: { en: 'Circlet', ru: 'Корона' },
}

export function Library({ lang, onOpenCalc }: { lang: Lang; onOpenCalc: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [kind, setKind] = useState<Kind>('chars')
  // sample content: the members of the first presets, each character once
  const { members, builds } = useMemo(() => {
    const seen = new Set<string>()
    const members: MemberInput[] = []
    const builds = PRESETS.slice(0, 6).map((p) => ({ id: p.id, name: p.name, members: p.team().members }))
    for (const b of builds) for (const m of b.members) if (!seen.has(m.key) && members.length < 12) { seen.add(m.key); members.push(m) }
    return { members, builds }
  }, [])
  const pieces = members.slice(0, 2).flatMap((m) => {
    const set = Object.keys(m.artifacts.sets)[0]
    return set ? SLOT_CELLS.map((slot) => ({ set, slot, main: slot === 'flower' ? 'hp' : slot === 'plume' ? 'atk' : m.artifacts[slot as 'sands' | 'goblet' | 'circlet'], owner: m.key })) : []
  })

  return (
    <>
      <PageHead title={t('Allogenes', 'Аллогены')}
        lede={t('My characters & gear. Your own account: characters, weapons, artifacts and the builds you saved, ready to drop into the calculator.', 'Мои персонажи и снаряжение. Твой аккаунт: персонажи, оружие, артефакты и сохранённые сборки, которые можно сразу подставить в калькулятор.')}
        note={t('Preview of the section. Nothing is stored yet: the cards below are samples from the team presets, shown for the layout.', 'Макет раздела. Пока ничего не хранится: карточки ниже взяты из готовых отрядов как пример вёрстки.')} />
      <div className="page-bar">
        <Tabs label={t('Kind', 'Вид')} value={kind} onChange={setKind} tabs={[
          { key: 'chars', name: t('My characters', 'Мои персонажи') }, { key: 'weapons', name: t('My weapons', 'Моё оружие') },
          { key: 'artifacts', name: t('My artifacts', 'Мои артефакты') }, { key: 'builds', name: t('My builds', 'Мои сборки') },
        ]} />
        <span className="bar-gap" />
        <button disabled title={t('Coming with the section', 'Появится вместе с разделом')}>{t('Import account (GOOD)', 'Импорт аккаунта (GOOD)')}</button>
        <button className="ghost on-dark" disabled title={t('Coming with the section', 'Появится вместе с разделом')}>{t('Export', 'Экспорт')}</button>
      </div>

      <Panel>
        {kind === 'chars' && (
          <div className="lib-grid">
            {members.map((m) => {
              const c = getCharacter(m.key)
              const set = Object.keys(m.artifacts.sets)[0]
              return (
                <article key={m.key} className="lib-card">
                  <span className="sample">{t('sample', 'пример')}</span>
                  <Tile src={imgUrl('c', m.key)} rarity={c.rarity} size={84} />
                  <div className="lib-main">
                    <h3><GameElement element={c.element} size={18} /> {c.name[lang]}</h3>
                    <p>{t('Lv.', 'Ур.')} {m.level} · C{m.constellation}</p>
                    <div className="lib-talents">
                      {(['auto', 'skill', 'burst'] as const).map((k) => <span key={k}><TalentIcon char={m.key} cell={k} weaponType={c.weaponType} size={24} element={c.element} />{m.talents[k]}</span>)}
                    </div>
                  </div>
                  <div className="lib-gear">
                    <Tile src={imgUrl('w', m.weapon.key)} rarity={weapons[m.weapon.key]?.rarity ?? 4} size={40} />
                    {set && <span className="tile r5" style={{ width: 40, height: 40 }}><ArtifactIcon set={set} size={40} /></span>}
                  </div>
                </article>
              )
            })}
            <button className="lib-add" disabled><span className="plus" aria-hidden="true">+</span>{t('Add a character', 'Добавить персонажа')}</button>
          </div>
        )}

        {kind === 'weapons' && (
          <div className="lib-grid">
            {members.map((m) => {
              const w = weapons[m.weapon.key]
              return (
                <article key={m.key} className="lib-card">
                  <span className="sample">{t('sample', 'пример')}</span>
                  <Tile src={imgUrl('w', m.weapon.key)} rarity={w?.rarity ?? 4} size={84} />
                  <div className="lib-main">
                    <h3>{w?.name[lang] ?? m.weapon.key}</h3>
                    <span className={`stars r${w?.rarity ?? 4}`}>{'★'.repeat(w?.rarity ?? 4)}</span>
                    <p>{t('Lv.', 'Ур.')} {m.weapon.level} · R{m.weapon.refinement}</p>
                  </div>
                  <div className="lib-gear"><img className="side" src={imgUrl('s', m.key)} alt="" width={36} height={36} title={getCharacter(m.key).name[lang]} /></div>
                </article>
              )
            })}
            <button className="lib-add" disabled><span className="plus" aria-hidden="true">+</span>{t('Add a weapon', 'Добавить оружие')}</button>
          </div>
        )}

        {kind === 'artifacts' && (
          <div className="lib-grid art">
            {pieces.map((p, i) => (
              <article key={i} className="lib-card art">
                <span className="sample">{t('sample', 'пример')}</span>
                <span className="tile r5" style={{ width: 64, height: 64 }}><ArtifactIcon set={p.set} slot={p.slot} size={64} /></span>
                <div className="lib-main">
                  <h3>{SLOT_NAME[p.slot][lang]} <small>+20</small></h3>
                  <p>{sets[p.set]?.name[lang]}</p>
                  <p className="main-stat">{STAT_LABEL[p.main]?.[lang] ?? p.main}</p>
                  {/* substats are not known for the samples: lines stand in for the four rows */}
                  <div className="skeleton" aria-hidden="true"><i /><i /><i /><i /></div>
                </div>
                <div className="lib-gear"><img className="side" src={imgUrl('s', p.owner)} alt="" width={30} height={30} /></div>
              </article>
            ))}
            <button className="lib-add" disabled><span className="plus" aria-hidden="true">+</span>{t('Add an artifact', 'Добавить артефакт')}</button>
          </div>
        )}

        {kind === 'builds' && (
          <ul className="build-list">
            {builds.map((b) => (
              <li key={b.id}>
                <span className="sample">{t('sample', 'пример')}</span>
                <span className="pool-faces">{b.members.map((m) => <img key={m.key} src={imgUrl('s', m.key)} alt="" width={40} height={40} />)}</span>
                <div className="lib-main">
                  <h3>{b.name[lang]}</h3>
                  <p>{b.members.map((m) => getCharacter(m.key).name[lang]).join(', ')}</p>
                </div>
                <button className="ghost" onClick={onOpenCalc}>{t('Open the calculator', 'Открыть калькулятор')}</button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
