"""Split web/src/data/kqmGuides.json (tools/kqm-guides/build.py) into what the site loads.

The whole file is 3.2 MB, so the site never imports it. This writes:
  web/public/kqm/<CharacterKey>.json   one guide each, fetched when a character's card opens its KQM tab
  web/src/data/kqmIndex.json           labels, the characters without a guide, and each guide's URL and date

Run after build.py:  python tools/kqm-guides/split.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'web' / 'src' / 'data' / 'kqmGuides.json'
OUT = ROOT / 'web' / 'public' / 'kqm'
INDEX = ROOT / 'web' / 'src' / 'data' / 'kqmIndex.json'


def main():
    data = json.loads(SRC.read_text(encoding='utf8'))
    OUT.mkdir(parents=True, exist_ok=True)
    keep = set()
    for key, guide in data['chars'].items():
        path = OUT / f'{key}.json'
        path.write_text(json.dumps(guide, ensure_ascii=False, separators=(',', ':')), encoding='utf8', newline='\n')
        keep.add(path.name)
    for old in OUT.glob('*.json'):
        if old.name not in keep:
            old.unlink()
    index = {
        'note': 'Built by tools/kqm-guides/split.py from kqmGuides.json; the guides themselves are in public/kqm/<key>.json.',
        'labels': data['labels'],
        'noGuide': data['noGuide'],
        'chars': {k: {'src': g['src'], 'updated': g.get('updated')} for k, g in data['chars'].items()},
    }
    INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=1) + '\n', encoding='utf8', newline='\n')
    total = sum((OUT / n).stat().st_size for n in keep)
    print(f'{len(keep)} guides, {total // 1024} KB in all, largest {max((OUT / n).stat().st_size for n in keep) // 1024} KB')


if __name__ == '__main__':
    main()
