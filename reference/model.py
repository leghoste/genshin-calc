"""Zibai / Linnea / Columbina / Illuga  -  rotation damage model (KQMS-style).
All assumptions are listed in ASSUMPTIONS and in the HTML report."""
import itertools, json, math

# ---------------- constants ----------------
LVL_MULT_90 = 1446.85          # Lunar level multiplier, char Lv90 (KQM)
DEF_MULT = 190 / 390           # char 90 vs enemy 100, talent dmg only (Lunar ignores DEF)
# Geo Resonance switch (golden.py turns it off to compare pure arithmetic with the TS engine;
# its exact scope, active character only or everyone, is a modelling question, see web/src/core/engine/resonance.ts)
GEO_RESONANCE = True
GR = 15 if GEO_RESONANCE else 0
GEO_RES = 0.10 - 0.30 - (0.20 if GEO_RESONANCE else 0)   # base 10%, Linnea A1 15%+15% (Ascendant Gleam), Geo resonance 20%
HYD_RES = 0.10
def res_mult(r):
    return 1 - r / 2 if r < 0 else (1 - r if r < 0.75 else 1 / (4 * r + 1))
RES_G, RES_H = res_mult(GEO_RES), res_mult(HYD_RES)
ADD16 = 1.6  # multiplier applied to additive base on direct Lunar hits
TL = 2.125 / 1.8               # talent Lv13 / Lv10 ratio (standard scaling curve)

# KQMS average 5* substat roll
SUB = dict(cr=3.31, cd=6.62, defp=6.20, em=19.82, er=5.51, hpp=4.96, atkp=4.96,
           fdef=19.68, fhp=253.94, fatk=16.54)
MAIN = dict(defp=58.3, em=187, er=51.8, hpp=46.6, cr=31.1, cd=62.2, fhp=4780, fatk=311)

def lunar_emb(em):
    return 6 * em / (em + 2000)

def crit_avg(cr, cd):
    cr = min(max(cr, 0), 100) / 100
    return 1 + cr * cd / 100

ROT = 18.0      # one rotation, Zibai/Linnea Skill CD bound
CYCLE = 2 * ROT # Columbina bursts every other rotation

