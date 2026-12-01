"""KQM quick guides (keqingmains.com/q/<slug>/) -> web/src/data/kqmGuides.json: per character, the guide's
Teammates (example teams by archetype, notable teammates) and Equipment (weapons and artifact sets in the guide's
order, main stats, substat priority, ER requirements), each entry with the guide URL + section anchor.

Usage: .cache/venv/Scripts/python tools/kqm-guides/build.py [--refresh]
Pages are cached in .cache/kqm-guides/<slug>.html (fetched politely, one at a time). Needs beautifulsoup4.
The guides differ in layout (one build or several: "Support Mona" / "DPS"; sections as h1..h4), so the page is walked
in document order: a heading naming a section kind (Weapons, Artifact Sets, Artifact Stats, ER Requirements,
Example Teams, ...Teammates) switches what the following tables mean, and the nearest other heading names the build
or team archetype. Weapons and sets are matched by the game ids KQM tags them with (data-gi-id) through Yatta's lists
(.cache/yatta, see tools/data-audit), then by name; teammates by guide link, name and nickname. Anything unmatched is
printed and kept as text. Nothing is invented: a character without a guide is listed in `noGuide`.
"""
import json, os, re, sys, time, difflib, urllib.request
from bs4 import BeautifulSoup

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
DATA = os.path.join(ROOT, 'web', 'src', 'data')
# <repo>/.cache; a clone kept inside .cache (like .cache/audit-work) shares its parent's
CDIR = os.path.join(ROOT, '.cache') if os.path.isdir(os.path.join(ROOT, '.cache')) else os.path.join(ROOT, '..')
CACHE = os.path.join(CDIR, 'kqm-guides')
YATTA = os.path.join(CDIR, 'yatta')
os.makedirs(CACHE, exist_ok=True)
load = lambda p: json.load(open(p, encoding='utf-8'))

chars = load(os.path.join(DATA, 'characterIndex.json'))
weapons = load(os.path.join(DATA, 'weapons.json'))
sets = load(os.path.join(DATA, 'artifactSets.json'))
slugs = sorted(load(os.path.join(ROOT, 'tools', 'kqm-recs', 'kqm.json')).keys())  # the 121 guides linked from KQM's home page

norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower().replace('’', "'"))
W = {norm(w['name']['en']): k for k, w in weapons.items()}
S = {norm(s['name']['en']): k for k, s in sets.items()}
# game ids -> our keys, via Yatta's item lists (same ids the game uses)
def ids(kind, table):
    p = os.path.join(YATTA, f'en_{kind}.json')
    if not os.path.exists(p): return {}
    items = load(p)['data']['items']
    return {str(i): table.get(norm(v['name'])) for i, v in items.items() if not v.get('isWeaponSkin') and table.get(norm(v['name']))}
WID, SID = ids('weapon', W), ids('reliquary', S)

CH = {norm(c['name']['en']): c['key'] for c in chars}
SLUG = {'hu-tao': 'HuTao', 'sara': 'KujouSara', 'heizou': 'ShikanoinHeizou', 'shinobu': 'KukiShinobu', 'yae': 'YaeMiko',
        'raiden': 'RaidenShogun', 'ayato': 'KamisatoAyato', 'ayaka': 'KamisatoAyaka', 'itto': 'AratakiItto', 'kokomi': 'SangonomiyaKokomi',
        'kazuha': 'KaedeharaKazuha', 'yunjin': 'YunJin', 'lan-yan': 'LanYan', 'mizuki': 'YumemizukiMizuki', 'tartaglia': 'Tartaglia',
        'dendro-traveler': 'TravelerDendro', 'hydro-traveler': 'TravelerHydro', 'pyro-traveler': 'TravelerPyro',
        'anemo-traveler': 'TravelerAnemo', 'geo-traveler': 'TravelerGeo', 'electro-traveler': 'TravelerElectro', 'cryo-traveler': 'TravelerCryo'}
