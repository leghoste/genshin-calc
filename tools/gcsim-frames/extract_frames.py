"""Extract action frame tables and hitmarks from gcsim character sources (static parse + safe arithmetic eval).

Output: frames.json {char: {tables: {name: {...}}, hitmarks: {name: value}, unresolved: [...]}}
A table is either one slice (ability) as {"default": n, "<NextAction>": n, ...}
or a per-hit list for normal attacks [{...}, ...].
"""
import json, os, re, sys

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gcsim_src')
ACTIONS = ['Skill', 'Burst', 'Attack', 'Charge', 'HighPlunge', 'LowPlunge', 'Aim', 'Dash', 'Jump', 'Swap', 'Walk', 'Wait']

def strip_comments(s):
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    return re.sub(r'//[^\n]*', '', s)

NUM = re.compile(r'^[\s\d+\-*/().]*$')

def to_py(expr):
    e = expr.strip()
    e = re.sub(r'\bint\(', '(', e)
    e = re.sub(r'\bfloat64\(', '(', e)
    e = e.replace('{', '[').replace('}', ']')
    return e

def safe_eval(expr, env):
    e = to_py(expr)
    # replace identifiers with env values
    def rep(m):
        name = m.group(0)
        if name in env:
            return repr(env[name])
        raise KeyError(name)
    try:
        e2 = re.sub(r'\b[A-Za-z_][A-Za-z0-9_]*\b', rep, e)
    except KeyError as k:
        return None, str(k)
    if not re.fullmatch(r"[\s\d+\-*/().\[\],]*", e2):
        return None, 'unsafe'
    try:
        v = eval(e2, {'__builtins__': {}}, {})
    except Exception as ex:
        return None, repr(ex)
    def norm(x):
        if isinstance(x, list):
            return [norm(y) for y in x]
        return int(x) if isinstance(x, float) and x == int(x) else x
    return norm(v), None

def parse_char(d):
    src = ''
    for f in sorted(os.listdir(d)):
        if f.endswith('.go'):
            src += '\n' + strip_comments(open(os.path.join(d, f), encoding='utf-8').read())
    env = {}
    unresolved = []
    # constants: single `const X = e` and blocks
    defs = []
    for m in re.finditer(r'\bconst\s+([A-Za-z_]\w*)\s*(?:int|float64)?\s*=\s*([^\n;]+)', src):
        defs.append((m.group(1), m.group(2)))
    for blk in re.finditer(r'\b(?:const|var)\s*\((.*?)\n\)', src, flags=re.S):
        for line in blk.group(1).split('\n'):
            m = re.match(r'\s*([A-Za-z_]\w*)\s*(?:=|(?:\[\]|\[\]\[\]|\[\]\[\]\[\])(?:int|float64)\s*=)?\s*(.*)$', line)
            m2 = re.match(r'\s*([A-Za-z_]\w*)\s+(?:(?:\[\])+)?(?:int|float64)?\s*=\s*(?:(?:\[\])+(?:int|float64))?\s*(.+)$', line)
            mm = m2 or None
            if mm:
                defs.append((mm.group(1), mm.group(2)))
    for m in re.finditer(r'\bvar\s+([A-Za-z_]\w*)\s*=\s*(?:(?:\[\])+(?:int|float64))?\s*(\{[^\n]*\})', src):
        defs.append((m.group(1), m.group(2)))
    # resolve definitions iteratively
    pending = [(n, re.sub(r'(?:\[\])+(?:int|float64)', '', e).strip().rstrip(',')) for n, e in defs]
    for _ in range(6):
        left = []
        for n, e in pending:
            if n in env:
                continue
            v, err = safe_eval(e, env)
            if v is None:
                left.append((n, e))
            else:
                env[n] = v
        pending = left
    env['windup'] = env.get('windup', 0) if 'windup' in env else env.get('windup', None) or 0
    tables = {}
    act = lambda a: a.replace('action.Action', '')
    lines = src.split('\n')
    for raw in lines:
        line = raw.strip()
        m = re.match(r'([A-Za-z_]\w*)\s*=\s*make\(\[\]\[\]int,\s*([^)]+)\)', line)
        if m:
            v, _ = safe_eval(m.group(2), env)
            tables[m.group(1)] = [None] * (v or 0)
            continue
        m = re.match(r'([A-Za-z_]\w*)(?:\[([^\]]+)\])?\s*=\s*frames\.InitAbilSlice\((.+)\)$', line)
        if m:
            v, err = safe_eval(m.group(3), env)
            slot = {'default': v} if v is not None else {'default': None, '_err': m.group(3)}
            if m.group(2):
                i, _ = safe_eval(m.group(2), env)
                lst = tables.setdefault(m.group(1), [])
                if isinstance(lst, list) and i is not None:
                    while len(lst) <= i: lst.append(None)
                    lst[i] = slot
            else:
                tables[m.group(1)] = slot
            continue
        m = re.match(r'([A-Za-z_]\w*)(?:\[([^\]]+)\])?\s*=\s*frames\.InitNormalCancelSlice\((.+),\s*([^,]+)\)$', line)
        if m:
            h, e1 = safe_eval(m.group(3), env)
            v, e2 = safe_eval(m.group(4), env)
            slot = {'default': v, 'hitmark': h}
            if h is not None:
                for a in ['Aim', 'Skill', 'Burst', 'Dash', 'Jump', 'Swap']:
                    slot[a] = h
            if v is None or h is None:
                slot['_err'] = line
            if m.group(2):
                i, _ = safe_eval(m.group(2), env)
                lst = tables.setdefault(m.group(1), [])
                if isinstance(lst, list) and i is not None:
                    while len(lst) <= i: lst.append(None)
                    lst[i] = slot
            else:
                tables[m.group(1)] = slot
            continue
        m = re.match(r'([A-Za-z_]\w*)(?:\[([^\]\[]+)\])?\[(action\.Action\w+)\]\s*=\s*(.+)$', line)
        if m and m.group(1) in tables:
            v, err = safe_eval(m.group(4), env)
            t = tables[m.group(1)]
            if m.group(2) is not None:
                i, _ = safe_eval(m.group(2), env)
                if isinstance(t, list) and i is not None and i < len(t) and t[i] is not None:
                    t[i][act(m.group(3))] = v
                    if v is None: unresolved.append(line)
            elif isinstance(t, dict):
                t[act(m.group(3))] = v
                if v is None: unresolved.append(line)
    hit = {n: v for n, v in env.items() if 'itmark' in n or 'elease' in n}
    return {'tables': tables, 'hitmarks': hit, 'unresolved': unresolved}