# ---------------- timeline ----------------
def build_timeline():
    ev = []  # (t, who, kind, name, mv_key)
    for r in range(2):
        T = r * ROT
        colQ = (r == 0)
        ev.append((T + 0.4, 'col', 'hydro', 'Колумбина E', 'col_e'))
        ev.append((T + 0.5, 'col', 'lcrys', 'Колумбина: Gravity Interference', 'col_gi'))
        if colQ:
            ev.append((T + 1.6, 'col', 'hydro', 'Колумбина Q', 'col_q'))
        ev.append((T + 4.4, 'ill', 'geo', 'Иллуга Q', 'ill_q'))
        ev.append((T + 5.2, 'ill', 'geo', 'Иллуга E', 'ill_e'))
        for k in (6.5, 12.5):
            ev.append((T + k, 'col', 'lcrys', 'Колумбина: Gravity Interference', 'col_gi'))
        for k in range(1, 9):  # Gravity Ripple ticks every 2s
            ev.append((T + 2.0 * k, 'col', 'hydro', 'Колумбина: Gravity Ripple', 'col_rip'))
        ev.append((T + 5.6, 'zib', 'cast', 'Цзы Бай E (вход в режим)', None))
        s = T + 5.9
        def cycle(s):
            out = [(s + 0.3, 'zib', 'geo', 'Цзы Бай N1', 'z_n1'),
                   (s + 0.6, 'zib', 'geo', 'Цзы Бай N2', 'z_n2'),
                   (s + 0.95, 'zib', 'geo', 'Цзы Бай N3-1', 'z_n3'),
                   (s + 1.05, 'zib', 'geo', 'Цзы Бай N3-2', 'z_n3'),
                   (s + 1.4, 'zib', 'geo', 'Цзы Бай N4', 'z_n4'),
                   (s + 1.5, 'zib', 'lcrys', 'Цзы Бай N4 доп. (Lunar)', 'z_n4x'),
                   (s + 1.9, 'zib', 'geo', 'Spirit Steed\'s Stride 1', 'z_s1'),
                   (s + 2.1, 'zib', 'lcrys', 'Spirit Steed\'s Stride 2 (Lunar)', 'z_s2')]
            return out
        ev += cycle(s); s += 2.5
        ev += [(s + 0.3, 'zib', 'geo', 'Цзы Бай N1', 'z_n1'),
               (s + 1.0, 'zib', 'geo', 'Цзы Бай Q 1', 'z_q1'),
               (s + 1.3, 'zib', 'lcrys', 'Цзы Бай Q 2 (Lunar)', 'z_q2')]
        s += 1.6
        for _ in range(3):
            ev += cycle(s); s += 2.5
    # Lumi (always on field: 25s duration, recast every 18s)
    for k in range(18):
        t = 1.0 + 2.0 * k
        ev.append((t, 'lin', 'geo', 'Луми: Pound-Pound Pummeler', 'l_pum'))
        ev.append((t + 0.15, 'lin', 'geo', 'Луми: Pound-Pound Pummeler', 'l_pum'))
    for k in range(7):
        ev.append((2.5 + 5.0 * k, 'lin', 'lcrys', 'Луми: Heavy Overdrive Hammer (Lunar)', 'l_ham'))
    ev.sort(key=lambda e: e[0])
    # Lunar-Crystallize reaction triggers: each Hydro application consumed by next Geo hit.
    hydro_times = sorted(e[0] for e in ev if e[2] == 'hydro')
    trig = []
    pending = False
    geo_times = sorted(e[0] for e in ev if e[2] == 'geo')
    for t in hydro_times:
        nxt = [g for g in geo_times if g > t]
        if nxt:
            trig.append(round(nxt[0], 2))
    trig = sorted(set(trig))
    harm = [trig[i] + 0.2 for i in range(2, len(trig), 3)]
    for t in harm:
        ev.append((t, 'react', 'moondrift', 'Moondrift Harmony (3 луноплава)', 'md'))
    # Illuga C2 Aedon: every 7 stacks consumed by Zibai's hits (max 36 stacks per Burst)
    for r in range(2):
        T = r * ROT
        zh = [e[0] for e in ev if e[1] == 'zib' and e[2] in ('geo', 'lcrys') and T <= e[0] < T + ROT]
        zh = zh[:36]
        for i in range(6, len(zh), 7):
            ev.append((zh[i] + 0.1, 'ill', 'geo', 'Иллуга C2: Аэдон', 'ill_c2'))
    ev.sort(key=lambda e: e[0])
    return ev, trig, harm

EVENTS, TRIGS, HARMS = build_timeline()

def domain_on(t):
    return 1.6 <= t <= 21.6 or t >= 37.6   # Columbina Q in rotation 1 only

# ---------------- stat builders ----------------
def stats_zibai(sc, alloc, circ, lin_def):
    # alloc: dict liquid rolls cr, cd, defp, em ; ER fixed (6 liquid)
    sig = sc['zib_sig']
    d = {}
    defp = 2 * MAIN['defp'] + 30 + 2 * SUB['defp'] + alloc['defp'] * SUB['defp']
    if sig: defp += 20
    d['DEF'] = 957 * (1 + defp / 100) + 2 * SUB['fdef'] + 200  # Illuga C4
    cr = 5 + 30 + 10 + 2 * SUB['cr'] + alloc['cr'] * SUB['cr']
    cd = 88.4 + 30 + 2 * SUB['cd'] + alloc['cd'] * SUB['cd']
    if sig: cd += 88.2
    else: cd += 46.9; cr += 28
    if circ == 'cr': cr += MAIN['cr']
    else: cd += MAIN['cd']
    d['CR'], d['CD'] = cr, cd
    d['EM'] = 80 + 60 + 120 + 80 + 0.05 * lin_def + 2 * SUB['em'] + alloc['em'] * SUB['em']
    d['ER'] = 100 + 2 * SUB['er'] + 6 * SUB['er']
    d['geo_dmg'] = GR + (20 if sc['lin_sig'] else 0)
    d['lcrys_bonus'] = (64 if sig else 0) + (20 if sc['lin_sig'] else 0)
    return d

