# Enemies section: data and portraits

Everything the Enemies section needs is in; nothing on the page uses it yet (`web/src/pages/Enemies.tsx` is still the
preview on `data/enemies.json`).

## Files

| File | What |
| --- | --- |
| `web/src/data/enemyGallery.json` (490 KB) | 358 enemies: every combat entry of the in-game Living Beings archive |
| `web/src/data/enemyGallery.text.json` (660 KB) | descriptions and in-game tips, en + ru, keyed by `key`; load on demand |
| `web/src/app/enemyGallery.ts` | types, `GALLERY`, `galleryEnemy(key)`, `statsAt(variant, level)`, `asTarget(enemy)`, `loadEnemyText()` |
| `web/public/img/e/<key>.webp` | portrait, 128 px (grid tiles) |
| `web/public/img/el/<key>.webp` | portrait, 256 px (the card) |
| `web/src/data/enemies.json` | the calculator's picker list, now all 358 (was 312; the 312 are unchanged) |
| `tools/enemies/REPORT.md` | what was checked against what, and every disagreement |

`key` is the same key the picker and `team.enemy.kind` use, so a gallery card and a picker entry are the same enemy.

## One enemy

```ts
const e = galleryEnemy('pyroregisvine')!
e.name[lang]; e.title?.[lang]; e.specialName?.[lang]      // archive name, title, the archive's subtitle
e.family; e.familyName[lang]                               // archive section (BOSS, ELEMENTAL, ... BEAST) as the game names it
e.tier                                                     // common | elite | boss | weekly | quest | special (wiki)
e.since                                                    // '1.0', '6.3' (Luna IV) ...
`${import.meta.env.BASE_URL}img/${e.imgLarge}`             // portrait

const v = e.variants[e.primary]                            // default variant (the open-world one)
statsAt(v, level)                                          // { hp, atk, def } at level 1..200 (game curves)
v.res                                                      // RES per element as the game data hold it
e.immune                                                   // ['dendro'] - no damage at all (slimes, Andrius, hypostases...)
e.states                                                   // RES by state: [{ state, res, table?, data? }] (see below)
e.shields                                                  // [{ element, gauge, name }] elemental shields (gauge in units, wiki)
e.abilities                                                // [{ en, ru }] Shield, Ward, Fury, Invincibility Frames ...
e.wikiNotes                                                // [{ en, ru }] the wiki's RES notes (Azhdaha absorbs ...)
asTarget(team.enemy, e)                                    // the calculator's Enemy (RES, kind) for 'test my team on it'
```

### RES by state

The game data hold one set of RES per variant. Shields, stuns, phases, Local Legend and Stygian Onslaught variants change
it in combat; the wiki keeps those tables. `states` is set when there is more than one row or the row differs from the
data. Each row: `state` (Base, Stunned, Shielded...), optional `table` (Phase 2, Local Legend, Stygian Onslaught...: the
wiki table it is under), `res` (fraction, or `'immune'`), and `data: true` on the row equal to the game data. Example:
Pyro Regisvine is 170% / 110% / 130% until its core is broken (Base) and 70% / 10% / 30% while stunned (the game data's
numbers). The calculator uses the data's numbers; a state picker on the card could feed `asTarget` instead.

### Immunities

`immune` lists elements an enemy takes no damage from. The engine has no 'immune' yet: `asTarget` passes the data's RES
for those elements (Dendro Slime: 10% Dendro), so the calculator still shows damage there. Adding `immune?: Element[]`
to `Enemy` and returning 0 in `damage.ts` for those elements would close it. Not done here (engine code, not data).
Crowd-control immunities (freeze, petrify, grouping) are not in any of the sources read; not included.

### Abyss and Theater HP

`GALLERY_NOTES.abyssHp` (en/ru) is the note for the card: same RES, HP = open-world HP x a floor / act multiplier that
changes per cycle and is not in the game data. No multiplier numbers are included.

## Variants

`variants` folds the archive entry's monster ids with equal numbers into one (`ids`); bosses have several (phases,
Local Legend, quest versions). `boss` is the game's MONSTER_BOSS flag; `gcsim` is gcsim's key for that variant where it has
one; `event: true` marks event-only numbers. 35 event variants are left out because Project Amber does not publish
their level curves (listed in REPORT.md).

## Rebuilding

```
python tools/enemies/build_gallery.py [--agd <AnimeGameData>/ExcelBinOutput]   # data + REPORT.md
python tools/enemies/build.py                                                   # the picker list from it
python tools/enemies/build_icons.py [icon-dir]                                  # portraits (Pillow)
```

Inputs are in `tools/enemies`: `amber-gallery.json` (Project Amber), `wiki-enemies.json` (Fandom wiki templates),
`gcsim-monsters.json` (`extract_gcsim.py`), `wiki-ru.json` (Russian for wiki state names, table labels, abilities,
notes). Amber and the wiki were read in the browser on 2026-11-30 (both refuse plain scripts from the build machine).
Icons: `gi.yatta.moe/assets/UI/monster/<icon>.png`.
