import json, model
from model import SCEN, simulate, optimise, CYCLE, ROT
code = open('model.py').read()
res = {}
for k, sc in SCEN.items():
    (za, zc), (la, lc) = optimise(sc)
    total, ev, st = simulate(sc, za, zc, la, lc, detail=True)
    res[k] = (sc, za, zc, la, lc, total, ev, st)
order = ['base', 'harb', 'sling', 'both']
# timeline sampled every 0.25s
tl = []
for k in order:
    sc, za, zc, la, lc, total, ev, st = res[k]
    ev = sorted(ev, key=lambda e: e[0])
    for i in range(0, int(CYCLE * 4) + 1):
        t = i / 4
        cb = sum(e[3] for e in ev if e[0] <= t)
        cd = sum(e[4] for e in ev if e[0] <= t)
        tl.append(dict(scenario=sc['name'], key=k, t=t, cum_base=round(cb), cum_dmg=round(cd),
                       run_dps=round(cd / t) if t >= 1 else None))
base_total = res['base'][5]
summ = []
names = dict(zib='Цзы Бай', lin='Линнея', col='Колумбина', ill='Иллуга', react='Реакция (Moondrift)')
brk = []
for k in order:
    sc, za, zc, la, lc, total, ev, st = res[k]
    Z, L = st['Z'], st['L']
    bsum = sum(e[3] for e in ev)
    summ.append(dict(key=k, scenario=sc['name'], dmg_rot=round(total / 2), dps=round(total / CYCLE),
                     base_rot=round(bsum / 2), vs_base=round((total / base_total - 1) * 100, 1),
                     zib_def=round(Z['DEF']), zib_cr=round(min(Z['CR'], 100), 1), zib_cd=round(Z['CD'], 1),
                     zib_em=round(Z['EM']), lin_def=round(L['DEF']), lin_cr=round(min(L['CR'], 100), 1),
                     lin_cd=round(L['CD'], 1),
                     zib_subs=f"кругл. {'КШ' if zc=='cr' else 'КУ'}; КШ {za['cr']}, КУ {za['cd']}, DEF% {za['defp']}, МС {za['em']}, ВЭ 6",
                     lin_subs=f"кругл. {'КШ' if lc=='cr' else 'КУ'}; КШ {la['cr']}, КУ {la['cd']}, DEF% {la['defp']}, МС {la['em']}"))
    for who in ['zib', 'lin', 'col', 'ill', 'react']:
        d = sum(e[4] for e in ev if e[1] == who)
        b = sum(e[3] for e in ev if e[1] == who)
        brk.append(dict(key=f"{k}|{who}", scenario=sc['name'], who=names[who], dmg_rot=round(d / 2),
                        base_rot=round(b / 2), share=round(d / total * 100, 1)))
meta = [dict(label='model.py', value=code, type='code', lang='python'),
        dict(label='Цикл', value='2 ротации по 18 с (Колумбина Q через ротацию), 36 с')]
json.dump(dict(rows=tl, meta=meta), open('timeline.json', 'w'), ensure_ascii=False)
json.dump(dict(rows=summ, meta=meta), open('summary.json', 'w'), ensure_ascii=False)
json.dump(dict(rows=brk, meta=meta), open('breakdown.json', 'w'), ensure_ascii=False)
for s in summ: print(s)
for b in brk: print(b)
