# LarpMod: project handoff

For the person taking over the whole project: code, art, audio, testing and hosting. Written 28 December 2026 against commit `5ed6dde` plus uncommitted work.

**Labels:** **Verified** means checked while writing this. **Reported** means it comes from earlier notes or work sessions. **Unknown** means nobody has confirmed it.

## 1. Read this first

- LarpMod is a browser 3D multiplayer party game: **10 modes, 51 maps**, desktop and phone. It is plain JavaScript with Three.js r128, no build step and server dependencies on Rapier and Three.js.
- **The newest work is not on GitHub.** 19 modified and 3 untracked files exist only in the owner's folder, plus this guide. A fresh clone misses all of it. See section 2.
- **Treat a push to `master` as a production release.** Railway has been deploying `master` commits.
- Automated tests pass. The newest work has **not** been played live with people, listened to, or reviewed on screen.
- The planned clay/fantasy look for Bomb Brawl is **deferred**. Keep the current art until you start it, then use original designs.

**First day**

1. Get the full folder and the external files (section 2).
2. Run the game and the tests (sections 3 and 5).
3. Commit the pending work to a branch as a safe baseline.
4. Get GitHub and Railway access from the owner (section 6).
5. Start at the top of section 11.

**Other docs**

| File | Use it for |
| --- | --- |
| `HANDOFF.md` | Detailed rules, network formats and design decisions for every mode |
| `ENGINE_NOTES.md` | Map geometry, stairs and bot paths. Read it before editing maps |
| `BOMB_BRAWL_VISUAL_HANDOFF.md` | Detailed plan for the deferred Bomb Brawl art |
| `SOUND_CREDITS.md` | Source of every sound |
| `README.txt` | Hosting, GitHub Pages and vote-to-remove setup |

## 2. What to transfer

### The project folder

Copy the **entire `LarpMod` folder, including the hidden `.git` folder**. It is about 83 MB. Zip it or use a drive; don't rely on a clone. Then check it:

```
git status --short
git log -1 --oneline
```

Expect `5ed6dde` and 23 entries: 19 modified, 4 untracked. Do not run `git reset --hard`, `git checkout .`, `git restore .` or `git clean` before that work is committed.

| Uncommitted work | Files |
| --- | --- |
| Bomb Brawl physics, view, client | `src/bomb/sim.js`, `view.js`, `client.js` |
| Chaos Jenga scenery and launcher fix | `src/jenga/maps.js`, `props.js` |
| Slasher wall details | `src/night.js` |
| Round-one controls card | `src/ui.js`, `index.html` |
| Audio | `src/audio.js`, `audio/local-bank.js`, `audio/arena/`, `tools/taunt-audio.py`, `SOUND_CREDITS.md` |
| Tests | `tests/audio.js`, `bomb.js`, `bomb-mode.js`, `client.js`, `jenga-view.js` |
| **Untracked, easiest to lose** | `audio/ctx/bomb_fuse.ogg`, `tools/fuse-audio.py`, `BOMB_BRAWL_VISUAL_HANDOFF.md`, `PROJECT_HANDOFF.md` |

`audio/ctx/bomb_fuse.ogg` is a required game sound. Commit it together with `src/audio.js`, `audio/local-bank.js` and `index.html`.

### Files outside the repo

All were present on the owner's PC. The game runs without them; they are source material.

| Item | Location on the owner's PC | Needed for |
| --- | --- | --- |
| `CTX AUDIO (1)` (1.9 GB) | Downloads | Rebuilding effects. Every source named in the credits is there |
| `taunt_audios` (3 MB) | Downloads | Rebuilding taunts |
| `LarpMod-Art-Handoff` (10 MB; also a `.zip`) | Downloads | Art direction and its three reference images |
| `Bomb_Brawl.txt`, `Chaos_Jenga.txt` | Downloads | The owner's original rules for both modes |
| Bomb Brawl reference screenshots | `%USERPROFILE%\.t3\userdata\attachments`: five PNGs starting `cb1ebeed-`, saved 28 Dec 19:52 to 19:53 | Camera and arena feel. One was opened and is a hockey arena; the time matches the owner's message about references |
| `LarpForceHeroes` | OneDrive, `Desktop\claudeStuff` | Optional separate project used as an art reference. Skip `node_modules` and `dist` |

There are no layered art files in the repo. It has 30 finished `.webp` textures in `assets/world/`, and models are built in code. Whether original texture sources or prompts exist is **unknown**; ask the owner.

