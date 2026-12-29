# Bomb Brawl: BombSquad physics port

Bomb Brawl's movement, punches, throws, blasts and bombs now follow BombSquad's own physics, worked out from the
open-source Ballistica engine (https://github.com/efroemling/ballistica, MIT License, read at commit
`f5135cbc0bec9e562b4a0dc4686baee987738447`). Only the physics, mechanics and tuning were ported. No BombSquad art,
models, textures, sounds, music or character names were copied.

All of it lives in `src/bomb/sim.js`, mostly in `X.P` and `X.BOMBS`. Source references below are paths in the
Ballistica repository at that commit, with line numbers.

## How the numbers were converted

Ballistica runs its own rigid-body sim (ODE) with a spaz built from a head, torso and pelvis riding an invisible
roller ball. Bomb Brawl has a capsule runner and a three-ball ragdoll. Copying constants straight across would not
behave the same, so each mechanic was reduced to what it produces (a speed, a push, a damage number), and that was
carried over.

- **Size.** A spaz stands about 1.2 Ballistica units tall (the head's centre is 0.93 above the ball's bottom, plus
  its 0.23 radius). A fighter here is 1.5 m, so every length, speed and acceleration is multiplied by
  `X.UNIT = 1.25`. Times are unchanged, so jumps and blasts take as long as they do in BombSquad.
- **Gravity.** Ballistica uses 20 units/s² (`dynamics/dynamics.cc:1204`), so 25 m/s² here.
- **Step rate.** Ballistica steps every 8 ms (`scene_v1.h:566`). Its per-step smoothing factors (run gas, steering,
  speed gearing, punch momentum, dizziness) run here as two half steps per 1/60 s frame, each raised to the power
  `Q = (1/120)/0.008`, so their time constants match.
- **Mass.** `RigidBody::SetDimensions` multiplies every density by 5 (`dynamics/rigid_body.cc:747`). With the
  bg-limbs tuning that gives head 0.4598, torso 0.6116, pelvis 0.330 and roller ball 0.0707: 1.4725 in all
  (`node/spaz_physics_tuning.h`, `kSpazPhysicsTuningBgLimbs`).
- **Impulses** are ODE forces applied for one 8 ms step, so a force F on mass m changes speed by F × 0.008 / m.
- **Health.** BombSquad has 1000 hit points and `damage = 0.22 × impulse damage` (`actor/spaz.py:893`). Bomb Brawl
  keeps health as a percentage, so damage here is `0.022 × impulse damage` (`X.P.hpScale`).

