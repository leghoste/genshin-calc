"""kqm.json (KQM quick guides, keqingmains.com/q/*: weapon and artifact-set tables, main stats, stat priority, ER
requirement; read from the site in the browser) -> web/src/data/recs.json, the recommended gear per character.
Names are matched to this site's weapon / set / character keys; what does not match is printed."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', '..', 'web', 'src', 'data')
kqm = json.load(open(os.path.join(HERE, 'kqm.json'), encoding='utf-8'))
chars = json.load(open(os.path.join(DATA, 'characterIndex.json'), encoding='utf-8'))
weapons = json.load(open(os.path.join(DATA, 'weapons.json'), encoding='utf-8'))
sets = json.load(open(os.path.join(DATA, 'artifactSets.json'), encoding='utf-8'))

norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower().replace('’', "'"))
W = {norm(w['name']['en']): k for k, w in weapons.items()}
S = {norm(s['name']['en']): k for k, s in sets.items()}
C = {norm(c['name']['en']): c for c in chars}
SLUG = {'hu-tao': 'HuTao', 'sara': 'KujouSara', 'heizou': 'ShikanoinHeizou', 'shinobu': 'KukiShinobu', 'yae': 'YaeMiko',
        'raiden': 'RaidenShogun', 'ayato': 'KamisatoAyato', 'ayaka': 'KamisatoAyaka', 'itto': 'AratakiItto', 'kokomi': 'SangonomiyaKokomi',
        'kazuha': 'KaedeharaKazuha', 'yunjin': 'YunJin', 'lan-yan': 'LanYan', 'mizuki': 'YumemizukiMizuki', 'tartaglia': 'Tartaglia',
        'dendro-traveler': 'TravelerDendro', 'hydro-traveler': 'TravelerHydro', 'pyro-traveler': 'TravelerPyro'}
keys = {c['key'] for c in chars}
ELE = ['pyro', 'hydro', 'cryo', 'electro', 'anemo', 'geo', 'dendro', 'physical']

def stat(s, ele, slot):
    """the stat named first in s"""
    s = s.lower()
    pats = [(rf'\b{e}\b[^,/>]*?(dmg|bonus)', f'{e}_dmg_') for e in ELE] + [
        (r'elemental dmg', f'{ele}_dmg_'), (r'crit dmg', 'critDMG_'), (r'crit', 'critRate_'), (r'atk', 'atk_'), (r'\bhp', 'hp_'),
        (r'\bdef', 'def_'), (r'elemental mastery|\bem\b', 'eleMas'), (r'energy|\ber\b|\ber%', 'enerRech_'), (r'heal', 'heal_')]
    best = None
    for pat, k in pats:
        m = re.search(pat, s)
        if m and (best is None or m.start() < best[0]): best = (m.start(), k)
    return best[1] if best else None

def first(cell, ele, slot):
    for part in re.split(r'\s*(?:/|,| or |≥|>|=)\s*', cell):
        k = stat(part, ele, slot)
        if k: return k
    return None

ALIAS = {'ttds': 'Thrilling Tales of Dragon Slayers', 'evenstar': 'Wandering Evenstar', 'kagura': "Kagura's Verity",
         'tulaythullah': "Tulaytullah's Remembrance", 'jadecutter': 'Primordial Jade Cutter', 'lostprayers': 'Lost Prayer to the Sacred Winds',
         'lostprayerstothesacredwinds': 'Lost Prayer to the Sacred Winds', 'lostprayer': 'Lost Prayer to the Sacred Winds',
         'elegyoftheend': 'Elegy for the End', 'flowerwreathedfeather': 'Flower-Wreathed Feathers', 'viridescenthunt': 'The Viridescent Hunt',
         'widsith': 'The Widsith', 'catch': '"The Catch"', 'thecatch': '"The Catch"', 'calamityofeshu': 'Calamity of Eshu',
         'crimsonwitch': 'Crimson Witch of Flames', 'flowerofthparadiselost': 'Flower of Paradise Lost'}
import difflib
def names(cell, table):
    cell = re.sub(r'\d★|­', '', cell)
    cell = re.sub(r'\([^)]*\)|R[1-5]', '', cell)
    out = []
    for p in re.split(r'\s*(?:,|/| or |&|\d\s*pc?\b)\s*', cell):
        n = norm(p)
        if not n: continue
        k = table.get(n) or table.get(norm(ALIAS.get(n, '')))
        if not k:
            m = difflib.get_close_matches(n, list(table), 1, 0.86)
            k = table[m[0]] if m else None
        if k and k not in out: out.append(k)
    return out

out, unmatched = {}, []
for slug, g in sorted(kqm.items()):
    if not isinstance(g, dict): continue
    s = slug.replace('-quickguide', '')
    key = SLUG.get(s) or next((k for k in keys if norm(k) == norm(s)), None) or (C.get(norm(s)) or {}).get('key')
    if not key: unmatched.append('char ' + s); continue
    ele = next(c['element'] for c in chars if c['key'] == key)
    ws = []
    for _, cell in g.get('weapons', []):
        found = names(cell, W)
        if not found and not re.search(r'catalysts?|swords?|bows?|polearms?|claymores?|options|weapons', cell, re.I): unmatched.append(f'{key} weapon: {cell}')
        ws += [w for w in found if w not in ws]
    ss = []
    for _, cell in g.get('sets', []):
        if re.match(r'\s*(2|any|artifact set)', cell, re.I): continue
        found = names(re.sub(r'^4\s*(?:-?\s*pieces?|pc|p)?\s*', '', cell, flags=re.I), S)
        if not found and re.match(r'4\s*p', cell, re.I): unmatched.append(f'{key} set: {cell}')
        ss += [x for x in found if x not in ss]
    mains = None
    for t in g.get('mains', []):
        head = [c.lower() for c in t[0]] if t else []
        if all(x in head for x in ('sands', 'goblet', 'circlet')) and len(t) >= 2:
            row = t[-1]
            m = [first(row[head.index(x)], ele, x) if head.index(x) < len(row) else None for x in ('sands', 'goblet', 'circlet')]
            mains = {'sands': m[0], 'goblet': m[1], 'circlet': m[2]}
            break
    # stat priority: the first "A > B > C" line after "Stat Priority"
    pri = []
    txt = g.get('stats', '')
    lines = txt.split('\n')
    line = next((l for l in lines if '>' in l and re.search(r'priorit|substat', l, re.I)), None) or next((l for l in lines if '>' in l and not l.startswith('Sands')), None)
    if line is None:   # a numbered list: "1. EM to ~100 2. CRIT 3. ..."
        i = txt.lower().find('priorit')
        line = re.sub(r'\d\.', '>', txt[i:i + 200]) if i >= 0 else ''
    for part in re.split(r'\s*(?:>|≥|=|/|,)\s*', re.sub(r'\(.*?\)', '', line)):
        k = stat(part, ele, None)
        if k and k not in pri: pri.append(k)
    if mains is None: mains = {}
    mains = {'sands': mains.get('sands') or ('enerRech_' if pri[:1] == ['enerRech_'] else 'atk_'),
             'goblet': mains.get('goblet') or f'{ele}_dmg_', 'circlet': mains.get('circlet') or 'critRate_'}
    # ER requirement: the lowest percentage in the ER section
    er = [int(x) for x in re.findall(r'(\d{3})\s*%', g.get('er', '').replace('–', '% ')) if 100 <= int(x) <= 300]
    rec = {'weapons': ws[:8], 'sets': ss[:4], 'src': f'https://keqingmains.com/q/{slug}/', 'updated': g.get('date')}
    rec['mains'] = mains
    if pri: rec['priority'] = pri
    if er: rec['er'] = min(er)
    out[key] = rec
json.dump({'note': 'Recommended gear from the KQM quick guides (keqingmains.com/q/), built by tools/kqm-recs.', 'chars': out},
          open(os.path.join(DATA, 'recs.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=0)
print(len(out), 'characters')
print('\n'.join(unmatched))
