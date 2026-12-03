"""Build web/src/data/glossary.json from tools/glossary/terms/*.yaml and sources.yaml.

    python -X utf8 tools/glossary/build.py          # writes the JSON, prints a summary
    python -X utf8 tools/glossary/build.py --check  # only validates

Every worked example names a calculation from CALCS below and its inputs; this script computes the numbers and
fills them into the example's step texts, so the prose can never drift from the arithmetic. The same calculation
ids are what the site can later run with the current team's numbers (see README.md).
"""
from __future__ import annotations

import json
import math
import re
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'web' / 'src' / 'data' / 'glossary.json'
CURVES = json.loads((ROOT / 'web' / 'src' / 'data' / 'curves.json').read_text(encoding='utf8'))
GALLERY_PATH = ROOT / 'web' / 'src' / 'data' / 'enemyGallery.json'
GALLERY = json.loads(GALLERY_PATH.read_text(encoding='utf8')) if GALLERY_PATH.exists() else {'enemies': []}
LEVELS = {1: {'en': 'Basics', 'ru': 'Основы'}, 2: {'en': 'Intermediate', 'ru': 'Продвинутое'},
          3: {'en': 'Theorycraft', 'ru': 'Аналитика'}}
LVL_MULT = CURVES['reactionLevel']  # index = character level

# --------------------------------------------------------------------------- formulas (mirror web/src/core/formulas.ts)

def res_mult(res: float) -> float:
    if res < 0:
        return 1 - res / 2
    if res < 0.75:
        return 1 - res
    return 1 / (4 * res + 1)


def def_mult(char_lvl: int, enemy_lvl: int, def_red: float = 0, def_ign: float = 0) -> float:
    k = (1 - min(def_red, 0.9)) * (1 - def_ign)
    return (char_lvl + 100) / (char_lvl + 100 + k * (enemy_lvl + 100))


def crit_avg(cr: float, cd: float) -> float:
    return 1 + min(1, max(0, cr)) * cd


def em_amp(em: float) -> float:
    return 25 / 9 * em / (em + 1400)


def em_trans(em: float) -> float:
    return 16 * em / (em + 2000)


def em_cat(em: float) -> float:
    return 5 * em / (em + 1200)


def em_lunar(em: float) -> float:
    return 6 * em / (em + 2000)


TRANS_K = {'burning': 0.25, 'swirl': 0.6, 'superconduct': 1.5, 'electrocharged': 2.0, 'bloom': 2.0,
           'overloaded': 2.75, 'burgeon': 3.0, 'hyperbloom': 3.0, 'shattered': 3.0}
AMP_K = {('vaporize', 'hydro'): 2.0, ('vaporize', 'pyro'): 1.5, ('melt', 'pyro'): 2.0, ('melt', 'cryo'): 1.5}
CAT_K = {'aggravate': 1.15, 'spread': 1.25}
LUNAR_K = {'lunarcharged': 3.0, 'lunarbloom': 1.0, 'lunarcrystallize': 1.6}
LUNAR_W = [0.6, 0.3, 0.05, 0.05]


def calc_talent_hit(i):
    o = {}
    o['base'] = i['mv'] * i['stat']
    o['flat'] = i.get('flat', 0)
    o['baseTotal'] = o['base'] + o['flat']
    o['bonusMult'] = 1 + i.get('dmgBonus', 0)
    o['critMult'] = crit_avg(i.get('cr', 0), i.get('cd', 0))
    o['critHitMult'] = 1 + i.get('cd', 0)
    o['defMult'] = def_mult(i['charLvl'], i['enemyLvl'], i.get('defRed', 0), i.get('defIgn', 0))
    o['res'] = i['res']
    o['resMult'] = res_mult(i['res'])
    o['ampMult'] = 1.0
    if i.get('amp'):
        kind, ele = i['amp']
        o['ampBase'] = AMP_K[(kind, ele)]
        o['emBonus'] = em_amp(i.get('em', 0))
        o['ampMult'] = o['ampBase'] * (1 + o['emBonus'] + i.get('reactBonus', 0))
    common = o['bonusMult'] * o['defMult'] * o['resMult'] * o['ampMult']
    o['noCrit'] = o['baseTotal'] * common
    o['onCrit'] = o['noCrit'] * o['critHitMult']
    o['avg'] = o['noCrit'] * o['critMult']
    return o


