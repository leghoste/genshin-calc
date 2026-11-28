"""Writes golden numbers from model.py for the TypeScript parity test (web/src/core/presets)."""
import json
import importlib
import model

# Compare arithmetic without Geo Resonance: its scope is the one modelling choice that differs on purpose.
model.GEO_RESONANCE = False
src = open(model.__file__, encoding='utf-8').read().replace('GEO_RESONANCE = True', 'GEO_RESONANCE = False')
exec(compile(src, model.__file__, 'exec'), model.__dict__)

MAP = {'cr': 'critRate_', 'cd': 'critDMG_', 'defp': 'def_', 'em': 'eleMas'}
out = {}
for k, sc in model.SCEN.items():
    (za, zc), (la, lc) = model.optimise(sc)
    total, ev, st = model.simulate(sc, za, zc, la, lc, detail=True)
    by = {}
    for e in ev:
        by[e[1]] = by.get(e[1], 0) + e[4]
    out[k] = dict(
        zibaiSig=sc['zib_sig'], linneaSig=sc['lin_sig'], total=total,
        byWho=by,
        zibai=dict(alloc={MAP[a]: v for a, v in za.items() if v}, circlet=MAP[zc]),
        linnea=dict(alloc={MAP[a]: v for a, v in la.items() if v}, circlet=MAP[lc]),
        stats={n: s for n, s in st.items() if isinstance(s, dict)},
    )
json.dump(out, open('../web/src/core/presets/zibaiLunar.golden.json', 'w', encoding='utf-8'), indent=1)
print({k: round(v['total']) for k, v in out.items()})