### Access to request

- Write access to `github.com/schizo07/LarpMod`, which is currently a **public** repo.
- Membership of the Railway project, plus the live game address.
- Share any private values through a password manager. Never put them in the repo or chat.

## 3. Setup and running

**Needs:** Git, a modern browser with Ogg Vorbis support, internet access and Node.js. Use Node 22+ with npm.

```
cd path/to/LarpMod
npm ci
npm start
```

Open **http://localhost:8080**. Press Ctrl+C to stop. If the port is busy:

```
# PowerShell
$env:PORT=3000; node server.js

# macOS, Linux or Git Bash
PORT=3000 node server.js
```

- **Verified:** the server serves the page and new fuse sound, and relays position updates between two WebSocket clients.
- Opening `index.html` directly is documented for bot practice. Multiplayer needs the server.
- Three.js loads from cdnjs. Wobble Royale and Chaos Jenga load the Rapier physics engine from jsDelivr, with unpkg as backup. Fonts come from Google.
- Physics tuning page: `http://localhost:8080/dev/brawl-tuner/`.
- `#soundboard` on the game address opens the sound test board (reported).

## 4. Multiplayer

1. Start the server. The home screen should say **Online**.
2. Create a room and share its code. Everyone must use the same server address.
3. Same Wi-Fi: friends open `http://YOUR-PC-IP:8080`. Allow Node.js through Windows Firewall on private networks.
4. Internet: use the Railway address, or another Node host with WebSocket support on `/ws`.

To test alone, open a normal window and a private window, host in one and join from the other. Keep both visible, since browsers slow hidden tabs.

**How it works**

- All ten online modes run in server workers. The room owner keeps lobby controls. When they leave, another player receives those controls and the worker continues.
- Local games still use browser simulation. The server allows six concurrent physics rooms by default, configurable via MAX_PHYSICS_ROOMS.
- `MAX_PEERS` defaults to 64 connections per server. Rooms live in memory, so a restart drops everyone.
- Hidden roles are sent to every browser. An edited page can reveal them, so play with people you trust.
- A static copy can use another server: `https://SITE/?server=wss://SERVER`.

## 5. Testing

One-time setup from the project folder. `node_modules` is ignored by Git.

```
npm install --no-save @dimforge/rapier3d-compat@0.21.0 three@0.128.0
```

**Without Rapier, Wobble Royale and Chaos Jenga tests skip instead of failing.** Later `npm install` commands may remove these unsaved packages; run the line again if so.

```
npm test

node tests/client.js three
node tests/art.js three
node tests/effects.js three
node tests/ragdoll.js three
node tests/brawl-view.js three
node tests/jenga-view.js three
node tests/relay.js
```

`npm test` runs 16 suites one after another, about 5 minutes. The other seven are **not** included in it.

Quicker checks while working:

| Changed | Run |
| --- | --- |
| Bomb Brawl | `node tests/bomb.js rules`, `node tests/bomb-mode.js`, `node tests/client.js three bomb` |
| One Bomb Brawl arena | `node tests/bomb.js bbyard` |
| Chaos Jenga | `node tests/jenga.js rules`, `node tests/jenga-view.js three` |
| Worst Neighbours Ever | `node tests/hood.js rules`, `node tests/hood.js events`, `node tests/hood-view.js three` |
| Slasher map | `node tests/slasher.js camp`, `node tests/client.js three slash` |
| Prop Hunt map | `node tests/prophunt.js manor` |
| Audio | `node tests/audio.js` |

**Results on 28 December (verified)**

- All 16 `npm test` suites passed, run individually with Rapier installed.
- `art`, `effects`, `ragdoll`, `brawl-view`, `jenga-view` and `relay` passed.
- `client.js` passed when run separately for each mode key. For `trash` it draws nothing extra; `jenga-view.js` covers that mode.
- The install line above worked in a clean copy, along with a sample of the suites.
- `ragdoll.js` failed once in that copy, then passed 24 of 24 reruns. It uses unseeded randomness. The cause was not found, so note the message if it returns.
- `node tools/world-bank.js --check` **fails on this Windows copy**. All 30 images match; the file only has Windows line endings. It is not a missing texture.

These tests use simulated screens and audio. They cannot judge looks, sound balance, real network delay or phone comfort.

## 6. Railway deployment