## Movement

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Gravity | 18 m/s² | 25 m/s² (20 units) | `dynamics.cc:1204` |
| Walk speed | 2.6 m/s | 2.88 m/s: the roller ball's 7.68 rad/s × 0.3 radius | `spaz_physics_tuning.h` walk_speed, `spaz_node.cc:3247` |
| Run | flat 5.4 m/s, reached at once | builds up: 3.3 m/s after 0.25 s, 5.2 after 1 s, 6.6 after 2 s, 7.9 after 5 s, settling at 8.06 m/s | run_speed_add 15 rad/s, gear_up_speed 7, speed_smoothing 0.985 up and 0.94 down (`spaz_node.cc:3232-3248`). The run bonus scales with the smoothed speed, which feeds back on itself and settles at 6.45 units/s |
| Uphill and downhill | none | going downhill speeds you up, uphill slows you (0.1 and 0.2 per unit/s of vertical speed) | downhill_boost, uphill_slow (`spaz_node.cc:3212-3224`) |
| What starts a run | holding run or any button, or moving for 0.65 s | holding run or any action button only, as on a BombSquad pad. Walking never turns into a run | `running_` (`spaz_node.cc:2092`) |
| Run gas | none | rises with a 0.95 smoothing per step, falls 0.02 per step when not running, 0.05 when carrying or airborne | `spaz_node.cc:2097-2111` |
| Running while carrying | slower run (0.55 to 0.8 of speed) | nobody runs while carrying anything; a carried load doesn't slow the walk | `running_` needs `!holding_something_`; gas drains while holding |
| Running after a throw | blocked while busy | no run for 200 ms after a throw | `spaz_node.cc:2094` |
| Steering at a run | instant | the run direction is smoothed by 0.975 × (0.9 + 0.1 × gas) per step, less below 2 units/s, and any part of the stick more than 90° off the current direction is cut back. A 90° turn at full run takes about 0.6 s | `spaz_node.cc:2113-2163` |
| Skidding | none | letting go of the stick mid-run keeps the run direction while the gas drains: about 0.8 m to stop from a full run | same code; `running_` needs the stick held |
| Traction | 34 m/s² | 30 m/s²: friction 1.2 on the ball at 20 units/s² of gravity | `dynamics.cc:1117` (friction = 1.2 × √(1 × 1)), roller contact keeps full friction (`spaz_node.cc:5883`) |
| Air control | 9 m/s² | none: the ball can't push on air | the roller motor only acts through ground contact |
| Turning speed | 15 rad/s | 25 rad/s, the spin the punch code counts up to | `spaz_node.cc:2204` (`min(25, abs_a_vel)`) |
| Jump | 6.7 m/s (1.25 m, 0.74 s in the air) | 6.8 m/s: 0.87 m high, 0.52 s in the air | see "The jump" below |
| Jump while carrying | 0.85 for heavy things | 0.77 with a bomb, 0.68 a mine, 0.6 the crate, 0.55 a person | the same spring model with the held mass added |
| Jump timing | 0.12 s early press still jumps | 0.056 s: the 7-step push only works while the ball touches something | jump_steps 7 (`spaz_node.cc:1224`) |
| Landing damage | slam over 13 m/s hurt | none for landing on your feet. Only the head knocked into something hurts (see "Impacts") | jolt damage counts only head contacts (`spaz_node.cc:2440-2462`) |
| Getting up | when the daze is over and the body is slow | as soon as the knockout is over and something is underfoot, still sliding | balance returns as soon as `knockout_` is 0 (`spaz_node.cc:2768`) |
| Dizzy | none | spinning faster than 10 rad/s (smoothed by 0.92 per step) for about 1 s knocks you over for 1.6 s | `spaz_node.cc:2752-2765` |

### The jump

A BombSquad jump pushes the roller ball's spring rest point 0.3 down for 7 steps, with the spring at 0.4 of its 1500
stiffness and 0.2 of its 6 damping (`spaz_physics_tuning.h`, jump_*). That has no closed form, so
it was run as a one-dimensional model: a 1.40 body on that spring over the 0.07 ball, on a stiff floor, at 8 ms
steps. It lifts the body 0.74 units, taking off at about 5.44 units/s, which is 6.8 m/s here. Adding a held bomb,
mine, crate or person to the body mass gives the carrying factors above. This is the one movement value that is a
model of Ballistica rather than its formula, so treat it as within about 15%.

