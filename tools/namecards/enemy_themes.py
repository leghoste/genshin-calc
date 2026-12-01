"""The namecard behind each enemy's card in the Enemies section (Max, 2026-11-30: 'a thematic card for every enemy').

Order: an enemy's own pick (a boss and the character or achievement card that is about it), then its group (Hypostases,
Fungi, Fatui...), then its archive section, then the region of the version it came out in. Every pick says why.
The achievement cards were matched by the wiki's namecard descriptions (Achievement: Whalewrangler names the
All-Devouring Narwhal, Thunderclap the Thunder Manifestation's 'resentful rage', Perpetual the 'mechanical dancer',
Transient Twilight quotes Apep, Blaze the 'corroded' titan, Mirrored Dreams the desert's dreams...).
Called by build.py; writes web/src/app/enemyThemes.ts."""
import json, os

# enemy key -> (card, why)
OWN = {
    'stormterror': ('Venti', "Dvalin is Venti's dragon: the Anemo Archon's card"),
    'lupusboreasdominatorofwolves': ('Razor', "Andrius raised Razor's wolf pack: Razor's card (Wolvensprint)"),
    'childe': ('Tartaglia', "Childe's own card"),
    'magatsumitakenarukaminomikoto': ('RaidenShogun', "the Raiden Shogun's own card"),
    'shoukinokamitheprodigal': ('ThemeRealmsRocked', "Travel Notes: The Realms Rocked (Max's pick)"),
    'thegamebeforethegate': ('ThemePoeticPages', "Achievement: Poetic Pages: the Hexenzirkel witches' card for their chess game (Max's pick)"),
    'theknave': ('Arlecchino', "the Knave is Arlecchino: her own card"),
    'azhdaha': ('ThemeStoneDragon', 'Achievement: Stone Dragon (the Azhdaha achievements)'),
    'alldevouringnarwhal': ('ThemeWhalewrangler', 'Achievement: Whalewrangler: its description names the All-Devouring Narwhal'),
    'lordoferodedprimalfire': ('ThemeBlaze', 'Achievement: Blaze: the flame "corroded by the tenebrous dark"'),
    'guardianofapepsoasis': ('ThemeTransientTwilight', "Achievement: Transient Twilight quotes Apep"),
    'thundermanifestation': ('ThemeThunderclap', 'Achievement: Thunderclap: "its resentful rage, and its tiny wish"'),
    'icewindsuite': ('ThemePerpetual', 'Achievement: Perpetual: "the tireless mechanical dancer"'),
    'algorithmofsemiintransientmatrixofoverseernetwork': ('ThemeMirroredDreams', 'Achievement: Mirrored Dreams: the construct on the card, in the desert of dreams'),
    'setekhwenut': ('ThemeSandstorm', 'Sumeru: Sandstorm: the desert worm of the sandstorms'),
    'goldenwolflord': ('ThemeTsurumi', 'Inazuma: Eagleplume: Tsurumi Island, where it is fought'),
    'jadeplumeterrorshroom': ('ThemeSumeru', 'the rainforest of Sumeru'),
    'electroregisvine': ('ThemeSumeru', 'the rainforest of Sumeru'),
    'cryoregisvine': ('ThemeLiyue', 'Liyue (Wuwang Hill / Liyue boss)'),
    'pyroregisvine': ('ThemeLiyue', 'Liyue (Liyue boss)'),
    'primogeovishap': ('ThemeStoneDragon', 'Achievement: Stone Dragon: the geovishaps, Azhdaha\'s kin'),
    'oceanid': ('ThemeLiyue', 'Liyue boss'),
    'eyeofthestorm': ('ThemeMondstadt', 'Mondstadt'),
    'maguukenki': ('ThemeInazuma', 'Inazuma'),
    'mirrormaiden': ('ThemeSnezhnaya', 'a Fatui'),
    'lasignora': ('ThemeLavishGala', "Celebration: Lavish Gala (Max's pick)"),
    'ildottore': ('ThemeDivineWill', "Travel Notes: Divine Will: Dottore in Sumeru (Max's pick)"),
    'thedoctor': ('ThemeGlacialMoon', "Travel Notes: Glacial Moon: Dottore in Nod-Krai (Max's pick)"),
    'iniquitousbaptist': ('ThemeAbyss', 'the Abyss Order'),
    'hydrotulpa': ('ThemeFontaine', 'Fontaine'),
    'emperoroffireandiron': ('ThemeFontaine', 'Fontaine'),
    'millennialpearlseahorse': ('ThemeFontaine', 'Fontaine'),
    'experimentalfieldgenerator': ('ThemeFontaineInstitute', 'Fontaine: Wondrous Machine: a Fontaine machine'),
    'legatusgolem': ('ThemeRemuria', 'Remuria'),
    'praetoriangolem': ('ThemeRemuria', 'Remuria'),
    'solitarysuanni': ('ThemeChenyu', 'Chenyu Vale'),
    'xuanwenbeast': ('ThemeChenyu', 'Chenyu Vale'),
    'lavadragonstatue': ('ThemeNatlanDragon', 'Natlan: Draconic Gaze: a dragon of Natlan'),
    'gluttonousyumkasaurmountainking': ('ThemeNatlanDragon', 'Natlan: Draconic Gaze: a saurian lord'),
    'goldflamequcusaurtyrant': ('ThemeNatlanDragon', 'Natlan: Draconic Gaze: a saurian lord'),
    'aeonblightdrake': ('ThemeKhaenriah', "Achievement: Resplendence (Max): a Ruin Machine of Khaenri'ah (the wiki's Ruin Machines family)"),
}
GROUP = {
    'Secret Source Automatons': ('ThemeOchkanatlan', "Natlan: Fleeting Dreams (Max): the draconic machines of Ochkanatlan, the Nod-Krai one (Precursor's Matrix, Frost Moon) too"),
    'Domain Keepers': ('ThemeMondstadtWatchtower', "Mondstadt: Watchtower: its description is Segment-Domain Tau, the Temple of Space above Windrest Peak, where Asmoday's Watchers and Domain Keepers stand guard"),
    'Hypostases': ('ThemeHypostasis', 'Celebration: Hypostasis'),
    'Fungi': ('ThemeFungusLand', 'Travel Notes: Fungus Land'),
    'Slimes': ('ThemeVastness', "Celebration: Vastness: the slimes on the card, found in every region (Max's pick)"),
    'Specters': ('ThemeRainbow', "Achievement: Colors of the Rainbow: the elements, specters live in every region (Max's pick)"),
    'Abyss Mages': ('ThemeAbyss', 'the Abyss Order'), 'Abyss Heralds': ('ThemeAbyss', 'the Abyss Order'), 'Abyss Lectors': ('ThemeAbyss', 'the Abyss Order'),
    'Riftwolves': ('ThemeAbyss', 'the Abyss'), 'Breacher Primuses': ('ThemeAbyss', 'the Abyss'),
    'The Black Serpents': ('ThemeKhaenriah', "Achievement: Resplendence (Max): the Black Serpent Knights and the Shadowy Husks, Khaenri'ah's cursed knights"),
    'Humanoid Ruin Machines': ('ThemeKhaenriah', "Achievement: Resplendence (Max): a Ruin Machine of Khaenri'ah (the wiki's Ruin Machines family)"), 'Ruin Sentinels': ('ThemeKhaenriah', "Achievement: Resplendence (Max): a Ruin Machine of Khaenri'ah (the wiki's Ruin Machines family)"),
    'Ruin Drakes': ('ThemeKhaenriah', "Achievement: Resplendence (Max): a Ruin Machine of Khaenri'ah (the wiki's Ruin Machines family)"), 'Ruin Machines': ('ThemeKhaenriah', "Achievement: Resplendence (Max): a Ruin Machine of Khaenri'ah (the wiki's Ruin Machines family)"),
    'Clockwork Meka': ('ThemeFontaineInstitute', 'Fontaine: Wondrous Machine: the meka of Fontaine'),
    'Primal Constructs': ('ThemeMirroredDreams', 'Achievement: Mirrored Dreams: the desert constructs'),
    'The Eremites': ('ThemeSumeruDesert', 'the desert of Sumeru'), 'Consecrated Beasts': ('ThemeSumeruDesert', 'the desert of Sumeru'),
    'Treasure Hoarders': ('ThemeLiyue', 'the Treasure Hoarders of Liyue'), 'Treasure Hoarder Potioneers': ('ThemeLiyue', 'the Treasure Hoarders of Liyue'),
    'Kairagi': ('ThemeInazuma', 'Inazuma'), 'Nobushi': ('ThemeInazuma', 'Inazuma'),
    'Bathysmal Vishaps': ('ThemeEnkanomiya', 'Inazuma: Tokoyo: Enkanomiya'),
    'Vishaps': ('ThemeLiyue', 'the vishaps of Liyue'),
    'Fontemer Aberrants': ('ThemeFontaine', 'the waters of Fontaine'), 'Tainted Hydro Phantasms': ('ThemeFontaine', 'Fontaine'),
    'Wayob Manifestations': ('ThemeNightRealm', 'Achievement: Lord of the Night: the Night Kingdom'),
    'Radiant Beasts': ('ThemeMoonbright', 'Nod-Krai: Moonbright: the moonlit beasts'),
    'Frostnight Scions': ('ThemeNodKrai', 'Nod-Krai'), 'Wasteland Wild Hunt': ('ThemeNodKrai', 'Nod-Krai'),
}
FAMILY = {'HILICHURL': ('ThemeHilichurl', 'Achievement: Hill Dwellers: the hilichurls'), 'FATUI': ('ThemeSnezhnaya', 'the Fatui'),
          'ABYSS': ('ThemeAbyss', 'the Abyss')}
