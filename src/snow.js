// Snowball Fight: the map, the host's rules and the drawing for one mode, kept in one file.
// Loads after modes.js (it registers itself with H.addMode) and before ui.js (which calls LM.snow).
//
// Published state:  rings [[x, z, r], ...] the safe zones, first to last
//                   snow  [[id, x, z, y, amount, most], ...] snow piles: small ones hold 4, the fixed drifts hold 10
//                   balls [[id, owner, stacks, x, y, z, vx, vy, vz, power, size], ...] snowballs in the air
//                   items [[id, x, z, y, kind], ...] pickups: 0 cola, 1 potion
//                   zend  seconds left on the clock when the round finished
// Player fields:    ball stacks in hand, dig seconds left of a scoop, aim 1 while winding up a throw,
//                   rag / inv / slow seconds left of being knocked over, untouchable and icy,
//                   fx '' 'ghost' 'tiny' or 'huge' and fxT its seconds left, soda health a cola still has to give,
//                   cola, potion 1 if carried (never both), hold 0 snow, 1 cola, 2 potion, drink seconds left of a drink
//                   hits [[who, round time], ...] the last snowball from each player, for storm knockouts and assists
//                   lifts [round time each lift was last sent up, or -1]
// Actions:          ['scoop', pileId]  ['aim', 1 or 0]  ['snow', yaw, pitch, power 0-1]
//                   ['hold', 0-2]  ['drink', 1 or 2]  ['lift', index]
// Events:           ['sb', thrower, victim, stacks, healed, damage (0: untouchable), knocked over for s, push x, push z, x, y, z]
//                   ['it', player, kind] picked up  ['dk', player, kind, effect] finished drinking
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, H = LM.H;

  // ---------- numbers to tune ----------
  const S = {
    damage: [0, 10, 15, 20, 25],      // by stacks
    heal: [0, 2, 3, 4, 5],            // by stacks, for the thrower
    radius: [0, .11, .155, .2, .25],  // snowball size in metres
    max: 4,
    dig: 1.15,                        // seconds to scoop one stack
    small: { max: 4, grow: 4, form: 6 },   // small piles: most stacks, seconds per stack, seconds between new piles
    drift: { max: 10, grow: 8 },           // the big fixed drifts: most stacks, seconds per stack
    charge: .95,                      // seconds of holding for a full-power throw
    hold: 5,                          // how long a full charge can be held before it flies by itself
    slowest: 24, fastest: 76,         // throw speed in m/s, a tap to a full charge
    gravity: 10,
    // being hit: each grows with force, 0-1, which comes from the throw's power and the stacks
    push: [8, 20], down: [.6, 1.5],   // shove in m/s, seconds on the floor: [least, extra at full force]
    safe: .9,                         // seconds of protection after getting up
    ice: [1.6, 1.4], icy: .55,        // seconds of slowness after getting up, and how slow
    // pickups: seconds between them [least, most], how many at once, the share that are colas and the share indoors
    items: { every: [13, 22], most: 4, cola: .6, inside: .5, soda: 10, sodaRate: 2, last: 15, drink: 3 },   // drink: seconds it takes
    size: { tiny: .55, huge: 1.5 }, ballSize: { tiny: .6, huge: 1.8 }, hurt: { tiny: 1.5, huge: .6 },
    ghost: .1,                        // how solid a ghost looks: 1 is fully visible
    ringSize: [54, 38, 21, 10, 0],    // safe zone radius at each stage
    score: { hit: .5, full: 1, knockout: 3, assist: 1, survive: 5 },   // full: a hit with all four stacks
    credit: 10, helped: 20,           // seconds after your hit that a storm death is your knockout, and that a knockout is your assist
    calm: 60,                         // seconds before the zone first shrinks
    close: .7,                        // after the calm it shrinks at one steady speed, never stopping, and is gone after this share of the time left
    storm: [2, 2, 3, 4, 6],           // health lost per second outside, at each stage
  };

  const r3 = v => Math.round(v * 1000) / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const forceOf = (n, power) => .45 * power + .55 * (n - 1) / 3;
  const { ev, end, where, steer, idle, aliveIds, rand, shuffle, r1, r2 } = H.kit;

  // ---------- maps with more than one level ----------
  const levels = () => E.world().def.levels || null;
  const levelOf = y => { const L = levels(); return L && y > L[1] - 1.3 ? 1 : 0; };
  // under a roof? On a map with an underground, that is part of the playground, so it does not count.
  const covered = (x, y, z) => !levels() && !!(E.roofAbove && E.roofAbove(x, y || 0, z));
  function openFloor(rad, area) {
    const L = levels();
    if (!L) return E.freeSpot(Math.random, rad, area, { ground: true });
    for (let i = 0; i < 12; i++) { const p = E.freeSpot(Math.random, rad, area); if (L.some(y => Math.abs(p[2] - y) < .1)) return p; } // not on a stair
    return [999, 999, 0];
  }
  // A lift waits at the bottom until someone inside presses its button. The host stores when that was,
  // and every page works out the height from the round clock.
  const LIFT = { move: 2.5, stay: 3 };
  function liftY(time, sent) {
    const [lo, hi] = [.12, levels()[1]], t = sent >= 0 ? time - sent : -1;
    const k = t <= 0 ? 0 : t < LIFT.move ? t / LIFT.move : t < LIFT.move + LIFT.stay ? 1 : Math.max(0, 1 - (t - LIFT.move - LIFT.stay) / LIFT.move);
    return lo + (hi - lo) * k * k * (3 - 2 * k);
  }
  function lifts(time, sent) {
    const W = E.world();
    if (!W.def.lifts) return [];
    if (!W.snowLifts) W.snowLifts = W.def.lifts.map(([x, z, w]) => { const c = { minx: x - w / 2, maxx: x + w / 2, minz: z - w / 2, maxz: z + w / 2, miny: 0, maxy: .12, gate: 1, k: 'metal' }; W.col.push(c); return { x, z, w, c }; });
    W.snowLifts.forEach((l, i) => { l.y = liftY(time, sent ? sent[i] : -1); l.busy = l.y > .125 || (sent && sent[i] >= 0 && time - sent[i] < .2); l.c.maxy = l.y; l.c.miny = l.y - .25; });
    return W.snowLifts;
  }
  // the lift a body is standing on, or -1
  const liftUnder = (b, list) => list.findIndex(l => b.x > l.c.minx && b.x < l.c.maxx && b.z > l.c.minz && b.z < l.c.maxz && Math.abs(b.y - l.y) < .5);
  const roundTime = (s, rem) => s.ph === 'pre' ? 0 : s.cfg.snow.time - (s.ph === 'end' ? s.zend || 0 : rem);
  // Keep a body standing on a lift that moves. Once on, it stays on until it jumps or walks off, even if frames are slow.
  function ride(b, list) {
    for (let i = 0; i < list.length; i++) {
      const l = list[i];
      if (b.x < l.c.minx - .2 || b.x > l.c.maxx + .2 || b.z < l.c.minz - .2 || b.z > l.c.maxz + .2 || (b.vy || 0) > .2) continue;
      if (Math.abs(b.y - l.y) < (b.lift === i ? 3 : .4)) { b.y = l.y; b.vy = 0; b.lift = i; return true; }
    }
    b.lift = -1;
    return false;
  }

  // ---------- the storm ----------
  // Where the safe zone is with rem seconds left. The host and every page work it out from the same numbers.
  function zone(s, rem) {
    const R = s && s.rings;
    if (!Array.isArray(R) || !R.length) return null;
    const total = s.cfg.snow.time;
    if (s.ph === 'pre') rem = total;
    else if (s.ph === 'end') rem = s.zend || 0;
    const t = Math.max(0, total - rem);
    // one steady speed all the way: each step takes as long as the size it has to lose
    const whole = (total - S.calm) * S.close, lose = R[0][2] - R[R.length - 1][2];
    let from = S.calm;
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i], b = R[i + 1], to = from + whole * (a[2] - b[2]) / lose;
      if (t < to) {
        const k = Math.max(0, (t - from) / (to - from)), moving = t >= S.calm;
        return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, r: a[2] + (b[2] - a[2]) * k,
          next: b, moving, left: (moving ? S.calm + whole : S.calm) - t, stage: i, dmg: S.storm[i] };
      }
      from = to;
    }
    const n = R.length - 1;
    return { x: R[n][0], z: R[n][1], r: R[n][2], next: null, moving: false, left: 0, stage: n, dmg: S.storm[n] };
  }
  const outside = (z, x, y) => !!z && Math.hypot(x - z.x, y - z.z) > z.r;

  // On a map with lifts the zones close in on one of them, so the last fight is around it.
  function liftRings(size, b) {
    const lifts = E.world().def.lifts, [lx, lz] = lifts[Math.floor(Math.random() * lifts.length)];
    const near = (x, z, d) => { const a = rand(0, Math.PI * 2), k = Math.sqrt(Math.random()) * d; return [x + Math.cos(a) * k, z + Math.sin(a) * k]; };
    const c4 = [lx, lz], c3 = near(lx, lz, 2);
    for (let n = 0; n < 5000; n++) {
      const c2 = near(c3[0], c3[1], size[2] - size[3]), c1 = near(c2[0], c2[1], size[1] - size[2]);
      if (Math.hypot(...c1) > size[0] - size[1] || Math.max(Math.abs(c2[0]), Math.abs(c2[1])) + size[2] * .7 > b[1]) continue;
      return [[0, 0], c1, c2, c3, c4].map((c, i) => [r1(c[0]), r1(c[1]), size[i]]);
    }
    return [0, .35, .7, 1, 1].map((k, i) => [r1(lx * k), r1(lz * k), size[i]]);
  }
  function makeRings() {
    const b = E.world().bounds || [-47, 47, -47, 47], fit = Math.min(1, (b[1] + .4) / 48), size = S.ringSize.map(v => v > 20 ? r1(v * fit) : v), list = [[0, 0, size[0]]];
    if (E.world().def.lifts) return liftRings(size, b);
    for (let i = 1; i < S.ringSize.length; i++) {
      const [px, pz, pr] = list[i - 1], r = size[i];
      let x = px, z = pz;
      for (let n = 0; n < 60; n++) {
        const a = rand(0, Math.PI * 2), d = Math.sqrt(Math.random()) * (pr - r) * .8;
        const nx = px + Math.cos(a) * d, nz = pz + Math.sin(a) * d, m = Math.min(r, 20) * .8;
        if (nx - m < b[0] || nx + m > b[1] || nz - m < b[2] || nz + m > b[3]) continue;
        // the last zones stay out of buildings
        if (i > 2 && covered(nx, 0, nz)) continue;
        x = nx; z = nz; break;
      }
      list.push([r1(x), r1(z), r]);
    }
    return list;
  }

  // ---------- snow piles ----------
  // somewhere open inside the zone, more often than not where the storm will not reach next: [x, z, y] or null
  function openSpot(hs, space) {
    const z = zone(hs, hs.rem), b = E.world().bounds || [-47, 47, -47, 47];
    if (!z || z.r < 2) return null;
    const c = z.next && z.next[2] >= 3 && Math.random() < .6 ? { x: z.next[0], z: z.next[1], r: z.next[2] } : z;
    const gap = Math.min(space, c.r * .35);
    for (let n = 0; n < 12; n++) {
      const p = openFloor(.55, [Math.max(b[0], c.x - c.r - 1), Math.min(b[1], c.x + c.r + 1), Math.max(b[2], c.z - c.r - 1), Math.min(b[3], c.z + c.r + 1)]);
      if (Math.hypot(p[0] - c.x, p[1] - c.z) > c.r - .8 || covered(p[0], p[2], p[1])) continue;
      if (hs.snow.concat(hs.items).some(q => Math.hypot(q[1] - p[0], q[2] - p[1], (q[3] || 0) - (p[2] || 0)) < gap)) continue;
      return [r1(p[0]), r1(p[1]), r2(p[2] || 0)];
    }
    return null;
  }
  function addPile(hs, amount) {
    const p = openSpot(hs, 4);
    if (p) hs.snow.push([hs.pileN = (hs.pileN || 0) + 1, ...p, amount, S.small.max]);
  }
  // ---------- pickups ----------
  // is there something tall and wide right beside this spot? Counts the sides, so a corner scores 2 or more.
  function wallsBeside(x, y, z) {
    let n = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = solidAt(x + dx * 1.15, y + .7, z + dz * 1.15, 0);
      if (c && Math.max(c.maxx - c.minx, c.maxz - c.minz) > 1.1) n++; // not tree trunks and posts
    }
    return n;
  }
  // Pickups sit where someone might have left them: inside cabins, in corners, behind forts and along walls.
  function hideout(hs, ros) {
    const z = zone(hs, hs.rem), b = E.world().bounds || [-47, 47, -47, 47];
    if (!z || z.r < 2) return null;
    const people = aliveIds(hs).map(id => where(hs, ros, id)).filter(Boolean), recent = hs._.spots ||= [];
    const inside = Math.random() < S.items.inside, area = [Math.max(b[0], z.x - z.r - 1), Math.min(b[1], z.x + z.r + 1), Math.max(b[2], z.z - z.r - 1), Math.min(b[3], z.z + z.r + 1)];
    let best = null, top = 0;
    for (let n = 0; n < 160; n++) {
      const p = openFloor(.5, area), [x, pz, y] = p;
      if (Math.hypot(x - z.x, pz - z.z) > z.r - 1 || hs.snow.concat(hs.items).some(q => Math.hypot(q[1] - x, q[2] - pz) < 3)) continue;
      const under = !!levels() && !levelOf(y), roof = covered(x, y, pz) || under, walls = wallsBeside(x, y || 0, pz);
      if (!walls && (!roof || under)) continue; // never out in the open
      let score = 1 + Math.min(walls, 3) + (roof === inside ? 6 : 0) + Math.random() * 2;
      if (z.next && Math.hypot(x - z.next[0], pz - z.next[1]) < z.next[2] - 1) score += 1.5; // worth going for
      if (people.some(w => Math.hypot(w[0] - x, w[2] - pz) < 9)) score -= 5;                  // not in someone's lap
      if (recent.some(q => Math.hypot(q[0] - x, q[1] - pz) < 12)) score -= 5;                 // not the same place again
      if (score > top) { top = score; best = p; }
    }
    if (!best) return null;
    recent.push([best[0], best[1]]); if (recent.length > 4) recent.shift();
    return [r1(best[0]), r1(best[1]), r2(best[2] || 0)];
  }
  function addItem(hs, ros) {
    const p = hideout(hs, ros);
    if (p) hs.items.push([hs.pileN = (hs.pileN || 0) + 1, ...p, Math.random() < S.items.cola ? 0 : 1]);
  }
  const POCKET = ['cola', 'potion'], full = p => !!(p.cola || p.potion); // one drink at a time, of either kind
  function takeItem(hs, id, kind) {
    const p = hs.pl[id];
    p[POCKET[kind]] = 1;
    ev(hs, ['it', id, kind]);
  }
  // what a potion does is rolled here, when it is finished, so nobody can know before
  function finishDrink(hs, id, kind) {
    const p = hs.pl[id];
    let fx = '';
    p[POCKET[kind]] = 0;
    if (kind) { fx = p.fx = ['ghost', 'tiny', 'huge'][Math.floor(Math.random() * 3)]; p.fxT = S.items.last; }
    else p.soda = r2((p.soda || 0) + S.items.soda);
    p.hold = 0;
    ev(hs, ['dk', id, kind, fx]);
  }
  const sizeOf = p => S.size[p && p.fx] || 1;
  const bodyTop = (p, low) => (low ? 1.25 : 1.85) * sizeOf(p);
  function wanted(hs) {
    const z = zone(hs, hs.rem), n = aliveIds(hs).length;
    return !z ? 0 : Math.min(3 + Math.ceil(n * .6), 10, Math.max(2, Math.round(z.r * .4)));
  }
  const isDrift = q => q[5] > S.small.max;
  const reachOf = q => isDrift(q) ? 2.9 : 2.1; // how close to a pile you must stand

  // ---------- throwing ----------
  // the lowest ceiling over a spot, so a giant's eyes and hands stay under door frames
  function headroom(x, y, z) {
    let top = 1e9;
    for (const c of nearBoxes(x, z)) if (!c.off && x > c.minx - .3 && x < c.maxx + .3 && z > c.minz - .3 && z < c.maxz + .3 && c.miny > y + 1.2) top = Math.min(top, c.miny - y);
    return top;
  }
  // how high a player's hand lets go
  const handAt = (p, w, low) => { const k = sizeOf(p); return k > 1 ? Math.min((low ? .95 : 1.5) * k, Math.max(1.5, headroom(w[0], w[1], w[2]) - .35)) : (low ? .95 : 1.5) * k; };
  // where a snowball starts and how fast: [x, y, z, vx, vy, vz]. The aiming line uses this too, so it always matches.
  function launch(w, yaw, pitch, power, height) {
    pitch = clamp(pitch, -1.5, 1.5);
    const v = S.slowest + (S.fastest - S.slowest) * clamp(power, 0, 1), c = v * Math.cos(pitch);
    return [w[0], w[1] + (height || 1.5), w[2], -Math.sin(yaw) * c, v * Math.sin(pitch), -Math.cos(yaw) * c];
  }
  function throwBall(hs, id, w, yaw, pitch, power, low) {
    const p = hs.pl[id];
    if (!w || !(p.ball > 0) || p.dig > 0 || p.drink > 0 || p.rag > 0 || ![yaw, pitch, power].every(Number.isFinite)) return false;
    hs.ballN = (hs.ballN || 0) + 1;
    hs.balls.push([hs.ballN, id, p.ball, ...launch(w, yaw, pitch, power, handAt(p, w, low)), r2(clamp(power, 0, 1)), S.ballSize[p.fx] || 1]);
    p.ball = 0; p.aim = 0; p.hold = 0;
    return true;
  }
  // map boxes in 4 m squares, so a fast snowball can be checked every few centimetres
  function nearBoxes(x, z) {
    const W = E.world(), col = W.col || [];
    if (!W.snowGrid || W.snowGrid.n !== col.length) {
      const g = W.snowGrid = { n: col.length, m: new Map() };
      for (const c of col) {
        if (c.maxy <= .03) continue;
        for (let i = Math.floor((c.minx - .3) / 4); i <= Math.floor((c.maxx + .3) / 4); i++) for (let k = Math.floor((c.minz - .3) / 4); k <= Math.floor((c.maxz + .3) / 4); k++) {
          const key = i * 1000 + k; if (!g.m.has(key)) g.m.set(key, []); g.m.get(key).push(c);
        }
      }
    }
    return W.snowGrid.m.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) || [];
  }
  function solidAt(x, y, z, r) {
    for (const c of nearBoxes(x, z)) if (!c.off && x > c.minx - r && x < c.maxx + r && y > c.miny - r && y < c.maxy + r && z > c.minz - r && z < c.maxz + r) return c;
    return null;
  }
  // by: who threw the last snowball, or '' when the storm did it. The storm's victims belong to
  // whoever hit them last, if that was a moment ago. Everyone else who hit them lately gets an assist.
  function knockOut(hs, ros, id, by, how) {
    const p = hs.pl[id], w = where(hs, ros, id) || [0, 0, 0], now = roundTime(hs, hs.rem);
    const lately = (p.hits || []).filter(([who, t]) => hs.pl[who] && who !== id && now - t <= S.helped).reverse(); // newest first
    if (!by && lately.length && now - lately[0][1] <= S.credit) by = lately[0][0];
    const helpers = lately.map(q => q[0]).filter(who => who !== by);
    p.hp = p.al = p.ball = p.soda = p.fxT = p.drink = p.hold = 0; p.fx = ''; p.hits = [];
    if (by && hs.pl[by]) hs.pl[by].sc += S.score.knockout;
    for (const who of helpers) hs.pl[who].sc += S.score.assist;
    ev(hs, ['k', id, by || '', r1(w[0]), r1(w[1]), r1(w[2]), how, helpers]);
  }
  function hitBy(hs, ros, id, b) {
    const by = b[1], n = b[2], p = hs.pl[id], q = hs.pl[by], at = [r2(b[3]), r2(b[4]), r2(b[5])];
    if (p.inv > 0) { ev(hs, ['sb', by, id, n, 0, 0, 0, 0, 0, ...at]); return; }
    const dmg = Math.round(S.damage[n] * (S.hurt[p.fx] || 1));
    p.hp = r2(p.hp - dmg);
    let healed = 0;
    if (q && q.al === 1) { healed = r2(Math.min(S.heal[n], 100 - q.hp)); q.hp = r2(q.hp + healed); }
    const f = forceOf(n, b[9]), l = Math.hypot(b[6], b[8]) || 1, v = S.push[0] + S.push[1] * f, vx = r2(b[6] / l * v), vz = r2(b[8] / l * v);
    p.dig = p.aim = p.drink = 0; // being hit spills nothing, but you have to start again
    p.hits = (p.hits || []).filter(h => h[0] !== by).concat([[by, r1(roundTime(hs, hs.rem))]]).slice(-6);
    if (q) q.sc += n >= S.max ? S.score.full : S.score.hit;
    const down = p.hp > 0 ? r2(S.down[0] + S.down[1] * f) : 0;
    ev(hs, ['sb', by, id, n, healed, dmg, down, vx, vz, ...at]);
    if (!down) { knockOut(hs, ros, id, by, 'snow'); return; }
    p.rag = down; p.inv = r2(down + S.safe); p.slow = r2(down + S.ice[0] + S.ice[1] * f);
    const bot = hs.bots[id];
    if (bot) { bot.kx = vx; bot.kz = vz; bot.vy = 3 + 2 * f; }
  }

  const canReach = (s, w, slack) => Math.hypot(s[1] - w[0], s[2] - w[2]) <= reachOf(s) + slack && Math.abs(s[3] - w[1]) < 1.6;

  const RULES = {
    rounds: hs => hs.cfg.snow.rounds, pre: () => 5, play: hs => hs.cfg.snow.time,
    assign(hs, ids) {
      hs.rings = makeRings(); hs.snow = []; hs.balls = []; hs.items = []; hs._.item = rand(8, 14); hs._.spots = []; hs.pileN = hs.ballN = 0; hs.zend = 0;
      hs.lifts = (E.world().def.lifts || []).map(() => -1);
      hs.ph = 'pre'; hs.rem = 0; hs._.form = 0;
      // spread everyone evenly around the map, facing the middle
      const sp = E.world().spawns, n = ids.length, first = Math.floor(Math.random() * sp.length);
      shuffle(ids).forEach((id, i) => {
        const s = sp[(first + Math.floor(i * sp.length / Math.max(n, 1))) % sp.length], extra = n > sp.length ? (i % 3 - 1) * .9 : 0;
        const x = s[0] + extra, z = s[1], yaw = r2(Math.atan2(x, z)), p = hs.pl[id];
        p.t = 'f'; p.hp = 100; p.ball = p.dig = p.aim = p.rag = p.inv = p.slow = p.soda = p.fxT = p.cola = p.potion = p.hold = p.drink = 0; p.fx = ''; p.hits = []; p.sp = s[2] ? [x, z, yaw, s[2]] : [x, z, yaw];
        if (hs.bots[id]) Object.assign(hs.bots[id], { x, y: s[2] || 0, z, yaw, vy: 0, m: '', r: 0, kx: 0, kz: 0 });
      });
      for (const [x, z, y] of E.world().def.drifts || []) hs.snow.push([++hs.pileN, x, z, y || 0, S.drift.max, S.drift.max]);
      for (let i = 0, k = wanted(hs) >> 1; i < k; i++) addPile(hs, 1 + Math.floor(Math.random() * 2));
    },
    act(hs, id, a, ros) {
      const p = hs.pl[id];
      if (hs.ph !== 'play' || !p || p.al !== 1) return;
      const w = where(hs, ros, id);
      if (!w) return;
      if (a[1] === 'aim') { p.aim = a[2] && p.ball > 0 && !(p.rag > 0) ? 1 : 0; return; }
      if (p.rag > 0) return;
      if (a[1] === 'hold') { const h = clamp(a[2] | 0, 0, 2); if (h !== p.hold && (!h || p[POCKET[h - 1]] > 0) && !(p.dig > 0)) { p.hold = h; p.drink = p.aim = 0; } return; }
      if (a[1] === 'lift') { const i = a[2] | 0, list = lifts(roundTime(hs, hs.rem), hs.lifts); if (list[i] && !list[i].busy && liftUnder({ x: w[0], y: w[1], z: w[2] }, list) === i) hs.lifts[i] = r2(roundTime(hs, hs.rem)); return; }
      if (p.dig > 0 || p.drink > 0) return;
      if (a[1] === 'drink') { const h = a[2] | 0; if ((h === 1 || h === 2) && p[POCKET[h - 1]] > 0 && !(h === 1 && p.hp + p.soda >= 100)) { p.hold = h; p.drink = S.items.drink; p.aim = 0; } return; }
      if (a[1] === 'scoop') {
        const s = hs.snow.find(q => q[0] === a[2]);
        if (!s || s[4] < 1 || p.ball >= S.max || !canReach(s, w, .5)) return;
        p.dig = S.dig; p.pile = s[0]; p.aim = p.hold = 0;
      } else if (a[1] === 'snow') throwBall(hs, id, w, a[2], a[3], a[4] === undefined ? 0 : a[4], ros.get(id)?.cr);
    },
    tick(hs, ros, dt) {
      const now = roundTime(hs, hs.rem), moving = lifts(now, hs.lifts);
      for (const id in hs.bots) ride(hs.bots[id], moving);
      if (hs.ph !== 'play') return;
      const z = zone(hs, hs.rem), ids = aliveIds(hs);
      for (const id of ids) {
        const p = hs.pl[id];
        for (const k of ['rag', 'inv', 'slow']) p[k] = r2(Math.max(0, (p[k] || 0) - dt));
        if (p.fx && (p.fxT = r2(p.fxT - dt)) <= 0) { p.fx = ''; p.fxT = 0; }
        if (p.soda > 0) { const g = Math.min(p.soda, S.items.sodaRate * dt); p.soda = r3(p.soda - g); if (p.soda < .02) p.soda = 0; p.hp = r3(Math.min(100, p.hp + g)); }
        if (p.drink > 0 && (p.drink = r2(p.drink - dt)) <= 0) { p.drink = 0; finishDrink(hs, id, p.hold - 1); }
        // a scoop pays out when its animation finishes, if you stayed by the pile
        if (p.dig > 0) {
          const s = hs.snow.find(q => q[0] === p.pile), w = where(hs, ros, id);
          if (!s || s[4] < 1 || !w || !canReach(s, w, .9)) p.dig = 0;
          else if ((p.dig = r2(p.dig - dt)) <= 0) {
            p.dig = 0; p.ball = Math.min(S.max, p.ball + 1); s[4]--;
            if (s[4] < 1 && !isDrift(s)) hs.snow.splice(hs.snow.indexOf(s), 1);
          }
        }
      }
      // walk over a pickup to put it in your pocket
      hs._.item = (hs._.item ?? 20) - dt;
      if (hs._.item <= 0) { hs._.item = rand(...S.items.every); if (hs.items.length < S.items.most) addItem(hs, ros); }
      hs.items = hs.items.filter(q => {
        if (outside(z, q[1], q[2])) return false;
        for (const id of ids) {
          const p = hs.pl[id], w = where(hs, ros, id);
          if (!w || p.rag > 0 || Math.hypot(w[0] - q[1], w[2] - q[2]) > 1.1 || Math.abs(w[1] - q[3]) > 1.6 || full(p)) continue;
          takeItem(hs, id, q[4]); return false;
        }
        return true;
      });
      // piles grow and new small ones form. The storm buries small piles; the drifts always stay.
      for (const s of hs.snow) s[4] = Math.min(s[5], s[4] + dt / (isDrift(s) ? S.drift : S.small).grow);
      hs.snow = hs.snow.filter(s => isDrift(s) || !outside(z, s[1], s[2]));
      hs._.form = (hs._.form || 0) - dt;
      if (hs._.form <= 0) { hs._.form = S.small.form; if (hs.snow.filter(s => !isDrift(s)).length < wanted(hs)) addPile(hs, 1); }
      // snowballs
      const steps = Math.max(1, Math.ceil(dt / .0028)), h = dt / steps;
      hs.balls = hs.balls.filter(b => {
        const n = b[2], rad = S.radius[n] * (b[10] || 1);
        for (let i = 0; i < steps; i++) {
          b[3] += b[6] * h; b[4] += b[7] * h - S.gravity * h * h / 2; b[5] += b[8] * h; b[7] -= S.gravity * h;
          for (const id of ids) {
            const p = hs.pl[id];
            if (id === b[1] || p.al !== 1) continue;
            const w = where(hs, ros, id);
            if (!w || Math.hypot(w[0] - b[3], w[2] - b[5]) > .4 * sizeOf(p) + rad || b[4] < w[1] - rad - .05) continue;
            if (b[4] > w[1] + bodyTop(p, ros.get(id)?.cr) + rad) continue;
            hitBy(hs, ros, id, b);
            return false;
          }
          if (b[4] < .03 || Math.abs(b[3]) > 90 || Math.abs(b[5]) > 90 || solidAt(b[3], b[4], b[5], rad * .4)) return false;
        }
        return true;
      });
      // the storm hurts everyone outside at the same moment
      const lost = [];
      for (const id of ids) {
        const p = hs.pl[id], w = where(hs, ros, id);
        if (p.al !== 1 || !w || !outside(z, w[0], w[2])) continue;
        p.hp = r2(p.hp - z.dmg * dt);
        if (p.hp <= 0) lost.push(id);
      }
      for (const id of lost) knockOut(hs, ros, id, '', 'storm');
    },
    check(hs) {
      const ids = aliveIds(hs);
      if (ids.length > 1 && hs.rem > 0) return;
      ids.sort((a, b) => hs.pl[b].hp - hs.pl[a].hp);
      const win = ids.length && !(ids[1] && hs.pl[ids[1]].hp === hs.pl[ids[0]].hp) ? ids[0] : '';
      for (const id of ids) hs.pl[id].sc += S.score.survive;
      hs.zend = Math.max(0, hs.rem); hs.balls = [];
      end(hs, 'p:' + win);
    },
    bots(hs, ros, dt) {
      const size = () => [1, 2, 2, 3, 3, 4, 4][Math.floor(Math.random() * 7)]; // how big a snowball a bot goes for
      if (hs.ph !== 'play') { for (const id in hs.bots) if (hs.pl[id]?.al === 1) idle(hs.bots[id], dt); return; }
      const list = lifts(roundTime(hs, hs.rem), hs.lifts), moving = b => liftUnder(b, list);
      const z = zone(hs, hs.rem), edge = (E.world().bounds || [0, 47])[1];
      // walk to the next zone in good time
      const goal = z.next && (z.moving || z.left < 7) ? { x: z.next[0], z: z.next[1], r: z.next[2] } : z;
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id], ai = hs._.ai[id] ||= {};
        if (!p || p.al !== 1) continue;
        ai.want ||= size();
        const mul = p.slow > 0 ? S.icy : 1, go = (x, y, v, direct, ty) => steer(b, ai, x, y, v * mul, dt, !!direct, direct ? undefined : ty ?? (levels() ? levels()[levelOf(b.y)] : 0));
        if (p.rag > 0) { // sliding along the snow
          const k = Math.exp(-dt * 1.2); b.kx = (b.kx || 0) * k; b.kz = (b.kz || 0) * k;
          E.move(b, b.kx, b.kz, dt, .35, 1.8); ai.hold = 0; continue;
        }
        if (p.dig > 0 || p.drink > 0) { idle(b, dt); continue; }
        const under = moving(b); if (under >= 0 && Math.random() < dt * .35) RULES.act(hs, id, [0, 'lift', under], ros);
        ai.fire = (ai.fire ?? 1) - dt; ai.look = (ai.look || 0) - dt; ai.turn = (ai.turn || 0) - dt;
        if (ai.look <= 0) {
          ai.look = rand(.25, .45); ai.foe = '';
          let best = 26;
          for (const k of aliveIds(hs)) {
            const w = k !== id && where(hs, ros, k);
            if (!w) continue;
            const d = Math.hypot(w[0] - b.x, w[2] - b.z);
            if (d < (hs.pl[k].fx === 'ghost' ? Math.min(best, 9) : best) && E.los([b.x, b.y + 1.5, b.z], [w[0], w[1] + 1.1, w[2]])) { best = d; ai.foe = k; }
          }
        }
        const f = ai.foe && hs.pl[ai.foe]?.al === 1 ? where(hs, ros, ai.foe) : null;
        if (f && ai.last === ai.foe && dt > 0) {
          const k = Math.min(1, dt * 6);
          ai.vx = (ai.vx || 0) * (1 - k) + (f[0] - ai.fx) / dt * k; ai.vz = (ai.vz || 0) * (1 - k) + (f[2] - ai.fz) / dt * k;
        } else ai.vx = ai.vz = 0;
        ai.last = ai.foe; if (f) { ai.fx = f[0]; ai.fz = f[2]; }
        const d = f ? Math.hypot(f[0] - b.x, f[2] - b.z) : 99;
        const lost = Math.hypot(b.x - goal.x, b.z - goal.z) > Math.max(.8, goal.r - 1.5);
        if (!f && !lost && ((p.cola && p.hp < 85) || (p.potion && !p.fx && Math.random() < dt * .3))) { RULES.act(hs, id, [0, 'drink', p.cola && p.hp < 85 ? 1 : 2], ros); idle(b, dt); continue; }
        const armed = p.ball >= ai.want || (p.ball > 0 && p.ball >= ai.want - 1 && d < 3.5) || (p.ball > 0 && !hs.snow.length);
        if (lost) {
          if (!ai.safe || Math.hypot(ai.safe[0] - goal.x, ai.safe[1] - goal.z) > goal.r * .7) {
            const a = rand(0, 6.28), k = Math.random() * goal.r * .6;
            ai.safe = [goal.x + Math.cos(a) * k, goal.z + Math.sin(a) * k];
          }
          go(ai.safe[0], ai.safe[1], 6.2);
        } else if (!(f && d < 9) && (ai.item = hs.items.find(q => !full(p) && Math.hypot(q[1] - b.x, q[2] - b.z, (q[3] - b.y) * 3) < 16))) {
          go(ai.item[1], ai.item[2], 5.6, false, ai.item[3]);
        } else if (armed && f) {
          // circle the target at a comfortable distance
          if (ai.turn <= 0) { ai.turn = rand(.6, 1.5); ai.dir = Math.random() < .5 ? -1 : 1; ai.keep = rand(5, 10); }
          const ux = (f[0] - b.x) / (d || 1), uz = (f[2] - b.z) / (d || 1), push = Math.max(-1, Math.min(1, (d - ai.keep) / 3));
          let tx = b.x + (ux * push - uz * ai.dir) * 3, tz = b.z + (uz * push + ux * ai.dir) * 3;
          if (Math.hypot(tx - goal.x, tz - goal.z) > goal.r - 1) { tx = goal.x; tz = goal.z; ai.dir = -ai.dir; }
          go(tx, tz, 4.6, true);
        } else if (armed) {
          // nobody in sight: look for them
          if (!ai.roam || ai.turn <= 0 || Math.hypot(ai.roam[0] - b.x, ai.roam[1] - b.z) < 1.2) {
            const a = rand(0, 6.28), k = Math.sqrt(Math.random()) * Math.min(goal.r, 42) * .85;
            ai.roam = [Math.max(4 - edge, Math.min(edge - 4, goal.x + Math.cos(a) * k)), Math.max(4 - edge, Math.min(edge - 4, goal.z + Math.sin(a) * k))]; ai.turn = 7; ai.lvl = levels() && Math.random() < .3 ? levels()[1 - levelOf(b.y)] : undefined;
          }
          go(ai.roam[0], ai.roam[1], 5.2, false, ai.lvl);
        } else {
          let pile = null, best = 1e9;
          for (const s of hs.snow) {
            const c = Math.hypot(s[1] - b.x, s[2] - b.z) + (levels() && levelOf(s[3]) !== levelOf(b.y) ? 14 : 0) - Math.min(s[4], 5) * 1.5 - (s[0] === ai.pile ? 2 : 0);
            if (s[4] >= 1 && c < best && !outside(goal, s[1], s[2])) { best = c; pile = s; }
          }
          if (!pile) { go(goal.x, goal.z, 4); }
          else {
            ai.pile = pile[0];
            if (Math.hypot(pile[1] - b.x, pile[2] - b.z) > reachOf(pile) - .5 || Math.abs(pile[3] - b.y) > 1.4) go(pile[1], pile[2], 5.6, false, pile[3]);
            else {
              idle(b, dt); b.yaw = Math.atan2(b.x - pile[1], b.z - pile[2]);
              RULES.act(hs, id, [0, 'scoop', pile[0]], ros);
            }
          }
        }
        // wind up, wait out the target's protection, then let go
        if (f && armed && p.ball) {
          b.yaw = Math.atan2(b.x - f[0], b.z - f[2]);
          if (!p.aim && ai.fire <= 0 && d < 24) { p.aim = 1; ai.power = clamp(rand(.1, .55) + d / 32, .15, 1); ai.hold = ai.power * S.charge + rand(.1, .4); }
          else if (p.aim && (ai.hold -= dt) <= 0 && !(hs.pl[ai.foe].inv > .15)) {
            const v = S.slowest + (S.fastest - S.slowest) * ai.power, t = d / v, ax = f[0] + ai.vx * t - b.x, az = f[2] + ai.vz * t - b.z;
            const D = Math.hypot(ax, az) || 1, dy = f[1] + 1.1 * sizeOf(hs.pl[ai.foe]) - b.y - handAt(p, [b.x, b.y, b.z], false), q = v ** 4 - S.gravity * (S.gravity * D * D + 2 * dy * v * v);
            const pitch = q > 0 ? Math.atan2(v * v - Math.sqrt(q), S.gravity * D) : .7;
            const err = () => Math.random() + Math.random() - 1;
            throwBall(hs, id, [b.x, b.y, b.z], Math.atan2(-ax, -az) + err() * .28, pitch + err() * .1, ai.power, false);
            ai.want = size(); ai.fire = rand(.4, 1.1);
          }
        } else if (p.aim) p.aim = 0;
      }
    },
    pub(hs, out) {
      if (hs.balls) out.balls = hs.balls.map(b => b.map(v => typeof v === 'number' ? r2(v) : v));
      if (hs.snow) out.snow = hs.snow.map(s => [s[0], s[1], s[2], s[3], Math.floor(s[4] * 4) / 4, s[5]]);
      delete out.pileN; delete out.ballN;
      if (hs.ph !== 'lobby') { out.pileN = hs.pileN; out.ballN = hs.ballN; } // a new host carries on counting
    },
  };
  H.addMode('snow', { name: 'Snowball Fight', map: 'station', min: 2 }, { rounds: 5, time: 180 }, RULES);

  // ---------- the map: a village square on Christmas Eve ----------
  LM.PROPS.snowman = { n: 'Snowman', p: [['s', .95, 0, 0, 0, .42, 0, 0xf2f8fd], ['s', .7, 0, 0, 0, 1.05, 0, 0xf6fafe], ['s', .48, 0, 0, 0, 1.52, 0, 0xffffff],
    ['c', .5, .04, 0, 0, 1.72, 0, 0x23262b], ['c', .32, .28, 0, 0, 1.87, 0, 0x23262b], ['c', .335, .06, 0, 0, 1.77, 0, 0xc8322b], ['c', .5, .09, 0, 0, 1.32, 0, 0xc8322b],
    ['b', .05, .05, .22, 0, 1.51, .3, 0xff8a2a], ['s', .055, 0, 0, -.09, 1.6, .2, 0x111111], ['s', .055, 0, 0, .09, 1.6, .2, 0x111111], ['s', .06, 0, 0, 0, 1.12, .345, 0x111111], ['s', .06, 0, 0, 0, .95, .345, 0x111111]] };
  const gift = (n, c, r, w, h) => ({ n, p: [['b', w, h, w, 0, h / 2, 0, c], ['b', w + .02, h + .02, .12, 0, h / 2, 0, r], ['b', .12, h + .02, w + .02, 0, h / 2, 0, r], ['s', .16, 0, 0, -.08, h + .05, 0, r], ['s', .16, 0, 0, .08, h + .05, 0, r]] });
  LM.PROPS.gift = gift('Present', 0xc8322b, 0xffd45a, .8, .75);
  LM.PROPS.gift2 = gift('Green present', 0x2c7a4b, 0xf4f4f4, 1.05, 1.0);
  LM.PROPS.gift3 = gift('Blue present', 0x2f62b5, 0xffd45a, .6, .5);

  function village() {
    const boxes = [], props = [], trees = [], lamps = [], lights = [], R = 48;
    const SNOW = 0xd3e0eb, WHITE = 0xf1f7fc, ICE = 0xb9d6ea;
    const box = (x1, x2, y1, y2, z1, z2, c, flag = 0, k = 'none') => boxes.push([(x1 + x2) / 2, y1, (z1 + z2) / 2, x2 - x1, y2 - y1, z2 - z1, c, flag, k]);
    const rr = LM.rng(2512), keep = [];
    // the big drifts that never go away
    const drifts = [[-6.5, 14], [8.5, -12.5], [-29.5, -7], [28.5, -4], [22, 29], [-24, 30.5], [-2, -34], [35, -26], [-37, 14.5], [40, 15], [-33, -38], [2, 40]];
    for (const [x, z] of drifts) { box(x - .75, x + .75, 0, .8, z - .75, z + .75, 0, 2); } for (const [x, z] of drifts) keep.push([x - 3.2, x + 3.2, z - 3.2, z + 3.2]);
    box(-72, 72, -.4, 0, -72, 72, SNOW, 0, 'snow');
    // snow banks and a hidden wall around the edge
    for (let i = -R; i < R; i += 4) for (const s of [-1, 1]) {
      const h = 1.5 + rr() * 1.1, g = 1.5 + rr() * 1.1;
      box(i, i + 4, 0, h, s > 0 ? R : -R - 3, s > 0 ? R + 3 : -R, WHITE, 0, 'snow');
      box(s > 0 ? R : -R - 3, s > 0 ? R + 3 : -R, 0, g, i, i + 4, WHITE, 0, 'snow');
      box(i, i + 4, h, h + .5, s > 0 ? R + .8 : -R - 3, s > 0 ? R + 3 : -R - .8, WHITE, 1, 'snow');
      box(s > 0 ? R + .8 : -R - 3, s > 0 ? R + 3 : -R - .8, g, g + .5, i, i + 4, WHITE, 1, 'snow');
    }
    box(-R - 3, R + 3, 0, 24, R, R + .4, 0, 2); box(-R - 3, R + 3, 0, 24, -R - .4, -R, 0, 2);
    box(R, R + .4, 0, 24, -R, R, 0, 2); box(-R - .4, -R, 0, 24, -R, R, 0, 2);
    // the big tree on its plinth
    box(-3, 3, 0, .3, -3, 3, 0x8c97a3, 0, 'stone');
    trees.push([0, 0, 2.7]); keep.push([-7, 7, -7, 7]);
    const bulbs = [0xff4b3e, 0xffd23f, 0x4fc3ff, 0xff7eb6];
    for (let i = 0; i < 44; i++) {
      const top = i > 27, u = top ? (i - 28) / 16 : i / 28, a = i * 2.4, y0 = top ? 3.25 * 2.7 : 1.6 * 2.7, hh = (top ? 2.3 : 2.8) * 2.7, rad = (top ? 1.15 : 1.6) * 2.7;
      const k = .06 + u * (top ? .8 : .5), r = rad * (1 - k) + .05, x = Math.cos(a) * r, z = Math.sin(a) * r, y = y0 + hh * k;
      box(x - .14, x + .14, y, y + .28, z - .14, z + .14, bulbs[i % 4], 1);
    }
    box(-.4, .4, 14.75, 15.55, -.12, .12, 0xffd85a, 1); box(-.12, .12, 14.75, 15.55, -.4, .4, 0xffd85a, 1);
    props.push(['gift2', 2.2, 1.9, 0, .3], ['gift', 1.1, 2.4, 0, .3], ['gift3', 2.4, .8, 0, .3], ['gift', -2.2, 1.6, 1, .3], ['gift3', -1.3, 2.4, 0, .3], ['gift2', -2.1, -2, 0, .3], ['gift3', 2.3, -2.2, 1, .3], ['gift', 1.2, -2.4, 0, .3]);
    // cabins with a door front and back and an open window on each side
    function cabin(cx, cz, w, d, wall, trim, lamp) {
      const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2, t = .25, H0 = 2.9;
      box(x1 + t, x2 - t, 0, .04, z1 + t, z2 - t, 0x9a6b42, 1, 'wood');
      for (const [a, b] of [[z1, z1 + t], [z2 - t, z2]]) {
        box(x1, cx - .9, 0, H0, a, b, wall, 0, 'wood'); box(cx + .9, x2, 0, H0, a, b, wall, 0, 'wood');
        box(cx - .9, cx + .9, 2.35, H0, a, b, wall, 0, 'wood');
      }
      for (const [a, b] of [[x1, x1 + t], [x2 - t, x2]]) {
        box(a, b, 0, .95, z1 + t, z2 - t, wall, 0, 'wood'); box(a, b, 2.05, H0, z1 + t, z2 - t, wall, 0, 'wood');
        box(a, b, .95, 2.05, z1 + t, cz - 1.1, wall, 0, 'wood'); box(a, b, .95, 2.05, cz + 1.1, z2 - t, wall, 0, 'wood');
      }
      for (const s of [-1, 1]) {
        const o = s > 0 ? z2 : z1;
        box(cx - 1.05, cx - .9, 0, 2.5, o - .05 + s * .06, o + .05 + s * .06, trim, 1); box(cx + .9, cx + 1.05, 0, 2.5, o - .05 + s * .06, o + .05 + s * .06, trim, 1);
        box(cx - 1.05, cx + 1.05, 2.36, 2.5, o - .06 + s * .06, o + .06 + s * .06, trim, 1);
      }
      box(x1 - .45, x2 + .45, H0, H0 + .22, z1 - .45, z2 + .45, 0x5d4030, 0, 'wood');
      for (let i = 0; i < 5; i++) { const k = i * d * .105; box(x1 - .5, x2 + .5, H0 + .22 + i * .42, H0 + .64 + i * .42, z1 - .5 + k, z2 + .5 - k, i % 2 ? 0xe8f1f8 : WHITE, 0, 'snow'); }
      box(x2 - 1.6, x2 - .8, H0, H0 + 3, cz + .9, cz + 1.7, 0x7d4a3c, 0, 'brick'); box(x2 - 1.7, x2 - .7, H0 + 3, H0 + 3.2, cz + .8, cz + 1.8, WHITE, 0, 'snow');
      if (lamp) lamps.push([cx, cz, 2.55]); else box(cx - .25, cx + .25, 2.6, 2.86, cz - .25, cz + .25, 0xffe2a0, 1); keep.push([x1 - 2, x2 + 2, z1 - 2.5, z2 + 2.5]);
      props.push(['table', x1 + 1.3, z1 + 1, 0, .04], ['chair', x1 + 1.3, z1 + 1.8, 2, .04], ['drawers', x2 - .9, z2 - .6, 2, .04]);
    }
    cabin(-17, -15, 8, 7, 0x9b4a36, 0xf3ead9, 1); cabin(18, -13, 7.5, 7.5, 0x3f6d75, 0xf3ead9, 1);
    cabin(-16, 17, 7.5, 7, 0xb98a45, 0x3c5b45, 1); cabin(16, 18, 8, 7, 0x7a3d3f, 0xf3ead9, 1);
    cabin(-39, -24, 8, 8, 0x4d6b8a, 0xf3ead9); cabin(38.5, -38, 9, 7, 0xb98a45, 0x3c5b45); cabin(-38, 37, 9, 8, 0x7a3d3f, 0xf3ead9); cabin(37, 38, 8, 8, 0x4b7355, 0xf3ead9); cabin(-13, -41, 9, 7, 0x3f6d75, 0xf3ead9);
    // snow forts: chest-high walls to duck behind
    function fort(x, z, q, w = 3.6) {
      const c = [[-w / 2, w / 2, -.35, .35], [-w / 2, -w / 2 + .7, .35, 1.9], [w / 2 - .7, w / 2, .35, 1.9]];
      for (const [a, b, e, f] of c) {
        const [p1, p2, p3, p4] = q === 0 ? [a, b, e, f] : q === 1 ? [e, f, a, b] : q === 2 ? [a, b, -f, -e] : [-f, -e, a, b];
        box(x + p1, x + p2, 0, 1.15, z + p3, z + p4, ICE, 0, 'snow');
        box(x + p1 - .05, x + p2 + .05, 1.15, 1.3, z + p3 - .05, z + p4 + .05, WHITE, 0, 'snow');
      }
      keep.push([x - 3.5, x + 3.5, z - 3.5, z + 3.5]);
    }
    fort(0, 10, 0); fort(0, -10, 2); fort(10.5, 1, 1); fort(-10.5, -1, 3);
    fort(-27, 1, 1); fort(27, 3, 3); fort(2, 27, 2); fort(-4, -27, 0); fort(27, -25, 3, 3); fort(-30, 24, 1, 3);
    fort(-41, -3, 1, 4); fort(41, 3, 3, 4); fort(12, 39, 0, 4); fort(20, -40, 2, 4); fort(-24, 41, 2); fort(41, 26, 0); fort(-42, 26, 0); fort(27, -15, 1); fort(-27, -31, 3); fort(30, 21, 3, 3);
    // snow hills with steps on every side
    for (const [x, z] of [[-24, -22], [28, 11.5], [-14, 32], [30, -33]]) {
      for (let i = 0; i < 4; i++) { const r = 3 - i * .55; box(x - r, x + r, i * .34, (i + 1) * .34, z - r, z + r, i % 2 ? WHITE : 0xe4eef6, 0, 'snow'); }
      keep.push([x - 4.5, x + 4.5, z - 4.5, z + 4.5]);
    }
    // frozen pond
    box(4.5, 13.5, 0, .02, -27, -19.5, 0x8fc4e4, 1, 'none'); box(5.5, 12.5, .02, .035, -26, -20.5, 0xa9d6ef, 1, 'none'); keep.push([3, 15, -29, -18]);
    box(-12, 9, 0, .02, 29.5, 36, 0x8fc4e4, 1, 'none'); box(-7.5, 7.5, .02, .035, 30.2, 35.3, 0xa9d6ef, 1, 'none'); keep.push([-13, 10, 28.5, 37]);
    // a street of market stalls in the east and a wood yard in the west
    for (const [x, z, c] of [[33.5, -14], [33.5, -9.5], [39.5, -14], [39.5, -9.5]].map((q, i) => [...q, bulbs[i]])) {
      box(x - 1.3, x + 1.3, 0, 1, z - .45, z + .45, 0x7b5538, 0, 'wood');
      for (const a of [-1.2, 1.2]) box(x + a - .06, x + a + .06, 1, 2.3, z - .06, z + .06, 0x5d4030, 0, 'wood');
      box(x - 1.6, x + 1.6, 2.3, 2.42, z - 1, z + 1, c, 0, 'none'); box(x - 1.55, x + 1.55, 2.42, 2.56, z - .95, z + .95, WHITE, 0, 'snow');
      keep.push([x - 2.4, x + 2.4, z - 2, z + 2]);
    }
    for (const [x, z] of [[-35, 4], [-35, 7.5]]) { for (let i = 0; i < 3; i++) box(x - 1.8 + i * .2, x + 1.8 - i * .2, i * .45, i * .45 + .45, z - .55, z + .55, i % 2 ? 0x7a5238 : 0x6b4630, 0, 'wood'); box(x - 1.4, x + 1.4, 1.35, 1.5, z - .5, z + .5, WHITE, 0, 'snow'); keep.push([x - 3, x + 3, z - 1.8, z + 1.8]); }
    // lamp posts, benches, wood piles and snowmen
    for (const [x, z] of [[7, 7], [-7, 7], [7, -7], [-7, -7]]) {
      box(x - .09, x + .09, 0, 3, z - .09, z + .09, 0x2b3138, 0, 'none'); box(x - .22, x + .22, 3, 3.45, z - .22, z + .22, 0xffe2a0, 1); box(x - .3, x + .3, 3.45, 3.58, z - .3, z + .3, WHITE, 1);
    }
    props.push(['bench', 0, 6.4, 2], ['bench', 0, -6.4, 0], ['bench', 6.6, 0, 1], ['bench', -6.6, 2.6, 3],
      ['snowman', 8.8, 11, 2], ['snowman', -23.5, 9, 1], ['snowman', 22, -4, 3], ['snowman', -8.5, -22, 0], ['snowman', 9, 29, 2], ['snowman', 15.5, -23, 3],
      ['crate', -10, 22.6, 0], ['crate', -10, 23.5, 0], ['crate', -10, 23, 0, .8], ['log', 11.6, 12.4, 0], ['log', 23, 23, 1], ['barrel', 13, -8, 0], ['barrel', -21.8, -10, 0], ['crate', 22.8, -8, 0], ['log', -12.2, -9.6, 0], ['log', -12.2, -9.1, 0], ['stump', 5, 20, 0],
      ['snowman', 36.5, -6, 2], ['snowman', -31, 44, 1], ['snowman', 44, 34, 3], ['snowman', -44, -14, 0], ['snowman', 8, -44, 0], ['snowman', 26, 44, 2], ['gift2', 36.5, -11.8, 0], ['gift', 33.4, -12, 1], ['crate', 42.6, -12, 0], ['barrel', 42.6, -10.8, 0], ['crate', -39.8, 6, 0], ['log', -31.6, 6, 1], ['bench', 5, 28, 2], ['bench', -12, 28.4, 2], ['barrel', 32.6, -36, 0], ['crate', -45, 40, 0], ['rock', -45, 8, 0], ['rock', 24, -45, 0], ['stump', 44, -20, 0], ['stump', -20, -45, 0]);
    for (const p of props) keep.push([p[1] - 1.3, p[1] + 1.3, p[2] - 1.3, p[2] + 1.3]);
    // spawns, in order around the map
    const spawns = [];
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + .15, r = 43.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); spawns.push([Math.cos(a) * Math.min(r, 50), Math.sin(a) * Math.min(r, 50)]); }
    // nudge any that would start inside something
    const blocked = (x, z) => boxes.some(b => b[7] === 0 && b[1] + b[4] > .1 && Math.abs(x - b[0]) < b[3] / 2 + .7 && Math.abs(z - b[2]) < b[5] / 2 + .7) || props.some(p => Math.hypot(p[1] - x, p[2] - z) < 1.6);
    for (const s of spawns) { for (let k = 0; k < 40 && (blocked(s[0], s[1]) || Math.max(Math.abs(s[0]), Math.abs(s[1])) > 46); k++) { s[0] *= .97; s[1] *= .97; } s[0] = r1(s[0]); s[1] = r1(s[1]); keep.push([s[0] - 2, s[0] + 2, s[1] - 2, s[1] + 2]); }
    for (let n = 0; trees.length < 62 && n < 5000; n++) {
      const x = -45 + rr() * 90, z = -45 + rr() * 90;
      if (keep.some(k => x > k[0] && x < k[1] && z > k[2] && z < k[3]) || trees.some(t => Math.hypot(t[0] - x, t[1] - z) < 4)) continue;
      trees.push([r1(x), r1(z), r2(.95 + rr() * .5)]);
    }
    for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, r = 54 + rr() * 11, k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); trees.push([r1(Math.cos(a) * r * k), r1(Math.sin(a) * r * k), r2(1.4 + rr() * .9)]); }
    return { title: 'Mistletoe Village', boxes, props, trees, spawns, lamps, drifts, bounds: [-47.6, 47.6, -47.6, 47.6],
      theme: { phong: 1, bg: 0xc9d6ea, sky: [0x5877b8, 0xf6d3c6, 0xc9d6e8], fog: [0xd2dced, 45, 150], hemi: [0xf3f6ff, 0x9fb4cc, .78], sun: [0xffdcb8, .42, [-14, 16, 10]], floor: 'snow', trim: 'snow', leaf: 0x2f6650, leaf2: 0xe6f0f7, trunk: 0x5a4030 } };
  }
  // ---------- the second map: a walled ice station with tunnels underneath ----------
  // Three stairs and two lifts join the levels. No buildings, only walls.
  function station() {
    const boxes = [], props = [], TOP = 4.4, R = 40, rr = LM.rng(77123), keepTop = [], keepLow = [];
    const WHITE = 0xf1f7fc, STONE = 0xbccad8, DARK = 0x3d4a5a, CONC = 0x8b97a3, TEAL = 0x2fc4b2, AMBER = 0xffb648;
    const box = (x1, x2, y1, y2, z1, z2, c, flag = 0, k = 'none') => { if (x2 - x1 > .01 && z2 - z1 > .01) boxes.push([(x1 + x2) / 2, y1, (z1 + z2) / 2, x2 - x1, y2 - y1, z2 - z1, c, flag, k]); };
    // stairs: foot in the tunnels, the way they climb. lifts: middle, width
    const stairs = [[-24, -17, 0, 1], [25, -22, -1, 0], [5, 27, 0, -1]], shafts = [[25, 13, 3.4], [-15, 14, 3.4]], RUN = .38, STEPS = 15, LEN = RUN * STEPS, W2 = 1.6;
    const holes = [];
    // two places where the ground has fallen in: jump down any time, a fall never hurts
    const pits = [[-12, -10], [13.5, 5.5]];
    for (const [x, z] of pits) {
      for (const [w, a, b] of [[2, -3.6, -2.3], [3.5, -2.3, 2.3], [2, 2.3, 3.6]]) { holes.push([x - w, x + w, z + a, z + b]); }
      // broken slabs of ice around the rim and a bank of fallen snow below
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .26, d = 4.25 + rr() * .35, w = .5 + rr() * .5, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = .12 + rr() * .22; box(px - w / 2, px + w / 2, TOP, TOP + h, pz - w / 2, pz + w / 2, i % 3 ? 0x9fd0ee : 0xc9e6f7, 1, 'none'); }
      for (const [w, h] of [[3, .1], [2.2, .22], [1.3, .34]]) box(x - w, x + w, 0, h, z - w, z + w, w > 2.5 ? 0xdbe7f1 : WHITE, 0, 'snow');
      keepTop.push([x - 6, x + 6, z - 6, z + 6]); keepLow.push([x - 5, x + 5, z - 5, z + 5]);
    }
    stairs.forEach(([x, z, dx, dz]) => {
      for (let i = 0; i < STEPS; i++) {
        const a = i * RUN, b = (i + 1) * RUN, y = TOP * (i + 1) / STEPS, c = i % 2 ? 0xaebccb : 0x9dacbc;
        if (dx) box(Math.min(x + dx * a, x + dx * b), Math.max(x + dx * a, x + dx * b), 0, y, z - W2, z + W2, c, 0, 'concrete');
        else box(x - W2, x + W2, 0, y, Math.min(z + dz * a, z + dz * b), Math.max(z + dz * a, z + dz * b), c, 0, 'concrete');
      }
      const ex = x + dx * LEN, ez = z + dz * LEN, h = dx ? [Math.min(x, ex), Math.max(x, ex), z - W2, z + W2] : [x - W2, x + W2, Math.min(z, ez), Math.max(z, ez)];
      holes.push(h);
      // a wall on the three closed sides up top, and side walls below
      const t = .35, rail = (x1, x2, z1, z2) => { box(x1, x2, TOP, TOP + 1.05, z1, z2, STONE, 0, 'stone'); box(x1 - .04, x2 + .04, TOP + 1.05, TOP + 1.2, z1 - .04, z2 + .04, WHITE, 0, 'snow'); };
      if (dx) { rail(h[0], h[1], h[2] - t, h[2]); rail(h[0], h[1], h[3], h[3] + t); dx > 0 ? rail(h[0] - t, h[0], h[2] - t, h[3] + t) : rail(h[1], h[1] + t, h[2] - t, h[3] + t); box(h[0], h[1], 0, 4, h[2] - t, h[2], DARK, 0, 'concrete'); box(h[0], h[1], 0, 4, h[3], h[3] + t, DARK, 0, 'concrete'); }
      else { rail(h[0] - t, h[0], h[2], h[3]); rail(h[1], h[1] + t, h[2], h[3]); dz > 0 ? rail(h[0] - t, h[1] + t, h[2] - t, h[2]) : rail(h[0] - t, h[1] + t, h[3], h[3] + t); box(h[0] - t, h[0], 0, 4, h[2], h[3], DARK, 0, 'concrete'); box(h[1], h[1] + t, 0, 4, h[2], h[3], DARK, 0, 'concrete'); }
      // amber lamps mark a stair from far away
      for (const q of [-1, 1]) { const px = ex + (dx ? 0 : q * (W2 + .18)), pz = ez + (dx ? q * (W2 + .18) : 0); box(px - .1, px + .1, TOP, TOP + 2.5, pz - .1, pz + .1, 0x2b3138); box(px - .22, px + .22, TOP + 2.5, TOP + 2.95, pz - .22, pz + .22, AMBER, 1); }
      const m = 2.6; keepTop.push([h[0] - m, h[1] + m, h[2] - m, h[3] + m], [ex - 2.4 + dx * 2, ex + 2.4 + dx * 2, ez - 2.4 + dz * 2, ez + 2.4 + dz * 2]); keepLow.push([h[0] - m, h[1] + m, h[2] - m, h[3] + m], [x - 2.4 - dx * 2, x + 2.4 - dx * 2, z - 2.4 - dz * 2, z + 2.4 - dz * 2]);
    });
    for (const [x, z, w] of shafts) {
      const a = w / 2, h = [x - a, x + a, z - a, z + a]; holes.push(h.map((v, i) => v + (i % 2 ? .04 : -.04)));
      // posts and a frame above, open on two sides, walled on the other two
      for (const q of [-1, 1]) for (const p of [-1, 1]) { const px = x + q * (a + .15), pz = z + p * (a + .15); box(px - .13, px + .13, 0, TOP + 3.1, pz - .13, pz + .13, DARK, 0, 'metal'); }
      box(x - a - .3, x + a + .3, TOP + 3.1, TOP + 3.3, z - a - .3, z + a + .3, DARK, 0, 'metal'); box(x - a - .3, x + a + .3, TOP + 3.3, TOP + 3.45, z - a - .3, z + a + .3, WHITE, 0, 'snow');
      for (const q of [-1, 1]) { box(x + q * (a + .15) - .1, x + q * (a + .15) + .1, TOP, TOP + 1.1, z - a, z + a, STONE, 0, 'metal'); box(x - a, x + a, TOP + 2.75, TOP + 3, z + q * (a + .2) - .05, z + q * (a + .2) + .05, TEAL, 1); box(x - a, x + a, 3.3, 3.55, z + q * (a + .2) - .05, z + q * (a + .2) + .05, TEAL, 1); }
      const m = 2.6; for (const k of [keepTop, keepLow]) k.push([x - a - m, x + a + m, z - a - m, z + a + m]);
    }
    // floors: the tunnels, then the slab above with its openings
    box(-R - 3, R + 3, -.4, 0, -R - 3, R + 3, 0x77838f, 0, 'tile');
    const cut = [...new Set([-R - 3, R + 3, ...holes.flatMap(h => [h[2], h[3]])])].sort((a, b) => a - b);
    for (let i = 0; i < cut.length - 1; i++) {
      const za = cut[i], zb = cut[i + 1], mid = (za + zb) / 2, row = holes.filter(h => mid > h[2] && mid < h[3]).sort((a, b) => a[0] - b[0]);
      let x = -R - 3;
      for (const h of [...row, [R + 3, R + 3]]) { box(x, h[0], TOP - .4, TOP - .14, za, zb, CONC, 0, 'concrete'); box(x, h[0], TOP - .14, TOP, za, zb, 0xd3e0eb, 0, 'snow'); x = h[1]; }
    }
    // the outside: solid ground, snow banks and jagged ice
    for (const q of [-1, 1]) {
      box(-90, 90, 0, TOP, q > 0 ? R + 3 : -90, q > 0 ? 90 : -R - 3, 0xd3e0eb, 1, 'snow'); box(q > 0 ? R + 3 : -90, q > 0 ? 90 : -R - 3, 0, TOP, -R - 3, R + 3, 0xd3e0eb, 1, 'snow');
      box(-R - 3, R + 3, 0, 4, q > 0 ? R : -R - 3, q > 0 ? R + 3 : -R, DARK, 0, 'concrete'); box(q > 0 ? R : -R - 3, q > 0 ? R + 3 : -R, 0, 4, -R, R, DARK, 0, 'concrete');
      box(-R - 3, R + 3, TOP, TOP + 24, q > 0 ? R : -R - .4, q > 0 ? R + .4 : -R, 0, 2); box(q > 0 ? R : -R - .4, q > 0 ? R + .4 : -R, TOP, TOP + 24, -R, R, 0, 2);
      for (let i = -R; i < R; i += 4) for (const turn of [0, 1]) {
        const h = 2.2 + rr() * 1.6, far = 3 + rr() * 9, wide = 1 + rr() * 2, tall = 3 + rr() * 8;
        const put = (a, b, y1, y2, c, d, col, f) => turn ? box(q > 0 ? c : -d, q > 0 ? d : -c, y1, y2, a, b, col, f, 'snow') : box(a, b, y1, y2, q > 0 ? c : -d, q > 0 ? d : -c, col, f, 'snow');
        put(i, i + 4, TOP, TOP + h, R, R + 2.6, WHITE, 0); put(i + 1, i + 1 + wide, TOP, TOP + tall, R + far, R + far + wide, i % 8 ? 0xb9d6ea : 0xa3c6e0, 1); put(i + 1.3, i + .7 + wide, TOP + tall, TOP + tall * 1.35, R + far + .3, R + far + wide - .3, 0xd6e9f5, 1);
      }
    }
    // big drifts on both levels
    const drifts = [[0, 0, TOP], [-30, 5, TOP], [31, 1, TOP], [-8, -31, TOP], [16, -12, TOP], [-29, 30, TOP], [17, 31, TOP], [33, -32, TOP], [-3, 13, 0], [-32, -29, 0], [10, -29, 0], [32, 29, 0], [-29, 24, 0], [9, -7, 0]];
    for (const [x, z, y] of drifts) { box(x - .75, x + .75, y, y + .8, z - .75, z + .75, 0, 2); (y ? keepTop : keepLow).push([x - 3.4, x + 3.4, z - 3.4, z + 3.4]); }
    // spawns, in order around the map: most on top, six below, picked so any number of players is split between the levels
    const spawns = [];
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + .1, low = [0, 1, 2, 3, 4, 5].includes(i), d = low ? 25 : 34, k = d / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); spawns.push([r1(Math.cos(a) * Math.min(k, d * 1.15)), r1(Math.sin(a) * Math.min(k, d * 1.15)), low ? 0 : TOP]); }
    const inside = (p, k, m) => p[0] > k[0] - m && p[0] < k[1] + m && p[1] > k[2] - m && p[1] < k[3] + m;
    for (const s of spawns) { const k = s[2] ? keepTop : keepLow; for (let n = 0; n < 60 && k.some(q => inside(s, q, -.8)); n++) { s[0] = r1(s[0] + (rr() - .5) * 3); s[1] = r1(s[1] + (rr() - .5) * 3); } }
    for (const s of spawns) (s[2] ? keepTop : keepLow).push([s[0] - 1.3, s[0] + 1.3, s[1] - 1.3, s[1] + 1.3]);
    // Walls. One corner, T, U or straight piece per 8 m square, never quite touching the next, so there is always a way round.
    function walls(keep, base, tall, shift, low) {
      const t = .32;
      const piece = (x1, x2, z1, z2, h, i) => {
        if (keep.some(k => x2 > k[0] && x1 < k[1] && z2 > k[2] && z1 < k[3])) return;
        if (!low) { box(x1, x2, base, base + h, z1, z2, i % 3 ? STONE : 0xa9bed2, 0, 'stone'); box(x1 - .07, x2 + .07, base + h, base + h + .16, z1 - .07, z2 + .07, WHITE, 0, 'snow'); return; }
        box(x1, x2, 0, 4, z1, z2, i % 3 ? CONC : 0x7b8895, 0, 'panel'); box(x1 - .015, x2 + .015, 1.1, 1.3, z1 - .015, z2 + .015, i % 2 ? TEAL : AMBER, 1);
      };
      let i = 0;
      for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
        const x = gx * 8.4 + shift, z = gz * 8.4 - shift; if (Math.abs(x) > R - 4 || Math.abs(z) > R - 4) continue;
        const kind = Math.floor(rr() * 5), turn = Math.floor(rr() * 4), h = low ? 4 : rr() < .3 ? 1.25 : tall - rr() * .7; i++;
        const arm = (d, a, b) => { const q = (d + turn) % 4, l = a + rr() * (b - a); q === 0 ? piece(x + t, x + l, z - t, z + t, h, i) : q === 1 ? piece(x - t, x + t, z + t, z + l, h, i) : q === 2 ? piece(x - l, x - t, z - t, z + t, h, i) : piece(x - t, x + t, z - l, z - t, h, i); };
        piece(x - t, x + t, z - t, z + t, h, i);
        for (const d of [[0, 1], [0, 2], [0, 1, 2], [0, 1, 3], [0, 1, 2]][kind]) arm(d, 2.3, 3.3);
      }
    }
    walls(keepTop, TOP, 3, 0, false); walls(keepLow, 0, 4, 2.1, true);
    // light strips under the ceiling, brighter ones by the ways up
    for (let x = -34; x <= 34; x += 8.5) for (let z = -34; z <= 34; z += 8.5) if (!holes.some(h => x > h[0] - 1 && x < h[1] + 1 && z > h[2] - 1 && z < h[3] + 1)) box(x - .9, x + .9, 3.9, 3.98, z - .12, z + .12, (x + z) % 3 ? 0xdff3ff : 0xffe4b0, 1);
    const free = (k, x, z) => !k.some(q => inside([x, z], q, -.6)) && !boxes.some(b => b[7] === 0 && (k === keepTop ? b[1] >= TOP - .01 : b[1] < 1 && b[1] + b[4] > .2) && Math.abs(b[0] - x) < b[3] / 2 + .7 && Math.abs(b[2] - z) < b[5] / 2 + .7);
    for (const [k, y, list] of [[keepTop, TOP, ['snowman', 'crate', 'barrel', 'snowman', 'gift', 'gift2', 'barrier', 'rock']], [keepLow, 0, ['crate', 'barrel', 'crate', 'toolbox', 'spool', 'pallet', 'gascan']]]) for (let n = 0, got = 0; n < 400 && got < 17; n++) { const x = r1(rr() * 72 - 36), z = r1(rr() * 72 - 36); if (!free(k, x, z) || props.some(p => p[4] === y && Math.hypot(p[1] - x, p[2] - z) < 6)) continue; props.push([list[got % list.length], x, z, Math.floor(rr() * 4), y]); got++; }
    const lamps = [...stairs.map(([x, z, dx, dz]) => [x - dx * 1.5, z - dz * 1.5, 3.2]), ...shafts.map(([x, z]) => [x, z + 2.6, 3])];
    return { title: 'Whiteout Station', boxes, props, spawns, lamps, drifts, levels: [0, TOP], lifts: shafts, bounds: [-R + .4, R - .4, -R + .4, R - .4], floors: [0, TOP],
      theme: { phong: 1, bg: 0xa9bfdd, sky: [0x2f4f8f, 0xd9c3d6, 0xb9cbe0], fog: [0xb7c8df, 38, 135], hemi: [0xe6eeff, 0xa7b5c7, .78], sun: [0xffd9b8, .42, [14, 18, 9]], floor: 'snow', trim: 'snow' } };
  }
  LM.MAPS.station = station; LM.MAP_TITLES.station = 'Whiteout Station';
  LM.MAPS.village = village;
  LM.MAP_MODES.snow = ['station', 'village'];
  LM.MAP_TITLES.village = 'Mistletoe Village';

  // ---------- drawing (only used by the page, never by the tests) ----------
  const T = window.THREE;
  LM.snow = { S, zone, outside, launch, lifts, ride, liftUnder };
  if (!T.InstancedMesh) return; // the rules tests run without a renderer
  let V = null, flash = 0, roofT = 0, indoors = false, stage = -1;
  const drink = { t: 0, len: 1, k: 0, kind: 0 }; // your own drink
  const dig = { t: 0, len: 1, k: 0 }, me3 = { id: '', down: false }; // your own scoop animation, and whether you are on the floor
  const shove = new Map(), numbers = [], landed = new Set(); // balls whose hit already made its own sound
  const seen = new Map(); // snowballs in the air, to splat them where they vanish
  const css = `@media(max-width:1100px){body.snowing #top>span:first-child{display:none}}
    #storm{position:fixed;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(210,232,255,.12) 25%,rgba(150,196,240,.55) 70%,rgba(90,140,205,.9))}
    .snum{position:absolute;left:0;top:0;font:italic 900 34px/1 var(--f-cond);color:#fff;-webkit-text-stroke:6px #171916;paint-order:stroke fill;pointer-events:none;will-change:transform;white-space:nowrap}
    #snowpow{position:absolute;left:50%;top:calc(50% + 34px);width:120px;height:9px;margin-left:-60px;border:2px solid #171916;background:#171916b0;pointer-events:none}#snowpow i{display:block;height:100%;width:0}
    #frost{position:fixed;inset:0;pointer-events:none;opacity:0;box-shadow:inset 0 0 90px 34px rgba(190,232,255,.85),inset 0 0 26px 10px #fff;transition:opacity .25s}
    #snowbar{position:absolute;right:24px;bottom:max(24px,env(safe-area-inset-bottom));width:84px;height:84px;border-radius:50%;background:rgba(19,24,32,.62);box-shadow:inset 0 0 0 3px rgba(255,255,255,.34);display:grid;place-items:center;pointer-events:none;transition:transform .15s,box-shadow .15s}
    #snowbar.hide{display:none}#snowbar svg{width:58px;height:58px}#snowbar.on{transform:scale(1.12);box-shadow:inset 0 0 0 4px #ffc534,0 0 18px rgba(255,197,52,.55)}
    #snowbar b{position:absolute;left:-3px;top:-3px;width:26px;height:26px;border-radius:50%;background:#fff;color:#171916;font:800 16px/26px var(--f-cond);text-align:center}
    body.touch #snowbar{width:58px;height:58px;right:calc(max(14px,env(safe-area-inset-right)) + 254px);bottom:max(14px,env(safe-area-inset-bottom))}body.touch #snowbar svg{width:40px;height:40px}
    @media(max-width:520px){body.touch #snowbar{right:max(14px,env(safe-area-inset-right));bottom:calc(max(14px,env(safe-area-inset-bottom)) + 296px)}}
    .pips{display:flex;gap:5px;align-items:center}.pips i{width:13px;height:13px;border-radius:50%;border:2px solid #cfe6f8}.pips i.on{background:#fff}`;

  function build() {
    const g = V = { ice: new Map(), bubbles: new Map(), lifts: [], items: new Map(), trails: new Map(), piles: new Map(), balls: [], held: new Map() };
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    g.storm = document.createElement('div'); g.storm.id = 'storm'; const hud = document.getElementById('hud'); hud.insertBefore(g.storm, hud.firstChild);
    g.frost = document.createElement('div'); g.frost.id = 'frost'; hud.insertBefore(g.frost, hud.firstChild);
    g.pow = document.createElement('div'); g.pow.id = 'snowpow'; g.pow.className = 'hide'; g.pow.innerHTML = '<i></i>'; hud.appendChild(g.pow);
    g.bar = document.createElement('div'); g.bar.id = 'snowbar'; g.bar.className = 'hide'; hud.appendChild(g.bar);
    g.white = new T.MeshPhongMaterial({ color: 0xffffff, emissive: 0x3c4c5c, shininess: 12 });
    g.ghostBall = g.white.clone(); g.ghostBall.transparent = true; g.ghostBall.opacity = S.ghost;
    // flat-bottomed, so nothing hangs through the floor into the level below
    const flat = (geo, y) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, Math.max(y, a.getY(i))); geo.computeVertexNormals(); return geo; };
    g.dome = new T.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    g.shardBig = flat(new T.OctahedronGeometry(1, 0), -.04);
    g.packed = new T.MeshPhongMaterial({ color: 0xd2e3f3, emissive: 0x1d2b3c, shininess: 14 }); // a touch bluer, so it stands out against the pile
    g.lump = new T.IcosahedronGeometry(1, 1);
    g.discGeo = new T.CircleGeometry(1, 28); g.discGeo.rotateX(-Math.PI / 2);
    g.ringGeo = new T.RingGeometry(.9, 1, 36); g.ringGeo.rotateX(-Math.PI / 2);
    // the wall of the storm: streaks of snow on a tall open cylinder
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), r = LM.rng(7);
    const f = x.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, 'rgba(70,140,255,.05)'); f.addColorStop(.35, 'rgba(52,122,255,.4)'); f.addColorStop(1, 'rgba(32,98,255,.62)');
    x.fillStyle = f; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(200,225,255,${.08 + r() * .3})`; x.fillRect(r() * 256, 60 + r() * 196, 5 + r() * 22, 1 + r() * 2); }
    x.fillStyle = 'rgba(150,195,255,.5)'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 2, 256);
    g.wallTex = new T.CanvasTexture(c); g.wallTex.wrapS = T.RepeatWrapping; g.wallTex.repeat.set(14, 1);
    g.edge = new T.Mesh(new T.CylinderGeometry(1, 1, .3, 96, 1, true), new T.MeshBasicMaterial({ color: 0x8fc4ff, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false, fog: false }));
    g.edge.position.y = .16; g.edge.renderOrder = 2; g.edge.visible = false; E.scene.add(g.edge);
    g.wall = new T.Mesh(new T.CylinderGeometry(1, 1, 22, 72, 1, true), new T.MeshBasicMaterial({ map: g.wallTex, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false, fog: false }));
    g.wall.position.y = 10.9; g.wall.renderOrder = 2; g.wall.visible = false; E.scene.add(g.wall);
    // falling snow follows the camera
    const n = E.mobile ? 350 : 900, p = new Float32Array(n * 3);
    for (let i = 0; i < p.length; i++) p[i] = Math.random() * 30 - 15;
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(p, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d'), dg = dx.createRadialGradient(16, 16, 2, 16, 16, 15); dg.addColorStop(0, '#fff'); dg.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = dg; dx.fillRect(0, 0, 32, 32);
    g.flakes = new T.Points(fg, new T.PointsMaterial({ size: .13, map: new T.CanvasTexture(dot), transparent: true, depthWrite: false, color: 0xffffff }));
    g.flakes.frustumCulled = false; g.flakes.visible = false; E.scene.add(g.flakes);
    g.hand = new T.Mesh(g.lump, g.white); g.hand.visible = false;
    // the aiming line: dashes along the flight
    g.dash = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92, fog: false }), 90); g.dash.frustumCulled = false; g.dash.visible = false; E.scene.add(g.dash);
    g.shard = new T.ConeGeometry(.055, .24, 5); g.shard.translate(0, .1, 0);
    g.cyl = new T.CylinderGeometry(1, 1, 1, 18);
    g.trailMat = new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false });
    g.shardMat = new T.MeshPhongMaterial({ color: 0xc9efff, emissive: 0x3a86b8, transparent: true, opacity: .85, shininess: 90 });
    g.bubble = new T.IcosahedronGeometry(1, 2); g.bubbleMat = new T.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending });
    return g;
  }
  // All piles of a size share one geometry for the snow and one for the
  // shovel and ice. Only the snow shrinks when someone scoops from it.
  function driftModel(big) {
    const heap = new T.Group(), gear = new T.Group();
    const pack = new LM.Art.SetBuilder('drift', {}, {});
    const banks = big
      ? [[0,0,0,.95,.516], [.102,.26,-.05,.689,.547], [-.077,.571,.023,.441,.49],
         [.493,0,.403,.5,.371], [-.52,0,-.36,.52,.401], [.175,.104,-.569,.461,.419]]
      : [[0,0,0,.62,.52], [.42,0,.12,.4,.3], [-.36,0,.24,.44,.34], [.05,0,-.42,.42,.3]];
    for (const [i,[x,y,z,r,h]] of banks.entries()) {
      pack.mesh(V.dome,x,y,z,r,h,r*.97,[0xacc5dd,0xc2d9ed,0xe2effa,0xbcd1e9][i%4],'snow',0,i*.8);
    }
    for (let i=0;i<(big?13:6);i++) {
      const a=i*2.4, r=(big?.851:.536)+.144*Math.cos(i*5);
      pack.mesh(V.dome,Math.sin(a)*r,.007,Math.cos(a)*r,.189,.074+.092*(i%4)/3,.202,0xb9d1e3,'snow');
    }
    pack.finish(heap);
    for (const piece of heap.children) {
      piece.material.emissive.setHex(0x0e1720);
      piece.receiveShadow = true;
    }
    if (big) {
      const k=new LM.Art.SetBuilder('shovel', {}, {});
      for (let j=0;j<7;j++) {
        const a=j*.9+.3, s=.3+(j*37%10)*.022;
        k.at(Math.cos(a)*1.35,0,Math.sin(a)*1.35,-a,()=>{
          k.mesh(V.shardBig,0,0,0,s,s*(1.5+j%3*.55),s,j%2?0x69b4dc:0x438dc7,'paint',.091,0,-.198);
          k.mesh(V.shardBig,.138,.024,.208,s*.452,s*1.34,s*.48,0x9fdcf7,'paint',0,.34,-.447);
        });
      }
      k.at(1.093,1.079,.711,.263,()=>{
        k.cyl(0,0,0,.034,1.393,0x99542d,'paint',10);
        k.cyl(0,.524,0,.042,.197,0xd92d28,'paint',10);
        k.plate(0,-.591,0,.393,.431,.077,0x546e88,'paint',.119);
        for(const a of [-1,1]){
          k.pipe([0,.527,0],[.116*a,.706,0],.023,0xc32d22,'paint',7);
          k.box(.113*a,-.592,.043,.023,.306,.082,0x9fb7c8);
        }
        k.pipe([-.14,.711,0],[.14,.711,0],.037,0xe34629);
      },0,-.56);
      k.finish(gear);
    }
    return {heap,gear};
  }
  function pileMesh(big) {
    const g = new T.Group(), rim = big ? 0x8b5cff : 0x3d8fd6;
    const key=big?'deepSnow':'looseSnow', model=V[key]||(V[key]=driftModel(big));
    const heap=model.heap.clone();
    if (big) g.add(model.gear.clone());
    const disc = new T.Mesh(V.discGeo, new T.MeshBasicMaterial({ color: big ? 0x7a6cf0 : 0x5f9fd4, transparent: true, opacity: .34, depthWrite: false })); disc.position.y = .025;
    const ring = new T.Mesh(V.ringGeo, new T.MeshBasicMaterial({ color: rim, transparent: true, opacity: .9, depthWrite: false })); ring.position.y = .035;
    g.add(heap, disc, ring); g.userData = { heap, disc, ring, rim, a: 0 };
    return g;
  }
  // Only the moving deck is a shot target. Retiring a lift also unhooks that
  // deck from the world so a second round cannot hit a stale platform.
  function clearLifts() {
    const world = V.lifts.world;
    for (const g of V.lifts) {
      const { deck, trim, knob } = g.userData;
      const index = world.solid.indexOf(deck);
      if (index !== -1) world.solid.splice(index, 1);
      E.scene.remove(g);
      for (const child of g.children) {
        if (child === trim) continue;
        if (child.geometry !== V.cyl) child.geometry.dispose();
        if (child !== knob && child.material.isMeshBasicMaterial) child.material.dispose();
      }
      if (trim) trim.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      knob.material.dispose();
    }
    V.lifts = [];
  }
  function addLift(W, l) {
    const g = new T.Group(), px = l.w / 2 - .3;
    const deck = new T.Mesh(new T.BoxGeometry(l.w - .06, .25, l.w - .06), E.texMat(0x55636f, 'metal'));
    const stripe = new T.Mesh(new T.BoxGeometry(l.w - .5, .02, l.w - .5), new T.MeshBasicMaterial({ color: 0x2fc4b2 }));
    const top = new T.Mesh(new T.BoxGeometry(l.w - .75, .03, l.w - .75), E.texMat(0x6f7f8c, 'metal'));
    deck.position.y = -.125; stripe.position.y = .005; top.position.y = .006;
    deck.receiveShadow = top.receiveShadow = true;
    deck.userData = { solid: 1, mk: 'metal' };
    const post = new T.Mesh(new T.BoxGeometry(.16, 1.05, .16), E.mat(0x2b3138));
    const face = new T.Mesh(new T.BoxGeometry(.34, .1, .34), E.mat(0xffb648));
    const knob = new T.Mesh(V.cyl, new T.MeshBasicMaterial({ color: 0xff3b30 }));
    post.position.set(px, .52, px); face.position.set(px, 1.08, px);
    knob.scale.set(.115, .09, .115); knob.position.set(px, 1.17, px);
    g.name = 'Snow lift'; g.add(deck, stripe, top, post, face, knob);
    const trim = LM.Art?.liftTrim?.(g, l.w);
    g.userData = { deck, knob, trim };
    g.position.set(l.x, 0, l.z); E.scene.add(g);
    W.solid.push(deck); V.lifts.push(g);
  }
  function releaseItem(g) {
    E.scene.remove(g);
    const { it, beam, ring } = g.userData;
    beam.geometry.dispose(); beam.material.dispose(); ring.material.dispose();
    if (it.userData.glass) {
      it.userData.glass.dispose();
      for (const child of it.children) if (child.geometry !== V.cyl) child.geometry.dispose();
    }
  }
  function hideAll() {
    if (!V) return;
    for (const g of V.piles.values()) { E.scene.remove(g); g.userData.disc.material.dispose(); g.userData.ring.material.dispose(); }
    V.piles.clear(); seen.clear(); V.round = '';
    for (const g of V.items.values()) releaseItem(g);
    V.items.clear(); for (const t of V.trails.values()) { E.scene.remove(t.mesh); t.mesh.geometry.dispose(); } V.trails.clear();
    for (const b of V.balls) b.visible = false;
    for (const m of V.held.values()) if (m.parent) m.parent.remove(m);
    V.held.clear();
    for (const id of [...downs]) release(id);
    for (const b of V.bubbles.values()) if (b.parent) b.parent.remove(b);
    V.bubbles.clear(); shove.clear(); dig.t = 0; if (V.clump) V.clump.visible = false; me3.down = false;
    for (const n of numbers.splice(0)) n.el.remove();
    papers.length = 0; if (V.paper) V.paper.count = 0;
    V.dash.visible = false; V.pow.classList.add('hide'); V.frost.style.opacity = 0;
    if (V.edge2) V.edge2.visible = false; clearLifts();
    V.edge.visible = V.wall.visible = V.flakes.visible = V.hand.visible = false;
    V.storm.style.opacity = 0; V.bar.classList.add('hide'); V.bar.dataset.k = ''; drink.t = 0; document.body.classList.remove('snowing'); stage = -1;
  }
  // the nearest pile you can scoop from
  function near(s, m) {
    let best = null, bd = 1e9;
    for (const q of s.snow || []) { const d = Math.hypot(q[1] - m.x, q[2] - m.z) - reachOf(q); if (q[4] >= 1 && d < 0 && d < bd && Math.abs(q[3] - m.y) < 1.4) { bd = d; best = q; } }
    return best;
  }

  // ---------- being knocked over ----------
  // While pl.rag > 0 a body is a ragdoll. Your own page moves you along with your ragdoll; other
  // pages draw one of their own and keep it close to where you really are.
  const downs = new Set();
  function release(id) { if (downs.delete(id)) E.ragdolls.remove(id); }
  function tumble(id, look, at, yaw, char) {
    const q = shove.get(id); shove.delete(id);
    E.ragdolls.remove(id);
    E.ragdolls.spawn(id, look, at, yaw, null, 'snow', false, char || null);
    if (!E.ragdolls.has(id)) return;
    downs.add(id); skin(E.ragdolls.model(id), true, !!look.ghost);
    if (q) E.ragdolls.push(id, q[0], 2.5 + Math.hypot(q[0], q[1]) * .22, q[1]);
  }
  // a hit arrived from the host
  function struck(e, pid, snd) {
    const [, , by, vic, n, , dmg, down, vx, vz, x, y, z] = e;
    if (dmg) shove.set(vic, [vx, vz]);
    if (by === pid) number(dmg ? '-' + dmg : 'Protected', x, y + .35, z, dmg ? ['#fff', '#fff', '#ffe27a', '#ffb52e', '#ff6a3c'][n] : '#9fdcff', dmg ? 28 + n * 7 : 22);
    if (vic === pid && dmg) flash = .3 + n * .1;
    // the smack: a heavier one for big or hard throws. Loud and close if you threw it or took it.
    const b = [...seen].map(([id, q]) => [id, Math.hypot(q[0] - x, q[1] - y, q[2] - z)]).sort((p, q) => p[1] - q[1])[0];
    if (b && b[1] < 6) landed.add(b[0]);
    const hard = down > S.down[0] + S.down[1] * .5 || (dmg && !down) || n >= 3, name = dmg ? hard ? 'snow_smash' : 'snow_hit' : 'snow_splat';
    if (by === pid || vic === pid) snd.play(name, vic === pid ? 1.15 : 1); else snd.at(name, x, y, z, 1.1, 'hit' + vic);
  }
  // While you are down the camera sits in your ragdoll's head and rolls with it.
  const _hq = new T.Quaternion();
  function headCam(cam, m, dt, calm, first) {
    const u = E.ragdolls.model(me3.id).userData, p = u.neck.position;
    u.neck.visible = false; // or you would see the inside of your own face
    cam.rotation.set(m.pitch, m.yaw, 0, 'YXZ'); _hq.copy(cam.quaternion).slerp(u.neck.quaternion, calm ? .12 : .72);
    if (first || !V.headQ) V.headQ = _hq.clone(); else V.headQ.slerp(_hq, 1 - Math.exp(-dt * 11));
    const g = E.groundAt(p.x, p.z, .1, p.y + .1);
    cam.position.set(p.x, Math.max(p.y + .04, g + .24), p.z); cam.quaternion.copy(V.headQ);
  }
  // the last hit throws the body too
  function died(id) { const q = shove.get(id); shove.delete(id); if (q && E.ragdolls.has(id)) E.ragdolls.push(id, q[0] * 1.2, 4, q[1] * 1.2); }
  // move your own body along with your ragdoll
  function drag(id, m, dt, rad, hgt) {
    const p = E.ragdolls.at(id);
    let vx = 0, vz = 0;
    if (p && dt > 0) { vx = (p.x - m.x) / dt; vz = (p.z - m.z) / dt; const l = Math.hypot(vx, vz); if (l > 45) { vx *= 45 / l; vz *= 45 / l; } }
    m.hvx = m.hvz = 0; E.move(m, vx, vz, dt, rad, hgt);
  }
  const pace = (me) => me.dig > 0 || dig.t > 0 ? .3 : me.drink > 0 || drink.t > 0 ? .5 : me.slow > 0 ? S.icy : 1;

  // Icy skin and ghosts: swap every material for a frosted or see-through copy, and grow a few crystals.
  function skin(g, icy, ghost) {
    const u = g.userData, want = (icy ? 1 : 0) + (ghost ? 2 : 0);
    if ((u.skinned || 0) === want) return;
    u.skinned = want;
    if (icy && !u.shards && u.waist) {
      u.shards = [];
      const put = (to, x, y, z, rx, rz, k) => { const c = new T.Mesh(V.shard, V.shardMat); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); c.scale.setScalar(k); c.userData.keep = 1; to.add(c); u.shards.push(c); };
      put(u.waist, .2, .66, .02, .2, -.6, 1.2); put(u.waist, -.22, .64, 0, .1, .7, 1.4); put(u.waist, .05, .5, .17, 1.2, -.2, 1.5); put(u.waist, -.1, .35, .17, 1.4, .3, 1.1);
      put(u.neck, .08, .2, 0, .2, -.35, 1); put(u.neck, -.06, .21, .05, .4, .3, 1.3); put(u.armL, -.06, -.12, .02, 0, 1.3, 1); put(u.armR, .06, -.1, .02, 0, -1.3, 1.1); put(u.kneeL, 0, -.02, -.07, -1.2, 0, .8);
    }
    for (const c of u.shards || []) c.visible = icy && !ghost;
    g.traverse(o => {
      if (!o.isMesh || o.userData.keep || o.userData.pp) return;
      const plain = o.userData.warm || o.material;
      o.userData.warm = want ? plain : null;
      if (want) {
        if (!V.ice.has(plain)) V.ice.set(plain, []);
        const set = V.ice.get(plain);
        if (!set[want]) {
          const k = set[want] = plain.clone();
          if (icy) { k.color.lerp(new T.Color(0xb4e6ff), .62); if (k.emissive) k.emissive.setHex(0x1d4c70); }
          if (ghost) { k.transparent = true; k.opacity = S.ghost; }
        }
        o.material = set[want];
      } else o.material = plain;
      o.castShadow = !ghost;
    });
  }
  // ---------- making a snowball ----------
  // One scoop, 0 to 1: push both hands in, lift out a loose clump, press it three times while turning it, bring it up.
  const soft = (a, b, k) => { k = clamp((k - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const PRESS = [.5, .64, .78];
  function packing(k) {
    let press = 0;
    for (const p of PRESS) press = Math.max(press, Math.exp(-(((k - p) / .035) ** 2)));
    return { reach: soft(0, .16, k) * (1 - soft(.22, .44, k)), lift: soft(.2, .44, k), pack: soft(.4, .5, k), press, up: soft(.86, 1, k),
      made: (soft(PRESS[0] - .03, PRESS[0] + .03, k) + soft(PRESS[1] - .03, PRESS[1] + .03, k) + soft(PRESS[2] - .03, PRESS[2] + .03, k)) / 3, turn: soft(.53, .62, k) + soft(.67, .76, k) };
  }
  // sounds and falling crumbs as the scoop passes each moment. o: remembers how far it has got
  function packFx(o, k, own, snd, at, key) {
    const cue = (n, t, f) => { if (o.k < t && k >= t) f(n); };
    const play = (name, v) => own ? snd.play(name, v) : snd.at(name, at[0], at[1] + .8, at[2], v, name + key);
    cue(0, .02, () => play('snow_dig', 1));
    cue(0, .24, () => E.effects.crumbs([at[0], at[1] + .45, at[2]], 9));
    PRESS.forEach((t, i) => cue(i, t - .02, () => { play('snow_press', .8 + i * .12); E.effects.crumbs(at.hand || [at[0], at[1] + 1.1, at[2]], 4 - i); }));
    o.k = k;
  }
  function clumpMesh() {
    const g = new T.Group();
    for (const [x, y, z, s] of [[0, 0, 0, .7], [.55, .1, .1, .5], [-.5, .05, .15, .55], [.1, .5, -.1, .45], [-.1, -.25, -.45, .5], [.25, .2, .5, .42]]) { const m = new T.Mesh(V.lump, V.white); m.userData.home = [x, y, z, s]; m.userData.keep = 1; m.castShadow = true; g.add(m); }
    return g;
  }
  // loose lumps close up into one round ball as it is pressed
  function shapeClump(g, made, r, squash) {
    g.children.forEach((m, i) => { const [x, y, z, s] = m.userData.home, k = 1 - made; m.position.set(x * k, y * k, z * k); m.scale.setScalar(i ? s * (.35 + .65 * k) : s + (1 - s) * made); m.rotation.set(i * k, i * 2 * k, 0); });
    g.scale.set(r * (1 - squash * .22), r * (1 + squash * .12), r * (1 + squash * .12));
  }

  // poses on top of the walking animation, for everyone you can see: scooping, winding up, throwing
  function pose(v, pl, dt, snd) {
    v.snd = snd;
    const u = v.char.userData, to = (k, want, s) => (u[k] = (u[k] || 0) + (want - (u[k] || 0)) * Math.min(1, dt * s));
    const a = to('snAim', pl.aim && !(pl.rag > 0) ? 1 : 0, 7), d = to('snDig', pl.dig > 0 ? 1 : 0, 11), mix = (x, y, k) => x + (y - x) * k;
    // holding or drinking something
    const kind = (pl.hold | 0) - 1, h = to('snHold', kind >= 0 && !(pl.rag > 0) ? 1 : 0, 9);
    for (const q of [0, 1]) { const g = v.drinks && v.drinks[q]; if (g) g.visible = kind === q && pl.fx !== 'ghost'; }
    if (kind >= 0) {
      const hand = u.handR || u.armR; v.drinks ||= [];
      const g = v.drinks[kind] ||= drinkModel(kind); if (g.parent !== hand) hand.add(g);
      if (pl.drink > 0) { v.sip ||= { k: 0 }; } else v.sip = null;
      const k = v.sip ? clamp(1 - pl.drink / S.items.drink, 0, 1) : 0, q = drinking(k);
      if (v.sip) drinkFx(v.sip, k, kind, false, snd, [v.cur.x, v.cur.y, v.cur.z], v.id);
      g.scale.setScalar(.42); g.position.set(0, -.33, -.13); g.rotation.set(-1.45 * h + .25 * q.tip, 0, 0); shimmer(g, performance.now() / 1000); if (g.userData.cork) g.userData.cork.visible = k < .08;
      u.armR.rotation.set(mix(u.armR.rotation.x, .55 + 1.05 * q.up, h), 0, mix(u.armR.rotation.z, .05 - .42 * q.up, h)); u.elbR.rotation.x = mix(u.elbR.rotation.x, .95 + 1.05 * q.up + .06 * q.gulp, h);
      if (q.open > .01) { u.armL.rotation.set(mix(u.armL.rotation.x, .75, q.open), 0, mix(u.armL.rotation.z, .4, q.open)); u.elbL.rotation.x = mix(u.elbL.rotation.x, 1.1, q.open); }
      u.neck.rotation.x = mix(u.neck.rotation.x, .5 * q.tip + .05 * q.gulp, h * q.up);
    }
    if (a > .01 && v.swing <= 0) {
      // side on, throwing arm cocked behind the head, the other hand pointing at the target
      const p = v.cur.pitch || 0;
      u.waist.rotation.y = mix(u.waist.rotation.y, -.75, a); u.waist.rotation.x = mix(u.waist.rotation.x, .16 + p * .3, a);
      u.armR.rotation.set(mix(u.armR.rotation.x, 2.35 + p * .4, a), 0, mix(u.armR.rotation.z, .75, a)); u.elbR.rotation.x = mix(u.elbR.rotation.x, 1.25, a);
      u.armL.rotation.set(mix(u.armL.rotation.x, 1.5 + p, a), 0, mix(u.armL.rotation.z, -.6, a)); u.elbL.rotation.x = mix(u.elbL.rotation.x, .08, a);
      u.neck.rotation.y = mix(u.neck.rotation.y, .7, a);
      if (v.spd < 1) { u.legL.rotation.x += .32 * a; u.legR.rotation.x -= .3 * a; u.kneeR.rotation.x -= .22 * a; }
    }
    if (pl.dig > 0) { if (!v.pack) v.pack = { t: 0, k: 0 }; v.pack.t += dt; } else if (d < .03) v.pack = null;
    const hold = v.pack && d > .03;
    if (hold) {
      const k = Math.min(1, v.pack.t / S.dig), a = packing(k), sway = Math.sin(a.turn * Math.PI) * .12;
      if (pl.dig > 0) packFx(v.pack, k, false, v.snd, [v.cur.x - Math.sin(v.cur.yaw) * .5, v.cur.y, v.cur.z - Math.cos(v.cur.yaw) * .5], v.id);
      // reach low into the pile, then rise with cupped hands and press the ball in front of the chest
      const bend = -1.15 * a.reach - .55 * (1 - a.lift) * (1 - a.reach) - .2 * a.pack - .05 * a.press;
      u.waist.rotation.x = mix(u.waist.rotation.x, bend, d); u.waist.rotation.y = mix(u.waist.rotation.y, sway, d);
      const ax = 1.25 - .35 * a.reach - .45 * a.lift, el = .15 + 1.15 * a.lift, wide = .1 - .42 * a.lift - .1 * a.press;
      u.armR.rotation.set(mix(u.armR.rotation.x, ax + sway, d), 0, mix(u.armR.rotation.z, wide, d)); u.armL.rotation.set(mix(u.armL.rotation.x, ax - sway, d), 0, mix(u.armL.rotation.z, -wide, d));
      u.elbR.rotation.x = mix(u.elbR.rotation.x, el, d); u.elbL.rotation.x = mix(u.elbL.rotation.x, el, d);
      u.neck.rotation.x = mix(u.neck.rotation.x, -.35 + .25 * a.reach, d); u.neck.rotation.y = mix(u.neck.rotation.y, 0, d);
      if (!v.clump) { v.clump = clumpMesh(); }
      if (v.clump.parent !== u.waist) u.waist.add(v.clump);
      const n = Math.min(S.max, (pl.ball | 0) + (pl.dig > 0 ? 1 : 0)), size = S.ballSize[pl.fx] || 1;
      v.clump.visible = k > .2 && pl.dig > 0; shapeClump(v.clump, a.made, S.radius[Math.max(1, n)] * size / (v.snSize || 1) * (1.25 - .25 * a.made) * Math.max(.2, a.lift), a.press);
      v.clump.position.set(0, .26 + .28 * a.lift, -.47 - .03 * (1 - a.lift)); v.clump.rotation.set(a.turn * 1.4, a.turn * 1.1, 0);
    } else if (v.clump) v.clump.visible = false;
  }

  // ---------- party papers for a knockout ----------
  const PAPER = 480, papers = [], TINTS = [0xff4b4b, 0xffc534, 0x3fd0e0, 0x7ed957, 0xff7eb6, 0x8c6bff, 0xffffff];
  function party(x, y, z, snd) {
    if (!V || ![x, y, z].every(Number.isFinite)) return;
    snd.at('party_pop', x, y + 1, z, 1.3, 'party' + Math.round(x * 10));
    if (!V.paper) {
      V.paper = new T.InstancedMesh(new T.PlaneGeometry(.13, .08), new T.MeshBasicMaterial({ side: T.DoubleSide }), PAPER); V.paper.frustumCulled = false; E.scene.add(V.paper);
      const c = new T.Color(); for (let i = 0; i < PAPER; i++) V.paper.setColorAt(i, c.setHex(TINTS[i % TINTS.length]));
      V.paper.count = 0;
    }
    const floor = E.groundBelow(x, z, y + .3);
    for (let i = 0, n = E.mobile ? 70 : 150; i < n; i++) {
      if (papers.length >= PAPER) papers.shift();
      const a = rand(0, 6.28), out = rand(.6, 4.6), up = rand(4.5, 11);
      papers.push({ p: new T.Vector3(x + rand(-.2, .2), y + rand(.5, 1.5), z + rand(-.2, .2)), v: new T.Vector3(Math.cos(a) * out, up, Math.sin(a) * out), a: rand(0, 6), b: rand(0, 6), s: rand(4, 13), t: 0, life: rand(3.2, 5), floor: floor + .02, tint: TINTS[i % TINTS.length], size: rand(.8, 1.7), lean: rand(-.2, .2) });
    }
  }
  const _e = new T.Euler(), _pq = new T.Quaternion(), _ps = new T.Vector3(), _pm = new T.Matrix4(), _pc = new T.Color();
  function drawPapers(dt) {
    if (!V.paper) return;
    for (let i = papers.length - 1; i >= 0; i--) if ((papers[i].t += dt) > papers[i].life) papers.splice(i, 1);
    papers.forEach((q, i) => {
      const down = q.p.y <= q.floor;
      if (!down) { const k = Math.exp(-dt * 2.6); q.v.x *= k; q.v.z *= k; q.v.y = q.v.y * k - 7 * dt; q.p.addScaledVector(q.v, dt); q.p.x += Math.sin(q.t * 5 + q.a) * .35 * dt; q.a += q.s * dt; q.b += q.s * .6 * dt; if (q.p.y < q.floor) q.p.y = q.floor; }
      down ? _e.set(-Math.PI / 2 + q.lean, 0, q.b) : _e.set(q.a, q.b, q.a * .5);
      V.paper.setMatrixAt(i, _pm.compose(q.p, _pq.setFromEuler(_e), _ps.setScalar(q.size * Math.min(1, (q.life - q.t) * 2)))); V.paper.setColorAt(i, _pc.setHex(q.tint));
    });
    V.paper.count = papers.length; V.paper.instanceMatrix.needsUpdate = true; if (V.paper.instanceColor) V.paper.instanceColor.needsUpdate = true;
  }

  // ---------- damage numbers ----------
  function number(text, x, y, z, color, size) {
    if (!V || ![x, y, z].every(Number.isFinite)) return;
    const el = document.createElement('div'); el.className = 'snum'; el.textContent = text; el.style.color = color; el.style.fontSize = size + 'px'; el.style.opacity = 0;
    document.getElementById('hud').appendChild(el);
    numbers.push({ el, p: new T.Vector3(x, y, z), t: 0 });
  }
  const _v = new T.Vector3();
  function drawNumbers(dt) {
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i]; n.t += dt;
      if (n.t > 1.25) { n.el.remove(); numbers.splice(i, 1); continue; }
      _v.copy(n.p); _v.y += .9 * (1 - Math.pow(1 - n.t / 1.25, 2)); _v.project(E.camera);
      const pop = n.t < .12 ? .4 + n.t / .12 * .9 : Math.max(1, 1.3 - (n.t - .12) * 2.5);
      n.el.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(2)})`;
      n.el.style.opacity = _v.z > 1 ? 0 : Math.min(1, (1.25 - n.t) * 3).toFixed(2);
    }
  }

  // ---------- the white streak behind a thrown snowball ----------
  // It is worked out backwards from the ball's flight, so it is always smooth. After the ball lands it catches up and is gone.
  const TAIL = 18;
  function trail(id, p, vel, rad, age, gone) {
    let q = V.trails.get(id);
    if (!q) {
      const g = new T.BufferGeometry(), col = new Float32Array(TAIL * 8), ix = [];
      for (let i = 0; i < TAIL; i++) { const a = 1 - Math.pow(i / (TAIL - 1), 1.5); for (const k of [0, 4]) { col[i * 8 + k] = col[i * 8 + k + 1] = col[i * 8 + k + 2] = 1; col[i * 8 + k + 3] = a; } if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } }
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(TAIL * 6), 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(ix);
      q = { mesh: new T.Mesh(g, V.trailMat), p: null, v: null }; q.mesh.frustumCulled = false; q.mesh.renderOrder = 3; E.scene.add(q.mesh); V.trails.set(id, q);
    }
    if (p) { q.p = p; q.v = vel; q.rad = rad; q.age = age; q.gone = 0; } else q.gone = gone;
    const L = Math.min(.26, q.age), a = q.mesh.geometry.attributes.position.array, cam = E.camera.position, [vx, vy, vz] = q.v;
    for (let i = 0; i < TAIL; i++) {
      const k = i / (TAIL - 1), t = Math.min(L, q.gone + (L - q.gone) * k), x = q.p[0] - vx * t, y = q.p[1] - vy * t - S.gravity * t * t / 2, z = q.p[2] - vz * t;
      // a ribbon that always faces you
      _s.set(vx, vy + S.gravity * t, vz).cross(_a.set(cam.x - x, cam.y - y, cam.z - z)).normalize().multiplyScalar(q.rad * .95 * (1 - k * .85));
      a.set([x + _s.x, y + _s.y, z + _s.z, x - _s.x, y - _s.y, z - _s.z], i * 6);
    }
    q.mesh.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- pickups ----------
  // a can or a flask, standing on its own base
  function drinkModel(kind) {
    const it = new T.Group(), add = (geo, mat, y, sx, sy) => { const m = new T.Mesh(geo, mat); m.position.y = y; m.scale.set(sx, sy, sx); m.castShadow = true; m.userData.keep = 1; it.add(m); return m; }, cyl = V.cyl;
    if (kind) {
      const glass = new T.MeshPhongMaterial({ color: 0xb46bff, emissive: 0x5a1f9e, transparent: true, opacity: .88, shininess: 120 });
      add(new T.SphereGeometry(1, 16, 12), glass, .24, .24, .24); add(cyl, glass, .5, .075, .2); it.userData.cork = add(cyl, E.mat(0xa9743f), .63, .09, .09); it.userData.glass = glass;
    } else { add(cyl, E.mat(0xd3222a), .27, .14, .4); add(cyl, E.mat(0xf6f3ea), .27, .143, .1); add(cyl, E.mat(0xc9ced4), .49, .12, .05); add(cyl, E.mat(0xc9ced4), .06, .12, .05); }
    return it;
  }
  // the flask keeps changing colour, so it never gives its effect away
  function shimmer(it, t) { const q = it.userData.glass; if (q) { q.color.setHSL((t * .22) % 1, .75, .62); q.emissive.setHSL((t * .22) % 1, .8, .25); } }
  // One drink, 0 to 1: open it, lift it, tip it back in gulps, lower it.
  const GULPS = [.36, .48, .6, .72, .84];
  function drinking(k) { let gulp = 0; for (const g of GULPS) gulp = Math.max(gulp, Math.exp(-(((k - g) / .03) ** 2))); return { open: soft(0, .07, k) * (1 - soft(.12, .2, k)), up: soft(.16, .32, k) * (1 - soft(.9, 1, k)), tip: soft(.28, .4, k) * (1 - soft(.88, .97, k)) * (.8 + .25 * k), gulp }; }
  function drinkFx(o, k, kind, own, snd, at, key) {
    const play = (name, v) => own ? snd.play(name, v) : snd.at(name, at[0], at[1] + 1.5, at[2], v, name + key), cue = (t, f) => { if (o.k < t && k >= t) f(); };
    cue(.08, () => play(kind ? 'cork_pop' : 'can_open', .9)); for (const g of GULPS) cue(g, () => play('gulp', .8));
    o.k = k;
  }
  function itemMesh(kind) {
    const g = new T.Group(), it = drinkModel(kind), glow = kind ? 0xb46bff : 0xff5a4a;
    const beam = new T.Mesh(new T.CylinderGeometry(.32, .32, 3.4, 16, 1, true), new T.MeshBasicMaterial({ color: glow, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false })); beam.position.y = 1.7;
    const ring = new T.Mesh(V.ringGeo, new T.MeshBasicMaterial({ color: glow, transparent: true, opacity: .9, depthWrite: false })); ring.position.y = .04; ring.scale.setScalar(.55);
    g.add(it, beam, ring); g.userData = { it, beam, ring, kind };
    return g;
  }
  const FX = { ghost: ['Ghost', 'You are almost invisible', '#d8c6ff'], tiny: ['Tiny', 'Harder to hit, but hits hurt more', '#8dffb0'], huge: ['Huge', 'Easier to hit, but hits hurt less', '#ffb35c'] };
  // someone put something in their pocket
  function took(e, pid, c) {
    const [, , id, kind] = e;
    if (id === pid) { c.toast((kind ? 'Potion' : 'Cola') + ' picked up' + (c.touch ? '' : '. Press 1 to take it out')); c.snd.play('pick', .9); }
    else if (c.at) c.snd.at('pick', c.at[0], c.at[1] + 1, c.at[2], .7, 'it' + id);
  }
  // someone finished a drink, and only now does anyone find out what the potion was
  function drank(e, pid, c) {
    const [, , id, kind, fx] = e;
    if (id === pid) { drink.t = 0; if (kind) c.say(FX[fx][0] + '!', FX[fx][1], 2600); else c.toast('Cola: +10 health over 5 seconds'); c.snd.play(kind ? 'disguise' : 'clue_done', .6); }
    else if (c.at && kind) { c.snd.at('disguise', c.at[0], c.at[1] + 1, c.at[2], .8, 'dk' + id); E.fx('poof', [c.at[0], c.at[1] + .8, c.at[2]]); }
  }

  // ---------- the aiming line ----------
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _a = new T.Vector3(), _b = new T.Vector3(), fwd = new T.Vector3(0, 0, 1);
  function drawAim(c, power) {
    // it only knows about the map, not about players, so judging a hit is up to you
    const { m, me } = c, rad = S.radius[me.ball] * (S.ballSize[me.fx] || 1), h = .008, w = [m.x, m.y, m.z];
    let [x, y, z, vx, vy, vz] = launch(w, m.yaw, m.pitch, power, handAt(me, w, m.crouch)), t = 0, run = 0, count = 0, land = false;
    const rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw); // it leaves your hand on the right and joins the true path
    const shown = (o, px, py, pz) => { const k = Math.max(0, 1 - run / 5); return o.set(px + rx * .3 * k, py - .22 * k, pz + rz * .3 * k); };
    shown(_a, x, y, z); let mark = 1.1;
    while (t < 5 && !land) {
      const ox = x, oy = y, oz = z;
      x += vx * h; y += vy * h - S.gravity * h * h / 2; z += vz * h; vy -= S.gravity * h; t += h; run += Math.hypot(x - ox, y - oy, z - oz);
      land = y < .03 || !!solidAt(x, y, z, rad * .4);
      if (run >= mark || land) {
        shown(_b, x, y, z);
        if (count < 90 && run > 1.2) {
          const len = _a.distanceTo(_b), wide = .005 + Math.min(run, 45) * .0032;
          _q.setFromUnitVectors(fwd, _s.subVectors(_b, _a).normalize()); _m.compose(_a.clone().lerp(_b, .5), _q, _s.set(wide, wide, len * .62)); V.dash.setMatrixAt(count++, _m);
        }
        _a.copy(_b); mark = run + .8 + run * .02;
      }
    }
    V.dash.count = count; V.dash.instanceMatrix.needsUpdate = true; V.dash.visible = count > 0;
    V.dash.material.color.setHex(power >= 1 ? 0xffc534 : 0xffffff);
  }

  // every frame. c: {s, me, m, views, dt, rem, age (seconds since the last host update), alive, say, snd,
  //                  id (you), charge (0-1), look(id): how to draw someone}
  function frame(c) {
    const { s, m, dt } = c;
    if (!s || s.mode !== 'snow') { if (V && (V.flakes.visible || V.piles.size)) hideAll(); return; }
    if (!V) build();
    document.body.classList.add('snowing');
    dig.t = c.alive && !(c.me.rag > 0) ? Math.max(0, dig.t - dt) : 0;
    drink.t = c.alive && !(c.me.rag > 0) && c.slot === drink.kind ? Math.max(0, drink.t - dt) : 0;
    if (drink.t > 0) drinkFx(drink, 1 - drink.t / drink.len, drink.kind - 1, true, c.snd);
    V.hand.visible = false; // hand() shows it again while you are alive
    const W = E.world(), cam = E.camera.position, z = zone(s, c.rem), t = performance.now() / 1000;
    // Ids start again every round, so nothing drawn may carry over from the last one.
    if (V.round !== s.rd + W.name) {
      V.round = s.rd + W.name;
      for (const g of V.piles.values()) { E.scene.remove(g); g.userData.disc.material.dispose(); g.userData.ring.material.dispose(); }
      for (const g of V.items.values()) releaseItem(g);
      for (const q of V.trails.values()) { E.scene.remove(q.mesh); q.mesh.geometry.dispose(); }
      V.piles.clear(); V.items.clear(); V.trails.clear(); seen.clear(); landed.clear(); shove.clear(); stage = -1;
    }
    // piles
    const ids = new Set(), pick = c.alive && (c.me.ball | 0) < S.max ? near(s, m) : null;
    for (const [id, x, pz, y, amt, most] of s.snow || []) {
      ids.add(id);
      let g = V.piles.get(id);
      if (!g) { g = pileMesh(most > S.small.max); g.rotation.y = id * 1.7; g.userData.a = amt; V.piles.set(id, g); E.scene.add(g); }
      g.position.set(x, y, pz);
      const u = g.userData; u.a += (amt - u.a) * Math.min(1, dt * 6);
      const big = most > S.small.max, w = big ? 1.1 + u.a * .05 : .55 + u.a * .2; u.heap.scale.set(w, big ? .55 + u.a * .16 : .4 + u.a * .24, w);
      const on = pick && pick[0] === id, rs = (big ? 1.95 : w * 1.05) + (on ? .08 * Math.sin(t * 7) : 0);
      u.disc.scale.setScalar(big ? 1.95 : w * 1.05); u.ring.scale.setScalar(rs); u.ring.material.color.setHex(on ? 0xffb000 : u.rim);
    }
    for (const [id, g] of V.piles) if (!ids.has(id)) { E.scene.remove(g); g.userData.disc.material.dispose(); g.userData.ring.material.dispose(); V.piles.delete(id); }
    // pickups turn and bob in the air
    const its = new Set();
    for (const [id, x, pz, y, kind] of s.items || []) {
      its.add(id);
      let g = V.items.get(id);
      if (!g) { g = itemMesh(kind); V.items.set(id, g); E.scene.add(g); }
      g.position.set(x, y, pz);
      const u = g.userData; u.it.rotation.y = t * 2.2; u.it.position.y = .42 + Math.sin(t * 2.6 + id) * .09; u.beam.material.opacity = .13 + .05 * Math.sin(t * 4);
      shimmer(u.it, t);
    }
    for (const [id, g] of V.items) if (!its.has(id)) { releaseItem(g); V.items.delete(id); }
    // snowballs, moved on a little between host updates
    const L = s.balls || [], lead = Math.min(.1, c.age);
    while (V.balls.length < L.length) { const b = new T.Mesh(V.lump, V.white); b.castShadow = true; E.scene.add(b); V.balls.push(b); }
    const now = new Set();
    V.balls.forEach((b, i) => {
      b.visible = i < L.length;
      if (!b.visible) return;
      const [id, by, n, x, y, bz, vx, vy, vz, , size] = L[i], rad = S.radius[n] * (size || 1);
      if (!seen.has(id) && c.views.has(by)) { c.views.get(by).swing = .75; c.snd.at('swing', x, y, bz, .9, 'sw' + by); } // whoever threw it swings their arm
      // stop the drawn ball at walls, so a fast one never shows on the far side
      b.position.set(x, y, bz);
      for (let k = 1; k <= 8; k++) { const q = lead * k / 8, px = x + vx * q, py = y + vy * q - S.gravity * q * q / 2, pz = bz + vz * q; if (py < .05 || solidAt(px, py, pz, 0)) break; b.position.set(px, py, pz); }
      b.scale.setScalar(rad); b.rotation.set(t * 9, t * 5, 0);
      const born = seen.has(id) ? seen.get(id)[4] : t - .04;
      now.add(id); seen.set(id, [b.position.x, b.position.y, b.position.z, n, born]);
      trail(id, [b.position.x, b.position.y, b.position.z], [vx, vy - S.gravity * lead, vz], rad, t - born);
    });
    for (const [id, p] of seen) if (!now.has(id)) { seen.delete(id); if (s.ph !== 'end') { E.effects.snow(p, p[3]); if (!landed.delete(id)) c.snd.at('snow_splat', p[0], p[1], p[2], .55 + p[3] * .15, 'sn' + id); } }
    for (const [id, q] of V.trails) if (!now.has(id)) { if (q.gone >= Math.min(.26, q.age)) { E.scene.remove(q.mesh); q.mesh.geometry.dispose(); V.trails.delete(id); } else trail(id, null, null, 0, 0, q.gone + dt); }
    // your own scoop: sounds, and crumbs where you are digging
    if (dig.t > 0) { const f = [m.x - Math.sin(m.yaw) * .8, m.y, m.z - Math.cos(m.yaw) * .8]; f.hand = [m.x - Math.sin(m.yaw) * .55, m.y + 1.2, m.z - Math.cos(m.yaw) * .55]; packFx(dig, 1 - dig.t / dig.len, true, c.snd, f, 'me'); }
    if (V.clump) V.clump.visible = false; // hand() shows it again in first person
    // the snowball in everyone's hand
    for (const [id, v] of c.views) {
      const n = v.vis && v.pl && v.char && !(v.pl.dig > 0) && !v.pl.hold ? v.pl.ball | 0 : 0, hand = v.char && (v.char.userData.handR || v.char.userData.armR);
      let b = V.held.get(id);
      if (n && hand) {
        if (!b) { b = new T.Mesh(V.lump, V.white); V.held.set(id, b); }
        if (b.parent !== hand) hand.add(b);
        const k = S.radius[n] * (S.ballSize[v.pl.fx] || 1) / (v.snSize || 1); b.scale.setScalar(k); b.position.set(0, -.16 - k, -.05); b.material = v.pl.fx === 'ghost' ? V.ghostBall : V.white; b.userData.keep = 1;
      }
      if (b) b.visible = !!(n && hand);
    }
    // knocked over, icy and protected
    const people = [[c.id, null], ...c.views];
    me3.id = c.id; me3.down = false;
    for (const [id, v] of people) {
      const pl = s.pl[id], mine = id === c.id, here = pl && pl.al === 1 && (mine ? c.alive : v.vis && v.char), down = here && pl.rag > 0 && s.ph !== 'end';
      if (shove.has(id) && down) tumble(id, c.look(id), mine ? [m.x, m.y, m.z] : [v.cur.x, v.cur.y, v.cur.z], mine ? m.yaw : v.cur.yaw, v && v.char);
      else if (down && !downs.has(id)) { shove.set(id, [0, 0]); tumble(id, c.look(id), mine ? [m.x, m.y, m.z] : [v.cur.x, v.cur.y, v.cur.z], mine ? m.yaw : v.cur.yaw, v && v.char); }
      else if (!down && downs.has(id) && !(pl && pl.al !== 1)) {
        release(id); if (v && v.char) { const u = v.char.userData; u.cr = 1; u.snDig = .8; } // get up from a crouch
      }
      if (mine) me3.down = !!down && E.ragdolls.has(id);
      if (!v) continue;
      if (down && v.char) {
        const p = E.ragdolls.at(id), k = Math.min(1, dt * (pl.rag < .35 ? 9 : 3));
        if (p && !mine) E.ragdolls.shift(id, (v.cur.x - p.x) * k, (v.cur.z - p.z) * k);
        v.char.visible = false; if (v.tag) v.tag.visible = false;
      }
      if (v.char) {
        // grown, shrunk or see-through, easing between sizes
        const k = v.snSize = (v.snSize || 1) + ((here ? sizeOf(pl) : 1) - (v.snSize || 1)) * Math.min(1, dt * 8);
        v.char.scale.setScalar(k); if (v.tag) { v.tag.position.y = 2.15 * k; if (here && pl.fx === 'ghost') v.tag.visible = false; }
        skin(v.char, !!(here && pl.slow > 0), !!(here && pl.fx === 'ghost'));
      }
      const safe = here && !down && pl.inv > 0;
      let b = V.bubbles.get(id);
      if (safe && !b) { b = new T.Mesh(V.bubble, V.bubbleMat); b.scale.set(.62, 1.05, .62); b.position.y = .95; b.userData.keep = 1; v.root.add(b); V.bubbles.set(id, b); }
      if (b) { if (b.parent !== v.root) v.root.add(b); b.visible = !!safe; b.scale.set(.62 * v.snSize, 1.05 * v.snSize, .62 * v.snSize); b.position.y = .95 * v.snSize; }
    }
    V.bubbleMat.opacity = .2 + .1 * Math.sin(t * 14);
    V.frost.style.opacity = c.alive && c.me.slow > 0 && s.ph === 'play' ? Math.min(1, c.me.slow * 1.5).toFixed(2) : 0;
    // aiming
    const aiming = c.alive && c.charge > 0 && c.me.ball > 0 && !me3.down;
    if (aiming) { drawAim(c, c.charge); const i = V.pow.firstChild; i.style.width = Math.round(c.charge * 100) + '%'; i.style.background = c.charge >= 1 ? '#ff6a3c' : '#ffc534';
      // a full charge drains the bar: when it is empty the snowball goes
      if (c.charge >= 1 && c.held > 0) { const left = clamp(1 - c.held / S.hold, 0, 1); i.style.width = Math.round(left * 100) + '%'; i.style.background = left < .4 && Math.sin(t * 22) > 0 ? '#fff' : '#ff3f2e'; }
    }
    else if (drink.t > 0) { V.dash.visible = false; const i = V.pow.firstChild; i.style.width = Math.round((1 - drink.t / drink.len) * 100) + '%'; i.style.background = drink.kind === 2 ? '#b46bff' : '#ff6a5a'; }
    else V.dash.visible = false;
    V.pow.classList.toggle('hide', !aiming && !(drink.t > 0));
    drawNumbers(dt); drawPapers(dt);
    // storm wall, falling snow and fog
    const out = c.alive && s.ph === 'play' && outside(z, m.x, m.z);
    V.wall.visible = V.edge.visible = z.r > .3; V.edge.position.x = z.x; V.edge.position.z = z.z; V.edge.scale.set(z.r, 1, z.r);
    V.wall.position.x = z.x; V.wall.position.z = z.z; V.wall.scale.set(z.r, 1, z.r);
    V.wallTex.offset.x = t * .06; V.wallTex.repeat.x = Math.max(2, Math.round(z.r * .45));
    roofT -= dt; if (roofT <= 0) { roofT = .2; indoors = E.roofAbove(cam.x, cam.y - .5, cam.z); }
    V.flakes.visible = !indoors;
    const camOut = outside(z, cam.x, cam.z) && s.ph !== 'pre', pos = V.flakes.geometry.attributes.position, a = pos.array, wind = camOut ? 9 : .7, fall = camOut ? 4 : 1.5;
    V.flakes.position.copy(cam);
    const mx = cam.x - (V.cx ?? cam.x), my = cam.y - (V.cy ?? cam.y), mz = cam.z - (V.cz ?? cam.z); V.cx = cam.x; V.cy = cam.y; V.cz = cam.z;
    const wrap = v => v - Math.floor((v + 15) / 30) * 30;
    for (let i = 0; i < a.length; i += 3) { a[i] = wrap(a[i] + wind * dt - mx + Math.sin(t + i) * .004); a[i + 1] = wrap(a[i + 1] - (fall + i % 5 * .15) * dt - my); a[i + 2] = wrap(a[i + 2] + wind * .4 * dt - mz); }
    pos.needsUpdate = true;
    const F = W.def.theme.fog, fk = Math.min(1, dt * 3);
    E.scene.fog.near += ((camOut ? 3 : F[1]) - E.scene.fog.near) * fk; E.scene.fog.far += ((camOut ? 26 : F[2]) - E.scene.fog.far) * fk;
    flash = Math.max(0, flash - dt * 2.2);
    V.storm.style.opacity = Math.max(out ? .62 + .12 * Math.sin(t * 3) : 0, flash).toFixed(2);
    // lifts
    const run = lifts(roundTime(s, c.rem), s.lifts);
    if (V.lifts.world !== W) {
      clearLifts();
      V.lifts.world = W;
      for (const l of run) addLift(W, l);
    }
    run.forEach((l, i) => { const q = V.lifts[i]; if (Math.abs(q.position.y - l.y) > .001 && !q.userData.go) c.snd.at('install', l.x, l.y, l.z, .7, 'lift' + i); q.userData.go = Math.abs(q.position.y - l.y) > .001; q.position.y = l.y; const n = q.userData.knob; n.material.color.setHex(l.busy ? 0x35d07a : 0xff3b30); n.position.y = l.busy ? 1.14 : 1.17; });
    if (!V.edge2) { V.edge2 = V.edge.clone(); E.scene.add(V.edge2); }
    V.edge2.visible = V.edge.visible && !!W.def.levels; V.edge2.position.set(z.x, (W.def.levels || [0, 0])[1] + .16, z.z); V.edge2.scale.copy(V.edge.scale);
    // announce each move of the storm once
    const step = s.ph === 'play' ? z.moving ? 1 : 0 : -1;
    if (step !== stage) { if (z.moving && step > stage && s.ph === 'play' && c.alive) { c.say('The zone is shrinking', 'It will not stop. Stay inside the blue wall', 2600); c.snd.play('sense', .8); } stage = step; }
    drawBar(c, s);
  }

  // the drink you are carrying, as a round icon in the corner. It lights up while you hold it.
  const ICON = [
    '<svg viewBox="0 0 64 64"><path d="M20 13h24l3 6v29l-3 6H20l-3-6V19z" fill="#d3222a"/><path d="M17 27c10-6 20 6 30 0v11c-10 6-20-6-30 0z" fill="#fff"/><path d="M20 13h24l3 6H17z" fill="#d5dbe1"/><path d="M20 54h24l3-6H17z" fill="#aab3bc"/><path d="M27 10h9a3 3 0 0 1 3 3H27z" fill="#8e98a2"/><path d="M22 21v5M22 41v6" stroke="#ff8a86" stroke-width="3" stroke-linecap="round"/></svg>',
    '<svg viewBox="0 0 64 64"><path d="M26 8h12v7H26z" fill="#a9743f"/><path d="M27 15h10v11a16.500 16.500 0 1 1-10 0z" fill="#efe4ff" opacity=".95"/><path d="M17.500 38c9-5 19 5 29 0a14.500 14.500 0 1 1-29 0z" fill="#9b4dff"/><circle cx="27" cy="46" r="2.600" fill="#dcc2ff"/><circle cx="36" cy="49" r="1.900" fill="#dcc2ff"/><circle cx="35" cy="42" r="1.500" fill="#dcc2ff"/><path d="M24 16h16" stroke="#cdb7ea" stroke-width="3" stroke-linecap="round"/></svg>'];
  function drawBar(c, s) {
    const me = c.me, kind = c.alive && (s.ph === 'play' || s.ph === 'pre') ? me.cola ? 1 : me.potion ? 2 : 0 : 0;
    V.bar.classList.toggle('hide', !kind); V.bar.classList.toggle('on', !!kind && c.slot === kind);
    const key = kind + '|' + !!c.touch;
    if (V.bar.dataset.k === key) return;
    V.bar.dataset.k = key; V.bar.innerHTML = kind ? ICON[kind - 1] + (c.touch ? '' : '<b>1</b>') : '';
  }

  // your own hands and snowball. vm: the group that holds first-person items
  function hand(vm, s, me, m, swX, swY, fists, charge, slot, held) {
    if (!V) return;
    for (const g of V.mine || []) g.visible = false;
    for (const f of fists) skin(f, false, !!(s && s.mode === 'snow' && me && me.fx === 'ghost'));
    if (!s || s.mode !== 'snow' || !me || me.al !== 1) return;
    if (!V.hand.parent) vm.add(V.hand);
    const n = me.ball | 0, t = performance.now() / 1000;
    const grow = me.fx === 'tiny' ? .7 : me.fx === 'huge' ? 1.35 : 1; // the held ball changes less than the real one, to keep your view clear
    let r = S.radius[Math.max(1, n)] * .52 * grow;
    V.hand.material = me.fx === 'ghost' ? V.ghostBall : V.white;
    if (V.clump) V.clump.visible = false;
    if (dig.t > 0) {
      // both hands go in, lift a loose clump, turn and press it round, then it settles in your right hand
      const k = 1 - dig.t / dig.len, a = packing(k), ghost = me.fx === 'ghost';
      const now = Math.max(.075, S.radius[Math.min(S.max, n + 1)] * .52 * grow), was = n ? Math.max(.07, r) : now * .6;
      const cr = (was * (n ? 1.08 : 1.5) * (1 - a.made) + now * a.made) * Math.max(.15, a.lift), work = a.pack * (1 - a.up);
      // hands open a little between presses and close hard on each one, turning the ball with one palm over the other
      const gap = .2 * (1 - a.lift) + (cr + .022 + .04 * (1 - a.press) * work) * a.lift, tw = Math.sin(a.turn * Math.PI) * work;
      const y = -.27 - .06 * a.reach + .08 * a.lift + .014 * Math.sin(k * 62) * a.reach, z = -.5 - .36 * a.reach - .06 * a.lift, right = .24 * a.up;
      fists.forEach((f, i) => {
        const q = i ? 1 : -1;
        f.visible = true;
        f.position.set(q * gap * (1 - (i ? .7 : 0) * a.up) + right - (i ? 0 : .16) * a.up, y - .05 + .085 * a.lift + .06 * tw * q - (i ? .1 : .34) * a.up, z + .1 - .1 * a.lift + .03 * tw * q);
        f.rotation.set(-.6 * a.reach + .3 * a.lift - .45 * tw * q, q * (.15 + .3 * a.lift), q * (.2 + .7 * a.lift - .2 * a.press * work));
      });
      if (!V.clump) { V.clump = clumpMesh(); vm.add(V.clump); }
      for (const m of V.clump.children) m.material = ghost ? V.ghostBall : V.packed;
      V.clump.visible = k > .17; shapeClump(V.clump, a.made, cr, a.press);
      V.clump.position.set(right + .03 * a.up, y + .02 - .03 * (1 - a.lift), z - .05); V.clump.rotation.set(a.turn * 1.5, a.turn * 1.2, .5 * tw);
      if (n) { // the ball you already have is carried over and buried in the new snow
        const j = soft(.05, .4, k); V.hand.visible = a.made < .3; V.hand.scale.setScalar(was);
        V.hand.position.set(.27 * (1 - j), (-.25 + r * .4) * (1 - j) + (y + .02) * j, -.55 * (1 - j) + (z - .05) * j);
      }
      return;
    }
    if (slot > 0 && me[POCKET[slot - 1]] > 0) {
      if (!V.mine) { V.mine = [drinkModel(0), drinkModel(1)]; for (const g of V.mine) { g.traverse(o => { o.castShadow = false; }); vm.add(g); } }
      const g = V.mine[slot - 1], k = drink.t > 0 ? 1 - drink.t / drink.len : 0, q = drinking(k), tall = slot === 1 ? .27 : .32, sc = .36;
      g.visible = true; g.scale.setScalar(sc); shimmer(g, t); if (g.userData.cork) g.userData.cork.visible = k < .08;
      // from beside you to your lips, bottom up, bobbing with each gulp
      const x = .25 + swX - .2 * q.up, y = -.27 + swY + .1 * q.up + .055 * q.tip + .012 * q.gulp, z2 = -.55 + .1 * q.up, rot = .1 + 1.55 * q.tip + .08 * q.gulp;
      g.rotation.set(rot, .2, -.12 * (1 - q.up)); _a.set(0, tall * sc, 0).applyEuler(g.rotation); g.position.set(x - _a.x, y - _a.y, z2 - _a.z);
      fists[1].visible = true; fists[1].position.set(x + .075, y - .05, z2 + .04); fists[1].rotation.set(.35 + .5 * q.tip, -.35, .5);
      if (q.open > .01) { fists[0].visible = true; fists[0].position.set(x - .1 - .16 * (1 - q.open), y + .06 - .2 * (1 - q.open), z2 + .03); fists[0].rotation.set(-.2, .5, -.7); }
      return;
    }
    if (!n || m.swing > 0) return;
    V.hand.visible = true; V.hand.scale.setScalar(r);
    const a = charge > 0 ? Math.min(1, .45 + charge * .75) : 0, shake = charge >= 1 ? Math.sin(t * 55) * (.003 + .011 * clamp(held / S.hold, 0, 1)) : 0; // your arm tires
    // winding up: the ball goes up and back by your head, the other hand points ahead
    r *= 1 - .42 * a; V.hand.scale.setScalar(r); V.hand.position.set(.27 + swX + .2 * a + shake, -.25 + swY + r * .4 + .33 * a, -.55 - .08 * a); V.hand.rotation.set(-a * .8, .4, .2);
    if (a) {
      fists[0].visible = true; fists[0].position.set(-.27, -.27, -.5 - .22 * a); fists[0].rotation.set(-.15, .3, -.5);
      fists[1].visible = true; fists[1].position.set(.29 + .2 * a + r * .5 + shake, -.36 + .33 * a, -.52 - .08 * a); fists[1].rotation.set(.5, -.4, .35);
    }
  }
  // eye height for a size, eased, and kept under ceilings
  let eyeK = 1;
  function eye(me, m, h, dt) {
    eyeK += (sizeOf(me) - eyeK) * Math.min(1, dt * 7);
    return Math.abs(eyeK - 1) < .01 ? h : eyeK < 1 ? h * eyeK : Math.min(h * eyeK, Math.max(h, headroom(m.x, m.y, m.z) - .22));
  }
  // how far the eye dips while you bend down to scoop
  const dip = () => { if (!(dig.t > 0)) return 0; const k = 1 - dig.t / dig.len; return .55 * soft(0, .18, k) * (1 - soft(.24, .6, k)); };
  // and how far you look down, with a small nod at each press
  const nod = () => { if (!(dig.t > 0)) return 0; const a = packing(1 - dig.t / dig.len); return -.13 * a.reach - .012 * a.press; };

  const stats = (me) => {
    const n = me.ball | 0, hp = Math.max(0, Math.ceil(me.hp));
    return `<div class="stat">Health <b>${hp}</b></div><div class="bar"><i style="width:${Math.min(100, hp)}%;background:${hp < 30 ? '#ff5b5b' : '#7ed957'}"></i></div>` +
      `<div class="stat pips">Snow ${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')} ${n ? S.damage[n] + ' damage' : 'empty'}</div>` +
      (me.rag > 0 ? '<div class="stat" style="color:#9fdcff">Knocked over</div>' : me.inv > 0 ? '<div class="stat" style="color:#9fdcff">Protected</div>' : me.slow > 0 ? '<div class="stat" style="color:#9fdcff">Frozen stiff</div>' : '') +
      (me.fx ? `<div class="stat" style="color:${FX[me.fx][2]}">${FX[me.fx][0]} · ${Math.ceil(me.fxT)}s</div>` : '') + (me.soda > 0 ? '<div class="stat" style="color:#ff9d8a">Cola healing</div>' : '');
  };
  function top(s, rem) {
    const z = zone(s, rem), n = Object.values(s.pl).filter(p => p.al === 1).length;
    let o = `<span>${n} left</span>`;
    if (s.ph === 'play' && z) o += z.next ? `<span style="color:${z.moving ? '#ff9d8a' : '#a9d6ff'}">${z.moving ? 'Zone gone in' : 'Zone shrinks in'} ${Math.ceil(z.left)}s</span>` : '<span style="color:#ff9d8a">No safe zone</span>';
    return o;
  }

  LM.snow = { S, zone, outside, near, lifts, liftUnder, headCam, ride, roundTime, digT: () => dig.t, frame, hand, stats, top, launch, pose, pace, dip, nod, kneels: pl => pl.dig > S.dig * .6, drag, struck, died, party, release, eye, sizeOf,
    // the spot to look at while you are on the floor, or null
    downed: () => me3.down ? E.ragdolls.at(me3.id) : null,
    digging: () => dig.t > 0, took, drank, startDrink(kind) { drink.t = drink.len = S.items.drink + .06; drink.k = 0; drink.kind = kind; }, stopDrink() { drink.t = 0; }, drinks: () => drink.t > 0,
    startDig() { dig.t = dig.len = S.dig + .08; dig.k = 0; }, clear: hideAll };
})();