## Punches

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Cooldown | 0.48 s, 0.41 s with gloves | 0.4 s, 0.3 s with gloves | `spaz.py:25`, `spazfactory.py:249-251` |
| Hit window | 0.04 to 0.2 s after the press | 0.08 to 0.28 s (the fist appears at 80 ms; a punch lasts 35 steps) | `spaz_node.cc:369`, `spaz_node.cc:3308` |
| Power over time | none | swings from 0.7 up to 1 at 100 ms and back to 0.7 at 200 ms; a fist that lands after 200 ms has no power | `spaz_node.cc:2229-2241` |
| Power scale | none | 1.2, 1.4 with gloves | `spaz.py:24`, `spazfactory.py:253-255` |
| Damage | 3 + 1.95 × speed^1.12 + spin and charge bonuses, at most 22 (×2.1 gloves) | `0.022 × 5 × (power × spin momentum × power × 110 + moving momentum × power × 40)` | `spaz.py:1240-1260`, `rigid_body.cc:835-884` (`total_mag = mag + v × v_mag`), head or torso ×5 (`spaz_node.cc:1801-1833`) |
| Spin momentum | wind-up from yaw changes | two-stage filter of the turning speed: +0.0004 × spin, ×0.965, then ×0.92, dropping fast below 5 rad/s | `spaz_node.cc:2204-2217` |
| Moving momentum | closing speed | two-stage filter of the body's speed: +0.004 × speed, ×0.95, then ×0.96, dropping below 5 units/s | `spaz_node.cc:2219-2228` |
| Knockback | up to 6.8 m/s | the same impulse × 1.8 for one step, doubled upward, on the head or torso (whichever the fist is nearer) | `rigid_body.cc:862-884` |
| Knockdown | 18% or more | when 5 × impulse × 0.02 − 24 is positive: hits over about 26% | `spaz_node.cc:1846-1856` |
| Recoil on the puncher | slow jabs rebound up to 1.1 m/s | a fixed 400 for one step on the first body hit: 2.7 m/s back, then the feet grip | `spaz.py:1277-1291` |
| Punching while carrying | dropped the load | throws it, like every button | `SetPunchPressed` and `SetPickupPressed` call `Throw` (`spaz_node.cc:1173`, `1089`) |
| Punching bombs | 4 m/s plus speed | the same impulse on the bomb's 0.5655 mass, so a run sends it flying and a still jab barely nudges it | bombs take the punch through `_handle_hit` (`bomb.py:1129-1145`) |

**One deliberate change from Ballistica:** a punch never counts for less than an impulse of 22.7 before the power
scale (`X.P.jab`), so a jab from a standstill chips about 3% (a little more with gloves) and gives a small push. In
Ballistica's current physics a dead-still jab does almost nothing (see the last section). Moving and spinning
punches are well above that floor, so they're unchanged.

What that gives, measured in the sim: a dead-still jab does about 3%, a walking jab about 10%, a full running punch
about 48% and knocks down, and gloves add about 17% to that. Spinning while you punch adds the spin term on top,
which is how BombSquad's spin punches reach a kill.

## Throws

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Push | 6.2 m/s (5 heavy) plus run and lean bonuses | a 50 ms push: 50 sideways and 80 up toward the stick, or 60 ahead and 60 up with no direction held | `spaz_node.cc:3430-3505` |
| Power | lean and grip factors | 0.8 × (0.6 + 0.4 × stick), then (power − 0.1) × 1.15 | `spaz_node.cc:1636-1646`, `3437-3445` |
| Just picked up | 0.6 + 0.4 × grip | × (0.4 + 0.6 × time held / 0.5 s), also for a bomb you just pulled out | `spaz_node.cc:1644` |
| Masses | none | bomb 0.5655, mine 0.882, crate 1.2005, person 1.4725 | `prop_node.cc:316-324` with the ×5 density |
| Direction | your facing | the stick's direction | `throw_lr_`, `throw_ud_` |
| Thrower | no kick | pushed back by a quarter of the throw | `kick_back = -0.25` (`spaz_node.cc:3487`) |
| Backward lob | none | throw with punch or grab while still holding the bomb button, and it goes gently backward | `spaz_node.cc:3489-3498` |
| Airborne throws | +2.8 m/s up | no extra: the bomb keeps the thrower's own speed | none in Ballistica |

A bomb thrown with the stick held now leaves at 4.5 m/s forward and 7.1 m/s up, lands about 4 m away and rolls on.
Flags, pucks and footballs keep Bomb Brawl's own throw.

## Blasts

