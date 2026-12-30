# LarpMod handoff

LarpMod is a browser 3D multiplayer party game in the style of Garry's Mod gamemodes. It has ten games and 51 maps in rotation, runs on phones and computers, and is plain JavaScript with no build step. [Audio credits](SOUND_CREDITS.md) list the CTX effects, supplied taunts and retained voice clips. No Garry's Mod or Valve assets are included.

The home screen orbits a random map. Each mode rotates through its full map pool during a match.

## Run it

- **On claude.ai:** it opens as a page and multiplayer works through the page's built-in `room` feature.
- **Self-hosted:** install Node.js 22+, run `npm ci`, then run `npm start` in this folder and open http://localhost:8080. Setup for friends, ports and proxies is in `README.txt`.
- **Any static web server with no `server.js`:** it falls back to test mode. Bots work, and tabs in the same browser can join each other through a BroadcastChannel.
- **Opening `index.html` as a file (`file://`):** works for practice. Sounds come from `audio/local-bank.js`, because browsers block `fetch` on `file:` pages.
- **Internet:** three.js r128 loads from cdnjs, and Wobble Royale's physics engine from jsDelivr (unpkg as a backup) when someone picks that mode. Fonts (Barlow, Barlow Condensed, JetBrains Mono) load from Google Fonts.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Markup and all CSS. Screen-printed menu and HUD. The home screen orbits a random daytime or sunset map with the camera offset to fit the menu. Loads the scripts in order: maps, maps2, audio, net, core, effects, ragdoll, modes, snow, the `brawl/` files, ui. |
| `src/maps.js` | Map kit (`LM.MAPKIT`: building, furnish, stairs, slab and so on), props (`LM.PROPS`), the first 16 maps, and which maps each mode uses (`LM.MAP_MODES`). |
| `src/maps2.js` | Mall, school, depot, ship, castle, Pastry Park and four Guess Who towns. |
| `src/maps3.js` | Prop Hunt maps: Frostpeak Lodge, Halloway Museum, Route 9 Stopover and Tinkerwick Toyworks. |
| `src/prophunt.js` | Prop Hunt layouts. `LM.PH.layout(def, seed)` moves a map's props each round and keeps doorways, stairs and spawns clear. Only seeded, plain arithmetic belongs here, since every page must build the same result. |
| `src/effects.js` | Pooled particles, flashes, blood spray, surface decals, trap fire and smoke. Test decal placement and torch alignment with `node tests/effects.js /absolute/path/to/three.min.js` using Three.js r128. |
| `src/ragdoll.js` | Local joint simulation for player and NPC deaths. Search and disguise coordinates remain host-controlled. Test with `node tests/ragdoll.js /absolute/path/to/three.min.js` using Three.js r128. |
| `src/audio.js` | Sound engine, exported as `LM.sfx`. See Sound below. |
| `src/net.js` | Sync layer, exported as `LM.net`: claude.ai room, self-hosted WebSocket server, or the BroadcastChannel test mode. |
| `src/core.js` | Engine, exported as `LM.E`: the world, colliders, movement, characters and animation, weapons, effects. |
| `src/modes.js` | Shared game rules for every mode except Snowball Fight, Wobble Royale, Bomb Brawl and Chaos Jenga, exported as `LM.H`. `H.addMode` lets a mode live in its own file. |
| `src/guesswho.js` | Guess Who rules, bots, villagers and shared helpers, exported as `LM.GW`. Timers are stored as the `hs.rem` value at which they expire. Test with `node tests/guesswho.js`. |
| `src/guesswho-ui.js` | Guess Who client, created by `ui.js` with `LM.GW.client(kit)`: crowd, job outlines, sabotage effects, ghosts, revolver, gamepad and HUD panel. |
| `src/snow.js` | Snowball Fight: rules, bots, the Mistletoe Village and Whiteout Station maps and their drawing (`LM.snow`). Tuning numbers are in `S` at the top. Test with `node tests/snow.js`. |
| `src/brawl/` | Wobble Royale. See its own section below. Test with `node tests/brawl.js` and `node tests/brawl-mode.js`. |
| `src/bomb/` | Bomb Brawl. See its own section below. Test with `node tests/bomb.js` (add `rules` or an arena key for one part) and `node tests/bomb-mode.js`. |
| `src/jenga/` | Chaos Jenga (mode key `trash`). See its own section below. Test with `node tests/jenga.js` and `node tests/jenga-view.js`. |
| `src/hood/` | Worst Neighbours Ever (mode key `hood`), built on Chaos Jenga's physics. See its own section below. Test with `node tests/hood.js` and `node tests/hood-view.js`. |
| `src/ui.js` | The client: input, camera, HUD, menus, chat, event handling and the main loop. |
| `audio/ctx/`, `audio/taunts/` | Effects, ambience and taunts in use. |
| audio/arena/ | Supplied arena recordings, including countdown and result cues. |
| `audio/edits/` | Earlier edited effects. Only the garden ambience is used. |
| `server.js` | Self-hosting server: static files plus a WebSocket at `/ws`. Online physics uses `physics-rooms.js`, `physics-worker.js` plus `physics-walk.js` for walking modes and Rapier for Wobble Royale and Chaos Jenga. |
| `ENGINE_NOTES.md` | Rules for map geometry: flicker (z-fighting), stairs, floors, headroom. Read it before editing maps. |

