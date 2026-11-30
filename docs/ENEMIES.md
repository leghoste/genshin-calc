# Enemies section: data and portraits

The data behind the Enemies section (`web/src/pages/Enemies.tsx`).

## Files

| File | What |
| --- | --- |
| `web/src/data/enemyGallery.json` (490 KB) | 358 enemies: every combat entry of the in-game Living Beings archive |
| `web/src/data/enemyGallery.text.json` (660 KB) | descriptions and in-game tips, en + ru, keyed by `key`; load on demand |
| `web/src/app/enemyGallery.ts` | types, `GALLERY`, `galleryEnemy(key)`, `statsAt(variant, level)`, `asTarget(enemy)`, `loadEnemyText()` |
| `web/public/img/e/<key>.webp` | portrait, 128 px (grid tiles) |
| `web/public/img/el/<key>.webp` | portrait, 256 px (the card) |
| `web/src/data/enemies.json` | the calculator's picker list, now all 358 (was 312; the 312 are unchanged) |
| `web/src/app/enemyThemes.ts` | `ENEMY_THEME[key]` = [namecard, why]: the card behind every enemy (`img/n/<card>.webp`) |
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

`immune` lists elements an enemy takes no damage from. `asTarget` passes them as `Enemy.immune`; the engine gives
those elements an infinite RES (`damage.ts enemyRes`), so their hits and reactions deal 0, and gcsim gets a 1000 RES
offset for them.
Crowd-control immunities (freeze, petrify, grouping) are not in any of the sources read; not included.

### Archive text

Descriptions and tips keep two kinds of game markup, both rendered by `rich()` (app/Atlas.tsx), as in the Atlas:
`<i>..</i>` (quotes and verses: Stormterror, Childe, La Signora, the Raiden boss, Shouki no Kami, the Iniquitous Baptist,
four Treasure Hoarders; `.rt-i` is italic) and `{F#..}{M#..}`, both forms of a word about the Traveler (two RU texts),
resolved by the chosen Traveler look. The game's leading `#` flag on those strings is stripped at build. A test keeps any
other markup out.

### Ability tags

`ABILITY_INFO[tag]` (`abilityInfo` in the JSON) is what a tag means, en + ru, with the wiki page it comes from; the chips
show it as a tooltip. The tags are the wiki's: 'Shield' covers any shield, elemental or not (Dvalin's is a non-elemental
shield of 20% of his max HP; Shouki no Kami's adds 200% RES), so an enemy can have 'Shield' and no `shields` row.

### Namecards

`ENEMY_THEME` is built by `tools/namecards/build.py` (`enemy_themes.py`): a boss's own card where there is one (Dvalin on
Venti's, Andrius on Razor's, Childe, the Raiden boss, the Knave on Arlecchino's; Max's picks: Shouki no Kami on Travel Notes: The
Realms Rocked, the witches' chess game on Poetic Pages, Dottore on Divine Will (Sumeru) and Glacial Moon (Nod-Krai)) or the
achievement card about it (the wiki's namecard descriptions: Whalewrangler for the Narwhal, Blaze for the Lord of Eroded
Primal Fire, Transient Twilight for Apep, Thunderclap, Perpetual for the Icewind Suite, Stone Dragon for Azhdaha), then
the group's card (Hypostasis, Fungus Land, Hill Dwellers for hilichurls, Moonbright for the Radiant beasts, the Night
Kingdom for Wayobs, Celebration: Vastness for slimes and Colors of the Rainbow for specters (Max: both are in every region), Mondstadt: Watchtower for the Domain Keepers of the Temple of Space, Natlan: Fleeting Dreams for the Secret Source automatons of Ochkanatlan, Achievement: Resplendence for Khaenri'ah: its Ruin Machines and its cursed knights...), then the section (Fatui, Abyss), then the region of the version it came out in. Every row has a
reason. 21 new cards (img/n/Theme*.webp, 840x400 as the game has them; names and tones in weaponThemes.ts).

### Abyss and Theater HP

`GALLERY_NOTES.abyssHp` (en/ru) is the note for the card: same RES, HP = open-world HP x a floor / act multiplier that
changes per cycle and is not in the game data. No multiplier numbers are included.

## Local Legends

