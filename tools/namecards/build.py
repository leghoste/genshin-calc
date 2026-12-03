"""Theme namecards for weapons with no owner (Max, 2026-11-30: series and crafted weapons take their region's card).

Inputs: namecard pictures from Project Amber (gi.yatta.moe/assets/UI/namecard/UI_NameCardPic_<code>_P.png, game
assets, downloaded with Max's yes into .cache/namecards) and weapon-regions.json (the regions each weapon's description
and story name, from Project Amber's weapon texts, 2026-11-30).
Outputs: web/public/img/n/Theme<Name>.webp (as the character namecards) and web/src/app/weaponThemes.ts (the card of
each weapon, its tone, and why).
"""
import json, os, re, sys
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
SRC = os.path.join(ROOT, '.cache', 'namecards')
OUT = os.path.join(ROOT, 'web', 'public', 'img', 'n')
sys.path.insert(0, os.path.join(ROOT, 'tools'))

# theme -> (picture code, card name en / ru)
THEMES = {
    'ThemeMondstadt': ('Md', 'Mondstadt: Whistling Wind', 'Песнь ветра'),
    'ThemeMondstadtWatchtower': ('Kzsd', 'Mondstadt: Watchtower', 'Сторожевая башня'),
    'ThemeMondstadtBlessing': ('Md1', 'Mondstadt: Blessing', 'Молитва'),
    'ThemeMondstadtNobility': ('Md2', "Mondstadt: Hero's Fame", 'Почётный рыцарь'),
    'ThemeWindblume': ('Bp5', 'Travel Notes: Windblume', 'Анемония'),
    'ThemeDragonspine': ('Bp3', 'Travel Notes: Chalk', 'Мел'),  # Max, 2026-11-30: the card with the mountain
    'ThemeLiyue': ('Ly', 'Liyue: Stillness of Stone', 'Каменный покой'),
    'ThemeLiyueClouds': ('Ly2', 'Liyue: In the Clouds', 'Среди облаков'),
    'ThemeBlackcliff': ('Cenyan1', 'Achievement: Chasm', 'Разлом'),
    'ThemeChenyu': ('OfferingSilong', 'Chenyu: Rainjade Rite', 'Обряд Нефритового благословения'),
    'ThemeInazuma': ('Oraionokami', 'Inazuma: Sacred Sakura', 'Священная сакура'),
    'ThemeSumeru': ('Xm1', 'Sumeru: Shimmering Woods', 'Драгоценный лес'),
    'ThemeFontaine': ('FD1', 'Fontaine: Judgment', 'Правосудие'),
    'ThemeNatlan': ('NatlanSW1', 'Natlan: Divine Army', 'Священная армия'),
    'ThemeNatlanDragon': ('Natlan3', 'Natlan: Draconic Gaze', 'Драконий взор'),
    'ThemeNodKrai': ('NodKraiOffering1', 'Nod-Krai: Moonlight', 'Лунный свет'),
    'ThemeSnezhnaya': ('Snezhnaya1', 'Snezhnaya: Long Night', 'Долгая ночь'),
    'ThemeAbyss': ('Sj1', 'Achievement: Deep & Dark', 'Глубины бездны'),
    # more cards for Max's list of 2026-11-30 (desert, the Research Institute, Remuria, fishing, the Gate, Enkanomiya, a jade one)
    'ThemeSumeruDesert': ('Xm2', 'Sumeru: Sandtreader', 'Идущий по песку'),
    'ThemeFontaineInstitute': ('Fontaine1', 'Fontaine: Wondrous Machine', 'Удивительный механизм'),
    'ThemeRemuria': ('Deep', 'Fontaine: Attunement', 'Настройка инструмента'),
    'ThemeFishing': ('Fishing', 'Achievement: Nails', 'Гвозди'),
    'ThemeGate': ('Ysxf2', 'Achievement: Gate', 'Врата'),
    'ThemeEnkanomiya': ('Daoqi4', 'Inazuma: Tokoyo', 'Токоё'),
    'ThemeJade': ('Chenyu1', 'Achievement: Adeptal Valley', 'Долина Адептов'),
    # enemy cards (2026-11-30, Max: a thematic card behind every enemy): achievement cards for the bosses they are
    # named after (the wiki's namecard descriptions), the hilichurls' and the hypostases' own cards, a few places
    'ThemeHilichurl': ('Olah1', 'Achievement: Hill Dwellers', 'Горный житель'),
    'ThemeHypostasis': ('EffigyChallenge', 'Celebration: Hypostasis', 'Гипостазис'),
    'ThemeStoneDragon': ('Tzz4', 'Achievement: Stone Dragon', 'Каменный дракон'),
    'ThemeThunderclap': ('Tzz5', 'Achievement: Thunderclap', 'Раскат грома'),
    'ThemeMirroredDreams': ('Tzz6', 'Achievement: Mirrored Dreams', 'Зеркальные воспоминания'),
    'ThemeTransientTwilight': ('Tzz7', 'Achievement: Transient Twilight', 'Сумерки перехода'),
    'ThemePerpetual': ('Tzz8', 'Achievement: Perpetual', 'Постоянство'),
    'ThemeWhalewrangler': ('Tzz9', 'Achievement: Whalewrangler', 'Укротитель китов'),
    'ThemeBlaze': ('Tzz10', 'Achievement: Blaze', 'Пламя'),
    'ThemeFungusLand': ('Bp19', 'Travel Notes: Fungus Land', 'Грибная страна'),
    'ThemeSandstorm': ('Xm3', 'Sumeru: Sandstorm', 'Песчаная буря'),
    'ThemeTsurumi': ('Daoqi3', 'Inazuma: Eagleplume', 'Перо орла'),
    'ThemeNightRealm': ('Dfcq1', 'Achievement: Lord of the Night', 'Владыка ночи'),
    'ThemeMoonbright': ('Moon', 'Nod-Krai: Moonbright', 'Лунное сияние'),
    'ThemeSnowWings': ('Snezhnaya2', 'Snezhnaya: Snow Wings', 'Снежные крылья'),
    'ThemeOchkanatlan': ('Natlan2', 'Natlan: Fleeting Dreams', 'Мимолётные грёзы'),
    'ThemeKhaenriah': ('Ysxf7', 'Achievement: Resplendence', 'Великолепие'),
    'ThemeRainbow': ('Yszj', 'Achievement: Colors of the Rainbow', 'Цвета радуги'),
    'ThemeVastness': ('Google', 'Celebration: Vastness', 'Необъятность'),
    'ThemeDivineWill': ('Bp15', 'Travel Notes: Divine Will', 'Провидение'),
    'ThemeRealmsRocked': ('GreatFestivalV2', 'Travel Notes: The Realms Rocked', 'Рок-королевства'),
    'ThemePoeticPages': ('RoleCombat', 'Achievement: Poetic Pages', 'Поэтичные страницы'),
    'ThemeGlacialMoon': ('Bp44', 'Travel Notes: Glacial Moon', 'Ледяная луна'),
    'ThemeLavishGala': ('RedandWhite3', 'Celebration: Lavish Gala', 'Пиршество'),  # Max, 2026-12-01: La Signora's card
    # artifact sets (Allogenes «My artifacts», the Atlas set card; app/setCards.ts): a card from the region of the set's
    # domain, a different one for each set of a domain; Max's picks of 2026-12-03 where the set's story points elsewhere
    'ThemeSnowySummit': ('Xssdlk', 'Achievement: Snowy Summit', 'Снежный пик'),
    'ThemeOverflowingMemories': ('KzsdOffering', 'Empty Temple: Overflowing Memories', 'Воспоминания'),
    'ThemeChallenger': ('Tzz1', 'Achievement: Challenger', 'Испытания'),
    'ThemeTunefulDelight': ('Concert', 'Celebration: Tuneful Delight', 'Внимательное ухо'),
    'ThemeRhythmAndRhyme': ('Bp21', 'Travel Notes: Rhythm and Rhyme', 'Благозвучие'),
    'ThemeSnowyLand': ('Zdg1', 'Achievement: Snowy Land', 'Вечный холод'),
    'ThemeRaidenEmblem': ('Dq1', 'Inazuma: Raiden Emblem', 'Эмблема Райдэн'),
    'ThemeIrodori': ('Bp14', 'Travel Notes: Irodori', 'Иродори'),
    'ThemeSangonomiya': ('Daoqi2', 'Inazuma: Sangonomiya Crest', 'Герб Сангономии'),
    'ThemeGreatDream': ('Vasara', 'Sumeru: The Great Dream', 'Большая мечта'),
    'ThemeSabzeruz': ('Bp36', 'Travel Notes: Sabzeruz', 'Сабзеруз'),
    'ThemeAmrita': ('OfferingPari', 'Sumeru: Amrita', 'Амрита'),
    'ThemeBigNews': ('Fontaine2', 'Fontaine: Big News', 'Новости'),
    'ThemeFightingSpirit': ('Dfcq2', 'Achievement: Fighting Spirit', 'Боевой дух'),
    'ThemeCompleteness': ('FD3', 'Fontaine: Completeness', 'Полнота'),
    'ThemePrimordialWaters': ('Bp26', 'Travel Notes: Primordial Waters', 'Первозданные воды'),
    'ThemeReturnOfTheFlame': ('Natlan1', 'Natlan: Return of the Flame', 'Возвращение огня'),
    'ThemeSpiritweaver': ('Bp37', 'Travel Notes: Spiritweaver', 'Плетение душ'),
    'ThemeLongestNight': ('NodKrai2', 'Nod-Krai: Lantern of Longest Night', 'Ночной фонарь'),
    'ThemeFrostfall': ('Queen1', 'Snezhnaya: Frostfall', 'Ледяная стужа'),
    # the Traveler has no friendship namecard: Max picks a battle pass card for each element (2026-11-30)
    'TravelerAnemo': ('Bp22', 'Travel Notes: Artful Intent', 'Искусный замысел'),
    'TravelerHydro': ('WishingPond', 'Fontaine: Lucine', 'Люсин'),
    'TravelerPyro': ('Csxy5', 'Achievement: All-Seeing', 'Всевидящий'),
    'TravelerGeo': ('Ly1', 'Liyue: A Thousand Ships', 'Паруса'),
    'TravelerElectro': ('Bp8', 'Travel Notes: Grand Narukami Shrine', 'Великий храм Наруками'),
    'TravelerDendro': ('Bp17', 'Travel Notes: Woodlands', 'Чаща леса'),
    'TravelerCryo': ('Csxy7', 'Achievement: Treading Snow', 'Снежный путь'),
    # the Traveler's own card, for their signature weapon (Exaiphanes Blade)
    'Traveler': ('Bp54', 'Travel Notes: Sacred Spirit', 'Боевой пропуск: Священный дух'),
}
REGION_THEME = {'mondstadt': 'ThemeMondstadt', 'dragonspine': 'ThemeDragonspine', 'liyue': 'ThemeLiyue', 'blackcliff': 'ThemeBlackcliff',
                'chenyu': 'ThemeChenyu', 'inazuma': 'ThemeInazuma', 'sumeru': 'ThemeSumeru', 'fontaine': 'ThemeFontaine',
                'natlan': 'ThemeNatlan', 'nodkrai': 'ThemeNodKrai', 'snezhnaya': 'ThemeSnezhnaya'}