## How multiplayer works

- Every open page publishes one small presence object: name, room code, movement inputs, its last 8 actions, chat, and flags such as `cr` (crouch), `si` (sitting) and `fb` (flashlight battery).
- The room creator publishes the lobby. During online matches, the server publishes the game state.
- The server worker (or local browser in practice) runs `LM.H.tick` from `modes.js`. That turns clients' actions into state and events, emitted with `ev(hs, [...])`.
- Clients send actions with `pushAct([...])` in `ui.js` and handle events in the big event switch there.
- The WebSocket relay sends gameplay updates within a room and sends directory entries elsewhere. Clients send changed fields every 50 ms and actions immediately. Walking modes replay sequenced frames with server time limits and acknowledge them in `motion`. The relay allows 48 KB per player. Other transports retain the smaller 4 KB budget.
- `net.js` gives the same API whichever backend is used: `peers()`, `onPeers(fn)`, `presence(delta)` and `connected()`.

Event formats worth knowing:
- **Death:** `['k', victim, killer or '', x, y, z, how]`.
- **Others:** `sp` spotted, `sr` swap refused.

## The games

The settings for each mode are in `CFG` at the top of `modes.js`.

| Mode | Key | Main rules |
| --- | --- | --- |
| Prop Hunt | `ph` | Rotation uses Ravenhill Manor, Pinecrest School, Frostpeak Lodge, Halloway Museum, Route 9 Stopover and Tinkerwick Toyworks. The host publishes a layout seed (`hs.ps`) each round. Every shot into a real prop costs the hunter health. 30 s blind time. Prop HP scales with size. Rotation lock. G or the Taunt button opens a wheel with all 20 taunts. F plays a random one. Auto taunts continue. Taunts run with a 4 s cooldown checked by the host. The host refuses a prop swap within 2 s. Hunters have Rifle, SMG and Shotgun. A rifle shot, SMG shot or shotgun blast costs 6, 5 or 10 HP, capped at a 20 burst plus 20 per second. |
| Bomb Brawl | `bomb` | Up to 8 players. The host picks a playlist (Co-op, Teams, Free-for-all), a game or a different one each round, 1 to 8 rounds and a length. A fixed high camera shows the whole arena. Bombs, punches, throws and falls all knock people out. One player can start a Co-op match; the others need two. |
| Slasher | `slash` | Two to four generators power the exits, and two spares are always on the map. Each needs 60 points: one a second per survivor on it, plus two for a green skill check or four for gold. Checks come every 1.4 to 3.4 seconds and the needle takes 1.35 seconds. A miss or timeout costs five points, stops the repair and throws sparks and black smoke. Fixed generators keep running and give off light grey exhaust. Focus doubles the gain. Powered gates stay shut until a survivor spends 12 seconds opening one; progress is kept. Survivors then see both gates through walls. The killer always sees every generator, but only On or Off, and exits only as Open or Closed. `slashPins` and `updateFuses` hide the charge from them everywhere, including the strip on the machine and the pitch of its motor. The published state still carries the numbers for survivors, so this is a display rule, not protection from an edited page. Space or E vaults windows (0.5 s, killer 1.65 s) and drops pallets. A pallet that lands on the killer stuns for 2.6 seconds, blocks strikes and takes 2.4 seconds to break. A lit torch held on the killer's face for 1.1 seconds within 11 m blinds them for 3 seconds, costs a quarter of the battery and gives 9 seconds of immunity from the moment it lands. The battery lasts 60 s and flickers below 25%. One hit injures, the next incapacitates. A teammate has 35 seconds to make a four-second rescue, once per survivor. The heartbeat and the `#terror` edge glow point toward the killer. Stamina is for survivors only. Everyone picks a survivor and a slasher in the lobby (`G.cast`, saved as `lm-cast`, published as `cast`). The host reads both picks at the start of each round and gives the one that fits the role; duplicate survivors are fine. No pick and bots get a random one. `H.slashCast` holds the six survivors and four slashers, each with one power (`H.slashPowers`, on Q or the named touch button) and one passive. A passive is a number read with `H.trait`. `castHead` and `castBody` in `wardrobe.js` build the outfits, and the trim takes the player's colour. Survivors always play in third person; the killer stays in first. `H.vaultAt` is the shared path over a window or pallet, `H.vaultFor` its duration, and `vaultPose` in `core.js` the animation. `E.makeStain` and `updateStain` draw the killer's red light on the ground: up to 5.5 m ahead, cut short by walls and off during Shroud. Surge drains 20% from every machine being worked on, interrupts the crew and marks them and anyone within 14 m for 5 seconds. Maps list openings in `vaults` and `pallets`, built by `chaseCover` in `maps.js`. Keep a blind turn close to each opening and at least 10 m of walking distance around a blocked gap. Every generator site needs two walkable ways out, so give `cabin` two door letters; the map check in `tests/slasher.js` blocks each doorway and stair in turn. `node tests/slasher.js camp` checks one map; `rules` checks the rules. |
| Murder | `mur` | Code names and colours. Everyone is the murderer once before anyone repeats, across matches, lobbies, mode changes and host changes (`hs.killers`). No kill feed. One bystander has a single-shot revolver with a 3 s reload. The clue cap is four plus the living player count, up to 14. Every 4 to 10 seconds a missing clue returns, favoring floors with fewer clues. Seven give an unarmed bystander a revolver. Armed players and the murderer get a point instead. Shooting an innocent drops the gun and the shooter is blinded and slowed; they don't die. The murderer starts with the knife hidden. Press R or tap Draw or Hide to toggle it. A thrown knife must be retrieved. Footprints are visible only to the murderer. The murderer leaves a blood trail after a kill and can disguise as a body (E). |
| Deathrun | `dr` | Nine courses. Air strafing and bunny hops, with gain capped at 1.9× run speed. Death starts at the first button and moves at twice the runner speed (`H.DR_SPEED`), so button to button takes half as long as trap to trap. Each trap works once per round. Runners send the trap age they see with their position, and the host judges hits with it (at most 0.5 s behind). The first runner to reach the end room picks Freerun, Knife, Pistol or Brawl. The arena is mirrored on both axes. Its pistol is the Murder revolver: one shot, one hit, 3 s reload. Duels end after 90 s. |
| Moving Day | `move` | Replaced Deathrun in the mode list (Deathrun's code and tests are still in the repo, it just isn't offered). Red and Blue loot the furnished bungalow on Maple Lane (`maple` in `src/moving.js`) into their own van at the kerb. E picks a thing up or puts it down; it rides in front of you and slows you (`S.pace`). Heavy things (`KINDS` third column) crawl with one carrier; a teammate pressing E on it becomes the helper and both move at 0.82. Light things can be thrown (click) and knock over a rival they reach at 6 m/s or more. Click with empty hands shoves the nearest rival in front within 1.9 m: they drop what they hold and stumble 0.6 s (`sv` event, replayed by `physics-walk.js`). Each van is worth what rests inside it (`mv`), and anyone can take things back out. A golden kettle worth $1,500 appears halfway. **Fragile loot:** each good's current value is its 14th field (resting goods publish it as a 7th entry only once damaged, so it survives a host change). `damage()` takes `S.fragile.loss` × fragility (`fragile` 1, `normal` .45, `sturdy` .15; lists `FRAGILE`/`STURDY`, gold is fragile) × how far the impact speed is between `safe` (3 m/s) and `full` (15 m/s) off the price, never below `floor` (20%). It runs when a throw lands (full 3D speed), hits a wall (horizontal speed) or a person (0.7×), when a carrier is knocked over (`knock`, 7 m/s; not when a helper takes over) and when a put-down falls more than 0.5 m past carrying height. A put-down is free. Event `md` [id, loss, x, y, z]: pages float "-$40", puff and play `bb_shatter`/`impact_wood`; hints show "(was $X)" and "fragile". Vans and scores use current values. No money target: most money at the bell wins. **Free for all** (`cfg.move.ffa`, lobby "Play"): `RULES.maps` swaps the map to `mapleffa`, the same house with ten white vans along the kerb (listed centre out; players get the ones nearest the door, shuffled). A player's `t` is their van key `v0`..`v9`, so every "same side" rule means "same van": no helping, shoves and throws hit anyone. Over ten players, two share a van as a team. `mv` is per van in map order; `mw` sends all of it; the winner is the van key or `draw`. Pages: van plates show the owner's name in their colour (`LM.COLORS`), characters wear their own colour. Bots lob sturdy things into their van from the kerb (normal ones in the last 20 s, fragile never) and prefer shoving rivals with valuable or fragile loads. Points: 5 per player on the winning side plus 1 per $200 you loaded that is still in your van. Third person. `node tests/moving.js` checks the rules, fragility, both settings and bot rounds, and (as `node tests/moving.js paths`, run by it) walks the real collision world from every van to every good on both maps. |
| Dodgeball | `dodge` | Red and Blue throw pies across the stripe at Pastry Park. Everyone starts empty-handed (`pl.pie`). E or Take pie picks up one pie at a table on your own side, and click or Throw uses it. There is no catching and no refill, so every throw needs another trip. Tables are `pieTables` in the map (`[x, z, w, d, team]`), drawn by `pieStall` in `core.js`. The host and the prompt share the `H.pieTable` reach check. Bots walk to a table and use the same `take` action. Test with `node tests/dodgeball.js`. Each elimination and team win earns one point. Most players standing wins at timeout. |
| Snowball Fight | `snow` | First person, free for all, last one standing. Press E at snow to scoop one stack (1.15 s), up to four: 10, 15, 20 or 25 damage, and 2, 3, 4 or 5 health back to the thrower. Fixed drifts hold 10 stacks and refill one every 8 s. Small piles hold up to 4. Hold click up to 0.95 s to throw at 24 to 76 m/s. A full charge flies by itself after 5 s. The aiming line uses the host's own flight maths and ignores players on purpose. A hit knocks the target over for 0.6 to 2.1 s, then they are protected for 0.9 s and icy and slow a little longer. Drinks appear indoors or by walls (`hideout`), are carried one at a time, are taken out or put away with 1 and take 3 s to drink. Cola heals 10 over 5 s. A potion rolls its effect when it is finished: ghost (10% visible), tiny (1.5 times the damage taken) or huge (0.6 times) for 15 s. The zone holds for 60 s, then shrinks at one steady speed to nothing, without stopping. The storm costs 2 health a second at first and 6 at the end. Whiteout Station has two levels (`def.levels`), three stairs, two holes and two lifts. A lift rises when someone inside presses E, stays 3 s and returns (`hs.lifts` holds the round time it was sent). Its zones close in on one of the lifts. Points: 0.5 a hit, 1 a hit with four stacks, 3 a knockout, 1 an assist (hit them in the last 20 s), 5 for surviving. A storm death within 10 s of a hit is that player's knockout. |
| Wobble Royale | `brawl` | Third person, free for all, on arenas that fall apart (`LM.MAP_MODES.brawl`). The host runs the physics for everyone. Falling off or going through the grinder puts you out. The last one standing wins the round, and the first to 2, 3 or 5 round wins takes the match (`cfg.rounds`). `cfg.time` is how long the arena lasts: 60, 90 or 120 s, then 10 s of sudden death before a draw. |
| Worst Neighbours Ever | `hood` | 2 to 12 players, a log house each on a floating island. Events every 15 s at first, every 7 s later, overlapping; in the last minute the plots drop away one by one. Fall off and you are out; last one standing wins. Rounds 3, 5 or 8; time 2, 3 or 4 min. See its own section below. |
| Chaos Jenga | `trash` | Hidden from the menu (not in `MODE_INFO`); code and tests still run. 2 to 24 players; more than that watch and rotate in. One Attacker moves a launcher (sideways and up) and fires eleven props at a block tower; everyone else survives on top of it. Falling puts you out at once. Survivors win when the clock runs out or as soon as one of them reaches the escape hole under the tower. Rounds 4, 6 or 10; time 60, 90, 120 or 180 s. The Attacker changes every round and the room votes for each map. See its own section below. |
| Guess Who | `gw` | Hunter chance increases after each Hider round. Hiders get an eight-second head start and four minutes to score points in Refreshed or turn in assignments at either of two purple drops in Deposit. Each mistake blinds the Hunter for ten seconds until the third gets them fired. White task reports arrive after six seconds, sabotage after two. The rules and client are in `src/guesswho.js` and `src/guesswho-ui.js`. |

