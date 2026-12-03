# Vendors game icons for the site: reads Genshin Optimizer's asset folders (a sparse clone of
# frzyc/genshin-optimizer at .cache/go-assets, paths libs/gi/assets) and writes small WebP files to web/public/img.
# Only keys present in web/src/data (the live roster filter of tools/import-go.mjs) are exported, so no beta content.
#
#   python tools/build-assets.py [path-to-go-assets-clone]
#
# Output:
#   c/<Char>.webp   face icon, 160 px (cl/: 256 px for the Atlas card)
#   s/<Char>.webp   side icon, 80 px
#   n/<Char>.webp   friendship namecard art, 840x400 (the game's size)
#   t/<Char>.webp   talent strip, 11 cells of 56 px: skill, burst, passive1-3, constellation1-6
#   w/<Weapon>.webp weapon icon, 112 px (wl/: 256 px for the Atlas card)
#   a/<Set>.webp    artifact strip, 5 cells of 72 px: flower, plume, sands, goblet, circlet (al/: 160 px, for big icons)
#   ui/*.webp       weapon type icons, artifact slot pictograms (Slot_<slot>)
# Needs opencv-python (numpy).
import json
import os
import re
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache', 'go-assets')
GEN = os.path.join(GO, 'libs', 'gi', 'assets', 'src', 'gen')
MISC = os.path.join(GO, 'libs', 'gi', 'assets', 'src', 'assets')
DATA = os.path.join(ROOT, 'web', 'src', 'data')
OUT = os.path.join(ROOT, 'web', 'public', 'img')

TALENTS = ['skill', 'burst', 'passive1', 'passive2', 'passive3'] + [f'constellation{i}' for i in range(1, 7)]
SLOTS = ['flower', 'plume', 'sands', 'goblet', 'circlet']


def index(folder):
    """name -> file from GO's generated index.ts"""
    src = open(os.path.join(folder, 'index.ts'), encoding='utf8').read()
    return {m[1]: os.path.join(folder, m[2]) for m in re.finditer(r"import (\w+) from '\./([^']+)'", src)}


def read(path):
    img = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGRA)
    if img.shape[2] == 3:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
    return img


def resize(img, w, h):
    """area resize on premultiplied alpha (no dark fringes)"""
    f = img.astype(np.float32)
    a = f[:, :, 3:4] / 255
    f[:, :, :3] *= a
    f = cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA if w < img.shape[1] else cv2.INTER_CUBIC)
    a = np.clip(f[:, :, 3:4], 1e-6, 255) / 255
    f[:, :, :3] = np.where(f[:, :, 3:4] > 0.5, f[:, :, :3] / a, 0)
    return np.clip(f, 0, 255).astype(np.uint8)


def head_crop(img):
    """The game's side icons keep the head in the lower right two thirds of the canvas, so in a small circle it looks
    tiny. Crop to the drawn part: a square as large as the head with its hair, bottom-aligned, centred on it."""
    ys, xs = np.where(img[:, :, 3] > 40)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    # a little air around the head, so hair and horns do not touch the circle
    side = int(max(x1 - x0, y1 - y0) * 1.16)
    cx = (x0 + x1) // 2
    out = np.zeros((side, side, 4), np.uint8)
    sx0 = cx - side // 2
    for_x0, for_x1 = max(sx0, 0), min(sx0 + side, img.shape[1])
    # the neck sits on the bottom edge; the air goes above and to the sides
    src = img[max(0, y1 - side):y1, for_x0:for_x1]
    out[side - src.shape[0]:, for_x0 - sx0:for_x0 - sx0 + src.shape[1]] = src
    return out


def gacha(name):
    """The game's large art for a wish (weapons 512x1024, characters 2048x1024) by its game file name, from the Project
    Amber asset CDN; cached in .cache/gamedata/gacha. None when the CDN has no such file."""
    import urllib.error
    import urllib.request
    cache = os.path.join(ROOT, '.cache', 'gamedata', 'gacha')
    os.makedirs(cache, exist_ok=True)
    f = os.path.join(cache, name)
    if not os.path.exists(f):
        try:
            req = urllib.request.Request('https://gi.yatta.moe/assets/UI/' + name, headers={'User-Agent': 'Mozilla/5.0'})
            data = urllib.request.urlopen(req, timeout=120).read()
        except (urllib.error.URLError, TimeoutError):
            data = b''
        open(f, 'wb').write(data)
    if os.path.getsize(f) < 1000:
        return None
    return read(f)