def calc_res(i):
    o = {'res': i['res'], 'resMult': res_mult(i['res'])}
    if 'shred' in i:
        o['resAfter'] = i['res'] - i['shred']
        o['resMultAfter'] = res_mult(o['resAfter'])
        o['gain'] = o['resMultAfter'] / o['resMult'] - 1
    return o


def calc_def(i):
    o = {'defMult': def_mult(i['charLvl'], i['enemyLvl'])}
    o['defMultAfter'] = def_mult(i['charLvl'], i['enemyLvl'], i.get('defRed', 0), i.get('defIgn', 0))
    o['gain'] = o['defMultAfter'] / o['defMult'] - 1
    o['charTerm'] = i['charLvl'] + 100
    o['enemyTerm'] = i['enemyLvl'] + 100
    return o


def calc_crit(i):
    cr, cd = i['cr'], i['cd']
    o = {'critMult': crit_avg(cr, cd), 'critHitMult': 1 + cd, 'cv': 2 * cr + cd}
    if 'cr2' in i:  # alternative split with the same crit value
        o['critMult2'] = crit_avg(i['cr2'], i['cd2'])
    return o


def calc_amp(i):
    k = AMP_K[(i['kind'], i['ele'])]
    o = {'k': k, 'emBonus': em_amp(i['em']), 'reactBonus': i.get('reactBonus', 0)}
    o['mult'] = k * (1 + o['emBonus'] + o['reactBonus'])
    if 'hit' in i:
        o['hit'] = i['hit']
        o['hitAfter'] = i['hit'] * o['mult']
    return o


def calc_catalyze(i):
    lvlm = LVL_MULT[i['level']]
    o = {'lvlMult': lvlm, 'k': CAT_K[i['kind']], 'emBonus': em_cat(i['em']), 'reactBonus': i.get('reactBonus', 0)}
    o['add'] = o['k'] * lvlm * (1 + o['emBonus'] + o['reactBonus'])
    if 'base' in i:
        o['base'] = i['base']
        o['baseAfter'] = i['base'] + o['add']
        o['gain'] = o['add'] / i['base']
    return o


def calc_transformative(i):
    lvlm = LVL_MULT[i['level']]
    o = {'lvlMult': lvlm, 'k': TRANS_K[i['kind']], 'emBonus': em_trans(i['em']), 'reactBonus': i.get('reactBonus', 0)}
    o['res'] = i.get('res', 0.1)
    o['resMult'] = res_mult(o['res'])
    o['dmg'] = o['k'] * lvlm * (1 + o['emBonus'] + o['reactBonus']) * o['resMult']
    return o


def calc_em_curves(i):
    em = i['em']
    return {'em': em, 'amp': em_amp(em), 'trans': em_trans(em), 'cat': em_cat(em), 'lunar': em_lunar(em)}


def calc_lunar_direct(i):
    o = {'k': LUNAR_K[i['kind']], 'emBonus': em_lunar(i['em']), 'baseBonus': i.get('baseBonus', 0),
         'reactBonus': i.get('reactBonus', 0), 'elev': i.get('elevation', 0)}
    o['scaled'] = o['k'] * i['mv'] * i['stat'] * (1 + o['baseBonus']) * (1 + o['emBonus'] + o['reactBonus'])
    o['resMult'] = res_mult(i['res'])
    o['critMult'] = crit_avg(i['cr'], i['cd'])
    o['avg'] = o['scaled'] * (1 + o['elev']) * o['resMult'] * o['critMult']
    return o


