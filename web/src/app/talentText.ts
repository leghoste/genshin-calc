// A talent table row as the Atlas shows it (data/characters/<key>.json talents.*.rows).
export interface TalentRow { label: { en: string; ru: string }; encoding: string; parts: { index: number; format: string; values: number[] | null }[] }

/** a talent row at a level: the encoding's {{i, …}} filled with part i's value (percent rows in %) */
export function rowText(r: TalentRow, lv: number) {
  return r.encoding.replace(/\{\{(\d+)[^}]*\}\}/g, (_, i) => {
    const p = r.parts.find((x) => x.index === +i)
    // a part whose value the game data lacks (Mona's and Vesna's Skill CD, Mona's Omen bonus) has values null
    const v = p?.values?.length ? p.values[Math.min(lv, p.values.length) - 1] : undefined
    if (v === undefined) return '—'
    return p!.format === 'percent' ? (Math.round(v * 1000) / 10).toString() : (Math.round(v * 100) / 100).toString()
  })
}