def tone(img):
    """leading colour of a picture: the mean of its pixels weighted by how saturated they are, at a mid brightness"""
    small = cv2.resize(img[:, :, :3], (48, 24), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(np.float32)
    w = (hsv[:, 1] / 255) ** 2 * (hsv[:, 2] / 255) + 1e-3
    ang = hsv[:, 0] * (np.pi / 90)
    hue = (np.arctan2((np.sin(ang) * w).sum(), (np.cos(ang) * w).sum()) * 90 / np.pi) % 180
    sat = min(200.0, float((hsv[:, 1] * w).sum() / w.sum()))
    b, g, r = cv2.cvtColor(np.uint8([[[hue, max(sat, 70), 170]]]), cv2.COLOR_HSV2BGR)[0, 0]
    return f'#{r:02x}{g:02x}{b:02x}'


def trim(img, pad=6):
    """cut the empty margins off (the wish art of a catalyst or a bow fills a small part of its canvas)"""
    ys, xs = np.where(img[:, :, 3] > 24)
    return img[max(ys.min() - pad, 0):ys.max() + 1 + pad, max(xs.min() - pad, 0):xs.max() + 1 + pad]


def fit(img, side):
    """scale down so the longer side is at most `side` (never up)"""
    h, w = img.shape[:2]
    k = min(1.0, side / max(h, w))
    return resize(img, max(1, round(w * k)), max(1, round(h * k))) if k < 1 else img


def frame_weapon(art, wtype):
    """The wish art shows a weapon upright. For the card's head it is laid on the diagonal, whole: the longer and
    thinner it is, the further it leans (a polearm about 60 degrees from upright, a bow about 40, a catalyst barely),
    so that every weapon fills a wide box of the same shape. Returns the leaned art, trimmed, at most 640 px wide."""
    img = trim(art, 2)
    h, w = img.shape[:2]
    slim = h / max(w, 1)
    angle = 10.0 if slim < 1.35 else float(np.interp(slim, [1.35, 2.0, 3.2, 5.0], [24, 42, 56, 62]))
    # the wish art holds a sword or a claymore point down; on the card the point goes up and to the right, like the
    # game's own icons
    if wtype in ('sword', 'claymore'):
        angle += 180
    d = int(np.ceil(np.hypot(h, w))) + 8
    canvas = np.zeros((d, d, 4), np.uint8)
    y0, x0 = (d - h) // 2, (d - w) // 2
    canvas[y0:y0 + h, x0:x0 + w] = img
    # premultiplied, so the turn leaves no dark fringe
    f = canvas.astype(np.float32)
    f[:, :, :3] *= f[:, :, 3:4] / 255
    m = cv2.getRotationMatrix2D((d / 2, d / 2), -angle, 1.0)  # clockwise: the tip goes up and to the right
    f = cv2.warpAffine(f, m, (d, d), flags=cv2.INTER_CUBIC)
    al = np.clip(f[:, :, 3:4], 1e-6, 255) / 255
    f[:, :, :3] = np.where(f[:, :, 3:4] > 0.5, f[:, :, :3] / al, 0)
    out = trim(np.clip(f, 0, 255).astype(np.uint8), 4)
    return fit(out, 640)


def write(path, img, q=82):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ok, buf = cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, q])
    assert ok, path
    buf.tofile(path)
    return len(buf)


def strip(files, cell):
    out = np.zeros((cell, cell * len(files), 4), np.uint8)
    for i, f in enumerate(files):
        if f and os.path.exists(f):
            out[:, i * cell:(i + 1) * cell] = resize(read(f), cell, cell)
    return out


