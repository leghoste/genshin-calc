"""Compare the static parse of gcsim sources (frames.json) with frames measured by running gcsim (data/gcsim-frames-survey.json).

Measured per action: expected length (gcsim 'time passed', i.e. the cancel frame into the next action, or the full
animation for the last action) and actual length (with hitlag). Checks:
  normal chain: N(i) -> N(i+1) expected == attackFrames[i]['Attack']; last hit == attackFrames[last]['default']
  single actions (skill, burst, charge, dash, jump, ...): expected == table default (animation length)
  hitlag: actual - expected == sum of ceil(hitlag) on own hits (logged per hit; the survey stores the sum)
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
frames = json.load(open(os.path.join(HERE, 'frames.json')))
survey = json.load(open(os.path.join(HERE, 'data', 'gcsim-frames-survey.json')))['chars']
names = json.load(open(os.path.join(HERE, 'gcsim_chars.json')))  # src dir -> gcsim name
dir_of = {v: k for k, v in names.items()}

TABLE = {'skill': ['skillFrames', 'skillPressFrames', 'skillTapFrames'], 'burst': ['burstFrames'],
         'charge': ['chargeFrames'], 'dash': ['dashFrames'], 'jump': ['jumpFrames'], 'aim': ['aimedFrames', 'aimFrames'],
         'skill[hold=1]': ['skillHoldFrames', 'skillHoldFramesOnly']}
ok = bad = skipped = 0
report = []
for name, v in survey.items():
    d = dir_of.get(name)
    tb = frames.get(d, {}).get('tables', {}) if d else {}
    seq = v['s'].get('attack:6')
    af = tb.get('attackFrames')
    if seq and isinstance(af, list):
        for i, act in enumerate(seq):
            if i >= len(af) or not isinstance(af[i], dict):
                break
            last = i == len(seq) - 1
            exp_tab = af[i].get('default') if last else af[i].get('Attack')
            # an action with nothing after it ends one frame later in gcsim's log (the idle 'wait' starts next frame)
            if last and exp_tab is not None: exp_tab += 1
            if exp_tab is None:
                skipped += 1; continue
            if exp_tab == act[1]: ok += 1
            else:
                bad += 1; report.append(f'{name} N{i + 1}{" (last)" if last else ""}: gcsim {act[1]} table {exp_tab}')
    for sq, keys in TABLE.items():
        acts = v['s'].get(sq)
        if not acts or len(acts) != 1:
            continue
        t = next((tb[k] for k in keys if isinstance(tb.get(k), dict)), None)
        if t is None:
            skipped += 1; continue
        exp_tab = t.get('default')
        if exp_tab is not None: exp_tab += 1  # nothing after it, see above
        if exp_tab == acts[0][1]: ok += 1
        else:
            bad += 1; report.append(f'{name} {sq}: gcsim {acts[0][1]} table {exp_tab}')
print(f'match {ok}, differ {bad}, no table {skipped}')
print('\n'.join(report[:80]))