The host selects the first map or leaves it random. Rooms with at most five players prioritize smaller maps after the host’s selection. The host shuffles the compatible pool and publishes the remaining order in `rotation`. Each round consumes one map. Refills avoid immediate repeats, and the round results show the upcoming map.

On touchscreens, push the joystick to the edge to sprint. The in-game menu offers button-only sprint.

Guns in Prop Hunt use `trigger(auto)` in `ui.js`. One press is one shot. Automatic guns start repeating after 0.25 s of held game time (`HOLD`), counted in capped frame steps so a stall cannot add a shot. The Prop Hunt shotgun fires once per press. It reloads one shell every 0.32 s and then pumps. `reloadStep` adds each round and plays its sound on the same frame, so switching guns, dying or a new round stops the rest.

Trouble in Terrorist Town was removed at the owner's request. Its two own maps, Lantern Cross Station (`depot`) and Duskmere Castle (`castle`), are now in Murder's pool.

Every mode has bots. Bots use the older `E.move`. Players use `E.pmove`, which has Source-style air control.

## Sound

`LM.sfx` in `src/audio.js`:
- `play(name, vol, pan)` plays a 2D sound.
- `at(name, x, y, z, vol, key)` plays a 3D sound (HRTF, inverse distance, distance lowpass). The key rate-limits per player.
- `taunt(i, key, pos)` plays a taunt for one player. A new one replaces that player's last. `followTaunts(where)` runs every frame and moves each taunt with its prop. Taunts have their own falloff (`TAUNT_FIELD`), so they stay audible across a map.
- `machines(list)` runs every frame with every loop that should be sounding (`{key, name, pos, rate}`) and starts, retunes or winds down loops to match. `updateFuses` in `ui.js` builds the list from published state: `gen_whir` while someone repairs, `gen_run` once a generator is fixed. Late joins, lost events and round changes need no special handling. The nearest four play, or two on phones. Loop clips repeat 0.1 s of their cycle at both ends.
- `listener(x, y, z, yaw, pitch)` is called every frame.
- `room('outdoor'|'indoor'|'hall'|'dark')` changes the reverb.
- Buses are master, sfx, ui, ambience and taunts, with a limiter on master. Volumes are saved in localStorage.

