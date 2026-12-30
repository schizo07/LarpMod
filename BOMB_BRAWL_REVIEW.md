# Bomb Brawl gameplay and presentation review

The best first experiment is a two-player fight on Timber Yard. Make the fighters easier to read, give one bot a reason to pick someone up, and let the audience see the consequence of the throw. Then repeat with eight players on Lantern Isles to find out which changes survive a crowd.

## What the current build already does well

- The runtime registers 12 arenas, 15 game types and three playlists. The older handoff's nine-arena count is stale. The simulation already supports six bomb types, nine pickups, turning punches, recoil, thrown bodies, ice slides, shields, curse interactions and chain reactions.
- The art has a coherent handmade identity. The rig has separate joints, eight visual variants, banked turns, landing compression, flinches, a falling scramble and a recovery blend. The stages already have shaped edges, grain, layered scenery, lighting and contact shading. Preserve those investments.
- The bomb already loses wick length, flashes faster, swells, sparks and emits moving fuse audio. Hits have flashes, chip effects, numbers, voices and knockback. A second countdown over every bomb would compete with an already busy layer of names, pickup icons and curse timers.
- The host resolves physics. Remote clients buffer snapshots and predict some local actions. Preserve the distinction between immediate input feedback and confirmed consequences. In particular, never declare a catch, a knockout or a score from prediction.

## Measurements

I ran three seeded free-for-all Deathmatches per lobby size on Timber Yard using the current Match class, all bots, length setting 1, seeds 11, 22 and 33. Each ran at 60 simulation steps per second for up to 60 seconds or until a result. I counted simulation events before clearing them each tick.

| Players | Total seconds | Punch events | Grab events | Blasts | Most blasts in 0.5 s |
|---|---:|---:|---:|---:|---:|
| 2 | 180.00 | 58 | 0 | 26 | 2 |
| 4 | 171.95 | 104 | 2 | 51 | 3 |
| 8 | 134.75 | 188 | 1 | 69 | 5 |

The grab event includes objects. At most three were player pickups. Punch events can include objects and escapes. These counts describe what a spectator gets to see in this sample, not attempt success rates or human play. Log target kind, release, escape, ring-out and self-KO separately on the next pass.

I also ran the existing camera fit against all arena bounds. Estimated vertical projection of an upright 1.8-unit segment at the world origin, using the current perspective and pitch, in viewport pixels:

| Viewport | Smallest | Largest |
|---|---:|---:|
| 1280 × 720 | 49 | 61 |
| 844 × 390 | 29 | 34 |
| 390 × 844 | 18 | 23 |

These are geometric estimates. Actual poses, depth, hats, UI scaling and device resolution vary. At 30 pixels tall a hand movement can convey more than a detailed facial expression. Prioritize pose, contrast and motion at game scale.

## Recommended changes in order

### 1. Fix the first minute of play

**Small effort.** In src/ui.js around lines 34 and 2697, general help promises automatic running while warmup teaches Shift. In src/bomb/sim.js around line 660, movement needs a run or action input to build speed, subject to carry and skating rules. The desktop controls in src/bomb/client.js around line 996 also differ from older project notes.

Use consistent desktop wording throughout. “Move with WASD or arrows. Hold Shift to sprint. F or J punches. Left click, E or K pulls a bomb. Press again to throw. Right click or L grabs.” Keep touch prompts specific to touch. Explain the skating exception on the rink.

Teach one trick per warmup. Start with a soft stationary throw versus a running throw, then a turn into a punch, then grabbing and escaping. Show a brief prompt only when the relevant action is possible. Skip completed tips and never cover the fighter. The existing half-second throw power ramp and backward lob give skilled players more to discover.

**Check** whether a new player can sprint, intentionally throw short and escape a grab without opening a menu. Check keyboard, mouse and touch separately.

### 2. Give the camera a little freedom

**Medium effort.** src/bomb/client.js around lines 971–994 fits every arena corner and keeps that frame for the round. Ballistica's [camera implementation](https://github.com/efroemling/ballistica/blob/main/src/ballistica/base/graphics/support/game_camera.cc) uses bounded areas of interest. Try a conservative version that retains the current fixed screen directions.

- Start from today's fit. Only in Deathmatch and Elimination, gather living fighters, imminent spawns and dangerous moving bombs. Allow a small margin for their predicted movement and labels. Include the edge two fighters are contesting.
- After 0.6 seconds of stable clustering, ease in by at most 15% as a starting experiment. Ease out much faster as players separate. Abort the zoom if any required point would be clipped. Ignore bodies already lost below the arena.
- Keep full framing for sports, racing, split groups and reduced motion. Use the current fit as a fallback and a comparison setting. Recheck fog, tag spacing and sound panning when the focus moves.
- On narrow screens, shorten remote names and collapse low-priority badges before increasing zoom. Always retain the local marker, urgent curse information, objective carrier and opposing team colors.

**Check** a duel near the far lip, a bomb coming from outside the cluster, a simultaneous respawn, a large launch and an eight-way split. No camera rotation, clipping of live threats or zoom oscillation after a KO.

### 3. Make bots show off the physical comedy

**Medium effort.** src/bomb/bots.js around lines 77–106 already handles cooking, aiming and the occasional return of a live bomb. At close range, ordinary bots consider a player grab mainly after the target is ragdolled and after several probability checks. A bot holding a player can release on a random decision. This explains why a player may rarely see a deliberate carry and throw.

