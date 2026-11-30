"""Constellation breakpoints for the Atlas (web/src/data/consBreakpoints.json): a constellation counts when two sources
agree that it is a big step: this site's gcsim runs of the presets (cons-sim.json: team damage with that character at
C0..C6, from `GEN_CONS=1 npx vitest run src/core/gcsim/gcsimRun.test.ts -t "write constellation"`) give it at least
MIN_GAIN more team damage than the constellation before it in some preset, and the KQM quick guide's comment on it
(kqm-cons.json: counts of strong and weak wording, read 2026-11-30) is not negative. Characters without a preset get none."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', '..', 'web', 'src', 'data')
MIN_GAIN = 0.08
sim = json.load(open(os.path.join(HERE, 'cons-sim.json'), encoding='utf-8'))
kqm = json.load(open(os.path.join(HERE, 'kqm-cons.json'), encoding='utf-8'))
chars = json.load(open(os.path.join(DATA, 'characterIndex.json'), encoding='utf-8'))
recs = json.load(open(os.path.join(DATA, 'recs.json'), encoding='utf-8'))['chars']
# the guide of each character, as the recommendations matched it
slug_of = {k: re.search(r'/q/([^/]+)/', r['src']).group(1) for k, r in recs.items() if r.get('src')}
out = {}
for key, runs in sim.items():
    guide = kqm.get(slug_of.get(key, ''))
    best = {}
    for r in runs:
        t = r['total']
        for c in range(1, 7):
            if not (t[c - 1] and t[c]) or t[c - 1] != t[c - 1] or t[c] != t[c]: continue
            g = t[c] / t[c - 1] - 1
            if g > best.get(c, (0, ''))[0]: best[c] = (g, r['preset'])
    picks = []
    for c, (g, preset) in sorted(best.items()):
        if g < MIN_GAIN: continue
        com = guide.get(str(c)) if isinstance(guide, dict) else None
        if not com or com['neg'] > com['pos']: continue
        picks.append({'c': c, 'gain': round(g, 3), 'preset': preset, 'kqm': 'strong' if com['pos'] > 0 else 'neutral'})
    if picks:
        out[key] = {'src': recs[key]['src'], 'list': picks}
json.dump({'note': 'Constellations that are a big step: >= 8% team damage in this site\'s gcsim runs of a preset, and the KQM guide\'s comment is not negative. Built by tools/kqm-recs/build_cons.py.', 'chars': out},
          open(os.path.join(DATA, 'consBreakpoints.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=0)
for k, v in out.items(): print(k, [(p['c'], p['gain'], p['kqm']) for p in v['list']])