The manifest at the top of `src/audio.js` defines every cue. Gameplay and the `#soundboard` use the same samples. Late cues expire. There is no alternate generator in the browser. `LM.sfx.status()` lists playback counts, late cues and failed loads.

The six environment clips load on demand outside the effects manifest. The listener calls `ambience(mapName, roomKind)` and indoor and hall areas attenuate the sound. Passing false fades it out. Audio requires an Ogg Vorbis capable browser. Use the pack paths in `src/audio.js` when changing clips. `python tools/generator-audio.py "path/to/CTX AUDIO (1)"` rebuilds the generator clips and `seen` from pack recordings only, and `python tools/snow-audio.py "path/to/CTX AUDIO (1)"` does the same for Snowball Fight. `python tools/taunt-audio.py "path/to/taunt_audios"` rebuilds the taunts, each at most 5.5 seconds. After changing a clip or the manifest, run `node tools/local-audio.js`. It rebuilds `audio/local-bank.js` and updates the `?bank=` hash in `index.html`, which clip requests carry so hosted players do not keep old cached copies. `tests/audio.js` fails if it is out of date.

Taunts are chosen during the round, not in the lobby. The wheel (`showTaunts` in `ui.js`) works with the mouse still grabbed: hold G, point and let go, or tap G and click. The middle plays a random taunt. On touch, tap Taunt and then a sound; sliding off the wheel cancels. The wheel stays open if the cooldown is still running, and closes on death, the menu, chat or the end of the round. Every client, including the player who taunted, starts the sound on the host's `u` event. Automatic taunts still use the host rotation.