- Give one ordinary bot per suitable lobby a preference for grappling. On a clear approach, let it attempt a standing grab following a missed attack. Reuse the simulation's actual reach and facing checks.
- Once carrying someone, choose a safe stance facing an open ledge or another opponent. Give the captive a visible escape window. Throw or disengage promptly if a fuse is near or the carrier is about to walk off. Add a per-victim cooldown.
- Let another bot favor short cooked throws and a third favor crowd bowling. Preserve existing objective priorities. Exclude specialist co-op enemies and avoid stealing teammates' objectives.

**Check** the same seeds plus new seeds on an enclosed fort and an island map. Track successful player grabs per minute, escapes, repeated grabs of one victim, suicides and match duration. A useful first playtest goal is one intentional carry sequence per minute in a four-player brawl without reducing the number of bomb exchanges.

### 4. Make actions readable before and after contact

**Medium effort.** Build on turnRig, drawMen and tumble in src/bomb/client.js. The current working tree already eases visible heading independently of simulation yaw. Test a rapid reversal followed immediately by a punch or throw. If the hands point away from the actual release, align the shoulders and carried prop to the action direction for that frame while the feet finish turning. Keep the hit time unchanged.

- Let a carried fighter kick asymmetrically. Show the carrier taking short, heavy steps and shifting weight away from the load. Use a quick arm recoil on release.
- During the existing pickup power ramp, move the bomb from a close cradle to an extended throwing pose. A stationary and a running throw should read differently in silhouette.
- Let a near miss finish with an overextended shoulder. Reserve the strongest recoil for confirmed contact. Give shield blocks a visible sideways deflection without changing the trajectory.
- Add a small material response under hard stops. Try wool fibers on Quilt Bowl, crumbs on Teatime Table and wood dust on Timber Yard. The icy maps already kick up crystals. Pool and cap these effects.

**Check** silent clips at normal speed. A viewer should distinguish a miss, block, clean hit, escape and throw without reading the feed. Test remote correction at 30 and 60 fps.

### 5. Protect the important sounds and silhouettes in a chain reaction

**Medium effort.** The client already combines shared blast effects in src/effects.js around line 244 with chips, waves, light, scorch, sound and additive shake. Ballistica's [blast actor](https://github.com/efroemling/ballistica/blob/main/src/assets/ba_data/python/bascenev1lib/actor/bomb.py) is useful for studying the timing of different materials. The eight-player sample reached five detonations in half a second.

- Keep every blast origin and immediate impulse readable. For overlapping bursts, reduce secondary smoke, long-lived chips and extra camera travel. Preserve distinct ice and TNT cues. Avoid adding another full-screen flash.
- src/audio.js around line 606 selects the four nearest burning fuses. Compare that with reserving a slot for a carried local bomb and one for the most urgent audible threat. Add hysteresis so two similarly distant bombs do not repeatedly swap slots.
- Keep a nearby fuse, shield break or escape audible over repeated footsteps. Audition stereo, mono phone speakers and muted play. Check voice limits and clipping before increasing any gains.

**Check** an intentional five-bomb chain at a ledge. Players should be able to find themselves, see the landing surface and hear a surviving short fuse. Compare frame times against the same setup with the existing effects.

### 6. Let the round finish on the action

**Small to medium effort.** The current end handling plays a round cue and team call, and the UI presents a result. Add a brief winner pose and a single factual highlight, such as “Mira threw Jo off the bridge.” Use confirmed events and omit the line when attribution is ambiguous. Give draws, co-op survival and sports their own outcomes. Animate the existing rink spectators in small groups after goals.

Keep the existing round schedule. Start with a live pose during the result interval. If a replay is worth adding later, retain a short client-side buffer of displayed poses, play it only after the result and suppress repeated event audio, rewards and inputs. Never slow a single client during live multiplayer.

## Original additions worth trying after the core pass

| Idea | First prototype | Main risk |
|---|---|---|
| Bell Tower | A hanging bell rings when struck by a thrown body. Start with a cosmetic chime and swinging decoration behind the arena. | False implication of a score or collision |
| Parcel Panic | Teams pass a volatile parcel between marked delivery pads. Each successful handoff adds a little time up to a cap. | Stalling, unclear ownership and late joins |
| Crumb Trail | On the dessert arena, heavy landings leave temporary icing dents and dislodge crumbs along the edge. | Cosmetic marks mistaken for new holes |
| Stunt warmup | Three optional targets teach short throws, ricochets and body bowling while the lobby fills. | Delaying players who are ready |

## Review boundaries and verification

This is an analysis of the current working tree, including existing uncommitted turn smoothing and client tests. The [Ballistica repository](https://github.com/efroemling/ballistica) provides implementation references. The supplied [play page](https://playbombsquad.com/play/) identified itself as BombGang and exposed a desktop launcher. I did not compare two live rendered games or audition the audio. Visual and mix suggestions are hypotheses for playtesting.

The all-arena simulation, mode, Bomb Brawl client and audio tests passed using Node and the installed Three package. They cover logic and client execution. Human input feel, remote multiplayer, screen readability, performance and sound balance still need live evaluation. No gameplay files were changed for this review.
