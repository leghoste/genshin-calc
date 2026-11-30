"""Enemy portraits for the Enemies section: the archive icons (UI_MonsterIcon_*, 256 px, from Project Amber's
gi.yatta.moe/assets/UI/monster/<icon>.png, saved to .cache/enemy-icons as PNG or WebP) -> web/public/img/e/<key>.webp
(128 px, grid tiles) and el/<key>.webp (256 px, the card). Keys and icon names come from web/src/data/enemyGallery.json.
Needs Pillow.   python tools/enemies/build_icons.py [icon-dir]"""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache', 'enemy-icons')
OUT = os.path.join(ROOT, 'web', 'public', 'img')
data = json.load(open(os.path.join(ROOT, 'web', 'src', 'data', 'enemyGallery.json'), encoding='utf-8'))
for d in ('e', 'el'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
missing = []
for e in data['enemies']:
    src = next((os.path.join(SRC, e['icon'] + x) for x in ('.png', '.webp') if os.path.exists(os.path.join(SRC, e['icon'] + x))), None)
    if not src:
        missing.append(e['icon']); continue
    im = Image.open(src).convert('RGBA')
    if im.size != (256, 256):
        im = im.resize((256, 256), Image.LANCZOS)
    im.save(os.path.join(OUT, 'el', e['key'] + '.webp'), 'WEBP', quality=85, method=6)
    im.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, 'e', e['key'] + '.webp'), 'WEBP', quality=85, method=6)
print(len(data['enemies']) - len(missing), 'portraits;', 'missing:', missing)
