"""KQM quick guides' constellation commentary, in full (keqingmains.com/q/*, list from the quick-guides sitemap):
writes .cache/consdb/kqm-cons-text.json (not committed: KQM's own text) {slug: {url, date, c: {"1".."6": comment}}}. The game's own description
(the collapsed 'Constellation Description' box) is left out; only KQM's words stay."""
import html, json, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
UA = {'User-Agent': 'Mozilla/5.0'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode('utf-8', 'replace')

def text(s):
    s = re.sub(r'<(script|style)\b.*?</\1>', ' ', s, flags=re.S)
    s = re.sub(r'<br\s*/?>|</p>|</li>', '\n', s)
    s = html.unescape(re.sub(r'<[^>]+>', ' ', s)).replace('�', "'")
    return re.sub(r'[ \t]+', ' ', re.sub(r'\n\s*\n+', '\n', s)).strip()

def panels(h):
    """each constellation's block runs from its 'Constellation N |' title to the next title (C6: to the next heading
    or tab panel); the game's own text sits in the collapsed region box and is dropped"""
    out = {}
    mark = lambda n: re.compile(rf'Constellation\s*{n}\s*(?:</?[a-z]+[^>]*>\s*)*[|:]')
    for n in range(1, 7):
        m = mark(n).search(h)
        if not m: continue
        rest = h[m.end():]
        nx = mark(n + 1).search(rest) if n < 6 else None
        end = nx.start() if nx else min([x.start() for x in re.finditer(r'<h[1-4]|role="tabpanel"|ub-tabbed-content-accordion-toggle', rest)][:1] or [8000])
        body = rest[:end]
        body = re.sub(r'<div role="region".*?</div>', ' ', body, flags=re.S)
        body = re.sub(r'<p class="wp-block-ub-content-toggle-accordion-title[^>]*>.*?</p>', ' ', body, flags=re.S)
        t = text(body).replace('Constellation Description', ' ')
        t = re.sub(r'^\s*[^\n]{0,80}\n', '', t, count=1)   # the constellation's name
        t = re.sub(r'<[^>]*$', '', t).strip()
        out[str(n)] = re.sub(r'\s+', ' ', t)
    return out

def one(u):
    try:
        h = get(u)
    except Exception as e:
        return u, {'error': str(e)}
    d = re.search(r'"dateModified":"([^"]+)"', h)
    return u, {'url': u, 'date': d.group(1)[:10] if d else None, 'c': panels(h)}

def main():
    sm = get('https://keqingmains.com/wp-sitemap-posts-quick-guides-1.xml')
    urls = sorted(set(re.findall(r'<loc>([^<]+)</loc>', sm)))
    with ThreadPoolExecutor(8) as ex: res = dict(ex.map(one, urls))
    out = {re.search(r'/q/([^/]+)/', u).group(1): v for u, v in res.items()}
    json.dump(out, open(os.path.join(HERE, '..', '..', '.cache', 'consdb', 'kqm-cons-text.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(out), 'guides;', sum(1 for v in out.values() if len(v.get('c', {})) == 6), 'with 6 constellations')
    for k, v in out.items():
        if len(v.get('c', {})) != 6: print(' ', k, v.get('error') or len(v.get('c', {})))

if __name__ == '__main__': main()