def calc_lunar_reaction(i):
    rows = []
    for m in i['members']:
        lvlm = LVL_MULT[m['level']]
        v = (LUNAR_K[i['kind']] * lvlm * (1 + i.get('baseBonus', 0)) * (1 + em_lunar(m['em']) + m.get('reactBonus', 0))
             * (1 + i.get('elevation', 0)) * res_mult(i['res']) * crit_avg(m['cr'], m['cd']))
        rows.append({'name': m['name'], 'val': v})
    rows.sort(key=lambda r: -r['val'])
    o = {'k': LUNAR_K[i['kind']], 'lvlMult': LVL_MULT[i['members'][0]['level']]}
    total = 0
    for n, r in enumerate(rows):
        o[f'n{n+1}'] = r['name']
        o[f'v{n+1}'] = r['val']
        o[f'w{n+1}'] = LUNAR_W[n]
        o[f'p{n+1}'] = r['val'] * LUNAR_W[n]
        total += r['val'] * LUNAR_W[n]
    o['total'] = total
    o['solo'] = rows[0]['val'] * 0.6
    return o


def calc_energy(i):
    # particles caught: same element 3 energy on-field, 1.8 off-field (4 members); clear 2 / 1.2; other 1 / 0.6
    per = {'same': 3, 'clear': 2, 'other': 1}[i['kind']]
    field = 1 if i.get('onField') else 0.6
    o = {'per': per * field, 'er': i['er']}
    o['raw'] = i['count'] * per * field
    o['energy'] = o['raw'] * i['er']
    return o


def calc_kqms(i):
    roll = i['roll']
    o = {'roll': roll, 'fixed': 2 * roll, 'liquidVal': i['liquid'] * roll, 'rolls': 2 + i['liquid']}
    o['total'] = (2 + i['liquid']) * roll
    o['withBase'] = o['total'] + i.get('base', 0)
    return o


def calc_uptime(i):
    o = {'avg': i['value'] * i['uptime'], 'value': i['value'], 'uptime': i['uptime']}
    return o


def calc_dps(i):
    return {'total': i['total'], 'len': i['len'], 'dps': i['total'] / i['len']}


def calc_shield(i):
    o = {'base': i['base'], 'strength': i['strength']}
    o['hp'] = i['base'] * (1 + i['strength'])
    if 'eleMult' in i:
        o['eleMult'] = i['eleMult']
        o['vsEle'] = o['hp'] * i['eleMult']
    return o


def calc_gauge(i):
    u = i['u']
    taxed = 0.8 * u
    decay = 2.5 * u + 7  # seconds an untouched aura lasts
    return {'u': u, 'taxed': taxed, 'duration': decay, 'rate': decay / taxed}


def calc_flat_vs_pct(i):
    base = i['baseAtk']
    o = {'baseAtk': base, 'pct': i['pct'], 'flat': i['flat']}
    o['fromPct'] = base * i['pct']
    o['total'] = base * (1 + i['pct']) + i['flat']
    return o


CALCS = {
    'talentHit': calc_talent_hit, 'resMult': calc_res, 'defMult': calc_def, 'crit': calc_crit, 'amp': calc_amp,
    'catalyze': calc_catalyze, 'transformative': calc_transformative, 'emCurves': calc_em_curves,
    'lunarDirect': calc_lunar_direct, 'lunarReaction': calc_lunar_reaction, 'energy': calc_energy,
    'kqmsRoll': calc_kqms, 'uptime': calc_uptime, 'dps': calc_dps, 'shield': calc_shield, 'gauge': calc_gauge,
    'atkTotal': calc_flat_vs_pct,
}

# --------------------------------------------------------------------------- formatting

def fmt(v, spec: str, lang: str) -> str:
    if isinstance(v, str):
        return v
    sep_dec = ',' if lang == 'ru' else '.'
    sep_th = ' ' if lang == 'ru' else ','

    def num(x: float, d: int) -> str:
        s = f'{x:,.{d}f}'
        s = s.replace(',', '\x00').replace('.', sep_dec).replace('\x00', sep_th)
        return s

    if spec == 'pct':  # 0.4 -> 40%; 0.0331 -> 3.31%
        x = v * 100
        d = 0 if abs(x - round(x)) < 1e-9 else (1 if abs(x * 10 - round(x * 10)) < 1e-9 else 2)
        return num(x, d) + '%'
    if spec == 'pct1':
        return num(v * 100, 1) + '%'
    if spec == 'int':
        return num(round(v), 0)
    if spec.startswith('f'):
        return num(v, int(spec[1:]))
    if spec == 'x':  # multiplier with 3 decimals
        return '×' + num(v, 3)
    # default: smart
    if abs(v - round(v)) < 1e-9:
        return num(v, 0)
    return num(v, 3 if abs(v) < 10 else 1)


