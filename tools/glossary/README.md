# Glossary data

Source of `web/src/data/glossary.json`: the terms the calculator shows, and the ones upcoming sections (library, enemy gallery, atlas) will need, in English and Russian.

```
python -X utf8 tools/glossary/build.py          # validate + write web/src/data/glossary.json
python -X utf8 tools/glossary/build.py --check  # validate only (exit 1 on errors)
```

Needs Python 3.10+ and PyYAML. Do not edit `glossary.json` by hand; edit the YAML and rebuild.

## Files

| File | What |
| --- | --- |
| `categories.yaml` | Category tree (groups → leaf categories), EN/RU names, default depth level of each leaf, display order. |
| `navigation.yaml` | The "Start here" path, and the rules that make enemy-gallery chips and RES tiles clickable. |
| `sources.yaml` | Every cited source: `id: { kind, title, url }`. `kind` is tcl, wiki, game, gcsim, go, kqm or site. |
| `terms/NN-*.yaml` | Terms, one file per category. File order is display order. |
| `build.py` | Validates, computes worked examples, writes the JSON. |

## Term schema (YAML)

```yaml
- id: res-shred                 # kebab-case, unique; also the anchor (#/glossary/res-shred)
  category: formula             # a leaf from categories.yaml
  level: 2                      # optional: 1 Basics, 2 Intermediate, 3 Theorycraft (default: the category's)
  parent: enemy-res             # optional: makes this a child entry (shown under the parent)
  enemies: [fatuicryocicinmage] # optional: enemy-gallery keys this entry belongs to (checked against enemyGallery.json)
  tags: [Shield]                # optional: enemy-gallery ability labels (en) this entry explains; each label has exactly one entry
  name: { en: RES shred, ru: Снижение сопротивления }
  official: [en, ru]            # optional: which names are the game's own wording (checked against game text)
  aka: { en: [...], ru: [...] } # synonyms, slang, abbreviations; used by search and UI highlighting
  short: { en: ..., ru: ... }   # one or two sentences: tooltip text
  body: { en: |, ru: | }        # article; Markdown, may link [[id]] or [[id|shown text]]
  formula:                      # optional
    tex: ...                    # KaTeX; or { en: ..., ru: ... } when the Russian page needs its own words
    where: { en: ..., ru: ... } # where it sits in the damage formula
  example:                      # optional worked example, computed by build.py
    calc: resMult               # a key of CALCS in build.py
    title: { en: ..., ru: ... }
    inputs: { res: 0.1, shred: 0.4 }
    steps: { en: ['{res:pct} → {resMult:x}'], ru: [...] }
  facts:                        # optional trivia, each with its own source
    - { en: ..., ru: ..., source: wiki-frozen }
  see: [ids]                    # related terms
  sources: [source ids]         # or 'wiki:Page Name' for a single wiki page (quote it)
  ui: { i18n: [keys], strings: [...], stat: [...] }  # optional: where the term appears in the site UI
  status: verified              # verified (default) | partial | unverified
  note: ...                     # optional, EN: what is not verified or still planned
```

Placeholders in `steps` are `{key}` or `{key:spec}`, where key is an input or a result of the calc. Specs: `pct` (0.0331 → 3.31%), `pct1` (one decimal), `int` (thousands separators), `f1`..`f4` (fixed decimals), `x` (×1.616). Russian output uses a decimal comma and a narrow no-break space for thousands.

## JSON output

```
{ note, schema: 2, checked, levels: {1|2|3: {en, ru}}, categories: [{id, name, parent?, level?}],
  sources: {id: {kind, title, url}}, startHere: [ids],
  enemyIndex: { abilities: {label: id}, shield: id, res: {default, negative, high, highFrom, immune, states}, byEnemy: {key: [ids]} },
  terms: [...] }
```

Computed on each term: `children` (ids whose `parent` is this term), `see` (the parent is always first for a child), and `seeFrom` (entries that list this one in their "see also" but are not listed back), so "See also" works in both directions.

Each term is the YAML entry with `example` extended by `live` (YAML `live: false` turns it off; true means the site can recompute it from the current team), `result` (the computed values) and the filled `steps`. Steps are plain strings; the site can show them as is, or call the same calculation with the current team's numbers (`calc` + `inputs` say which numbers it needs).

## Rules followed

- Only released content. Every number is checked against at least two of: KQM TCL / KQM Standards, gcsim source, the Genshin Impact wiki, game text (Project Amber), this site's own engine.
- Russian names marked `official` come from game text (Project Amber, and the wiki's Other Languages tables). Community slang goes in `aka`, never in `name`.
- `status: partial` plus a `note` when something is not fully verified.

## UI note (for the page and the enemy gallery)

**Glossary page.**
- Left sidebar: the category tree, groups as headings and leaf categories under them, with a term count each. Inside a leaf, top-level terms in order, with child terms indented under their parent (collapsed by default when there are more than three).
- A level filter above the list: three toggles, Basics / Intermediate / Theorycraft (all on by default; remember the choice locally). Show the level as a small mark next to each term name.
- A "Start here" card at the top when nothing is selected: `startHere` in order, numbered, each with its `short` text. It is the path for a newcomer, from elements to KQMS.
- Article: name, official mark, aka, short; then body, formula, worked example, facts; then **See also** (`see` + `seeFrom`) and, for a parent, a **More specific** block with its `children`. For a child, a breadcrumb to its parent. For an enemy-mechanics entry, a strip of the enemies it belongs to (`enemies`, linking to their gallery cards).
- Search should look in name, aka and short in both languages.

**Enemy gallery.**
- Ability chip with label L → `enemyIndex.abilities[L]`. Every label used in enemyGallery.json has an entry (the build fails otherwise).
- Shield chip → the enemy's own entry from `byEnemy[key]` whose parent is `enemy-shields` or `ward-types`, else `enemyIndex.shield`.
- RES tile with value v for element e → `res.immune` if the enemy is immune to e; `res.negative` if v < 0; `res.high` if v ≥ `res.highFrom`; else `res.default`. The state switcher (when there are several states) links `res.states`.
- On the card, a "Mechanics" list of `byEnemy[key]` (title + short), since those entries are written for that enemy.
- Open entries in a popover with the short text and a link to the full article, so the card stays in place.
