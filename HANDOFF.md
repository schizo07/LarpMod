# LarpMod handoff

LarpMod is a browser 3D multiplayer party game in the style of Garry's Mod gamemodes. It has nine games and 21 maps, runs on phones and computers, and is plain JavaScript with no build step. [Audio credits](SOUND_CREDITS.md) cover the Kenney and SoundBible samples. No Garry's Mod or Valve assets are included.

As of 18 Dec 2026 everything below works and was tested. The home screen orbits a random map. Each mode rotates through its full map pool during a match.

## Run it

- **On claude.ai:** it opens as a page and multiplayer works through the page's built-in `room` feature.
- **Self-hosted:** install Node.js 16+, then run `node server.js` in this folder and open http://localhost:8080. Setup for friends, ports and proxies is in `README.txt`.
- **Any static web server with no `server.js`:** it falls back to test mode. Bots work, and tabs in the same browser can join each other through a BroadcastChannel.
- **Opening `index.html` as a file (`file://`):** don't. Sounds won't load.
- **Internet:** three.js r128 loads from cdnjs. Fonts (Barlow, Barlow Condensed, JetBrains Mono) load from Google Fonts.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Markup and all CSS. Screen-printed menu and HUD. The home screen orbits a random daytime or sunset map with the camera offset to fit the menu. Loads the scripts in order: maps, maps2, audio, net, core, effects, modes, ui. |
| `src/maps.js` | Map kit (`LM.MAPKIT`: building, furnish, stairs, slab and so on), props (`LM.PROPS`), the first 12 maps, and which maps each mode uses (`LM.MAP_MODES`). |
| `src/maps2.js` | Mall, school, depot, ship, castle, two Trash Compactor arenas and two Flood arenas. |
| `src/effects.js` | Pooled particles, light flashes, impact decals, trap fire and smoke. |
| `src/audio.js` | Sound engine, exported as `LM.sfx`. See Sound below. |
| `src/net.js` | Sync layer, exported as `LM.net`: claude.ai room, self-hosted WebSocket server, or the BroadcastChannel test mode. |
| `src/core.js` | Engine, exported as `LM.E`: the world, colliders, movement, characters and animation, weapons, effects. |
| `src/modes.js` | Host-run game rules for all nine modes, exported as `LM.H`. |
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
- Keep presence small, under about 4 KB. Chat is trimmed if it grows past that.
- `net.js` gives the same API whichever backend is used: `peers()`, `onPeers(fn)`, `presence(delta)` and `connected()`.

Event formats worth knowing:
- **Death:** `['k', victim, killer or '', x, y, z, how]`.
- **Bomb blast:** `['x', holder, x, y, z, caught[]]`.
- **Others:** `sp` spotted, `kb` knockback, `sr` swap refused.

## The nine games

The settings for each mode are in `CFG` at the top of `modes.js`.

