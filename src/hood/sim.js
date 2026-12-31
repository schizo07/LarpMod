// Worst Neighbours Ever physics: a floating island cut into plots, a log house on each, and the people living there.
// Built from Chaos Jenga's pieces: the same Rapier blocks that crack and then snap, the same walking capsule and the
// same ammunition. No three.js and no page APIs, so the same file runs in a page and in Node. Fixed 1/60 s steps.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const J = LM.Jenga, N = LM.Hood = LM.Hood || {};
  const DT = N.DT = J.DT, clamp = J.clamp, rot = J.rot;

  // ---------- sizes, in metres. Lawns are at y = 0. ----------
  const S = N.S = {
    P: 12, slab: 2,                     // a plot is a 12 m square tile, 2 m thick
    A: 3, LH: .75, T: .6, gap: .7,      // a house: half width to the wall centre, log height, log thickness, half the door
    layers: 4, back: 1.4,               // layers of logs, and how far the house sits back from the lawn's middle
    killY: -16, isle: { x: 0, y: 10, z: -44, r: 6 },   // below killY you are out; the Motel is where you wait
    maxProps: 16, propLife: 12,
    shove: { reach: 2.3, cos: .45, v: 9.5, up: 3.6, cool: .8, block: 240 },
    blow: { reach: 8.5, cos: .8, a: 30 },
    MAX: 12,                            // one house each
  };

  // Three neighbourhoods, each with its own physics (borrowed from the Jenga worlds).
  N.WORLDS = {
    hmaple: Object.assign({}, J.WORLDS.jclassic, { title: 'Maple Rise', slip: .6, note: 'A tidy street with a long way down' }),
    hcrater: Object.assign({}, J.WORLDS.jmoon, { title: 'Crater Close', note: 'Low gravity. Jump the surges early' }),
    hfrost: Object.assign({}, J.WORLDS.jwinter, { title: 'Frostbite Grove', slip: .45, note: 'Icy lawns. Hard to stop at the edge' }),
  };
  for (const k in N.WORLDS) N.WORLDS[k].killY = S.killY;
  N.MAPS = Object.keys(N.WORLDS);

  // Block kinds: half sizes x, y, z and mass. A block's state packs flags, kind and plot:
  //   bit 0 cracked, bit 1 half a block, bits 2-4 kind, bits 5-8 the plot it was built on
  const KIND = N.KIND = [
    [3.3, .375, .3, 140],    // 0 long log
    [2.7, .375, .3, 115],    // 1 short log
    [1.3, .375, .3, 55],     // 2 beside the door, long layer
    [1.0, .375, .3, 45],     // 3 beside the door, short layer
    [3.75, .15, 1.2, 80],    // 4 roof plank
    [.35, .6, .35, 70],      // 5 chimney
  ];
  const HALF = N.HALF = 2;
  N.kind = st => st >> 2 & 7;
  N.plotOf = st => st >> 5 & 15;
  N.st = (kind, plot) => kind << 2 | plot << 5;
  N.ext = st => { const k = KIND[st >> 2 & 7] || KIND[0]; return [(st & HALF ? k[0] / 2 : k[0]) - .02, k[1], k[2] - .02]; };

  // The ammunition: Chaos Jenga's props, plus a few things from people's garages. Same collider format as J.PROPS.
  const b = (hx, hy, hz, x = 0, y = 0, z = 0) => ['b', hx, hy, hz, x, y, z], s = (r, x = 0, y = 0, z = 0) => ['s', r, x, y, z], c = (hh, r, x = 0, y = 0, z = 0, ax = 'y') => ['c', hh, r, x, y, z, ax];
  N.PROPS = J.PROPS.concat([
    { id: 'parcel', n: 'Parcel', m: 30, v: 14, cool: 1, size: [.45, .35, .45], parts: [b(.45, .35, .45)], tip: 'Ticking' },
    { id: 'sofa', n: 'Sofa', m: 260, v: 20, cool: 1, size: [1.2, .55, .5], parts: [b(1.2, .3, .5, 0, -.25), b(1.2, .35, .14, 0, .3, .36)], tip: 'Comfy' },
    { id: 'flamingo', n: 'Lawn flamingo', m: 25, v: 20, cool: 1, bounce: .5, size: [.35, .7, .25], parts: [s(.3, 0, .2), c(.35, .05, 0, -.35)], tip: 'Pink' },
    { id: 'bin', n: 'Wheelie bin', m: 90, v: 20, cool: 1, size: [.4, .6, .45], parts: [b(.4, .6, .45)], tip: 'Smells' },
  ]);
  N.PROP = {}; N.PROPS.forEach((d, i) => { N.PROP[d.id] = i; });
  N.SALE = ['fridge', 'duck', 'pickle', 'toast', 'gnome', 'ned', 'sofa', 'flamingo', 'bin', 'sofa', 'flamingo', 'bin', 'bowl'].map(k => N.PROP[k]);
  N.CRANE = ['bowl', 'fridge', 'car'].map(k => N.PROP[k]);   // what a demolition permit allows

  // Sounds and effects that travel with a snapshot.
  N.CUES = ['wood', 'crack', 'break', 'launch', 'bonk', 'metal', 'quack', 'rumble', 'shove', 'zap', 'boom', 'thump', 'wind', 'creak', 'blow', 'pick'];

  // ---------- what can happen to the neighbourhood ----------
  // n: the banner, c: its colour, d: how long it lasts. Every name and line here is LarpMod's own.
  N.EVENTS = {
    surge: {n:'Live wires',c:'#ffe63c',d:12.3,say:'Jump each time the electric grid fires!'},
    acid: {n:'Acid rain',c:'#a8f52f',d:12,say:'Get under a roof! Exposed neighbours lose 6 HP a second'},
    mortar: {n:'Special delivery',c:'#ff6040',d:15,say:'Leave the red circle before impact!'},
    hoa: { n: 'HOA Notice', c: '#2bb3a3', d: 15 },
    termites: { n: 'Termite Season', c: '#a8743a', d: 8, say: 'Something is eating the walls' },
    sale: { n: 'Garage Sale', c: '#4fbf52', d: 10, say: 'Everything must go. From a great height' },
    tornado: { n: 'Twister Warning', c: '#7b6fd6', d: 14, say: 'Get away from the funnel' },
    blower: { n: 'Leaf Blower War', c: '#9fd23a', d: 20, say: 'Everybody got a leaf blower. Hold to blow' },
    noisy: { n: 'Noisy Neighbour', c: '#e04fb5', d: 12, say: '{a} bought a subwoofer' },
    parcel: { n: 'Parcel Delivery', c: '#f2c230', d: 10, say: '{a} signed for a ticking box. Throw it away!' },
    feud: { n: 'Neighbour Feud', c: '#e8473c', d: 20, say: '{a} and {b} are tied together' },
    swap: { n: 'House Swap', c: '#3f8de0', d: 3, say: 'Nobody lives where they did a second ago' },
    king: { n: 'King of the Lawn', c: '#ffc534', d: 18, say: 'Stand on the crowned lawn for points and +12 HP every four seconds' },
    permit: { n: 'Demolition Permit', c: '#ff7a2e', d: 15, say: '{a} got a permit for the launcher. Three shots' },
    reno: { n: 'Cheap Renovation', c: '#ff9a4a', d: 4, say: '{a}’s builder cut corners' },
    sprinkler: { n: 'Sprinkler Malfunction', c: '#44c4f0', d: 12, say: 'Every lawn is soaked and slippery' },
    moon: { n: 'Zero-G Zoning', c: '#b28cff', d: 10, say: 'Gravity is now optional' },
    evict: { n: 'Eviction Notice', c: '#ff3b3b', d: 999, say: 'The plots are being repossessed, one by one' },
  };
  N.RULES = {
    nojump: 'No jumping on the lawns', move: 'Keep moving. No loitering', nosprint: 'No running in the neighbourhood',
    stayhome: 'Stay on your own property', indoors: 'Curfew: everybody indoors',
  };
  // Where a twister is: it crosses from one side to the other with a wobble. e: [r, sx, sz, ex, ez, wobble]
  N.twisterAt = (d, k) => { k = clamp(k, 0, 1); const sx = d[1], sz = d[2], ex = d[3], ez = d[4], L = Math.hypot(ex - sx, ez - sz) || 1, w = Math.sin(k * Math.PI * 2.2) * d[5]; return [sx + (ex - sx) * k - (ez - sz) / L * w, sz + (ez - sz) * k + (ex - sx) / L * w]; };

  // ---------- the neighbourhood ----------
  // A grid of plots just big enough for everybody. Doors face the middle row.
  N.grid = n => n <= 2 ? [2, 1] : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : n <= 9 ? [3, 3] : [4, 3];
  N.layout = function (n, own) {
    const [cols, rows] = N.grid(n), plots = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i - (cols - 1) / 2) * S.P, z = (j - (rows - 1) / 2) * S.P, face = j * 2 < rows - 1 ? 1 : -1;
      plots.push({ i: plots.length, x, z, face, home: [x, z - face * S.back] });
    }
    const L = { cols, rows, plots, hx: cols * S.P / 2, hz: rows * S.P / 2, own: own || plots.map(() => '') };
    L.crane = { x: 0, y: 15, z: L.hz + 7.5 }; L.crane.eye = [0, L.crane.y + .45, L.crane.z - 1.5];   // the crane's cab looks along -z
    return L;
  };
  // The published layout is just who owns which plot; the grid follows from how many plots there are.
  N.layoutOf = hl => hl && Array.isArray(hl.own) && [2, 4, 6, 9, 12].includes(hl.own.length) ? N.layout(hl.own.length, hl.own.map(v => typeof v === 'string' ? v : '')) : null;
  // Which plot (x, z) is over, or -1.
  N.plotAt = (L, x, z) => {
    const i = Math.floor((x + L.hx) / S.P), j = Math.floor((z + L.hz) / S.P);
    return i < 0 || j < 0 || i >= L.cols || j >= L.rows ? -1 : j * L.cols + i;
  };
  // One house: [kind, x, y, z, turned], log-cabin style. Even layers have the front and back long and the sides short,
  // odd layers the other way round, so the corners interlock like a Jenga tower. The bottom three layers leave a door.
  N.house = function (plot) {
    const out = [], [hx, hz] = plot.home, f = plot.face, A = S.A, L = S.LH;
    for (let l = 0; l < S.layers; l++) {
      const y = (l + .5) * L, even = !(l % 2);
      out.push([even ? 0 : 1, hx, y, hz - f * A, 0]);                       // back
      for (const sx of [-1, 1]) out.push([even ? 1 : 0, hx + sx * A, y, hz, 1]);   // sides
      if (l < 3) for (const sx of [-1, 1]) { const k = even ? 2 : 3, e = KIND[k][0]; out.push([k, hx + sx * (S.gap + e), y, hz + f * A, 0]); }
      else out.push([1, hx, y, hz + f * A, 0]);                             // the lintel over the door
    }
    const top = S.layers * L;
    for (const dz of [-1, 0, 1]) out.push([4, hx, top + .15, hz + dz * 2.4, 0]);
    out.push([5, hx + 1.8, top + .3 + .6, hz - f * 1.4, 0]);
    return out;
  };
  // Every block a fresh round starts with: [id, state, x, y, z, qx, qy, qz, qw]. The same on every page.
  const TURN = [0, Math.SQRT1_2, 0, Math.SQRT1_2], FLAT = [0, 0, 0, 1];
  N.baseBlocks = function (L) {
    const out = [];
    for (const p of L.plots) for (const [k, x, y, z, t] of N.house(p)) out.push([out.length, N.st(k, p.i), x, y, z, ...(t ? TURN : FLAT)]);
    return out;
  };
  // A spot inside a house, for spawns and swaps.
  N.inside = (L, i, n) => { const p = L.plots[i], a = (n || 0) * 2.4, r = n ? 1.1 : 0; return [p.home[0] + Math.cos(a) * r, .05, p.home[1] + Math.sin(a) * r * .8]; };

  // ---------- the wire ----------
  // Blocks are 16 bytes: id, state, then position in cm and a turn. Only blocks that moved from where they were built
  // are sent, plus a mask of which built blocks are still there, so a quiet street costs a few dozen bytes.
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const raw = t => { try { const s = atob(typeof t === 'string' ? t : ''), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; } catch (e) { return new Uint8Array(0); } };
  N.b64 = b64; N.raw = raw;
  const cm = v => clamp(Math.round(v * 100), -32767, 32767);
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
  const BODY = 16, SHOT = 17;
  N.packBlocks = list => { const u = new Uint8Array(list.length * BODY), dv = new DataView(u.buffer); list.forEach((k, i) => { dv.setUint16(i * BODY, k[0]); dv.setUint16(i * BODY + 2, k[1]); putXf(dv, i * BODY + 4, k, 2); }); return b64(u); };
  N.unpackBlocks = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + BODY <= u.length; o += BODY) out.push(getXf(dv, o + 4, [dv.getUint16(o), dv.getUint16(o + 2)])); return out; };
  // hb: "mask|moved". base: N.baseBlocks of the round's layout.
  N.packHood = (base, list) => {
    const have = new Map(list.map(k => [k[0], k])), mask = new Uint8Array(Math.ceil(base.length / 8)), moved = [];
    for (const o of base) { const k = have.get(o[0]); if (!k) continue; mask[o[0] >> 3] |= 1 << (o[0] & 7); if (k[1] !== o[1] || Math.abs(k[2] - o[2]) + Math.abs(k[3] - o[3]) + Math.abs(k[4] - o[4]) > .006 || Math.abs(k[5] * o[5] + k[6] * o[6] + k[7] * o[7] + k[8] * o[8]) < .99998) moved.push(k); }
    for (const k of list) if (k[0] >= base.length) moved.push(k);
    return b64(mask) + '|' + N.packBlocks(moved);
  };
  N.unpackHood = (base, t) => {
    if (typeof t !== 'string' || t.indexOf('|') < 0) return base.map(k => k.slice());
    const [m, rest] = t.split('|'), mask = raw(m), out = new Map();
    for (const o of base) if (mask[o[0] >> 3] >> (o[0] & 7) & 1) out.set(o[0], o.slice());
    for (const k of N.unpackBlocks(rest)) if (KIND[k[1] >> 2 & 7]) out.set(k[0], k);
    return [...out.values()];
  };
  // A baseline with the blocks that moved since laid over it. moved: N.packBlocks text.
  N.mergeBlocks = (list, moved) => { if (typeof moved !== 'string' || !moved) return list; const m = new Map(list.map(k => [k[0], k])); for (const k of N.unpackBlocks(moved)) if (KIND[k[1] >> 2 & 7]) m.set(k[0], k); return [...m.values()]; };
  // props: [id, type, x,y,z, q.., vx,vy,vz]
  N.packShots = list => { const u = new Uint8Array(list.length * SHOT), dv = new DataView(u.buffer); list.forEach((k, i) => { const o = i * SHOT; u[o] = k[0]; u[o + 1] = k[1]; putXf(dv, o + 2, k, 2); for (let j = 0; j < 3; j++) dv.setInt8(o + 14 + j, clamp(Math.round(k[9 + j] * 2), -127, 127)); }); return b64(u); };
  N.unpackShots = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + SHOT <= u.length; o += SHOT) if (N.PROPS[u[o + 1]]) { const k = getXf(dv, o + 2, [u[o], u[o + 1]]); for (let j = 0; j < 3; j++) k.push(dv.getInt8(o + 14 + j) / 2); out.push(k); } return out; };
  // a person, in Chaos Jenga's format. The flags byte has room for ours.
  N.FLAGS = Object.assign({}, J.FLAGS, { BLOW: 8, CROWN: 16, PARCEL: 32, TIED: 64, ZAP: 128 });

  // The first block a ray meets, like J.rayBlocks but for houses.
  const unrot = (q, v) => rot([-q[0], -q[1], -q[2], q[3]], v);
  N.rayBlocks = function (blocks, o, d, max) {
    let best = null;
    for (const k of blocks) {
      const q = [k[5], k[6], k[7], k[8]], p = unrot(q, [o[0] - k[2], o[1] - k[3], o[2] - k[4]]), v = unrot(q, d), e = N.ext(k[1]);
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
  // Where a crane shot goes: along the crosshair to a house, else to the lawn, else 40 m out.
  N.aim = function (blocks, L, yaw, pitch) {
    const o = L.crane.eye, d = J.dir(yaw, pitch), hit = N.rayBlocks(blocks, o, d, 90);
    if (hit) return hit;
    const t = d[1] < -.05 ? Math.min(80, o[1] / -d[1]) : 40;
    return { t, id: -1, n: [0, 1, 0], p: o.map((x, i) => x + d[i] * t) };
  };
  // A falling plot follows a fixed path, so every page can draw it from when it started and which way it tips.
  N.fallAt = (p, age, g) => { const a = Math.max(0, age), tip = Math.min(1.2, .22 * a * a), ax = p.ax || 0; return { y: -S.slab / 2 - .5 * g * .8 * a * a, rx: Math.cos(ax) * tip, rz: Math.sin(ax) * tip }; };
  const quatXZ = (rx, rz) => { const h = Math.hypot(rx, rz); if (h < 1e-6) return [0, 0, 0, 1]; const s = Math.sin(h / 2) / h; return [rx * s, 0, rz * s, Math.cos(h / 2)]; };
  N.quatXZ = quatXZ;

  N.blank = () => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, jump: 0, act: 0, run: 0, prop: 0 });

  // ---------- the world ----------
  class Sim {
    // L: N.layout(...). old: { blocks, shots } from a snapshot, to carry a round on.
    constructor(R, map, L, old) {
      this.R = R; this.key = map; this.L = L; this.K = Object.assign({}, N.WORLDS[map]); this.t = 0;
      this.world = new R.World({ x: 0, y: -this.K.g, z: 0 });
      this.world.timestep = DT;
      this.world.numSolverIterations = 6;
      this.queue = new R.EventQueue(true);
      this.blocks = new Map(); this.shots = new Map(); this.men = new Map(); this.owner = new Map(); this.plots = [];
      this.events = []; this.nextShot = 0; this.rope = null;
      this.base = N.baseBlocks(L); this.nextBlock = this.base.length;
      for (const p of L.plots) {
        const body = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(p.x, -S.slab / 2, p.z));
        const col = this.world.createCollider(R.ColliderDesc.cuboid(S.P / 2 - .01, S.slab / 2, S.P / 2 - .01).setFriction(.9), body);
        const q = { i: p.i, body, col, st: 0, t0: 0, ax: 0 };
        this.plots.push(q); this.owner.set(col.handle, { plot: q });
      }
      const I = S.isle; this.world.createCollider(R.ColliderDesc.cuboid(I.r, 1, I.r).setTranslation(I.x, I.y - 1, I.z).setFriction(.8));
      const list = old && Array.isArray(old.blocks) ? old.blocks : this.base;
      for (const k of list) this.addBlock(k[1], k.slice(2, 5), k.slice(5, 9), k[0]);
      for (const k of old && old.shots || []) { const p = this.addShot(k[1], k.slice(2, 5), k.slice(9, 12), k.slice(5, 9), k[0]); p.t = 3; }
    }
    free() { if (this.world) { this.queue.free(); this.world.free(); this.world = null; } }
    cue(kind, p, v) { this.events.push({ t: 'cue', k: N.CUES.indexOf(kind), x: p[0], y: p[1], z: p[2], v: clamp(v, 0, 1) }); }

    addBlock(st, p, q, id, vel) {
      const R = this.R, e = N.ext(st), kd = KIND[st >> 2 & 7] || KIND[0];
      if (id === undefined) id = this.nextBlock;
      this.nextBlock = Math.max(this.nextBlock, id + 1);
      const d = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }).setLinearDamping(.05).setAngularDamping(.3);
      if (vel) d.setLinvel(vel[0], vel[1], vel[2]);
      const body = this.world.createRigidBody(d);
      const col = this.world.createCollider(R.ColliderDesc.cuboid(e[0], e[1], e[2]).setMass(st & HALF ? kd[3] / 2 : kd[3]).setFriction(this.K.slip).setRestitution(.02), body);
      const k = { id, st, body, col, load: 0, hurt: -9, v: 0, say: 0, plot: st >> 5 & 15 };
      this.blocks.set(id, k); this.owner.set(col.handle, { block: k });
      return k;
    }
    dropBlock(k) { for (const m of this.men.values()) if (m.on === k) m.on = null; this.owner.delete(k.col.handle); this.world.removeRigidBody(k.body); this.blocks.delete(k.id); }
    xf(k) { const t = k.body.translation(), q = k.body.rotation(); return [k.id, k.st, t.x, t.y, t.z, q.x, q.y, q.z, q.w]; }
    list() { return [...this.blocks.values()].map(k => this.xf(k)); }
    // A cracked block snaps into two halves, each free to fall.
    snap(k) {
      if (k.st & HALF || !this.blocks.has(k.id)) return;
      const a = this.xf(k), q = a.slice(5), v = k.body.linvel(), w = k.body.angvel(), L = KIND[k.st >> 2 & 7][0];
      this.dropBlock(k);
      for (const sd of [-1, 1]) {
        const o = rot(q, [sd * L / 2, 0, 0]), n = this.addBlock((k.st | HALF) & ~1, [a[2] + o[0], a[3] + o[1], a[4] + o[2]], q, undefined, [v.x, v.y - .5, v.z]);
        const lean = rot(q, [0, 0, -sd * .7]);
        n.body.setAngvel({ x: w.x + lean[0], y: w.y + lean[1], z: w.z + lean[2] }, true);
      }
      this.cue('break', a.slice(2, 5), 1); this.events.push({ t: 'snap', x: a[2], y: a[3], z: a[4] });
    }
    harm(k) {
      if (!k || this.t - k.hurt < .3) return;
      k.hurt = this.t;
      if (k.st & HALF) return;
      if (k.st & 1) this.snap(k);
      else { k.st |= 1; const p = k.body.translation(); this.cue('crack', [p.x, p.y, p.z], 1); }
    }
    kick(k, v) { const m = k.body.mass(); k.body.applyImpulse({ x: v[0] * m, y: v[1] * m, z: v[2] * m }, true); }

    addShot(type, p, v, q, id, scale) {
      const R = this.R, d = N.PROPS[type];
      if (id === undefined) { id = this.nextShot; this.nextShot = (this.nextShot + 1) & 255; } else this.nextShot = (id + 1) & 255;
      if (this.shots.has(id)) this.dropShot(this.shots.get(id));
      while (this.shots.size >= S.maxProps) this.dropShot([...this.shots.values()].filter(s => !s.keep).sort((a, c) => c.t - a.t)[0] || [...this.shots.values()][0]);
      const bd = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setLinvel(v[0], v[1], v[2]).setCcdEnabled(true).setAngularDamping(.2);
      if (q) bd.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      const body = this.world.createRigidBody(bd), shot = { id, type, body, t: 0, v: 0, cols: [] };
      const vol = k => k[0] === 'b' ? 8 * k[1] * k[2] * k[3] : k[0] === 's' ? 4.19 * k[1] ** 3 : 6.28 * k[1] * k[2] ** 2, all = d.parts.reduce((n, k) => n + vol(k), 0), mass = d.m * (scale || 1);
      for (const k of d.parts) {
        const o = k[0] === 's' ? 2 : k[0] === 'b' ? 4 : 3;
        const cd = k[0] === 'b' ? R.ColliderDesc.cuboid(k[1], k[2], k[3]) : k[0] === 's' ? R.ColliderDesc.ball(k[1]) : R.ColliderDesc.cylinder(k[1], k[2]);
        if (k[6] === 'x') cd.setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }); else if (k[6] === 'z') cd.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
        cd.setTranslation(k[o], k[o + 1], k[o + 2]).setMass(mass * vol(k) / all).setFriction(.5).setRestitution(d.bounce || .08).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(1200);
        const col = this.world.createCollider(cd, body);
        shot.cols.push(col.handle); this.owner.set(col.handle, { shot });
      }
      this.shots.set(id, shot);
      return shot;
    }
    dropShot(s) { if (!s) return; for (const h of s.cols) this.owner.delete(h); this.world.removeRigidBody(s.body); this.shots.delete(s.id); }
    shotList() { return [...this.shots.values()].map(s => { const t = s.body.translation(), q = s.body.rotation(), v = s.body.linvel(); return [s.id, s.type, t.x, t.y, t.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z]; }); }

    toIsland(m, i) { const a = i * 2.4, r = 1.2 + i % 4 * .9, I = S.isle; m.isle = true; this.place(m, [I.x + Math.cos(a) * r, I.y + .05, I.z + Math.sin(a) * r], Math.atan2(I.x, I.z - 1)); }
    // Which plot somebody stands over, or -1 once it has dropped away.
    plotUnder(p) { const i = N.plotAt(this.L, p[0], p[2]); return i >= 0 && this.plots[i].st < 2 ? i : -1; }
    // Is there a roof over this spot? (a ray up meets a block within 4 m)
    roofed(m, p) { return !!this.world.castRay(new this.R.Ray({ x: p[0], y: p[1] + 1.8, z: p[2] }, { x: 0, y: 1, z: 0 }), 4, true, undefined, undefined, undefined, m && m.body); }
    // Knock somebody: add to their speed and loosen their footing. by: who did it, for the knockout.
    push(m, v, hit, by) {
      if (!m || m.isle || m.out || m.safe) return;
      const u = m.body.linvel(); m.body.setLinvel({ x: u.x + v[0], y: Math.max(u.y, 0) + v[1], z: u.z + v[2] }, true);
      m.hit = Math.max(m.hit, hit); m.ground = Math.max(m.ground, .08);
      if (by && by !== m.id) { m.by = by; m.byT = this.t; }
    }
    // A shove from m along yaw: people in front fly, logs in front shift.
    shove(m, yaw, k) {
      const C = S.shove, d = [-Math.sin(yaw), 0, -Math.cos(yaw)], p = this.feet(m); let n = 0;
      k = k || 1;
      for (const o of this.men.values()) {
        if (o === m || o.isle || o.out) continue;
        const q = this.feet(o), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach * Math.sqrt(k) || Math.abs(dy) > 1.6 || L > .2 && (dx * d[0] + dz * d[2]) / L < C.cos) continue;
        this.push(o, [d[0] * C.v * k, C.up * Math.min(1.6, k), d[2] * C.v * k], .45, m.id); n++;
      }
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - p[0], dz = t.z - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach + .8 || t.y < p[1] - .3 || t.y > p[1] + 2.2 || L > .3 && (dx * d[0] + dz * d[2]) / L < C.cos) continue;
        b.body.applyImpulse({ x: d[0] * C.block * k, y: 30, z: d[2] * C.block * k }, true); n++;
      }
      this.cue('shove', [p[0], p[1] + 1, p[2]], n ? 1 : .5);
      return n;
    }
    // A leaf blower held by m: a steady wind in a cone.
    blow(m, yaw) {
      const C = S.blow, d = [-Math.sin(yaw), 0, -Math.cos(yaw)], p = this.feet(m);
      for (const o of this.men.values()) {
        if (o === m || o.isle || o.out || o.safe) continue;
        const q = this.feet(o), dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach || Math.abs(q[1] - p[1]) > 2.5 || L > .2 && (dx * d[0] + dz * d[2]) / L < C.cos) continue;
        const a = (C.a * (1 - L / C.reach) + 9) * DT, u = o.body.linvel();
        o.body.setLinvel({ x: u.x + d[0] * a, y: u.y + .08, z: u.z + d[2] * a }, true); o.hit = Math.max(o.hit, .14);
        o.by = m.id; o.byT = this.t;
      }
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - p[0], dz = t.z - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach - 2 || L < .2 || (dx * d[0] + dz * d[2]) / L < C.cos || Math.abs(t.y - p[1] - 1) > 2) continue;
        b.body.applyImpulse({ x: d[0] * 260 * DT, y: 0, z: d[2] * 260 * DT }, true);
      }
    }
    // An explosion or a shockwave at p. power is the speed it gives somebody standing right there.
    blast(p, r, power, by, skip, wreck) {
      for (const m of this.men.values()) {
        if (m === skip || m.isle || m.out) continue;
        const q = this.feet(m), dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz, q[1] - p[1]);
        if (L > r) continue;
        const k = power * (1 - L / r * .7) / Math.max(.3, Math.hypot(dx, dz));
        this.push(m, [dx * k, power * .45 * (1 - L / r), dz * k], .6, by);
      }
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - p[0], dy = t.y - p[1], dz = t.z - p[2], L = Math.hypot(dx, dy, dz);
        if (L > r) continue;
        const k = power * .45 * (1 - L / r) / Math.max(.3, L);
        this.kick(b, [dx * k, Math.abs(dy) * k + power * .2 * (1 - L / r), dz * k]);
        if (wreck && L < wreck) this.harm(b);
      }
      for (const s of this.shots.values()) { const t = s.body.translation(), dx = t.x - p[0], dz = t.z - p[2], L = Math.hypot(dx, t.y - p[1], dz); if (L < r && !s.keep) { const k = power * .5 * (1 - L / r) / Math.max(.3, L), mm = s.body.mass(); s.body.applyImpulse({ x: dx * k * mm, y: power * .3 * mm, z: dz * k * mm }, true); } }
    }
    // A twister at (x, z): lifts, spins and flings whatever is inside r.
    twist(x, z, r) {
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - x, dz = t.z - z, L = Math.hypot(dx, dz);
        if (L > r || t.y > 26) continue;
        const k = 1 - L / r, up = t.y < 13 ? 26 * k + 4 : -4, sw = 20 * k + 6, inn = t.y < 10 ? 9 * k : -14;
        const ux = dx / Math.max(.4, L), uz = dz / Math.max(.4, L);
        this.kick(b, [(-uz * sw - ux * inn) * DT, up * DT, (ux * sw - uz * inn) * DT]);
        if (k > .45 && this.t - b.hurt > 1.5 && Math.random() < .01) this.harm(b);
      }
      for (const m of this.men.values()) {
        if (m.isle || m.out || m.safe) continue;
        const q = this.feet(m), dx = q[0] - x, dz = q[2] - z, L = Math.hypot(dx, dz);
        if (L > r || q[1] > 20) continue;
        const k = 1 - L / r, u = m.body.linvel(), ux = dx / Math.max(.4, L), uz = dz / Math.max(.4, L);
        const sw = (18 * k + 5) * DT, up = (q[1] < 7 ? 24 * k + 2 : -6) * DT, inn = (q[1] < 6 ? 7 * k : -16) * DT;
        m.body.setLinvel({ x: u.x - uz * sw - ux * inn, y: u.y + up, z: u.z + ux * sw - uz * inn }, true); m.hit = Math.max(m.hit, .25);
      }
      for (const s of this.shots.values()) { if (s.keep) continue; const t = s.body.translation(), dx = t.x - x, dz = t.z - z, L = Math.hypot(dx, dz); if (L < r && t.y < 20) { const mm = s.body.mass(), k = 1 - L / r; s.body.applyImpulse({ x: -dz / Math.max(.4, L) * 18 * k * mm * DT, y: 24 * k * mm * DT, z: dx / Math.max(.4, L) * 18 * k * mm * DT }, true); } }
    }
    // Two people on one rope.
    tie(a, b, len) { this.untie(); const R = this.R; this.rope = { joint: this.world.createImpulseJoint(R.JointData.rope(len, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), a.body, b.body, true), a, b }; }
    untie() { if (this.rope) { if (this.world.getImpulseJoint(this.rope.joint.handle)) this.world.removeImpulseJoint(this.rope.joint, true); this.rope = null; } }
    // Starts a plot on its way down.
    drop(i, ax) { const p = this.plots[i]; if (!p || p.st >= 2) return; p.st = 2; p.t0 = this.t; p.ax = ax === undefined ? Math.random() * 6.28 : ax; p.body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true); for (const k of this.blocks.values()) if (k.plot === i) k.body.wakeUp(); for (const m of this.men.values()) m.body.wakeUp(); this.cue('rumble', [this.L.plots[i].x, 0, this.L.plots[i].z], 1); }
    // Gravity and grip can change for a while (zero-g zoning, sprinklers).
    tune(g, foot) {
      const B = N.WORLDS[this.key], K = this.K;
      K.g = B.g * g; K.jump = B.jump * Math.sqrt(g) * (g < 1 ? 1.15 : 1); K.air = B.air * (g < 1 ? .7 : 1); K.foot = B.foot * foot;
      this.world.gravity = { x: 0, y: -K.g, z: 0 };
    }

    step() {
      this.t += DT;
      for (const m of this.men.values()) this.walk(m);
      for (const p of this.plots) {
        if (p.st < 2) continue;
        const L = this.L.plots[p.i], f = N.fallAt(p, this.t - p.t0, N.WORLDS[this.key].g), q = quatXZ(f.rx, f.rz);
        if (f.y < -90) { if (p.st === 2) { p.st = 3; this.world.removeRigidBody(p.body); this.owner.delete(p.col.handle); } continue; }
        p.body.setNextKinematicTranslation({ x: L.x, y: f.y, z: L.z }); p.body.setNextKinematicRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      }
      for (const k of this.blocks.values()) { const v = k.body.linvel(); k.v = Math.hypot(v.x, v.y, v.z); }
      for (const s of this.shots.values()) { const v = s.body.linvel(); s.v = Math.hypot(v.x, v.y, v.z); }
      this.world.step(this.queue);
      this.queue.drainContactForceEvents(e => {
        const A = this.owner.get(e.collider1()), C = this.owner.get(e.collider2()), s = A && A.shot || C && C.shot;
        if (!s) return;
        const o = A && A.shot ? C : A, push = e.totalForceMagnitude() * DT, p = s.body.translation(), at = [p.x, p.y, p.z], d = N.PROPS[s.type];
        if (o && o.man) {
          if (push < 120 || o.man.hit > .3 || o.man.safe) return;
          o.man.hit = clamp(push / 1000, .35, .8); o.man.ground = .05;
          if (s.by) { o.man.by = s.by; o.man.byT = this.t; }
          this.cue('bonk', this.feet(o.man), clamp(push / 1200, .4, 1)); this.events.push({ t: 'hit', who: o.man.id });
        } else if (s.v > 5) {
          if (o && o.block && push > 1800) this.harm(o.block);
          if (this.t - (s.said || -9) > .12) { s.said = this.t; this.cue(d.id === 'duck' ? 'quack' : ['bowl', 'dumpster', 'car', 'train', 'fridge', 'bin'].includes(d.id) ? 'metal' : 'wood', at, clamp(push / 12000, .35, 1)); }
        }
      });
      let falling = 0;
      for (const k of [...this.blocks.values()]) {
        const p = k.body.translation(), v = k.body.linvel(), now = Math.hypot(v.x, v.y, v.z);
        if (now > 2.5) falling++;
        if (k.v - now > 2.4 && this.t - k.say > .3) { k.say = this.t; this.cue('wood', [p.x, p.y, p.z], clamp((k.v - now) / 9, .25, 1)); }
        if (k.load > 2.2) { this.snap(k); continue; }
        if (p.y < S.killY - 12 || Math.hypot(p.x, p.z) > 120 || p.y > 80) this.dropBlock(k);
      }
      if (falling > 8 && this.t - (this.rumbled || -9) > 2.5) { this.rumbled = this.t; this.cue('rumble', [0, 2, 0], clamp(falling / 30, .4, 1)); }
      for (const s of [...this.shots.values()]) { s.t += DT; const p = s.body.translation(); if (!s.keep && s.t > S.propLife || p.y < S.killY - 8 || Math.hypot(p.x, p.z) > 130) this.dropShot(s); }
      let n = 0;
      for (const m of this.men.values()) {
        n++;
        const p = this.feet(m);
        if (m.isle) { if (p[1] < S.isle.y - 6) this.toIsland(m, n); continue; }
        if (m.out) continue;
        if (p[1] < S.killY) { m.out = true; this.events.push({ t: 'fall', who: m.id, p }); }
      }
    }
  }
  // Walking, standing and landing are Chaos Jenga's, unchanged.
  for (const k of ['walk', 'probe', 'feet', 'place', 'addMan', 'dropMan']) Sim.prototype[k] = J.Sim.prototype[k];
  N.Sim = Sim;
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