out = {}
for c in sorted(os.listdir(SRC)):
    d = os.path.join(SRC, c)
    if os.path.isdir(d):
        out[c] = parse_char(d)
        # nested packages (traveler/common/...)
        for sub, dirs, files in os.walk(d):
            if sub != d and any(f.endswith('.go') for f in files):
                out[os.path.relpath(sub, SRC).replace(os.sep, '/')] = parse_char(sub)
json.dump(out, open(os.path.join(os.path.dirname(SRC), 'frames.json'), 'w'), indent=1)
n_tab = sum(len(v['tables']) for v in out.values())
n_none = sum(1 for v in out.values() for t in v['tables'].values() for s in (t if isinstance(t, list) else [t]) if s is None or s.get('default') is None)
print(len(out), 'packages', n_tab, 'tables', n_none, 'slots unresolved', sum(len(v['unresolved']) for v in out.values()), 'overrides unresolved')

# ---- hitlag per AttackInfo (char freeze per hit = ceil(halt + 3.6 if CanBeDefenseHalted)) ----
def attack_infos(d, env_src):
    res = []
    for f in sorted(os.listdir(d)):
        if not f.endswith('.go'):
            continue
        s = strip_comments(open(os.path.join(d, f), encoding='utf-8').read())
        consts = dict(re.findall(r'\b([A-Za-z_]\w*)\s*=\s*"([^"]*)"', s))
        for m in re.finditer(r'AttackInfo\{', s):
            i, depth = m.end(), 1
            while depth and i < len(s):
                depth += {'{': 1, '}': -1}.get(s[i], 0); i += 1
            body = s[m.end():i - 1]
            abil = re.search(r'Abil:\s*("([^"]*)"|[A-Za-z_]\w*)', body)
            name = None
            if abil:
                name = abil.group(2) if abil.group(2) is not None else consts.get(abil.group(1), abil.group(1))
            halt = re.search(r'HitlagHaltFrames:\s*([^,\n]+)', body)
            hv = None
            if halt:
                hv, _ = safe_eval(halt.group(1), {})
                if hv is None:
                    hv = 'array:' + halt.group(1).strip()
            dh = bool(re.search(r'CanBeDefenseHalted:\s*true', body))
            res.append({'file': f, 'abil': name, 'halt': hv, 'defenseHalt': dh})
    return res

for c in list(out):
    d = os.path.join(SRC, c.replace('/', os.sep))
    out[c]['attacks'] = attack_infos(d, None)
json.dump(out, open(os.path.join(os.path.dirname(SRC), 'frames.json'), 'w'), indent=1)
print('attack infos', sum(len(v['attacks']) for v in out.values()))
