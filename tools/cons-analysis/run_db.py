"""Constellation gains from the KQM gcsim database (db.kqm.gg, KQM-validated team sims, fetched into .cache/consdb/db.json):
for every character, its most common team compositions in the database (up to TEAMS, the newest entry of each), run
with that character at C0..C6 and everything else as submitted. Writes tools/cons-analysis/db-sim.json:
{gcsimName: [{id, team, desc, cons (as submitted), dps[7], own[7], fail[7]}]} (team and own DPS, mean over ITER
iterations; fail = seconds the character's actions waited on energy/cooldowns, a sign that the rotation does not fit).
Needs a native gcsim at .cache/consdb/gcsim.exe (go build -o .cache/consdb/gcsim.exe ./cmd/gcsim in .cache/gcsim)."""
import json, os, re, subprocess, sys, tempfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
CACHE = os.path.join(ROOT, '.cache', 'consdb')
GCSIM = os.path.join(CACHE, 'gcsim.exe')
TEAMS, ITER = 3, 300
OUT = os.path.join(HERE, 'db-sim.json')

db = json.load(open(os.path.join(CACHE, 'db.json'), encoding='utf-8'))
comps = defaultdict(list)
for e in db:
    names = e['summary'].get('char_names') or []
    if len(names) == 4: comps[tuple(sorted(names))].append(e)

# every name gcsim accepts for a character (arle = arlecchino, itto = aratakiitto, ...)
_sc = open(os.path.join(ROOT, '.cache', 'gcsim', 'pkg', 'shortcut', 'character.dm.go'), encoding='utf-8').read()
_key = dict(re.findall(r'"(\w+)":\s*keys\.(\w+)', _sc))
ALIASES = defaultdict(list)
for a, k in _key.items(): ALIASES[k].append(a)
alias_re = lambda name: '(?:' + '|'.join(sorted(map(re.escape, ALIASES.get(_key.get(name), [name])), key=len, reverse=True)) + ')'

def set_cons(cfg, name, c):
    pat = re.compile(rf'^(\s*{alias_re(name)}\s+char\b[^;\n]*?)(?:\s+cons=\d+)?([^;\n]*;)', re.M)
    if not pat.search(cfg): return None
    return pat.sub(lambda m: f'{m.group(1)}{m.group(2)[:-1]} cons={c};', cfg, count=1)

def set_iter(cfg):
    cfg = re.sub(r'iteration=\d+', f'iteration={ITER}', cfg)
    return cfg if f'iteration={ITER}' in cfg else f'options iteration={ITER};\n' + cfg

def run(cfg):
    with tempfile.TemporaryDirectory() as d:
        c, o = os.path.join(d, 'c.txt'), os.path.join(d, 'o.json')
        open(c, 'w', encoding='utf-8').write(cfg)
        p = subprocess.run([GCSIM, '-c', c, '-out', o, '-nb'], capture_output=True, text=True, timeout=600)
        if not os.path.exists(o): return {'error': (p.stdout + p.stderr)[-300:]}
        return json.load(open(o, encoding='utf-8'))

def one(name, e):
    names = e['summary']['char_names']
    i = names.index(name)
    m = re.search(rf'^\s*{alias_re(name)}\s+char\b[^;\n]*cons=(\d+)', e['config'], re.M)
    row = {'id': e['_id'], 'team': names, 'desc': (e.get('description') or '')[:300], 'cons': int(m.group(1)) if m else 0,
           'updated': e.get('last_update'), 'dps': [], 'own': [], 'fail': [], 'err': None}
    for c in range(7):
        cfg = set_cons(set_iter(e['config']), name, c)
        r = run(cfg) if cfg else {'error': 'no char line'}
        if 'error' in r:
            row['err'] = r['error']; row['dps'].append(None); row['own'].append(None); row['fail'].append(None); continue
        s = r['statistics']
        i = [x['name'] for x in r['character_details']].index(name)
        row['dps'].append(round(s['dps']['mean'], 1))
        row['own'].append(round(s['character_dps'][i]['mean'], 1))
        fa = (s.get('failed_actions') or [{}] * 4)[i] or {}
        row['fail'].append(round(sum((v or {}).get('mean', 0) for v in fa.values() if isinstance(v, dict)), 2))
    return name, row

def main():
    only = set(sys.argv[1:])
    chars = sorted({n for k in comps for n in k})
    done = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {}
    jobs = []
    for name in chars:
        if only and name not in only: continue
        if name in done and not only: continue
        mine = sorted((k for k in comps if name in k), key=lambda k: (-len(comps[k]), -max(int(x.get('last_update') or 0) for x in comps[k])))
        for k in mine[:TEAMS]:
            jobs.append((name, max(comps[k], key=lambda x: int(x.get('last_update') or 0))))
    print(len(jobs), 'team runs', flush=True)
    res = defaultdict(list)
    with ThreadPoolExecutor(3) as ex:
        for n, (name, row) in enumerate(ex.map(lambda j: one(*j), jobs)):
            res[name].append(row)
            print(n + 1, name, row['team'], row['dps'][0], row['dps'][6], row['err'] or '', flush=True)
            if (n + 1) % 30 == 0:
                json.dump({**done, **res}, open(OUT, 'w', encoding='utf-8'))
    for k, v in res.items(): done[k] = v
    json.dump(done, open(OUT, 'w', encoding='utf-8'))

if __name__ == '__main__': main()