| Fact | Status |
| --- | --- |
| Railway deploys this repo; GitHub shows `5ed6dde` deployed successfully on 28 Dec at 15:20 UTC | Verified |
| `master` commits have been deployed on 26, 27 and 28 December | Verified |
| Start command is `npm start`, which runs `node server.js`; the server reads `PORT` | Verified in code |
| There is no Railway config file or Dockerfile, so settings live in the dashboard | Verified |
| Server region is EU West | Reported by the owner |
| Live address, plan and limits, exact auto-deploy setting, variables currently set | **Unknown** |

An old chat mentions `larpmod-production.up.railway.app`. It was only an example and returns 404. Get the real address from Railway under **Settings > Networking**.

**Release steps**

1. Work on a branch and run all tests.
2. Commit every related file, including untracked audio.
3. Do a two-browser check locally.
4. Merge and push to `master` when nobody is playing. A deploy restarts the server.
5. In Railway, wait for success and read the logs for `LarpMod is running`.
6. Open the live address, confirm **Online**, and join one room from two devices.

**Roll back:** redeploy the previous good deployment in Railway, or `git revert` the bad commit and push. Neither was tested here.

**New Railway project:** choose Deploy from GitHub repo, select this repo and `master`, then generate a public domain. No database is needed.

| Variable | Purpose |
| --- | --- |
| `PORT` | Read by the server; Railway normally supplies it |
| `MAX_PEERS` | Optional connection limit, default 64 |
| `LM_VERIFY_CODES` | Optional private codes that enable vote-to-remove. See `README.txt` |

**Keep one server instance.** Rooms are held in one process, so players on separate copies would not see each other.

The server also exposes project files such as this guide, `HANDOFF.md` and `server.js` to anyone with the address. Keep private information out of the folder.

## 7. Code map

Scripts are plain globals under `window.LM`, loaded in the order at the bottom of `index.html`. Order matters. A new script must be added there.

```
Online physics modes use ui.js -> net.js -> server.js -> physics-rooms.js -> physics-worker.js
Walking modes use physics-walk.js and the shared core.js collision world.
Worker snapshots -> server.js -> net.js -> all players, including the owner.
```

| Area | Files |
| --- | --- |
| Server, vote-to-remove | `server.js`, `moderation.js` |
| Page, menus, HUD styling | `index.html` |
| Input, camera, HUD, main loop | `src/ui.js` (largest file) |
| Shared rules and settings | `src/modes.js` |
| Connection and room sync | `src/net.js` |
| 3D engine, movement, characters, guns | `src/core.js`, `src/wardrobe.js` |
| Effects and death ragdolls | `src/effects.js`, `src/ragdoll.js` |
| Sound | `src/audio.js` |
| Base maps and props | `src/maps.js`, `maps2.js`, `maps3.js`, `props.js` |
| Map scenery | `src/night.js` (Slasher), `orbit.js`, `mall.js`, `school.js`, `polar.js` and similar |
| Prop Hunt | `src/prophunt.js`, plus `modes.js` |
| Guess Who | `src/guesswho.js`, `guesswho-ui.js` |
| Snowball Fight | `src/snow.js` |
| Wobble Royale | `src/brawl/` |
| Bomb Brawl | `src/bomb/`: `sim` physics, `arenas`, `games`, `bots`, `mode` rules, `view` models, `client` screen |
| Chaos Jenga | `src/jenga/`: `sim`, `maps`, `props`, `mode`, `client` |
| Asset builders | `tools/` |

**Rules that prevent expensive bugs**

- Online server physics is authoritative. Visual changes must not alter hitboxes or rules.
- Seeded layouts must produce the same result on every page.
- Bomb Brawl snapshots must stay under 4 KB. The server allows 16 KB per player.
- Keep old internal keys: `trash` is Chaos Jenga and `brawl` is Wobble Royale.
- Clean up map geometry and textures when switching maps.

## 8. Modes, controls and status

Common desktop controls: WASD move, mouse look, Space jump, Shift sprint, C or Ctrl crouch, Tab scores, T or Enter chat, Esc release mouse. Exceptions are listed. Phones use a left stick, drag to look and labelled buttons.

