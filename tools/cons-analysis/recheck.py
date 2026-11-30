"""Big steps (team gain >= BIG) may come from a rotation written for a higher constellation stalling below it (any
teammate waiting on energy / cooldowns), not from the constellation's own value. For each such step this re-runs the
team at both constellations and stores the WHOLE team's waiting time per constellation as row['tfail'] = {c: seconds}
in db-sim.json; analyze.py then treats a step whose team waiting differs by more than STALL seconds as a rotation step."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_db
BIG = 0.12
done = json.load(open(run_db.OUT, encoding='utf-8'))
cfg_of = {e['_id']: e for e in run_db.db}
hand = {f'hand:{f[:-4]}': open(os.path.join(run_db.HERE, 'hand', f), encoding='utf-8').read() for f in os.listdir(os.path.join(run_db.HERE, 'hand'))}

def team_fail(cfg, name, c):
    r = run_db.run(run_db.set_cons(run_db.set_iter(cfg), name, c))
    if 'error' in r: return None
    tot = 0
    for fa in r['statistics'].get('failed_actions') or []:
        tot += sum((v or {}).get('mean', 0) for v in (fa or {}).values() if isinstance(v, dict))
    return round(tot, 2)

n = 0
for name, rows in done.items():
    for r in rows:
        d = r['dps']
        cfg = cfg_of[r['id']]['config'] if r['id'] in cfg_of else hand.get(r['id'])
        if not cfg: continue
        tf = r.setdefault('tfail', {})
        for c in range(1, 7):
            if not (d[c - 1] and d[c]) or d[c] / d[c - 1] - 1 < BIG: continue
            for k in (c - 1, c):
                if str(k) not in tf:
                    tf[str(k)] = team_fail(cfg, name, k); n += 1
            print(name, r['team'], f'C{c - 1}->C{c}', round(d[c] / d[c - 1] - 1, 3), tf[str(c - 1)], tf[str(c)], flush=True)
json.dump(done, open(run_db.OUT, 'w', encoding='utf-8'))
print(n, 'runs')