# names the guides use for teammates besides the full English name
NICK = {'ayaka': 'KamisatoAyaka', 'ayato': 'KamisatoAyato', 'kazuha': 'KaedeharaKazuha', 'raiden': 'RaidenShogun', 'ei': 'RaidenShogun',
        'kokomi': 'SangonomiyaKokomi', 'itto': 'AratakiItto', 'sara': 'KujouSara', 'heizou': 'ShikanoinHeizou', 'shinobu': 'KukiShinobu',
        'kuki': 'KukiShinobu', 'yae': 'YaeMiko', 'childe': 'Tartaglia', 'mizuki': 'YumemizukiMizuki', 'lanyan': 'LanYan', 'bina': 'Columbina',
        'hutao': 'HuTao', 'yunjin': 'YunJin', 'arle': 'Arlecchino', 'neuv': 'Neuvillette', 'wrio': 'Wriothesley', 'scaramouche': 'Wanderer',
        'lneffa': 'Ineffa', 'xingqui': 'Xingqiu', 'dmc': 'TravelerDendro', 'amc': 'TravelerAnemo', 'gmc': 'TravelerGeo', 'emc': 'TravelerElectro',
        'hmc': 'TravelerHydro', 'pmc': 'TravelerPyro', 'dendotraveler': 'TravelerDendro', 'geomc': 'TravelerGeo', 'dendromc': 'TravelerDendro',
        'anemotraveler': 'TravelerAnemo', 'geotraveler': 'TravelerGeo', 'electrotraveler': 'TravelerElectro', 'dendrotraveler': 'TravelerDendro',
        'hydrotraveler': 'TravelerHydro', 'pyrotraveler': 'TravelerPyro', 'cryotraveler': 'TravelerCryo'}
def char_key(name):
    n = norm(name)
    if not n: return None
    if n in NICK: return NICK[n]
    if n in CH: return CH[n]
    m = difflib.get_close_matches(n, list(CH), 1, 0.88)
    return CH[m[0]] if m else None
keys = {c['key'] for c in chars}

def fetch(slug):
    p = os.path.join(CACHE, slug + '.html')
    if os.path.exists(p) and '--refresh' not in sys.argv: return open(p, encoding='utf-8').read()
    req = urllib.request.Request(f'https://keqingmains.com/q/{slug}/', headers={'User-Agent': 'Mozilla/5.0 (data for a fan calculator)'})
    h = urllib.request.urlopen(req, timeout=60).read().decode('utf-8')
    open(p, 'w', encoding='utf-8').write(h)
    time.sleep(1.5)
    return h

txt = lambda el: re.sub(r'\s+', ' ', el.get_text(' ', strip=True)).replace(' ,', ',').replace(' .', '.').replace('( ', '(').replace(' )', ')').strip()

ALIAS = {'ttds': 'Thrilling Tales of Dragon Slayers', 'evenstar': 'Wandering Evenstar', 'kagura': "Kagura's Verity",
         'jadecutter': 'Primordial Jade Cutter', 'lostprayers': 'Lost Prayer to the Sacred Winds', 'lostprayer': 'Lost Prayer to the Sacred Winds',
         'lostprayerstothesacredwinds': 'Lost Prayer to the Sacred Winds', 'elegyoftheend': 'Elegy for the End', 'viridescenthunt': 'The Viridescent Hunt',
         'widsith': 'The Widsith', 'catch': '"The Catch"', 'thecatch': '"The Catch"', 'fleuvecendreferrymen': 'Fleuve Cendre Ferryman',
         'desertpavillionchronicle': 'Desert Pavilion Chronicle', 'crimsonwitch': 'Crimson Witch of Flames'}

def by_name(part, table):
    part = re.sub(r'\bR[1-5]\b|^\s*\d★\s*|^\s*\d\s*-?\s*(?:pc|pieces?)\s*|\([^)]*\)', '', part, flags=re.I).strip()
    n = norm(part)
    if not n: return None
    k = table.get(n) or table.get(norm(ALIAS.get(n, '')))
    if not k:
        m = difflib.get_close_matches(n, list(table), 1, 0.9)
        k = table[m[0]] if m else None
    return k

def gear_row(tr, idmap, table, kind):
    tds = tr.find_all('td')
    if len(tds) < 2: return None
    label = txt(tds[0])
    if not label: return None
    items = []
    for el in tds[0].find_all(attrs={'data-gi-id': True}):
        k = idmap.get(el['data-gi-id'])
        if k and k not in items: items.append(k)
    if not items:
        for part in re.split(r'\s*(?:,|/| or |&|\+)\s*|\s(?=\d\s*pc)', label):
            k = by_name(part, table)
            if k and k not in items: items.append(k)
    if not items and not re.search(r'★|\dpc|\d-piece', label, re.I): return None  # header rows, comparison tables
    note = txt(tds[-1])
    row = {'label': label, kind: items, 'note': note}
    pcs = re.match(r'\s*(\d)\s*-?\s*pc', label, re.I)
    if kind == 'sets' and pcs: row['pieces'] = int(pcs.group(1))
    if kind == 'weapons':
        r = sorted(set(re.findall(r'\bR[1-5]\b', label + ' ' + note)))
        if r: row['refinement'] = r
    return row

