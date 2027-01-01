// Missile Mania bunkers: every bunker is a structure of Rapier blocks, built the way Worst Neighbours Ever builds its
// houses. Concrete walls laid in courses that interlock at the corners, two firing slits, a roof of slabs resting
// on the walls, a turret mount on the roof and, inside, the command core. Blocks crack, then snap in two or shatter,
// and go to sleep when they are still. Every page rebuilds the starting structures from the bunkers' slots and
// materials; the wire carries only a mask of the blocks still there and the ones that moved (X.packFort), in the
// same 16-byte format as the houses. No three.js or DOM, so the host, the server worker and the tests share it.
(function (root) {
  'use strict';
  const LM = root.LM, X = LM.Missile, clamp = X.clamp, hyp = Math.hypot, DT = X.DT;

  // ---------- what bunkers are made of ----------
  // Stage 3 sells stronger walls: a bunker's material sets the hit points and weight of every block in it.
  // hp and dens multiply the numbers in X.FORT. color is what the pages draw it in.
  X.MATS = [
    { key: 'concrete', name: 'Concrete', hp: 1, dens: 1, color: 0x9d9e96 },
    { key: 'reinforced', name: 'Reinforced concrete', hp: 1.8, dens: 1.15, color: 0x8b9196 },
    { key: 'steel', name: 'Steel-faced concrete', hp: 2.7, dens: 1.45, color: 0x6c7782 },
  ];
  // The tunables. Damage is in block hit points; push is the speed a block right at the blast is given.
  X.FORT = {
    coreHp: 360,                              // the command core; a bunker is out when it is gone
    density: 250,                             // kg a cubic metre (before the material)
    hp: [100, 110, 70, 240, 150, 170],             // a whole block of each kind; half blocks have half
    crack: .6,                                // cracked below this share of its hit points
    shatter: .5,                              // overkill past this share of its hit points shatters a whole block
    he: { r: 2.2, rPer: .1, dmg: 4.4, push: 4, pushPer: .2 },   // high explosive: radius r + rPer × blast, and so on
    small: { r: 1.5, rPer: .1, dmg: 3, push: 2.5, pushPer: .1 }, // what other warheads (and a bare hull) do round them
    kin: { dmg: .3, imp: 25 },                // a direct hit: missile mass × speed × dmg more on the block it hits, × imp N·s
    jet: { len: 3, lenPer: 1 / 8, dmg: 5, r: .35, core: 1, loss: .15 },   // shaped charge: a narrow jet along the flight
    chip: { r: 2, dmg: 55, push: 3, ring: [2.5, 7] },                  // one cluster bomblet
    crushAt: 900, crush: .002, crushMost: 20,    // a block hitting the core: N·s above crushAt, × crush in core damage, at most crushMost
    land: 7, landDmg: 12,                     // a block that stops faster than land m/s takes landDmg a m/s more
    reach: 24,                                // blocks further than this from their bunker are gone
    rubble: 150,                              // past this many broken or moved blocks, the oldest still rubble outside the walls crumbles away
    moved: .8,                                // a block this far from where it was built no longer counts as wall
  };
  // Block kinds: half sizes. A block's state packs flags, kind, material and the bunker's slot:
  //   bit 0 cracked, bit 1 half a block, bits 2-5 kind, bits 6-7 material, bits 8-10 slot
  const BK = X.BK = [
    [1.5, .7, .5],     // 0 wall block, 3 m
    [1.75, .7, .5],    // 1 wall block, 3.5 m
    [.6, .7, .5],      // 2 beside a firing slit
    [6, .3, 1.5],      // 3 roof slab
    [1.2, .6, 1.2],    // 4 turret mount, and the towers
    [1.6, .25, 1.2],   // 5 armour plate
  ];
  const HALF = X.HALF = 2, MOUNT = X.MOUNT_KIND = 4, SLAB = 3;
  X.bkind = st => st >> 2 & 15;
  X.bmat = st => st >> 6 & 3;
  X.bslot = st => st >> 8 & 7;
  X.bst = (kind, mat, slot) => kind << 2 | mat << 6 | slot << 8;
  X.bext = st => { const k = BK[st >> 2 & 15] || BK[0]; return [(st & HALF ? k[0] / 2 : k[0]) - .01, k[1], k[2] - .01]; };
  X.bhp = st => (X.FORT.hp[st >> 2 & 15] || 100) * (X.MATS[st >> 6 & 3] || X.MATS[0]).hp * (st & HALF ? .5 : 1);
  const validSt = st => Number.isInteger(st) && BK[st >> 2 & 15] && X.MATS[st >> 6 & 3];
  // How much of a design's blast is high explosive and how much EMP (the rest is small stuff)
  X.warheads = d => d.wh || (d.wh = d.blocks.reduce((o, b) => { const K = X.BLOCKS[b.k]; if (K.key === 'he') o.he += K.blast; if (K.key === 'emp') o.emp += K.blast; return o; }, { he: 0, emp: 0 }));
  const CORE = X.CORE = { half: .8, y: .8 };   // the core: a cube on the floor in the middle

  // ---------- the layout ----------
  // In the bunker's own frame: y up from the pad, -z towards the middle of the bay (where the turret first looks).
  // [kind, x, y, z, turned, side]; turned blocks run along z. side: 0 front, 1 back, 2 left, 3 right, 4 roof, 5 mount.
  // Three courses of wall 1.4 m high, the corners overlapping a different way each course; the middle course
  // leaves a slit in the front and back walls. The roof slabs span the side walls, and the mount sits on them.
  const A = 5.5, H = 1.4, TOP = 3 * H;
  X.plan = (() => {
    const out = [];
    for (let l = 0; l < 3; l++) {
      const y = (l + .5) * H, even = !(l % 2), long = [[0, -4.5], [0, -1.5], [0, 1.5], [0, 4.5]], short = [[1, -3.25], [0, 0], [1, 3.25]];
      for (const s of [-1, 1]) {
        for (const [k, c] of even ? long : short) {
          if (l === 1 && !c) { for (const e of [-1, 1]) out.push([2, e * .9, y, s * A, 0, s < 0 ? 0 : 1]); continue; }   // a firing slit, .6 m wide
          out.push([k, c, y, s * A, 0, s < 0 ? 0 : 1]);
        }
        for (const [k, c] of even ? short : long) out.push([k, s * A, y, c, 1, s < 0 ? 2 : 3]);
      }
    }
    for (const z of [-4.5, -1.5, 1.5, 4.5]) out.push([SLAB, 0, TOP + .3, z, 0, 4]);
    out.push([MOUNT, 0, TOP + .6 + .6, 0, 0, 5]);
    return out;
  })();
  // ---------- what players add ----------
  // The first NB blocks of X.plan are the bunker everyone starts with. After them come the blocks of every piece that
  // can be added (X.SITES, Game.raise): each has its place in the plan, and so its id, whether it was built or not,
  // so a built piece is one more bit in the mask on the wire and nothing else. blocks: places in X.plan.
  const NB = X.NB = X.plan.length, OUT = 8.6;
  X.SITES = (() => {
    const out = [], site = (key, name, kind, blocks, at, size) => out.push({ key, name, kind, at, size, blocks: blocks.map(b => X.plan.push(b) - 1) });
    // blast walls: two to a side, standing clear of the bunker, as high as its own walls
    for (const [k, name, ax, sg] of [['f', 'Front', 0, -1], ['b', 'Back', 0, 1], ['l', 'Left', 1, -1], ['r', 'Right', 1, 1]]) for (const h of [-1, 1]) {
      const list = []; for (let l = 0; l < 3; l++) for (const c of [1.5, 4.5]) list.push(ax ? [0, sg * OUT, (l + .5) * H, h * c, 1, 6] : [0, h * c, (l + .5) * H, sg * OUT, 0, 6]);
      site(k + (h < 0 ? 0 : 1), name + ' blast wall', 'wall', list, ax ? [sg * OUT, 2.1, h * 3] : [h * 3, 2.1, sg * OUT], ax ? [1.2, 4.3, 6] : [6, 4.3, 1.2]);
    }
    // towers on the corners: tall enough to catch what comes in low over the walls
    for (const x of [-1, 1]) for (const z of [-1, 1]) site('t' + (x < 0 ? 0 : 1) + (z < 0 ? 0 : 1), 'Corner tower', 'tower', [0, 1, 2, 3, 4, 5].map(l => [MOUNT, x * OUT, l * 1.2 + .6, z * OUT, 0, 6]), [x * OUT, 3.6, z * OUT], [2.5, 7.3, 2.5]);
    // plates over the roof, clear of everything that stands on it
    const R = TOP + .6 + .25;
    site('p0', 'Front roof plates', 'plate', [[5, 0, R, -4.5, 0, 6], [5, 4, R, -4.5, 0, 6], [5, -4, R, -1.5, 0, 6]], [0, R, -3.4], [11.4, .8, 4.6]);
    site('p1', 'Back roof plates', 'plate', [[5, 0, R, 4.5, 0, 6], [5, -4, R, 4.5, 0, 6], [5, 4, R, 1.5, 0, 6]], [0, R, 3.4], [11.4, .8, 4.6]);
    site('d0', 'Decoy bunker', 'decoy', [], [-15, 2.2, 2], [7.2, 4.4, 7.2]); site('d1', 'Decoy bunker', 'decoy', [], [15, 2.2, 2], [7.2, 4.4, 7.2]);
    // the bunker itself, side by side: nothing to add, only to put back
    const own = n => X.plan.map((b, j) => j < NB && b[5] === n ? j : -1).filter(j => j >= 0);
    for (const [k, name, n, at, size] of [['h0', 'Front wall', 0, [0, 2.1, -5.5], [10, 4.2, 1.4]], ['h1', 'Back wall', 1, [0, 2.1, 5.5], [10, 4.2, 1.4]], ['h2', 'Left wall', 2, [-5.5, 2.1, 0], [1.4, 4.2, 10]], ['h3', 'Right wall', 3, [5.5, 2.1, 0], [1.4, 4.2, 10]], ['h4', 'Roof', 4, [0, 4.5, 0], [12, .8, 12]]])
      out.push({ key: k, name, kind: 'own', at, size, blocks: own(n).concat(n === 4 ? [NB - 1] : []) });
    return out;
  })();
  X.BUNKER.tall = TOP + .6; X.BUNKER.mount = TOP + .6 + 1.2;
  // Where a bunker's frame is: its pad, turned to face the middle of the bay
  X.frame = slot => { const [x, y, z] = X.bunkerAt(slot); return { x, y, z, a: Math.atan2(x, z) }; };
  const yawQ = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
  X.toWorld = (f, lx, ly, lz) => { const c = Math.cos(f.a), s = Math.sin(f.a); return [f.x + lx * c + lz * s, f.y + ly, f.z - lx * s + lz * c]; };
  X.toLocal = (f, x, y, z) => { const c = Math.cos(f.a), s = Math.sin(f.a), dx = x - f.x, dz = z - f.z; return [dx * c - dz * s, y - f.y, dx * s + dz * c]; };
  // plans: [[slot, material], ...] for the round's bunkers, in slot order. The same on every page.
  X.plans = list => list.map(p => [p[0] | 0, clamp(p[1] | 0, 0, X.MATS.length - 1)]).sort((a, b) => a[0] - b[0]);
  // Every block a fresh round starts with: [id, state, x, y, z, qx, qy, qz, qw]
  X.baseBlocks = function (plans) {
    const out = [];
    for (const [slot, mat] of plans) {
      const f = X.frame(slot);
      for (const [k, lx, ly, lz, t] of X.plan) out.push([out.length, X.bst(k, mat, slot), ...X.toWorld(f, lx, ly, lz), ...yawQ(f.a + (t ? Math.PI / 2 : 0))]);
    }
    return out;
  };
  // The id of a bunker's base block number j (its place in X.plan), of its turret mount, and which side every base
  // block is on
  X.isCore = id => id % X.plan.length < NB;   // part of the bunker everyone starts with
  X.seatId = (plans, slot, j) => { const i = plans.findIndex(p => p[0] === slot); return i < 0 ? -1 : i * X.plan.length + j; };
  X.mountId = (plans, slot) => X.seatId(plans, slot, NB - 1);
  X.sideOf = id => X.plan[id % X.plan.length][5];
  X.coreAt = slot => { const f = X.frame(slot); return { p: [f.x, f.y + CORE.y, f.z], q: yawQ(f.a), slot }; };

  // ---------- where the upgrades stand ----------
  // Each gun, mast and launcher stands on one block of the bunker: j is that block's place in X.plan and at the spot
  // on it, in the block's own frame. It works only while that block stands where it was built (Fort.seatOk), so it
  // can be shot off the roof. pivot is where its gun turns or its mast tops out, in the bunker's frame. The flak
  // cannon has the turret mount in the middle of the roof; the others stand on the corners of the roof slabs. The
  // repair crew works inside and the decoy stands on the ground beside the bunker, so neither has a seat.
  const slabAt = z => X.plan.findIndex(b => b[0] === SLAB && b[3] === z), ROOF = TOP + .6;
  X.SEATS = {
    flak: { j: NB - 1, at: [0, .6, 0], pivot: [0, 7, 0] },
    auto: { j: slabAt(-4.5), at: [-3.9, .3, 0], pivot: [-3.9, ROOF + 1.3, -4.5] },
    jammer: { j: slabAt(-1.5), at: [3.9, .3, 0], pivot: [3.9, ROOF + 3.4, -1.5] },
    radar: { j: slabAt(1.5), at: [-3.9, .3, 0], pivot: [-3.9, ROOF + 3, 1.5] },
    seeker: { j: slabAt(4.5), at: [3.9, .3, 0], pivot: [3.9, ROOF + 1, 4.5] },
  };
  // Where an upgrade's gun or mast is in the world, while it stands where it was built
  X.devAt = (slot, key) => X.toWorld(X.frame(slot), ...X.SEATS[key].pivot);
  // The decoy: a box the size of a bunker's walls, side (-1 or 1) of the bunker, on the ground. { c, q, half }
  X.decoyAt = (slot, side) => {
    const f = X.frame(slot), D = X.W.decoy, e = D.half, at = X.toWorld(f, side * D.off, 0, 2);
    let g = 1e9; for (const [dx, dz] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = X.toWorld(f, side * D.off + dx * e[0], 0, 2 + dz * e[2]); g = Math.min(g, X.ground(w[0], w[2])); }
    return { c: [at[0], g + e[1] - .05, at[2]], q: yawQ(f.a), half: e };
  };

  // ---------- geometry ----------
  const rot = X.qrot, unrot = (q, v) => rot([-q[0], -q[1], -q[2], q[3]], v);
  // Where a ray first meets a box (centre c, turn q, half sizes e grown by pad), or -1
  function rayBox(c, q, e, o, d, max, pad) {
    const p = unrot(q, [o[0] - c[0], o[1] - c[1], o[2] - c[2]]), v = unrot(q, d);
    let near = 0, far = max;
    for (let i = 0; i < 3; i++) {
      const h = e[i] + (pad || 0);
      if (Math.abs(v[i]) < 1e-9) { if (Math.abs(p[i]) > h) return -1; continue; }
      let a = (-h - p[i]) / v[i], b = (h - p[i]) / v[i];
      if (a > b) { const t = a; a = b; b = t; }
      if (a > near) near = a; if (b < far) far = b;
      if (near > far) return -1;
    }
    return near;
  }
  // How far a point is from a box (0 inside)
  function boxDist(c, q, e, x, y, z) {
    const p = unrot(q, [x - c[0], y - c[1], z - c[2]]);
    return hyp(Math.max(0, Math.abs(p[0]) - e[0]), Math.max(0, Math.abs(p[1]) - e[1]), Math.max(0, Math.abs(p[2]) - e[2]));
  }
  // Do two boxes overlap (a little shrunk, so blocks resting on each other don't)? Any of 27 points spread through
  // either one inside the other, which is close enough for blocks of these sizes.
  function overlap(c1, q1, e1, c2, q2, e2) {
    const inside = (c, q, e, p) => { const v = unrot(q, [p[0] - c[0], p[1] - c[1], p[2] - c[2]]); return Math.abs(v[0]) < e[0] - .05 && Math.abs(v[1]) < e[1] - .05 && Math.abs(v[2]) < e[2] - .05; };
    const pts = (c, q, e) => { const out = []; for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) for (const sz of [-1, 0, 1]) { const w = rot(q, [sx * e[0] * .9, sy * e[1] * .9, sz * e[2] * .9]); out.push([c[0] + w[0], c[1] + w[1], c[2] + w[2]]); } return out; };
    return pts(c2, q2, e2).some(p => inside(c1, q1, e1, p)) || pts(c1, q1, e1).some(p => inside(c2, q2, e2, p));
  }
  X.rayBox = rayBox; X.boxDist = boxDist; X.overlap = overlap;

  // ---------- the wire ----------
  // Blocks are 16 bytes: id, state, position in cm and a turn, as Worst Neighbours Ever sends its houses.
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const raw = t => { try { const s = atob(typeof t === 'string' ? t : ''), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; } catch (e) { return new Uint8Array(0); } };
  const btoa = root.btoa || (s => Buffer.from(s, 'binary').toString('base64')), atob = root.atob || (s => Buffer.from(s, 'base64').toString('binary'));
  const cm = v => clamp(Math.round(v * 50), -32767, 32767);   // to 2 cm, out to 655 m
  function putXf(dv, o, k) {
    for (let j = 0; j < 3; j++) dv.setInt16(o + j * 2, cm(k[2 + j]));
    const sg = k[8] < 0 ? -1 : 1;
    for (let j = 0; j < 3; j++) dv.setInt16(o + 6 + j * 2, Math.round(clamp(k[5 + j] * sg, -1, 1) * 32767));
  }
  function getXf(dv, o, out) {
    for (let j = 0; j < 3; j++) out.push(dv.getInt16(o + j * 2) / 50);
    const q = [0, 1, 2].map(j => dv.getInt16(o + 6 + j * 2) / 32767);
    out.push(...q, Math.sqrt(Math.max(0, 1 - q[0] * q[0] - q[1] * q[1] - q[2] * q[2])));
    return out;
  }
  const BODY = 16;
  X.packBlocks = list => { const u = new Uint8Array(list.length * BODY), dv = new DataView(u.buffer); list.forEach((k, i) => { dv.setUint16(i * BODY, k[0]); dv.setUint16(i * BODY + 2, k[1]); putXf(dv, i * BODY + 4, k); }); return b64(u); };
  X.unpackBlocks = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + BODY <= u.length; o += BODY) { const st = dv.getUint16(o + 2); if (validSt(st)) out.push(getXf(dv, o + 4, [dv.getUint16(o), st])); } return out; };
  const movedFrom = (o, k) => k[1] !== o[1] || Math.abs(k[2] - o[2]) + Math.abs(k[3] - o[3]) + Math.abs(k[4] - o[4]) > .006 || Math.abs(k[5] * o[5] + k[6] * o[6] + k[7] * o[7] + k[8] * o[8]) < .99998;
  // "mask|moved": which base blocks are still there, then the blocks that are not where they were built
  X.packFort = (base, list) => {
    const have = new Map(list.map(k => [k[0], k])), mask = new Uint8Array(Math.ceil(base.length / 8)), moved = [];
    for (const o of base) { const k = have.get(o[0]); if (!k) continue; mask[o[0] >> 3] |= 1 << (o[0] & 7); if (movedFrom(o, k)) moved.push(k); }
    for (const k of list) if (k[0] >= base.length) moved.push(k);
    return b64(mask) + '|' + X.packBlocks(moved);
  };
  X.unpackFort = (base, t) => {
    if (typeof t !== 'string' || t.indexOf('|') < 0) return base.filter(k => X.isCore(k[0])).map(k => k.slice());
    const [m, rest] = t.split('|'), mask = raw(m), out = new Map();
    for (const o of base) if (mask[o[0] >> 3] >> (o[0] & 7) & 1) out.set(o[0], o.slice());
    for (const k of X.unpackBlocks(rest)) out.set(k[0], k);
    return [...out.values()];
  };
  // A baseline with the blocks that moved since it laid over it. moved: X.packBlocks text.
  X.mergeBlocks = (list, moved) => { if (typeof moved !== 'string' || !moved) return list; const m = new Map(list.map(k => [k[0], k])); for (const k of X.unpackBlocks(moved)) m.set(k[0], k); return [...m.values()]; };

  // ---------- the bunkers as the host simulates them ----------
  // R: Rapier. plans: X.plans(...). list: blocks to start from (a snapshot), or the base blocks.
  class Fort {
    constructor(R, plans, list) {
      const F = X.FORT;
      this.R = R; this.plans = plans; this.t = 0; this.events = [];
      this.world = new R.World({ x: 0, y: -9.8, z: 0 });
      this.world.timestep = DT; this.world.numSolverIterations = 4;
      this.queue = new R.EventQueue(true);
      this.base = X.baseBlocks(plans); this.nextId = this.base.length;
      this.blocks = new Map(); this.owner = new Map(); this.cores = new Map(); this.slots = plans.map(p => p[0]);
      // every block that has ever stood on each bunker: what can be missing from it, and what the crew puts back
      this.made = new Map(plans.map(([slot]) => [slot, new Set(X.plan.map((b, j) => j).slice(0, NB))]));
      for (const [slot] of plans) {
        // the ground round the pad, for falling blocks, and the core: fixed, and it feels what lands on it
        const f = X.frame(slot), n = 24, S = 2 * F.reach, h = new Float32Array((n + 1) * (n + 1));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) h[i + j * (n + 1)] = X.ground(f.x - S / 2 + j * S / n, f.z - S / 2 + i * S / n);
        this.world.createCollider(R.ColliderDesc.heightfield(n, n, h, { x: S, y: 1, z: S }).setTranslation(f.x, 0, f.z).setFriction(.9));
        const c = X.coreAt(slot), col = this.world.createCollider(R.ColliderDesc.cuboid(CORE.half, CORE.half, CORE.half).setTranslation(...c.p).setRotation({ x: c.q[0], y: c.q[1], z: c.q[2], w: c.q[3] })
          .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(F.crushAt / DT));
        c.col = col; c.f = f; this.cores.set(slot, c); this.owner.set(col.handle, { core: c });
      }
      const baseIds = new Map(this.base.map(k => [k[0], k]));
      for (const k of list || this.base.filter(b => X.isCore(b[0]))) {
        if (!validSt(k[1]) || !this.cores.has(X.bslot(k[1]))) continue;
        const o = baseIds.get(k[0]), still = o && !movedFrom(o, k);
        const b = this.add(k[1], k.slice(2, 5), k.slice(5, 9), k[0]);
        if (k[1] & 1) b.hp = Math.min(b.hp, X.bhp(k[1]) * F.crack * .9);
        b.rest = still;
      }
      // Let the blocks settle and fall asleep the way the physics engine puts them to sleep, a whole group of touching
      // blocks at once (blocks put to sleep one at a time fall through each other once one of them is woken, and the
      // whole bunker comes down), then put those built where they rest back exactly where they were built, so a still
      // bunker is the one every page builds. A few millimetres, half a second at most. Carrying on from a snapshot
      // (a new host), blocks may be in the air: everything starts awake and settles as the match goes on.
      for (const k of this.blocks.values()) k.body.wakeUp();
      for (let i = 0; i < (list ? 0 : 60); i++) { this.world.step(this.queue); let up = false; for (const k of this.blocks.values()) if (!k.body.isSleeping()) { up = true; break; } if (!up) break; }
      this.queue.drainContactForceEvents(() => { });
      for (const k of this.blocks.values()) {
        const P = k.pose;
        if (k.rest) { k.body.setTranslation({ x: P[0], y: P[1], z: P[2] }, false); k.body.setRotation({ x: P[3], y: P[4], z: P[5], w: P[6] }, false); continue; }
        const t = k.body.translation(), r = k.body.rotation(); P[0] = t.x; P[1] = t.y; P[2] = t.z; P[3] = r.x; P[4] = r.y; P[5] = r.z; P[6] = r.w;
      }
    }
    free() { if (this.world) { this.queue.free(); this.world.free(); this.world = null; } }
    add(st, p, q, id, vel) {
      const R = this.R, e = X.bext(st), M = X.MATS[X.bmat(st)] || X.MATS[0];
      if (id === undefined) id = this.nextId;
      this.nextId = Math.max(this.nextId, id + 1);
      const d = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }).setLinearDamping(.1).setAngularDamping(.8);
      if (vel) d.setLinvel(vel[0], vel[1], vel[2]);
      const body = this.world.createRigidBody(d), mass = 8 * e[0] * e[1] * e[2] * X.FORT.density * M.dens;
      const col = this.world.createCollider(R.ColliderDesc.cuboid(e[0], e[1], e[2]).setMass(mass).setFriction(.85).setRestitution(0), body);
      const k = { id, st, body, col, e, mass, hp: X.bhp(st), slot: X.bslot(st), pose: [p[0], p[1], p[2], q[0], q[1], q[2], q[3]], v: 0, hurt: -9, crushT: -9 };
      this.dirty=true;this.blocks.set(id, k); this.owner.set(col.handle, { block: k });
      return k;
    }
    drop(k) { this.dirty=true;this.owner.delete(k.col.handle); this.world.removeRigidBody(k.body); this.blocks.delete(k.id); }
    xf(k) { const p = k.pose; return [k.id, k.st, p[0], p[1], p[2], p[3], p[4], p[5], p[6]]; }
    list() { const out = []; for (const k of this.blocks.values()) out.push(this.xf(k)); return out; }
    c(k) { return [k.pose[0], k.pose[1], k.pose[2]]; }
    q(k) { return [k.pose[3], k.pose[4], k.pose[5], k.pose[6]]; }
    // Wake whatever is near a spot: blocks stacked on one that just went would otherwise sleep in the air
    wake(p, r) { this.dirty=true;for (const k of this.blocks.values()) if (k.woke !== this.t && hyp(k.pose[0] - p[0], k.pose[1] - p[1], k.pose[2] - p[2]) < r) { k.woke = this.t; k.body.wakeUp(); } }
    kick(k, dv) { this.impacted=true;this.dirty=true;k.body.applyImpulse({ x: dv[0] * k.mass, y: dv[1] * k.mass, z: dv[2] * k.mass }, true); }
    // Damage a block: it cracks, then snaps in two, or shatters if hit hard enough (or it is already a half)
    hurt(k, dmg, by) {
      if (!k || dmg <= 0 || !this.blocks.has(k.id)) return 0;
      const F = X.FORT, full = X.bhp(k.st); k.hp -= dmg;
      if (k.hp <= 0) {
        if (k.st & HALF || k.hp <= -full * F.shatter || X.bkind(k.st) === MOUNT) { this.events.push({ t: 'shatter', slot: k.slot, id: k.id, p: this.c(k), st: k.st, by }); this.drop(k); this.wake(this.c(k), 5); return 1; }
        this.snap(k, by); return 1;
      }
      if (k.hp < full * F.crack && !(k.st & 1)) { k.st |= 1; this.events.push({ t: 'crack', slot: k.slot, id: k.id, p: this.c(k), by }); }
      return 0;
    }
    // A broken block snaps into two halves, each free to fall
    snap(k, by) {
      const a = this.c(k), q = this.q(k), v = k.body.linvel(), w = k.body.angvel(), L = k.e[0] + .01;
      this.drop(k);
      for (const sd of [-1, 1]) {
        const o = rot(q, [sd * L / 2, 0, 0]), n = this.add((k.st | HALF) & ~1, [a[0] + o[0], a[1] + o[1], a[2] + o[2]], q, undefined, [v.x, v.y - .5, v.z]);
        const lean = rot(q, [0, 0, -sd * .6]); n.body.setAngvel({ x: w.x + lean[0], y: w.y + lean[1], z: w.z + lean[2] }, true);
        n.hp = X.bhp(n.st) * .8;
      }
      this.events.push({ t: 'snap', slot: k.slot, id: k.id, p: a, by });
      this.wake(a, 6);
    }
    // The blocks a blast reaches, nearest first: [block, distance from its surface]
    near(p, r) {
      const out = [];
      for (const k of this.blocks.values()) {
        const dx = k.pose[0] - p[0], dy = k.pose[1] - p[1], dz = k.pose[2] - p[2];
        if (dx * dx + dy * dy + dz * dz > (r + 6.2) * (r + 6.2)) continue;
        const L = boxDist(this.c(k), this.q(k), k.e, p[0], p[1], p[2]);
        if (L < r) out.push([k, L]);
      }
      return out.sort((a, b) => a[1] - b[1]);
    }
    // A round blast at p: damage dmg and push (m/s) at the middle, falling off to nothing at r. Returns blocks broken.
    blast(p, r, dmg, push, by) {
      let n = 0;
      for (const [k, L] of this.near(p, r)) {
        // heavier walls are pushed less: the push falls off with the material's weight
        const f = 1 - L / r, c = this.c(k), dx = c[0] - p[0], dy = c[1] - p[1], dz = c[2] - p[2], l = hyp(dx, dy, dz) || 1, s = push * f * f / (X.MATS[X.bmat(k.st)] || X.MATS[0]).dens;
        if (s > .05) this.kick(k, [dx / l * s, Math.abs(dy) / l * s + s * .35, dz / l * s]);
        n += this.hurt(k, dmg * Math.pow(f, 1.3), by);
      }
      if (n || r > 2) this.wake(p, r + 4);
      return n;
    }
    // A shaped charge's jet from p along u: every block it passes through, hit hard; the core too, if it gets there.
    // Returns [blocks broken, core slot or -1, walls it went through first]
    jet(p, u, len, dmg, by) {
      const F = X.FORT.jet, hits = [];
      for (const k of this.blocks.values()) {
        const dx = k.pose[0] - p[0], dy = k.pose[1] - p[1], dz = k.pose[2] - p[2];
        if (dx * dx + dy * dy + dz * dz > (len + 6.2) * (len + 6.2)) continue;
        const t = rayBox(this.c(k), this.q(k), k.e, p, u, len, F.r);
        if (t >= 0) hits.push([k, t]);
      }
      let core = -1, through = 0, ct = len;
      for (const c of this.cores.values()) { const t = rayBox(c.p, c.q, [CORE.half, CORE.half, CORE.half], p, u, len, F.r); if (t >= 0 && t < ct) { ct = t; core = c.slot; } }
      hits.sort((a, b) => a[1] - b[1]);
      let n = 0;
      for (const [k, t] of hits) {
        if (t < ct) through++;
        this.kick(k, [u[0] * 2.5, u[1] * 2.5 + .5, u[2] * 2.5]);
        n += this.hurt(k, dmg * (1 - .5 * t / len), by);
      }
      this.wake(p, 6); this.wake([p[0] + u[0] * len, p[1] + u[1] * len, p[2] + u[2] * len], 5);
      return [n, core, through];
    }
    // The first block or core along a ray: { t, p, block } or { t, p, core: slot }. pad grows every box a little.
    ray(o, d, max, pad, skip) {
      let best = null, bt = max;
      for (const k of this.blocks.values()) {
        if (k.slot === skip) continue;
        const dx = k.pose[0] - o[0], dy = k.pose[1] - o[1], dz = k.pose[2] - o[2], reach = bt + 6.2;
        if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
        const t = rayBox(this.c(k), this.q(k), k.e, o, d, bt, pad);
        if (t >= 0 && t < bt) { bt = t; best = { block: k, slot: k.slot }; }
      }
      for (const c of this.cores.values()) { if (c.slot === skip) continue; const t = rayBox(c.p, c.q, [CORE.half, CORE.half, CORE.half], o, d, bt, pad); if (t >= 0 && t < bt) { bt = t; best = { core: c.slot, slot: c.slot }; } }
      if (best) { best.t = bt; best.p = [o[0] + d[0] * bt, o[1] + d[1] * bt, o[2] + d[2] * bt]; }
      return best;
    }
    // A missile's (or a shell's) path this step, from a to b: what it flew into, if anything. skip: a bunker whose
    // blocks it passes through (a gun's own)
    sweep(a, b, pad, skip) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hyp(...d);
      if (L < 1e-6) return null;
      let close = false;
      for (const c of this.cores.values()) if (c.slot !== skip && hyp(c.p[0] - b[0], c.p[2] - b[2]) < X.FORT.reach + L + 2) { close = true; break; }
      return close ? this.ray(a, d.map(v => v / L), L, pad, skip) : null;
    }
    // How much of the core can be seen from p: the share of five rays to it that no block stops (0 to 1)
    exposure(p, slot) {
      const c = this.cores.get(slot); if (!c) return 0;
      const h = CORE.half * .7, pts = [[0, 0, 0], [h, h * .5, 0], [-h, h * .5, 0], [0, h * .5, h], [0, h * .5, -h]];
      let seen = 0;
      for (const o of pts) {
        const w = rot(c.q, o), q = [c.p[0] + w[0], c.p[1] + w[1], c.p[2] + w[2]], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = hyp(...d);
        if (L < 1e-6) { seen++; continue; }
        let hit = false;
        for (const k of this.blocks.values()) {
          if (k.slot !== slot && hyp(k.pose[0] - q[0], k.pose[2] - q[2]) > X.FORT.reach) continue;
          const t = rayBox(this.c(k), this.q(k), k.e, p, d.map(v => v / L), L - .05, -.05);
          if (t >= 0) { hit = true; break; }
        }
        if (!hit) seen++;
      }
      return seen / pts.length;
    }
    coreDist(slot, x, y, z) { const c = this.cores.get(slot); return c ? boxDist(c.p, c.q, [CORE.half, CORE.half, CORE.half], x, y, z) : 1e9; }
    // Is a bunker's base block number j where it was built and upright? An upgrade on a block that fell stops working.
    seatOk(slot, j) {
      const i = this.slots.indexOf(slot), k = i < 0 ? null : this.blocks.get(i * X.plan.length + j); if (!k) return false;
      const o = this.base[k.id], up = rot(this.q(k), [0, 1, 0]);
      return hyp(k.pose[0] - o[2], k.pose[1] - o[3], k.pose[2] - o[4]) < .6 && up[1] > .94;
    }
    mountOk(slot) { return this.seatOk(slot, NB - 1); }
    // Stronger walls bought mid-round: every block of the bunker still there takes the new material and keeps the
    // share of its hit points it had; the base blocks every page builds take it too, so nothing extra goes on the wire
    setMat(slot, mat) {
      const i = this.slots.indexOf(slot), n = X.plan.length, M = X.MATS[mat]; if (i < 0 || !M) return;
      this.plans[i] = [slot, mat];
      const swap = st => st & ~(3 << 6) | mat << 6;
      for (let id = i * n; id < (i + 1) * n; id++) this.base[id][1] = swap(this.base[id][1]);
      for (const k of this.blocks.values()) {
        if (k.slot !== slot) continue;
        const was = X.bhp(k.st); k.st = swap(k.st); k.hp = k.hp / was * X.bhp(k.st);
        const mass = 8 * k.e[0] * k.e[1] * k.e[2] * X.FORT.density * M.dens; k.col.setMass(mass); k.mass = mass;
      }
    }
    // The repair crew puts back the lowest block of a bunker that is missing or out of place, as it was built: the
    // rubble in its way is cleared, and a block still standing in the way means it tries the next one. Never the
    // core. Returns the block's id, or -1 when there is nothing it can fix.
    repair(slot) {
      const miss = this.missing(slot).sort((a, b) => this.base[a][3] - this.base[b][3] || a - b);
      for (const id of miss) if (this.place(id)) return id;
      return -1;
    }
    // Back to exactly where it was built
    home(k) {
      const o = this.base[k.id]; for (let a = 0; a < 7; a++) k.pose[a] = o[2 + a];
      const P = k.pose, z = { x: 0, y: 0, z: 0 }; k.body.setTranslation({ x: P[0], y: P[1], z: P[2] }, false); k.body.setRotation({ x: P[3], y: P[4], z: P[5], w: P[6] }, false); k.body.setLinvel(z, false); k.body.setAngvel(z, false);
    }
    // Put one base block where it belongs, clearing away rubble and pushing what has sagged into its place back up.
    // false: a block still standing is in the way.
    place(id) {
      const o = this.base[id], c = o.slice(2, 5), q = o.slice(5, 9), e = X.bext(o[1]), clear = [], sag = [];
      for (const k of this.blocks.values()) {
        if (k.id === id) { clear.push(k); continue; }
        if (hyp(k.pose[0] - c[0], k.pose[1] - c[1], k.pose[2] - c[2]) > e[0] + k.e[0] + 1) continue;
        if (!overlap(c, q, e, this.c(k), this.q(k), k.e)) continue;
        const b = this.base[k.id], off = b ? hyp(k.pose[0] - b[2], k.pose[1] - b[3], k.pose[2] - b[4]) : 9;
        if (off < .03) return false;
        (off < X.FORT.moved ? sag : clear).push(k);
      }
      for (const k of sag) { this.home(k); k.rest = true; }
      for (const k of clear) { this.events.push({ t: 'gone', slot: k.slot, id: k.id }); this.drop(k); }
      // left awake: it settles and falls asleep with the blocks round it (see the constructor)
      const k = this.add(o[1], c, q, id); k.rest = true; this.wake(c, 3);
      return true;
    }
    // Build a piece (its place in X.SITES), or put back what is missing of it. Returns how many blocks went up.
    raise(slot, n) {
      const i = this.slots.indexOf(slot), S = X.SITES[n], made = this.made.get(slot); if (i < 0 || !S) return 0;
      let up = 0; const at = i * X.plan.length, gone = new Set(this.gone(slot, n));
      for (const j of S.blocks) { if (!gone.has(j)) continue; made.add(j); if (this.place(at + j)) up++; }
      return up;
    }
    // The blocks of a piece that are not standing where they belong
    gone(slot, n) {
      const i = this.slots.indexOf(slot), S = X.SITES[n], at = i * X.plan.length;
      return i < 0 || !S ? [] : S.blocks.filter(j => { const k = this.blocks.get(at + j), o = this.base[at + j]; return !k || hyp(k.pose[0] - o[2], k.pose[1] - o[3], k.pose[2] - o[4]) > X.FORT.moved; });
    }
    // Which of a bunker's base blocks are no longer standing where they were built
    missing(slot) {
      const i = this.slots.indexOf(slot), n = X.plan.length, out = [];
      if (i < 0) return out;
      for (const j of this.made.get(slot)) {
        const id = i * n + j, k = this.blocks.get(id), o = this.base[id];
        if (!k || hyp(k.pose[0] - o[2], k.pose[1] - o[3], k.pose[2] - o[4]) > X.FORT.moved) out.push(id);
      }
      return out;
    }
    // Share of a bunker's blocks still standing, 0 to 1
    integrity(slot) { return 1 - this.missing(slot).length / this.made.get(slot).size; }
    // Where to aim at a bunker from p: the core if it can be seen, else the worst hole on a side that faces p,
    // else the middle of the wall that faces p
    aimAt(slot, p) {
      const c = this.cores.get(slot); if (!c) return null;
      if (this.exposure(p, slot) >= .6) return c.p.slice();
      const f = c.f, lp = X.toLocal(f, p[0], p[1], p[2]), steep = lp[1] - TOP > .2 * hyp(lp[0], lp[2]), sides = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 1, 0]];
      const facing = sides.map((n, i) => (n[0] * lp[0] + n[1] * (lp[1] - TOP) + n[2] * lp[2]) / (hyp(lp[0], lp[1] - TOP, lp[2]) || 1) > (i === 4 ? .55 : .2));
      const holes = [[], [], [], [], []];
      for (const id of this.missing(slot)) { const s = X.sideOf(id); if (s < 5 && facing[s]) holes[s].push(this.base[id]); }
      let best = -1; for (let s = 0; s < 5; s++) if (holes[s].length && (best < 0 || holes[s].length > holes[best].length)) best = s;
      if (best >= 0) { const h = holes[best], m = [0, 0, 0]; for (const o of h) for (let j = 0; j < 3; j++) m[j] += o[2 + j] / h.length; m[1] = Math.max(m[1], f.y + H * 1.6); return m; }
      // coming down from high up: the roof (its slabs fall on the core)
      if (steep) return X.toWorld(f, 0, TOP + .6, 0);
      let face = 0, bd = -2; for (let s = 0; s < 4; s++) { const n = sides[s], d = (n[0] * lp[0] + n[2] * lp[2]) / (hyp(lp[0], lp[2]) || 1); if (d > bd) { bd = d; face = s; } }
      const n = sides[face]; return X.toWorld(f, n[0] * (A + .5), H * 2.2, n[2] * (A + .5));
    }
    step() {
      const F = X.FORT;
      this.t += DT;
      // Only wall debris runs at half rate during a mass collapse. Keep missiles,
      // aim and defence at 60 Hz and account for both ticks in contact impulses.
      const tick=Math.round(this.t/DT);
      if(!this.dirty && !this.awake && tick%30)return;
      const collapse=this.impacted && this.awake>210;
      if(collapse && !this.pending && tick%2){this.pending=true;return;}
      const elapsed=this.pending?DT*2:DT;
      this.pending=false;this.dirty=false;
      this.world.timestep=elapsed;
      this.world.numSolverIterations=collapse?2:4;
      this.awake = 0;
      this.world.step(this.queue);
      this.queue.drainContactForceEvents(e => {
        const a = this.owner.get(e.collider1()), b = this.owner.get(e.collider2()), core = a && a.core || b && b.core, blk = a && a.block || b && b.block;
        if (!core || !blk || this.t - blk.crushT < .25) return;
        const push = e.totalForceMagnitude() * elapsed;
        if (push > F.crushAt) { blk.crushT = this.t; this.events.push({ t: 'crush', slot: core.slot, dmg: Math.min(F.crushMost, (push - F.crushAt) * F.crush), p: this.c(blk) }); }
      });
      for (const k of [...this.blocks.values()]) {
        if (k.body.isSleeping()) { k.v = 0; continue; }
        this.awake++;
        const t = k.body.translation(), r = k.body.rotation(), lv = k.body.linvel(), now = hyp(lv.x, lv.y, lv.z), P = k.pose;
        P[0] = t.x; P[1] = t.y; P[2] = t.z; P[3] = r.x; P[4] = r.y; P[5] = r.z; P[6] = r.w;
        // a hard landing cracks it
        if (k.v - now > F.land && this.t - k.hurt > .3) { k.hurt = this.t; this.hurt(k, (k.v - now - F.land) * F.landDmg, ''); if (!this.blocks.has(k.id)) continue; }
        k.v = now;
        const c = this.cores.get(k.slot);
        if (!c || hyp(t.x - c.p[0], t.z - c.p[2]) > F.reach || t.y < c.p[1] - 12 || t.y < -1.5) { this.events.push({ t: 'gone', slot: k.slot, id: k.id }); this.drop(k); }
      }
      if (!(Math.round(this.t / DT) % 60)) this.tidy();
    }
    // Keep the rubble (and what goes on the wire) in bounds: when too many blocks are broken or out of place, the
    // oldest pieces lying still outside the walls crumble away
    tidy() {
      const F = X.FORT, loose = [];
      for (const k of this.blocks.values()) {
        const o = this.base[k.id];
        if (o && hyp(k.pose[0] - o[2], k.pose[1] - o[3], k.pose[2] - o[4]) < .05) continue;
        loose.push(k);
      }
      if (loose.length <= F.rubble) return;
      const out = loose.filter(k => { const c = this.cores.get(k.slot); return c && k.body.isSleeping() && hyp(k.pose[0] - c.p[0], k.pose[2] - c.p[2]) > X.BUNKER.half + 1; }).sort((a, b) => a.id - b.id);
      for (const k of out.slice(0, loose.length - F.rubble)) { this.events.push({ t: 'gone', slot: k.slot, id: k.id }); this.drop(k); }
    }
  }
  X.Fort = Fort;
})(typeof window !== 'undefined' ? window : globalThis);