def stats_linnea(sc, alloc, circ):
    sig = sc['lin_sig']
    d = {}
    defp = 2 * MAIN['defp'] + 2 * SUB['defp'] + alloc['defp'] * SUB['defp'] + (16 if sig else 0)
    d['DEF'] = 907 * (1 + defp / 100) + 2 * SUB['fdef']
    cr = 24.2 + 10 + 2 * SUB['cr'] + alloc['cr'] * SUB['cr']
    cd = 50 + 30 + 2 * SUB['cd'] + alloc['cd'] * SUB['cd']
    if sig: cd += 88.2
    else: cr += 31.2
    if circ == 'cr': cr += MAIN['cr']
    else: cd += MAIN['cd']
    d['CR'], d['CD'] = cr, cd
    d['EM'] = 80 + 120 + 80 + 2 * SUB['em'] + alloc['em'] * SUB['em']  # Aubade 2pc, SMS, Illuga C6
    d['geo_dmg'] = GR + (40 if sig else 0)
    d['lcrys_bonus'] = 60 + (40 if sig else 0)   # Aubade 4pc + GFO Frost Fae's Favor
    return d

def stats_columbina(sc):
    d = {}
    # mains HP%/HP%/CR ; liquid: HP% 6, CR 6, CD 8 (fixed allocation, same in all scenarios)
    hpp = 2 * MAIN['hpp'] + 10 + 14 + 2 * SUB['hpp'] + 6 * SUB['hpp']
    d['HP'] = 14695 * (1 + hpp / 100) + MAIN['fhp'] + 2 * SUB['fhp']
    d['CR'] = 24.2 + MAIN['cr'] + 10 + 2 * SUB['cr'] + 6 * SUB['cr']   # A1 avg 2 stacks
    d['CD'] = 50 + 88.2 + 2 * SUB['cd'] + 8 * SUB['cd']
    d['EM'] = 80 + 120 + 80 + 2 * SUB['em']  # Aubade 2pc, SMS, Illuga C6
    d['lcrys_bonus'] = 60 + (20 if sc['lin_sig'] else 0)
    return d

def stats_illuga(sc):
    d = {}
    d['DEF'] = 812 * (1 + 2 * SUB['defp'] / 100) + 2 * SUB['fdef']
    d['EM'] = 96 + 221 + 3 * MAIN['em'] + 2 * SUB['em'] + 4 * SUB['em'] + 120
    d['CR'] = 5 + 2 * SUB['cr'] + 10 * SUB['cr']
    d['CD'] = 50 + 2 * SUB['cd'] + 4 * SUB['cd']
    d['geo_dmg'] = GR + 36 + (20 if sc['lin_sig'] else 0)
    return d