| Mode (key) | Goal | Main controls | Maps |
| --- | --- | --- | --- |
| Prop Hunt (`ph`) | Hide as objects or hunt them | **Prop:** E copy, R lock, G taunt wheel, F random taunt. **Hunter:** LMB fire, R reload, 1-3, F or wheel weapon | 6 |
| Bomb Brawl (`bomb`) | 15 mini-games, up to 8 players | WASD or arrows, Space jump or wriggle free, LMB/J punch, E/K pull bomb then throw, RMB/L grab then throw. Fixed camera | 9 |
| Slasher (`slash`) | Repair generators, open an exit, escape | E repair, rescue or open. Space vault or drop pallet, F torch, Q ability. **Killer:** LMB strike, Space vault or break pallet, Q ability | 5 |
| Murder (`mur`) | Find the hidden killer | **Killer:** R show or hide knife, LMB stab, RMB/F throw, E take identity. **Bystander:** LMB fire when armed | 8 |
| Deathrun (`dr`) | Runners pass traps set off by Death | Space jump or bunny hop. **Death:** E or LMB trap. First finisher picks a finale with 1-4; LMB attacks in duels | 9 |
| Dodgeball (`dodge`) | Teams throw pies | E take pie at your table, LMB throw | 1 |
| Snowball Fight (`snow`) | Last one standing in a shrinking zone | E scoop or use lift, hold LMB and release to throw, RMB/F cancel, 1 drink slot, LMB drink | 2 |
| Wobble Royale (`brawl`) | Physics wrestling on collapsing arenas | Hold LMB/RMB for each arm and flick mouse to swing. Both arms + Space lift, E/F headbutt, Shift in air dropkick | 5 |
| Worst Neighbours Ever (`hood`) | Last one standing on a street of floating lots, 17 kinds of street voted for between rounds, about 105 events that pile up | LMB/E use what you hold. **Crane:** mouse aim, LMB fire, Q/F or wheel change prop | 3 |
| Chaos Jenga (`trash`, hidden) | One attacker knocks everyone off a tower | **Attacker:** A/D slide, W/S height, mouse aim, hold LMB and release, Q/F or wheel change prop. **Survivor:** move, sprint, jump | 4 |
| Guess Who (`gw`) | Blend in with villagers and do jobs | **Hider:** E job or hideout, Q next job. **Hunter:** hold Shift to aim, LMB fire | 4 |

**Status**

- All ten are playable and have bots. Their automated checks pass.
- **Newest and least proven:** Bomb Brawl, Chaos Jenga and the redesigned Slasher, all from 28 December.
- **Bomb Brawl playlists:** Teams, Free-for-all and Co-op. Games are Deathmatch, Elimination, Capture the Flag, Assault, Conquest, King of the Hill, Keep Away, Hockey, Football, Race, Meteor Shower, Onslaught, Runaround, Ninja Fight and The Last Stand.
- **Chaos Jenga:** 2 to 24 players. Reaching the hole under the tower wins the round for all survivors.
- **Slasher:** six survivors and four slashers with their own abilities, picked before the match. Survivors are third person.
- Trouble in Terrorist Town, Bomb Tag and Trash Compactor were removed or replaced. Don't restore them from old notes.

## 9. Style and owner decisions

- **Overall look:** an inked, illustrated action game. Use strong silhouettes, clear color blocks, layered backgrounds, believable wear and readable routes. Each map needs its own identity.
- **Bomb Brawl:** fixed high camera, bright readable action, lively fighters, BombSquad-like combat depth. The owner called the current look dull. The future direction is tactile handmade clay in a toy fantasy world. The owner once asked for a 1:1 copy; the current instruction is **original art**, so use the references for feel, not for copied characters, layouts or assets.
- **Wobble Royale models:** the owner likes these. Leave them alone unless asked.
- **Never let art reveal** a hidden killer, a disguised prop or a Guess Who hider.
- Keep Murder's kill feed hidden, props resting on surfaces, and mobile controls working.
- Slashers see machines only as On or Off, without percentages.
- The Fukumanige sound belongs on the taunt wheel only, not on kills.
- Fall screams and the personal kill pump have been removed.

## 10. Current work and known issues

### Finished in the uncommitted work

| Change | Automated check | Still needs |
| --- | --- | --- |
| Removed the giant black X across the Jenga launcher view. A colour value was being used as a size | Yes | A look on all four maps |
| No automatic scream or pump on death | Yes | Listening |
| Real burning fuse sound that follows bombs and stops on explosion | Yes | Listening with several bombs |
| Running turns add power to punches; normal hits are softer; double knockback removed | Yes | Human balance test |
| Frozen players topple, slide and can fall off edges | Physics only | Ice visual fix below |
| A cursed player explodes on touching someone, even through a shield | Yes | Live test |
| Active limbs, tumbling and get-up animation | Yes | Visual review |
| New scenery in Bomb Brawl, Jenga and Slasher | Geometry only | Visual and performance review |
| Six-second controls card in round one, by role and device | Yes | Phone layout review |

