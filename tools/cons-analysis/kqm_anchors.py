"""Deep links into the KQM quick guides' constellation sections -> tools/cons-analysis/kqm-anchors.json
{slug: {"1".."6": url}}: the constellation's own tab (Ultimate Blocks tabs open from '#c<N>' when the guide sets
data-tab-anchor="c<N>"), else the guide's Constellations heading plus a text fragment ('#Constellations:~:text=<the
first words of KQM's comment>': Chromium browsers scroll to that paragraph, others stop at the heading)."""
import json, os, re, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kqm_cons import get, HERE

def one(slug):
    url = f'https://keqingmains.com/q/{slug}/'
    try:
        h = get(url)
    except Exception:
        return slug, {str(c): url for c in range(1, 7)}
    tabs = set(re.findall(r'data-tab-anchor="(c[1-6])"', h))
    ids = re.findall(r'\bid="([^"]*[Cc]onstellation[^"]*)"', h)
    sec = next((i for i in ids if i.lower() == 'constellations'), ids[0] if ids else None)
    def link(c):
        if f'c{c}' in tabs: return url + f'#c{c}'
        words = ' '.join(re.sub(r'\s+', ' ', TEXT.get(slug, {}).get('c', {}).get(str(c), '')).split(' ')[:6]).strip()
        frag = f':~:text={urllib.parse.quote(words, safe="")}' if words else ''
        return url + (f'#{sec}' if sec else '#') + frag
    return slug, {str(c): link(c) for c in range(1, 7)}

TEXT = json.load(open(os.path.join(HERE, '..', '..', '.cache', 'consdb', 'kqm-cons-text.json'), encoding='utf-8'))
labels = json.load(open(os.path.join(HERE, 'kqm-labels.json'), encoding='utf-8'))['guides']
with ThreadPoolExecutor(8) as ex: out = dict(ex.map(one, sorted(labels)))
json.dump(out, open(os.path.join(HERE, 'kqm-anchors.json'), 'w', encoding='utf-8'), indent=0)
kinds = [u.split('#')[1][:1] if '#' in u else '-' for v in out.values() for u in v.values()]
print(len(out), 'guides; tab links', kinds.count('c'), 'section links', kinds.count('C'), 'none', kinds.count('-'))