CONS = re.compile(r'\(?\b(C[0-6]\+?)\)?')
def member(o):
    """'C6 Diona', 'Diona (C6)', '(C6) Bennett', 'C2+ Xilonen' -> {name as written, key, cons}"""
    cons = re.search(r'(?<!Pre-)\b(C[0-6]\+?)', o)
    name = re.sub(r'\bC[0-6]\+?', '', re.sub(r'\([^)]*\)|“[^”]*”|"[^"]*"|\*.*$', '', o))
    name = re.sub(r'^[^:]*:\s*', '', name).strip(' ()*')
    k = char_key(name)
    return {'name': o, 'key': k, **({'cons': cons.group(1)} if cons and k else {})}

GENERIC = {'artifacts', 'weapons', 'teams', 'er requirements', 'artifact stats', 'artifact sets', 'example teams', 'notable teammates',
           'other notable teammates', 'teambuilding', 'builds', 'teammates', 'limited roster alternatives', 'credits', 'new content',
           'standard support sets', 'niche support sets'}
KIND = [('weapons', r'\bweapons?\b'), ('sets', r'artifacts? sets?'), ('stats', r'artifacts? stats?'), ('er', r'\ber requirements?|energy recharge requirements?'),
        ('teams', r'example teams?|limited roster alternatives'), ('notable', r'teammates'), ('teams', r'\bteams\b|teambuilding')]

def build_label(stack):
    """the nearest heading (h1-h3) that names a build / team archetype rather than a section: 'Support Weapons' -> 'Support'"""
    for lvl, t, _ in reversed(stack):
        if lvl > 3: continue
        u = t
        for _, pat in KIND: u = re.sub(pat, '', u, flags=re.I)
        u = re.sub(r'\b(artifacts?|teams?|teambuilding)\b', '', u, flags=re.I).strip(' :-–—&')
        if u and u.lower() not in GENERIC: return u
    return None