def main():
    chars = [c['key'] for c in json.load(open(os.path.join(DATA, 'characterIndex.json'), encoding='utf8'))]
    wdata = json.load(open(os.path.join(DATA, 'weapons.json'), encoding='utf8'))
    weapons = list(wdata)
    wtypes = {k: v['weaponType'] for k, v in wdata.items()}
    sets = list(json.load(open(os.path.join(DATA, 'artifactSets.json'), encoding='utf8')))
    total = 0
    tones = {}
    for k in chars:
        ix = index(os.path.join(GEN, 'chars', k))
        face = index(os.path.join(GEN, 'chars', 'TravelerF')) if k.startswith('Traveler') else ix
        total += write(os.path.join(OUT, 'c', k + '.webp'), resize(read(face['icon']), 160, 160))
        # the Atlas card shows the icon large: the game's own 256 px, untouched
        total += write(os.path.join(OUT, 'cl', k + '.webp'), read(face['icon']), 86)
        total += write(os.path.join(OUT, 's', k + '.webp'), resize(head_crop(read(face['iconSide'])), 80, 80))
        if 'banner' in ix:
            total += write(os.path.join(OUT, 'n', k + '.webp'), read(ix['banner']), 84)  # the game's own 840x400, untouched
            tones[k] = tone(read(ix['banner']))
        total += write(os.path.join(OUT, 't', k + '.webp'), strip([ix.get(t) for t in TALENTS], 56), 80)
    # the Traveler as Lumine (F) or Aether (M), and both in the outfit the game added for them (worn by the Cryo
    # Traveler on this site); the page picks one by the reader's choice (app/icons.tsx)
    for g, girl in (('F', True), ('M', False)):
        base = index(os.path.join(GEN, 'chars', 'Traveler' + g))
        who = 'PlayerGirl' if girl else 'PlayerBoy'
        looks = {'': (read(base['icon']), read(base['iconSide'])),
                 'Cryo': (gacha(f'UI_AvatarIcon_{who}CostumeCWXR.png'), gacha(f'UI_AvatarIcon_Side_{who}CostumeCWXR.png'))}
        for suffix, (icon, side) in looks.items():
            if icon is None or side is None:
                continue
            k = f'Traveler{g}{suffix}'
            total += write(os.path.join(OUT, 'c', k + '.webp'), resize(icon, 160, 160))
            total += write(os.path.join(OUT, 'cl', k + '.webp'), icon, 86)
            total += write(os.path.join(OUT, 's', k + '.webp'), resize(head_crop(side), 80, 80))
    # the namecards' leading colours, for the frames of the cards that sit on them
    lines = ['// Generated by tools/build-assets.py: the leading colour of each friendship namecard.', 'export const CARD_TONE: Record<string, string> = {']
    lines += [f"  {k}: '{v}'," for k, v in tones.items()] + ['}']
    open(os.path.join(ROOT, 'web', 'src', 'app', 'cardTones.ts'), 'w', encoding='utf8', newline='\n').write('\n'.join(lines) + '\n')
    for k in weapons:
        ix = index(os.path.join(GEN, 'weapons', k))
        total += write(os.path.join(OUT, 'w', k + '.webp'), resize(read(ix['icon']), 112, 112))
        art = gacha(os.path.basename(ix['icon']).replace('UI_EquipIcon_', 'UI_Gacha_EquipIcon_'))
        total += write(os.path.join(OUT, 'wl', k + '.webp'), frame_weapon(art, wtypes[k]) if art is not None else read(ix['icon']), 84)
    for k in sets:
        ix = index(os.path.join(GEN, 'artifacts', k))
        total += write(os.path.join(OUT, 'a', k + '.webp'), strip([ix.get(s) for s in SLOTS], 72))
        total += write(os.path.join(OUT, 'al', k + '.webp'), strip([ix.get(s) for s in SLOTS], 160), 84)
    for t in ['sword', 'claymore', 'polearm', 'bow', 'catalyst']:
        total += write(os.path.join(OUT, 'ui', t + '.webp'), resize(read(os.path.join(MISC, f'icon_{t}.png')), 64, 64))
    for s in SLOTS:  # the inventory filter's neutral slot pictograms, white on transparent
        total += write(os.path.join(OUT, 'ui', 'Slot_' + s + '.webp'), resize(read(os.path.join(MISC, f'icon_slot_{s}.png')), 64, 64))
    print(f'{len(chars)} characters, {len(weapons)} weapons, {len(sets)} sets, {total / 1e6:.2f} MB')


main()


