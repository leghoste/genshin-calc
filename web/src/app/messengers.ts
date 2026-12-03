// Where a reader can tell Max about a problem (data/site.json): his Discord, and his Telegram since Discord cut messages
// from strangers (Max, 2026-12-03). The report window (app/ReportRedirect.tsx) lets the reader pick one and remembers it,
// so the footer link and the error screen lead to the same place next time.
import site from '../data/site.json'
import { DiscordMark, TelegramMark } from './marks'

export type Via = 'discord' | 'telegram'

/** each messenger: the address, the name, the handle for a link's tooltip, its mark */
export const VIA: Record<Via, { url: string; name: string; tag: string; Mark: typeof DiscordMark }> = {
  discord: { url: site.discord.contact, name: 'Discord', tag: site.discord.tag, Mark: DiscordMark },
  telegram: { url: site.telegram.contact, name: 'Telegram', tag: `@${site.telegram.tag}`, Mark: TelegramMark },
}

/** the messengers with an address, in the order the window shows them */
export const VIAS = (Object.keys(VIA) as Via[]).filter((v) => VIA[v].url)

const KEY = 'nukvah.reportVia'

/** the messenger the reader picked last time; Discord the first time */
export function reportVia(): Via {
  try {
    const v = localStorage.getItem(KEY) as Via | null
    if (v && VIAS.includes(v)) return v
  } catch { /* storage blocked: the first one */ }
  return VIAS[0]
}

export function saveVia(v: Via) {
  try { localStorage.setItem(KEY, v) } catch { /* storage blocked: the choice lasts while the window is open */ }
}
