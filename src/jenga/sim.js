// Chaos Jenga physics: a Rapier tower, the props fired at it and the people trying to stay on it.
// No three.js and no page APIs, so the same file runs in a page and in Node. Fixed 1/60 s steps, host only.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const J = LM.Jenga = LM.Jenga || {};
  const DT = J.DT = 1 / 60;
  const clamp = J.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  J.rng = seed => { let s = (seed | 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // ---------- sizes, in metres. The foot of the tower is y = 0. ----------
  const S = J.S = {
    L: 9.3, W: 3.1, H: 2.1, layers: 14,          // one block, and how many layers of three
    hole: 1.1, holeY: -.9,                       // half width of the escape hole, and how deep counts as out
    car: { z: 30, x: 10, y0: 0, y1: 27, vx: 7, vy: 8 },
    eye: [0, 3.1, 4.4], muzzle: [0, 1.7, -3.6],   // from the launcher's deck
    island: { x: -26, y: 8, z: 14, r: 6 },
    r: .35, half: .5,                            // the person's capsule
    walk: 5, run: 7.2, minPower: .55, charge: .9, // share of full speed for a tap, and seconds to full power
    maxProps: 9, propLife: 11,
  };
  S.top = S.layers * S.H;
  J.MAX = 24;                                    // one attacker and 23 survivors

  // Every map is the same tower under different physics.
  // slip: how grippy blocks are. ice: how fast feet get their way.
  J.WORLDS = {
    jclassic: { title: 'Classic', g: 16, jump: 6.7, air: 13, foot: 55, slip: .55, killY: -15, note: 'Normal gravity and clean edges' },
    jmoon: { title: 'Moon', g: 5.4, jump: 5.4, air: 7, foot: 32, slip: .6, killY: -15, note: 'Low gravity. Everything floats further' },
    jvolcano: { title: 'Volcano', g: 16, jump: 6.7, air: 11, foot: 55, slip: .55, killY: -4.6, lava: -5, note: 'Lava right under the tower' },
    jwinter: { title: 'Winter', g: 16, jump: 6.7, air: 13, foot: 13, slip: .38, killY: -15, note: 'Slippery, and the snow hides the edges' },
  };

  // The ammunition. parts are colliders: b half sizes + centre, s radius + centre, c half height, radius, centre, axis.
  // The figures at the end are LarpMod originals.
  const b = (hx, hy, hz, x = 0, y = 0, z = 0) => ['b', hx, hy, hz, x, y, z], s = (r, x = 0, y = 0, z = 0) => ['s', r, x, y, z], c = (hh, r, x = 0, y = 0, z = 0, ax = 'y') => ['c', hh, r, x, y, z, ax];
  J.PROPS = [
    { id: 'bowl', n: 'Bowling ball', m: 1500, v: 46, cool: 1.2, size: [.85, .85, .85], parts: [s(.85)], tip: 'Punches out one block' },
    { id: 'dumpster', n: 'Dumpster', m: 1500, v: 35, cool: 1.7, size: [1.5, 1, .95], parts: [b(1.5, .95, .95)], tip: 'Solid all-rounder' },
    { id: 'car', n: 'Hatchback', m: 2000, v: 38, cool: 2.2, size: [.95, .75, 2.1], parts: [b(.95, .4, 2.1, 0, -.25), b(.8, .35, 1.1, 0, .4, .2)], tip: 'Drives a row out of the tower' },
    { id: 'train', n: 'Locomotive', m: 5200, v: 32, cool: 4.6, size: [1.3, 1.6, 4.6], parts: [b(1.3, .5, 4.6, 0, -1.1), c(2.6, 1.05, 0, .35, -1.6, 'z'), b(1.25, 1.2, 1.3, 0, .4, 3.1)], tip: 'Slow to load. Ruins everything' },
    { id: 'fridge', n: 'Fridge', m: 900, v: 40, cool: 1.3, size: [.65, 1.3, .6], parts: [b(.65, 1.3, .6)], tip: 'Tumbles across a layer' },
    { id: 'duck', n: 'Admiral Quack', m: 520, v: 34, cool: 1.1, bounce: .85, size: [1.2, 1.35, 1.35], parts: [s(1.15, 0, -.2, .1), s(.72, 0, .85, -.6)], tip: 'Bounces off everybody' },
    { id: 'pickle', n: 'Business Pickle', m: 800, v: 40, cool: 1.3, size: [.6, 1.6, .6], parts: [c(1.1, .58), s(.58, 0, 1.1), s(.58, 0, -1.1)], tip: 'Rolls over whatever it lands on' },
    { id: 'baguette', n: 'Baron Baguette', m: 1300, v: 34, cool: 2, size: [3.1, .8, .5], parts: [c(3, .48, 0, 0, 0, 'x')], tip: 'Six metres wide. Sweeps a whole layer' },
    { id: 'toast', n: 'Sir Toastalot', m: 700, v: 36, cool: 1.3, bounce: .3, size: [1.4, 1.5, .3], parts: [b(1.4, 1.35, .28)], tip: 'Wide and flat' },
    { id: 'gnome', n: 'Disco Gnome', m: 1000, v: 38, cool: 1.5, size: [.75, 1.5, .75], parts: [c(.75, .72, 0, -.7), c(.7, .42, 0, .75)], tip: 'Spins on impact' },
    { id: 'ned', n: 'Blockhead Ned', m: 850, v: 38, cool: 1.3, size: [1.25, 1.6, .45], parts: [b(.62, .55, .32, 0, .15), b(.42, .4, .4, 0, 1.1), b(.27, .5, .3, -.33, -.95), b(.27, .5, .3, .33, -.95), b(.27, .55, .28, -.95, .15), b(.27, .55, .28, .95, .15)], tip: 'Arms out, catches people' },
  ];

  // Sounds and effects that travel with a snapshot.
  const CUES = J.CUES = ['wood', 'crack', 'break', 'launch', 'bonk', 'metal', 'quack', 'rumble'];

  // ---------- small vector maths ----------
  const rot = J.rot = (q, v) => {   // q [x,y,z,w]
    const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]);
    return [v[0] + q[3] * tx + q[1] * tz - q[2] * ty, v[1] + q[3] * ty + q[2] * tx - q[0] * tz, v[2] + q[3] * tz + q[0] * ty - q[1] * tx];
  };
  const unrot = (q, v) => rot([-q[0], -q[1], -q[2], q[3]], v);
  const HALF = J.HALF = 2;   // state bits: 1 cracked, 2 half a block
  const ext = J.ext = st => [(st & HALF ? S.L / 4 : S.L / 2) - .02, S.H / 2, S.W / 2 - .02];
  // The first block a ray meets. blocks: iterable of [id, state, x, y, z, qx, qy, qz, qw]. The host aims with it and
  // every page draws the aiming mark with it, so the mark is where the shot goes.
  J.rayBlocks = function (blocks, o, d, max) {
    let best = null;
    for (const k of blocks) {
      const q = [k[5], k[6], k[7], k[8]], p = unrot(q, [o[0] - k[2], o[1] - k[3], o[2] - k[4]]), v = unrot(q, d), e = ext(k[1]);
      let near = 0, far = best ? best.t : max, ax = -1;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(v[i]) < 1e-8) { if (Math.abs(p[i]) > e[i]) { far = -1; break; } continue; }
        let a = (-e[i] - p[i]) / v[i], z = (e[i] - p[i]) / v[i];
        if (a > z) [a, z] = [z, a];
        if (a > near) { near = a; ax = i; }
        far = Math.min(far, z);
        if (near > far) break;
      }
      if (near > far || ax < 0) continue;
      const n = [0, 0, 0]; n[ax] = v[ax] > 0 ? -1 : 1;
      best = { t: near, id: k[0], n: rot(q, n), p: o.map((x, i) => x + d[i] * near) };
    }
    return best;
  };
  J.dir = (yaw, pitch) => { const c = Math.cos(pitch); return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]; };
  // Where a shot goes: along the crosshair to the tower, or to the tower's middle plane if it would miss.
  J.aim = function (blocks, car, yaw, pitch) {
    const o = [car[0] + S.eye[0], car[1] + S.eye[1], S.car.z + S.eye[2]], d = J.dir(yaw, pitch), hit = J.rayBlocks(blocks, o, d, 90);
    if (hit) return hit;
    const t = d[2] < -.05 ? Math.min(70, o[2] / -d[2]) : 40;
    return { t, id: -1, n: [0, 0, 1], p: o.map((x, i) => x + d[i] * t) };
  };
  // Launch velocity from a to p at this speed under gravity g.
  J.lob = (a, p, v, g) => { const t = Math.max(.15, Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) / v); return [(p[0] - a[0]) / t, (p[1] - a[1]) / t + g * t / 2, (p[2] - a[2]) / t]; };

  // Which blocks a fresh tower has: [x, y, z, turned]. The bottom layer has no middle block, which leaves the
  // tunnel to the escape hole. The seed leaves a few loose, like a tower somebody has already played with.
  J.tower = function (seed) {
    const r = J.rng(seed), out = [];
    for (let l = 0; l < S.layers; l++) for (let i = 0; i < 3; i++) {
      if (!l && i === 1) continue;
      const off = (i - 1) * S.W, slide = l > 1 && l < S.layers - 1 && r() < .16 ? (r() < .5 ? -1 : 1) * (.35 + r() * .5) : 0, y = (l + .5) * S.H;
      out.push(l % 2 ? [off, y, slide, 1] : [slide, y, off, 0]);
    }
    return out;
  };

  // ---------- the wire ----------
  // Base64 of small fixed records. Positions are centimetres, turns are three 16 bit numbers.
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const raw = t => { try { const s = atob(typeof t === 'string' ? t : ''), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; } catch (e) { return new Uint8Array(0); } };
  const cm = v => clamp(Math.round(v * 100), -32767, 32767);
  const BODY = 14, SHOT = 17, MAN = 10;
  function putXf(dv, o, k, i) {
    for (let j = 0; j < 3; j++) dv.setInt16(o + j * 2, cm(k[i + j]));
    const sg = k[i + 6] < 0 ? -1 : 1;
    for (let j = 0; j < 3; j++) dv.setInt16(o + 6 + j * 2, Math.round(clamp(k[i + 3 + j] * sg, -1, 1) * 32767));
  }
  function getXf(dv, o, out) {
    for (let j = 0; j < 3; j++) out.push(dv.getInt16(o + j * 2) / 100);
    const q = [0, 1, 2].map(j => dv.getInt16(o + 6 + j * 2) / 32767);
    out.push(...q, Math.sqrt(Math.max(0, 1 - q[0] * q[0] - q[1] * q[1] - q[2] * q[2])));
    return out;
  }
  J.packBlocks = list => { const u = new Uint8Array(list.length * BODY), dv = new DataView(u.buffer); list.forEach((k, i) => { u[i * BODY] = k[0]; u[i * BODY + 1] = k[1]; putXf(dv, i * BODY + 2, k, 2); }); return b64(u); };
  J.unpackBlocks = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + BODY <= u.length; o += BODY) out.push(getXf(dv, o + 2, [u[o], u[o + 1]])); return out; };
  // props: [id, type, x,y,z, q.., vx,vy,vz]
  J.packShots = list => { const u = new Uint8Array(list.length * SHOT), dv = new DataView(u.buffer); list.forEach((k, i) => { const o = i * SHOT; u[o] = k[0]; u[o + 1] = k[1]; putXf(dv, o + 2, k, 2); for (let j = 0; j < 3; j++) dv.setInt8(o + 14 + j, clamp(Math.round(k[9 + j] * 2), -127, 127)); }); return b64(u); };
  J.unpackShots = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + SHOT <= u.length; o += SHOT) if (J.PROPS[u[o + 1]]) { const k = getXf(dv, o + 2, [u[o], u[o + 1]]); for (let j = 0; j < 3; j++) k.push(dv.getInt8(o + 14 + j) / 2); out.push(k); } return out; };
  // a person: [x, y of the feet, z, yaw, flags, speed, vy]
  J.FLAGS = { AIR: 1, HIT: 2, ISLE: 4 };
  J.packMan = m => { const u = new Uint8Array(MAN), dv = new DataView(u.buffer); for (let j = 0; j < 3; j++) dv.setInt16(j * 2, cm(m[j])); u[6] = Math.round(m[3] / (Math.PI * 2) * 256) & 255; u[7] = m[4]; u[8] = clamp(Math.round(m[5] * 10), 0, 255); dv.setInt8(9, clamp(Math.round(m[6] * 4), -127, 127)); return b64(u); };
  J.unpackMan = t => { const u = raw(t); if (u.length !== MAN) return null; const dv = new DataView(u.buffer); return [dv.getInt16(0) / 100, dv.getInt16(2) / 100, dv.getInt16(4) / 100, u[6] / 256 * Math.PI * 2, u[7], u[8] / 10, dv.getInt8(9) / 4]; };

  J.blank = () => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, jump: 0, fire: 0, run: 0, prop: 0 });

  // ---------- the world ----------
  class Sim {
    constructor(R, map, seed, old) {
      this.R = R; this.key = map; this.K = J.WORLDS[map]; this.t = 0;
      this.world = new R.World({ x: 0, y: -this.K.g, z: 0 });
      this.world.timestep = DT;
      this.world.numSolverIterations = 8;
      this.queue = new R.EventQueue(true);
      this.blocks = new Map(); this.shots = new Map(); this.men = new Map(); this.owner = new Map();
      this.events = []; this.nextBlock = 0; this.nextShot = 0;
      this.car = [0, S.top * .45]; this.cool = 0; this.hold = 0;
      const wall = (x, y, z, hx, hy, hz) => this.world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(.8));
      // the plinth is flush with the tower, so anything beside it falls. Four slabs leave the hole.
      const e = S.L / 2, h = S.hole, w = (e - h) / 2, D = 15;
      wall(-h - w, -D, 0, w, D, e); wall(h + w, -D, 0, w, D, e); wall(0, -D, -h - w, h, D, w); wall(0, -D, h + w, h, D, w);
      const I = S.island; wall(I.x, I.y - 1, I.z, I.r, 1, I.r);
      const list = old && old.blocks && old.blocks.length ? old.blocks : null;
      if (list) for (const k of list) this.addBlock(k[1], k.slice(2, 5), k.slice(5, 9), k[0]);
      else for (const [x, y, z, turned] of J.tower(seed)) this.addBlock(0, [x, y, z], turned ? [0, Math.SQRT1_2, 0, Math.SQRT1_2] : [0, 0, 0, 1]);
      for (const k of old && old.shots || []) { const p = this.addShot(k[1], k.slice(2, 5), k.slice(9, 12), k.slice(5, 9), k[0]); p.t = 3; }
      if (old && old.car) { this.car = [old.car[0], old.car[1]]; this.cool = old.car[2] || 0; }
    }
    free() { if (this.world) { this.queue.free(); this.world.free(); this.world = null; } }
    cue(kind, p, v) { this.events.push({ t: 'cue', k: CUES.indexOf(kind), x: p[0], y: p[1], z: p[2], v: clamp(v, 0, 1) }); }

    addBlock(st, p, q, id, vel) {
      const R = this.R, e = ext(st);
      if (id === undefined) id = this.nextBlock;
      this.nextBlock = Math.max(this.nextBlock, id + 1);
      const d = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }).setLinearDamping(.05).setAngularDamping(.25);
      if (vel) d.setLinvel(vel[0], vel[1], vel[2]);
      const body = this.world.createRigidBody(d);
      const col = this.world.createCollider(R.ColliderDesc.cuboid(e[0], e[1], e[2]).setMass(st & HALF ? 260 : 520).setFriction(this.K.slip).setRestitution(.02), body);
      const k = { id, st, body, col, load: 0, hurt: -9, v: 0, say: 0 };
      this.blocks.set(id, k); this.owner.set(col.handle, { block: k });
      return k;
    }
    dropBlock(k) { for (const m of this.men.values()) if (m.on === k) m.on = null; this.owner.delete(k.col.handle); this.world.removeRigidBody(k.body); this.blocks.delete(k.id); }
    xf(k) { const t = k.body.translation(), q = k.body.rotation(); return [k.id, k.st, t.x, t.y, t.z, q.x, q.y, q.z, q.w]; }
    // A cracked block snaps into two halves, each free to fall.
    snap(k) {
      if (k.st & HALF || !this.blocks.has(k.id)) return;
      const a = this.xf(k), q = a.slice(5), v = k.body.linvel(), w = k.body.angvel();
      this.dropBlock(k);
      for (const s of [-1, 1]) {
        const o = rot(q, [s * S.L / 4, 0, 0]), n = this.addBlock(HALF, [a[2] + o[0], a[3] + o[1], a[4] + o[2]], q, undefined, [v.x, v.y - .6, v.z]);
        const lean = rot(q, [0, 0, -s * .7]);
        n.body.setAngvel({ x: w.x + lean[0], y: w.y + lean[1], z: w.z + lean[2] }, true);
      }
      this.cue('break', a.slice(2, 5), 1); this.events.push({ t: 'snap', x: a[2], y: a[3], z: a[4] });
    }
    harm(k) {
      if (this.t - k.hurt < .35) return;
      k.hurt = this.t;
      if (k.st & HALF) return;
      if (k.st & 1) this.snap(k);
      else { k.st |= 1; const p = k.body.translation(); this.cue('crack', [p.x, p.y, p.z], 1); }
    }

    addShot(type, p, v, q, id) {
      const R = this.R, d = J.PROPS[type];
      if (id === undefined) { id = this.nextShot; this.nextShot = (this.nextShot + 1) & 255; } else this.nextShot = (id + 1) & 255;
      if (this.shots.has(id)) this.dropShot(this.shots.get(id));
      while (this.shots.size >= S.maxProps) this.dropShot([...this.shots.values()].sort((a, c) => c.t - a.t)[0]);
      const bd = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setLinvel(v[0], v[1], v[2]).setCcdEnabled(true).setAngularDamping(.15);
      if (q) bd.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      const body = this.world.createRigidBody(bd), shot = { id, type, body, t: 0, v: 0, cols: [] };
      const vol = k => k[0] === 'b' ? 8 * k[1] * k[2] * k[3] : k[0] === 's' ? 4.19 * k[1] ** 3 : 6.28 * k[1] * k[2] ** 2, all = d.parts.reduce((n, k) => n + vol(k), 0);
      for (const k of d.parts) {
        const o = k[0] === 's' ? 2 : k[0] === 'b' ? 4 : 3;
        const cd = k[0] === 'b' ? R.ColliderDesc.cuboid(k[1], k[2], k[3]) : k[0] === 's' ? R.ColliderDesc.ball(k[1]) : R.ColliderDesc.cylinder(k[1], k[2]);
        if (k[6] === 'x') cd.setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }); else if (k[6] === 'z') cd.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
        cd.setTranslation(k[o], k[o + 1], k[o + 2]).setMass(d.m * vol(k) / all).setFriction(.45).setRestitution(d.bounce || .08).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(2000);
        const col = this.world.createCollider(cd, body);
        shot.cols.push(col.handle); this.owner.set(col.handle, { shot });
      }
      this.shots.set(id, shot);
      return shot;
    }
    dropShot(s) { for (const h of s.cols) this.owner.delete(h); this.world.removeRigidBody(s.body); this.shots.delete(s.id); }
    // Fires what is on the ramp. Returns the prop, or null while reloading.
    launch(type, yaw, pitch, power) {
      const d = J.PROPS[type];
      if (!d || this.cool > 0) return null;
      const at = J.aim(this.list(), this.car, yaw, pitch), a = [this.car[0] + S.muzzle[0], this.car[1] + S.muzzle[1] + d.size[1], S.car.z + S.muzzle[2] - d.size[2]];
      const v = J.lob(a, at.p, d.v * clamp(power, S.minPower, 1), this.K.g), s = this.addShot(type, a, v);
      // a little spin, so no two hits look alike
      const w = () => (Math.random() - .5) * (d.id === 'train' || d.id === 'car' ? .5 : 3);
      s.body.setAngvel({ x: w(), y: d.id === 'gnome' ? 12 : w(), z: w() }, true);
      this.cool = d.cool; this.cue('launch', a, .5 + power * .5);
      return s;
    }

    addMan(id, p, yaw) {
      const R = this.R, body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1] + S.half + S.r, p[2]).lockRotations().setCcdEnabled(true));
      const col = this.world.createCollider(R.ColliderDesc.capsule(S.half, S.r).setMass(80).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0), body);
      const m = { id, body, col, in: J.blank(), yaw: yaw || 0, ground: 0, og: false, on: null, buffer: 0, hit: 0, isle: false, out: false, spd: 0, vy: 0 };
      this.men.set(id, m); this.owner.set(col.handle, { man: m });
      return m;
    }
    dropMan(m) { this.owner.delete(m.col.handle); this.world.removeRigidBody(m.body); this.men.delete(m.id); }
    // A gap in the tower can lead to the escape, so allow steering back
    // onto the base and check displaced blocks before calling it a fall.
    doomed(m,p) {
      if (m.og || m.coyote>0 || m.isle || m.out || m.screamed) return false;
      const [x,y,z]=p, v=m.body.linvel(), K=this.K;
      if (v.y>-.9 || Math.max(Math.abs(x),Math.abs(z))<S.L/2+S.r) return false;
      const t=(v.y+Math.sqrt(v.y*v.y+2*K.g*Math.max(0,y+.4)))/K.g;
      const gap=Math.max(Math.abs(x+v.x*t),Math.abs(z+v.z*t))-S.L/2;
      if (gap<=S.r+.5*K.air*t*t) return false;
      if (this.probe(m,x,y,z,Math.max(0,y-K.killY))) return false;
      return true;
    }
    feet(m) { const t = m.body.translation(); return [t.x, t.y - S.half - S.r, t.z]; }
    place(m, p, yaw) { m.body.setTranslation({ x: p[0], y: p[1] + S.half + S.r, z: p[2] }, true); m.body.setLinvel({ x: 0, y: 0, z: 0 }, true); if (yaw !== undefined) m.yaw = yaw; m.hit = 0; m.on = null; }
    toIsland(m, i) { const a = i * 2.4, r = 1.2 + i % 4 * .9, I = S.island; m.isle = true; this.place(m, [I.x + Math.cos(a) * r, I.y + .05, I.z + Math.sin(a) * r], Math.atan2(I.x, I.z)); }

    // The ground under somebody: five short rays, the highest walkable one counts.
    probe(m, x, y, z, reach) {
      let best = null;
      for (const [dx, dz] of [[0, 0], [.24, 0], [-.24, 0], [0, .24], [0, -.24]]) {
        const h = this.world.castRayAndGetNormal(new this.R.Ray({ x: x + dx, y: y + .45, z: z + dz }, { x: 0, y: -1, z: 0 }), .45 + reach, true, undefined, undefined, undefined, m && m.body);
        const d = h && (h.timeOfImpact === undefined ? h.toi : h.timeOfImpact);
        if (h && h.normal.y > .55 && d > .001 && (!best || d < best.d)) best = { d, n: h.normal, y: y + .45 - d, col: h.collider };
      }
      return best;
    }
    walk(m) {
      const K = this.K, i = m.in, [x, y, z] = this.feet(m), v = m.body.linvel(), g = m.ground > 0 ? null : this.probe(m, x, y, z, m.og ? .22 : .1);
      if (m.ground > 0) m.ground -= DT;   // just jumped
      let vx = v.x, vy = v.y, vz = v.z, gv = { x: 0, y: 0, z: 0 };
      const who = g && this.owner.get(g.col.handle), body = g && g.col.parent();
      m.on = who && who.block || null;
      if (g && body) {
        const c = body.translation(), l = body.linvel(), w = body.angvel(), r = [x - c.x, g.y - c.y, z - c.z];
        gv = { x: l.x + w.y * r[2] - w.z * r[1], y: l.y + w.z * r[0] - w.x * r[2], z: l.z + w.x * r[1] - w.y * r[0] };
      }
      const og = !!g && vy - gv.y < 2.5;
      m.coyote = og ? .1 : Math.max(0, (m.coyote || 0) - DT);
      m.hit = Math.max(0, m.hit - DT);
      m.buffer = i.jump && !m.held ? .13 : Math.max(0, m.buffer - DT); m.held = i.jump;
      const sp = (i.run ? S.run : S.walk), L = Math.hypot(i.mx, i.mz), wx = i.mx * sp, wz = i.mz * sp;
      if (og || L > .05) {
        const tx = (og ? gv.x : 0) + wx, tz = (og ? gv.z : 0) + wz;
        let ax = tx - vx, az = tz - vz;
        const a = Math.hypot(ax, az), most = (og ? K.foot * (L > .05 ? 1 : .35) : K.air) * (m.hit > 0 ? .12 : 1) * DT;   // standing still is a weaker push than walking, so people can be crowded along
        if (a > most) { ax *= most / a; az *= most / a; }
        vx += ax; vz += az;
      }
      if (og && m.hit <= 0) {
        // keep to the slope instead of sliding down it, and step over lips up to half a metre
        if (g.n.y < .999 && vy - gv.y < 1) vy = gv.y - (g.n.x * (vx - gv.x) + g.n.z * (vz - gv.z)) / g.n.y;
        if (L > .2) {
          const k = .5 / L, step = this.world.castRayAndGetNormal(new this.R.Ray({ x: x + i.mx * k, y: y + .75, z: z + i.mz * k }, { x: 0, y: -1, z: 0 }), .68, true, undefined, undefined, undefined, m.body);
          const d = step && (step.timeOfImpact === undefined ? step.toi : step.timeOfImpact), h = .75 - d;
          if (step && d > .15 && step.normal.y > .7 && h > .12) vy = Math.max(vy, gv.y + Math.sqrt(2 * K.g * h) + .5);
        }
      }
      if (m.buffer > 0 && m.coyote > 0 && m.hit <= 0) { vy = Math.max(0, gv.y) + K.jump; m.buffer = m.coyote = 0; m.ground = .15; }
      const most = m.hit > 0 ? 13 : 24, all = Math.hypot(vx, vy, vz), k = all > most && vy > -most ? most / all : 1;
      m.body.setLinvel({ x: vx * k, y: vy * k, z: vz * k }, true);
      m.og = og; m.spd = og ? Math.hypot(vx - gv.x, vz - gv.z) : Math.hypot(vx, vz); m.vy = vy;
      if (L > .1) { const want = Math.atan2(-i.mx, -i.mz), d = Math.atan2(Math.sin(want - m.yaw), Math.cos(want - m.yaw)); m.yaw += d * .25; }
      if (m.on && m.on.st & 1 && !(m.on.st & HALF)) m.on.load += DT;   // cracked wood doesn't hold for long
    }
    list() { return [...this.blocks.values()].map(k => this.xf(k)); }

    step() {
      this.t += DT; this.cool = Math.max(0, this.cool - DT);
      for (const m of this.men.values()) this.walk(m);
      for (const k of this.blocks.values()) { const v = k.body.linvel(); k.v = Math.hypot(v.x, v.y, v.z); }
      for (const s of this.shots.values()) { const v = s.body.linvel(); s.v = Math.hypot(v.x, v.y, v.z); }
      this.world.step(this.queue);
      this.queue.drainContactForceEvents(e => {
        const A = this.owner.get(e.collider1()), C = this.owner.get(e.collider2()), s = A && A.shot || C && C.shot;
        if (!s) return;
        const o = A && A.shot ? C : A, push = e.totalForceMagnitude() * DT, p = s.body.translation(), at = [p.x, p.y, p.z], d = J.PROPS[s.type];
        if (o && o.man) {
          if (push < 160 || o.man.hit > .3) return;
          o.man.hit = clamp(push / 1400, .35, .8); o.man.ground = 0;
          this.cue('bonk', this.feet(o.man), clamp(push / 1500, .4, 1)); this.events.push({ t: 'hit', who: o.man.id });
        } else if (s.v > 6) {
          if (o && o.block && push > 7000) this.harm(o.block);
          if (this.t - (s.said || -9) > .12) { s.said = this.t; this.cue(d.id === 'duck' ? 'quack' : ['bowl', 'dumpster', 'car', 'train', 'fridge'].includes(d.id) ? 'metal' : 'wood', at, clamp(push / 30000, .35, 1)); }
        }
      });
      let falling = 0;
      for (const k of [...this.blocks.values()]) {
        const p = k.body.translation(), v = k.body.linvel(), now = Math.hypot(v.x, v.y, v.z);
        if (now > 2) falling++;
        // a block that stops short has hit something
        if (k.v - now > 2.2 && this.t - k.say > .3) { k.say = this.t; this.cue('wood', [p.x, p.y, p.z], clamp((k.v - now) / 9, .25, 1)); }
        if (k.load > 2.4) { this.snap(k); continue; }
        if (p.y < this.K.killY - 9 || Math.hypot(p.x, p.z) > 90) this.dropBlock(k);
      }
      if (falling > 6 && this.t - (this.rumbled || -9) > 2.5) { this.rumbled = this.t; this.cue('rumble', [0, S.top * .4, 0], clamp(falling / 24, .4, 1)); }
      for (const s of [...this.shots.values()]) { s.t += DT; const p = s.body.translation(); if (s.t > S.propLife || p.y < this.K.killY - 6 || Math.hypot(p.x, p.z) > 110) this.dropShot(s); }
      let n = 0;
      for (const m of this.men.values()) {
        n++;
        const p = this.feet(m);
        if (m.isle) { if (p[1] < S.island.y - 6) this.toIsland(m, n); continue; }
        if (m.out) continue;
        if (Math.abs(p[0]) < S.hole + .3 && Math.abs(p[2]) < S.hole + .3 && p[1] < S.holeY) { m.out = true; this.events.push({ t: 'escape', who: m.id, p }); }
        else if (p[1] < this.K.killY) { m.out = true; this.events.push({ t: 'fall', who: m.id, p }); }
      }
    }
    // Drives the launcher: x along the rail, y up the mast.
    drive(i) { const C = S.car; this.car[0] = clamp(this.car[0] + i.mx * C.vx * DT, -C.x, C.x); this.car[1] = clamp(this.car[1] + i.mz * C.vy * DT, C.y0, C.y1); }
  }
  J.Sim = Sim;
  if (typeof module !== 'undefined' && module.exports) module.exports = J;
})(typeof window !== 'undefined' ? window : globalThis);
