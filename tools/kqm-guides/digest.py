"""KQM's notes as short marks instead of their text.

The site does not carry KQM's prose. From a note on a weapon, a set or a notable teammate this picks what it says in
a few fixed marks ("best in slot", "craftable", "helps with ER", "heals"...), which the site prints in its own words
as "According to KQM: ..." with a link to the guide's section. Notes on main stats, ER and whole teams are too varied
for keywords: they are dropped, and the link to the section stands for them. Tables, labels and rotation strings are
data, not prose, and stay.

  python tools/kqm-guides/digest.py            # rewrite web/src/data/kqmGuides.json in place, then run split.py
  python tools/kqm-guides/digest.py --stats    # only count, change nothing

build.py should call digest(chars) on what it has parsed before it writes the file, so a rebuild never brings the
texts back. The marks' wording (English and Russian) is in web/src/app/kqmTags.ts; a mark added here must be added
there.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'web' / 'src' / 'data' / 'kqmGuides.json'

I = re.I
# a mark counts only where the note says it outright: "not recommended to refine", "cannot heal" do not
NEGATED = re.compile(r"\b(?:not|(?-i:no)|never|without|cannot|can't|doesn't|does not|don't|do not|isn't|is not|unable|lacks?|less|rarely|hardly)\b[^.;:!?]*$", I)

CONDITION = re.compile(r"\b(?:if|when|unless|without|outside|only|some|certain|specific|in teams? (?:with|without|where)|teams? (?:with|where)|as long as|except|situational(?:ly)?)\b", I)

# mark -> pattern, in the order the site shows them. Only marks a keyword can carry reliably are kept: a verdict
# named outright, how the item is obtained, what it asks for, what it gives.
MARKS = [
    ('bis', re.compile(r"best[- ]in[- ]slot|\bBiS\b|\bbest (?:overall |general |possible )?(?:option|choice|weapon|set|sword|bow|polearm|claymore|catalyst|teammate|partner)", I)),
    ('default', re.compile(r"\b(?:baseline|default|go[- ]to|generalist|general[- ]use|safe (?:choice|option|pick))\b", I)),
    ('alt', re.compile(r"\b(?:alternative|comparable|similar(?:ly)? to|on[- ]par|interchangeable|replacement|substitute)\b", I)),
    ('niche', re.compile(r"\b(?:niche|situational|specific (?:teams?|scenarios?|situations?)|certain teams?)\b", I)),
    ('weak', re.compile(r"not recommended|\b(?:outclassed|outshined|inferior|far worse|last resort|lackluster|underwhelming|rarely worth)\b", I)),
    ('f2p', re.compile(r"free[- ]to[- ]play|\bF2P\b|freely (?:attainable|obtainable|available)", I)),
    ('craft', re.compile(r"\bcraft(?:able|ed|ing)?\b|\bforge[ds]?\b|billets?", I)),
    ('fish', re.compile(r"\bfish(?:ing)?\b", I)),
    ('bp', re.compile(r"battle pass", I)),
    ('event', re.compile(r"\bevent\b|limited[- ]time", I)),
    ('refine', re.compile(r"\bR[2-5]\b|\brefine(?:ment|d)?s?\b", I)),
    ('cons', re.compile(r"\bC[1-6]\+?\b|\bconstellations?\b", I)),
    ('er', re.compile(r"energy recharge|\bER%?\b|energy (?:needs|requirements?|issues|problems)", I)),
    ('em', re.compile(r"elemental mastery|\bEM\b", I)),
    ('statstick', re.compile(r"stat[- ]stick", I)),
    ('buff', re.compile(r"\b(?:ATK|DMG|CRIT|EM|HP|DEF)%? (?:buff|bonus|share)|\bbuffs?\b", I)),
    ('shred', re.compile(r"\bRES (?:shred|reduction)|\bshreds?\b|\bDEF (?:shred|reduction|ignore)", I)),
    ('heal', re.compile(r"\bheal(?:s|ing|er|ers)?\b", I)),
    ('shield', re.compile(r"\bshield(?:s|ing|er|ers)?\b|interruption resistance", I)),
    ('apply', re.compile(r"\bappl(?:y|ies|ication|ier)\b|\baura\b", I)),
    ('group', re.compile(r"\b(?:group(?:s|ing)?|crowd control|gather(?:s|ing)?)\b", I)),
    ('battery', re.compile(r"\bbatter(?:y|ies)\b|\bparticles?\b|\bfunnel", I)),
]
BY = dict(MARKS)
# which marks a kind of note can get
GEAR = {'bis', 'default', 'alt', 'niche', 'weak', 'f2p', 'craft', 'fish', 'bp', 'event', 'refine', 'cons', 'er', 'em', 'statstick'}
MATE = {'bis', 'buff', 'shred', 'heal', 'shield', 'apply', 'group', 'battery', 'cons'}


def tags(kind, *texts):
    """the marks of a note (or of several paragraphs) of a kind ('gear' or 'mate'), in MARKS order; at most four"""
    text = ' '.join(t for t in texts if t)
    allowed = GEAR if kind == 'gear' else MATE if kind == 'mate' else set()
    out = []
    for k, rx in MARKS:
        if k in allowed and any(not NEGATED.search(text[max(0, m.start() - 28):m.start()]) for m in rx.finditer(text)):
            out.append(k)
    # a verdict excludes its opposite: the one named first stands
    if 'weak' in out and 'bis' in out:
        out.remove('weak' if BY['bis'].search(text).start() < BY['weak'].search(text).start() else 'bis')
    # a verdict given with a condition ("best in teams without Bennett", "not recommended unless...") is marked as
    # such: bisif, weakif
    for k in ('bis', 'weak'):
        if k in out:
            m = BY[k].search(text)
            a = max(text.rfind('.', 0, m.start()), text.rfind(';', 0, m.start())) + 1
            b = min([i for i in (text.find('.', m.end()), text.find(';', m.end())) if i >= 0] or [len(text)])
            if CONDITION.search(text[a:b]):
                out[out.index(k)] = k + 'if'
    return out[:4]


def digest(chars):
    """replace KQM's texts with marks, in place; returns (notes seen, notes that got a mark)"""
    seen = got = 0

    def put(kind, row, field):
        nonlocal seen, got
        texts = row.pop(field, None)
        if not texts:
            return
        seen += 1
        t = tags(kind, *texts) if isinstance(texts, list) else tags(kind, texts)
        got += bool(t)
        if t:
            row['tags'] = t

    for ch in chars.values():
        for r in ch['weapons'] + ch['sets']:
            put('gear', r, 'note')
        for r in ch['stats']:
            put('', r, 'notes')
        for r in ch['er']:
            put('', r, 'text')
        for r in ch['teams']:
            put('', r, 'notes')
        for r in ch['teammates']:
            put('mate', r, 'note')
    return seen, got


def main():
    data = json.loads(SRC.read_text(encoding='utf8'))
    if not any('note' in r for ch in data['chars'].values() for r in ch['weapons']):
        print('already digested: nothing to do')
        return
    seen, got = digest(data['chars'])
    print(f'{seen} notes, {got} with at least one mark ({got * 100 // max(seen, 1)}%)')
    if '--stats' in sys.argv:
        return
    data['note'] = data['note'].replace("note (KQM's text)", "tags (marks of what KQM's note says, tools/kqm-guides/digest.py; the text itself is not kept)")
    data['note'] = data['note'].replace("Texts are KQM's English;", "KQM's prose is not kept: only marks (tags), tables, labels and rotation strings;")
    SRC.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8', newline='\n')
    print('wrote', SRC)


if __name__ == '__main__':
    main()
