// Missile Mania: the host's simulation. Bunkers, the missiles players build and fly, flak, auto turrets,
// heat-seeking interceptors and flares, over one outdoor map. Plain arithmetic, no three.js or DOM, so the
// server worker, the host's page and the tests all run the same code. Every page draws the same terrain from
// X.ground, which is a pure function of position.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const X = LM.Missile = {};
  const DT = X.DT = 1 / 60, GRAV = 9.8;
  const clamp = X.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrap = X.wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const hyp = Math.hypot;

  // ---------- parts ----------
  // One part per slot. Mass, drag and thrust set the top speed; mass and fins set the turn rate.
  const PARTS = X.PARTS = {
    body: [
      { name: 'Dart frame', short: 'Dart', mass: .9, hp: 22, drag: .9, dmg: 1, info: 'Light and quick, breaks easily' },
      { name: 'Standard frame', short: 'Standard', mass: 1.3, hp: 38, drag: 1, dmg: 1, info: 'All-rounder' },
      { name: 'Bruiser frame', short: 'Bruiser', mass: 1.9, hp: 58, drag: 1.12, dmg: 1.15, info: 'Tough, slow, hits harder' },
    ],
    engine: [
      { name: 'Sprint motor', short: 'Sprint', thrust: 92, burn: 6, mass: .3, info: 'Fast, short burn' },
      { name: 'Cruise motor', short: 'Cruise', thrust: 70, burn: 10, mass: .4, info: 'Balanced' },
      { name: 'Long-haul motor', short: 'Long-haul', thrust: 54, burn: 15, mass: .5, info: 'Slow, burns for ages' },
    ],
    fins: [
      { name: 'Stub fins', short: 'Stubs', turn: 1.05, drag: 0, info: 'Low drag, wide turns' },
      { name: 'Canards', short: 'Canards', turn: 1.5, drag: .12, info: 'Balanced' },
      { name: 'Big spoilers', short: 'Spoilers', turn: 2.1, drag: .3, info: 'Tight turns, more drag' },
    ],
    armour: [
      { name: 'No plating', short: 'None', hp: 0, mass: 0, info: 'Light and fragile' },
      { name: 'Light plates', short: 'Light', hp: 28, mass: .45, info: 'Shrugs off some flak' },
      { name: 'Heavy plates', short: 'Heavy', hp: 62, mass: 1.1, info: 'Survives a lot, much slower' },
    ],
    extra: [
      { name: 'Flares', short: 'Flares', flares: 3, info: 'Three flares that pull heat-seekers away' },
      { name: 'Booster', short: 'Booster', boost: 2.2, info: 'One 2 second burst of speed' },
      { name: 'Big warhead', short: 'Warhead', dmg: 1.6, mass: .45, info: '60% more damage, heavier' },
      { name: 'Extra tank', short: 'Tank', burn: 1.5, mass: .4, info: 'Half as much fuel again' },
    ],
  };
  const SLOTS = X.SLOT_KEYS = ['body', 'engine', 'fins', 'armour', 'extra'];
  const DEFS = X.DEFS = [
    { key: 'flak', name: 'Flak gun', info: 'You aim and fire it yourself. Hits hard, but only while you are watching' },
    { key: 'auto', name: 'Auto turret', info: 'Tracks and shoots incoming missiles on its own. Weaker' },
    { key: 'seeker', name: 'Heat-seekers', info: 'Launches an interceptor at incoming missiles every few seconds. Flares fool it' },
  ];
  // [body, engine, fins, armour, extra] packed into one number, and the defence on top of that
  X.code = parts => parts[0] + 3 * parts[1] + 9 * parts[2] + 27 * parts[3] + 81 * parts[4];
  X.parts = code => { code = Math.max(0, Math.floor(+code || 0)) % 324; return [code % 3, Math.floor(code / 3) % 3, Math.floor(code / 9) % 3, Math.floor(code / 27) % 3, Math.floor(code / 81) % 4]; };
  X.DEFAULT = [1, 1, 1, 1, 0];
  X.stats = function (parts) {
    const [b, e, f, a, x] = parts.map((v, i) => PARTS[SLOTS[i]][v] || PARTS[SLOTS[i]][X.DEFAULT[i]]);
    const mass = b.mass + e.mass + a.mass + (x.mass || 0);
    const drag = .0125 * b.drag * (1 + f.drag) * (.55 + .45 * mass / 1.3);
    const s = { mass, drag, thrust: e.thrust, burn: e.burn * (x.burn || 1), turn: f.turn * Math.pow(1.3 / mass, .4), hp: b.hp + a.hp, dmg: 36 * b.dmg * (x.dmg || 1), flares: x.flares || 0, boost: x.boost || 0 };
    s.top = Math.sqrt(s.thrust / s.drag); s.range = s.top * s.burn;
    return s;
  };

  // ---------- the map: Gannet Bay ----------
  // 400 by 400 m. A tall massif in the middle with a canyon cut straight through it, hills to the north-west and
  // east, a lake in the west and the sea along the south. Bunkers sit on flattened pads around the edge.
  const LIMIT = X.LIMIT = 228, CEIL = X.CEIL = 150;
  const CANYON = X.CANYON = [-80, -95, 90, 75];
  const LAKE = X.LAKE = [-85, 25, 34];
  const SEA = X.SEA = 98;   // the beach starts here and runs down into the sea
  const BUNKERS = X.BUNKERS = [[-150, -145], [0, -170], [150, -145], [172, -15], [140, 90], [0, 94], [-140, 90], [-172, -15]];
  // which pads to use for each number of players, spread as far apart as possible
  const ORDER = X.ORDER = { 1: [0], 2: [0, 4], 3: [1, 4, 6], 4: [0, 2, 4, 6] }, ALL = [0, 4, 2, 6, 1, 5, 3, 7];
  X.pads = n => (ORDER[n] || ALL.slice(0, n)).slice();
  function canyonDist(x, z) {
    const [ax, az, bx, bz] = CANYON, dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return hyp(x - ax - dx * t, z - az - dz * t);
  }
  function raw(x, z) {
    let h = 7 + 3.2 * Math.sin(x * .029 + 1.3) * Math.cos(z * .024 - .4) + 1.8 * Math.sin(x * .071 + z * .053 + 2) + 1.1 * Math.cos(x * .13 - z * .11);
    const mx = x - 10, mz = z + 15;
    h += 88 * Math.exp(-(mx * mx + mz * mz) / 4200);
    h += 42 * Math.exp(-((x + 70) ** 2 + (z + 115) ** 2) / 1500);
    h += 36 * Math.exp(-((x - 115) ** 2 + (z + 70) ** 2) / 1300);
    h += 18 * Math.exp(-((x - 75) ** 2 + (z - 40) ** 2) / 700);
    // a wall of hills round the range, except to the south where the sea is
    const edge = Math.max(Math.abs(x), z < 0 ? -z : 0) - 190;
    if (edge > 0 && z < 110) h += edge * 1.6 * (1 + .25 * Math.sin(x * .05 + z * .04));
    const k = smooth(1 - (canyonDist(x, z) - 7) / 13);
    if (h > 4) h += (4 - h) * k;
    const lk = smooth(1 - (hyp(x - LAKE[0], z - LAKE[1]) - LAKE[2] + 10) / 16);
    h += (-7 - h) * lk;
    if (z > SEA) h = Math.min(h, 11 - (z - SEA) * .45);
    return Math.max(-12, h);
  }
  const PAD = BUNKERS.map(([x, z]) => Math.max(3, raw(x, z)));
  X.PAD = PAD;
  // Height of the ground (not the water) at a point.
  const ground = X.ground = function (x, z) {
    let h = raw(x, z);
    // Beyond the flight boundary, taper the ramp into distant foothills.
    const edge = Math.max(Math.abs(x), -z) - LIMIT;
    if (edge > 0 && h > 0) return h / (1 + (edge / 86) ** 2);
    for (let i = 0; i < BUNKERS.length; i++) {
      const dx = x - BUNKERS[i][0], dz = z - BUNKERS[i][1];
      if (dx * dx + dz * dz > 900) continue;
      const k = smooth(1 - (hyp(dx, dz) - 15) / 14); h += (PAD[i] - h) * k;
    }
    return h;
  };
  // What a missile hits: the ground or the water, whichever is higher.
  const floor = X.floor = (x, z) => Math.max(0, ground(x, z));
  // Rock stacks and a footbridge over the canyon: [x, y, z, half width, half height, half depth, yaw, colour].
  // The ground under a stack is found once, so the bottom always sits in the rock or the sea bed.
  const ROCKS = X.ROCKS = [
    [-60, 138, 6, 20], [-22, 150, 5, 24], [28, 141, 7, 18], [78, 152, 6, 22], [112, 135, 5, 15],
    [-97, 8, 3.5, 14], [-68, 42, 3, 11], [-108, 40, 4, 9],
  ].map(([x, z, r, h]) => { const g = ground(x, z) - 3; return [x, g + (h + 3) / 2, z, r, (h + 3) / 2, r, .4 + x * .01, 0x7d7266]; });
  const BRIDGE = X.BRIDGE = [-19, 40, -34, 34, 1.2, 3.5, Math.PI / 4, 0x9b6b43];
  const BOXES = X.BOXES = ROCKS.concat([BRIDGE]);
  function inBox(b, x, y, z, pad) {
    const dx = x - b[0], dz = z - b[2], c = Math.cos(b[6]), s = Math.sin(b[6]);
    return Math.abs(dx * c - dz * s) < b[3] + pad && Math.abs(y - b[1]) < b[4] + pad && Math.abs(dx * s + dz * c) < b[5] + pad;
  }
  X.inBox = inBox;
  X.blocked = (x, y, z, pad) => BOXES.some(b => inBox(b, x, y, z, pad));
  // Bunker geometry: a squat block 12 m across, its turret on top.
  const BH = X.BUNKER = { half: 6.5, tall: 7, top: 9 };
  X.bunkerAt = i => [BUNKERS[i][0], PAD[i], BUNKERS[i][1]];
  // Clear line between two points? Only the ground blocks sight.
  const sight = X.sight = function (ax, ay, az, bx, by, bz) {
    const d = hyp(bx - ax, by - ay, bz - az), n = Math.ceil(d / 7);
    for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (ay + (by - ay) * t < ground(x, z) + .5) return false; }
    return true;
  };
  // Waypoints for bots: canyon mouths, the lake, the coast and the gaps round the massif.
  X.WAYS = { cnw: [-74, -89], cse: [84, 69], lake: [-85, 25], coast: [10, 118], west: [-125, -40], north: [-20, -128], east: [120, 10], south: [60, 100], neck: [-60, 70] };

  // ---------- flight ----------
  X.forward = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const fwd = X.forward;
  // One step of the flight model. i: { turn, pitch } in -1..1, boost held. Positive turn is to the right.
  // Shared with the pages so a player's own missile can be drawn ahead of the host.
  X.fly = function (m, i, dt) {
    const S = m.s, auth = clamp(m.v / 35, .4, 1), rate = S.turn * auth;
    const turn = clamp(i ? i.turn : 0, -1, 1), pin = clamp(i ? i.pitch : 0, -1, 1);
    m.yaw = wrap(m.yaw - turn * rate * dt);
    m.pitch = clamp(m.pitch + pin * rate * .85 * dt, -1.35, 1.35);
    const burning = m.fuel > 0;
    if (!burning) { m.dead += dt; if (m.v < 50) m.pitch = Math.max(-1.1, m.pitch - dt * .45 * (1 - m.v / 50)); }
    if (m.boostT > 0) m.boostT = Math.max(0, m.boostT - dt);
    const thin = clamp(1 - (m.y - CEIL) / 40, 0, 1);
    const thrust = burning ? S.thrust * thin * (m.boostT > 0 ? 2 : 1) : 0;
    const a = (thrust - S.drag * m.v * m.v) / S.mass - GRAV * Math.sin(m.pitch) * .7;
    m.v = clamp(m.v + a * dt, 10, 150);
    if (burning) m.fuel = Math.max(0, m.fuel - dt);
    const f = fwd(m.yaw, m.pitch), sink = m.v < 22 ? (22 - m.v) * .5 : 0;
    m.vx = f[0] * m.v; m.vy = f[1] * m.v - sink; m.vz = f[2] * m.v;
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    m.roll += (-turn * .9 - m.roll) * Math.min(1, dt * 6);
    m.age += dt;
  };
  // A fresh missile on the pad of bunker i
  X.launch = function (id, i, parts) {
    const [x, y, z] = X.bunkerAt(i), s = X.stats(parts);
    return { id, x, y: y + BH.top + 1, z, yaw: Math.atan2(x, z), pitch: 1.15, roll: 0, v: 24, vx: 0, vy: 0, vz: 0, fuel: s.burn, hp: s.hp, s, parts: parts.slice(), flares: s.flares, boostT: 0, boosted: s.boost ? 0 : 1, dead: 0, age: 0, hist: [] };
  };
  X.blankInput = () => ({ turn: 0, pitch: 0, launch: 0, boost: 0, flare: 0, det: 0, fire: 0, man: 0, ready: 0, ay: 0, ap: .3, parts: X.DEFAULT.slice(), def: 0 });

  // ---------- weapons ----------
  const W = X.W = {
    flak: { speed: 210, life: 1.3, every: .2, dmg: 11, fuse: 7, blast: 8, spread: .012 },
    auto: { speed: 180, life: 1, every: .22, dmg: 6, fuse: 5.5, blast: 6, spread: .035, range: 165, slew: 2.4 },
    seeker: { every: 5.5, range: 150, life: 4.5, turn: 2.2, top: 88, dmg: 30, fuse: 4.5, blast: 6 },
    bunker: 240, splash: 12, exposed: 1.25, cool: 3, burnout: 5, flareLife: 2.6,
  };
  X.bunkerHp = n => n > 5 ? 160 : n > 3 ? 200 : 240;
  X.HIST = 24;   // steps of missile positions kept for flak lag compensation (0.4 s)

  // ---------- one round ----------
  // people: [{ id, bot }]. Each gets a bunker. opts: { time, from (a snapshot to carry on from) }
  function Game(people, opts) {
    opts = opts || {};
    this.t = 0; this.left = opts.time || 240; this.hm = opts.hp || W.bunker; this.n = 0; this.sn = 0; this.on = false;
    this.pl = new Map(); this.missiles = new Map(); this.shells = []; this.seekers = []; this.flares = []; this.events = []; this.outs = []; this.result = null;
    const pads = X.pads(people.length);
    people.forEach((p, k) => {
      const i = pads[k] === undefined ? k % BUNKERS.length : pads[k], [x, y, z] = X.bunkerAt(i);
      this.pl.set(p.id, { id: p.id, bot: !!p.bot, slot: i, x, y, z, hp: this.hm, def: 0, out: false, last: '', state: 'ready', cool: 0, dealt: 0, kills: 0, downs: 0,
        parts: X.DEFAULT.slice(), ty: Math.atan2(x, z), tp: .35, cd: 0, firing: 0, man: 0, target: '', look: 0, scd: 2, lag: 0, brain: null });
    });
    if (opts.from) this.restore(opts.from);
  }
  X.Game = Game;
  const P = Game.prototype;
  P.ev = function (kind, ...a) { this.events.push([++this.n, kind, this.t, ...a]); };
  P.alive = function () { return [...this.pl.values()].filter(p => !p.out); };
  P.start = function () { this.on = true; };
  P.leave = function (id) {
    const p = this.pl.get(id); if (!p || p.out) return;
    p.hp = 0; this.knock(p, '', 'left');
  };
  P.knock = function (p, by, how) {
    if (p.out) return;
    p.out = true; p.hp = 0; this.outs.push(p.id);
    const m = this.missiles.get(p.id); if (m) this.explode(m, 'lost');
    const k = by && by !== p.id && this.pl.get(by); if (k) k.kills++;
    this.ev('down', p.id, by || '', how || 'blast');
  };
  P.hurtBunker = function (p, dmg, by) {
    if (p.out || dmg <= 0) return;
    if (p.state === 'fly') dmg *= W.exposed;
    dmg = Math.min(p.hp, dmg); p.hp -= dmg;
    if (by && by !== p.id) { p.last = by; const a = this.pl.get(by); if (a) a.dealt += dmg; }
    this.ev('hit', p.id, Math.round(dmg), by || '');
    if (p.hp <= .01) this.knock(p, p.last || by, 'blast');
  };
  // A missile blows up. how: ground, water, bunker, shot, fuel, det, lost, range
  P.explode = function (m, how, hitId, by) {
    if (m.gone) return; m.gone = true; this.missiles.delete(m.id);
    const owner = this.pl.get(m.id);
    if (owner && owner.state === 'fly') { owner.state = 'cool'; owner.cool = W.cool; }
    this.ev('boom', m.id, Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10, Math.round(m.z * 10) / 10, how, by || hitId || '');
    if (how === 'lost' || how === 'range') return;
    const dmg = m.s.dmg * (.65 + .35 * Math.min(1.4, m.v / 60));
    for (const p of this.pl.values()) {
      if (p.out) continue;
      if (p.id === hitId) { this.hurtBunker(p, dmg, m.id); continue; }
      const d = Math.max(0, hyp(m.x - p.x, m.y - (p.y + BH.tall / 2), m.z - p.z) - BH.half);
      if (d < W.splash) this.hurtBunker(p, dmg * .6 * (1 - d / W.splash), m.id);
    }
  };
  P.hurtMissile = function (m, dmg, by, why) {
    if (m.gone) return;
    m.hp -= dmg; this.ev('struck', m.id, Math.round(dmg), by);
    if (m.hp <= 0) { const p = this.pl.get(by); if (p) p.downs++; this.explode(m, 'shot', '', by); }
  };
  P.fire = function (p, kind, yaw, pitch) {
    const w = W[kind], sy = yaw + (Math.random() - .5) * 2 * w.spread, sp = pitch + (Math.random() - .5) * 2 * w.spread, f = fwd(sy, sp);
    const x = p.x + f[0] * 2, y = p.y + BH.top + 1.2 + f[1] * 2, z = p.z + f[2] * 2;
    const s = { n: ++this.sn, own: p.id, kind, x, y, z, vx: f[0] * w.speed, vy: f[1] * w.speed, vz: f[2] * w.speed, life: w.life, lag: kind === 'flak' ? p.lag : 0 };
    this.shells.push(s);
    this.ev('fire', s.n, p.id, kind === 'flak' ? 0 : 1, Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, Math.round(s.vx), Math.round(s.vy), Math.round(s.vz));
  };
  // Where a missile was `back` steps ago (what a shooter with that much lag was looking at)
  const past = (m, back) => { const h = m.hist; if (!back || !h.length) return m; return h[Math.max(0, h.length - 1 - back)] || m; };
  P.burst = function (s, x, y, z) {
    const w = W[s.kind]; let hit = 0;
    for (const m of [...this.missiles.values()]) {
      if (m.id === s.own) continue;
      const q = past(m, s.lag), d = hyp(q.x - x, q.y - y, q.z - z);
      if (d < w.blast) { this.hurtMissile(m, w.dmg * (1 - .5 * d / w.blast), s.own, s.kind); hit = 1; }
    }
    this.ev('burst', s.n, Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, hit);
  };
  P.stepShells = function (dt) {
    for (let k = this.shells.length - 1; k >= 0; k--) {
      const s = this.shells[k], w = W[s.kind], ox = s.x, oy = s.y, oz = s.z;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt;
      let done = false;
      // proximity fuse: the closest point of this step's path to any rival missile
      for (const m of this.missiles.values()) {
        if (m.id === s.own) continue;
        const q = past(m, s.lag), dx = s.x - ox, dy = s.y - oy, dz = s.z - oz, L = dx * dx + dy * dy + dz * dz;
        const t = clamp(((q.x - ox) * dx + (q.y - oy) * dy + (q.z - oz) * dz) / (L || 1), 0, 1), cx = ox + dx * t, cy = oy + dy * t, cz = oz + dz * t;
        if (hyp(q.x - cx, q.y - cy, q.z - cz) < w.fuse) { this.burst(s, cx, cy, cz); done = true; break; }
      }
      if (!done && (s.life <= 0 || s.y < floor(s.x, s.z))) { this.burst(s, s.x, s.y, s.z); done = true; }
      if (done) this.shells.splice(k, 1);
    }
  };
  // ---------- defences ----------
  // The nearest rival missile a bunker can see within range
  P.spot = function (p, range) {
    let best = null, bd = range;
    for (const m of this.missiles.values()) {
      if (m.id === p.id) continue;
      const d = hyp(m.x - p.x, m.y - p.y - BH.top, m.z - p.z);
      if (d < bd && sight(p.x, p.y + BH.top + 1, p.z, m.x, m.y, m.z)) { bd = d; best = m; }
    }
    return best;
  };
  // Aim that leads a target, for a shell of this speed from this bunker
  X.lead = function (p, m, speed) {
    const ox = p.x, oy = p.y + BH.top + 1.2, oz = p.z;
    let t = hyp(m.x - ox, m.y - oy, m.z - oz) / speed;
    for (let i = 0; i < 2; i++) t = hyp(m.x + m.vx * t - ox, m.y + m.vy * t - oy, m.z + m.vz * t - oz) / speed;
    const x = m.x + m.vx * t - ox, y = m.y + m.vy * t - oy, z = m.z + m.vz * t - oz;
    return [Math.atan2(-x, -z), Math.atan2(y, hyp(x, z))];
  };
  P.defend = function (p, i, dt) {
    p.cd = Math.max(0, p.cd - dt); p.firing = 0;
    const def = DEFS[p.def].key;
    if (def === 'flak') {
      // manned: only while the player is at the gun (not flying, or switched to the gun)
      if (i) { p.ty = wrap(i.ay); p.tp = clamp(i.ap, -.25, 1.45); }
      const at = p.state !== 'fly' || (i && i.man);
      if (i && i.fire && at && this.on && p.cd < 1e-6) { this.fire(p, 'flak', p.ty, p.tp); p.cd = W.flak.every; p.firing = 1; }
      return;
    }
    if (def === 'auto') {
      const w = W.auto; p.look -= dt;
      let m = p.target && this.missiles.get(p.target);
      if (p.look <= 0 || !m) { p.look = .2; m = this.on ? this.spot(p, w.range) : null; p.target = m ? m.id : ''; }
      if (!m) return;
      const [ay, ap] = X.lead(p, m, w.speed), dy = wrap(ay - p.ty), dp = ap - p.tp, turn = w.slew * dt;
      p.ty = wrap(p.ty + clamp(dy, -turn, turn)); p.tp = clamp(p.tp + clamp(dp, -turn, turn), -.25, 1.45);
      if (Math.abs(dy) < .08 && Math.abs(dp) < .08 && p.cd < 1e-6) { this.fire(p, 'auto', p.ty, p.tp); p.cd = w.every; p.firing = 1; }
      return;
    }
    // heat-seekers
    const w = W.seeker; p.scd = Math.max(0, p.scd - dt);
    if (!this.on || p.scd > 0) return;
    const busy = new Set(this.seekers.filter(s => s.own === p.id).map(s => s.tgt));
    let m = this.spot(p, w.range);
    if (m && busy.has(m.id)) m = null;
    if (!m) { p.scd = .25; return; }
    const [ay] = X.lead(p, m, 60);
    const s = { n: ++this.sn, own: p.id, x: p.x, y: p.y + BH.top + 1.5, z: p.z, yaw: ay, pitch: .9, v: 34, life: w.life, tgt: m.id, flare: 0 };
    this.seekers.push(s); p.scd = w.every; p.ty = ay;
    this.ev('seeker', s.n, p.id, m.id);
  };
  P.stepSeekers = function (dt) {
    const w = W.seeker;
    for (let k = this.seekers.length - 1; k >= 0; k--) {
      const s = this.seekers[k]; s.life -= dt;
      const fl = s.flare && this.flares.find(f => f.n === s.flare), m = !fl && this.missiles.get(s.tgt);
      const tg = fl || m;
      let boom = s.life <= 0 || !tg;
      if (tg) {
        const d = hyp(tg.x - s.x, tg.y - s.y, tg.z - s.z), lt = d / Math.max(30, s.v) * .6;
        const x = tg.x + (tg.vx || 0) * lt - s.x, y = tg.y + (tg.vy || 0) * lt - s.y, z = tg.z + (tg.vz || 0) * lt - s.z;
        const ay = Math.atan2(-x, -z), ap = Math.atan2(y, hyp(x, z)), turn = w.turn * dt;
        s.yaw = wrap(s.yaw + clamp(wrap(ay - s.yaw), -turn, turn)); s.pitch = clamp(s.pitch + clamp(ap - s.pitch, -turn, turn), -1.4, 1.4);
        if (d < w.fuse) boom = true;
      }
      s.v = Math.min(w.top, s.v + 45 * dt);
      const f = fwd(s.yaw, s.pitch);
      s.vx = f[0] * s.v; s.vy = f[1] * s.v; s.vz = f[2] * s.v;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < floor(s.x, s.z)) boom = true;
      if (!boom) continue;
      this.seekers.splice(k, 1);
      let hit = 0;
      if (!fl) for (const q of [...this.missiles.values()]) {
        if (q.id === s.own) continue;
        const d = hyp(q.x - s.x, q.y - s.y, q.z - s.z);
        if (d < w.blast) { this.hurtMissile(q, w.dmg * (1 - .5 * d / w.blast), s.own, 'seeker'); hit = 1; }
      }
      this.ev('pop', s.n, Math.round(s.x * 10) / 10, Math.round(s.y * 10) / 10, Math.round(s.z * 10) / 10, hit);
    }
  };
  P.dropFlare = function (m) {
    if (m.flares <= 0) return;
    m.flares--;
    const f = { n: ++this.sn, x: m.x, y: m.y - 1, z: m.z, vx: m.vx * .3, vy: -2, vz: m.vz * .3, life: W.flareLife };
    this.flares.push(f);
    // every seeker chasing this missile and close enough to see the flare goes for it
    for (const s of this.seekers) if (s.tgt === m.id && !s.flare && hyp(s.x - m.x, s.y - m.y, s.z - m.z) < 95) s.flare = f.n;
    this.ev('flare', m.id, f.n);
  };

  // ---------- missiles ----------
  P.launch = function (p) {
    if (p.state !== 'ready' || p.out || !this.on) return;
    const m = X.launch(p.id, p.slot, p.parts);
    this.missiles.set(p.id, m); p.state = 'fly';
    this.ev('launch', p.id, X.code(p.parts));
  };
  P.stepMissile = function (m, i, dt) {
    const p = this.pl.get(m.id), held = p && p.man && DEFS[p.def].key === 'flak';
    // switched to the flak gun: the missile holds its course
    const ctl = held ? null : i;
    if (ctl && ctl.boost && !m.boosted && m.fuel > 0) { m.boosted = 1; m.boostT = m.s.boost; this.ev('boost', m.id); }
    if (ctl && ctl.flare) this.dropFlare(m);
    m.hist.push({ x: m.x, y: m.y, z: m.z }); if (m.hist.length > X.HIST) m.hist.shift();
    X.fly(m, ctl, dt);
    if (ctl && ctl.det) return this.explode(m, 'det');
    if (Math.abs(m.x) > LIMIT || Math.abs(m.z) > LIMIT) return this.explode(m, 'range');
    if (m.dead > W.burnout) return this.explode(m, 'fuel');
    for (const q of this.pl.values()) {
      if (q.out) continue;
      if (Math.abs(m.x - q.x) < BH.half + .5 && Math.abs(m.z - q.z) < BH.half + .5 && m.y < q.y + BH.top + .5 && m.y > q.y - 2) return this.explode(m, 'bunker', q.id);
    }
    const g = ground(m.x, m.z);
    if (m.y < Math.max(0, g) + .3) return this.explode(m, g < 0 ? 'water' : 'ground');
    if (X.blocked(m.x, m.y, m.z, .5)) return this.explode(m, 'ground');
  };
  // One fixed step. input(id) gives a player's controls, or null for a bot (which thinks for itself here).
  P.step = function (input) {
    const dt = DT;
    if (this.result) return;
    this.t += dt;
    if (this.on) this.left = Math.max(0, this.left - dt);
    const inputs = new Map();
    for (const p of this.pl.values()) {
      if (p.out) continue;
      const i = p.bot ? X.Brain.think(this, p, dt) : input(p.id);
      inputs.set(p.id, i);
      if (i) { p.man = i.man ? 1 : 0; if (p.state !== 'fly') p.parts = i.parts; if (!this.on) p.def = clamp(i.def | 0, 0, DEFS.length - 1); }
      if (p.state === 'cool') { p.cool -= dt; if (p.cool <= 0) { p.state = 'ready'; p.cool = 0; } }
      if (p.state === 'ready' && i && i.launch) this.launch(p);
    }
    for (const m of [...this.missiles.values()]) this.stepMissile(m, inputs.get(m.id), dt);
    for (const p of this.pl.values()) if (!p.out) this.defend(p, inputs.get(p.id), dt);
    this.stepShells(dt);
    this.stepSeekers(dt);
    for (let k = this.flares.length - 1; k >= 0; k--) {
      const f = this.flares[k]; f.life -= dt; f.vy -= 3 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vx *= .98; f.vz *= .98;
      if (f.life <= 0 || f.y < floor(f.x, f.z)) this.flares.splice(k, 1);
    }
    const left = this.alive();
    if (this.on && this.pl.size > 1 && left.length <= 1) this.end(left[0] ? left[0].id : '');
    else if (this.on && this.pl.size === 1 && !left.length) this.end('');
    else if (this.on && this.left <= 0) this.end(this.standing()[0] || '');
  };
  // Best first: still standing (by damage dealt, then health), then the last ones out
  P.standing = function () {
    const up = this.alive().sort((a, b) => b.dealt - a.dealt || b.hp - a.hp).map(p => p.id);
    return up.concat(this.outs.slice().reverse());
  };
  P.end = function (winner) { if (!this.result) { this.result = { winner }; this.ev('end', winner); } };

  // ---------- network form ----------
  const r1 = v => Math.round(v * 10), r2 = v => Math.round(v * 100), r3 = v => Math.round(v * 1000);
  const STATE = ['ready', 'fly', 'cool'];
  X.pack = function (g) {
    const p = [], m = [], s = [], f = [];
    for (const q of g.pl.values()) p.push([q.id, q.slot, q.out ? 3 : STATE.indexOf(q.state), r1(q.cool), Math.ceil(q.hp), q.def, Math.round(q.dealt), q.kills, q.downs, r2(q.ty), r2(q.tp), (q.firing ? 1 : 0) | (q.man ? 2 : 0), q.last, X.code(q.parts)]);
    for (const q of g.missiles.values()) m.push([q.id, r1(q.x), r1(q.y), r1(q.z), r3(q.yaw), r3(q.pitch), r2(q.roll), r1(q.v), r1(q.fuel), Math.ceil(q.hp), X.code(q.parts), q.flares, r1(q.boostT), q.boosted, r1(q.dead), r1(q.age)]);
    for (const q of g.seekers) s.push([q.n, q.own, r1(q.x), r1(q.y), r1(q.z), r2(q.yaw), r2(q.pitch), q.tgt, q.flare, r1(q.v), r1(q.life)]);
    for (const q of g.flares) f.push([q.n, r1(q.x), r1(q.y), r1(q.z), r1(q.life)]);
    return { t: r3(g.t), l: r1(g.left), hm: g.hm, on: g.on ? 1 : 0, p, m, s, f, o: g.outs.slice(), n: g.n, sn: g.sn };
  };
  X.unpackMissile = function (a) {
    const parts = X.parts(a[10]), s = X.stats(parts);
    return { id: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10, yaw: a[4] / 1000, pitch: a[5] / 1000, roll: a[6] / 100, v: a[7] / 10, fuel: a[8] / 10, hp: a[9], parts, s, flares: a[11], boostT: a[12] / 10, boosted: a[13], dead: a[14] / 10, age: a[15] / 10, vx: 0, vy: 0, vz: 0, hist: [] };
  };
  // Carry on from a published snapshot (a new host). Shells in flight are lost; everything else continues.
  P.restore = function (S) {
    this.hm = S.hm || this.hm; this.t = (S.t || 0) / 1000; this.left = (S.l || 0) / 10; this.on = !!S.on; this.n = S.n || 0; this.sn = (S.sn || 0) + 100; this.outs = (S.o || []).filter(id => this.pl.has(id));
    for (const a of S.p || []) {
      const q = this.pl.get(a[0]); if (!q) continue;
      const [x, y, z] = X.bunkerAt(a[1] | 0);
      Object.assign(q, { slot: a[1] | 0, x, y, z, out: a[2] === 3, state: STATE[a[2]] || 'cool', cool: a[3] / 10, hp: a[4], def: a[5] | 0, dealt: a[6], kills: a[7], downs: a[8], ty: a[9] / 100, tp: a[10] / 100, last: a[12] || '', parts: X.parts(a[13]) });
      if (q.out) q.hp = 0;
    }
    for (const a of S.m || []) {
      if (!this.pl.has(a[0])) continue;
      const m = X.unpackMissile(a), f = fwd(m.yaw, m.pitch); m.vx = f[0] * m.v; m.vy = f[1] * m.v; m.vz = f[2] * m.v;
      this.missiles.set(m.id, m); this.pl.get(m.id).state = 'fly';
    }
    for (const q of this.pl.values()) if (q.state === 'fly' && !this.missiles.has(q.id)) { q.state = 'cool'; q.cool = W.cool; }
    for (const a of S.s || []) this.seekers.push({ n: a[0], own: a[1], x: a[2] / 10, y: a[3] / 10, z: a[4] / 10, yaw: a[5] / 100, pitch: a[6] / 100, tgt: a[7], flare: a[8], v: a[9] / 10, life: a[10] / 10 });
    for (const a of S.f || []) this.flares.push({ n: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10, vx: 0, vy: -2, vz: 0, life: a[4] / 10 });
  };

  // ---------- the map as the game engine sees it ----------
  // The engine only needs bounds, spawns and a theme; the terrain, rocks and bunkers are drawn by client.js.
  LM.MAPS = LM.MAPS || {}; LM.MAP_TITLES = LM.MAP_TITLES || {}; LM.MAP_MODES = LM.MAP_MODES || {};
  LM.MAPS.mmbay = () => ({ title: 'Gannet Bay', props: [], boxes: [], bounds: [-200, 200, -200, 200], spawns: BUNKERS.map((b, i) => [b[0], b[1], PAD[i]]),
    theme: { bg: 0x9cc6e4, sky: [0x5d93c8, 0xcfe4f0, 0x9cc6e4], fog: [0xb6d2e6, 260, 900], hemi: [0xf4f8ff, 0x6b7a52, .62], sun: [0xfff0d4, 1.05, [-60, 90, 40]], phong: 1, shadow: false } });
  LM.MAP_TITLES.mmbay = 'Gannet Bay';
  LM.MAP_MODES.missile = ['mmbay'];
})(typeof window !== 'undefined' ? window : globalThis);
