"""Constellation breakpoints for every character -> web/src/data/consBreakpoints.json (read by web/src/core/consBreakpoints.ts).
Run: python tools/cons-analysis/analyze.py [--write]   (without --write it writes tools/cons-analysis/out.json)

Sources, per character:
  1. gcsim runs (db-sim.json from run_db.py / run_hand.py): the character at C0..C6 in up to three of its most common
     teams in the KQM gcsim database (db.kqm.gg: team sims validated by KQM), or in its KQM guide's example team when the
     database has none; everything else stays as submitted. Team DPS and the character's own DPS per step.
  2. this site's preset runs (tools/kqm-recs/cons-sim.json), for the characters that have a preset.
  3. the KQM quick guide's comment on each constellation (.cache/consdb/kqm-cons-text.json from kqm_cons.py), read by hand into kqm-labels.json:
     how it is worded (strong / neutral / weak) and what it is about besides damage (energy, survivability, comfort,
     a new playstyle).

A constellation is listed when
  - SIM: in the team where it gains most it adds >= 8% team DPS over the constellation before it, or it is the
    character's biggest step and adds >= 3%, or the second biggest with >= 5% and at least half of the biggest
    (so every character gets its key steps, not only those above a fixed bar), unless KQM calls it weak and it adds < 15%;
  - or KQM: the guide's comment is strongly worded;
  - or ROTATION: the KQM team's rotation waits on energy / cooldowns without it (a measured utility step), unless KQM
    calls it weak.
kind: 'utility' when the step is about energy / survivability / comfort / playstyle / rotation and adds < 3% team DPS
(or was not measured), else 'dps'. backed = the KQM comment is strongly worded (the site shows a star and full glow);
an entry only the sim found is not backed (dim glow, no star). estimate = no gcsim run (gcsim lacks the character).
Gains are this site's gcsim runs, not numbers KQM published. Steps where the rotation stalls are left out of gains."""
import json, os, re, sys
from collections import defaultdict
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
DATA = os.path.join(ROOT, 'web', 'src', 'data')
J = lambda *p: json.load(open(os.path.join(*p), encoding='utf-8'))
chars = J(DATA, 'characterIndex.json')
recs = J(DATA, 'recs.json')['chars']
db = J(HERE, 'db-sim.json')
preset = J(ROOT, 'tools', 'kqm-recs', 'cons-sim.json')
labels = J(HERE, 'kqm-labels.json')['guides']
anchors = J(HERE, 'kqm-anchors.json')   # deep links to each constellation's paragraph (kqm_anchors.py)
KEYS = {c['key'] for c in chars}
NAME = {c['key']: c['name']['en'] for c in chars}
STALL = 1.5   # seconds of extra waiting that make a step a rotation question, not a damage comparison

def key_of(gname):
    m = re.match(r'(aether|lumine)(\w+)', gname)
    if m: return 'Traveler' + m.group(2).capitalize()
    return next((k for k in KEYS if k.lower() == gname), None)

# the KQM guide of each character
SLUG = {k: re.search(r'/q/([^/]+)/', r['src']).group(1) for k, r in recs.items() if r.get('src')}
for s in labels:
    k = next((k for k in KEYS if k.lower() == s.replace('-quickguide', '').replace('-', '')), None)
    if k: SLUG.setdefault(k, s)
URL = lambda slug: f'https://keqingmains.com/q/{slug}/'

def kqm(key, c):
    return labels.get(SLUG.get(key, ''), {}).get(str(c), {'kqm': 'none', 'topics': []})

# team runs per character
runs = defaultdict(list)
for gname, rows in db.items():
    k = key_of(gname)
    if not k: continue
    for r in rows:
        if r['dps'][0] is None: continue
        runs[k].append({'via': 'kqm-guide' if r['id'].startswith('hand:') else 'kqm-db', 'id': r['id'], 'tfail': r.get('tfail'),
                        'team': [key_of(n) or n for n in r['team']], 'dps': r['dps'], 'own': r['own'], 'fail': r['fail']})
for k, rows in preset.items():
    for r in rows:
        runs[k].append({'via': 'site-preset', 'id': r['preset'], 'team': None, 'dps': [None if x != x else x for x in r['total']], 'own': None, 'fail': None})

def stalled(r, c):
    """the character's own actions, or (for big steps, recheck.py) the whole team's, wait clearly longer at one of the two"""
    f, t = r['fail'], r.get('tfail') or {}
    own = bool(f and f[c] is not None and f[c - 1] is not None and abs(f[c] - f[c - 1]) > STALL)
    a, b = t.get(str(c - 1)), t.get(str(c))
    return own or (a is not None and b is not None and abs(b - a) > STALL)

