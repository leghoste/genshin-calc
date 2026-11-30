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
| `categories.yaml` | Category ids and their EN/RU names, in display order. |
| `sources.yaml` | Every cited source: `id: { kind, title, url }`. `kind` is tcl, wiki, game, gcsim, go, kqm or site. |
| `terms/NN-*.yaml` | Terms, one file per category. File order is display order. |
| `build.py` | Validates, computes worked examples, writes the JSON. |

## Term schema (YAML)

```yaml
- id: res-shred                 # kebab-case, unique; also the anchor (#/glossary/res-shred)
  category: formula             # from categories.yaml
  name: { en: RES shred, ru: Снижение сопротивления }
  official: [en, ru]            # optional: which names are the game's own wording (checked against game text)
  aka: { en: [...], ru: [...] } # synonyms, slang, abbreviations; used by search and UI highlighting
  short: { en: ..., ru: ... }   # one or two sentences: tooltip text
  body: { en: |, ru: | }        # article; Markdown, may link [[id]] or [[id|shown text]]
  formula:                      # optional
    tex: ...                    # KaTeX
    where: { en: ..., ru: ... } # where it sits in the damage formula
  example:                      # optional worked example, computed by build.py
    calc: resMult               # a key of CALCS in build.py
    title: { en: ..., ru: ... }
    inputs: { res: 0.1, shred: 0.4 }
    steps: { en: ['{res:pct} → {resMult:x}'], ru: [...] }
  facts:                        # optional trivia, each with its own source
    - { en: ..., ru: ..., source: wiki-frozen }
  see: [ids]                    # related terms
  sources: [source ids]
  ui: { i18n: [keys], strings: [...], stat: [...] }  # optional: where the term appears in the site UI
  status: verified              # verified (default) | partial | unverified
  note: ...                     # optional, EN: what is not verified or still planned
```

Placeholders in `steps` are `{key}` or `{key:spec}`, where key is an input or a result of the calc. Specs: `pct` (0.0331 → 3.31%), `pct1` (one decimal), `int` (thousands separators), `f1`..`f4` (fixed decimals), `x` (×1.616). Russian output uses a decimal comma and a narrow no-break space for thousands.

## JSON output

```
{ note, schema: 1, checked: 'YYYY-MM-DD', categories: [{id, name}], sources: {id: {kind, title, url}}, terms: [...] }
```

Each term is the YAML entry with `example` extended by `live` (YAML `live: false` turns it off; true means the site can recompute it from the current team), `result` (the computed values) and the filled `steps`. Steps are plain strings; the site can show them as is, or call the same calculation with the current team's numbers (`calc` + `inputs` say which numbers it needs).

## Rules followed

- Only released content. Every number is checked against at least two of: KQM TCL / KQM Standards, gcsim source, the Genshin Impact wiki, game text (Project Amber), this site's own engine.
- Russian names marked `official` come from game text (Project Amber, and the wiki's Other Languages tables). Community slang goes in `aka`, never in `name`.
- `status: partial` plus a `note` when something is not fully verified.
