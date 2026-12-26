# LarpMod handoff

LarpMod is a browser 3D multiplayer party game in the style of Garry's Mod gamemodes. It has ten games and 29 maps, runs on phones and computers, and is plain JavaScript with no build step. [Audio credits](SOUND_CREDITS.md) cover the Kenney and SoundBible samples. No Garry's Mod or Valve assets are included.

The home screen orbits a random map. Each mode rotates through its full map pool during a match.

## Run it

- **On claude.ai:** it opens as a page and multiplayer works through the page's built-in `room` feature.
- **Self-hosted:** install Node.js 16+, then run `node server.js` in this folder and open http://localhost:8080. Setup for friends, ports and proxies is in `README.txt`.
- **Any static web server with no `server.js`:** it falls back to test mode. Bots work, and tabs in the same browser can join each other through a BroadcastChannel.
- **Opening `index.html` as a file (`file://`):** don't. Sounds won't load.
- **Internet:** three.js r128 loads from cdnjs. Fonts (Barlow, Barlow Condensed, JetBrains Mono) load from Google Fonts.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Markup and all CSS. Screen-printed menu and HUD. The home screen orbits a random daytime or sunset map with the camera offset to fit the menu. Loads the scripts in order: maps, maps2, audio, net, core, effects, ragdoll, modes, snow, ui. |
| `src/maps.js` | Map kit (`LM.MAPKIT`: building, furnish, stairs, slab and so on), props (`LM.PROPS`), the first 16 maps, and which maps each mode uses (`LM.MAP_MODES`). |
| `src/maps2.js` | Mall, school, depot, ship, castle, Pastry Park and two Trash Compactor arenas. |
| `src/effects.js` | Pooled particles, flashes, blood spray, surface decals, trap fire and smoke. Test decal placement and torch alignment with `node tests/effects.js /absolute/path/to/three.min.js` using Three.js r128. |
| `src/ragdoll.js` | Local joint simulation for player and NPC deaths. Search and disguise coordinates remain host-controlled. Test with `node tests/ragdoll.js /absolute/path/to/three.min.js` using Three.js r128. |
| `src/audio.js` | Sound engine, exported as `LM.sfx`. See Sound below. |
| `src/net.js` | Sync layer, exported as `LM.net`: claude.ai room, self-hosted WebSocket server, or the BroadcastChannel test mode. |
| `src/core.js` | Engine, exported as `LM.E`: the world, colliders, movement, characters and animation, weapons, effects. |
| `src/modes.js` | Host-run game rules for every mode except Snowball Fight, exported as `LM.H`. `H.addMode` lets a mode live in its own file. |
| `src/snow.js` | Snowball Fight: rules, bots, the Mistletoe Village and Whiteout Station maps and their drawing (`LM.snow`). Tuning numbers are in `S` at the top. Test with `node tests/snow.js`. |
| `src/ui.js` | The client: input, camera, HUD, menus, chat, event handling and the main loop. |
| `audio/kenney/` | Original CC0 clips with pack licenses. |
| `audio/edits/` | Edited Ogg Vorbis effects and ambience. |
| `server.js` | Self-hosting server: static files plus a WebSocket at `/ws`. Needs no packages. |
| `ENGINE_NOTES.md` | Rules for map geometry: flicker (z-fighting), stairs, floors, headroom. Read it before editing maps. |

## How multiplayer works

- Every open page publishes one small presence object: name, room code, position, its last 8 actions, chat, and flags such as `cr` (crouch), `si` (sitting) and `fb` (flashlight battery).
- The host's page also publishes the game state.
- The host runs `LM.H.tick` from `modes.js`. That turns clients' actions into state and events, emitted with `ev(hs, [...])`.
- Clients send actions with `pushAct([...])` in `ui.js` and handle events in the big event switch there.
- The WebSocket relay sends gameplay updates within a room and sends directory entries elsewhere. Clients send changed fields every 50 ms and actions immediately. Deathrun processes incoming actions between ticks. The relay allows 16 KB per player. Other transports retain the smaller 4 KB budget.
- `net.js` gives the same API whichever backend is used: `peers()`, `onPeers(fn)`, `presence(delta)` and `connected()`.

Event formats worth knowing:
- **Death:** `['k', victim, killer or '', x, y, z, how]`.
- **Bomb blast** uses `['x', holder, x, y, z, caught[], positions[]]`. Each caught player has a matching XYZ position for the radial impulse.
- **Others:** `sp` spotted, `kb` knockback, `sr` swap refused.