`data/localLegends.json` (`app/localLegends.ts`, built by `tools/enemies/local_legends.py`): the 61 legends of the wiki's
Local Legend list (Mondstadt 1, Liyue 1, Fontaine 17, Natlan 24, Nod-Krai 8 with the Prism Slime, Temple of Space 1,
Snezhnaya 9). They are not archive entries, so the gallery (= the archive) never had them; their numbers come from the
wiki's 'Local Legend' stats tables, read with the same rules as the archive enemies (checked: the base enemies' 'Normal'
tables give the archive's HP and ATK for all 33), and are checked with the game files (`--agd`): 51 of 58 stat blocks
match a game monster (`source: 'game'`, `ids`); Chimalli's Shade takes the game's HP (36x, the wiki says 44x,
`wikiDiffers`); 6 blocks released after 6.6 have only the wiki (`source: 'wiki'`, the legend `singleSource: true`). Each has name en/ru (ru from the game's achievement,
else the wiki's Other Languages; `ruChecked: false` on 12 transliterated names), the English epithet, region, the base
enemy (`base`, a gallery key) where it is a version of one, one or more stat blocks for `statsAt`, RES by state, a
portrait (the base enemy's icon, or `ll-<key>` drawn from the wiki's image) and a namecard (the base enemy's, slimes on
Vastness, else the region's). Gaps are in `tools/enemies/REPORT-local-legends.md`: 5 without stats on the wiki (the
Rowdy Beast Host and the Elder Blighttree), 8 that share their base page's one Local Legend table.

## Names and titles

The card shows the archive's name and, under it, the two lines the game gives a boss: its battle name (`specialName`:
Stormterror Dvalin, Andrius) and its title (`title`: Howling Hurricane of Mondstadt, Eleventh of the Fatui Harbingers),
each only where it differs from the name. For regular enemies the game's special name is a pool of personal names, one
per spawned enemy (Abyss Mages: Erambert and 29 more; Fatui: Aniya, Liev; Treasure Hoarders: "Slimy"; Ruin Guards:
Hu-91943...): Project Amber gives the pool's first name, so the build drops it (pool sizes from the game files, in
`agd-special-pools.json`), as it drops text hashes, the two Leshy kinds' swapped names and the Oprichniki ones Amber
shifted by one kind. The list is in REPORT.md ('Second names dropped'). All three come from the game's text (Project Amber, en + ru). The 12 weekly
bosses' wiki pages were checked to be the combat pages (Weekly Bosses infobox), not character, NPC or quest pages.

## Versions

`since` is the wiki page's Change History, checked against the new monsters on the wiki's version pages
(`tools/enemies/wiki-versions.json`): 278 agree, the rest are not listed there (1.0 has no list). The 5 Eremites with no
version on their page take the version page's (3.0). Il Dottore and The Doctor were matched to the wrong wiki pages (the
character page, 3.1, and the Moonless Night quest version): they now read the weekly bosses' pages, Exalted Master of
the Heretical Path (Sumeru, Luna VII = 6.6) and Heretic of the False Moon (Nod-Krai, Luna IV = 6.3). Il Dottore's first
phase (29150101, 96x HP), which Project Amber leaves out, comes from the game files (`agd-extra-variants.json`).

## Variants

`primary` is the archive entry's own variant. Where the archive id is not a fighting variant, it is the variant whose HP
and ATK ratios equal the wiki's first stats table (Stormterror: the weekly boss, 219k HP at Lv90, not the quest version's
122k; the Raiden boss: 1.48M, not 668k), else the first with a gcsim key. `asTarget` sets `kind` to the enemy's `key`
(the picker's), whatever the variant.

`variants` folds the archive entry's monster ids with equal numbers into one (`ids`); bosses have several (phases,
Local Legend, quest versions). `boss` is the game's MONSTER_BOSS flag; `gcsim` is gcsim's key for that variant where it has
one; `event: true` marks event-only numbers. 35 event variants are left out because Project Amber does not publish
their level curves (listed in REPORT.md).

## Rebuilding

```
python tools/enemies/build_gallery.py [--agd <AnimeGameData>/ExcelBinOutput]   # data + REPORT.md
python tools/enemies/build.py                                                   # the picker list from it
python tools/enemies/build_icons.py [icon-dir]                                  # portraits (Pillow)
python tools/enemies/local_legends.py                                           # Local Legends (+ their portraits from .cache/local-legends)
```

Inputs are in `tools/enemies`: `amber-gallery.json` (Project Amber), `wiki-enemies.json` (Fandom wiki templates),
`gcsim-monsters.json` (`extract_gcsim.py`), `wiki-ru.json` (Russian for wiki state names, table labels, abilities,
notes). Amber and the wiki were read in the browser on 2026-11-30 (both refuse plain scripts from the build machine).
Icons: `gi.yatta.moe/assets/UI/monster/<icon>.png`.
