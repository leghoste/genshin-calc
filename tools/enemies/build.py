"""Enemies for the enemy picker (web/src/data/enemies.json): every combat entry of the in-game Living Beings archive,
from the Enemies section's data (web/src/data/enemyGallery.json, built and checked by build_gallery.py): its default
variant's RES per element, base HP and HP curve, names en/ru. Run build_gallery.py first.

Until 2026-11-30 this list matched Project Amber's archive id to gcsim's monster id, which missed the 46 entries whose
archive id is not the id of a fighting variant (Childe, La Signora, the Raiden boss, the Knave, the Fontaine meks...).
The 312 it had are unchanged."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', '..', 'web', 'src', 'data')
g = json.load(open(os.path.join(DATA, 'enemyGallery.json'), encoding='utf-8'))
LONG = {'hp': 'GROW_CURVE_HP', 'hp2': 'GROW_CURVE_HP_2', 'hpEnv': 'GROW_CURVE_HP_ENVIRONMENT', 'hpSmall': 'GROW_CURVE_HP_LITTLEMONSTER', 'eventHp': 'GROW_CURVE_ACTIVITY_HP_1'}
out = []
for e in g['enemies']:
    v = e['variants'][e['primary']]
    out.append({'id': e['id'], 'gcsim': e['key'], 'name': e['name'], 'type': e['family'], 'res': v['res'], 'hpBase': v['hp'][0], 'curve': LONG[v['hp'][1]]})
out.sort(key=lambda x: (x['type'] != 'BOSS', x['name']['en']))
used = sorted({x['curve'] for x in out})
inv = {v: k for k, v in LONG.items()}
json.dump({'note': 'Every combat enemy of the in-game archive, default variant; built by tools/enemies/build.py from enemyGallery.json (checked against gcsim, the game files and the wiki: tools/enemies/REPORT.md).',
           'curves': {c: g['curves'][inv[c]] for c in used}, 'enemies': out},
          open(os.path.join(DATA, 'enemies.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print(len(out), used)