| Mode | Key | Main rules |
| --- | --- | --- |
| Prop Hunt | `ph` | 30 s blind time. Prop HP scales with size. Rotation lock. Taunts on F, plus auto taunts. 12 taunts with a 4 s cooldown checked by the host. The host refuses a prop swap within 2 s. Hunters have Rifle, SMG and Shotgun. Shooting furniture costs the hunter 6, 5 or 10 HP, capped at a 20 burst plus 20 per second. |
| Bomb Tag | `bomb` | The holder is about 15% faster. Beeps and glow speed up as the fuse runs down. Passing has a short pass-back immunity and shoves the receiver about 4 m. Throws can be charged and bounce. Fuse length comes from the lobby setting (`FUSES`: short 12–20 s, normal 20–30 s, long 25–40 s), then gets 2.5 s shorter after each blast, down to 8–12 s. The blast kills everyone within 4.5 m. |
| Slasher | `slash` | Fuses go to the generator, then the gate opens and survivors escape. The flashlight battery drains in 90 s and flickers below 25%. The heartbeat and the `#terror` edge glow point toward the killer. A "spotted" sting plays when the killer sees you. Stamina is for survivors only. The killer has Sense. |
| Murder | `mur` | Code names and colours. No kill feed. One bystander has a single-shot revolver with a 3 s reload. 5 clues give a bystander a revolver. Shooting an innocent drops the gun and the shooter is blinded and slowed; they don't die. The knife can be thrown and must be picked up again. Footprints are visible only to the murderer. The murderer leaves a blood trail after a kill and can disguise as a body (E). |
| Deathrun | `dr` | Molten Run, Sky Run, Neon Relay and Breakwater. Air strafing and bunny hops, with gain capped at 1.9× run speed. Death works from a raised corridor with a window over each trap. Each trap works once per round. The first runner to reach the end room picks Freerun, Knife, Pistol or Brawl. Duels end after 90 s. |
| Trouble in Terrorist Town | `ttt` | Minimum 3 players. Preparation lasts 15 seconds. Pick up rifles and inspect bodies with E. A detective joins at 4 players. F cycles equipment and Q buys it. Friendly damage costs karma next round. A clean round recovers 75 karma. |
| Flood | `flood` | Minimum 2 players. On Tideway Docks or Copper Gorge, spend 14 credits on a moored 3×3 raft. Choose a part and tap a square to replace it or tap a matching part to refund it. Ready shortens the countdown once everyone agrees. Shoot enemy panels for one point per break. The last player afloat earns five points. At timeout the strongest remaining deck wins, with ties drawn. |
| Trash Compactor | `trash` | Minimum 2 players. The Trashman rotates each round. Aim down into the bin, use F or scroll to select junk and click to launch. Victims win on timeout or once all stock and active projectiles are gone. |
| Guess Who | `gw` | Townsfolk walk, pause, look around, turn, jump and sit. Players sit with X. Hitting a townsperson costs the seeker 10 HP and stuns them for 1.5 s. Hider abilities on keys 1–4: Speed, Smoke, Disguise, Decoy. Stamina is for hiders only. |

The host selects the first map or leaves it random. The host shuffles the compatible pool and publishes the remaining order in `rotation`. Each round consumes one map. Refills avoid immediate repeats, and the round results show the upcoming map.

On touchscreens, push the joystick to the edge to sprint. The in-game menu offers button-only sprint.

Every mode has bots. Flood uses custom swimming and deck movement. Elsewhere, bots use the older `E.move`. Players use `E.pmove`, which has Source-style air control.

## Sound

`LM.sfx` in `src/audio.js`:
- `play(name, vol, pan)` plays a 2D sound.
- `at(name, x, y, z, vol, key)` plays a 3D sound (HRTF, inverse distance, distance lowpass). The key rate-limits per player.
- `listener(x, y, z, yaw, pitch)` is called every frame.
- `room('outdoor'|'indoor'|'hall'|'dark')` changes the reverb.
- Buses are master, sfx, ui, ambience and taunts, with a limiter on master. Volumes are saved in localStorage.

The manifest at the top of `src/audio.js` defines 81 cues. Gameplay and the `#soundboard` use the same 150 samples. Late cues expire. There is no alternate generator in the browser. `LM.sfx.status()` lists playback counts, late cues and failed loads.

The six environment clips load on demand outside the effects manifest. The listener calls `ambience(mapName, roomKind)` and indoor and hall areas attenuate the sound. Passing false fades it out. Audio requires an Ogg Vorbis capable browser. Use the pack or edits paths in `src/audio.js` when changing clips. There is no audio generation step.

In the Prop Hunt lobby every player can audition and choose a manual taunt or Shuffle. The choice is local to the device. Automatic taunts still use the host rotation.

## Choices the owner made

Keep these unless the owner asks otherwise:
- Murder and TTT hide the kill feed and keep dead chat away from living players. TTT masks unconfirmed deaths and scores until the round ends. The shared presence protocol still sends roles to each client, so use trusted groups.
- TTT evidence records store victim, x, z, y, identification flag, attacker, time remaining, weapon and scan flag. Trash projectiles store serial, type, position, velocity and age. Both are published for host migration.
- The stamina bar is only in Slasher (survivors) and Guess Who (hiders). Other modes get free sprint.
- Murder clues were removed once and then brought back: 5 clues give a revolver.
- Only the sheriff's body or a dropped gun gives a gun. There's no crafting.
- Props must rest exactly on surfaces, with no floating props. A disguised player's model sits at the same height as the real prop, and collides using the prop's real rotated box.
- Maps are big, have several floors, and must not flicker. Follow `ENGINE_NOTES.md`.
- Tap Chat in the lobby or the speech bubble during play. T and Enter also open chat. Scroll through up to 50 recent messages, use Send or Enter to send, and use × or Escape to discard a draft. Murder shows code names in chat.