# ---------------- damage ----------------
def simulate(sc, za, zc, la, lc, detail=False):
    L = stats_linnea(sc, la, lc)
    Z = stats_zibai(sc, za, zc, L['DEF'])
    C = stats_columbina(sc)
    I = stats_illuga(sc)
    base_bonus = min(14, 0.7 * Z['DEF'] / 100) + min(14, 0.7 * L['DEF'] / 100) + min(7, 0.2 * C['HP'] / 1000)
    base_mult = 1 + base_bonus / 100
    team_lr = 20  # NSU Intent + SMS Devotion -> 2 distinct Gleaming Moon effects
    ill_geo_add = (60.48 * TL + 24) / 100 * I['EM']
    ill_lc_add = (406.656 * TL + 160) / 100 * I['EM']
    last_moonfall = -99
    moonfall_src = sorted([e[0] for e in EVENTS if e[2] == 'cast'] + HARMS)
    out = []
    MV = dict(z_n1=1.018426, z_n2=0.937813, z_n3=0.622248, z_n4=1.569218, z_n4x=0.530208,
              z_s1=3.105504, z_s2=2.537424, z_q1=2.28528, z_q2=3.199392,
              l_pum=1.728, l_ham=1.80, col_e=0.30096, col_q=0.58032, col_rip=0.16848,
              col_gi=0.158832, ill_q=(14.8896 * TL, 7.4448 * TL), ill_e=(8.68608 * TL, 4.34304 * TL),
              ill_c2=(4.0, 2.0))
    for (t, who, kind, name, key) in EVENTS:
        dom = 40 if domain_on(t) else 0
        mf = any(0 <= t - s <= 4 for s in moonfall_src)
        if kind == 'cast':
            continue
        if who == 'zib':
            if kind == 'geo':
                base = MV[key] * Z['DEF'] + ill_geo_add
                dmg = base * (1 + Z['geo_dmg'] / 100) * crit_avg(Z['CR'], Z['CD']) * DEF_MULT * RES_G
            else:
                add = ill_lc_add + (0.60 * Z['DEF'] if key == 'z_s2' and mf else 0)
                base = MV[key] * Z['DEF'] + add
                # Genshin Optimizer: additive dmgInc is added after 1.6, base bonus and EM/reaction bonus
                dmg = ((1.6 * MV[key] * Z['DEF'] * base_mult * (1 + lunar_emb(Z['EM']) + (team_lr + dom + Z['lcrys_bonus']) / 100)
                        + add) * crit_avg(Z['CR'], Z['CD']) * RES_G)
        elif who == 'lin':
            if kind == 'geo':
                base = MV[key] * L['DEF']
                dmg = base * (1 + L['geo_dmg'] / 100) * crit_avg(L['CR'], L['CD']) * DEF_MULT * RES_G
            else:
                base = MV[key] * L['DEF']
                dmg = (1.6 * base * base_mult * (1 + lunar_emb(L['EM']) + (team_lr + dom + L['lcrys_bonus']) / 100)
                       * crit_avg(L['CR'], L['CD']) * RES_G)
        elif who == 'col':
            if kind == 'hydro':
                base = MV[key] * C['HP']
                # FIX 2026-11-28: was crit_avg(C['CR'] - 10, ...). The +10% in C['CR'] is Columbina's own A1
                # (Lunacy, all her DMG), not Illuga's Geo CRIT; Geo Resonance +15% DMG also applies when shielded.
                dmg = base * (1 + GR / 100) * crit_avg(C['CR'], C['CD']) * DEF_MULT * RES_H
            else:
                base = MV[key] * C['HP']
                # FIX 2026-11-28: Illuga C6 A1 Geo CRIT Rate +10% also applies to her Lunar-Crystallize hits
                dmg = (1.6 * base * base_mult * (1 + lunar_emb(C['EM']) + (team_lr + dom + C['lcrys_bonus']) / 100)
                       * crit_avg(C['CR'] + 10, C['CD'] + 30 + 60) * RES_G)
        elif who == 'ill':
            em_mv, def_mv = MV[key]
            base = em_mv * I['EM'] + def_mv * I['DEF']
            dmg = base * (1 + I['geo_dmg'] / 100) * crit_avg(I['CR'], I['CD']) * DEF_MULT * RES_G
        elif who == 'react':
            rb = 0.96 * LVL_MULT_90 * base_mult
            ind = []
            ind.append(rb * (1 + lunar_emb(Z['EM']) + (team_lr + dom + Z['lcrys_bonus']) / 100) * crit_avg(Z['CR'], Z['CD']))
            ind.append(rb * (1 + lunar_emb(C['EM']) + (team_lr + dom + C['lcrys_bonus']) / 100) * crit_avg(C['CR'] + 10, C['CD'] + 30 + 60))  # FIX: +10 Illuga Geo CR
            ind.append(rb * (1 + lunar_emb(L['EM']) + (team_lr + dom + L['lcrys_bonus']) / 100) * crit_avg(L['CR'], L['CD']))
            ind.sort(reverse=True)
            per = (ind[0] + ind[1] / 2 + ind[2] / 12) * RES_G
            n = 3 * (1.33 if dom else 1.0)
            base = 0.96 * LVL_MULT_90 * (1 + 0.5 + 1 / 12) * n
            dmg = per * n
        out.append((t, who, name, base, dmg))
    total = sum(o[4] for o in out)
    if detail:
        return total, out, dict(Z=Z, L=L, C=C, I=I, base_bonus=base_bonus,
                                ill_geo_add=ill_geo_add, ill_lc_add=ill_lc_add)
    return total