def walk(body, url):
    g = {'weapons': [], 'sets': [], 'stats': [], 'er': [], 'teams': [], 'teammates': []}
    stack, kind, cur = [], None, None
    for e in body.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'figure', 'p']):
        if e.find_parent(['figure', 'table', 'li']): continue
        if e.name == 'h5' and kind == 'teams' and re.search(r'[—–]', txt(e)):
            e = BeautifulSoup('<figure><figcaption>' + txt(e) + '</figcaption></figure>', 'html.parser').figure
        elif e.name == 'h5': continue
        # a team written as a bold paragraph: "<p><strong>Faruzan — Wanderer — Yun Jin — Bennett</strong></p>"
        elif e.name == 'p' and kind == 'teams' and e.find('strong') and txt(e) == txt(e.find('strong')) and len(re.split(r'\s*[—–]\s*', txt(e))) >= 3 and all(len(x) < 45 for x in re.split(r'\s*[—–]\s*', txt(e))):
            e = BeautifulSoup('<figure><figcaption>' + txt(e) + '</figcaption></figure>', 'html.parser').figure
        if re.match(r'^h[1-4]$', e.name):
            lvl, t = int(e.name[1]), txt(e)
            span = e.find(id=True)
            stack = [x for x in stack if x[0] < lvl] + [(lvl, t, span['id'] if span else None)]
            # the innermost heading that names a section kind decides (sub-headings like 'Recommended Swords' inherit it)
            kind = None
            for _, ht, _ in reversed(stack):
                if re.search(r'credits|new content', ht, re.I): break
                kind = next((k for k, pat in KIND if re.search(pat, ht, re.I)), None)
                if kind: break
            cur = None
            continue
        if not kind: continue
        anchor = next((a for _, _, a in reversed(stack) if a), None)
        src = url + ('#' + anchor if anchor else '')
        # the heading that set the kind; for gear, headings below it are groups ('Recommended Swords', '5-Star CRIT Bows'),
        # for teams they are the archetypes ('Reverse Vaporize' under 'Teams and Rotations')
        ki = max(i for i, (_, ht, _) in enumerate(stack) if any(re.search(p, ht, re.I) for k, p in KIND if k == kind))
        below = [ht for lvl, ht, _ in stack[ki + 1:]]
        if kind in ('teams', 'notable'):
            build = build_label(stack)
            group = stack[-1][1] if stack[-1][0] == 4 and ki < len(stack) - 1 and stack[-1][1] != build else None
        else:
            build = build_label(stack[:ki + 1])
            group = ' / '.join(below) or None
        ctx = {**({'build': build} if build else {}), **({'group': group} if group else {})}
        table = e.find('table') if e.name == 'figure' else None
        if kind in ('weapons', 'sets') and table:
            for tr in e.find_all('tr'):
                r = gear_row(tr, WID if kind == 'weapons' else SID, W if kind == 'weapons' else S, kind)
                if r: g[kind].append({**ctx, **r, 'src': src})
        elif kind == 'stats':
            if table:
                trs = e.find_all('tr')
                if len(trs) >= 2 and 'sands' in txt(trs[0]).lower():
                    heads = [txt(td).lower() for td in trs[0].find_all(['td', 'th'])]
                    vals = [txt(td) for td in trs[1].find_all(['td', 'th'])]
                    g['stats'].append({**ctx, 'mains': {h: v for h, v in zip(heads, vals) if h}, 'src': src})
            elif e.name == 'p' and g['stats'] and g['stats'][-1]['src'] == src:
                t = txt(e)
                m = re.match(r'(?:(?:Substat\s+|Stat\s+)?Priority|Substats?):\s*(.*)', t, re.I)
                last = g['stats'][-1]
                if m and 'substats' not in last: last['substats'] = m.group(1)
                elif t and 'substats' in last and 'notes' not in last: last['notes'] = t
        elif kind == 'er':
            if table:
                g['er'].append({**ctx, 'table': [[txt(td) for td in tr.find_all(['td', 'th'])] for tr in e.find_all('tr')], 'src': src})
            elif e.name == 'p':
                t = txt(e)
                if t and not re.search(r'calculator|can be found|mastersheet', t, re.I):
                    if g['er'] and g['er'][-1].get('build') == build: g['er'][-1].setdefault('text', []).append(t)
                    else: g['er'].append({**ctx, 'text': [t], 'src': src})
        elif kind == 'teams':
            cap = e.find('figcaption') if e.name == 'figure' else None
            if cap and re.search(r'[—–]|\s-\s', txt(cap)):
                slots = []
                for part in re.split(r'\s*[—–]\s*|\s+-\s+', txt(cap)):
                    opts = [o.strip() for o in re.split(r'\s*/\s*', part) if o.strip()]
                    if opts: slots.append([member(o) for o in opts])
                cur = {**({'archetype': build} if build else {}), **({'group': group} if group else {}), 'slots': slots, 'src': src}
                if any(not o['key'] for sl in slots for o in sl): cur['template'] = True  # a slot names a role ('Hydro', 'Flex'), not only characters
                g['teams'].append(cur)
            elif e.name == 'p' and cur is not None:
                t = txt(e)
                if not t or t.startswith('This is not a comprehensive list'): continue
                if re.match(r'Sample Rotation', t): cur.setdefault('rotations', []).append(t)
                else: cur.setdefault('notes', []).append(t)
        elif kind == 'notable' and table:
            head = {**({'archetype': build} if build else {}), **({'group': group} if group else {})}
            for tr in e.find_all('tr'):
                tds = tr.find_all(['td', 'th'])
                cells = [txt(td) for td in tds]
                if len(tds) < 2 or all(re.fullmatch(r'(characters?|units?|notes?|teammates?|description|)', c, re.I) for c in cells): continue
                # a grid of names with no notes (Xiangling: "Tartaglia | Ayato | Neuvillette | Kokomi"): every cell is a teammate
                if all(len(c) < 45 and not c.rstrip().endswith('.') and len(c.split()) <= 5 for c in cells) and any(teammate(c, td)['kind'] == 'character' for c, td in zip(cells, tds)):
                    for c, td in zip(cells, tds):
                        if c: g['teammates'].append({**head, **teammate(c, td), 'note': '', 'src': src})
                    continue
                g['teammates'].append({**head, **teammate(cells[0], tds[0]), 'note': cells[-1], 'src': src})
    return g

