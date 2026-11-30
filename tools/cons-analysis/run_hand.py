"""The hand-made KQM example-team configs (tools/cons-analysis/hand/*.txt, from web/src/core/verify/consTeams.test.ts)
for characters the KQM gcsim database lacks, run like run_db.py: the named characters at C0..C6. Adds them to db-sim.json."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_db
WHO = {'zibai-illuga': ['zibai', 'illuga'], 'sandrone-yae': ['sandrone', 'odette'], 'alyosha-sandrone': ['alyosha', 'sandrone'], 'iansan-varesa': ['iansan']}
done = json.load(open(run_db.OUT, encoding='utf-8'))
for f, names in WHO.items():
    cfg = open(os.path.join(run_db.HERE, 'hand', f + '.txt'), encoding='utf-8').read()
    team = re.findall(r'^(\w+) char ', cfg, re.M)
    e = {'_id': 'hand:' + f, 'config': cfg, 'summary': {'char_names': team}, 'description': 'KQM quick guide example team (hand-written config)'}
    for n in names:
        _, row = run_db.one(n, e)
        print(n, row['team'], row['dps'], row['fail'], row['err'] or '', flush=True)
        done.setdefault(n, [])
        done[n] = [r for r in done[n] if r['id'] != e['_id']] + [row]
json.dump(done, open(run_db.OUT, 'w', encoding='utf-8'))
