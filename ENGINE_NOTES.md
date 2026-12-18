# LarpMod engine notes (src/core.js)

## Flicker (z-fighting)

Flicker happens where two faces that point the same way lie in the same plane and overlap, with different
materials. Typical cases: a floor slab whose top is level with another slab, a stripe or trim box flush with a
wall face, two walls whose ends overlap, a ceiling plane at the height of an upper wall's base, plaster facings,
and props standing on a surface.

What `E.loadMap` now does (visual meshes only, colliders are never changed):

- **Map boxes** are collected and "declashed" before meshes are built. For each axis and face direction, the
  smaller of two clashing faces is moved by a few millimetres (6 mm in x/z, 10 mm in y). A box that sits inside
  another one along that axis (a stripe, a facing, a slab) is pushed outward; otherwise the smaller face is pulled
  in. Faces of the same colour and kind are left alone (they look the same, so they can't flicker).
- **Ceilings** take part in the same pass, so a ceiling plane never shares a plane with a wall or floor.
- **Ceiling light panels** sit just under the ceiling instead of in it.
- **Props**: the parts of each prop type are declashed against each other once (3 mm), and a placed prop is
  nudged 6 mm off any map face it would be coplanar with (its collider and stored position don't move).
- **Traps**: drop slabs, stripes, spike grates and crush posts are offset from the floor they are set in.
- **Camera near plane** went from 0.05 to 0.1 (far stays 400), which doubles depth precision everywhere.

What authors should still avoid:

- Two boxes of different colour sharing a face over a large area on purpose (e.g. a rug exactly at floor top):
  give the top one 1–2 cm of height instead.
- Overlapping coloured boxes deeper than a few cm in the same plane: the fix only moves faces by millimetres, so
  geometry that really interpenetrates still shows both colours where it crosses.
- Very thin parts (under 5 mm): they are not pulled in, only pushed out.
- Props should stand on the real top of the floor they are on (e.g. y = 0.04 on a 4 cm slab, not y = 0).
- Ceiling colliders are 0.3 m solid slabs. Don't put one over a stairwell: it blocks the stairs, and bots (and
  players) can't get up. The top of a ceiling collider (H + 0.3) is the walkable floor height above it.

Remaining coplanar pairs on the current maps are only downward faces resting on something (the bottoms of props,
trunks and slabs). Those can't be seen, so they don't flicker.

## Stairs, ramps and floors

- A body steps up at most **STEP = 0.42 m** at a time. Anything taller is a wall.
- A floor needs **1.9 m** of headroom to count as walkable for bots (bodies are 1.8 m).
- Recommended step: **0.3 m rise, 0.35–0.4 m run**. Steps can be solid boxes from the ground or floating boxes.
- Make stairs at least **1.2 m wide** (1.5 m is better) and leave 1 m clear at the top and bottom. Bots only
  climb stairs from the front; they won't climb onto a step from its side if the next step is in the way.
- Ramps (sloped runs of thin boxes, or a stack of shallow steps) are fine up to about 35°.
- Bodies reach about 0.25 m (0.7 × radius) for ground, so a gap between two floor pieces under ~0.45 m is
  walked over; wider gaps have to be jumped, and bots won't path across them.

## Bot paths: layered nav grid

Each 0.5 m column holds one node per surface a body can stand on (the ground, floors, stair steps, roofs), found
the same way `E.move` finds ground. Nodes link to their 8 neighbours. A link with a height change is only kept when
a simulated body (same push and step rules as `E.move`) really gets from the lower end to the higher one, so
stairs are entered from the front. Gates are ignored (they move); traps and ceilings don't block. The grid is
built on the first query after `loadMap` (about 5–70 ms on the current maps, 94 ms for a 120 × 120 m test map with
2977 colliders); a query takes about 0.1–3 ms (max ~12 ms on the largest maps).

### API

```js
E.path(ax, az, bx, bz, ay, by)   // -> [[x, z, y, tight], ...] or null
```
- `ay`, `by`: heights of the two ends (the y of the floor the body stands on / the goal floor). Optional; default
  0, i.e. the level nearest the ground.
- Each point is `[x, z, y, tight]`: `y` is the height of the floor at that waypoint, `tight` is 1 where the
  waypoint is next to a wall, step or edge (pass close to it). The last point is exactly `[bx, bz, y]` when b is
  reachable; if b itself can't be reached, the path ends at the nearest reachable node instead.
- Waypoints are dense on stairs (every 0.5 m) and sparse on open floor.

```js
E.pathNext(body, P, i)           // -> index of the waypoint to head for
```
- Call it every frame with the body (`{x, z, y}`) and the current index; steer toward `P[result]`.
- It passes a waypoint within 0.35 m (0.25 m where the path climbs, drops or is tight), and only once the body is
  on that waypoint's level. Following a path this way got 100% of ground-to-upper-floor walks on every map tested;
  the old "skip when within 0.55 m" rule cuts corners at stairs and fails on them.

```js
E.navOk(x, z, y)                 // -> true when a body standing at height y (default 0) there is on a walkable node
E.groundBelow(x, z, y)           // -> height of the highest surface at or below y + 0.1 under x, z
                                 //    (0 if none; -1e9 on pit maps)
E.freeSpot(rand, rad, area, opts) // -> [x, z, y]
```
- `freeSpot` picks a random free spot spread over every walkable floor (bigger floors get more spots), only on
  floors that connect to the main walkable area (or to a set spawn). `area`: `[x1, x2, z1, z2]` (default: the
  map's roam area). `opts`: `{ground: true}` for the ground level only, or `{minY, maxY}` for a height band.
  It respects `def.exitZ` and pits. On single-level maps it returns the same x, z sequence as before, with y = 0.
- Generated spawns (maps without `spawns`) are now `[x, z, y]`.

### What modes.js / ui.js should do

- Bots: `ai.path = E.path(b.x, b.z, tx, tz, b.y, ty)` and each frame `ai.pi = E.pathNext(b, ai.path, ai.pi)`,
  then steer toward `ai.path[ai.pi]`. Keep the goal's height `ty` with the goal (from `freeSpot`, a spawn or the
  target body's `y`).
- Spawns: set `b.y = s[2] || 0` from the spawn; for the player put it in `sp[3]` (ui.js already reads it).
- Wander / loot / NPC spots: use all three values from `E.freeSpot`. Things that should stay on the ground can use
  `E.freeSpot(rand, rad, null, {ground: true})`. Store loot as `[x, z, y]` and render it at that y.
