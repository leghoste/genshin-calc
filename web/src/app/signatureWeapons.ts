// Signature weapons: a limited 5★ weapon released together with a character and made for them. A weapon listed here
// shows its owner's friendship namecard on its Atlas card; every other weapon has none (rarity colours).
//
// How the list was made (2026-11-30): candidates are the 5★ weapons that a 5★ character's KQM guide puts first
// (data/recs.json); each was then kept only where the pairing is common knowledge of the game's release banners.
// Standard-banner weapons (Skyward series, Wolf's Gravestone, Aquila Favonia, Amos' Bow, Lost Prayer) and weapons
// without one clear owner (Primordial Jade Cutter, the Liyue 1.1 set) are left out on purpose.
// NOT yet checked against an independent source, so not listed (their KQM first pick is in brackets):
// A Teaspoon of Transcendence (Sandrone), Angelos' Heptades (Nicole), Athame Artis (Durin), Disaster and Remorse
// (Lohen), Gest of the Mighty Wolf (Varka), Hymn of the Maelstrom (Vodyanitsa), Lightbearing Moonshard (Zibai),
// Nocturne's Curtain Call (Columbina), Whitelake Frostfeather (Odette), Beyond the Chrysalis, Exaiphanes Blade,
// Starsealed Edict, The Daybreak Chronicles.
export const SIGNATURE_OWNER: Record<string, string> = {
  AThousandBlazingSuns: 'Mavuika',
  AThousandFloatingDreams: 'Nahida',
  Absolution: 'Clorinde',
  AquaSimulacra: 'Yelan',
  AstralVulturesCrimsonPlumage: 'Chasca',
  Azurelight: 'Skirk',
  BeaconOfTheReedSea: 'Dehya',
  BloodsoakedRuins: 'Flins',
  CalamityQueller: 'Shenhe',
  CashflowSupervision: 'Wriothesley',
  CranesEchoingCall: 'Xianyun',
  CrimsonMoonsSemblance: 'Arlecchino',
  ElegyForTheEnd: 'Venti',
  EngulfingLightning: 'RaidenShogun',
  EverlastingMoonglow: 'SangonomiyaKokomi',
  FangOfTheMountainKing: 'Kinich',
  FracturedHalo: 'Ineffa',
  FreedomSworn: 'KaedeharaKazuha',
  GoldenFrostboundOath: 'Linnea', // the project brief's reference build; the game shows it equipped on her
  HaranGeppakuFutsu: 'KamisatoAyato',
  HuntersPath: 'Tighnari',
  JadefallsSplendor: 'Baizhu',
  KagurasVerity: 'YaeMiko',
  KeyOfKhajNisut: 'Nilou',
  LightOfFoliarIncision: 'Alhaitham',
  LumidouceElegy: 'Emilie',
  MistsplitterReforged: 'KamisatoAyaka',
  NightweaversLookingGlass: 'Lauma',
  PeakPatrolSong: 'Xilonen',
  PolarStar: 'Tartaglia',
  PrimordialJadeWingedSpear: 'Xiao',
  RedhornStonethresher: 'AratakiItto',
  ReliquaryOfTruth: 'Nefer',
  SilvershowerHeartstrings: 'Sigewinne',
  SongOfBrokenPines: 'Eula',
  SplendorOfTranquilWaters: 'Furina',
  StaffOfHoma: 'HuTao',
  StaffOfTheScarletSands: 'Cyno',
  StarcallersWatch: 'Citlali',
  SunnyMorningSleepIn: 'YumemizukiMizuki',
  SurfsUp: 'Mualani',
  SymphonistOfScents: 'Escoffier',
  TheFirstGreatMagic: 'Lyney',
  ThunderingPulse: 'Yoimiya',
  TomeOfTheEternalFlow: 'Neuvillette',
  TulaytullahsRemembrance: 'Wanderer',
  UrakuMisugiri: 'Chiori',
  Verdict: 'Navia',
  VividNotions: 'Varesa',
}
