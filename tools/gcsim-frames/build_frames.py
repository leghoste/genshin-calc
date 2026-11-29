"""Build web/src/data/frames.json: per character, gcsim-measured action frames (lengths, hit offsets, hitlag) plus the
cancel tables parsed from gcsim sources. Characters gcsim lacks get a same-weapon reference marked approximate
(Max, 2026-11-29: estimates marked "approximate" first, video measurements later)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, '..', '..', 'web', 'src', 'data')
survey = json.load(open(os.path.join(HERE, 'data', 'gcsim-frames-survey.json')))
frames = json.load(open(os.path.join(HERE, 'frames.json')))
names = json.load(open(os.path.join(HERE, 'gcsim_chars.json')))  # src dir -> gcsim name
dir_of = {v: k for k, v in names.items()}

# characters gcsim has no implementation for -> a same-weapon, same-role stand-in (approximate)
APPROX = {'Valeriy': 'keqing', 'Mitya': 'yaemiko', 'Lohen': 'shenhe', 'Vodyanitsa': 'sangonomiyakokomi',
          'Vesna': 'kaedeharakazuha', 'Nefer': 'nahida', 'Linnea': 'gorou', 'Kachina': 'zhongli'}
TRAVELER = {'TravelerAnemo': 'lumineanemo', 'TravelerGeo': 'luminegeo', 'TravelerElectro': 'lumineelectro',
            'TravelerDendro': 'luminedendro', 'TravelerHydro': 'luminehydro', 'TravelerPyro': 'luminepyro',
            'TravelerCryo': 'luminecryo'}

def clean_tables(t):
    def c(slot):
        if not isinstance(slot, dict):
            return slot
        return {k: v for k, v in slot.items() if not k.startswith('_') and v is not None}
    return {k: ([c(x) for x in v] if isinstance(v, list) else c(v)) for k, v in t.items()}

keys = sorted(f[:-5] for f in os.listdir(os.path.join(WEB, 'characters')) if f.endswith('.json'))
out, missing = {}, []
for key in keys:
    g = TRAVELER.get(key) or key.lower()
    approx = None
    if g not in survey['chars']:
        if key in APPROX:
            approx, g = APPROX[key], APPROX[key]
        else:
            missing.append(key); continue
    d = dir_of.get(g)
    entry = {'gcsim': g, 'weapon': survey['chars'][g]['w'], 'measured': {'abil': survey['chars'][g]['d'], 'seq': survey['chars'][g]['s']},
             'cancels': clean_tables(frames.get(d, {}).get('tables', {})) if d else {}}
    if approx:
        entry['approximate'] = {'reference': approx, 'note': 'not in gcsim: frames of a same-weapon stand-in until measured from video'}
    out[key] = entry
doc = {'source': survey['source'] + '; cancel tables parsed from gcsim sources (tools/gcsim-frames)',
       'format': 'measured.seq[sequence] = [action, expected frames (gcsim cancel/animation), actual frames (with hitlag), hitlag frames, "offset.abilIndex ..."]',
       'chars': out}
json.dump(doc, open(os.path.join(WEB, 'frames.json'), 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'characters; missing', missing, '; approximate', [k for k, v in out.items() if 'approximate' in v])