# ---------------- KQMS liquid allocation optimiser ----------------
def allocs(n, keys, caps):
    for combo in itertools.product(*[range(min(n, caps[k]) + 1) for k in keys[:-1]]):
        rest = n - sum(combo)
        if rest < 0 or rest > caps[keys[-1]]:
            continue
        yield dict(zip(keys, list(combo) + [rest]))

def optimise(sc):
    keys = ['cr', 'cd', 'defp', 'em']
    best_l = (dict(cr=6, cd=8, defp=6, em=0), 'cr')
    best_z = None
    for _ in range(3):
        cand = []
        for zc in ('cr', 'cd'):
            caps = dict(cr=10 - (2 if zc == 'cr' else 0), cd=10 - (2 if zc == 'cd' else 0), defp=6, em=10)
            for a in allocs(14, keys, caps):
                cand.append((simulate(sc, a, zc, *best_l), a, zc))
        _, za, zc = max(cand, key=lambda c: c[0])
        best_z = (za, zc)
        cand = []
        for lc in ('cr', 'cd'):
            caps = dict(cr=10 - (2 if lc == 'cr' else 0), cd=10 - (2 if lc == 'cd' else 0), defp=6, em=10)
            for a in allocs(20, keys, caps):
                cand.append((simulate(sc, za, zc, a, lc), a, lc))
        _, la, lc = max(cand, key=lambda c: c[0])
        best_l = (la, lc)
    return best_z, best_l

SCEN = {
    'base': dict(name='Без изменений (сигнатурки)', zib_sig=True, lin_sig=True),
    'harb': dict(name='Цзы Бай: Предвестник зари R5', zib_sig=False, lin_sig=True),
    'sling': dict(name='Линнея: Рогатка R5', zib_sig=True, lin_sig=False),
    'both': dict(name='Обе с 3★ оружием', zib_sig=False, lin_sig=False),
}

if __name__ == '__main__':
    res = {}
    for k, sc in SCEN.items():
        (za, zc), (la, lc) = optimise(sc)
        total, out, st = simulate(sc, za, zc, la, lc, detail=True)
        res[k] = dict(sc=sc, za=za, zc=zc, la=la, lc=lc, total=total, events=out,
                      stats={n: {kk: round(v, 1) for kk, v in s.items()} for n, s in st.items() if isinstance(s, dict)},
                      base_bonus=st['base_bonus'], ill=(st['ill_geo_add'], st['ill_lc_add']))
        print(k, sc['name'], f"cycle={total:,.0f} rot={total/2:,.0f} dps={total/CYCLE:,.0f}",
              'Z', za, zc, 'L', la, lc)
        print('   ', res[k]['stats']['Z'], '\n   ', res[k]['stats']['L'])
    json.dump({k: dict(name=v['sc']['name'], total=v['total'], za=v['za'], zc=v['zc'], la=v['la'], lc=v['lc'],
                       stats=v['stats'], base_bonus=v['base_bonus'], ill=v['ill'],
                       events=[list(e) for e in v['events']]) for k, v in res.items()},
              open('results.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print('triggers', len(TRIGS), TRIGS)
    print('harmonies', HARMS)