## Choices the owner made

Keep these unless the owner asks otherwise:
- Murder hides the kill feed, deaths, live scores and the name-to-alias mapping, conceals the attacker on the death camera and keeps dead chat away from living players. The shared presence protocol still sends roles to each client, so use trusted groups.
- The stamina bar is only in Slasher (survivors) and Guess Who (hiders). Other modes get free sprint.
- The WebSocket server echoes a timestamp every two seconds for the lobby and match ping display.
- Only the sheriff's body or a dropped gun gives a gun. There's no crafting.
- Props must rest exactly on surfaces, with no floating props. A disguised player's model sits at the same height as the real prop, and collides using the prop's real rotated box.
- Maps are big, have several floors, and must not flicker. Follow `ENGINE_NOTES.md`.
- Tap Chat in the lobby or the speech bubble during play. T and Enter also open chat. Scroll through up to 50 recent messages, use Send or Enter to send, and use × or Escape to discard a draft. Murder shows code names in chat.

## Known gaps and loose ends

- **Touch:** hold Crouch on phones. It hides while seated, disguised as a prop or spectating. Desktop crouch is Ctrl or C. A page can't block Ctrl+W, so a leave-site prompt shows during online games.
- **Guns:** Murder and duel guns use line of sight, not bullet travel.
- **Slasher:** the killer's red "spotted" glow shows only on the screen of the survivor who was spotted.
- Run `node tests/client.js path/to/three.js [mode]` (r128) for the real client in a stub page, including taps, held fire, reloads and the taunt wheel.
- Run `npm test` for transport, Deathrun route, Murder, Slasher, Chaos Jenga and the other mode checks.
- **Earlier tests** were run with a headless-browser harness that isn't included. All six modes ran for 30 s with no page errors. Two-player play was tested both on one browser and across two browsers through `server.js`.
- **Self-hosted server:** it holds everyone in one shared lobby, has no accounts and no persistence, and allows up to 64 players (`MAX_PEERS`). Behind a proxy, `/ws` needs WebSocket upgrade passed through.