def teammate(name, td):
    """a notable-teammate cell: one or more characters ('Baizhu, Sigewinne, Mika'), a weapon ('Prototype Amber'), a set ('4pc VV'),
    or a role ('Anemo VV Healers', 'Flex: Zhongli, Kazuha, ...'; the characters it names go to keys)"""
    keys = []
    link = td.find('a')
    if link and '/q/' in link.get('href', ''):
        s2 = link['href'].rstrip('/').split('/q/')[-1].replace('-quickguide', '')
        k = SLUG.get(s2) or char_key(s2.replace('-', ' '))
        if k: keys.append(k)
    name = name.replace('★', '').strip()
    # "Electro: Fischl, Iansan, ... or Sara": a group of options under a label -> a role listing its characters
    lab = re.match(r'([^:]{2,40}):\s*(.+)', name)
    if lab and not char_key(lab.group(1)):
        opts = [member(p)['key'] for p in re.split(r'\s*(?:,|/|\||&|\+|\band\b|\bor\b)\s*', lab.group(2)) if p.strip()]
        return {'kind': 'role', 'name': name, 'key': None, **({'keys': [k for k in dict.fromkeys(opts) if k]} if any(opts) else {})}
    m = member(name)
    parts = [p for p in re.split(r'\s*(?:,|/|\||&|\band\b|\bor\b)\s*', re.sub(r'\s+(?=[a-z])', '', name) if re.search(r'\b[A-Z] [a-z]', name) else name) if p.strip()]
    pk = [member(p)['key'] for p in parts]
    if m['key'] or (parts and all(pk)):
        for k in ([m['key']] if m['key'] else pk):
            if k not in keys: keys.append(k)
        return {'kind': 'character', 'name': name, 'key': keys[0], **({'keys': keys} if len(keys) > 1 else {}), **({'cons': m['cons']} if 'cons' in m else {})}
    gi = td.find(attrs={'data-gi-type': True})
    if gi is not None and gi.get('data-gi-type') == 'weapon' and WID.get(gi.get('data-gi-id')):
        return {'kind': 'weapon', 'name': name, 'key': None, 'weapon': WID[gi['data-gi-id']]}
    w = by_name(name, W)
    if w: return {'kind': 'weapon', 'name': name, 'key': None, 'weapon': w}
    s = by_name(re.sub(r'^\s*\dpc\s*', '', name, flags=re.I), S) or ({'vv': 'ViridescentVenerer', 'tf': 'ThunderingFury', 'noblesse': 'NoblesseOblige', 'no': 'NoblesseOblige', 'tom': 'TenacityOfTheMillelith', 'deepwood': 'DeepwoodMemories', 'instructor': 'Instructor', 'sms': 'SilkenMoonsSerenade'}.get(norm(re.sub(r'^\s*\dpc\s*', '', name, flags=re.I))) if re.match(r'\s*\dpc', name, re.I) else None)
    if s: return {'kind': 'set', 'name': name, 'key': None, 'set': s}
    # names run together ("Beidou Yae Miko", "Wriothesley Rosaria"): every known name found in the text; all words covered -> characters
    found, rest = [], ' ' + re.sub(r'[,+/|&]', ' ', name) + ' '
    for n in sorted(list(CH) + list(NICK), key=len, reverse=True):
        words = [c['name']['en'] for c in chars if norm(c['name']['en']) == n] or ([n] if n in NICK and NICK[n] else [])
        for w in words:
            pat = r'\s' + r'\s*'.join(map(re.escape, w.split())) + r'\s'
            if re.search(pat, rest, re.I):
                k = CH.get(n) or NICK.get(n)
                if k and k not in found: found.append(k)
                rest = re.sub(pat, ' ', rest, flags=re.I)
    if found and not re.sub(r'\b(and|or)\b', '', rest).strip():
        return {'kind': 'character', 'name': name, 'key': found[0], **({'keys': found} if len(found) > 1 else {})}
    named = [k for k in pk if k] + [k for k in found if k not in pk]
    after = re.split(r':', name, maxsplit=1)[1] if ':' in name else ''
    named += [member(p)['key'] for p in re.split(r'\s*(?:,|/|\bor\b|\band\b)\s*', after) if member(p)['key'] and member(p)['key'] not in named]
    return {'kind': 'role', 'name': name, 'key': None, **({'keys': named} if named else {})}

def kind_index(kind):
    return next(i for i, (k, _) in enumerate(KIND) if k == kind)

TYPE_WORDS = r'catalysts?|swords?|bows?|polearms?|claymores?|options|weapons|stat sticks?|battle pass|craftables?|fishing|event'
NON_CHAR = r'flex|any|healer|shield|support|dps|driver|buffer|battery|anemo|geo|pyro|hydro|cryo|electro|dendro|unit|character|traveler|hexerei|phec|dmc|vape|melt|bloom|\bor\b|enabler|sustain|swirl'

