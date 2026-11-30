// A talent table row as the Atlas shows it (data/characters/<key>.json talents.*.rows).
export interface TalentRow { label: { en: string; ru: string }; encoding: string; parts: { index: number; format: string; values: number[] | null }[] }

/** a talent row at a level: the encoding's k-th {{…}} filled with the k-th part's value (percent rows in %).
 *  By order, not by index: the encoding counts the game's raw params, part.index GO's (shifted for some characters,
 *  tools/import-go.mjs PARAM_SHIFT), so looking a part up by the encoding's number found nothing (Clorinde) or the wrong one. */
export function rowText(r: TalentRow, lv: number) {
  let k = 0
  return r.encoding.replace(/\{\{(\d+)[^}]*\}\}/g, () => {
    const p = r.parts[k++]
    // a part whose value the game data lacks has values null
    const v = p?.values?.length ? p.values[Math.min(lv, p.values.length) - 1] : undefined
    if (v === undefined) return '—'
    return p!.format === 'percent' ? (Math.round(v * 1000) / 10).toString() : (Math.round(v * 100) / 100).toString()
  })
}
