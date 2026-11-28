# C1 Linnea: +6 Field Catalog stacks (max 18, 10s) on her Skill cast or Moondrift Harmony;
# each LCrys DMG instance by party members consumes 1 stack: +75% Linnea DEF additive.
import model
from model import *

def sim_c1(sc, za, zc, la, lc, c1=True, include_lumi=False):
    L = stats_linnea(sc, la, lc); Z = stats_zibai(sc, za, zc, L['DEF']); C = stats_columbina(sc); I = stats_illuga(sc)
    base_mult = 1 + (min(14, 0.7*Z['DEF']/100) + min(14, 0.7*L['DEF']/100) + min(7, 0.2*C['HP']/1000))/100
    team_lr = 20
    ill_lc_add = (406.656*TL + 160)/100*I['EM']
    c1_add = 0.75*L['DEF']
    base_total, out = model.simulate(sc, za, zc, la, lc, detail=True)[:2]
    if not c1: return base_total, 0
    lin_casts = [3.0, 21.0]
    stacks, exp = 0, -1
    extra = 0.0; used = 0
    for pas in range(2):
        gains = sorted([(t, 'g') for t in lin_casts + HARMS])
        evs = sorted([(e[0], e) for e in EVENTS if e[2] in ('lcrys', 'moondrift')] + [(t, None) for t, _ in gains], key=lambda x: (x[0], x[1] is not None))
        for t, e in evs:
            if t > exp: stacks = 0
            if e is None:
                stacks = min(18, stacks + 6); exp = t + 10; continue
            _, who, kind, name, key = e
            if who == 'lin' and not include_lumi: continue
            dom = 40 if domain_on(t) else 0
            n = 1 if kind == 'lcrys' else 3*(1.33 if dom else 1)
            k = min(stacks, math.ceil(n) if kind == 'moondrift' else 1)
            frac = min(k, n) if kind == 'moondrift' else k
            stacks -= k
            if pas == 0 or frac == 0: continue
            used += frac
            if who == 'zib':
                extra += c1_add*frac*crit_avg(Z['CR'],Z['CD'])*RES_G
            elif who == 'col':
                extra += c1_add*frac*crit_avg(C['CR'],C['CD']+90)*RES_G
            elif who == 'lin':
                extra += c1_add*frac*crit_avg(L['CR'],L['CD'])*RES_G
            else:  # Moondrift reaction: additive into each contributor's base, weighted 1, 1/2, 1/12
                extra += c1_add*crit_avg(Z['CR'],Z['CD'])*RES_G*frac
        stacks_end = stacks
    return base_total + extra, used

sc_s = SCEN['sling']; sc_b = SCEN['base']
(za,zc),(la,lc) = optimise(sc_s)
t_s, _ = sim_c1(sc_s, za,zc,la,lc, c1=False)
for lumi in (False, True):
    t_c1, used = sim_c1(sc_s, za,zc,la,lc, c1=True, include_lumi=lumi)
    (zb,zcb),(lb,lcb) = optimise(sc_b); t_b = model.simulate(sc_b, zb,zcb,lb,lcb)
    print('lumi counts' if lumi else 'teammates only', f'C0 sling {t_s/2:,.0f}  C1 sling {t_c1/2:,.0f}  C0 GFO {t_b/2:,.0f}',
          f'C1 vs C0: {t_c1/t_s-1:+.1%}  GFO vs C0: {t_b/t_s-1:+.1%}  stacks used/cycle {used:.1f}', 'DEF L', round(stats_linnea(sc_s,la,lc)['DEF']))