BombSquad's blast is a sphere 0.1 below the bomb that, for one step, pushes each body away from its centre with
`mag × (1 − distance / radius) × mass` (`bomb.py:360-372`, `rigid_body.cc:886-941`). Sideways push is halved and
upward push doubled. Damage adds up the same falloff times mass over head, torso and pelvis, with the head counted
five times (`spaz_node.cc:1755-1772`). Nothing blocks a blast.

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Falloff | linear outside 0.6 m, 30% behind walls | linear from the centre for each body, through walls | `rigid_body.cc:899-913` |
| Push | type's push × √falloff, with a lift curve | mag × falloff × 0.008 per body, ×0.5 sideways, ×2 upward | `rigid_body.cc:908-934` |
| Damage | type's damage × falloff^1.3 | 0.022 × mag × Σ falloff × mass, head ×5 | above |
| Knockdown | over 30% falloff | the same 0.02 × damage − 24 rule as punches, at most 1.04 s | `spaz_node.cc:1846-1856` |
| Other bombs | went off the same step | go off 0.1 to 0.2 s later, and are pushed | `bomb.py:1125-1128` |
| Pucks | 0.1 lift | pushed three times as hard, sideways only | `rigid_body.cc:824-833` |

| Bomb | Radius before | Radius now | Magnitude | From Ballistica |
| --- | --- | --- | --- | --- |
| Normal | 2.9 m | 2.5 m (2.0) | 2000 | `spaz.py:200`, `bomb.py:677` |
| Sticky | 2.9 m | 2.5 m (2.0) | 2000 | same |
| Ice | 3.4 m | 3.0 m (2.0 × 1.2) | 1000, then freezes for 5 s | `bomb.py:757-758`, `678-679`, `_messages.py:185` |
| Impact | 2.1 m | 1.75 m (2.0 × 0.7) | 2000 | `bomb.py:759-760` |
| Mine | 2.1 m | 1.75 m (2.0 × 0.7) | 5000 (× 2.5) | `bomb.py:761-762`, `680-681` |
| TNT | 4.4 m | 3.625 m (2.0 × 1.45) | 4000 (× 2) | `bomb.py:763-764`, `682-683` |
| Curse | 3.2 m | 3.75 m (3.0) | 2000, a normal blast | `spaz.py:1409-1413` |

Measured: a normal bomb at your feet does about 87% and throws you nearly 4 m up; one in the belly kills (113%);
a sticky stuck on you kills; one a step away does about 77%.

## Bombs

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Size | 0.24 m ball, 0.38 m crate | 0.375 m ball (0.3), 0.4375 m crate (half of 0.7). The models in `view.js` are scaled to match | `prop_node.cc:316-324` |
| Bounce | 0.32 | about 0.17 for a ball, 0.05 for the crate and mine | soft contact at 5000 stiffness and 10 damping (`prop_node.cc:755-763`), run through ODE's implicit spring at 8 ms |
| Rolling | 1.7 m/s² of drag on the floor | a real rolling ball: floor friction 0.131 spins it up until it rolls, then only the 0.02 spin damping slows it (about 15% a second). Thrown bombs roll on, and roll down slopes | friction 1.2 × √(0.3 × 1) × 0.2 (`bomb.py:213-214`, `prop_node.cc:762`), `prop_node.cc:572-584` |
| Crate and mine on the floor | 9 and 14 m/s² of drag | sliding friction 0.46 and 0.66 | `prop_node.cc:716`, `prop_node.cc:738-748` |
| Top speed | none | 25 m/s (20) | `prop_node.h:112` |
| Impact bomb | touchy 0.2 s after release, again after every drop | touchy 0.2 s after it is made, held or not | `bomb.py:243-255`, `866-869` |
| Mine | armed 1.1 s after release | arms (and says so) 1.25 s after release, can go off 0.25 s later | `bomb.py:979-983`, `1066-1072` |
| Sticky | could stick to its thrower after 0.35 s | after 0.25 s | `bomb.py:990-992` |
| Passing through people | after 0.12 s | after 0.1 s | `bomb.py:193-203` |
| TNT | went off from hard knocks and drops | only goes off in a blast | TNT gets no impact material (`bomb.py:790-803`) |
| TNT respawn | 25 s | 20 s | `bomb.py:1186` |

## Damage rules