## Wobble Royale

A Gang Beasts-style physics brawler.

- **Files:** `sim.js` is the physics and moves, with no three.js or DOM. `arenas.js` has the arenas: for each, a normal map for the scenery, plus the moving parts. `bots.js` makes player-style inputs. `mode.js` is the rules and the host's world. `client.js` is everything on screen: smoothing, moving scenery, camera, replay, HUD text and controls. `look.js` builds the ten costumes, one per player colour. `view.js` poses fighters and swaps in models. `audio.js` hooks the cues into `LM.sfx`. `BrawlAssetManifest.js` (types in the `.d.ts`) is the asset contract.
- **Network:** players send `bi` (buttons, stick, aim and a press counter per button, so a quick tap is never lost). While a hand is out, aim changes go out about 30 times a second, and the host glides the aim between them. A player whose page goes quiet or loses focus lets go of everything. The host steps the world at 60 Hz and publishes `wb`: seconds since Go, world time, a packed pose per fighter (72 characters; see `B.packPose`), loose bodies and recent sounds. A full room of 12 is about 1.1 KB per snapshot. Other pages play it back a little over one snapshot late (about 75 ms, up to 250 ms when updates come unevenly) and blend between snapshots. A guest's own free arms are drawn from their local aim straight away (`ahead` in `client.js`); hits are still the host's.
- **Host changes:** a new host rebuilds the world from the last snapshot and carries on with the same round.
- **Brawl scenery** lives in `src/brawl/backdrops.js` for Cinderworks and Aurora Array. Extend the shared Art.worlds sets with the furnace and glacier panoramas, layered structures, weather and lighting. The decks in view.js follow the same clock as arenas.js. Keep decorative structures beyond camera reach.
- **Ledge recovery** uses a held hand plus Space or Jump. Rapier supports can be fixed, kinematic or the dynamic gondola. Never treat loose crates as climbable. The regression in tests/brawl.js exercises both single and double grips on all five real stages. The render tests run with `node tests/brawl-view.js /absolute/path/to/three.js` using r128.
- **Collapse plans:** each arena's `plan(T, seed)` turns the round time and seed (`hs.ws`) into fixed times, so every page works out the same cables, decks and tiles. Only gondolas and crates are sent. Warnings start `B.WARN` = 3 s ahead.
- **Host loop:** the host's frame loop drives the world through `LM.brawl.pump`. When that page is hidden or slow, `RULES.bots` steps it from the 20 Hz game loop instead. A device that can't keep up runs at most six steps a frame, so the fight slows a little instead of stalling.
- **Aim help:** `assist` in `mode.js` leans a player's arms (`ay`, `ap`), never their aim, toward someone within 1.5 m in front of them. It doesn't count as swinging.
- **Lifting:** two hands on a person plus Space carries them to a spot overhead. Letting go throws them (`throwSpeed`). Aiming at the floor makes the fighter stoop, which is how you pick up someone who is out cold.
- **Replay:** every page keeps 9 s of snapshots. At the end of a round it replays the last elimination at 0.42 speed. It is skipped with reduced motion.
- **Physics:** Rapier (`@dimforge/rapier3d-compat` 0.21.0) loads from cdn.jsdelivr.net on first use, and steps at a fixed 60 Hz. Each fighter has 11 bodies (pelvis, torso, head, two-part arms and legs; 1.55 m tall, 50 kg) joined by ball joints, with hinge knees and elbows. A fighter's own limbs never collide with each other.
- **Muscles, not animations:** PD torque controllers hold the pelvis, torso and head upright and pose the limbs. A spring under the pelvis gives the bounce, and a sine gait drives the legs. Every muscle is scaled by `muscleScale`: 1 normally, 0.35 when dazed, 0.3 after a dropkick landing, and 0 when knocked out. The PD is semi-implicit and uses each limb chain's real inertia tensor, so stiff settings stay stable.
- **Swinging:** a held button stretches out that arm; there is no punch button. `pushHand` drives the fist to arm's length along the aim with a force and pushes back on the shoulder. `B.Swing` watches the player's own aim: a hit needs a stretched-out arm, an aim turning faster than 2.6 rad/s for at least 0.3 rad, real contact, and a fist faster than `swingMin`. Damage and shove follow the speed. One swing hits each person once; swinging back starts a new one.
- **Combat:** a hand resting on a person for 0.1 s takes hold, and on an object at once; a swinging hand doesn't grab. Someone going over an edge with a hand out catches a ledge within about 0.85 m of the shoulder. A grab is a Rapier spring joint that lets go above the break force. Both hands on someone plus Space lifts them; a hand on a ledge plus Space climbs. E or F headbutts. Space then Shift in the air dropkicks. Hits cost hidden stability (100); at 0 the fighter is knocked out for 2.5, 4, 5.5 then 7 s. Mashing cuts up to 35% off.
- **Sandbox:** run `node server.js` and open http://localhost:8080/dev/brawl-tuner/. You fight three bots on a test platform. Controls are listed on screen. The tuner panel (T) has live sliders, a collider wireframe and slow motion. Tuned values are saved in the browser, and Copy values puts them on the clipboard.
- **Assets:** drop `assets/brawl/fighter.glb` (rigid parts or a skinned mesh, named after the 11 bodies, standing at the origin facing +Z), `assets/brawl/hats/{id}.glb`, `assets/brawl/arenas/{arena_id}.glb` and `sfx/brawl/{event}.ogg` (or `.wav`). The sandbox mounts them without a reload. Through `server.js` it checks with one request to `/__files` every 3 s; other hosts get backed-off HEAD checks. Until a sound exists, its stand-in plays: the `brawl_` clips made from the CTX pack by `tools/brawl-audio.py`. The game itself looks once, on a normal web page only. Arena models aren't mounted yet, only fighters, hats and sounds.
- **Sound engine:** `LM.sfx.define(id, def)` adds a cue with a fallback, and `LM.sfx.setFiles(id, files)` swaps in new files.
- **Tests:** `npm install --no-save @dimforge/rapier3d-compat@0.21.0`, then `node tests/brawl.js` (moves, swing reach and reliability, arm steadiness) and `node tests/brawl-mode.js` (rules, snapshots, host change, bot rounds on every arena). Without the package, both skip.