# Max's own picks and series rules come first (2026-11-30)
FIXED = {
    'MemoryOfDust': ('ThemeLiyueClouds', "Zhongli's Liyue series (Max)"), 'SummitShaper': ('ThemeLiyueClouds', "Zhongli's Liyue series (Max)"),
    'TheUnforged': ('ThemeLiyueClouds', "Zhongli's Liyue series (Max)"), 'PrimordialJadeCutter': ('ThemeChenyu', "a jade valley of Liyue (Max)"),
    'LostPrayerToTheSacredWinds': ('ThemeMondstadtBlessing', 'the Church of Barbatos (Max)'), 'MailedFlower': ('ThemeWindblume', 'a festive Favonius sword (Max)'),
    'DragonspineSpear': ('ThemeDragonspine', 'Dragonspine (Max)'), 'FlameForgedInsight': ('ThemeNatlanDragon', 'Natlan, the northern island (Max)'),
    'TheBlackSword': ('ThemeAbyss', 'the Black Knight: a dark card (Max asked for a knightly or dark one)'),
}
# Max's list of 2026-11-30 for the weapons that were left (weapon key -> theme); it wins over everything below
MAX_PICKS = {
    "AlleyHunter": "ThemeMondstadt",
    "AshGravenDrinkingHorn": "ThemeNatlan",
    "BalladOfTheFjords": "ThemeNodKrai",
    "BlackmarrowLantern": "ThemeNodKrai",
    "BladeOfAtonement": "ThemeSnezhnaya",
    "BreezeborneRefrain": "ThemeSnezhnaya",
    "ChainBreaker": "ThemeNatlan",
    "ClashOfKings": "ThemeSumeruDesert",
    "CoolSteel": "ThemeMondstadt",
    "Deathmatch": "ThemeAbyss",
    "DebateClub": "ThemeLiyue",
    "DragonspineSpear": "ThemeDragonspine",
    "EndOfTheLine": "ThemeFishing",
    "EtherlightSpindlelute": "ThemeRemuria",
    "FlowingPurity": "ThemeFontaine",
    "FootprintOfTheRainbow": "ThemeNatlan",
    "ForestRegalia": "ThemeSumeru",
    "ForgedByTheGoldenMelody": "ThemeFontaineInstitute",
    "Frostbearer": "ThemeDragonspine",
    "FruitOfFulfillment": "ThemeSumeru",
    "HarbingerOfDawn": "ThemeMondstadt",
    "HereticsMoltenBlade": "ThemeNatlanDragon",
    "IbisPiercer": "ThemeSumeruDesert",
    "JadeVista": "ThemeJade",
    "LuxuriousSeaLord": "ThemeFishing",
    "MagicGuide": "ThemeMondstadt",
    "MasterKey": "ThemeNodKrai",
    "Moonpiercer": "ThemeSumeru",
    "MoonweaversDawn": "ThemeNodKrai",
    "NewBough": "ThemeSnezhnaya",
    "OathswornEye": "ThemeEnkanomiya",
    "OtherworldlyStory": "ThemeMondstadt",
    "ProspectorsDrill": "ThemeNodKrai",
    "ProspectorsShovel": "ThemeNodKrai",
    "RavenBow": "ThemeMondstadt",
    "RecurveBow": "ThemeMondstadt",
    "RightfulReward": "ThemeFontaine",
    "RingOfYaxche": "ThemeNatlan",
    "Rust": "ThemeLiyue",
    "SacrificersStaff": "ThemeNodKrai",
    "SapwoodBlade": "ThemeSumeru",
    "ScionOfTheBlazingSun": "ThemeSumeruDesert",
    "SerenitysCall": "ThemeNodKrai",
    "SerpentSpine": "ThemeLiyue",
    "SharpshootersOath": "ThemeMondstadt",
    "Slingshot": "ThemeLiyue",
    "SnareHook": "ThemeNodKrai",
    "SnowTombedStarsilver": "ThemeDragonspine",
    "SongOfStillness": "ThemeFontaine",
    "SongOfTheVigil": "ThemeSnezhnaya",
    "SwordOfDescension": "ThemeGate",
    "SwordOfNarzissenkreuz": "ThemeFontaine",
    "TheAlleyFlash": "ThemeMondstadt",
    "TheCatch": "ThemeFishing",
    "TheFlute": "ThemeMondstadt",
    "TheViridescentHunt": "ThemeMondstadt",
    "ThrillingTalesOfDragonSlayers": "ThemeMondstadt",
    "TravelersHandySword": "ThemeMondstadt",
    "TwinNephrite": "ThemeChenyu",
    "WanderingEvenstar": "ThemeSumeru",
    "WhiteIronGreatsword": "ThemeMondstadt",
    "WintersHeavyHeart": "ThemeSnezhnaya"
}
SERIES = [(r'^(Sacrificial(?!Jade)|Royal)', 'ThemeMondstadtNobility', 'Mondstadt nobility (Max)'),
          (r'^Skyward', 'ThemeMondstadtWatchtower', "blessed by Venti: Mondstadt (Max)"),
          (r'^(Blackcliff|Prototype|Lithic)', 'ThemeBlackcliff', 'the Blackcliff Forge of Liyue (Max)'),
          (r'^Favonius', 'ThemeMondstadtNobility', 'the Favonius series: Mondstadt nobility too (Max)'),
          (r'^(Frostbearer|SnowTombedStarsilver|DragonspineSpear)$', 'ThemeDragonspine', 'Dragonspine')]


