# Bomb Brawl: BombSquad hockey

A follow-up to the BombSquad physics port; see `BOMBSQUAD_PHYSICS.md` for units, conversions and the MIT notice for code adapted from Ballistica.

BombSquad turns every spaz on a hockey map into a skater (`hockey` comes from `map.is_hockey`, `actor/spaz.py:112`,
set for the hockey stadium in `maps.py:142`), whatever game is played there. Bomb Brawl's rink, `bbrink`, is that
map here: its arena has `hockey: true`, so hockey, deathmatch and king of the hill on it all skate. No other arena
changes, and other ice (Frostbite Lagoon) keeps running at 7 m/s².

A skater's roller ball is spun by a motor to `0.17 × 128 × stick` rad/s with a max torque of 30
(`spaz_node.cc:3146-3155`), which on the 0.3 ball is 6.53 units/s. The torque could push 100 / 1.4725 = 68
units/s², far more than the ice lets it: the ice's friction 0.01 (`maps.py:83`) meets the ball's 1 as
`1.2 × √(1 × 0.01) = 0.12` (`dynamics.cc:1117`), which at 20 units/s² of gravity grips at 2.4 units/s². With the
stick let go the motor holds the ball still, so the same grip stops you. Nobody runs on a hockey map
(`spaz_node.cc:2093`).

The puck is a 0.7 radius, 0.48 thick cylinder at density 0.14 (`prop_node.cc:356`), five times that in the mass
(`rigid_body.cc:747`, `799`): 0.517. Its friction 0.5 (`game/hockey.py:182`) on the ice is `1.2 × √(0.5 × 0.01)`,
and props take a fifth of their contact friction (`prop_node.cc:762`), so it slides with 0.017. A punch is the same
impulse as on a person, `power × spin momentum × power × 110 + moving momentum × power × 40`, except that the moving
term counts 0.06 times and the push is flat (`rigid_body.cc:824-833`); Bomb Brawl's standing-jab floor (`X.P.jab`)
still applies. So skating into the puck and spin punches move it, and a straight punch only nudges it. Punching
anything on a hockey map kicks you back half as hard (`actor/spaz.py:1277-1279`), and the puck counts as the first
thing hit, as it does there.

Measured on the rink (`X.P.skate`, `X.P.skateGrip`, `X.P.skateKick`, `X.PUCK` in `sim.js`):

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Running on the rink | as anywhere: walk 2.88 m/s, run builds to 7.95 m/s (95% after 3.75 s) | nobody runs: one skating speed, 8.16 m/s (6.53 units/s) at full stick | `spaz_node.cc:2093`, `3146-3155` |
| Push on the ice | 7 m/s² | 3.0 m/s²: 3.0 m/s after 1 s, top speed after 2.7 s | ice friction `maps.py:83`, `dynamics.cc:1117` |
| Stopping | 0.57 m from a walk, 4.45 m in 1.13 s from a run | 11.0 m in 2.72 s from top speed: long glides | the motor holds the ball still (`spaz_node.cc:3146-3155`) |
| Punch kick-back | 2.72 m/s | 1.36 m/s, also off the puck | `actor/spaz.py:1277-1279` |
| Puck mass | none (a fixed shove) | 0.517 | `prop_node.cc:356`, `rigid_body.cc:747`, `799` |
| Standing punch on the puck | 5.59 m/s, slightly up | 0.92 m/s (the jab floor), flat | `rigid_body.cc:824-833` |
| Running punch on the puck | 17 m/s (the old cap) at 6.1 m/s | 0.92 m/s at 6.5 m/s: the speed term × 0.06 is under the floor | same |
| Spin punch on the puck (25 rad/s) | 5.90 m/s | 16.5 m/s | same, the spin term isn't scaled |
| Puck sliding on ice | 0.45 m/s² | 0.42 m/s² (friction 0.017) | `game/hockey.py:182`, `maps.py:83`, `prop_node.cc:762` |
| Puck on a plain floor | 2.5 m/s² | 4.24 m/s² (friction 0.17) | same, with the floor's 1 |
| Puck off the boards | gives back 0.55 | about 0.17, as for a bomb | the 5000 stiffness, 10 damping contact (`prop_node.cc:755-763`) |
| Puck top speed | 17 m/s, sideways only | 25 m/s (20) | `prop_node.h:112` |
| Blasts on the puck | 3×, sideways | unchanged | `rigid_body.cc:829-831` |

Not matched:

- BombSquad's puck is 1.75 m across (0.7 radius). Bomb Brawl's stays 0.8 m, because the rink, its nets and the
  model are sized for it.
- In BombSquad nobody can pick up the puck (`game/hockey.py:184-187`). Bomb Brawl's hockey keeps grabbing and
  throwing it, and its own puck-against-body bounce, so the game's rules and bots stay as they were.
- The skaters' lean (`spaz_node.cc:2918-2930`) and the puck's tumble aren't ported.
- BombSquad also skates on its frozen lake map (`maps.py:1120`); Frostbite Lagoon doesn't, so its race and other
  games keep their footing.
