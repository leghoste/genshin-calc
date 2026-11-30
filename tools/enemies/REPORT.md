# Enemy data check

Built by `tools/enemies/build_gallery.py` --agd. Archive entries: 358; monster variants: 1506.

- gcsim (game files): 350 variants compared on base HP, HP curve and RES: 0 differ.
- Game files (AnimeGameData, up to 6.6): 1169 variants compared on HP, ATK, DEF, their curves and RES: 0 differ.
- Level curves: 1800 values (GROW_CURVE_ACTIVITY_ATTACK_1, GROW_CURVE_ACTIVITY_HP_1, GROW_CURVE_ATTACK, GROW_CURVE_ATTACK_2, GROW_CURVE_DEFENSE, GROW_CURVE_HP, GROW_CURVE_HP_2, GROW_CURVE_HP_ENVIRONMENT, GROW_CURVE_HP_LITTLEMONSTER, levels 1-200) compared with the game files: 0 differ.
- HP curves also equal gcsim's (curve.dm.go) at every level.
- Wiki: 342 of 358 enemies with a wiki stats table agree on HP and ATK ratios and have a RES state equal to the game data; 0 have no table.

## gcsim differences

None.

## Game file differences

None.

## Wiki differences

- Black Serpent Knight: Rockbreaker Ax (22080201): RES: no wiki state matches the game data: Base {'pyro': 0.1, 'dendro': 0.1, 'hydro': 0.1, 'electro': 0.1, 'anemo': 0.1, 'cryo': 0.1, 'geo': 0.5, 'physical': 0.3}; During Rampage {'pyro': 0.6, 'dendro': 0.6, 'hydro': 0.6, 'electro': 0.6, 'anemo': 0.6, 'cryo': 0.6, 'geo': 1.0, 'physical': 0.8}
- Underwater Survey Mek (24068301): HP ratio: wiki [19.48134], game data [1.43, 28.21]
- Underwater Patrol Mek (24068501): HP ratio: wiki [32.4689], game data [2.39, 28.21]
- Deepwater Assault Mek (24068601): HP ratio: wiki [64.93779755], game data [4.78, 28.21]
- Setekh Wenut (26130101): HP ratio: wiki [15.0], game data [14.0]
- Hunter's Ray (26151001): HP ratio: wiki [19.48134, 32.469, 1623.4449462890625], game data [0.99, 1.43, 2.39, 4.8]
- Hunter's Ray (26151101): HP ratio: wiki [19.48134, 32.469, 1623.4449462890625], game data [0.99, 1.43, 2.39, 4.8]
- Hat Jellyfish (26154101): HP ratio: wiki [19.48134, 32.469, 1753.320556640625], game data [0.99, 1.43, 2.39, 4.8]
- Hat Jellyfish (26154201): HP ratio: wiki [19.48134, 32.469, 1753.320556640625], game data [0.99, 1.43, 2.39, 4.8]
- Bubbly Seahorse (26155101): HP ratio: wiki [19.48134], game data [0.39, 1.43]
- Bubbly Seahorse (26155201): HP ratio: wiki [19.48134], game data [0.39, 1.43]
- Bubbly Seahorse (26155301): HP ratio: wiki [19.48134], game data [0.39, 1.43]
- Ball Octopus (26156101): HP ratio: wiki [19.48134], game data [0.99, 1.43]
- Ball Octopus (26156201): HP ratio: wiki [19.48134], game data [0.99, 1.43]
- Angelic Sea Hare (26157101): HP ratio: wiki [19.48134], game data [0.99, 1.43]
- Angelic Sea Hare (26157201): HP ratio: wiki [19.48134], game data [0.99, 1.43]

## Default variant chosen by the wiki

Archive entries whose own id is not a fighting variant: the default is the variant whose HP / ATK ratios equal the wiki's first stats table (was: the first variant with a gcsim key).

- Stormterror (29010101): 29010102 -> 29010104 (wiki hp_ratio 9.0)
- Magatsu Mitake Narukami no Mikoto (29060201): 29060202 -> 29060203 (wiki hp_ratio 40.0)

## No wiki stats table


## Variants left out

Event-only variants whose level curves Project Amber does not publish:

- Large Anemo Slime 20010490 (GROW_CURVE_ACTIVITY_HP_2)
- Large Electro Slime 20010690 (GROW_CURVE_ACTIVITY_HP_2)
- Large Cryo Slime 20010992 (GROW_CURVE_ACTIVITY_HP_2)
- Large Hydro Slime 20011192 (GROW_CURVE_ACTIVITY_HP_2)
- Large Pyro Slime 20011390 (GROW_CURVE_ACTIVITY_HP_2)
- Tainted Water-Spouting Phantasm 20051104 (GROW_CURVE_ACTIVITY_HP_2)
- Frostarm Lawachurl 21020493 (GROW_CURVE_ACTIVITY_HP_2)
- Abyss Lector: Violet Lightning 22030104 (GROW_CURVE_ACTIVITY_HP_2)
- Rockfond Rifthound 22050103 (GROW_CURVE_ACTIVITY_HP_2)
- Fatui Skirmisher - Anemoboxer Vanguard 23010502 (GROW_CURVE_ACTIVITY_HP_2)
- Ruin Guard 24010192 (GROW_CURVE_ACTIVITY_HP_2)
- Ruin Grader 24010307 (GROW_CURVE_ACTIVITY_HP_2)
- Treasure Hoarders: Scout 25010292 (GROW_CURVE_ACTIVITY_HP_2)
- Treasure Hoarders: Pyro Potioneer 25010393 (GROW_CURVE_ACTIVITY_HP_2)
- Treasure Hoarders: Handyman 25010792 (GROW_CURVE_ACTIVITY_HP_2)
- Maguu Kenki 25090107 (GROW_CURVE_ACTIVITY_HP_2)
- Kairagi: Fiery Might 25100292 (GROW_CURVE_ACTIVITY_HP_2)
- Eremite Desert Clearwater 25310192 (GROW_CURVE_ACTIVITY_HP_2)
- Eremite Daythunder 25310391 (GROW_CURVE_ACTIVITY_HP_2)
- Eremite Scorching Loremaster 25410392 (GROW_CURVE_ACTIVITY_HP_2)
- Tepetlisaurus Warrior: Rockbreaker Blade 25510290 (GROW_CURVE_ACTIVITY_HP_2)
- Koholasaurus Warrior: Reefsplitter 25510690 (GROW_CURVE_ACTIVITY_HP_2)
- Qucusaurus Warrior: Blazing Sky 25510890 (GROW_CURVE_ACTIVITY_HP_2)
- Iktomisaurus Warrior: Icy Tidebearer 25510990 (GROW_CURVE_ACTIVITY_HP_2)
- Tatankasaurus Warrior: Skybreaker 25511190 (GROW_CURVE_ACTIVITY_HP_2)
- Floating Hydro Fungus 26090193 (GROW_CURVE_ACTIVITY_HP_2)
- Floating Anemo Fungus 26090395 (GROW_CURVE_ACTIVITY_HP_2)
- Whirling Electro Fungus 26090492 (GROW_CURVE_ACTIVITY_HP_2)
- Whirling Cryo Fungus 26090592 (GROW_CURVE_ACTIVITY_HP_2)
- Whirling Pyro Fungus 26090692 (GROW_CURVE_ACTIVITY_HP_2)
- Tepetlisaurus 26200290 (GROW_CURVE_ACTIVITY_HP_2)
- Koholasaurus 26210290 (GROW_CURVE_ACTIVITY_HP_2)
- Qucusaurus 26230290 (GROW_CURVE_ACTIVITY_HP_2)
- Iktomisaurus 26240290 (GROW_CURVE_ACTIVITY_HP_2)
- Tatankasaurus 26250290 (GROW_CURVE_ACTIVITY_HP_2)

## Versions

The wiki page's Change History, compared with the new monsters listed on the wiki's version pages (Version/1.1 to 7.3; 1.0 has no list):

- Eremite Axe Vanguard (25210101): page None, version pages 3.0 (version pages used: the page has none)
- Eremite Crossbow (25210201): page None, version pages 3.0 (version pages used: the page has none)
- Eremite Ravenbeak Halberdier (25210301): page None, version pages 3.0 (version pages used: the page has none)
- Eremite Linebreaker (25210401): page None, version pages 3.0 (version pages used: the page has none)
- Eremite Sword-Dancer (25210501): page None, version pages 3.0 (version pages used: the page has none)

## Variants added from the game files

Archive ids that are fighting variants Project Amber leaves out, with the wiki's first table's ratios:

- Il Dottore (29150101)