## Known gaps and loose ends

- **Touch:** hold Crouch on phones. It hides while seated, disguised as a prop or spectating. Desktop crouch is Ctrl or C. A page can't block Ctrl+W, so a leave-site prompt shows during online games.
- **Guns:** Murder and duel guns use line of sight, not bullet travel.
- **Slasher:** the killer's red "spotted" glow shows only on the screen of the survivor who was spotted.
- Run `npm test` for transport, Deathrun route, TTT, Trash Compactor and Flood checks.
- **Earlier tests** were run with a headless-browser harness that isn't included. All six modes ran for 30 s with no page errors. Two-player play was tested both on one browser and across two browsers through `server.js`.
- **Self-hosted server:** it holds everyone in one shared lobby, has no accounts and no persistence, and allows up to 64 players (`MAX_PEERS`). Behind a proxy, `/ws` needs WebSocket upgrade passed through.

## Wobble Brawl (in progress)

A Gang Beasts-style physics brawler, built in phases. Phase 1 is a solo sandbox; it isn't in the mode list yet.

- **Try it:** run `node server.js` and open http://localhost:8080/dev/brawl-tuner/. You fight three bots on a test platform. Controls are listed on screen. The tuner panel (T) has live sliders, a collider wireframe and slow motion. Tuned values are saved in the browser, and Copy values puts them on the clipboard.
- **Physics:** Rapier (`@dimforge/rapier3d-compat` 0.21.0) loads from cdn.jsdelivr.net on first use, and steps at a fixed 60 Hz. Each fighter has 11 bodies (pelvis, torso, head, two-part arms and legs; 1.55 m tall, 50 kg) joined by ball joints, with hinge knees and elbows. A fighter's own limbs never collide with each other.
- **Muscles, not animations:** PD torque controllers hold the pelvis, torso and head upright and pose the limbs. A spring under the pelvis gives the bounce, and a sine gait drives the legs. Every muscle is scaled by `muscleScale`: 1 normally, 0.35 when dazed, 0.3 after a dropkick landing, and 0 when knocked out. The PD is semi-implicit and uses each limb chain's real inertia tensor, so stiff settings stay stable.
- **Combat:** tap a mouse button to punch with that hand; hold it to reach and grab. A grab is a Rapier spring joint that lets go above the break force. Both hands on someone plus Space lifts them; a hand on a ledge plus Space climbs. E or F headbutts. Space then Shift in the air dropkicks. Hits cost hidden stability (100); at 0 the fighter is knocked out for 2.5, 4, 5.5 then 7 s. Mashing cuts up to 35% off.
- **Files:** `src/brawl/sim.js` is the physics and rules, with no three.js or DOM, so it can run in Node for a future authoritative server. `bots.js` produces player-style inputs. `view.js` draws, interpolates and hot-swaps models. `audio.js` hooks the cues into `LM.sfx`. `tuner.js` and `sandbox.js` make the dev page. `BrawlAssetManifest.js` (types in the `.d.ts`) is the asset contract.
- **Assets:** drop `assets/brawl/fighter.glb` (rigid parts or a skinned mesh, named after the 11 bodies, standing at the origin facing +Z), `assets/brawl/hats/{id}.glb`, `assets/brawl/arenas/{arena_id}.glb` and `sfx/brawl/{event}.ogg` (or `.wav`). The sandbox mounts them without a reload. Through `server.js` it checks with one request to `/__files` every 3 s; other hosts get backed-off HEAD checks. Until a sound exists, its stand-in from the existing library plays.
- **Sound engine:** `LM.sfx.define(id, def)` adds a cue with a fallback, and `LM.sfx.setFiles(id, files)` swaps in new files.
- **Tests:** `npm install --no-save @dimforge/rapier3d-compat@0.21.0`, then `node tests/brawl.js`. Without the package, that test skips.
- **Next phases:** host-run multiplayer (inputs packed with `LM.Brawl.packInput`; snapshots of all 11 bodies at 20 Hz, interpolated), the three arenas with hazards, the first-to-3 round loop and the kill-cam.

## Ideas not started

- An in-round hold-F shortcut for the existing lobby taunt picker.
- Server-side room passwords or kicking.
- Ragdoll physics in place of the topple animation. Wobble Brawl's `src/brawl/sim.js` could supply it.