| What | Before | Now | From Ballistica |
| --- | --- | --- | --- |
| Shield | soaked 65%, let through 35% of the push | soaks the whole hit, push and all. Only what breaks it by more than 50% gets through, with that share of the push | `spaz.py:894-984`, spillover 500 (`spazfactory.py:257-258`) |
| Frozen | shattered from any hit of 9% | shatters from a hit over 20% or one that kills, or when its head is knocked at over 2.5 m/s (10 m/s in the first second, so falling over is safe) | `spaz.py:1148`, `spaz_node.cc:2464-2476` |
| Curse | went off 0.1 s after a wound | 0.05 s | `spaz.py:1131-1141` |
| Dropping what you carry | hits of 5% or more | any real damage | `spaz.py:1126-1129` |
| Impacts | rag slam over 10 m/s, up to 35% | the head's jolt: 5% per unit of summed speed change over 3 units/s per step, and a knockout of 3.5 steps per unit. Not within 0.3 s of a blast or punch or 0.5 s of a pick-up | `spaz_node.cc:2440-2462`, `spaz.py:1472-1484` |
| Dying from a bump | possible | an impact that would kill leaves 1%, unless it is more than 20% over | `spaz.py:1117-1124` |
| Fallen bodies | slowed hard by every contact | lie on a braked ball (friction 1.2) with the rest sliding at a tenth of that | `spaz_node.cc:3266-3287`, body_friction_scale 0.1 |
| Body speed cap | 15 m/s | 21.7 m/s (√300) | `spaz_node.cc:2372` |
| Powerup drops | every 9 s | every 8 s | `powerupbox.py:17` |

The jolt is per 8 ms step, and Ballistica's soft contacts spread a knock over about three steps. A one-dimensional
model of the head (0.46 on a 6000 stiffness contact) gives the summed jolt for each impact speed, which is the
`JOLT` table in `sim.js`. Falling over doesn't hurt; landing on your head from a big blast does.

## What stayed Bomb Brawl's own

- The capsule runner, the three-ball ragdoll and its rebound, and arena collisions.
- Frozen fighters topple and slide, as asked for earlier (BombSquad's frozen body brakes its ball).
- Throws of flags, pucks and footballs, and punches on flags and footballs (punches on pucks follow BombSquad's
  hockey, below).
- Ice floors keep their own traction, except on the hockey rink (below).
- Bodies bowling each other over, teammate damage (35%), foes' 65%, the 2 to 6 boxes per drop, grabs, escapes and
  the curse's contact rule.

## What doesn't match exactly

- The jump height and the jolt table come from simple models of Ballistica's springs, not its formulas.
- The fist's direction is the facing swept by the spin, where Ballistica uses the fist's real path.
- BombSquad applies forces at slightly random points on each body, which adds tumble; this port doesn't.
- The hockey rink's puck keeps Bomb Brawl's size and pick-ups (see "Follow-up: hockey").
- Ballistica's 'standing still' punch does almost nothing because its current physics (bg limbs) moves the arm
  only visually. The older main-sim-limb physics gave a slightly harder jab through the arm's recoil. Bomb Brawl
  adds a floor so a standing jab chips about 3% instead (`X.P.jab`).

## Verification

- `npm test` passes, including `node tests/bomb.js`: the physics rules and bot matches of every game on all 12
  arenas, which also checks that every route is still walkable and jumpable with the new jump.
- `node tests/bomb-mode.js` passes (snapshot sizes stay under the limit), and `node tests/ahead.js` passes with the
  new runner state kept for client prediction.
- `node tests/client.js <path to three r128>` passes for every mode.
- Tests in `tests/bomb.js` that encoded the old tuning now check BombSquad's: the run building up, carrying walks,
  punch damage by momentum (with the standing-jab floor), the blast sum, delayed chains, the shield soaking the push, and the rest.
- Nobody has played it yet. Feel, especially the slow run build-up and the lack of air control, needs a real match.

## Follow-up: hockey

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

## License

Parts of `src/bomb/sim.js` are adapted from Ballistica, under the MIT License:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
> documentation files (the "Software"), to deal in the Software without restriction, including without limitation
> the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
> to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of
> the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
> THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
> CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
> IN THE SOFTWARE.