result, no_guide, unmatched = {}, [], []
by_key = {}
for slug in slugs:
    s = slug.replace('-quickguide', '')
    key = SLUG.get(s) or next((k for k in keys if norm(k) == norm(s)), None) or CH.get(norm(s))
    if not key: unmatched.append('guide ' + slug); continue
    by_key[key] = slug
for c in chars:
    key = c['key']
    slug = by_key.get(key)
    if not slug: no_guide.append(key); continue
    url = f'https://keqingmains.com/q/{slug}/'
    soup = BeautifulSoup(fetch(slug), 'html.parser')
    body = soup.select_one('.entry-content') or soup
    upd = soup.find('meta', attrs={'property': 'article:modified_time'})
    g = {'src': url, 'updated': upd['content'][:10] if upd else None, **walk(body, url)}
    for r in g['weapons']:
        if not r['weapons'] and not re.search(TYPE_WORDS, r['label'], re.I): unmatched.append(f'{key} weapon: {r["label"]}')
    for r in g['sets']:
        if not r['sets'] and r.get('pieces') == 4: unmatched.append(f'{key} set: {r["label"]}')
    for t in g['teams']:
        for slot in t['slots']:
            for o in slot:
                if not o['key'] and not re.search(NON_CHAR, o['name'], re.I): unmatched.append(f'{key} teammate: {o["name"]}')
    for what in ('weapons', 'sets', 'stats', 'teams'):
        if not g[what]: unmatched.append(f'{key}: no {what} parsed')
    result[key] = g

out = {
    'note': ('KQM quick guides (keqingmains.com/q/), read 2026-12-01 by tools/kqm-guides/build.py. Per character: src (guide URL), updated (guide last edited); '
             'weapons / sets: rows in the guide\'s order (the guide ranks them top to bottom), each {build (the guide\'s build heading, when it has several), '
             'group (sub-heading), label (as written), weapons|sets (our keys), pieces (sets), tags (marks of what KQM\'s note says, digest.py; the text itself is not kept), refinement (R-ranks named), src (URL#section)}; '
             'stats: [{build, mains {sands, goblet, circlet} as written, substats (the priority line), notes, src}]; er: [{build, table (rows as written), text, src}]; '
             'teams: example teams [{archetype (team section heading), group, template (true when a slot names a role like Hydro or Flex), slots: [[{name as written, key, cons}] options per slot], notes, rotations, src}]; '
             'teammates: notable-teammate tables [{archetype, group, kind (character | role | weapon | set), name (as written), key (first character), keys (all characters it names; for a role the options it lists), cons, weapon / set (our key), note (empty in name-only grids), src}]. noGuide: characters without a KQM quick guide (nothing filled in). '
             'KQM\'s prose is not kept: only marks (tags), tables, labels and rotation strings; labels gives the section names in English and Russian.'),
    'labels': {'teammates': {'en': 'Teammates', 'ru': 'Тиммейты'}, 'equipment': {'en': 'Equipment', 'ru': 'Экипировка'},
               'teams': {'en': 'Example teams', 'ru': 'Примеры команд'}, 'notable': {'en': 'Notable teammates', 'ru': 'Важные тиммейты'},
               'weapons': {'en': 'Weapons', 'ru': 'Оружие'}, 'sets': {'en': 'Artifact sets', 'ru': 'Сеты артефактов'},
               'mains': {'en': 'Main stats', 'ru': 'Основные характеристики'}, 'substats': {'en': 'Substat priority', 'ru': 'Приоритет доп. характеристик'},
               'er': {'en': 'Energy Recharge requirements', 'ru': 'Требования к восст. энергии'}, 'rotation': {'en': 'Sample rotation', 'ru': 'Пример ротации'},
               'source': {'en': 'KQM guide', 'ru': 'Гайд KQM'}, 'noGuide': {'en': 'KQM has no guide for this character yet', 'ru': 'У KQM пока нет гайда на этого персонажа'}},
    'noGuide': no_guide,
    'chars': result,
}
# KQM's prose does not go into the repo: notes become marks (tools/kqm-guides/digest.py)
import digest  # noqa: E402
seen, got = digest.digest(result)
print(f'{seen} notes turned into marks, {got} with at least one')
json.dump(out, open(os.path.join(DATA, 'kqmGuides.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'{len(result)} guides, no guide: {", ".join(no_guide)}')
print('unmatched:\n  ' + '\n  '.join(unmatched) if unmatched else 'all matched')

# the files the site loads (public/kqm/<key>.json, data/kqmIndex.json) are made from kqmGuides.json: keep them in step
import split  # noqa: E402  (tools/kqm-guides/split.py)
split.main()