## The ten games

The settings for each mode are in `CFG` at the top of `modes.js`.

| Mode | Key | Main rules |
| --- | --- | --- |
| Prop Hunt | `ph` | Mono sound during play. Rotation uses Ravenhill Manor and Pinecrest School. 30 s blind time. Prop HP scales with size. Rotation lock. Taunts on F, plus auto taunts. 12 taunts with a 4 s cooldown checked by the host. The host refuses a prop swap within 2 s. Hunters have Rifle, SMG and Shotgun. Shooting furniture costs the hunter 6, 5 or 10 HP, capped at a 20 burst plus 20 per second. |
| Bomb Tag | `bomb` | The holder is about 15% faster. Beeps and glow speed up as the fuse runs down. Passing has a short pass-back immunity and shoves the receiver about 4 m. Hold to charge for up to 0.65 seconds. The dotted arc follows your aim. Hold Recall or R for 0.85 seconds to retrieve a miss. Switchyard, Sunken Court and Skyline Gym are 30 m square. The fuse stays at 20 seconds by default. Hosts can choose 15 or 30 seconds. The blast kills everyone within 4.5 m. |
| Slasher | `slash` | Repair two to four generators to open both gates. Explore to find amber lamps and exit lanes. Every map has an elevated generator. Each needs 12 points shared across survivors. Press E or tap Repair to start, then time each input in green for three points or gold for four. Focus doubles the gain. Misses and timeouts cause a noisy short circuit and cost one point. Walking away keeps progress. One hit injures, the next incapacitates. A teammate has 35 seconds to make a four-second rescue. Each survivor can be rescued once. The flashlight battery drains in 90 s and flickers below 25%. The heartbeat and the `#terror` edge glow point toward the killer. A "spotted" sting plays when the killer sees you. Stamina is for survivors only. Q or the named touch button activates a random power. Survivors draw Burst, Focus or Mend. The killer draws Rush, Sense or Shroud. |
| Murder | `mur` | Code names and colours. No kill feed. One bystander has a single-shot revolver with a 3 s reload. The clue cap is four plus the living player count, up to 14. Every 4 to 10 seconds a missing clue returns, favoring floors with fewer clues. Seven give an unarmed bystander a revolver. Armed players and the murderer get a point instead. Shooting an innocent drops the gun and the shooter is blinded and slowed; they don't die. The murderer starts with the knife hidden. Press R or tap Draw or Hide to toggle it. A thrown knife must be retrieved. Footprints are visible only to the murderer. The murderer leaves a blood trail after a kill and can disguise as a body (E). |
| Deathrun | `dr` | Molten Run, Sky Run, Neon Relay and Breakwater. Air strafing and bunny hops, with gain capped at 1.9× run speed. Death works from a raised corridor with a window over each trap. Each trap works once per round. The first runner to reach the end room picks Freerun, Knife, Pistol or Brawl. Duels end after 90 s. |
| Trouble in Terrorist Town | `ttt` | Minimum 3 players. Preparation lasts 15 seconds. One rifle spawns per three players, rounded down with a minimum of one. Pick up rifles and inspect bodies with E. A detective joins at 4 players. F cycles equipment and Q buys it. Friendly damage costs karma next round. A clean round recovers 75 karma. |
| Dodgeball | `dodge` | Red and Blue throw pies across the stripe at Pastry Park. F or Catch opens a 0.32 second window to eliminate the thrower. Each elimination and team win earns one point. Most players standing wins at timeout. |
| Snowball Fight | `snow` | First person, free for all, last one standing. Press E at snow to scoop one stack (1.15 s), up to four: 10, 15, 20 or 25 damage, and 2, 3, 4 or 5 health back to the thrower. Fixed drifts hold 10 stacks and refill one every 8 s. Small piles hold up to 4. Hold click up to 0.95 s to throw at 24 to 76 m/s. A full charge flies by itself after 5 s. The aiming line uses the host's own flight maths and ignores players on purpose. A hit knocks the target over for 0.6 to 2.1 s, then they are protected for 0.9 s and icy and slow a little longer. Drinks appear indoors or by walls (`hideout`), are carried one at a time, are taken out or put away with 1 and take 3 s to drink. Cola heals 10 over 5 s. A potion rolls its effect when it is finished: ghost (10% visible), tiny (1.5 times the damage taken) or huge (0.6 times) for 15 s. The zone holds for 60 s, then shrinks at one steady speed to nothing, without stopping. The storm costs 2 health a second at first and 6 at the end. Whiteout Station has two levels (`def.levels`), three stairs, two holes and two lifts. A lift rises when someone inside presses E, stays 3 s and returns (`hs.lifts` holds the round time it was sent). Its zones close in on one of the lifts. Points: 0.5 a hit, 1 a hit with four stacks, 3 a knockout, 1 an assist (hit them in the last 20 s), 5 for surviving. A storm death within 10 s of a hit is that player's knockout. |
| Trash Compactor | `trash` | Minimum 2 players. The Trashman rotates each round. Rounds default to 60 seconds with 45 and 90 second options. Aim down into the bin, use F or scroll to select junk and click to launch. Victims win on timeout or once all stock and active projectiles are gone. |
| Guess Who | `gw` | Townsfolk and hiders visit four jobs. Stand at each for 3 seconds. Regular jobs remove 8 seconds and report the location after 10 seconds. The alarm removes 20 seconds and reports immediately. Hiders have 55 seconds between jobs before their position is reported every 20 seconds. Players sit with X. Hitting a townsperson costs the seeker 10 HP and stuns them for 1.5 s. Hider abilities on keys 1–4: Speed, Smoke, Disguise, Decoy. Stamina is for hiders only. |

