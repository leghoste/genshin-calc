// The namecard an artifact set's cards lie on (Allogenes «My artifacts», the Atlas set card): a card of the region
// whose Domain of Blessing drops the set (the wiki's Domain of Blessing list, 2026-12-03), a different one for each set
// of a domain; Max's picks of 2026-12-03 where the set's story points elsewhere ("Max"). Sets with no domain of their
// own (the 4★-and-lower ones) lie on no card. The cards: tools/namecards/build.py.
export const SET_CARD: Record<string, [card: string, why: string]> = {
  // Mondstadt
  ViridescentVenerer: ['ThemeMondstadt', "Valley of Remembrance; Mondstadt: Whistling Wind"],
  MaidenBeloved: ['ThemeWindblume', "Valley of Remembrance; Travel Notes: Windblume"],
  ThunderingFury: ['ThemeThunderclap', "Midsummer Courtyard; Achievement: Thunderclap"],
  Thundersoother: ['ThemeMondstadtWatchtower', "Midsummer Courtyard; Mondstadt: Watchtower"],
  BlizzardStrayer: ['ThemeDragonspine', "Peak of Vindagnyr; Travel Notes: Chalk"],
  HeartOfDepth: ['ThemeSnowySummit', "Peak of Vindagnyr; Achievement: Snowy Summit"],
  CelestialGift: ['ThemeMondstadtBlessing', "Thorny Crown of the Mountain Wind; Mondstadt: Blessing"],
  DisenchantmentInDeepShadow: ['ThemeOverflowingMemories', "Thorny Crown of the Mountain Wind; Empty Temple: Overflowing Memories"],
  GladiatorsFinale: ['ThemeChallenger', "no domain; Achievement: Challenger (Max)"],
  WanderersTroupe: ['ThemeTunefulDelight', "no domain; Celebration: Tuneful Delight"],
  // Liyue
  ArchaicPetra: ['ThemeStoneDragon', "Domain of Guyun; Achievement: Stone Dragon"],
  RetracingBolide: ['ThemeRhythmAndRhyme', "Domain of Guyun; Travel Notes: Rhythm and Rhyme (Max)"],
  CrimsonWitchOfFlames: ['ThemeLavishGala', "Hidden Palace of Zhou Formula; Celebration: Lavish Gala (Max)"],
  Lavawalker: ['ThemeNatlanDragon', "Hidden Palace of Zhou Formula; Natlan: Draconic Gaze (Max)"],
  NoblesseOblige: ['ThemeMondstadtNobility', "Clear Pool and Mountain Cavern; Mondstadt: Hero's Fame (Max)"],
  BloodstainedChivalry: ['ThemeJade', "Clear Pool and Mountain Cavern; Achievement: Adeptal Valley"],
  TenacityOfTheMillelith: ['TravelerGeo', "Ridge Watch; Liyue: A Thousand Ships (Max)"],
  PaleFlame: ['ThemeSnowyLand', "Ridge Watch; Achievement: Snowy Land (Max)"],
  VermillionHereafter: ['ThemeBlackcliff', "The Lost Valley; Achievement: Chasm"],
  EchoesOfAnOffering: ['ThemeChenyu', "The Lost Valley; Chenyu: Rainjade Rite"],
  // Inazuma
  EmblemOfSeveredFate: ['ThemeRaidenEmblem', "Momiji-Dyed Court; Inazuma: Raiden Emblem"],
  ShimenawasReminiscence: ['ThemeIrodori', "Momiji-Dyed Court; Travel Notes: Irodori (Max)"],
  HuskOfOpulentDreams: ['ThemeEnkanomiya', "Slumbering Court; Inazuma: Tokoyo"],
  OceanHuedClam: ['ThemeSangonomiya', "Slumbering Court; Inazuma: Sangonomiya Crest"],
  // Sumeru
  DeepwoodMemories: ['ThemeSumeru', "Spire of Solitary Enlightenment; Sumeru: Shimmering Woods"],
  GildedDreams: ['ThemeGreatDream', "Spire of Solitary Enlightenment; Sumeru: The Great Dream"],
  DesertPavilionChronicle: ['ThemeSandstorm', "City of Gold; Sumeru: Sandstorm (Max)"],
  FlowerOfParadiseLost: ['ThemeSumeruDesert', "City of Gold; Sumeru: Sandtreader (Max)"],
  NymphsDream: ['ThemeSabzeruz', "Molten Iron Fortress; Travel Notes: Sabzeruz"],
  VourukashasGlow: ['ThemeAmrita', "Molten Iron Fortress; Sumeru: Amrita"],
  // Fontaine
  MarechausseeHunter: ['ThemeFontaine', "Denouement of Sin; Fontaine: Judgment"],
  GoldenTroupe: ['ThemeBigNews', "Denouement of Sin; Fontaine: Big News"],
  FragmentOfHarmonicWhimsy: ['ThemeRemuria', "Faded Theater; Fontaine: Attunement"],
  UnfinishedReverie: ['ThemeFightingSpirit', "Faded Theater; Achievement: Fighting Spirit (Max)"],
  SongOfDaysPast: ['ThemeCompleteness', "Waterfall Wen; Fontaine: Completeness (Max)"],
  NighttimeWhispersInTheEchoingWoods: ['ThemePrimordialWaters', "Waterfall Wen; Travel Notes: Primordial Waters (Max)"],
  // Natlan
  ScrollOfTheHeroOfCinderCity: ['ThemeReturnOfTheFlame', "Sanctum of Rainbow Spirits; Natlan: Return of the Flame"],
  ObsidianCodex: ['ThemeNightRealm', "Sanctum of Rainbow Spirits; Achievement: Lord of the Night"],
  LongNightsOath: ['ThemeSpiritweaver', "Derelict Masonry Dock; Travel Notes: Spiritweaver (Max)"],
  FinaleOfTheDeepGalleries: ['ThemeWhalewrangler', "Derelict Masonry Dock; Achievement: Whalewrangler (Max)"],
  // Nod-Krai
  NightOfTheSkysUnveiling: ['ThemeLongestNight', "Frostladen Machinery; Nod-Krai: Lantern of Longest Night"],
  SilkenMoonsSerenade: ['ThemeMoonbright', "Frostladen Machinery; Nod-Krai: Moonbright"],
  AubadeOfMorningstarAndMoon: ['ThemeNodKrai', "Moonchild's Treasures; Nod-Krai: Moonlight"],
  ADayCarvedFromRisingWinds: ['TravelerAnemo', "Moonchild's Treasures; Travel Notes: Artful Intent (Max)"],
  // Snezhnaya
  ScarletProof: ['ThemeFrostfall', "Inverted Glacier; Snezhnaya: Frostfall"],
  HeartOfTheFurnace: ['ThemeSnezhnaya', "Inverted Glacier; Snezhnaya: Long Night"],
}

/** the namecard of a set, if it has one */
export const setCard = (set: string): string | undefined => SET_CARD[set]?.[0]
