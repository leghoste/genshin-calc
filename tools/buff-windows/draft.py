"""Draft buff-window markup for every condition in the kits, weapons and sets.

For each condition: the game text it comes from (GO dm-localization), durations and cooldowns found in that text,
durations gcsim gives the same source (status/modifier durations in the matching gcsim file), and a type guess.
Output: draft.json (machine) + summary on stdout. Types (see the buff-model doc):
  static | timed | swap | onfield | enemy | stacks | charges
"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
LOC = os.path.join(HERE, '..', '..', '.cache', 'go', 'libs', 'gi', 'dm-localization', 'assets', 'locales', 'en')
GC = sys.argv[2] if len(sys.argv) > 2 else None   # gcsim_src dir (tools/gcsim-frames/gcsim_src)
rows = json.load(open(sys.argv[1]))               # conds.json dumped from the kits

def text_of(o):
    if isinstance(o, dict):
        return ' '.join(text_of(v) for v in o.values())
    return o if isinstance(o, str) else ''

def clean(s):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s))

def load(name):
    p = os.path.join(LOC, name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None

def section(row):
    lab = row['label'] or ''
    if row.get('minConst'):
        return 'constellation%d' % row['minConst']
    m = re.match(r'(A1|A4|C[1-6])\b', lab)
    if m:
        t = m.group(1)
        return {'A1': 'passive1', 'A4': 'passive2'}.get(t, 'constellation' + t[1:])
    if row.get('minAsc') == 1:
        return 'passive1'
    if row.get('minAsc') == 4:
        return 'passive2'
    if re.search(r'\bBurst\b', lab):
        return 'burst'
    if re.search(r'\bSkill\b', lab):
        return 'skill'
    return None

DUR = re.compile(r'(?:for|lasts?|lasting|duration of|within)\s+(?:the\s+next\s+)?(\d+(?:\.\d+)?)\s*s\b', re.I)
CD = re.compile(r'(?:once every|every|CD of|cooldown of)\s+(\d+(?:\.\d+)?)\s*s\b', re.I)

def gc_durations(owner):
    if not GC:
        return {}
    d = os.path.join(GC, owner.lower())
    if not os.path.isdir(d):
        return {}
    out = {}
    for f in os.listdir(d):
        if not f.endswith('.go'):
            continue
        s = open(os.path.join(d, f), encoding='utf-8').read()
        vals = []
        for m in re.finditer(r'NewBase(?:WithHitlag)?\(\s*([^,]+),\s*([^)]+)\)|AddStatus\(\s*([^,]+),\s*([^,]+),', s):
            e = (m.group(2) or m.group(4)).strip()
            mm = re.fullmatch(r'(\d+(?:\.\d+)?)\s*\*\s*60|(\d+)', e)
            if mm:
                v = float(mm.group(1)) if mm.group(1) else int(mm.group(2)) / 60
                if v > 0:
                    vals.append(round(v, 2))
        out[f] = sorted(set(vals))
    return out

FILE_FOR = {'passive1': 'asc.go', 'passive2': 'asc.go', 'skill': 'skill.go', 'burst': 'burst.go'}
out = []
for r in rows:
    sec, txt = None, ''
    if r['kind'] == 'char':
        sec = section(r)
        d = load('char_%s_gen.json' % r['owner'])
        if d and not sec:
            # no A1/C2-style prefix: find the talent whose name or text carries the label's head words
            head = re.split(r'[:(]', r['label'] or '')[0].strip()
            for cand in ['burst', 'skill', 'passive1', 'passive2', 'passive3', 'auto'] + ['constellation%d' % i for i in range(1, 7)]:
                if cand in d and head and head.lower() in clean(text_of(d[cand])).lower():
                    sec = cand
                    break
        if d and sec and sec in d:
            txt = clean(text_of(d[sec].get('description', d[sec])))
    elif r['kind'] == 'weapon':
        d = load('weapon_%s_gen.json' % r['owner'])
        if d:
            txt = clean(text_of(d.get('passiveDescription', {}).get('0', d.get('passiveDescription', ''))))
    else:
        d = load('artifact_%s_gen.json' % r['owner'])
        if d:
            txt = clean(text_of(d.get('setEffects', d)))
    durs = sorted({float(x) for x in DUR.findall(txt)})
    # an ability-state buff lasts as long as that ability: its "Duration" talent row (level 10)
    talent_dur, talent_cd, via = None, None, None
    if r['kind'] == 'char' and d:
        cj = os.path.join(HERE, '..', '..', 'web', 'src', 'data', 'characters', r['owner'] + '.json')
        cd_ = json.load(open(cj, encoding='utf-8')) if os.path.exists(cj) else None
        def row(tal, word):
            for rr in (cd_ or {}).get('talents', {}).get(tal, {}).get('rows', []):
                lab_en = rr['label'].get('en', '')
                if re.fullmatch(word, lab_en, re.I):
                    ps = [p for p in rr['parts'] if p['values']]
                    if ps:
                        return ps[0]['values'][min(9, len(ps[0]['values']) - 1)]
            return None
        names = {t: clean(text_of(d[t].get('name', ''))) for t in ('skill', 'burst') if t in d}
        low_t = txt.lower()
        dur_of = next((t for t, n in names.items() if n and re.search(r'(?:duration of|throughout the duration of|for the duration of|while)\s+(?:the\s+)?' + re.escape(n.lower()), low_t)), None)
        tal = dur_of or (sec if sec in ('skill', 'burst') else next((t for t, n in names.items() if n and n.lower() in low_t), None))
        if tal:
            talent_dur = row(tal, r'(?:.*)?duration')
            talent_cd = row(tal, r'CD')
            via = tal
    cds = sorted({float(x) for x in CD.findall(txt)})
    lab = (r['label'] or '') + ' ' + (r['condLabel'] or '')
    low = txt.lower()
    if r['ck'] == 'stacks':
        typ = 'stacks'
    elif re.search(r'RES|DEF (?:decrease|-|−)|enemy|opponent', lab, re.I) and re.search(r'decrease|−|-\d|reduc|shred', lab + low, re.I):
        typ = 'enemy'
    elif 'switch' in low and ('take the field' in low or 'taking the field' in low or 'takes the field' in low):
        typ = 'swap'
    elif r['target'] == 'active' or re.search(r'active character|in the field|within the field', lab, re.I):
        typ = 'onfield'
    elif durs or re.search(r'\(\d+(?:\.\d+)?s\)', lab):
        typ = 'timed'
    else:
        typ = 'static?'
    gc = {}
    if r['kind'] == 'char' and GC:
        g = gc_durations(r['owner'])
        f = FILE_FOR.get(sec) or ('cons.go' if sec and sec.startswith('constellation') else None)
        gc = {f: g.get(f, [])} if f else {}
    lab_s = [float(x) for x in re.findall(r'\((\d+(?:\.\d+)?)s\)', lab)]
    out.append({**r, 'section': sec, 'type': typ, 'talentDur': talent_dur, 'talentCD': talent_cd, 'via': via, 'textDur': durs, 'textCD': cds, 'labelDur': lab_s,
                'dropsOnLeave': bool(re.search(r'leaves? the field|switch(?:es|ed)? out|off-field', low)), 'gcsim': gc,
                'text': txt[:400]})
json.dump(out, open(os.path.join(HERE, 'draft.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
from collections import Counter
print(Counter(x['type'] for x in out))
print('with text', sum(1 for x in out if x['text']), 'of', len(out))
print('text duration found', sum(1 for x in out if x['textDur']), '; label vs text disagree',
      [(x['owner'], x['cond'], x['labelDur'], x['textDur']) for x in out if x['labelDur'] and x['textDur'] and not set(x['labelDur']) & set(x['textDur'])][:20])