## Bomb Brawl (`src/bomb/`)

The host simulates everything. Clients send only controls (`bi`, the same slot Wobble Royale uses) and play snapshots back slightly late.

| File | What it does |
| --- | --- |
| `sim.js` | `LM.Bomb`: fixed-step physics. Spheres against turned boxes, running, punches, grabs and throws, ragdolls, damage, every bomb type, TNT chains, power-up boxes and the curse. Tuning is in `X.P` and `X.BOMBS`, ported from BombSquad's Ballistica engine; `BOMBSQUAD_PHYSICS.md` lists every value and its source. |
| `arenas.js` | The nine arenas as data (`X.ARENAS`): blocks, ramps, walls, spawns, flags, laps and `view`, the box the camera must frame. Also the bots' path grid. |
| `games.js` | The 15 games and the three playlists (`X.GAMES`, `X.LISTS`), co-op enemies (`X.FOES`) and `X.Match`, which runs one round. |
| `bots.js` | `X.Brain`, used for lobby bots and co-op enemies. Bots never collect power-ups. |
| `mode.js` | The mode's rules for `modes.js`, input packing and the network state. |
| `view.js`, `client.js` | Models and scenery, then playback, camera, controls, sounds and HUD text. |

- `hs.bk` is `[game, playlist, length]`. `hs.bb` is the snapshot and must stay under the 4 KB presence budget; `tests/bomb-mode.js` checks it with eight players.
- `al` is 0 only for a player who is out for the round. Waiting to come back is `g.r[id]`, in seconds.
- `H.mapsFor(mode, hs)` returns only arenas that can host the chosen playlist and game. `H.least(hs)` is the smallest player count for those settings.
- A new arena needs an entry in `X.ARENAS` with a `games` list. `node tests/bomb.js <arena>` then checks spawns and routes and has bots finish every game on it.

## Chaos Jenga

It replaced Trash Compactor and kept that mode's key, `trash`, in settings and state.