REGION = [('1', 'ThemeMondstadt', 'Mondstadt'), ('2', 'ThemeInazuma', 'Inazuma'), ('3', 'ThemeSumeru', 'Sumeru'),
          ('4', 'ThemeFontaine', 'Fontaine'), ('5', 'ThemeNatlan', 'Natlan'), ('6', 'ThemeNodKrai', 'Nod-Krai'),
          ('7', 'ThemeSnowWings', 'Snezhnaya')]
# FAMILY wins over the region except where a group is set above (Fatui of Nod-Krai stay on the Fatui card)


def pick(e):
    if e['key'] in OWN:
        return OWN[e['key']]
    g = e.get('group')
    if g in GROUP:
        return GROUP[g]
    if e['family'] in FAMILY:
        return FAMILY[e['family']]
    v = (e.get('since') or '').split('.')[0]
    for major, theme, why in REGION:
        if v == major:
            return (theme, f'{why} (came out in {e["since"]})')
    return None


def write(root, themes):
    g = json.load(open(os.path.join(root, 'web', 'src', 'data', 'enemyGallery.json'), encoding='utf-8'))
    chars = set(f[:-5] for f in os.listdir(os.path.join(root, 'web', 'public', 'img', 'n')) if f.endswith('.webp'))
    out, none = {}, []
    for e in g['enemies']:
        p = pick(e)
        if not p:
            none.append(e['key']); continue
        if p[0] not in themes and p[0] not in chars:
            raise SystemExit(f'no card {p[0]} for {e["key"]}')
        out[e['key']] = p
    lines = ['// Generated by tools/namecards/build.py (enemy_themes.py): the namecard behind each enemy\'s card in the Enemies',
             '// section (img/n/<card>.webp), and why. A card is a character\'s (app/cardTones.ts) or a theme (app/weaponThemes.ts).',
             '/** enemy key -> [card, why] */', 'export const ENEMY_THEME: Record<string, [string, string]> = {']
    lines += [f"  {k}: ['{t}', {json.dumps(why, ensure_ascii=False)}]," for k, (t, why) in sorted(out.items())] + ['}', '']
    open(os.path.join(root, 'web', 'src', 'app', 'enemyThemes.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
    print(len(out), 'enemies on a card;', len(none), 'without:', ' '.join(none))