PH = re.compile(r'\{([A-Za-z0-9_.]+)(?::([a-z0-9]+))?\}')


def fill(text: str, vals: dict, lang: str, where: str) -> str:
    def rep(m):
        key, spec = m.group(1), m.group(2) or ''
        if key not in vals:
            raise KeyError(f'{where}: unknown placeholder {{{key}}} (have {sorted(vals)})')
        return fmt(vals[key], spec, lang)
    return PH.sub(rep, text)


# --------------------------------------------------------------------------- build

LANGS = ('en', 'ru')


PROSE = re.compile(r"^(\s+(?:- )?)(en|ru): (?![|>'\"\[{])(.+)$")


def quote_prose(text: str) -> str:
    """Let prose lines `en: ...` / `ru: ...` contain ': ' and '#' without YAML quoting by quoting them here."""
    out = []
    for line in text.split('\n'):
        m = PROSE.match(line)
        if m:
            line = f"{m.group(1)}{m.group(2)}: '" + m.group(3).replace("'", "''") + "'"
        out.append(line)
    return '\n'.join(out)


def load():
    cats = yaml.safe_load((HERE / 'categories.yaml').read_text(encoding='utf8'))
    sources = yaml.safe_load((HERE / 'sources.yaml').read_text(encoding='utf8'))
    nav = yaml.safe_load((HERE / 'navigation.yaml').read_text(encoding='utf8'))
    # 'wiki:Page Name' cites one wiki page without a sources.yaml entry (used by per-enemy mechanics); 'wikiru:' the RU wiki
    from urllib.parse import quote
    for f in sorted((HERE / 'terms').glob('*.yaml')):
        for line in re.findall(r"^  sources: \[(.*)\]$", f.read_text(encoding='utf8'), flags=re.M):
          for m in re.finditer(r"'wiki(ru)?:((?:[^']|'')+)'", line):
            ru, page = m.group(1), m.group(2).replace("''", "'")
            # 'wikiru:Страница' is the same for the Russian wiki
            sources.setdefault(f"wiki{ru or ''}:{page}", {'kind': 'wiki', 'title': f"Genshin Impact Wiki{' (RU)' if ru else ''}: {page}",
                                'url': f"https://genshin-impact.fandom.com{'/ru' if ru else ''}/wiki/" + quote(page.replace(' ', '_'))})
    terms = []
    for f in sorted((HERE / 'terms').glob('*.yaml')):
        data = yaml.safe_load(quote_prose(f.read_text(encoding='utf8'))) or []
        for t in data:
            t['_file'] = f.name
            terms.append(t)
    return cats, sources, terms, nav


def bil(x, where, errors, required=True):
    if x is None:
        if required:
            errors.append(f'{where}: missing')
        return None
    if not isinstance(x, dict) or any(not isinstance(x.get(l), str) or not x.get(l).strip() for l in LANGS):
        errors.append(f'{where}: needs non-empty en and ru')
        return None
    return {l: x[l].strip() for l in LANGS}


LINK = re.compile(r'\[\[([a-z0-9-]+)(?:\|[^\]]+)?\]\]')


