"""Ids for reading Enka (enka.network) showcases: Enka gives game ids, this site keys (GOOD keys).

Source: Project Amber (gi.yatta.moe/api/v2/en: avatar list and each avatar's talents, weapon list, artifact sets), names
matched to this site's data (characterIndex.json, weapons.json, artifactSets.json); only what the site has.
Output: web/src/data/enkaIds.json
  chars:     avatarId -> [site key, [Normal Attack, Skill, Burst skill ids]]   (Enka's skillLevelMap keys)
  travelers: element -> [Normal Attack, Skill, Burst skill ids]                (the Traveler's element is told by them)
  weapons:   weapon id -> key
  sets:      artifact set id -> key                                            (Enka: the number in flat.icon)
Run: .cache/venv/Scripts/python tools/enka/build_ids.py
"""
import json, os, re, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', '..', 'web', 'src', 'data')
API = 'https://gi.yatta.moe/api/v2/en'


def get(path):
    req = urllib.request.Request(f'{API}/{path}', headers={'User-Agent': 'Nukvah data build'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)['data']


norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
chars = {norm(c['name']['en']): c['key'] for c in json.load(open(os.path.join(DATA, 'characterIndex.json'), encoding='utf-8'))}
weapons = {norm(w['name']['en']): k for k, w in json.load(open(os.path.join(DATA, 'weapons.json'), encoding='utf-8')).items()}
sets = {norm(s['name']['en']): k for k, s in json.load(open(os.path.join(DATA, 'artifactSets.json'), encoding='utf-8')).items()}


def talents(d):
    """Normal Attack, Skill, Burst skill ids: the talent entries of type 0, 0, 1 in order"""
    t = sorted(d['talent'].items(), key=lambda kv: int(kv[0]))
    combat = [v['skillId'] for _, v in t if v.get('type') in (0, 1)]
    return combat[:3]


out = {'note': 'Built by tools/enka/build_ids.py from Project Amber (gi.yatta.moe), names matched to this site\'s data.', 'chars': {}, 'travelers': {}, 'weapons': {}, 'sets': {}}
for aid, a in get('avatar')['items'].items():
    if '-' in aid:  # the Traveler, one entry per element (10000005-anemo...)
        ele = aid.split('-')[1]
        if ele not in out['travelers']:
            out['travelers'][ele] = talents(get(f'avatar/{aid}'))
            time.sleep(0.2)
        continue
    key = chars.get(norm(a['name']))
    if not key:
        continue
    out['chars'][aid] = [key, talents(get(f'avatar/{aid}'))]
    time.sleep(0.2)
for wid, w in get('weapon')['items'].items():
    k = weapons.get(norm(w['name']))
    if k:
        out['weapons'][wid] = k
for sid, s in get('reliquary')['items'].items():
    k = sets.get(norm(s['name']))
    if k:
        out['sets'][sid] = k
json.dump(out, open(os.path.join(DATA, 'enkaIds.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
missing = sorted(set(chars.values()) - {v[0] for v in out['chars'].values()} - {k for k in chars.values() if k.startswith('Traveler')})
print(len(out['chars']), 'characters,', len(out['travelers']), 'traveler elements,', len(out['weapons']), 'weapons,', len(out['sets']), 'sets; site characters not found:', missing)
