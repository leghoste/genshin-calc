"""Turn draft.json into web/src/data/buffWindows.json (one entry per condition key Owner.condId).

Auto-accepted only when the sources agree: one duration in the game text that gcsim also uses (or the condition's own
label states it). Everything else is written with review: true and the candidates, to be settled by hand."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
draft = json.load(open(os.path.join(HERE, 'draft.json'), encoding='utf-8'))
review_file = os.path.join(HERE, 'reviewed.json')   # hand decisions: {"Owner.cond": {...fields}}
reviewed = json.load(open(review_file, encoding='utf-8')) if os.path.exists(review_file) else {}
out = {}
for x in draft:
    key = '%s.%s' % (x['owner'], x['cond'])
    if key in out:
        continue
    gvals = sorted({v for l in x['gcsim'].values() for v in l})
    e = {'kind': x['kind'], 'type': x['type'].rstrip('?'), 'section': x['section']}
    dur, src = None, None
    if len(x['textDur']) == 1 and (x['textDur'][0] in gvals or x['textDur'][0] in x['labelDur']):
        dur, src = x['textDur'][0], 'game text + ' + ('gcsim' if x['textDur'][0] in gvals else 'kit label')
    elif x['labelDur'] and set(x['labelDur']) & set(x['textDur']):
        dur, src = sorted(set(x['labelDur']) & set(x['textDur']))[0], 'game text + kit label'
    if dur is None and not x['textDur'] and x.get('talentDur'):
        dur, src = x['talentDur'], 'talent Duration row (%s)' % x['via']
        if e['type'] == 'static':
            e['type'] = 'state'
    if dur is not None:
        e['durationS'], e['source'] = dur, src
    if x['textCD']:
        e['cooldownS'] = x['textCD'][0]
    elif x.get('talentCD') and x.get('via'):
        e['cooldownS'] = x['talentCD']
    if x['dropsOnLeave']:
        e['dropsOnLeave'] = True
    if (x['type'].endswith('?') and dur is None) or (dur is None and x['type'] not in ('stacks', 'static')):
        e['review'] = True
        e['candidates'] = {'text': x['textDur'], 'gcsim': gvals, 'label': x['labelDur']}
    e.update(reviewed.get(key, {}))
    if key in reviewed:
        e.pop('review', None); e.pop('candidates', None)
    out[key] = e
for key, v in reviewed.items():   # conditions outside the kits (resonances, reactions)
    if key not in out:
        out[key] = {'kind': 'team', **v}
doc = {'note': 'Buff windows for the rotation timeline: type (static, timed, swap, onfield, enemy, stacks), duration and '
               'cooldown in seconds from the game text (GO dm-localization) cross-checked with gcsim; review = not settled yet.',
       'buffs': out}
json.dump(doc, open(os.path.join(HERE, '..', '..', 'web', 'src', 'data', 'buffWindows.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
from collections import Counter
print(len(out), 'conditions;', Counter(v['type'] for v in out.values()), '; settled', sum(1 for v in out.values() if not v.get('review')), '; to review', sum(1 for v in out.values() if v.get('review')))