### Known issues

1. **Ice does not follow a frozen, tumbling fighter.** In `src/bomb/view.js`, `V.man` attaches the cube to `g` while the body turns under `tilt`.
2. Chaos Jenga guests feel their ping plus about 0.1 s because movement is not predicted. Bots don't vote, and may fall by accident.
3. Friends in Morocco have reported ping trouble with the EU West server. The current state is unknown. Check both server distance and the room host's PC.
4. A Wobble Royale bot match on the Grinder arena failed once earlier, then passed (reported). It passed here.
5. Real phone behaviour is largely untested.
6. **Audio rights are unclear.** The CTX pack and supplied taunts have no license details, and some clips came from other games. They are already in a public repo. Settle this before any wider or commercial release.
7. The repo has no license file.
8. Parts of `HANDOFF.md` are older than the code, including its script order summary. Trust `index.html`, the code and the tests.

## 11. What to do next

**Priority 1: secure and prove what exists**

1. Commit all pending work to a branch, with the fuse files and `index.html`.
2. Fix the ice visual. Attach it to `tilt`, match fighter size, and hold a compact pose while frozen. Restore normal movement on thaw.
3. Play Bomb Brawl, Chaos Jenga and Slasher with real people. Tune punches, sound volume and launcher feel.
4. Test on one Android phone and one iPhone.
5. Release using section 6.

**Priority 2: improve play**

6. Reduce guest delay in Chaos Jenga. Measure before changing the network code.
7. Test distant players with different room hosts, then consider another server region.
8. Check frame rate with eight Bomb Brawl players and a full Jenga tower.
9. Find the cause of the rare `ragdoll.js` failure.

**Priority 3: deferred Bomb Brawl art**

10. Prototype **one original fighter** at match scale, then add expressive motion.
11. Prototype **Timber Yard (`bbyard`) and Lantern Isles (`bbisles`)** and get the owner's approval.
12. Only then restyle the other seven arenas. Follow `BOMB_BRAWL_VISUAL_HANDOFF.md`.

**Later:** room passwords, audio replacements with clear rights, and a refreshed `HANDOFF.md`.

### Changing sounds and textures

Audio scripts need Python with `numpy`, `scipy` and `soundfile`. Run from the project root and point at the external folders:

```
python tools/fuse-audio.py "path/to/CTX AUDIO (1)"
python tools/taunt-audio.py "path/to/taunt_audios" --effects-only
node tools/local-audio.js
node tests/audio.js
```

- **Always run `local-audio.js` after any sound change.** It rebuilds `audio/local-bank.js` and updates the version in `index.html`. Commit them together and update `SOUND_CREDITS.md`.
- The scripts overwrite game sounds, so commit first. They were read but not rerun for this guide.
- After changing a `.webp` texture, run `node tools/world-bank.js`.

## 12. Acceptance checks

**Transfer**
- [ ] `git status` shows the expected files, and `audio/ctx/bomb_fuse.ogg` exists.
- [ ] The game runs on the new machine and shows **Online**.
- [ ] GitHub, Railway and the live address are accessible.
- [ ] The external folders were copied and opened.

**Every release**
- [ ] All suites in section 5 pass with Rapier installed and nothing skipped.
- [ ] Two browsers can join, play a round, change mode and return to the lobby.
- [ ] The game continues after the host leaves.
- [ ] No red errors appear in the browser console.
- [ ] Desktop and a real phone can both control the changed mode.
- [ ] After deploy, two devices can join the same live room.

**Current work**
- [ ] No black X appears in the launcher view on Classic, Moon, Volcano or Winter.
- [ ] A running spin punch is clearly stronger than a standing punch without being an instant win.
- [ ] A frozen fighter slides, can fall off, and stays inside the ice until it shatters or thaws.
- [ ] A cursed player explodes on contact, shielded or not.
- [ ] Fuse sounds follow bombs, stop on explosion and stay comfortable with four active.
- [ ] Screams play once, only on fatal falls, and other players can hear them.
- [ ] The controls card appears only in round one and doesn't block phone play.

**New art**
- [ ] It is original, reads clearly with eight players, and keeps edges, holes and teams obvious.
- [ ] Hitboxes, walkable surfaces and camera framing are unchanged.
- [ ] Switching maps repeatedly doesn't steadily use more memory.
- [ ] The owner has approved the prototype before it is applied everywhere.
