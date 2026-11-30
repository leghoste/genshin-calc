"""gcsim's monster catalog (pkg/catalog/monster.dm.go, generated from the game data) -> gcsim-monsters.json:
id, gcsim key, base HP and its curve, RES per element."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '..', '..', '.cache', 'gcsim', 'pkg', 'catalog', 'monster.dm.go'), encoding='utf-8').read()
ELE = {'FireResist': 'pyro', 'GrassResist': 'dendro', 'WaterResist': 'hydro', 'ElectricResist': 'electro', 'WindResist': 'anemo', 'IceResist': 'cryo', 'RockResist': 'geo', 'PhysicalResist': 'physical'}
out = {}
for m in re.finditer(r'\n\t(\d+): \{\n(.*?)\n\t\},', src, re.S):
    body = m.group(2)
    key = re.search(r'Key: +"([^"]+)"', body).group(1)
    hp = re.search(r'BaseHp: +([\d.e+-]+)', body)
    curve = re.search(r'HpCurve: +model\.GrowCurveType_(\w+)', body)
    res = {ELE[k]: float(v) for k, v in re.findall(r'(\w+Resist): +([-\d.e+]+)', body) if k in ELE}
    out[m.group(1)] = {'key': key, 'hpBase': float(hp.group(1)) if hp else None, 'curve': curve.group(1) if curve else None, 'res': res}
json.dump(out, open(os.path.join(HERE, 'gcsim-monsters.json'), 'w', encoding='utf-8'), indent=0)
print(len(out))