The host selects the first map or leaves it random. Rooms with at most five players prioritize smaller maps after the host’s selection. The host shuffles the compatible pool and publishes the remaining order in `rotation`. Each round consumes one map. Refills avoid immediate repeats, and the round results show the upcoming map.

On touchscreens, push the joystick to the edge to sprint. The in-game menu offers button-only sprint.

Every mode has bots. Bots use the older `E.move`. Players use `E.pmove`, which has Source-style air control.

## Sound

`LM.sfx` in `src/audio.js`:
- `play(name, vol, pan)` plays a 2D sound.
- `at(name, x, y, z, vol, key)` plays a 3D sound (HRTF, inverse distance, distance lowpass). The key rate-limits per player.
- `listener(x, y, z, yaw, pitch)` is called every frame.
- `room('outdoor'|'indoor'|'hall'|'dark')` changes the reverb.
- Buses are master, sfx, ui, ambience and taunts, with a limiter on master. Volumes are saved in localStorage.

The manifest at the top of `src/audio.js` defines 90 cues. Gameplay and the `#soundboard` use the same 171 samples. Late cues expire. There is no alternate generator in the browser. `LM.sfx.status()` lists playback counts, late cues and failed loads.

The six environment clips load on demand outside the effects manifest. The listener calls `ambience(mapName, roomKind)` and indoor and hall areas attenuate the sound. Passing false fades it out. Audio requires an Ogg Vorbis capable browser. Use the pack or edits paths in `src/audio.js` when changing clips. There is no audio generation step.

In the Prop Hunt lobby every player can audition and choose a manual taunt or Shuffle. The choice is local to the device. Automatic taunts still use the host rotation.

## Choices the owner made

Keep these unless the owner asks otherwise:
- Murder and TTT hide the kill feed and keep dead chat away from living players. Both modes conceal the attacker on the death camera and hide live scores. Murder hides deaths and the name-to-alias mapping. TTT shows confirmed deaths. The shared presence protocol still sends roles to each client, so use trusted groups.
- TTT evidence records store victim, x, z, y, identification flag, attacker, time remaining, weapon and scan flag. Trash projectiles store serial, type, position, velocity and age. Both are published for host migration.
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
- Run `npm test` for transport, Deathrun route, TTT, Trash Compactor and Slasher checks.
- **Earlier tests** were run with a headless-browser harness that isn't included. All six modes ran for 30 s with no page errors. Two-player play was tested both on one browser and across two browsers through `server.js`.
- **Self-hosted server:** it holds everyone in one shared lobby, has no accounts and no persistence, and allows up to 64 players (`MAX_PEERS`). Behind a proxy, `/ws` needs WebSocket upgrade passed through.

## Ideas not started

- An in-round hold-F shortcut for the existing lobby taunt picker.
- Server-side room passwords or kicking.
- Ragdoll physics in place of the topple animation.