def tone(img):
    small = cv2.resize(img[:, :, :3], (48, 24), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(np.float32)
    w = (hsv[:, 1] / 255) ** 2 * (hsv[:, 2] / 255) + 1e-3
    ang = hsv[:, 0] * (np.pi / 90)
    hue = (np.arctan2((np.sin(ang) * w).sum(), (np.cos(ang) * w).sum()) * 90 / np.pi) % 180
    sat = min(200.0, float((hsv[:, 1] * w).sum() / w.sum()))
    b, g, r = cv2.cvtColor(np.uint8([[[hue, max(sat, 70), 170]]]), cv2.COLOR_HSV2BGR)[0, 0]
    return f'#{r:02x}{g:02x}{b:02x}'


# a picture already in img/n whose source is not in this machine's cache keeps its file and its tone
OLD_TONE = dict(re.findall(r"^  (\w+): '(#[0-9a-f]{6})',", open(os.path.join(ROOT, 'web', 'src', 'app', 'weaponThemes.ts'), encoding='utf-8').read(), re.M))
tones = {}
for key, (code, en, ru) in THEMES.items():
    png = os.path.join(SRC, f'UI_NameCardPic_{code}_P.png')
    img = cv2.imread(png, cv2.IMREAD_UNCHANGED) if os.path.exists(png) else None
    if img is None and key in OLD_TONE and os.path.exists(os.path.join(OUT, key + '.webp')):
        tones[key] = OLD_TONE[key]
        continue
    if img is None: raise SystemExit(f'missing picture {code}')
    if img.shape[2] == 4: img = img[:, :, :3]
    cv2.imwrite(os.path.join(OUT, key + '.webp'), img, [cv2.IMWRITE_WEBP_QUALITY, 84])  # the game's own 840x400, untouched
    tones[key] = tone(img)

weapons = json.load(open(os.path.join(ROOT, 'web', 'src', 'data', 'weapons.json'), encoding='utf-8'))
regions = json.load(open(os.path.join(HERE, 'weapon-regions.json'), encoding='utf-8'))
sig = open(os.path.join(ROOT, 'web', 'src', 'app', 'signatureWeapons.ts'), encoding='utf-8').read()
owned = set(re.findall(r"^  (\w+): '", sig, re.M))
pick = {}
for key, w in weapons.items():
    if key in owned or w['rarity'] < 3: continue
    if key in MAX_PICKS: pick[key] = (MAX_PICKS[key], "Max's pick"); continue
    if key in FIXED: pick[key] = FIXED[key]; continue
    s = next(((t, why) for pat, t, why in SERIES if re.search(pat, key)), None)
    if s: pick[key] = s; continue
    hits = regions.get(w['name']['en'], '')
    if hits:
        region = re.match(r'([a-z]+)', hits).group(1)
        pick[key] = (REGION_THEME[region], f'its story names {region} ({hits})')

lines = ['// Generated by tools/namecards/build.py: weapons with no owner on their region\'s namecard (Max, 2026-11-30: series',
         '// and crafted weapons take their region\'s card). Pictures: game namecards via Project Amber.',
         'export const THEME_NAME: Record<string, { en: string; ru: string }> = {']
lines += [f"  {k}: {{ en: {json.dumps(v[1])}, ru: {json.dumps(v[2], ensure_ascii=False)} }}," for k, v in THEMES.items()] + ['}']
lines += ['export const THEME_TONE: Record<string, string> = {'] + [f"  {k}: '{v}'," for k, v in tones.items()] + ['}']
lines += ['/** weapon -> [theme card, why] */', 'export const WEAPON_THEME: Record<string, [string, string]> = {']
lines += [f"  {k}: ['{t}', {json.dumps(why)}]," for k, (t, why) in sorted(pick.items())] + ['}', '']
open(os.path.join(ROOT, 'web', 'src', 'app', 'weaponThemes.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
none = [k for k, w in weapons.items() if k not in owned and k not in pick and w['rarity'] >= 3]
print(len(pick), 'weapons on a theme card;', len(none), 'without:', ' '.join(none))

# enemies (web/src/app/enemyThemes.ts): enemy_themes.py picks the card of each of the 358 enemies
import enemy_themes
enemy_themes.write(ROOT, set(THEMES))
