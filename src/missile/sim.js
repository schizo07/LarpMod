// Missile Mania: the host's simulation. Bunkers, the missiles players build and fly, flak, auto turrets,
// heat-seeking interceptors and flares, over one outdoor map. Plain arithmetic, no three.js or DOM, so the
// server worker, the host's page and the tests all run the same code. Every page draws the same terrain from
// X.ground, which is a pure function of position. The bunkers themselves are Rapier blocks (bunker.js): a round
// needs the physics engine in X.engine.R (or opts.R).
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const X = LM.Missile = {};
  const DT = X.DT = 1 / 60, GRAV = 9.8;
  const clamp = X.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrap = X.wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const hyp = Math.hypot;

  // ---------- defences ----------
  const DEFS = X.DEFS = [
    { key: 'flak', name: 'Flak gun', info: 'You aim and fire it yourself. Hits hard, but only while you are watching' },
    { key: 'auto', name: 'Auto turret', info: 'Tracks and shoots incoming missiles on its own. Weaker' },
    { key: 'seeker', name: 'Heat-seekers', info: 'Launches an interceptor at incoming missiles every few seconds. Flares fool it' },
  ];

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
  // Bunker geometry: a structure of blocks 12 m across (bunker.js lays them), its turret on a mount on the roof.
  // tall is the roof, mount the top of the turret mount, top where the turret's guns pivot.
  const BH = X.BUNKER = { half: 6, tall: 4.8, mount: 6, top: 7 };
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
  // Quaternions as [x, y, z, w]. A missile's body has its nose along -z, its right along +x and its top along +y.
  const qrot = X.qrot = function (q, v) {
    const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
    return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x];
  };
  const conj = q => [-q[0], -q[1], -q[2], q[3]];
  // yaw about y, then pitch about x, then roll about z (three.js order YXZ)
  X.euler = function (yaw, pitch, roll) {
    const c1 = Math.cos(pitch / 2), s1 = Math.sin(pitch / 2), c2 = Math.cos(yaw / 2), s2 = Math.sin(yaw / 2), c3 = Math.cos(roll / 2), s3 = Math.sin(roll / 2);
    return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
  };
  // yaw, pitch and roll from the orientation, for the camera, the bots and the map
  X.angles = function (m) {
    const n = qrot(m.q, [0, 0, -1]), r = qrot(m.q, [1, 0, 0]), u = qrot(m.q, [0, 1, 0]);
    m.yaw = Math.atan2(-n[0], -n[2]); m.pitch = Math.asin(clamp(n[1], -1, 1)); m.roll = Math.atan2(r[1], u[1]);
    return n;
  };
  X.setPose = function (m, yaw, pitch, roll, v) {
    m.q = X.euler(yaw, pitch, roll || 0); const f = fwd(yaw, pitch);
    if (v !== undefined) { m.v = v; m.vx = f[0] * v; m.vy = f[1] * v; m.vz = f[2] * v; }
    m.w = [0, 0, 0]; X.angles(m);
  };
  // One step of the flight model, shared with the pages so a player's own missile can be drawn ahead of the host.
  // i: { steer, fy, fp (where the nose should point), boost, brake } or null to hold the attitude.
  // The nose turns towards the aim as fast as the build's fins and guidance allow, fighting whatever the build does
  // to it (thrust off the centre line, lopsided fins, a tail that wants to be in front). The velocity follows the
  // nose only as fast as the side area can push it round, so the missile keeps its momentum and heavy builds skid.
  X.fly = function (m, i, dt) {
    const d = m.d, s = d.stages[m.stage], F = X.FLY;
    let v = Math.hypot(m.vx, m.vy, m.vz);
    const thin = clamp(1 - (m.y - CEIL) / 40, 0, 1), qn = Math.min(2.5, (v / 60) * (v / 60)) * (.25 + .75 * thin), Qq = F.Q * qn;
    const iq = conj(m.q), vb = qrot(iq, [m.vx, m.vy, m.vz]);
    const aP = Math.atan2(vb[1], -vb[2]), aY = Math.atan2(vb[0], -vb[2]);
    const burning = m.fuel > 0, boost = burning && i && i.boost ? 1 : 0, brake = i && i.brake && s.brake ? 1 : 0;
    const T = burning ? (boost ? F.boost : 1) * thin : 0;
    // the guidance: a turn rate towards the aim, and wings level
    const wd = [0, 0, -clamp(m.roll * 3, -2.5, 2.5)];
    if (i && i.steer) {
      const ab = qrot(iq, fwd(i.fy, i.fp)), err = Math.acos(clamp(-ab[2], -1, 1)), sn = Math.hypot(ab[0], ab[1]);
      const want = Math.min(err * 5, F.rate) / (sn > 1e-4 ? sn : 1);
      if (sn > 1e-4) { wd[0] = ab[1] * want; wd[1] = -ab[0] * want; } else if (err > 1) wd[0] = F.rate;
    }
    // what the air and a lopsided build do to it: the tail wants to be behind (fins behind the centre of mass pull
    // the nose back into the airflow), thrust off the centre line and drag on one side turn it, uneven fins roll it
    const w = m.w, I = s.I, dq = F.kd * v * v, damp = F.damp * F.Q * Math.sqrt(qn);
    const L = F.lop, dist = [F.stab * Qq * s.stab[0] * Math.sin(aP) + (s.dtq[0] * dq + s.torque[0] * T) * L, -F.stab * Qq * s.stab[1] * Math.sin(aY) + (s.dtq[1] * dq + s.torque[1] * T) * L,
      F.roll * Qq * s.rollT + s.torque[2] * T * L];
    // the guidance pushes back with what its fins and the motor's exhaust vanes can give, a moment late (so an
    // airframe that wants to flip over wobbles); aero damping is taken implicitly
    const u = m.u || (m.u = [0, 0, 0]), lag = Math.min(1, dt / F.lag);
    for (let a = 0; a < 3; a++) {
      const c = damp * s.dampA[a], avail = F.ctl * Qq * s.ctl[a] + (a < 2 && T ? F.tv * s.thrust * T : 0) + .3;
      const wt = w[a] + (wd[a] - w[a]) * Math.min(1, dt / F.resp);
      u[a] += (clamp(I[a] / dt * (wt - w[a]) + c * wt - dist[a], -avail, avail) - u[a]) * lag;
      w[a] = clamp((w[a] + (u[a] + dist[a]) / I[a] * dt) / (1 + c * dt / I[a]), -14, 14);
    }
    const h = dt / 2, q = m.q, dq2 = [w[0] * h, w[1] * h, w[2] * h, 1];
    let nq = [q[3] * dq2[0] + q[0] * dq2[3] + q[1] * dq2[2] - q[2] * dq2[1], q[3] * dq2[1] - q[0] * dq2[2] + q[1] * dq2[3] + q[2] * dq2[0],
      q[3] * dq2[2] + q[0] * dq2[1] - q[1] * dq2[0] + q[2] * dq2[3], q[3] * dq2[3] - q[0] * dq2[0] - q[1] * dq2[1] - q[2] * dq2[2]];
    const nl = Math.hypot(...nq); m.q = nq = nq.map(c => c / nl);
    // forces: thrust along the motors, drag (more side-on and with the brakes out), gravity
    const fw = qrot(nq, s.force), cd = s.drag + (s.side[0] * Math.abs(Math.sin(aP)) + s.side[1] * Math.abs(Math.sin(aY))) * .5 + brake * s.brake * 2.4;
    const k = F.kd * cd * v / s.mass;
    m.vx += (fw[0] * T / s.mass - k * m.vx) * dt; m.vy += (fw[1] * T / s.mass - k * m.vy - GRAV) * dt; m.vz += (fw[2] * T / s.mass - k * m.vz) * dt;
    // the side area turns the velocity towards the nose, keeping the speed
    v = Math.hypot(m.vx, m.vy, m.vz);
    if (v > .01) {
      const g = F.grip * qn * (1 + brake * .5) / s.mass, b = qrot(conj(nq), [m.vx, m.vy, m.vz]);
      b[0] *= Math.exp(-g * s.side[1] * dt); b[1] *= Math.exp(-g * s.side[0] * dt);
      const n = Math.min(F.top, v) / (Math.hypot(...b) || 1), o = qrot(nq, b);
      m.vx = o[0] * n; m.vy = o[1] * n; m.vz = o[2] * n; v = Math.min(F.top, v);
    }
    m.v = v;
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    if (burning) {
      m.fuel = Math.max(0, m.fuel - dt * (boost ? F.boostUse : 1));
      if (m.fuel <= 0 && m.stage < d.stages.length - 1) { m.stage++; m.fuel = d.stages[m.stage].burn; m.hp = Math.min(m.hp, d.stages[m.stage].hp); m.dropped = 1; }
    } else m.dead += dt;
    m.boosting = boost; m.braking = brake;
    X.angles(m);
    m.age += dt;
  };
  // A fresh missile on the pad of bunker i, pointing up and out over the bay
  X.launch = function (id, i, d) {
    const [x, y, z] = X.bunkerAt(i);
    const m = { id, x, y: y + BH.top + 3, z, d, stage: 0, fuel: d.stages[0].burn, hp: d.hp, flares: d.flares, dead: 0, age: 0, hist: [], fy: 0, fp: 0, steer: 0 };
    X.setPose(m, Math.atan2(x, z), 1.15, 0, 24); m.fy = m.yaw; m.fp = m.pitch;
    return m;
  };
  X.blankInput = () => ({ fy: 0, fp: 0, steer: 0, launch: 0, boost: 0, brake: 0, flare: 0, det: 0, fire: 0, man: 0, ready: 0, ay: 0, ap: .3, def: 0, design: null });

  // ---------- weapons ----------
  const W = X.W = {
    flak: { speed: 210, life: 1.3, every: .2, dmg: 11, fuse: 7, blast: 8, spread: .012 },
    auto: { speed: 180, life: 1, every: .22, dmg: 6, fuse: 5.5, blast: 6, spread: .035, range: 165, slew: 2.4 },
    seeker: { every: 5.5, range: 150, life: 4.5, turn: 2.6, top: 112, dmg: 40, fuse: 4.5, blast: 6 },
    wall: 2, splash: 12, exposed: 1.25, cool: 3, burnout: 5, flareLife: 2.6, emp: 26, bomblet: 9, bombletBlast: 7.5,
  };
  // The command core's health: more bunkers means more guns on the way in, so each core needs less to destroy
  X.coreHp = n => Math.round(X.FORT.coreHp * (n > 5 ? .7 : n > 3 ? .85 : 1));
  // The physics engine (Rapier), shared by every round. The worker and the tests set it; pages load it (mode.js).
  X.engine = X.engine || { R: null, state: 'idle', at: 0 };
  X.HIST = 24;   // steps of missile positions kept for flak lag compensation (0.4 s)

  // ---------- one round ----------
  // people: [{ id, bot, mat }]. Each gets a bunker of blocks (mat: its material, X.MATS). opts: { time, hp (core
  // health), R (Rapier, or X.engine.R), from and designs (a snapshot to carry on from), blocks (its bunkers) }
  function Game(people, opts) {
    opts = opts || {};
    const R = opts.R || X.engine.R;
    if (!R) throw new Error('Missile Mania needs the physics engine');
    this.t = 0; this.left = opts.time || 240; this.hm = opts.hp || X.FORT.coreHp; this.n = 0; this.sn = 0; this.on = false;
    this.pl = new Map(); this.missiles = new Map(); this.shells = []; this.seekers = []; this.flares = []; this.events = []; this.outs = []; this.result = null;
    const pads = X.pads(people.length);
    people.forEach((p, k) => {
      const i = pads[k] === undefined ? k % BUNKERS.length : pads[k], [x, y, z] = X.bunkerAt(i);
      this.pl.set(p.id, { id: p.id, bot: !!p.bot, slot: i, x, y, z, hp: this.hm, def: 0, out: false, last: '', state: 'ready', cool: 0, dealt: 0, kills: 0, downs: 0,
        design: X.design(X.DEFAULT_CODE), emp: 0, ty: Math.atan2(x, z), tp: .35, cd: 0, firing: 0, man: 0, target: '', look: 0, scd: 2, lag: 0, brain: null,
        mat: clamp(p.mat | 0, 0, X.MATS.length - 1), mount: 1, walls: 1 });
    });
    if (opts.from) this.restore(opts.from, opts.designs);
    this.plans = X.plans([...this.pl.values()].map(p => [p.slot, p.mat]));
    this.fort = new X.Fort(R, this.plans, opts.blocks);
    this.bySlot = new Map([...this.pl.values()].map(p => [p.slot, p]));
    for (const p of this.pl.values()) { p.mount = this.fort.mountOk(p.slot) ? 1 : 0; p.walls = this.fort.integrity(p.slot); }
  }
  X.Game = Game;
  const P = Game.prototype;
  P.ev = function (kind, ...a) { this.events.push([++this.n, kind, this.t, ...a]); };
  P.free = function () { if (this.fort) this.fort.free(); };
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
  // Damage to a bunker's command core. When it is gone, so is the bunker.
  P.hurtBunker = function (p, dmg, by) {
    if (p.out || dmg <= 0) return;
    if (p.state === 'fly') dmg *= W.exposed;
    dmg = Math.min(p.hp, dmg); p.hp -= dmg;
    if (by && by !== p.id) { p.last = by; const a = this.pl.get(by); if (a) a.dealt += dmg; }
    if (dmg >= .5) this.ev('hit', p.id, Math.round(dmg), by || '');
    if (p.hp <= .01) this.knock(p, p.last || by, 'blast');
  };
  // A missile blows up. how: ground, water, bunker, shot, fuel, det, lost, range. hit: what it flew into
  // (Fort.sweep), if anything. The blast breaks blocks by warhead (X.FORT): high explosive is a round blast, a shaped
  // charge's jet punches a narrow hole deep along the flight, cluster bomblets chip spots round the impact and an EMP
  // breaks nothing but silences defences. The missile's mass and speed hit the block it struck as well. The core only
  // takes the share of a blast it can be seen from, unless it was hit itself or the jet reached it.
  P.explode = function (m, how, hitId, by, hit) {
    if (m.gone) return; m.gone = true; this.missiles.delete(m.id);
    const owner = this.pl.get(m.id);
    if (owner && owner.state === 'fly') { owner.state = 'cool'; owner.cool = W.cool; }
    this.ev('boom', m.id, Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10, Math.round(m.z * 10) / 10, how, by || hitId || '');
    if (how === 'lost' || how === 'range') return;
    const d = m.d, k = .65 + .35 * Math.min(1.4, m.v / 60), dmg = d.dmg * k, F = this.fort, C = X.FORT, wh = X.warheads(d);
    const at = [m.x, m.y, m.z], v = m.v || 1, u = [m.vx / v, m.vy / v, m.vz / v], broke = new Map();
    const count = (n, slot) => { if (n) broke.set(slot, (broke.get(slot) || 0) + n); };
    // how much of each core near it the blast can see, before it breaks anything: the walls it breaks take it
    const seen = new Map();
    for (const p of this.pl.values()) { const dd = p.out ? 1e9 : F.coreDist(p.slot, ...at); if (dd < W.splash) seen.set(p.id, [dd, F.exposure(at, p.slot)]); }
    const tally = () => { for (const e of F.events) if ((e.t === 'snap' || e.t === 'shatter') && !e.counted) { e.counted = 1; count(1, e.slot); } };
    // the block it flew into takes the missile's weight and speed
    if (hit && hit.block && F.blocks.has(hit.block.id)) {
      const imp = d.mass * v * C.kin.imp / hit.block.mass; F.kick(hit.block, [u[0] * imp, u[1] * imp, u[2] * imp]);
      F.hurt(hit.block, d.mass * v * C.kin.dmg, m.id);
    }
    // round blasts: high explosive by its own numbers, the rest small
    const round = (b, T) => { if (b > 0) F.blast(at, T.r + T.rPer * b, T.dmg * b * k, T.push + T.pushPer * b, m.id); };
    if (wh.he) round(wh.he, C.he);
    const rest = d.dmg - wh.he - wh.emp;
    if (rest > 0) round(rest, C.small);
    let coreJet = -1, jetHit = 0;
    if (d.pierce) {
      const J = C.jet, [, slot, through] = F.jet(at, u, J.len + J.lenPer * d.pierce, d.pierce * J.dmg * k, m.id);
      if (slot >= 0 && !(hit && hit.core === slot)) { coreJet = slot; jetHit = d.pierce * k * J.core * Math.max(.4, 1 - J.loss * through); }
    }
    tally();
    for (const p of this.pl.values()) {
      if (p.out) continue;
      if (hit && hit.core === p.slot) { this.hurtBunker(p, dmg + d.pierce * k, m.id); continue; }
      if (coreJet === p.slot) this.hurtBunker(p, jetHit, m.id);
      const e = seen.get(p.id);
      if (e && e[1] > 0) this.hurtBunker(p, dmg * .6 * (1 - e[0] / W.splash) * e[1], m.id);
    }
    // EMP: the defences of every bunker near it go quiet for a while
    if (d.emp) for (const p of this.pl.values()) if (!p.out && p.id !== m.id && this.edge(p, m.x, m.y, m.z) < W.emp) { p.emp = Math.max(p.emp, d.emp); this.ev('emp', p.id, d.emp); }
    // cluster: bomblets come down round the impact, on whatever is under them, and chip it
    if (d.bomblets) {
      const list = [], B = C.chip;
      for (let b = 0; b < d.bomblets; b++) {
        const a = Math.random() * Math.PI * 2, r = B.ring[0] + Math.random() * (B.ring[1] - B.ring[0]), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
        const top = Math.max(m.y + 6, X.floor(x, z) + 8), on = F.ray([x, top, z], [0, -1, 0], 40, 0), g = X.floor(x, z), y = on && on.p[1] > g ? on.p[1] : g, p = [x, y, z];
        list.push(Math.round(x), Math.round(z), Math.round(y));
        if (on && on.core !== undefined) { F.blast(p, B.r, B.dmg * k, B.push, m.id); const q = this.bySlot.get(on.core); if (q && !q.out) this.hurtBunker(q, W.bomblet * 2, m.id); continue; }
        const near = []; for (const q of this.pl.values()) { if (q.out) continue; const e = F.coreDist(q.slot, ...p); if (e < W.bombletBlast) near.push([q, e, F.exposure(p, q.slot)]); }
        F.blast(p, B.r, B.dmg * k, B.push, m.id);
        for (const [q, e, x2] of near) if (x2 > 0) this.hurtBunker(q, W.bomblet * (1 - e / W.bombletBlast) * x2, m.id);
      }
      tally();
      this.ev('cl', m.id, ...list);
    }
    // credit for broken walls, and word of them for the pages
    for (const [slot, n] of broke) {
      const p = this.bySlot.get(slot); if (!p) continue;
      if (m.id !== p.id) { const a = this.pl.get(m.id); if (a) a.dealt += n * W.wall; if (!p.out) p.last = m.id; }
      this.ev('wall', p.id, n, m.id);
    }
  };
  // How far a point is from the walls of a bunker (0 inside)
  P.edge = function (p, x, y, z) { return Math.max(0, hyp(x - p.x, y - (p.y + BH.tall / 2), z - p.z) - BH.half); };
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
    if (i && def === 'flak') { p.ty = wrap(i.ay); p.tp = clamp(i.ap, -.25, 1.45); }
    // its mount fell off the roof: it does not work any more
    if (!p.mount) { p.emp = Math.max(0, p.emp - dt); return; }
    // knocked out by an EMP: nothing fires
    if (p.emp > 0) { p.emp = Math.max(0, p.emp - dt); return; }
    if (def === 'flak') {
      // manned: only while the player is at the gun (not flying, or switched to the gun)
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
      s.v = Math.min(w.top, s.v + 60 * dt);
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
    const m = X.launch(p.id, p.slot, p.design);
    this.missiles.set(p.id, m); p.state = 'fly';
    this.ev('launch', p.id);
  };
  P.stepMissile = function (m, i, dt) {
    const p = this.pl.get(m.id), held = p && p.man && DEFS[p.def].key === 'flak';
    // switched to the flak gun: the missile holds its course
    if (i && !held && i.steer) { m.fy = i.fy; m.fp = i.fp; m.steer = 1; }
    const ctl = held || !i ? { steer: m.steer, fy: m.fy, fp: m.fp } : i;
    if (!held && i && i.flare) this.dropFlare(m);
    m.hist.push({ x: m.x, y: m.y, z: m.z }); if (m.hist.length > X.HIST) m.hist.shift();
    const a = [m.x, m.y, m.z];
    X.fly(m, ctl, dt);
    if (m.dropped) { m.dropped = 0; this.ev('stage', m.id, m.stage); }
    if (ctl.det) return this.explode(m, 'det');
    if (Math.abs(m.x) > LIMIT || Math.abs(m.z) > LIMIT) return this.explode(m, 'range');
    if (m.dead > W.burnout) return this.explode(m, 'fuel');
    // flew into a bunker's blocks or its core: blow up where it struck
    const hit = this.fort.sweep(a, [m.x, m.y, m.z], .35);
    if (hit) { const q = this.bySlot.get(hit.slot); m.x = hit.p[0]; m.y = hit.p[1]; m.z = hit.p[2]; return this.explode(m, 'bunker', q ? q.id : '', '', hit); }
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
      if (i) { p.man = i.man ? 1 : 0; if (p.state !== 'fly' && i.design) p.design = i.design; if (!this.on) p.def = clamp(i.def | 0, 0, DEFS.length - 1); }
      if (p.state === 'cool') { p.cool -= dt; if (p.cool <= 0) { p.state = 'ready'; p.cool = 0; } }
      if (p.state === 'ready' && i && i.launch) this.launch(p);
    }
    for (const m of [...this.missiles.values()]) this.stepMissile(m, inputs.get(m.id), dt);
    for (const p of this.pl.values()) if (!p.out) this.defend(p, inputs.get(p.id), dt);
    this.stepShells(dt);
    this.stepSeekers(dt);
    this.stepFort();
    for (let k = this.flares.length - 1; k >= 0; k--) {
      const f = this.flares[k]; f.life -= dt; f.vy -= 3 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vx *= .98; f.vz *= .98;
      if (f.life <= 0 || f.y < floor(f.x, f.z)) this.flares.splice(k, 1);
    }
    const left = this.alive();
    if (this.on && this.pl.size > 1 && left.length <= 1) this.end(left[0] ? left[0].id : '');
    else if (this.on && this.pl.size === 1 && !left.length) this.end('');
    else if (this.on && this.left <= 0) this.end(this.standing()[0] || '');
  };
  // The bunkers' physics: falling blocks that crush a core, mounts that fall, and how much wall is left
  P.stepFort = function () {
    const F = this.fort; F.step();
    for (const e of F.events) {
      if (e.t !== 'crush') continue;
      const p = this.bySlot.get(e.slot); if (!p || p.out) continue;
      this.ev('crush', p.id, Math.round(e.dmg)); this.hurtBunker(p, e.dmg, p.last || '');
    }
    F.events.length = 0;
    const look = !(Math.round(this.t / DT) % 15);
    for (const p of this.pl.values()) {
      const ok = F.mountOk(p.slot) ? 1 : 0;
      if (p.mount && !ok && !p.out) this.ev('mount', p.id);
      p.mount = ok;
      if (look) p.walls = F.integrity(p.slot);
    }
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
  // the designs of the missiles in the air, by player: pages need them to draw and fly them
  X.designs = function (g) { const out = {}; for (const m of g.missiles.values()) out[m.id] = m.d.code; return out; };
  X.pack = function (g) {
    const p = [], m = [], s = [], f = [];
    for (const q of g.pl.values()) p.push([q.id, q.slot, q.out ? 3 : STATE.indexOf(q.state), r1(q.cool), Math.ceil(q.hp), q.def, Math.round(q.dealt), q.kills, q.downs, r2(q.ty), r2(q.tp), (q.firing ? 1 : 0) | (q.man ? 2 : 0) | (q.mount ? 0 : 4), q.last, r1(q.emp), Math.round(q.walls * 100), q.mat]);
    for (const q of g.missiles.values()) m.push([q.id, r1(q.x), r1(q.y), r1(q.z), ...q.q.map(r3), r1(q.vx), r1(q.vy), r1(q.vz), ...q.w.map(r2), r1(q.fuel), Math.ceil(q.hp), q.flares, q.stage, r1(q.dead), r1(q.age),
      (q.boosting ? 1 : 0) | (q.braking ? 2 : 0) | (q.steer ? 4 : 0), r3(q.fy), r3(q.fp)]);
    for (const q of g.seekers) s.push([q.n, q.own, r1(q.x), r1(q.y), r1(q.z), r2(q.yaw), r2(q.pitch), q.tgt, q.flare, r1(q.v), r1(q.life)]);
    for (const q of g.flares) f.push([q.n, r1(q.x), r1(q.y), r1(q.z), r1(q.life)]);
    return { t: r3(g.t), l: r1(g.left), hm: g.hm, on: g.on ? 1 : 0, p, m, s, f, o: g.outs.slice(), n: g.n, sn: g.sn };
  };
  // a: one packed missile. d: its design (X.design), from the designs sent with the snapshot.
  X.unpackMissile = function (a, d) {
    const q = [a[4], a[5], a[6], a[7]].map(v => v / 1000), L = Math.hypot(...q) || 1;
    const m = { id: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10, q: q.map(v => v / L), vx: a[8] / 10, vy: a[9] / 10, vz: a[10] / 10, w: [a[11] / 100, a[12] / 100, a[13] / 100],
      fuel: a[14] / 10, hp: a[15], flares: a[16], stage: Math.min(a[17] | 0, d.stages.length - 1), dead: a[18] / 10, age: a[19] / 10,
      boosting: a[20] & 1, braking: a[20] >> 1 & 1, steer: a[20] >> 2 & 1, fy: a[21] / 1000, fp: a[22] / 1000, d, hist: [] };
    m.v = Math.hypot(m.vx, m.vy, m.vz); X.angles(m);
    return m;
  };
  // Carry on from a published snapshot (a new host). Shells in flight are lost; everything else continues.
  // designs: the snapshot's designs (hs.md).
  P.restore = function (S, designs) {
    this.hm = S.hm || this.hm; this.t = (S.t || 0) / 1000; this.left = (S.l || 0) / 10; this.on = !!S.on; this.n = S.n || 0; this.sn = (S.sn || 0) + 100; this.outs = (S.o || []).filter(id => this.pl.has(id));
    for (const a of S.p || []) {
      const q = this.pl.get(a[0]); if (!q) continue;
      const [x, y, z] = X.bunkerAt(a[1] | 0);
      Object.assign(q, { slot: a[1] | 0, x, y, z, out: a[2] === 3, state: STATE[a[2]] || 'cool', cool: a[3] / 10, hp: a[4], def: a[5] | 0, dealt: a[6], kills: a[7], downs: a[8], ty: a[9] / 100, tp: a[10] / 100, last: a[12] || '', emp: (a[13] || 0) / 10, mat: clamp(a[15] | 0, 0, X.MATS.length - 1) });
      if (q.out) q.hp = 0;
    }
    for (const a of S.m || []) {
      const d = designs && typeof designs[a[0]] === 'string' && X.design(designs[a[0]]);
      if (!this.pl.has(a[0]) || !d || a.length < 23) continue;
      const m = X.unpackMissile(a, d);
      this.missiles.set(m.id, m); Object.assign(this.pl.get(m.id), { state: 'fly', design: d });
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
