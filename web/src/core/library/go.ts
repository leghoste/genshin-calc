// Import straight from Genshin Optimizer (frzyc.github.io/genshin-optimizer). GO keeps its database in the browser's
// localStorage on its own page: the active database as one entry per item (char_<Key>, weapon_<n>, artifact_<n>, each
// a GOOD object), the four database slots as gzipped snapshots under extraDatabase_<1-4> (checked on GO's page,
// 3 Dec 2026). No other site can read that storage, so a bookmarklet run on GO's page reads it, turns it into a GOOD
// file and hands it to this site by postMessage, the way the Akasha export does; GO's own Settings > Database >
// Download gives the same file by hand.
import type { Good } from './good'

/** GO's storage (key -> stored string) to a GOOD file. Self-contained on purpose: its source goes into the bookmarklet
 * as it is, so it uses nothing from outside itself. GO keeps one character per Traveler element (TravelerAnemo...);
 * the library keeps one Traveler: the highest level one, under GOOD's key "Traveler" with its element. */
export function goToGood(S: Record<string, string | null>): Good {
  const P = (s: string | null) => { try { return s ? JSON.parse(s) : null } catch { return null } }
  const characters: NonNullable<Good['characters']> = [], weapons: NonNullable<Good['weapons']> = [], artifacts: NonNullable<Good['artifacts']> = []
  let trav: (NonNullable<Good['characters']>[number]) | null = null
  for (const k of Object.keys(S)) {
    const v = P(S[k])
    if (!v || typeof v !== 'object') continue
    if (k.indexOf('char_') === 0 && typeof v.key === 'string') {
      const c = { key: v.key, level: v.level, ascension: v.ascension, constellation: v.constellation || 0, talent: v.talent }
      const m = /^Traveler(Anemo|Geo|Electro|Dendro|Hydro|Pyro|Cryo)$/.exec(v.key)
      if (m) { if (!trav || c.level > trav.level) trav = { ...c, key: 'Traveler', element: m[1] } } else characters.push(c)
    } else if (k.indexOf('weapon_') === 0 && typeof v.key === 'string') {
      weapons.push({ key: v.key, level: v.level, ascension: v.ascension, refinement: v.refinement, location: v.location || '', lock: !!v.lock })
    } else if (k.indexOf('artifact_') === 0 && typeof v.setKey === 'string') {
      artifacts.push({ setKey: v.setKey, slotKey: v.slotKey, rarity: v.rarity, level: v.level, mainStatKey: v.mainStatKey, location: v.location || '', lock: !!v.lock,
        substats: (v.substats || []).filter((s: { key?: string }) => s && s.key) })
    }
  }
  if (trav) characters.push(trav)
  return { format: 'GOOD', version: 2, source: 'Genshin Optimizer', characters, weapons, artifacts }
}

const NK = 'https://leghoste.github.io'
/** The bookmarklet: the active database, or the first database slot with anything in it when the active one is
 * empty; sent to this site's library tab, or saved as genshin-optimizer.json when the tab does not answer. */
export const GO_EXPORT = `javascript:(async()=>{if(!/genshin-optimizer/.test(location.href)){alert('Nukvah: open Genshin Optimizer first / сначала открой Genshin Optimizer');return}const NK='${NK}';const G=${goToGood.toString()};const gz=async b=>{if(b[0]==='{')return b;const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0));return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text()};const S={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);S[k]=localStorage.getItem(k)}const n=x=>x.characters.length+x.weapons.length+x.artifacts.length;let g=G(S);let db=(JSON.parse(S.dbMeta||'{}').name)||('Database '+(S.dbIndex||1));if(!n(g)){for(let i=1;i<=4;i++){const e=S['extraDatabase_'+i];if(!e)continue;try{const s=JSON.parse(await gz(e));const h=G(s);if(n(h)){g=h;db=(JSON.parse(s.dbMeta||'{}').name)||('Database '+i);break}}catch(_){}}}if(!n(g)){alert('Nukvah: Genshin Optimizer has no characters, weapons or artifacts here / в Genshin Optimizer здесь пусто');return}const box=document.createElement('div');box.style.cssText='position:fixed;z-index:2147483647;top:16px;right:16px;max-width:340px;background:#1d1b2e;color:#f3ead6;padding:12px 16px;border-radius:10px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px #000a;border:1px solid #f0cf86';document.body.appendChild(box);const say=t=>{box.textContent='Nukvah: '+t};const sum=db+': '+g.characters.length+' / '+g.weapons.length+' / '+g.artifacts.length;say(sum+' → Nukvah…');const w=window.open(NK+'/nukvah/#/library','nukvah');let ok=false;const ack=e=>{if(e.origin===NK&&e.data==='nukvah-ok')ok=true};window.addEventListener('message',ack);if(w){for(let k=0;k<60&&!ok;k++){try{w.postMessage(g,NK)}catch(_){}await new Promise(r=>setTimeout(r,500))}}window.removeEventListener('message',ack);if(ok){say(sum+' sent / передано');try{w.focus()}catch(_){}}else{const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(g)],{type:'application/json'}));l.download='genshin-optimizer.json';l.click();say('Nukvah did not answer: genshin-optimizer.json is in Downloads / Nukvah не ответил: файл genshin-optimizer.json в «Загрузках»')}setTimeout(()=>box.remove(),10000)})()`
