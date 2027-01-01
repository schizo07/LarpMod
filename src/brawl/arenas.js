// Wobble Royale arenas. Each one has two halves: a normal LarpMod map (the scenery that never moves, drawn by
// the shared engine) and the moving, collapsing parts, which live in the physics world on the host.
//
// Everything that collapses follows a plan worked out from three published numbers: seconds since Go (A), the
// round time (T) and the round's seed. Every page works out the same plan, so only loose bodies (the gondolas
// and crates) have to be sent. No three.js here: it runs in Node too.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mix = seed => { let s = (seed | 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const shuffled = (list, r) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const memo = make => { let key = '', val = null; return (T, seed) => { const k = T + ':' + seed; if (k !== key) { key = k; val = make(T, seed); } return val; }; };
  const CRATE = .32, CRATE_IDS = [10, 249], MAX_CRATES = 7;

  // Loose crates, shared by the grinder and the ring.
  class Crates {
    constructor(sim) { this.sim = sim; this.list = []; this.next = CRATE_IDS[0]; }
    add(x, y, z, id, rot) {
      if (this.list.length >= MAX_CRATES) this.drop(this.list[0]);
      if (id === undefined) { id = this.next; this.next = id >= CRATE_IDS[1] ? CRATE_IDS[0] : id + 1; } else this.next = Math.max(this.next, id + 1);
      const box = this.sim.addBox(x, y, z, CRATE, CRATE, CRATE, { dynamic: true, mass: 13, friction: .7, name: 'hazard_crate', kind: 'crate', rot });
      this.list.push({ id, box });
      return box;
    }
    drop(c) { this.sim.removeBox(c.box); this.list.splice(this.list.indexOf(c), 1); }
    sweep(gone) { for (const c of this.list.slice()) { const t = c.box.body.translation(); if (t.y < this.sim.killY || gone(t)) { this.drop(c); } } }
    pack() { return this.list.map(c => { const t = c.box.body.translation(), q = c.box.body.rotation(); return [c.id, t.x, t.y, t.z, q.x, q.y, q.z, q.w]; }); }
    restore(list) { for (const b of list) if (b[0] >= CRATE_IDS[0]) this.add(b[1], b[2], b[3], b[0], { x: b[4], y: b[5], z: b[6], w: b[7] }); }
  }
  // The arena's fixed colliders come straight from its map, so what you see is what you hit.
  function solids(sim, def, reach) {
    for (const [x, y, z, w, h, d, , flag] of def.boxes) {
      if (flag === 1 || Math.abs(x) - w / 2 > reach || Math.abs(z) - d / 2 > reach || y > 9) continue;
      sim.addBox(x, y + h / 2, z, w / 2, h / 2, d / 2, { name: 'map', kind: 'map' });
    }
  }
  const maker = () => {
    const boxes = [];
    // extents, colour, flag (0 solid, 1 looks only, 2 invisible), surface
    const box = (x1, x2, y1, y2, z1, z2, c, flag, kind) => boxes.push([(x1 + x2) / 2, y1, (z1 + z2) / 2, x2 - x1, y2 - y1, z2 - z1, c, flag || 0, kind || 'none']);
    return { boxes, box };
  };
  const circle = (n, r, y) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + .39; return [+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r).toFixed(2), y || 0]; });
  const WARN = 3;   // seconds of warning before anything gives way

  // ================= Cloudline Gondolas =================
  // Two window cleaners' platforms on four cables each, high up a tower. They swing and tip with the
  // weight on them. One loses its cables first, then the other.
  const GON = { x: 3.05, hx: 2.6, hz: 1.3, th: .12, top: 8.6, inset: .12, rail: .36 };
  const corner = c => [(c & 1 ? 1 : -1) * (GON.hx - GON.inset), (c & 2 ? 1 : -1) * (GON.hz - GON.inset)];
  const gondolaPlan = memo((T, seed) => {
    const r = mix(seed), first = r() < .5 ? 0 : 1, at = [[.26, .36, .44, .5], [.64, .75, .85, .93]], cut = Array(8).fill(0);
    [first, 1 - first].forEach((g, k) => {
      // the second cable to go shares a long side with the first, so the platform tips instead of twisting
      const a = Math.floor(r() * 4), rest = shuffled([0, 1, 2, 3].filter(c => c !== a && c !== (a ^ 1)), r);
      [a, a ^ 1, ...rest].forEach((c, i) => { cut[g * 4 + c] = at[k][i] * T; });
    });
    return { cut };
  });
  B.ARENAS = {};
  B.ARENAS.gondola = {
    title: 'Cloudline Gondolas', killY: -13, asset: 'arena_gondola', hint: 'The cables snap one by one. Jump across before yours do.',
    GON, corner, plan: gondolaPlan,
    build(sim, W) {
      const R = sim.R, plan = gondolaPlan(W.T, W.seed), pods = [], ropes = [];
      const anchors = sim.world.createRigidBody(R.RigidBodyDesc.fixed());
      for (const g of [0, 1]) {
        const cx = (g ? 1 : -1) * GON.x;
        const box = sim.addBox(cx, -GON.th, 0, GON.hx, GON.th, GON.hz, { dynamic: true, mass: 950, name: g ? 'hazard_gondola_r' : 'hazard_gondola_l', kind: 'gondola' });
        box.body.setLinearDamping(.35); box.body.setAngularDamping(1.4); box.body.enableCcd && box.body.enableCcd(true);
        // rails: the street side has a gap in the middle, the far end is closed, the wall side is open
        const rail = (x, z, hx, hz) => {
          const col = sim.world.createCollider(R.ColliderDesc.cuboid(hx, GON.rail / 2, hz).setTranslation(x, GON.th + GON.rail / 2, z).setMass(18).setFriction(.6).setCollisionGroups(0x0001ffff), box.body);
          return col;
        };
        rail(-1.65, GON.hz - .05, .95, .05); rail(1.65, GON.hz - .05, .95, .05); rail((g ? 1 : -1) * (GON.hx - .05), 0, .05, GON.hz);
        pods.push(box);
        for (let c = 0; c < 4; c++) {
          const i = g * 4 + c, [lx, lz] = corner(c);
          if (W.A >= plan.cut[i]) { ropes[i] = null; continue; }
          ropes[i] = sim.world.createImpulseJoint(R.JointData.rope(GON.top, { x: cx + lx, y: GON.top, z: lz }, { x: lx, y: GON.th, z: lz }), anchors, box.body, true);
        }
      }
      return {
        update() {
          for (let i = 0; i < 8; i++) if (ropes[i] && W.A >= plan.cut[i]) {
            sim.world.removeImpulseJoint(ropes[i], true); ropes[i] = null;
            const [lx, lz] = corner(i & 3), b = pods[i >> 2].body, p = B.math.toWorld(b, { x: lx, y: 0, z: lz });
            sim.snd('brawl_cable_snap', p, 1); sim.emit({ t: 'snap', x: p.x, y: p.y, z: p.z });
            b.applyImpulseAtPoint({ x: 0, y: -260, z: 0 }, p, true);
          }
          for (const g of [0,1]) pods[g].sinking = !ropes.slice(g*4,g*4+4).some(Boolean);
          for (const p of pods) if (p.body.isEnabled() && p.body.translation().y < -45) p.body.setEnabled(false);   // long gone
        },
        // two cables down, or about to be: time to be on the other one
        risky(x) { const g = x > 0 ? 1 : 0, t = plan.cut.slice(g * 4, g * 4 + 4).sort((a, b) => a - b), o = plan.cut.slice((1 - g) * 4, (1 - g) * 4 + 4).sort((a, b) => a - b); return W.A > t[1] - 4 && o[1] > t[1]; },
        pack: () => pods.map((p, g) => { const t = p.body.translation(), q = p.body.rotation(); return [g, t.x, t.y, t.z, q.x, q.y, q.z, q.w]; }),
        restore(list) { for (const b of list) if (pods[b[0]]) { pods[b[0]].body.setTranslation({ x: b[1], y: b[2], z: b[3] }, true); pods[b[0]].body.setRotation({ x: b[4], y: b[5], z: b[6], w: b[7] }, true); } },
      };
    },
    // the next thing about to give way, for the HUD and the warning lights
    next(A, T, seed) { const cut = gondolaPlan(T, seed).cut, i = cut.reduce((b, t, k) => t > A && (b < 0 || t < cut[b]) ? k : b, -1); return i < 0 ? null : { at: cut[i], i, text: 'Cable' }; },
    map() {
      const { boxes, box } = maker(), r = mix(7);
      const STEEL = 0x44525f, WALL = 0xc98b6b, TRIM = 0xe9d3b4;
      // the tower behind the platforms
      box(-15, 15, -46, 10, -16, -2.25, WALL, 0, 'brick');
      box(-15.3, 15.3, 10, 10.5, -16.3, -1.95, TRIM, 1, 'concrete');
      for (let f = -14; f <= 2; f++) {
        const y = f * 3.1 + .9;
        box(-15, 15, y - .62, y - .4, -2.25, -2.11, TRIM, 1);
        for (let i = -5; i <= 5; i++) {
          const x = i * 2.6, lit = r() < .42;
          box(x - .74, x + .74, y, y + 1.6, -2.25, -2.17, 0x3a2a2c, 1);
          box(x - .63, x + .63, y + .1, y + 1.5, -2.2, -2.14, lit ? [0xffd98a, 0xffc46b, 0xffeab8][Math.floor(r() * 3)] : 0x5f8fa8, 1);
          box(x - .63, x + .63, y + .77, y + .83, -2.17, -2.11, 0x3a2a2c, 1);
          if (r() < .3) box(x - .5, x + .5, y - .38, y - .16, -2.13, -1.98, [0x7ea65a, 0xc65a4a][i & 1], 1);
        }
      }
      // roof cranes that hold the cables
      for (const g of [-1, 1]) for (const e of [-1, 1]) {
        const x = g * GON.x + e * (GON.hx - GON.inset);
        box(x - .13, x + .13, 8.75, 9.05, -4, 1.7, 0xf2b33d, 1, 'metal');
        box(x - .2, x + .2, 8.55, 9.2, -4.4, -3.7, STEEL, 1, 'metal');
        for (const z of [-1, 1]) box(x - .1, x + .1, 8.55, 8.8, z * 1.18 - .1, z * 1.18 + .1, STEEL, 1, 'metal');
      }
      box(-6.2, 6.2, 9.05, 9.3, -.12, .12, 0xf2b33d, 1, 'metal');
      // neighbours: a street of towers falling away below
      for (const [x, z, w, d, top, c] of [[-24, 13, 11, 10, 3, 0x7c6f9c], [-9, 22, 10, 9, -7, 0xb0705f], [6, 25, 12, 10, 5, 0x577a93], [23, 15, 11, 12, -3, 0x8f7f63], [31, -6, 10, 14, 8, 0x5c6690], [-33, -5, 11, 14, 9, 0x94605f], [18, 34, 13, 10, 12, 0x4e5a7d], [-20, 36, 14, 11, 10, 0x66507a]]) {
        box(x - w / 2, x + w / 2, -46, top, z - d / 2, z + d / 2, c, 1, 'concrete');
        box(x - w / 2 - .2, x + w / 2 + .2, top, top + .5, z - d / 2 - .2, z + d / 2 + .2, 0xd9c7ae, 1);
        const nz = z - d / 2, sx = x > 0 ? x - w / 2 : x + w / 2;
        for (let y = top - 2.2; y > -30; y -= 2.6) {
          for (let k = -w / 2 + 1.1; k < w / 2 - .6; k += 1.9) if (r() < .72) box(x + k - .45, x + k + .45, y, y + 1.2, nz - .07, nz + .02, r() < .5 ? 0xffd98a : 0x31415c, 1);
          for (let k = -d / 2 + 1.1; k < d / 2 - .6; k += 1.9) if (r() < .72) box(sx - (x > 0 ? .07 : -.02), sx + (x > 0 ? .02 : .07), y, y + 1.2, z + k - .45, z + k + .45, r() < .5 ? 0xffd98a : 0x31415c, 1);
        }
        if (top > 4) { box(x - .15, x + .15, top + .5, top + 5, z - .15, z + .15, STEEL, 1); box(x - .25, x + .25, top + 5, top + 5.4, z - .25, z + .25, 0xff4b3e, 1); }
      }
      // billboard on the tower
      box(-6.1, 6.1, 5.1, 8.0, -2.25, -1.98, 0x2a2233, 1, 'metal'); 
      return {
        title: this.title, boxes, props: [], bounds: [-9, 9, -7, 7], pit: [-45.5, 0x3a3147, 0],
        spawns: [[-4.7, -.4], [4.7, .4], [-1.5, .5], [1.5, -.5], [-3.1, .5], [3.1, -.4], [-3.9, -.6], [3.9, .7], [-2.2, -.6], [2.2, .6], [-5, .6], [5, -.7]],
        signs: [],
        theme: { phong: 1, bg: 0xf0a878, sky: [0x34406f, 0xf7b27d, 0x6d4f78], clouds: 1, cloudColor: 0xffd9bd, fog: [0xe7a07c, 38, 130], hemi: [0xffe3cf, 0x6b5876, .72], sun: [0xffd0a0, .72, [10, 14, 16]], floor: 'metal', trim: 'metal' },
      };
    },
  };

  // ================= Gristle & Sons =================
  // A conveyor belt that feeds two spiked rollers, with a steel deck on each side. The belt speeds up and
  // the decks slide into the walls.
  const GRI = { bx1: -6.1, bx2: 8, bz: 2.1, dz: 4.5, deck: .1, roll: [-6.98, -8.5], r: .74, ry: -.42, wall: -9.4 };
  const SLIDE = 5;   // seconds a deck takes to slide away
  const grinderPlan = memo((T, seed) => {
    const r = mix(seed), first = r() < .5 ? 0 : 1, deck = [0, 0], crates = [];
    deck[first] = T * .36; deck[1 - first] = T * .6;
    for (let t = 5 + r() * 2; t < T * 2; t += 5.5 + r() * 4) crates.push({ at: t, z: (r() - .5) * 2.4 });
    return { deck, crates };
  });
  const beltSpeed = (A, T) => A <= 0 ? .6 : .9 + 2.3 * clamp(A / (T * .85), 0, 1) + 1.2 * clamp(A / T - .85, 0, .5) / .15;
  const deckOut = (A, at) => clamp((A - at) / SLIDE, 0, 1) * (GRI.dz - GRI.bz + .1);
  B.ARENAS.grinder = {
    title: 'Gristle & Sons', killY: -5, asset: 'arena_grinder', hint: 'The belt keeps getting faster and both decks slide away.',
    GRI, plan: grinderPlan, beltSpeed, deckOut, inGrinder: (x, y, z) => x < GRI.bx1 - .3 && x > GRI.wall && y < 1.15 && Math.abs(z) < GRI.dz,
    build(sim, W) {
      const R = sim.R, plan = grinderPlan(W.T, W.seed), crates = new Crates(sim), v = { x: -beltSpeed(W.A, W.T), z: 0 };
      solids(sim, LM.MAPS.grinder(), 14);
      sim.addBelt((GRI.bx1 + GRI.bx2) / 2, -.25, 0, (GRI.bx2 - GRI.bx1) / 2, .25, GRI.bz, v, { name: 'hazard_conveyor' });
      const decks = [-1, 1].map((q, i) => sim.addBox((GRI.bx1 + GRI.bx2) / 2, GRI.deck - .2, q * ((GRI.bz + GRI.dz) / 2 + deckOut(W.A, plan.deck[i])), (GRI.bx2 - GRI.bx1) / 2, .2, (GRI.dz - GRI.bz) / 2, { kinematic: true, name: 'deck' + i, kind: 'deck' }));
      const rolls = GRI.roll.map((x, i) => {
        const body = sim.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, GRI.ry, 0));
        const col = sim.world.createCollider(R.ColliderDesc.cylinder(GRI.bz + .1, GRI.r).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(1.4).setCollisionGroups(0x0001ffff), body);
        sim.slick.add(col.handle);
        return body;
      });
      const hot = this.inGrinder;
      sim.hazard = (x, y, z) => hot(x, y, z) && Math.abs(z) < GRI.bz + .3 ? 'grind' : '';
      let jam=0;
      let k = plan.crates.findIndex(c => c.at > W.A), turn = 0;
      if (k < 0) k = plan.crates.length;
      return {
        update(dt) {
          jam=Math.max(0,jam-dt);
          v.x = jam ? 0 : -beltSpeed(W.A, W.T);
          decks.forEach((d, i) => { const q = i ? 1 : -1; d.body.setNextKinematicTranslation({ x: (GRI.bx1 + GRI.bx2) / 2, y: GRI.deck - .2, z: q * ((GRI.bz + GRI.dz) / 2 + deckOut(W.A, plan.deck[i])) }); });
          turn += jam?0:dt * 5;
          rolls.forEach((b, i) => b.setNextKinematicRotation(B.math.qaxis(0, 0, 1, (i ? -1 : 1) * turn)));
          while (k < plan.crates.length && plan.crates[k].at <= W.A) { crates.add(GRI.bx2 + .3, .5, plan.crates[k].z); k++; }
          crates.sweep(t => { if (!hot(t.x, t.y, t.z)) return false; jam=2.5;sim.snd('brawl_grinder_loop', t, .8); sim.emit({ t: 'crunch', x: t.x, y: t.y, z: t.z }); return true; });
        },
        risky(x, z) { const i = z > 0 ? 1 : 0; return Math.abs(z) > GRI.bz - .1 && W.A > plan.deck[i] - 2.5; },
        pack: () => crates.pack(), restore: list => crates.restore(list),
      };
    },
    next(A, T, seed) { const d = grinderPlan(T, seed).deck, i = d.map((t, k) => [t, k]).filter(q => q[0] > A).sort((a, b) => a[0] - b[0])[0]; return i ? { at: i[0], i: i[1], text: 'Deck' } : null; },
    map() {
      const { boxes, box } = maker(), H = 6.4, W1 = GRI.dz, X1 = GRI.wall, X2 = GRI.bx2;
      const WALL = 0x6d8a86, LOW = 0x3f5a59, STEEL = 0x39454d, HAZ = 0xf2b632;
      // side walls. The decks slide through a slot at the bottom, so the walls start just above them.
      for (const q of [-1, 1]) {
        const a = q > 0 ? W1 : -W1 - .5, b = q > 0 ? W1 + .5 : -W1;
        box(X1 - .5, X2 + .5, GRI.deck + .02, H, a, b, WALL, 0, 'tile');
        const f = q > 0 ? [W1 - .05, W1] : [-W1, -W1 + .05];
        box(X1, X2, GRI.deck + .02, 1.15, f[0], f[1], LOW, 1, 'metal'); box(X1, X2, 1.15, 1.24, f[0], f[1], HAZ, 1);
        for (let x = X1 + 1.4; x < X2; x += 2.9) { box(x - .16, x + .16, GRI.deck + .02, H, q > 0 ? W1 - .18 : -W1, q > 0 ? W1 : -W1 + .18, STEEL, 1, 'metal'); }
        for (let x = X1 + 2.85; x < X2 - 1; x += 2.9) { box(x - .8, x + .8, 2.5, 4.1, f[0], f[1], 0x26343c, 1); box(x - .7, x + .7, 2.6, 4, q > 0 ? W1 - .07 : -W1 + .05, q > 0 ? W1 - .05 : -W1 + .07, 0xbfe6df, 1); }
        // hopper sides, so nobody walks round the rollers
        box(X1, GRI.bx1 - .02, -3, .5, q > 0 ? GRI.bz + .12 : -W1, q > 0 ? W1 : -GRI.bz - .12, 0xb7472f, 0, 'metal');
        box(X1, GRI.bx1 - .02, .5, .62, q > 0 ? GRI.bz + .12 : -W1, q > 0 ? W1 : -GRI.bz - .12, HAZ, 1);
      }
      // the grinder end, with a sign and a drip tray
      box(X1 - .5, X1, -4, H, -W1, W1, 0x5b3a36, 0, 'metal');
      box(X1, X1 + .06, 2.0, 4.3, -2.7, 2.7, 0x23181a, 1); box(X1 + .06, X1 + .1, 2.15, 4.15, -2.55, 2.55, 0xb7472f, 1);
      // the loading hatch the crates come through
      box(X2, X2 + .5, -1, H, -W1, -1.75, WALL, 0, 'tile'); box(X2, X2 + .5, -1, H, 1.75, W1, WALL, 0, 'tile'); box(X2, X2 + .5, 1.7, H, -1.75, 1.75, WALL, 0, 'tile');
      box(X2 - .07, X2, 1.7, 1.95, -1.95, 1.95, HAZ, 1); box(X2 - .07, X2, 0, 1.7, -1.95, -1.75, HAZ, 1); box(X2 - .07, X2, 0, 1.7, 1.75, 1.95, HAZ, 1);
      box(X2 + .5, X2 + 2.4, 0, 1.75, -1.8, 1.8, 0x10161a, 1); box(X2 + .1, X2 + .6, -.5, 0, -1.75, 1.75, 0x2b3237, 0, 'metal');
      box(X2 + .55, X2 + .7, 0, 1.7, -1.75, 1.75, 0, 2);   // crates come out, people don't go in
      // belt frame and the scrap pit under the decks
      for (const q of [-1, 1]) box(GRI.bx1, X2, -4.5, -.5, q > 0 ? GRI.bz - .5 : -GRI.bz, q > 0 ? GRI.bz : -GRI.bz + .5, STEEL, 0, 'metal');
      for (let i = 0; i < 46; i++) { const x = -5.8 + (i * 7.31) % 13.4, q = i % 2 ? 1 : -1, z = q * (2.5 + (i * 1.37) % 1.7), s = .25 + (i % 5) * .09; box(x - s, x + s, -5.4, -5.2 + s, z - s, z + s, [0x8a4a34, 0x6c7378, 0xa9763f, 0x4c5a62][i % 4], 1, 'metal'); }
      // rafters, pipes and lamps
      for (let x = X1 + 1.5; x < X2; x += 3.4) box(x - .14, x + .14, H - .8, H - .45, -W1, W1, STEEL, 1, 'metal');
      box(X1, X2, H - 1.3, H - 1.08, 3.5, 3.72, 0xc0623e, 1, 'metal'); box(X1, X2, H - 1.25, H - 1.1, 3.05, 3.2, 0x8aa39e, 1, 'metal');
      return {
        title: this.title, boxes, props: [], bounds: [X1, X2, -W1, W1], pit: [-5.4, 0x2a1a17, 0],
        ceilings: [[H, 0x55696a, X1 - .5, X2 + .5, -W1 - .5, W1 + .5]],
        lights: [[-4, H - .1, 0], [0, H - .1, 0], [4, H - .1, 0], [-2, H - .1, 3], [2, H - .1, -3]],
        spawns: [[5.4, 3.3, .1], [5.4, -3.3, .1], [2.6, 3.3, .1], [2.6, -3.3, .1], [-1.4, 3.3, .1], [-1.4, -3.3, .1], [5.2, 0, 0], [3.4, 0, 0], [4, 3.3, .1], [4, -3.3, .1], [.6, 3.3, .1], [.6, -3.3, .1]],
        theme: { phong: 1, bg: 0x1d2a2c, sky: [0x1d2a2c, 0x2e4243], fog: [0x23312f, 26, 70], hemi: [0xe6fff6, 0x6a5b50, .86], sun: [0xfff0d0, .5, [5, 18, 4]], floor: 'metal', trim: 'metal', shadow: true },
      };
    },
  };

  // ================= Skyhook Ring =================
  // A wrestling ring on a pole in the sky. The ropes snap, crates drop from the crane, then the floor falls
  // away tile by tile from the outside in.
  const RING = { n: 6, s: 1.5, th: .22, ropes: [.46, .84], post: 4.36 };
  const tileAt = i => [((i % RING.n) - (RING.n - 1) / 2) * RING.s, (Math.floor(i / RING.n) - (RING.n - 1) / 2) * RING.s];
  const ringPlan = memo((T, seed) => {
    const r = mix(seed), n = RING.n, drop = Array(n * n).fill(0), crates = [];
    const loop = k => {   // the tiles of one square ring, in order around it
      const out = [], a = k, b = n - 1 - k;
      for (let x = a; x < b; x++) out.push([x, a]); for (let y = a; y < b; y++) out.push([b, y]);
      for (let x = b; x > a; x--) out.push([x, b]); for (let y = b; y > a; y--) out.push([a, y]);
      return out.map(([x, y]) => y * n + x);
    };
    [[0, .3, .5], [1, .56, .76], [2, .82, 1]].forEach(([k, from, to]) => {
      const tiles = loop(k), start = Math.floor(r() * tiles.length), dir = r() < .5 ? 1 : -1, m = tiles.length;
      tiles.forEach((_, i) => {   // the very last tile holds out until sudden death
        drop[tiles[(((start + dir * i) % m) + m) % m]] = k === 2 && i === m - 1 ? T + 5 : T * (from + (to - from) * i / m); });
    });
    for (let t = 7 + r() * 3; t < T * 1.5; t += 7 + r() * 5) { const a = r() * 6.283, d = Math.sqrt(r()) * (t < T * .4 ? 3.3 : t < T * .7 ? 2.2 : 1); crates.push({ at: t, x: Math.cos(a) * d, z: Math.sin(a) * d }); }
    return { drop, ropes: T * .2, crates };
  });
  const fell = (A, at) => at && A > at ? (A - at) * (A - at) * 5.5 : 0;   // how far a tile has dropped
  B.ARENAS.ring = {
    title: 'Skyhook Ring', killY: -12, asset: 'arena_ring', hint: 'First the ropes go, then the floor. Shaking tiles are about to fall.',
    RING, tileAt, plan: ringPlan, fell, craneY: 7.2,
    build(sim, W) {
      const plan = ringPlan(W.T, W.seed), crates = new Crates(sim), tiles = [], ropes = [];
      for (let i = 0; i < RING.n * RING.n; i++) {
        if (plan.drop[i] && fell(W.A, plan.drop[i]) > 14) continue;
        const [x, z] = tileAt(i);
        tiles[i] = sim.addBox(x, -RING.th, z, RING.s / 2, RING.th, RING.s / 2, { kinematic: true, name: 'tile' + i, kind: 'tile' });
      }
      if (W.A < plan.ropes) {
        const p = RING.post, e = RING.n * RING.s / 2;
        for (const q of [-1, 1]) {
          for (const y of RING.ropes) { ropes.push(sim.addBox(0, y, q * p, p, .045, .05, { name: 'rope', kind: 'rope', friction: .4 })); ropes.push(sim.addBox(q * p, y, 0, .05, .045, p, { name: 'rope', kind: 'rope', friction: .4 })); }
          for (const w of [-1, 1]) ropes.push(sim.addBox(q * p, .56, w * p, .12, .56, .12, { name: 'post', kind: 'post' }));
        }
        for (const b of ropes) if (b.name === 'rope') b.col.setRestitution(.7);
      }
      let k = plan.crates.findIndex(c => c.at > W.A);
      if (k < 0) k = plan.crates.length;
      return {
        update() {
          if (ropes.length && W.A >= plan.ropes) {
            for (const [x, z] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) sim.snd('brawl_cable_snap', { x, y: .8, z }, .9);
            while (ropes.length) sim.removeBox(ropes.pop());
          }
          tiles.forEach((b, i) => {
            const d = b && fell(W.A, plan.drop[i]);
            if (!d) return;
            if (d > 14) { sim.removeBox(b); tiles[i] = null; return; }
            const [x, z] = tileAt(i);
            b.sinking = true;
            b.body.setNextKinematicTranslation({ x, y: -RING.th - d, z });
          });
          while (k < plan.crates.length && plan.crates[k].at <= W.A) { const c = plan.crates[k++]; crates.add(c.x, 7.2, c.z, undefined, B.math.qaxis(.6, 0, .8, .5 + c.x)); }
          crates.sweep(() => false);
        },
        risky(x, z) { const n = RING.n, a = Math.floor(x / RING.s + n / 2), b = Math.floor(z / RING.s + n / 2); if (a < 0 || b < 0 || a >= n || b >= n) return true; const at = plan.drop[b * n + a]; return !!at && W.A > at - 2; },
        pack: () => crates.pack(), restore: list => crates.restore(list),
      };
    },
    next(A, T, seed) { const p = ringPlan(T, seed); if (A < p.ropes) return { at: p.ropes, i: -1, text: 'Ropes' }; const t = p.drop.filter(d => d > A).sort((a, b) => a - b)[0]; return t ? { at: t, i: p.drop.indexOf(t), text: 'Floor' } : null; },
    map() {
      const { boxes, box } = maker(), r = mix(23), CROWD = [0xff6a4d, 0x4fc3e8, 0xffd45a, 0x8bdc6a, 0xc08cff, 0xff8fc0, 0xf2f2f2, 0xff9f3a], SKIN = [0xf0c6a0, 0xc98d64, 0x8a5a3c, 0xe3b088];
      // the pole and its collar (nobody can stand on them)
      box(-1.1, 1.1, -60, -.95, -1.1, 1.1, 0x5a4a86, 1, 'metal'); box(-2, 2, -.95, -.5, -2, 2, 0x3b3263, 1, 'metal');
      for (let y = -56; y < -3; y += 5) box(-1.2, 1.2, y, y + .5, -1.2, 1.2, 0xffc23d, 1);
      // floating stands with a crowd on all four sides
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const put = (u1, u2, y1, y2, d1, d2, c, k) => {
          const a = dx + dz > 0 ? d1 : -d2, b = dx + dz > 0 ? d2 : -d1;
          if (dx) box(a, b, y1, y2, u1, u2, c, 1, k); else box(u1, u2, y1, y2, a, b, c, 1, k);
        };
        put(-9.5, 9.5, -4.6, -4, 11, 20.5, 0x2b2450, 'metal');
        put(-9.7, 9.7, -4.2, -2.7, 10.7, 11, 0xff4f7b); put(-9.7, 9.7, -2.7, -2.55, 10.65, 11.05, 0xffe08a);
        for (let row = 0; row < 4; row++) {
          const y = -4 + row * 1.15, d = 11.6 + row * 2.1;
          put(-9.4, 9.4, -4, y + .02, d, d + 2.1, row % 2 ? 0x453a78 : 0x3b3168, 'none');
          for (let u = -8.7; u <= 8.7; u += 1.16) if (r() < .84) {
            const c = CROWD[Math.floor(r() * CROWD.length)], s = SKIN[Math.floor(r() * SKIN.length)], j = (r() - .5) * .3, h = .82 + r() * .3;
            put(u + j - .27, u + j + .27, y, y + h, d + .75, d + 1.15, c); put(u + j - .17, u + j + .17, y + h, y + h + .36, d + .8, d + 1.12, s);
            if (r() < .45) put(u + j - .2, u + j + .2, y + h + .33, y + h + .47, d + .77, d + 1.15, CROWD[Math.floor(r() * CROWD.length)]);
            if (r() < .3) for (const q of [-1, 1]) put(u + j + q * .35 - .07, u + j + q * .35 + .07, y + h * .7, y + h + .62, d + .85, d + 1.0, c);
          }
        }
        // light towers between the stands
        const tx = dx ? dx * 14 : dz * 14, tz = dx ? dx * 14 : -dz * 14;
        box(tx - .35, tx + .35, -14, 9, tz - .35, tz + .35, 0x3b3263, 1, 'metal');
        box(tx - 1.7, tx + 1.7, 8.4, 10.6, tz - .5, tz + .5, 0x2b2450, 1, 'metal');
        for (let i = -1; i <= 1; i++) for (const y of [8.75, 9.75]) box(tx + i * 1.05 - .4, tx + i * 1.05 + .4, y, y + .7, tz - Math.sign(tz) * .5 - .08, tz - Math.sign(tz) * .5 + .08, 0xfff6d8, 1);
      }
      // the crane that drops the crates
      box(-15, 15, 8.7, 9.1, -.3, .3, 0xffc23d, 1, 'metal'); box(-.9, .9, 8.2, 8.7, -.6, .6, 0x3b3263, 1, 'metal'); box(-.05, .05, 7.7, 8.2, -.05, .05, 0x20202a, 1);
      return {
        title: this.title, boxes, props: [], bounds: [-10, 10, -10, 10], pit: [-60, 0x17123a, 0], spawns: circle(12, 3.05),
        theme: { phong: 1, bg: 0x2a2160, sky: [0x120d3a, 0x7a3f8f, 0x1c1548], stars: 1, clouds: 'low', cloudColor: 0x6b4a9c, fog: [0x4a2f78, 45, 150], hemi: [0xe8dcff, 0x5a4a8a, .82], sun: [0xfff0dc, .72, [7, 18, 5]], floor: 'metal', trim: 'metal' },
      };
    },
  };
  // Two mechanical stages. Positions are evaluated from the round clock, including
  // when a spectator joins or a new host rebuilds the world partway through a drop.
  function machine(cold) {
    // x, z, width, depth. Last deck is the sudden-death platform.
    const decks = cold
      ? [[-3.6,0,3.6,3.6],[3.6,0,3.6,3.6],[0,-3.6,3.6,3.6],[0,3.6,3.6,3.6],[0,0,3.6,3.6]]
      : [[0,-3.2,10,1.6],[0,3.2,10,1.6],[0,-1.6,10,1.6],[0,1.6,10,1.6],[-3.3,0,3.4,1.6],[3.3,0,3.4,1.6],[0,0,3.2,1.6]];
    const plan = memo((T,seed) => {
      const r = mix(seed), order = cold ? shuffled([0,1,2,3],r)
        : [0,2,4].flatMap(i => shuffled([i,i+1],r));
      const at = [];
      order.forEach((i,k) => { at[i] = T*(.17 + k*.71/(order.length-1) + r()*.023); });
      at.push(T+1);
      return at;
    });
    function position(i,A,at) {
      const [x,z] = decks[i], age = A-at;
      // Telescope arms disengage and carry their occupants out before free fall.
      const slide = cold && i<4;
      const k = slide ? 1 + .68*(1-Math.cos(Math.PI*clamp(age/2,0,1)))/2 : 1;
      const t = Math.max(0,age-(slide?2:0));
      return {x:x*k, y:-.2-(cold?5*t*t:2*t+1.5*t*t), z:z*k};
    }
    return {
      title: cold ? 'Aurora Array' : 'Cinderworks', asset: cold ? 'arena_observatory' : 'arena_kiln',
      hint: cold ? 'Jump to the hub before the red decks drift away.' : 'The casting lanes sink into slag. Fight your way to the middle.',
      killY: cold ? -11 : -4, cold, decks, plan, position,
      next(A,T,seed) {
        const times=plan(T,seed), at=Math.min(...times.filter(t=>t>A));
        return Number.isFinite(at) ? {at,i:times.indexOf(at),text:cold?'Deck':'Lane',verb:cold?'drifts off':'sinks'} : null;
      },
      build(sim,W) {
        const times=plan(W.T,W.seed);
        const bodies=decks.map(([, ,w,d],i)=>{
          const p=position(i,W.A,times[i]);
          return p.y < this.killY-1 ? null : sim.addBox(p.x,p.y,p.z,w/2,.2,d/2,{kinematic:true,name:'deck'+i,kind:'deck'});
        });
        const bottom=this.killY-1;
        return {
          update() {
            bodies.forEach((b,i)=>{
              if(!b || W.A<times[i]) return;
              const p=position(i,W.A,times[i]);
              b.sinking = p.y < -.2;
              if(p.y<bottom) { sim.removeBox(b); bodies[i]=null; }
              else b.body.setNextKinematicTranslation(p);
            });
          },
          risky(x,z) {
            return !decks.some(([cx,cz,w,d],i)=>W.A<times[i]-2 && Math.abs(x-cx)<=w/2 && Math.abs(z-cz)<=d/2);
          },
          pack:()=>[],
        };
      },
      map() {
        const steel=cold?0x294164:0x422e39;
        const spawns = cold ? [0,-1,1].flatMap(j=>decks.slice(0,4).map(([x,z])=>[x+(z?j:0),z+(x?j:0)]))
          : [-2.3,2.3,-.8,.8,-3.8,3.8].flatMap(x=>[[x,-1.6],[-x,1.6]]);
        return {title:this.title,boxes:[],props:[],bounds:[-10,10,-10,10],spawns,
          pit:cold?[-42,0x182945,0]:[-4,0xff681e,1],
          theme:{phong:1,bg:steel,sky:cold?[0x071437,0x24888c,0x99dfed]:[0x261427,0xbe513f,0xffb653],
            stars:cold?1:0,fog:cold?[0x448596,14,65]:[0x9a4538,14,54],
            hemi:cold?[0xe0faff,0x726eac,.85]:[0xffead5,0xff8150,.84],
            sun:cold?[0xcdf4ff,.83,[8,18,5]]:[0xffdd95,.88,[-7,14,9]],floor:'metal',trim:'metal'}};
      },
    };
  }
  B.ARENAS.kiln = machine(false);
  B.ARENAS.observatory = machine(true);
  B.WARN = WARN;
  B.seeded = mix;

  // register the scenery with the shared engine
  LM.MAPS = LM.MAPS || {}; LM.MAP_TITLES = LM.MAP_TITLES || {}; LM.MAP_MODES = LM.MAP_MODES || {};
  for (const k in B.ARENAS) { LM.MAPS[k] = () => B.ARENAS[k].map(); LM.MAP_TITLES[k] = B.ARENAS[k].title; }
  LM.MAP_MODES.brawl = Object.keys(B.ARENAS);
  if (typeof module !== 'undefined' && module.exports) module.exports = B.ARENAS;
})(typeof window !== 'undefined' ? window : globalThis);
