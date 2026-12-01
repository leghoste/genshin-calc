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

## Second names dropped

The card's second line (specialName) is kept only where it is the kind's own:

- Gleaming Charge: Frostnight Scion: Gleaming Charge / Сияющая молния (already in the name)
- Tangled Vines: Frostnight Scion: Tangled Vines / Переплетённая лоза (already in the name)
- Blazing Brilliance: Frostnight Scion: Blazing Brilliance / Пылающее сияние (already in the name)
- Icy Crystal: Frostnight Scion: Icy Crystal / Ледяной кристалл (already in the name)
- Surging Currents: Frostnight Scion: Surging Currents / Буйные течения (already in the name)
- Veiled Cloudchaser: Frostnight Scion: Veiled Cloudchaser / Ловец облаков (already in the name)
- Gilded Sunshard: Frostnight Scion: Gilded Sunshard / Золотой осколок солнца (already in the name)
- Frostnight Herra: Frostnight Herra / Повелитель морозной ночи (already in the name)
- Wooden Shieldwall Mitachurl: Guru Buka / Гуру Бука (one of 31 personal names given at random)
- Blazing Axe Mitachurl: Guru Buka / Гуру Бука (one of 31 personal names given at random)
- Rock Shieldwall Mitachurl: Guru Buka / Гуру Бука (one of 31 personal names given at random)
- Ice Shieldwall Mitachurl: Guru Buka / Гуру Бука (one of 31 personal names given at random)
- Crackling Axe Mitachurl: Guru Buka / Гуру Бука (one of 31 personal names given at random)
- Hydro Samachurl: Lata Movo Mosino / Лата Мово Мосино (one of 6 personal names given at random)
- Dendro Samachurl: Gusha Movo / Гуша Мово (one of 7 personal names given at random)
- Anemo Samachurl: Movo Nini Mani / Мово Нини Мани (one of 7 personal names given at random)
- Geo Samachurl: Sada Wulyena / Сада Улена (one of 7 personal names given at random)
- Cryo Samachurl: Lata Mitono / Лата Митоно (one of 8 personal names given at random)
- Electro Samachurl: Upakundala Domu Beru / Упакундала Дому Бэру (one of 6 personal names given at random)
- Pyro Abyss Mage: Erambert / Эрамберт (one of 30 personal names given at random)
- Cryo Abyss Mage: Erambert / Эрамберт (one of 30 personal names given at random)
- Hydro Abyss Mage: Erambert / Эрамберт (one of 30 personal names given at random)
- Electro Abyss Mage: Erambert / Эрамберт (one of 30 personal names given at random)
- Abyss Herald: Wicked Torrents: Francobert / Франкоберт (one of 10 personal names given at random)
- Abyss Herald: Frost Fall: Francobert / Франкоберт (one of 10 personal names given at random)
- Abyss Lector: Violet Lightning: Octric / Октрик (one of 10 personal names given at random)
- Abyss Lector: Fathomless Flames: Octric / Октрик (one of 10 personal names given at random)
- Shadowy Husk: Standard Bearer: Shadowy Husk: Standard Bearer / Чёрный доспех: Знаменосец (already in the name)
- Shadowy Husk: Line Breaker: Shadowy Husk: Line Breaker / Чёрный доспех: Штурмовик (already in the name)
- Shadowy Husk: Defender: Shadowy Husk: Defender / Чёрный доспех: Гвардеец (already in the name)
- Black Serpent Knight: Windcutter: Aldric / Алдрик (one of 10 personal names given at random)
- Black Serpent Knight: Rockbreaker Ax: Aldric / Алдрик (one of 10 personal names given at random)
- Wilderness Exile: Wilderness Exile / Изгнанник пустошей (already in the name)
- Wilderness Hunter: Wilderness Hunter / Охотник пустошей (already in the name)
- Fisher of Hidden Depths: Fisher of Hidden Depths / Рыболов скрытых глубин (already in the name)
- Lord of the Hidden Depths: Whisperer of Nightmares: Lord of the Hidden Depths: Whisperer of Nightmares / Повелитель скрытых глубин: Шёпот кошмаров (already in the name)
- Fatui Skirmisher - Cryogunner Legionnaire: Liev / Лев (one of 32 personal names given at random)
- Fatui Skirmisher - Hydrogunner Legionnaire: Liev / Лев (one of 32 personal names given at random)
- Fatui Skirmisher - Electrohammer Vanguard: Liev / Лев (one of 32 personal names given at random)
- Fatui Skirmisher - Geochanter Bracer: Liev / Лев (one of 32 personal names given at random)
- Fatui Skirmisher - Anemoboxer Vanguard: Liev / Лев (one of 32 personal names given at random)
- Fatui Skirmisher - Pyroslinger Bracer: Liev / Лев (one of 32 personal names given at random)
- Fatui Pyro Agent: Liev / Лев (one of 32 personal names given at random)
- Fatui Electro Cicin Mage: Aniya / Ания (one of 40 personal names given at random)
- Fatui Cryo Cicin Mage: Aniya / Ания (one of 40 personal names given at random)
- Mirror Maiden: Aniya / Ания (one of 40 personal names given at random)
- Frost Operative: Aniya / Ания (one of 40 personal names given at random)
- Wind Operative: Aniya / Ания (one of 40 personal names given at random)
- Oprichniki Line Trooper: Line Trooper / Боец фронта (already in the name)
- Oprichniki Support Trooper: Vanguard / Боец авангарда (another Oprichniki kind's)
- Oprichniki Grenadier: Support Trooper / Боец поддержки (another Oprichniki kind's)
- Oprichniki Vanguard: Medic / Санитар (another Oprichniki kind's)
- Oprichniki Medic: Grenadier / Гренадёр (another Oprichniki kind's)
- Oprichniki Bombardier: Bombardier / Бомбардир (already in the name)
- Oprichniki Fireblade Shock Trooper: 3325557643 / 3325557643 (a text hash, not a name)
- Oprichniki Hailstorm Cannoneer: Hailstorm Cannoneer / Град-канонир (already in the name)
- Oprichniki Thunderblitz Gvardiya: Thunderblitz Gvardiya / Громовой гвардеец (already in the name)
- Close Combat Storm Landcruiser: Close Combat Storm / Штурмовик ближнего боя (already in the name)
- Close Combat Scout Landcruiser: Close Combat Scout / Разведчик ближнего боя (already in the name)
- Force Recon Storm Landcruiser: Force Recon Storm / Штурмовой разведчик (already in the name)
- Force Recon Scout Landcruiser: Force Recon Scout / Разведчик наблюдения (already in the name)
- Force Recon Ground Effect Landcruiser: Force Recon Ground Effect / Наземный разведчик (already in the name)
- Cutting Edge All-Purpose Storm Landcruiser: Cutting Edge All-Purpose Storm / Новейший многоцелевой штурмовик (already in the name)
- Cutting Edge All-Purpose Scout Landcruiser: Cutting Edge All-Purpose Scout / Новейший многоцелевой разведчик (already in the name)
- Cutting Edge Fire Support Ground Effect Landcruiser: Cutting Edge Fire Support Ground Effect / Новейшая наземная огневая поддержка (already in the name)
- Ruin Guard: Hu-91943 / Hu-91943 (one of 33 personal names given at random)
- Ruin Hunter: Fo-36108 / Fo-36108 (one of 30 personal names given at random)
- Ruin Grader: Ra-36875 / Ra-36875 (one of 14 personal names given at random)
- Ruin Cruiser: Ald-46395 / Ald-46395 (one of 16 personal names given at random)
- Ruin Destroyer: Ald-46395 / Ald-46395 (one of 16 personal names given at random)
- Ruin Defender: Ald-46395 / Ald-46395 (one of 16 personal names given at random)
- Ruin Scout: Ald-46395 / Ald-46395 (one of 16 personal names given at random)
- Ruin Drake: Skywatch: Faf-10227 / Faf-10227 (one of 20 personal names given at random)
- Ruin Drake: Earthguard: Faf-10227 / Faf-10227 (one of 20 personal names given at random)
- Geological Survey Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Recon Log Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Arithmetic Enhancer Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Underwater Survey Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Underwater Patrol Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Deepwater Assault Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Nimble Harvester Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Area Alert Mek: Ser.438412 / Ser.438412 (one of 20 personal names given at random)
- Precursor's Secret Source Matrix of Overseer Network: Precursor's Secret Source Matrix of Overseer Network / Предтечная секретная система матрицы оператора наблюдения (already in the name)
- Knuckle Duckle: Knuckle Duckle / Железный утёнок (already in the name)
- Domain Keeper: Keeper / Хранитель (already in the name)
- Treasure Hoarders: Scout: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Pyro Potioneer: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Hydro Potioneer: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Electro Potioneer: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Cryo Potioneer: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Handyman: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Marksman: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Gravedigger: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Seaman: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Pugilist: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Treasure Hoarders: Crusher: "Slimy" / «Вьюн» (one of 29 personal names given at random)
- Nobushi: Jintouban: "Bladedancer Fuminosuke" / «Танцующий клинок Фуминосуке» (one of 23 personal names given at random)
- Nobushi: Hitsukeban: "Bladedancer Fuminosuke" / «Танцующий клинок Фуминосуке» (one of 23 personal names given at random)
- Nobushi: Kikouban: "Bladedancer Fuminosuke" / «Танцующий клинок Фуминосуке» (one of 23 personal names given at random)
- Kairagi: Dancing Thunder: "Bladedancer Fuminosuke" / «Танцующий клинок Фуминосуке» (one of 23 personal names given at random)
- Kairagi: Fiery Might: "Bladedancer Fuminosuke" / «Танцующий клинок Фуминосуке» (one of 23 personal names given at random)
- Winged Halberd-Knight: Winged Halberd-Knight / Крылатый рыцарь с алебардой (already in the name)
- Winged Soarer Knight: Winged Soarer Knight / Крылатый парящий рыцарь (already in the name)
- Volkodlak Lobber: Lobber / Метатель (already in the name)
- Volkodlak Basher: Basher / Громила (already in the name)
- Volkodlak Raider: Raider / Налётчик (already in the name)
- Volkodlak Sharpshooter: Sharpshooter / Снайпер (already in the name)
- Leomastiff Guard: Leomastiff Guard / Левмастиф-страж (already in the name)
- Long-Eared Striker: Long-Eared Striker / Длинноухий штурмовик (already in the name)
- Channel Contact: Channel Contact / Связной канала (already in the name)
- Fanged Zealot: Fanged Zealot / Безумец с бивнями (already in the name)
- Voywolf Hunter: Voywolf Hunter / Ловчий воющих волков (already in the name)
- Glaciomancer: Glaciomancer / Колдун льдов (already in the name)
- Glacial Warden: Glacial Warden / Стражник льдов (already in the name)
- Rugged Elder Leshy: Juvenile Tree Segment / Часть молодого дерева (the name of another enemy)
- Juvenile Tree Segment: Rugged Elder Leshy / Суровый леший-старейшина (the name of another enemy)
- Eremite Sword-Dancer: 677067579 / 677067579 (a text hash, not a name)
- Radiant Antelope: Antelope / Антилопа (already in the name)
- Radiant Bladehorn: Bladehorn / Мечерог (already in the name)
- Radiant Lunapod: Lunapod / Лунапод (already in the name)
- Radiant Glacial Wolf: Glacial Wolf / Ледниковый волк (already in the name)
- Radiant Moonfly: Radiant Moonfly / Лучезарный мотылёк-призрак (already in the name)
- Radiant Moongecko: Radiant Moongecko / Лучезарный лунный геккон (already in the name)
- Chimeric Armored Beast: Chimeric Armored Beast / Бронешлемовый зверь (already in the name)
- Chimeric Burrowbeast: Chimeric Burrowbeast / Химера-землерой (already in the name)
- Chimeric Winged Elephant: Chimeric Winged Elephant / Крылатая химера-слон (already in the name)
- Chimeric Horned Bear: Chimeric Horned Bear / Рогатая химера-медведь (already in the name)
- Chimeric Winged Lion: Chimeric Winged Lion / Крылатая химера-лев (already in the name)
- Chimeric Crocohoof: Chimeric Crocohoof / Копытная химера-крокодил (already in the name)
- Chimeric Skorp: Chimeric Skorp / Химера-скорпион (already in the name)
- Childe: Childe / Чайльд (already in the name)
- Azhdaha: Azhdaha / Аждаха (already in the name)
- La Signora: La Signora / Синьора (already in the name)
- The Game Before the Gate: 3325557643 / 3325557643 (a text hash, not a name)
- Il Dottore: Il Dottore / Дотторе (already in the name)

## Variants added from the game files

Archive ids that are fighting variants Project Amber leaves out, with the wiki's first table's ratios:

- Il Dottore (29150101)