def svg_paths():
    """element and stat glyphs (24x24, one path each) from GO's svgicons -> web/src/app/iconPaths.ts"""
    base = os.path.join(GO, 'libs', 'gi', 'svgicons', 'src', 'icons')
    want = {'Element': ['Anemo', 'Cryo', 'Dendro', 'Electro', 'Geo', 'Hydro', 'Physical', 'Pyro'],
            'Stats': ['Atk', 'CritDmg', 'CritRate', 'Def', 'EleMas', 'EnerRech', 'HealingBonus', 'Hp']}
    lines = ['// Generated by tools/build-assets.py from Genshin Optimizer svgicons (MIT). 24x24 viewBox, one path each.',
             'export const ICON_PATHS: Record<string, string> = {']
    faint = []
    for folder, names in want.items():
        for n in names:
            src = open(os.path.join(base, folder, n + 'Icon.tsx'), encoding='utf8').read()
            # an icon is one or more <path>s; those with an opacity are its lighter parts
            full, light = [], []
            for m in re.finditer(r'<path\b(.*?)/>', src, re.S):
                d = re.sub(r'\s+', ' ', re.search(r'\bd="([^"]+)"', m[1])[1]).strip()
                (light if 'opacity' in m[1] else full).append(d)
            key = n[0].lower() + n[1:]
            lines.append(f"  {key}: '{' '.join(full)}',")
            if light:
                faint.append(f"  {key}: '{' '.join(light)}',")
    lines.append('}')
    lines += ['/** the lighter parts of some glyphs (drawn at reduced opacity) */', 'export const ICON_FAINT: Record<string, string> = {'] + faint + ['}']
    open(os.path.join(ROOT, 'web', 'src', 'app', 'iconPaths.ts'), 'w', encoding='utf8', newline='\n').write('\n'.join(lines) + '\n')


svg_paths()


STATUS = ['UI_Buff_Element_' + e for e in ['Fire', 'Water', 'Wind', 'Electric', 'Grass', 'Ice', 'Rock']] + [
    'UI_Buff_Item_Atk_Add', 'UI_Buff_Item_Atk_CritRate', 'UI_Buff_Item_Def_Add', 'UI_Buff_Item_Recovery_HpAdd', 'UI_Buff_Item_SpecialEffect',
    'UI_Buff_Item_Other_SPAdd'] + [f'UI_Buff_Item_{k}_{e}' for k in ['Atk_ElementHurt', 'Def_Resistance'] for e in ['Fire', 'Water', 'Wind', 'Elect', 'Grass', 'Ice', 'Rock']]


def status_icons():
    """The game's own status icons (the ones shown over the HP bar): element auras and buff marks. GO does not carry
    them, so they come from the Project Amber asset CDN by their game file names (the names are listed in the game's
    data tables, e.g. MaterialExcelConfigData effectIcon); cached in .cache/gamedata/icons. -> ui/<name>.webp"""
    import urllib.request
    cache = os.path.join(ROOT, '.cache', 'gamedata', 'icons')
    os.makedirs(cache, exist_ok=True)
    for n in STATUS:
        f = os.path.join(cache, n + '.png')
        if not os.path.exists(f):
            req = urllib.request.Request(f'https://gi.yatta.moe/assets/UI/{n}.png', headers={'User-Agent': 'Mozilla/5.0'})
            open(f, 'wb').write(urllib.request.urlopen(req, timeout=30).read())
        img = read(f)
        side = 64
        write(os.path.join(OUT, 'ui', n.replace('UI_Buff_', '') + '.webp'), resize(img, side, side), 92)



def role_icons():
    """The game's Imaginarium Theater role icons (On-Field, Off-Field, DPS, Support, Survivability) -> ui/Role_<id>.webp.
    The game data names no files for them and Project Amber does not carry them, so they are the Genshin wiki's copies
    of the in-game icons (roles.json lists their addresses), saved by hand through a browser into
    .cache/gamedata/roles/<id>.png with Max's permission (2026-11-30); a script's request for them is refused."""
    src = os.path.join(ROOT, '.cache', 'gamedata', 'roles')
    for n in ['onField', 'offField', 'dps', 'support', 'survival']:
        f = os.path.join(src, n + '.png')
        if os.path.exists(f):
            write(os.path.join(OUT, 'ui', 'Role_' + n + '.webp'), read(f), 92)


status_icons()
role_icons()