def main():
    check_only = '--check' in sys.argv
    cats, sources, terms, nav = load()
    errors, warnings = [], []
    cat_ids = {c['id'] for c in cats}
    for c in cats:
        if c.get('parent') and c['parent'] not in cat_ids:
            errors.append(f"category {c['id']}: unknown parent {c['parent']}")
    cat_level = {c['id']: c.get('level', 2) for c in cats}
    g_keys = {e['key'] for e in GALLERY['enemies']}
    g_tags = {}
    for e in GALLERY['enemies']:
        for a in e.get('abilities') or []:
            g_tags.setdefault(a['en'], a)
    ids = [t.get('id') for t in terms]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        errors.append(f'duplicate ids: {sorted(dup)}')
    idset = set(ids)
    out_terms = []
    used_sources = set()
    for t in terms:
        tid = t.get('id', '?')
        w = f"{t['_file']}:{tid}"
        if not re.fullmatch(r'[a-z0-9-]+', tid):
            errors.append(f'{w}: bad id')
        if t.get('category') not in cat_ids:
            errors.append(f'{w}: unknown category {t.get("category")}')
        o = {'id': tid, 'category': t.get('category'), 'level': t.get('level', cat_level.get(t.get('category'), 2))}
        if o['level'] not in LEVELS:
            errors.append(f'{w}: level must be 1, 2 or 3')
        if t.get('parent'):
            o['parent'] = t['parent']
            if t['parent'] not in idset:
                errors.append(f'{w}: unknown parent {t["parent"]}')
        if t.get('enemies'):
            o['enemies'] = list(t['enemies'])
            for k in o['enemies']:
                if g_keys and k not in g_keys:
                    errors.append(f'{w}: enemy key {k} not in enemyGallery.json')
        if t.get('tags'):
            o['tags'] = list(t['tags'])  # enemy-gallery ability labels (en) this entry explains
            for tg in o['tags']:
                if g_tags and tg not in g_tags:
                    errors.append(f'{w}: ability tag {tg!r} not used in enemyGallery.json')
        o['name'] = bil(t.get('name'), w + ' name', errors)
        if t.get('official'):
            o['official'] = t['official']  # which languages' names are the in-game ones
        aka = t.get('aka') or {}
        o['aka'] = {l: list(aka.get(l) or []) for l in LANGS}
        o['short'] = bil(t.get('short'), w + ' short', errors)
        o['body'] = bil(t.get('body'), w + ' body', errors)
        if t.get('formula'):
            f = t['formula']
            tex = f['tex'] if isinstance(f['tex'], dict) else {'en': f['tex']}
            o['formula'] = {'tex': tex['en'].strip()}
            if tex.get('ru'):
                o['formula']['texRu'] = tex['ru'].strip()
            if f.get('where'):
                o['formula']['where'] = bil(f['where'], w + ' formula.where', errors)
        if t.get('example'):
            ex = t['example']
            calc = ex.get('calc')
            if calc not in CALCS:
                errors.append(f'{w}: unknown calc {calc}')
            else:
                vals = dict(ex.get('inputs') or {})
                try:
                    res = CALCS[calc](ex['inputs'])
                    vals.update(res)
                    steps = {l: [fill(s, vals, l, w) for s in (ex.get('steps') or {}).get(l, [])] for l in LANGS}
                    if any(not steps[l] for l in LANGS):
                        errors.append(f'{w}: example needs steps in en and ru')
                    o['example'] = {
                        'calc': calc, 'live': bool(ex.get('live', True)), 'inputs': ex['inputs'],
                        'result': {k: (round(v, 6) if isinstance(v, float) else v) for k, v in res.items()},
                        'title': bil(ex.get('title'), w + ' example.title', errors),
                        'steps': steps,
                    }
                except Exception as e:  # noqa: BLE001
                    errors.append(f'{w}: example failed: {e}')
        facts = []
        for n, fct in enumerate(t.get('facts') or []):
            b = bil({l: fct.get(l) for l in LANGS}, f'{w} fact {n}', errors)
            if b:
                src = fct.get('source')
                if src:
                    for s in ([src] if isinstance(src, str) else src):
                        if s not in sources:
                            errors.append(f'{w}: fact source {s} unknown')
                        used_sources.add(s)
                facts.append({**b, 'source': src})
        if facts:
            o['facts'] = facts
        o['see'] = list(t.get('see') or [])
        for s in o['see']:
            if s not in idset:
                errors.append(f'{w}: see -> unknown {s}')
        for l in LANGS:
            for part in ('body', 'short'):
                if o.get(part):
                    for m in LINK.finditer(o[part][l]):
                        if m.group(1) not in idset:
                            errors.append(f'{w}: {part}.{l} links unknown [[{m.group(1)}]]')
        srcs = t.get('sources') or []
        if not srcs and o.get('level') != 1:  # basic game knowledge (level 1) may go without sources
            errors.append(f'{w}: no sources')
        for s in srcs:
            if s not in sources:
                errors.append(f'{w}: unknown source {s}')
            used_sources.add(s)
        o['sources'] = srcs
        if t.get('ui'):
            o['ui'] = t['ui']
        o['status'] = t.get('status', 'verified')
        if o['status'] not in ('verified', 'partial', 'unverified'):
            errors.append(f'{w}: bad status')
        if t.get('note'):
            # a note is a text, or { en, ru } where the page shows it to the reader (entries not fully verified)
            o['note'] = t['note'] if isinstance(t['note'], dict) else t['note'].strip()
        for k in ('since', 'section', 'formulaPart'):
            if t.get(k) is not None:
                o[k] = t[k]
        out_terms.append(o)

    unused = set(sources) - used_sources
    if unused:
        warnings.append(f'unused sources: {sorted(unused)}')
    for e in errors:
        print('ERROR', e)
    for x in warnings:
        print('warn ', x)
    if errors:
        sys.exit(1)

    out_terms.sort(key=lambda t: ([c['id'] for c in cats].index(t['category']), t['id']))
    by_id = {t['id']: t for t in out_terms}
    # tree: children of each entry, and "see also" kept both ways (an entry lists what links to it)
    for t in out_terms:
        if t.get('parent'):
            by_id[t['parent']].setdefault('children', []).append(t['id'])
            if t['parent'] not in t['see']:
                t['see'].insert(0, t['parent'])
    for t in out_terms:
        for s in t['see']:
            back = by_id[s].setdefault('seeFrom', [])
            if t['id'] not in back and t['id'] not in by_id[s]['see'] and t.get('parent') != s:
                back.append(t['id'])
    # navigation: start-here path and the enemy index the gallery uses for its clickable chips and RES tiles
    for i in nav.get('startHere', []):
        if i not in by_id:
            errors.append(f'navigation startHere: unknown {i}')
    tag_map = {}
    for t in out_terms:
        for tg in t.get('tags', []):
            if tg in tag_map:
                errors.append(f'ability tag {tg!r} claimed by {tag_map[tg]} and {t["id"]}')
            tag_map[tg] = t['id']
    missing = sorted(set(g_tags) - set(tag_map))
    if missing:
        errors.append(f'ability tags with no entry: {missing}')
    by_enemy = {}
    for t in out_terms:
        for k in t.get('enemies', []):
            by_enemy.setdefault(k, []).append(t['id'])
    res = nav.get('res') or {}
    for k, v in res.items():
        if isinstance(v, str) and v not in by_id:
            errors.append(f'navigation res.{k}: unknown {v}')
    for e in errors:
        print('ERROR', e)
    if errors:
        sys.exit(1)
    doc = {
        'note': 'Glossary content for the site. Generated by tools/glossary/build.py from tools/glossary/*.yaml; '
                'edit those, not this file. Schema: tools/glossary/README.md.',
        'schema': 2,
        'levels': {str(k): v for k, v in LEVELS.items()},
        'checked': '2026-11-30',
        'categories': cats,
        'sources': sources,
        'startHere': nav.get('startHere', []),
        'enemyIndex': {
            'note': 'For the Enemies section: ability chips open abilities[label]; a RES tile opens res rules; '
                    'an enemy card lists byEnemy[key] as its own mechanics (children of the general entries).',
            'abilities': tag_map, 'shield': nav.get('shield'), 'res': res, 'byEnemy': by_enemy,
        },
        'terms': out_terms,
    }
    by_cat = {}
    for t in out_terms:
        by_cat[t['category']] = by_cat.get(t['category'], 0) + 1
    n_ex = sum(1 for t in out_terms if 'example' in t)
    n_facts = sum(len(t.get('facts', [])) for t in out_terms)
    n_f = sum(1 for t in out_terms if 'formula' in t)
    print(f'{len(out_terms)} terms, {n_f} formulas, {n_ex} worked examples, {n_facts} facts, {len(sources)} sources')
    print('by category:', by_cat)
    print('levels:', {k: sum(1 for t in out_terms if t['level'] == k) for k in LEVELS})
    print('enemy entries:', len(by_enemy), 'enemies,', len(tag_map), 'ability tags')
    print('status:', {s: sum(1 for t in out_terms if t['status'] == s) for s in ('verified', 'partial', 'unverified')})
    if not check_only:
        OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
        print('wrote', OUT.relative_to(ROOT))


if __name__ == '__main__':
    main()
