// The namecard an artifact set's cards lie on (Allogenes «My artifacts», the Atlas set card): a card of the region
// whose Domain of Blessing drops the set (the wiki's Domain of Blessing list, 2026-12-03), a different one for each
// set of a domain where the region has enough, picked by the set's story where it points somewhere. Sets with no
// domain of their own (the 4★-and-lower ones) lie on no card.
// DRAFT (2026-12-03): picked from the theme cards the site already has (app/weaponThemes.ts); waiting for Max's pass.
export const SET_CARD: Record<string, [card: string, why: string]> = {
  // Mondstadt: Valley of Remembrance
  ViridescentVenerer: ['ThemeMondstadt', 'Valley of Remembrance, Mondstadt; the Anemo set on the wind card'],
  MaidenBeloved: ['ThemeWindblume', 'Valley of Remembrance, Mondstadt; a love story, the Windblume card'],
  // Mondstadt: Midsummer Courtyard
  ThunderingFury: ['ThemeThunderclap', 'Midsummer Courtyard, Mondstadt; Electro'],
  Thundersoother: ['ThemeMondstadtWatchtower', 'Midsummer Courtyard, Mondstadt'],
  // Mondstadt: Peak of Vindagnyr (Dragonspine)
  BlizzardStrayer: ['ThemeDragonspine', 'Peak of Vindagnyr, Dragonspine'],
  HeartOfDepth: ['ThemeAbyss', 'Peak of Vindagnyr, Dragonspine; a sea captain lost to the depths'],
  // Mondstadt: Thorny Crown of the Mountain Wind
  CelestialGift: ['ThemeMondstadtBlessing', 'Thorny Crown of the Mountain Wind, Mondstadt'],
  DisenchantmentInDeepShadow: ['ThemeRainbow', 'Thorny Crown of the Mountain Wind, Mondstadt'],
  // no domain (the first bosses' drops, now from the strongbox): Mondstadt's first sets
  GladiatorsFinale: ['ThemeMondstadtNobility', 'no domain; a gladiator, the knights card'],
  WanderersTroupe: ['ThemeVastness', 'no domain; travelling musicians'],
  // Liyue: Domain of Guyun
  ArchaicPetra: ['ThemeLiyue', 'Domain of Guyun, Liyue; Geo'],
  RetracingBolide: ['ThemeStoneDragon', 'Domain of Guyun, Liyue'],
  // Liyue: Hidden Palace of Zhou Formula
  CrimsonWitchOfFlames: ['ThemeBlaze', 'Hidden Palace of Zhou Formula, Liyue; Pyro'],
  Lavawalker: ['ThemeLiyueClouds', 'Hidden Palace of Zhou Formula, Liyue'],
  // Liyue: Clear Pool and Mountain Cavern
  NoblesseOblige: ['ThemeJade', 'Clear Pool and Mountain Cavern, Liyue'],
  BloodstainedChivalry: ['ThemeHilichurl', 'Clear Pool and Mountain Cavern, Liyue'],
  // Liyue: Ridge Watch
  TenacityOfTheMillelith: ['ThemeGate', 'Ridge Watch, Liyue; the Millelith at the gate'],
  PaleFlame: ['ThemeKhaenriah', 'Ridge Watch, Liyue; its story is Khaenri\'ah'],
  // Liyue: The Lost Valley (the Chasm)
  VermillionHereafter: ['ThemeBlackcliff', 'The Lost Valley, the Chasm'],
  EchoesOfAnOffering: ['ThemeChenyu', 'The Lost Valley, Liyue; an offering rite'],
  // Inazuma: Momiji-Dyed Court
  EmblemOfSeveredFate: ['ThemeInazuma', 'Momiji-Dyed Court, Inazuma'],
  ShimenawasReminiscence: ['ThemeTsurumi', 'Momiji-Dyed Court, Inazuma'],
  // Inazuma: Slumbering Court
  HuskOfOpulentDreams: ['ThemeEnkanomiya', 'Slumbering Court, Inazuma'],
  OceanHuedClam: ['ThemeRemuria', 'Slumbering Court, Inazuma; the sea'],
  // Sumeru: Spire of Solitary Enlightenment
  DeepwoodMemories: ['ThemeSumeru', 'Spire of Solitary Enlightenment, Avidya Forest'],
  GildedDreams: ['ThemeMirroredDreams', 'Spire of Solitary Enlightenment, Sumeru; dreams'],
  // Sumeru: City of Gold
  DesertPavilionChronicle: ['ThemeSumeruDesert', 'City of Gold, the desert'],
  FlowerOfParadiseLost: ['ThemeSandstorm', 'City of Gold, the desert'],
  // Sumeru: Molten Iron Fortress
  NymphsDream: ['ThemeFungusLand', 'Molten Iron Fortress, Sumeru'],
  VourukashasGlow: ['ThemeHypostasis', 'Molten Iron Fortress, Sumeru'],
  // Fontaine: Denouement of Sin
  MarechausseeHunter: ['ThemeFontaine', 'Denouement of Sin, Fontaine; the Marechaussee, judgment'],
  GoldenTroupe: ['ThemeFontaineInstitute', 'Denouement of Sin, Fontaine'],
  // Fontaine: Waterfall Wen
  SongOfDaysPast: ['ThemeWhalewrangler', 'Waterfall Wen, Fontaine'],
  NighttimeWhispersInTheEchoingWoods: ['ThemePerpetual', 'Waterfall Wen, Fontaine'],
  // Fontaine: Faded Theater
  FragmentOfHarmonicWhimsy: ['ThemeLavishGala', 'Faded Theater, Fontaine; a theatre'],
  UnfinishedReverie: ['ThemePoeticPages', 'Faded Theater, Fontaine'],
  // Natlan: Sanctum of Rainbow Spirits
  ScrollOfTheHeroOfCinderCity: ['ThemeNatlan', 'Sanctum of Rainbow Spirits, Natlan'],
  ObsidianCodex: ['ThemeNightRealm', 'Sanctum of Rainbow Spirits, Natlan; the Night Kingdom'],
  // Natlan: Derelict Masonry Dock
  LongNightsOath: ['ThemeNatlanDragon', 'Derelict Masonry Dock, Natlan'],
  FinaleOfTheDeepGalleries: ['ThemeOchkanatlan', 'Derelict Masonry Dock, Natlan'],
  // Nod-Krai: Frostladen Machinery
  NightOfTheSkysUnveiling: ['ThemeNodKrai', 'Frostladen Machinery, Nod-Krai'],
  SilkenMoonsSerenade: ['ThemeMoonbright', 'Frostladen Machinery, Nod-Krai'],
  // Nod-Krai: Moonchild's Treasures
  AubadeOfMorningstarAndMoon: ['ThemeGlacialMoon', "Moonchild's Treasures, Nod-Krai"],
  ADayCarvedFromRisingWinds: ['ThemeDivineWill', "Moonchild's Treasures, Nod-Krai"],
  // Snezhnaya: Inverted Glacier
  ScarletProof: ['ThemeSnezhnaya', 'Inverted Glacier, Snezhnaya'],
  HeartOfTheFurnace: ['ThemeSnowWings', 'Inverted Glacier, Snezhnaya'],
}

/** the namecard of a set, if it has one */
export const setCard = (set: string): string | undefined => SET_CARD[set]?.[0]