def steps(rows):
    """per constellation: the run where it gains most, the average over the runs; and the steps where every run stalls"""
    best, stalls = {}, set()
    for r in rows:
        d = r['dps']
        for c in range(1, 7):
            if not (d[c - 1] and d[c]): continue
            if stalled(r, c): stalls.add(c); continue
            g = d[c] / d[c - 1] - 1
            own = None
            if r['own'] and r['own'][c - 1] and r['own'][c] and r['own'][0] / d[0] >= 0.25:   # personal gain only for a main damage dealer
                own = r['own'][c] / r['own'][c - 1] - 1
            if c not in best or g > best[c]['gain']:
                best[c] = {'gain': g, 'own': own, 'run': r}
    for c in best:
        gs = [r['dps'][c] / r['dps'][c - 1] - 1 for r in rows if r['dps'][c - 1] and r['dps'][c] and not stalled(r, c)]
        best[c]['avg'], best[c]['n'] = sum(gs) / len(gs), len(gs)
    return best, stalls - set(best)

out, table = {}, {}
for ch in chars:
    key = ch['key']
    rows = runs.get(key, [])
    st, stall = steps(rows)
    ranked = sorted(st, key=lambda c: -st[c]['gain'])
    top = st[ranked[0]]['gain'] if ranked else 0
    picks = []
    for c in range(1, 7):
        lab = kqm(key, c)
        w, tp = lab['kqm'], list(lab['topics'])
        s = st.get(c)
        sim = False
        if s:
            g, rank = s['gain'], ranked.index(c)
            sim = g >= 0.08 or (rank == 0 and g >= 0.03) or (rank == 1 and g >= 0.05 and g >= top / 2)
            if w == 'weak' and g < 0.15: sim = False
        rot = c in stall and w != 'weak'
        if rot: tp.append('rotation')
        if not (sim or w == 'strong' or rot): continue
        e = {'c': c, 'kind': 'utility' if tp and (not s or s['gain'] < 0.03) else 'dps', 'gain': None, 'kqm': w, 'backed': w == 'strong'}
        if s:
            r = s['run']
            e.update(gain=round(s['gain'], 3), avg=round(s['avg'], 3), runs=s['n'], preset=r['id'], team=r['team'], via=r['via'])
            if s['own'] is not None: e['own'] = round(s['own'], 3)
        e['by'] = [x for x, ok in (('sim', sim), ('kqm', w == 'strong'), ('rotation', rot)) if ok]
        if tp: e['topics'] = tp
        if anchors.get(SLUG.get(key, ''), {}).get(str(c)): e['kqmUrl'] = anchors[SLUG[key]][str(c)]
        if not rows: e['estimate'] = True
        picks.append(e)
    if not picks:
        # nothing stands out: the character's biggest measured step (>= 1%), or the KQM comment with a non-damage topic,
        # marked minor so the page can say so
        c = ranked[0] if ranked and st[ranked[0]]['gain'] >= 0.01 else next(iter(sorted((c for c in range(1, 7) if kqm(key, c)['topics'] and kqm(key, c)['kqm'] != 'weak'), key=lambda c: 'playstyle' not in kqm(key, c)['topics'])), None)
        if c:
            s, lab = st.get(c), kqm(key, c)
            e = {'c': c, 'kind': 'dps' if s and not lab['topics'] else 'utility', 'gain': round(s['gain'], 3) if s else None, 'kqm': lab['kqm'],
                 'backed': lab['kqm'] == 'strong', 'by': ['sim'] if s else ['kqm'], 'minor': True}
            if s: e.update(avg=round(s['avg'], 3), runs=s['n'], preset=s['run']['id'], team=s['run']['team'], via=s['run']['via'])
            if lab['topics']: e['topics'] = lab['topics']
            if not rows: e['estimate'] = True
            picks.append(e)
    if picks or rows:
        out[key] = {'src': URL(SLUG[key]) if key in SLUG else None, 'sims': len(rows), 'list': picks}
    table[key] = {'steps': {c: [round(st[c]['gain'], 3), round(st[c]['avg'], 3), st[c]['n']] for c in sorted(st)}, 'stall': sorted(stall),
                  'kqm': {c: kqm(key, c)['kqm'][0] for c in range(1, 7)}, 'picks': [(p['c'], p['kind'], p['gain'], p['by']) for p in picks]}

json.dump({'note': 'Constellation breakpoints for every character; method in tools/cons-analysis/analyze.py.', 'chars': out},
          open(os.path.join(DATA, 'consBreakpoints.json') if '--write' in sys.argv else os.path.join(HERE, 'out.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=0)
json.dump(table, open(os.path.join(HERE, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f"{sum(1 for v in out.values() if v['list'])} characters with breakpoints; none: {[k for k in NAME if not out.get(k, {}).get('list')]}")
