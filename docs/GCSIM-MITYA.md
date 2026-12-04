# Mitya in our gcsim build

Upstream gcsim (pinned at cc50429) has no Mitya. Since 0.13.5 the site's gcsim is built with
`tools/gcsim-patches/0001-mitya.patch` (applied by `tools/build-gcsim.sh`; AGPLv3, so the patch is published here).
The character lives in `internal/characters/mitya` of the patched tree. It is not sent upstream.

## What comes from where

| Part | Source | Error |
|---|---|---|
| Multipliers, base stats, ascension | game tables (our `data/characters/Mitya.json`, GO + Yatta) | exact |
| Gauge, ICD, poise | Fandom attack data tables (datamined): N1–N3 1U NA ICD; CA 1U no ICD; Gradient Detonation 1U CA ICD; its Stellar-Conduct hits 0U; tap/hold Skill 1U no ICD; Steady State core 1U Skill ICD; core detonation 0U; Burst 2U | exact if the table is |
| Gradient Detonation timing | video FlKEdW6HCJo (60 fps, HUD), two holds of 4 Beacons: opening hit, first Beacon +37, then +20 each, the last +32 (0/20/40/72 and 0/18/42/72); 46 frames to the next action | ±2 between hits, ±5 press-to-hit |
| Skill tap / hold | same video: tap hit ~19, Swap ~36; hold hit ~32, Swap ~50; hold cooldown starts ~0.7s late (Prydwen: ~18.7s between holds) | ±5 |
| Burst | same video: 91 frames of cutscene, hit 124 frames after the press; next action at 100 (Prydwen: ~1.6s) | ±5 hit, ±10 recovery |
| Normal Attacks, stamina Charged Attack | no clean footage: Yae Miko's frames (another 3-hit catalyst) | unknown |
| Steady State core | a hit every 1.5s, Electro every other hit (Prydwen, IWinToLose's count; matches the standard ICD) | first hit assumed 1.5s in |
| Beacon generation | one every 1.5s for 3s after a Stellar-Conduct reaction, refreshed by another without resetting the count (Prydwen, Mobalytics); A1 Overloaded: for 6s | as stated by guides |
| Energy | 5 Electro particles a Skill (IWinToLose's overlay) | — |

## Mechanics as modelled

- Tap: Steady State core (25s); hold: Overloaded core. A tap within 6s switches the state (every 1.5s), without
  DMG. A new core ends the old one; a Steady State core that ends detonates every Beacon held (one hit, multiplier per
  Beacon).
- Beacons: 4 (C1 5), 6s (A4 10s), all refreshed when one is created. At the limit a Steady State core consumes the new
  one (consumption hit); otherwise the duration is refreshed only.
- Gradient Detonation (Overloaded core, at least one Beacon): fires Beacons until none is left; a Beacon created before
  the last one fires is fired too (Prydwen: 4–5 fired from 4 at C0, 6 from 5 at C1).
- A0: Base Stellar-Conduct DMG +0.028% per EM (max 14%) for the party's Stellar-Conduct hits; Radiance: Stellar-Conduct
  in a Polestar Field. A1: party EM +30 per Beacon (Steady State). A4: CRIT Rate +5% per Beacon created (4 stacks, 15s
  each). C1–C6 as in the game text (C2 RES shred while the core stands and the on-field character is in a Polestar
  Field; C6 Elevation 20%, Steady State ×1.15, 34% refund per fired Beacon).
- Simplification: Beacons do not keep gcsim's Polestar Field up by themselves (the field lasts 6s from the last
  Stellar-Conduct reaction, as gcsim models it for everyone).

## Checks

- This engine against the patched gcsim, hit by hit: Mitya 0.0% (ad hoc Mitya C2 / Odette / Sucrose / Diona C6), and a
  looped Mitya / Odette / Diona / Bennett run with KQM gear within 1% (`gcsimCustom.test.ts`). Both use the same game
  multipliers, so this checks the buff mapping, not the kit.
- Not checked against the game yet: total DPS. The frame errors above move a rotation by a few percent.
