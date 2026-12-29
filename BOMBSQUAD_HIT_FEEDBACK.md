# Bomb Brawl: BombSquad hit feedback

A follow-up to the BombSquad physics port; see `BOMBSQUAD_PHYSICS.md` for units, conversions and the MIT notice for code adapted from Ballistica.

What players see and hear when a hit lands now follows BombSquad's rules too. Ballistica paths are under
`src/assets/ba_data/python/` (Python) and `src/ballistica/` (C++).

| Rule | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Damage numbers | "N%" over the victim for every hurt (blasts, falls, punches), coloured by size | "-N%" in red at the fist, only for a punch that took 35% or more; blasts, falls and other damage show no number, because BombSquad shows none for them | `bascenev1lib/actor/spaz.py:1019-1027` (only call of `show_damage_count`), colour `bascenev1/_gameutils.py:192` |
| Punch sounds | `bb_punch` (a random weak or normal clip) under 13% damage, `bb_heavy` (a random strong or gloves clip) above, at a volume that followed the hit | three tiers by what the victim took: under 10% `bb_jab`, 10% to 50% `bb_punch`, 50% or more `bb_heavy` (either strong clip), all at full volume. Same clips as before, now split into their own cues | `spaz.py:1036-1043`, clips `spazfactory.py:116-122` |
| Boxing gloves | no difference | every landed gloved punch also plays `bb_gloves` (the clip that was mixed into `bb_heavy`) | `spaz.py:1029-1035`, `hit_subtype` set at `spaz.py:1264-1268` |
| Punch flash | ray burst only over 13% damage, 0.18 s, size 0.75 + strength (capped at 32% damage) | on every punch that does damage, 0.06 s, size 0.84 × (1 + 0.03 × damage %), warm (1, 0.8, 0.4) | `spaz.py:1072-1100` (`hurtiness = damage × 0.003`, size `0.17 + 0.17 × hurtiness`) |
| Punch chips | 3 + 10 × strength chips | min(10, 1 + damage % × 0.025) chips and min(30, 1 + damage % × 0.4) light droplets thrown upward | `spaz.py:1046-1070` |
| A shield that takes the whole punch | punch thud and burst | only the shield's own sound and sparks; no punch sound, flash or number | `spaz.py:984` returns before the punch feedback |
| Camera shake from blasts | 0.42 for a bomb, 0.75 for TNT and mines, the larger of overlapping shakes | BombSquad's spring: each blast adds 0.12 × intensity (1 for every bomb, mines included, 5 for TNT) to an amount that fades 3% a millisecond and kicks a damped spring, so TNT moves the view 5 times as far, every shake lasts about as long, and shakes add up. A bomb moves the view about as far as before; reduced motion still cuts it to 30% | `bascenev1lib/actor/bomb.py:648`, `base/graphics/support/game_camera.cc:161` and `686-731` |
| Other camera shakes | your own hurt (0.3), punches (0.13 × strength), body slams (0.09 × strength), your own knockout (0.7) | none: only blasts shake the camera in BombSquad | `bomb.py:648` is the only `camerashake` call in Ballistica's game scripts |
| Blast light | the same for every bomb | as wide as the blast (so impact bombs and mines 0.7 of a bomb's, ice 1.2), TNT 1.4 times wider and 3 times longer | `bomb.py:578-624` |
| Scorch under a blast | the same for every bomb | half the blast wide, so it scales with the bomb, 1.15 times that for TNT | `bomb.py:591-594`, `626-639` |

How it's carried: a punch that lands on a fighter now sends what the fighter took in its `punch` event, as
1 + damage %, negative when gloves threw it (`X.punchValue` and `X.punchHit` in `sim.js`). Values under 1 are still
the older strength of a punch on a bomb or object, or a held fighter's escape, so those sound as before. The
snapshot format is unchanged.

Not matched: BombSquad's scorch stays for 13 s and fades from 3 s (`bomb.py:638`); Bomb Brawl's darkening under a
blast still fades over 1.8 s, beside the longer scorch mark that the shared effects already leave. The damage
number rises and fades over Bomb Brawl's usual 1.05 s rather than drifting along the punch direction for 1 s
(`_gameutils.py:176-230`). The hurt voices, knockout pop and KO sound are unchanged: BombSquad plays a hurt sound on
every hit (`spaz.py:1013`) and a death sound, which Bomb Brawl already does.
