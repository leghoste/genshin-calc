// The Traveler's Russian name follows the look chosen for the portraits (Max, 2026-12-02): «Путешественница» for
// Lumine, «Путешественник» for Aether; English stays "Traveler". The names in the data become getters, so every list,
// picker and card follows a switch (the app draws everything again on 'traveler-look'). Imported first by main.tsx.
import charIndex from '../data/characterIndex.json'
import { getCharacter } from '../core/engine/registry'
import { travelerRu } from './icons'

function follow(name: Record<string, string>) {
  const base = name.ru
  if (!base?.startsWith('Путешественник')) return
  Object.defineProperty(name, 'ru', { get: () => base.replace('Путешественник', travelerRu()), enumerable: true, configurable: true })
}
for (const c of charIndex as { key: string; name: Record<string, string> }[]) {
  if (!c.key.startsWith('Traveler')) continue
  follow(c.name)
  follow(getCharacter(c.key).name)
}
