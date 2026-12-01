# Independent fact-check, 2026-12-01

Sources: raw game tables (AnimeGameData, GitHub mirror DimbreathBot, commit "CNRELWin7.2.0", content up to Prune; newer items are missing there) and Project Amber / Yatta (gi.yatta.moe API, current live data) for everything newer.

## Checked and matching

- Characters (129): base HP/ATK/DEF, growth curves and ascension bonuses equal the game tables (122 there, all 129 on Yatta). Every talent value on the site (all rows, all 15 levels) is a parameter of that talent in the game data; row labels point to the game's own parameter (122 checked by label).
- Weapons (253): base ATK, substat, curves, ascension and all five refinement texts equal Yatta; the roster equals Yatta's non-skin list.
- Artifacts: main stat tables (1 to 5 stars, every level) and 5-star substat rolls equal the game; 63 set names and 2/4-piece texts equal Yatta in English and Russian (Yatta has no Russian names for Scarlet Proof and Heart of the Furnace; «Багряное доказательство» and «Сердце горна» confirmed by the Russian Fandom wiki and Russian guides).
- Enemies (358 kinds, 1505 variant ids): HP/ATK bases, curves, DEF, RES per element and EN/RU names equal the game tables and Yatta. Dropped second names (specialName) are dropped on purpose (tools/enemies/build_gallery.py).
- Local Legends: the 66 stat blocks marked source: game equal the game monsters; five differ in RES only where the wiki's "Base" state includes a combat buff (states explain it).
- Damage formula: a Hu Tao Charged Attack and Blood Blossom computed by hand from the raw tables (stats, Black Tassel, Paramita cap, DEF and RES multipliers) equal the engine to the cent. All gcsim-backed tests pass locally with the built wasm (18 presets, KQM-gear runs, multi-target).
- KQM guides: 14 random characters' weapon/set rows, order, notes, main stats, substats and team slots are all on the live keqingmains.com pages.

## Fixed on branch factcheck-fixes

- Glossary "Talent level": max is 13 with constellations (14 for Tartaglia's Normal Attack), not 15 (the short text contradicted its own body).
- Glossary "Shield Strength": Geo shields absorb all damage at 150% (game text), not their own element at 250%.
- Glossary "Electro-Charged" and "Lunar reactions": the conversion comes from specific kits (Ineffa, Flins, Lauma, Nefer, Zibai, Linnea, Columbina), not from any Moonsign character.
- Glossary RU names as the game shows them: Corrosion = «Разложение» (was «Коррозия», kept as alias), Deepdark Shield = «Тёмный щит» (was «Щит глубинной тьмы»).
- Local Legends: 40 Russian titles and 7 Russian names from the game text, plus Elder Blighttree = «Древо погибели» (Russian wiki 7.2 patch notes + guides) (tools/enemies/game-ru-local-legends.json, read by local_legends.py).

## Open

- kqmGuides.json ships KQM's guide notes verbatim in a public repo and site.
