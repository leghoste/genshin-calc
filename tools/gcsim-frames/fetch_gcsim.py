"""Fetch gcsim character Go sources (read-only text) for frame-data extraction."""
import json, os, urllib.request, concurrent.futures as cf
SP = os.path.dirname(os.path.abspath(__file__))  # tree.json: GitHub API git/trees/main?recursive=1 of genshinsim/gcsim
OUT = os.path.join(SP, 'gcsim_src')
tree = json.load(open(os.path.join(SP, 'tree.json')))['tree']
paths = [x['path'] for x in tree if x['type'] == 'blob' and x['path'].startswith('internal/characters/')
         and x['path'].endswith('.go') and not os.path.basename(x['path']).startswith('zz_')
         and not x['path'].endswith('_test.go')]
paths += [x['path'] for x in tree if x['type'] == 'blob' and x['path'].startswith('internal/characters/') and x['path'].endswith('config.yml')]
print(len(paths))

def get(p):
    dst = os.path.join(OUT, p.replace('internal/characters/', '').replace('/', os.sep))
    if os.path.exists(dst):
        return 0
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    for _ in range(3):
        try:
            data = urllib.request.urlopen('https://raw.githubusercontent.com/genshinsim/gcsim/main/' + p, timeout=30).read()
            open(dst, 'wb').write(data)
            return 1
        except Exception as e:
            err = e
    print('FAIL', p, err)
    return 0

with cf.ThreadPoolExecutor(12) as ex:
    n = sum(ex.map(get, paths))
print('fetched', n)
