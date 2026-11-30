"""A contact sheet of the weapon namecards (theme cards with their weapons, then owners' cards) as one HTML page with
the pictures inlined: tools/namecards/contact-sheet.html."""
import base64, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
N = os.path.join(ROOT, 'web', 'public', 'img', 'n')
src = open(os.path.join(ROOT, 'web', 'src', 'app', 'weaponThemes.ts'), encoding='utf-8').read()
sig = open(os.path.join(ROOT, 'web', 'src', 'app', 'signatureWeapons.ts'), encoding='utf-8').read()
weapons = json.load(open(os.path.join(ROOT, 'web', 'src', 'data', 'weapons.json'), encoding='utf-8'))
names = dict(re.findall(r"  (Theme\w+): \{ en: \"([^\"]+)\"", src))
by_theme = {}
for w, t in re.findall(r"  (\w+): \['(Theme\w+)'", src): by_theme.setdefault(t, []).append(w)
by_owner = {}
for w, o in re.findall(r"^  (\w+): '(\w+)',", sig, re.M): by_owner.setdefault(o, []).append(w)
img = lambda k: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(N, k + '.webp'), 'rb').read()).decode() if os.path.exists(os.path.join(N, k + '.webp')) else ''
wn = lambda k: weapons.get(k, {}).get('name', {}).get('ru', k) + f' <small>({weapons.get(k, {}).get("name", {}).get("en", k)})</small>'
rows = []
for t, ws in sorted(by_theme.items(), key=lambda x: -len(x[1])):
    rows.append(f'<div class="row"><img src="{img(t)}"><div><h3>{names.get(t, t)}</h3><p>{", ".join(wn(w) for w in sorted(ws))}</p></div></div>')
rows.append('<h2>Карточки персонажей (сигнатурки и твои владельцы)</h2>')
for o, ws in sorted(by_owner.items()):
    rows.append(f'<div class="row small"><img src="{img(o)}"><div><h3>{o}</h3><p>{", ".join(wn(w) for w in ws)}</p></div></div>')
html = f'''<!doctype html><meta charset="utf-8"><title>Фоны оружия</title>
<style>body{{font:14px system-ui,sans-serif;background:#16122a;color:#f3ead6;margin:24px}} .row{{display:flex;gap:16px;align-items:center;margin:10px 0;background:#231d3d;border-radius:10px;padding:8px}}
.row img{{width:300px;border-radius:6px}} .row.small img{{width:180px}} h3{{margin:0 0 4px;color:#f0cf86}} p{{margin:0;line-height:1.5}} small{{opacity:.6}}</style>
<h1>Фоны карточек оружия в Атласе</h1><p>Тематические карточки (регион по лору оружия и твои правила), затем карточки персонажей. Оружие без фона остаётся в цветах редкости.</p>
{"".join(rows)}'''
open(os.path.join(HERE, 'contact-sheet.html'), 'w', encoding='utf-8').write(html)
print('ok', len(by_theme), 'themes', sum(map(len, by_theme.values())), 'weapons;', len(by_owner), 'owners')