- **Files:** `sim.js` is the physics (blocks, launcher, props, people) with no three.js or DOM; sizes are in `J.S`, world rules in `J.WORLDS` and ammunition in `J.PROPS`. `maps.js` has the four worlds' scenery and colours. `props.js` models the blocks, ammunition and launcher. `mode.js` is the rules, bots, votes and the host's world. `client.js` is smoothing, camera, controls, HUD text, sounds and the vote panel.
- **Physics:** the host steps Rapier at 60 Hz, loaded with Wobble Royale's `LM.Brawl.loadRapier()`. The host's frame loop drives it, or the 20 Hz game loop when that page is hidden. The countdown waits until the engine has loaded.
- **State:** `jb` is every block and doesn't change while the tower is still. `jw` holds people, props, launcher and recent sounds. `ji` is a player's input and `jv` their vote. The formats are at the top of `mode.js`. A new host rebuilds the world from the last snapshot.
- **Blocks:** a hard hit cracks a block, and another snaps it in two.
- **Figures:** the meme-style ammunition is original (Admiral Quack, Business Pickle, Baron Baguette, Sir Toastalot, Disco Gnome, Blockhead Ned). Keep other people's characters out.
- **Tests:** both suites need `@dimforge/rapier3d-compat` and skip without it. `tests/jenga-view.js` also needs three.js r128. Either takes a part name (`rules`, `jmoon` and so on), so parts can run side by side.
- **Gaps:** guests don't predict their own movement, so they feel their ping plus about 0.1 s. Bots don't vote.

## Worst Neighbours Ever (`src/hood/`)

It replaced Chaos Jenga in the menu. Chaos Jenga is only hidden: its entry left `MODE_INFO` in `ui.js`, and its code, maps and tests are untouched.

- **Files:** `sim.js` is the physics with no three.js or DOM: plots, houses, the wire formats and the effects events use (`shove`, `blow`, `blast`, `twist`, `tie`, `drop`, `tune`). Walking, standing and landing are Chaos Jenga's (`J.Sim.prototype.walk` and friends), and its props are the ammunition (`N.PROPS` is `J.PROPS` plus a parcel, sofa, flamingo and bin). `maps.js` has the three neighbourhoods (Maple Rise, Crater Close with Moon gravity, Frostbite Grove with icy lawns) and the Motel where people who are out wait. `mode.js` is the rules, the events, the finale and the bots. `client.js` is drawing, banners, effects, camera, controls and HUD text.
- **Island:** a grid of 12 m plots just big enough for the players (2, 4, 6, 9 or 12 plots, `N.grid`). Every plot gets a log-cabin house of 23 blocks: four layers of logs that interlock at the corners like a Jenga tower, a door, three roof planks and a chimney. A block's state packs cracked, half, kind and plot (`N.st`). Still houses sleep: 12 houses with 12 people cost about 0.5 ms a physics step, a twister about 2 ms.
- **State:** `hl` is who owns which plot; the grid and every house follow from it, so a page rebuilds the starting street itself. `hb` is a mask of which built blocks remain plus the ones that moved (`N.packHood`), sent again only when a block goes, when many have moved, or every 0.6 s while things move. Each `hw` carries the blocks that changed since then. `hw` also holds people (Chaos Jenga's `packMan`, with more flags), props, plots that are going, the running events, sounds, input acknowledgements, the play clock, gravity and grip, and the crane. Formats are at the top of `mode.js`. Twelve players in a twister, a garage sale, a feud, an HOA notice and a crown average about 1.6 KB a step from the server.
- **Events** (`N.EVENTS` names and colours, `EV` in `mode.js` behaviour): HOA notice (a drone zaps whoever breaks a 15 s rule: no jumping, keep moving, no running, stay on your own property, curfew indoors), termites, garage sale, twister, leaf blower war, noisy neighbour, parcel delivery, neighbour feud (a Rapier rope), house swap, king of the lawn, demolition permit (one player in the crane at the edge, three shots of Chaos Jenga ammunition, aim only), cheap renovation, sprinkler malfunction (slippery), zero-G zoning, and the eviction finale. Each event can be carried on by a new host (`wire` and `load`).
- **Pacing:** the first event comes at 8 s from a mild set, then every 15 s falling to 7 s, at most three at once. The finale starts at the round's last minute (or halfway in short rounds) and drops every plot but one, each after 3 s of shaking. A falling plot is kinematic and follows `N.fallAt`, so pages draw it from when it started.
- **Points:** 3 for lasting the round, 2 more for the last one standing, 1 for each neighbour you knock off (whoever shoved, blew, parcelled or shelled you in the last 7 s), 1 every 4 s on the crowned lawn.
- **Guests** walk their own neighbour ahead of the host with Chaos Jenga's `Climber`, in a small world of plots.
- **Tests:** `node tests/hood.js` (`physics`, `events`, `rules`, `bots` or `cost` for one part) and `node tests/hood-view.js path/to/three.js` (or a map key). Both need Rapier and skip without it.
- **Gaps:** no art pass yet beyond the plots, houses and event props. Bots don't use the shove on purpose near edges, and they leave the crane's prop choice to chance.

## Ideas not started

- Server-side room passwords or kicking.
- Ragdoll physics in place of the topple animation. Wobble Royale's `src/brawl/sim.js` could supply it.
