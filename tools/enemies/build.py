"""Enemies for the enemy picker (web/src/data/enemies.json): the monsters on which gcsim's catalog (generated from the
game data, pkg/catalog/monster.dm.go) and Project Amber's monster data (gi.yatta.moe/api/v2, ambr-monsters.json, read
2026-11-30) agree on RES to every element and base HP. Names en/ru from Project Amber; open-world HP by level from
gcsim's HP growth curves (catalog/curve.dm.go). Abyss / Theater HP multipliers are not included (no source)."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
g = json.load(open(os.path.join(HERE, 'gcsim-monsters.json'), encoding='utf-8'))
a = json.load(open(os.path.join(HERE, 'ambr-monsters.json'), encoding='utf-8'))
curves_src = open(os.path.join(HERE, '..', '..', '.cache', 'gcsim', 'pkg', 'catalog', 'curve.dm.go'), encoding='utf-8').read()
curves = {}
for m in re.finditer(r'GrowCurveType_(GROW_CURVE_HP\w*): \{(.*?)\n\t\}', curves_src, re.S):
    curves[m.group(1)] = [float(x) for x in re.findall(r'[\d.]+', m.group(2))]
MAP = {'pyro': 'fireSubHurt', 'dendro': 'grassSubHurt', 'hydro': 'waterSubHurt', 'electro': 'elecSubHurt', 'anemo': 'windSubHurt', 'cryo': 'iceSubHurt', 'geo': 'rockSubHurt', 'physical': 'physicalSubHurt'}
out = []
for k, gm in g.items():
    am = a.get(k)
    if not am or not am.get('res') or not am.get('en'): continue
    if any(abs(gm['res'].get(e, 0) - (am['res'].get(MAP[e]) or 0)) > 1e-6 for e in MAP): continue
    if am.get('hp') and abs(am['hp']['initValue'] - gm['hpBase']) > 1e-3: continue
    out.append({'id': int(k), 'gcsim': gm['key'], 'name': {'en': am['en'], 'ru': am.get('ru') or am['en']}, 'type': am.get('type'),
                'res': gm['res'], 'hpBase': gm['hpBase'], 'curve': gm['curve']})
out.sort(key=lambda x: (x['type'] != 'BOSS', x['name']['en']))
used = sorted({x['curve'] for x in out})
json.dump({'note': 'Enemies whose RES and base HP agree in gcsim and Project Amber; built by tools/enemies.', 'curves': {c: curves[c] for c in used if c in curves}, 'enemies': out},
          open(os.path.join(HERE, '..', '..', 'web', 'src', 'data', 'enemies.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print(len(out), used)
