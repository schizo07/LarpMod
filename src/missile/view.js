// Missile Mania models: the terrain of Gannet Bay, bunkers, missiles built from their parts, interceptors.
// Shapes only; client.js places and animates them. The ground mesh samples X.ground, the same height the
// simulation collides with, and the rocks and bridge come from X.BOXES.
(function () {
  'use strict';
  const LM = window.LM, X = LM.Missile, T = window.THREE;
  const V = X.View = {};
  const lambert = (color, o) => new T.MeshLambertMaterial(Object.assign({ color }, o));
  const own = [];   // geometries and materials made here, freed by V.dispose
  const keep = x => { own.push(x); return x; };

  // ---------- ground ----------
  // Fine cells over the range, wider ones out to the horizon.
  function axis() {
    const a = [];
    for (let v = -560; v < -350; v += 10) a.push(v);
    for (let v = -350; v < 350; v += 3) a.push(v);
    for (let v = 350; v <= 560; v += 10) a.push(v);
    return a;
  }
  const iceTint=new T.Color(0xb4e3ff);
  const C = { sand: new T.Color(0xd8c38c), wet: new T.Color(0x9c8f68), grass: new T.Color(0x6f9a4a), dry: new T.Color(0x9aa45a), rock: new T.Color(0x8a7f72), dark: new T.Color(0x6d645a), snow: new T.Color(0xeef1f2), dust: new T.Color(0xb89c6c) };
  function tint(x, z, h, slope, out) {
    const n = .5 + .5 * Math.sin(x * .11 + Math.cos(z * .07) * 2) * Math.cos(z * .09 - x * .03);
    if (h < -.5) out.copy(C.wet);
    else if (h < 2.2) out.copy(C.sand);
    else out.copy(C.grass).lerp(C.dry, n * .7);
    const rocky = Math.min(1, Math.max(0, (slope - .55) * 2.2));
    if (rocky > 0 && h > 1) out.lerp(n > .5 ? C.rock : C.dark, rocky);
    if (h > 80) out.lerp(C.snow, Math.min(1, (h - 80) / 10) * (1 - rocky * .6));
    const cd = Math.hypot(x - (X.CANYON[0] + X.CANYON[2]) / 2, z - (X.CANYON[1] + X.CANYON[3]) / 2) < 125 && h < 9 && h > 2 ? 1 : 0;
    if (cd) out.lerp(C.dust, .6);
    if(X.terrain==='mmice')out.lerp(C.snow,.65+.25*Math.sin(h*.09)).multiply(iceTint);
    if(X.terrain==='mmport')out.lerp(h<4?C.sand:C.dry,.48);
    return out;
  }
  V.ground = function () {
    const a = axis(), n = a.length, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), c = new T.Color();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = a[i], z = a[j], h = X.ground(x, z), k = (j * n + i) * 3;
      const sx = (X.ground(x + 1.5, z) - X.ground(x - 1.5, z)) / 3, sz = (X.ground(x, z + 1.5) - X.ground(x, z - 1.5)) / 3;
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      tint(x, z, h, Math.hypot(sx, sz), c); col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    const idx = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const q = j * n + i; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
    const g = keep(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(n * n > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1)); g.computeVertexNormals();
    const m = new T.Mesh(g, keep(lambert(0xffffff, { vertexColors: true })));
    m.name = 'Missile ground'; m.receiveShadow = false;
    return m;
  };
  // the sea and the lake share one surface at height 0
  V.water = function () {
    const m = new T.Mesh(keep(new T.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2)), keep(new T.MeshPhongMaterial({ color: X.terrain==='mmice'?0x4c9eb9:X.terrain==='mmport'?0x156d70:0x2f78a6, transparent: true, opacity: .8, shininess: 60, specular: 0x9fd4ff, depthWrite: false })));
    m.position.y = .02; m.renderOrder = 1; m.name = 'Missile water';
    return m;
  };
  V.rocks = function () {
    const g = new T.Group(), geo = keep(new T.BoxGeometry(1, 1, 1));
    for (const b of X.BOXES) {
      const m = new T.Mesh(geo, keep(lambert(b[7])));
      m.scale.set(b[3] * 2, b[4] * 2, b[5] * 2); m.position.set(b[0], b[1], b[2]); m.rotation.y = b[6];
      g.add(m);
      if (b === X.BRIDGE) for (const s of [-1, 1]) {   // railings
        const r = new T.Mesh(geo, keep(lambert(0x6b4a30)));
        r.scale.set(b[3] * 2, .8, .25); r.position.set(b[0] - Math.sin(b[6]) * s * (b[5] - .2), b[1] + b[4] + .4, b[2] - Math.cos(b[6]) * s * (b[5] - .2)); r.rotation.y = b[6];
        g.add(r);
      }
    }
    return g;
  };
  // Trees on gentle grass, the same everywhere (seeded)
  V.trees = function () {
    const rng = LM.rng ? LM.rng(4417) : Math.random, spots = [];
    for (let i = 0; i < 1400 && spots.length < 420; i++) {
      const x = (rng() - .5) * 650, z = (rng() - .5) * 650, h = X.ground(x, z);
      if (h < 3 || h > 60 || Math.hypot(X.ground(x + 2, z) - X.ground(x - 2, z), X.ground(x, z + 2) - X.ground(x, z - 2)) > 2.2) continue;
      if (X.BUNKERS.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 26)) continue;
      spots.push([x, h, z, .8 + rng() * .7]);
    }
    const top = new T.InstancedMesh(keep(new T.ConeGeometry(2.4, 4.5, 8)), keep(lambert(0xffffff)), spots.length * 3);
    const stem = new T.InstancedMesh(keep(new T.CylinderGeometry(.35, .45, 2.4, 5)), keep(lambert(0x6a4b32)), spots.length);
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3();
    const up = new T.Vector3(0,1,0);
    spots.forEach(([x, y, z, k], i) => {
      for (let tier=0;tier<3;tier++) {
        const scale=k*(1-tier*.167), ix=i*3+tier;
        s.set(scale, scale, scale); p.set(x,y+(3.68+1.67*tier)*k,z);
        q.setFromAxisAngle(up,i*1.71+tier*.4); m.compose(p,q,s); top.setMatrixAt(ix,m);
        top.setColorAt(ix,new T.Color([0x174139,0x24604d,0x51805a][tier]).multiplyScalar(.78+.21*k));
      }
      s.set(k,k,k);
      p.set(x, y + 1 * k, z); m.compose(p, q, s); stem.setMatrixAt(i, m);
    });
    const g = new T.Group(); g.add(top, stem); g.userData.count = spots.length;
    return g;
  };
  V.world = function () {
    const g = new T.Group(); g.name = 'Missile Mania / Gannet Bay';
    g.add(V.ground(), V.water(), V.rocks(), V.trees());
    return g;
  };

  // ---------- bunkers ----------
  // The walls and roof are blocks (V.Fort below). What is left is drawn here: the command core inside, a flag on a
  // pole beside the bunker, and the upgrades bought for it. Each upgrade that stands on the roof is a group of its
  // own that client.js puts on its block (X.SEATS) wherever that block is: userData.mount is the flak cannon's
  // (turn turns about y and tilt tilts the guns; a bare mount shows only its hatch) and userData.dev holds the
  // others ({ g, turn, tilt } for the autocannon and the heat-seeker rack, { g, dish } for the radar, { g, mast }
  // for the jammer). userData.crew is the repair crew, inside the walls.
  const B = X.BUNKER;
  V.bunker = function (slot, color, up) {
    up = up | 0;
    const f = X.frame(slot), g = new T.Group(), box = (new T.BoxGeometry(1, 1, 1)), paint = (lambert(color));
    const part = (w, h, d, px, py, pz, mat, p) => { const m = new T.Mesh(box, mat); m.scale.set(w, h, d); m.position.set(px, py, pz); m.castShadow = true; (p || g).add(m); return m; };
    const concrete = (lambert(0x9a9b94)), dark = (lambert(0x55574f));
    const steel = lambert(0x384656), ivory = lambert(0xe7dcc4), ink = lambert(0x171f30), amber = lambert(0xffad31);
    // the command core: a dark armoured cube in your colour, its lights glowing through the slits
    const core = new T.Group(); core.position.set(0, X.CORE.y, 0); g.add(core);
    const c = X.CORE.half * 2;
    part(c, c, c, 0, 0, 0, ink, core); part(c + .06, .26, c + .06, 0, .18, 0, paint, core); part(c + .04, .1, c + .04, 0, -.62, 0, steel, core);
    for (const s of [-1, 1]) { part(.5, .14, .04, 0, -.15, s * (c / 2 + .02), amber, core); part(.04, .14, .5, s * (c / 2 + .02), -.15, 0, amber, core); }
    part(.5, .3, .5, 0, c / 2 + .15, 0, steel, core); part(.12, .9, .12, 0, c / 2 + .7, 0, dark, core); part(.3, .3, .3, 0, c / 2 + 1.2, 0, amber, core);
    // the floor inside, so a breach shows a room and not grass
    part(10, .08, 10, 0, .04, 0, dark);
    for(const k of ['flak','auto'])if(X.has(up,k)){
      const [x,,z]=X.SEATS[k].pivot,h=k==='flak'?B.mount:B.tall;
      part(.68,h,.68,x,h/2,z,steel);
      for(const y of [.25,h-.24])part(1.35,.42,1.35,x,y,z,dark);
      part(.78,.16,.78,x,h-.65,z,amber);
    }
    // a flag beside it
    part(.18, 9, .18, B.half + 1.6, 4.5, -B.half + .6, dark);
    part(2.4, 1.4, .1, B.half + 1.6 + 1.3, 8.2, -B.half + .6, paint);
    for (const side of [-1, 1]) part(1.38, .21, .13, B.half + 1.6 + 1.3, 8.2, -B.half + .6, ivory).rotation.z = side * .43;
    const add = (p, w, h, d, px, py, pz, mat) => { const m = new T.Mesh(box, mat); m.scale.set(w, h, d); m.position.set(px, py, pz); p.add(m); return m; };
    const bake = (...list) => { for (const o of list) LM.Art.bakeParts(o); };
    // the flak cannon: on its own group, which follows the mount block; a bare mount is only the ring and a hatch
    const mount = new T.Group(), turn = new T.Group(); mount.add(turn); turn.position.y = .45;
    const tilt = new T.Group(), barrels = []; tilt.position.y = .9; turn.add(tilt);
    add(turn, 3.2, .9, 3.2, 0, 0, 0, dark);
    if (X.has(up, 'flak')) {
      add(tilt, 2.2, 1.3, 1.8, 0, 0, 0, paint); 
      for (const side of [-1, 1]) {
        add(turn, .32, 1.42, 2.46, side * 1.37, .64, 0, steel); add(turn, .34, .25, 2.5, side * 1.37, 1.12, 0, amber);
        const px = side * .45;
        // the sleeve is bolted down; the barrel in it is a group of its own, so each one kicks back by itself when it fires
        add(tilt, .47, .49, 1.3, px, .15, -1.3, steel); add(tilt, .51, .53, .24, px, .15, -1.95, paint);
        for (let j = 0; j < 4; j++) add(tilt, .24, .024, .09, px, .41, -.95 - j * .24, ink);
        const b = new T.Group(); b.position.set(px, .15, 0); tilt.add(b); barrels.push(b);
        add(b, .3, .31, 2.5, 0, 0, -2.6, ink); add(b, .36, .36, .3, 0, 0, -2.35, steel); add(b, .41, .41, .63, 0, 0, -4.02, steel); add(b, .42, .42, .11, 0, 0, -4.17, amber); add(b, .27, .27, .035, 0, 0, -4.35, ink);
      }
    } else { add(turn, 1.4, .12, 1.4, 0, .5, 0, steel); add(turn, .3, .16, .3, .4, .62, 0, amber); }
    // the others, each a group standing on its own roof slab
    const dev = {}, pivot = k => X.SEATS[k].pivot[1] - (X.BUNKER.tall);
    const gunGroup = () => { const o = new T.Group(), tn = new T.Group(), tl = new T.Group(); o.add(tn); tn.add(tl); return { g: o, turn: tn, tilt: tl }; };
    if (X.has(up, 'auto')) {
      const d = dev.auto = gunGroup(); d.tilt.position.y = pivot('auto');
      add(d.g, 1.6, .5, 1.6, 0, .25, 0, dark); add(d.turn, .5, pivot('auto') - .2, .5, 0, (pivot('auto') - .2) / 2 + .4, 0, steel);
      add(d.tilt, 1.4, 1, 1.4, 0, 0, 0, concrete); add(d.tilt, .26, .26, 2.4, 0, .05, -1.8, dark); add(d.tilt, .36, .36, .5, 0, .05, -2.9, steel); add(d.tilt, .38, .38, .09, 0, .05, -3.1, paint);
      add(d.tilt, 1.2, .16, .1, 0, .42, -.71, ink); add(d.tilt, .6, .08, .12, 0, .42, -.72, amber); add(d.tilt, .3, .5, .9, .75, .1, 0, paint);
      bake(d.turn, d.tilt);
    }
    if (X.has(up, 'seeker')) {
      const d = dev.seeker = gunGroup(); d.tilt.position.y = pivot('seeker'); d.tilt.rotation.x = .5;
      add(d.g, 1.8, .4, 1.8, 0, .2, 0, dark); add(d.turn, .6, pivot('seeker'), .6, 0, pivot('seeker') / 2, 0, steel);
      add(d.tilt, 2, .4, 1.8, 0, -.2, 0, dark);
      for (const sx of [-.5, .5]) for (const h of [.15, .62]) { add(d.tilt, .4, .4, 2, sx, h, -.2, paint); add(d.tilt, .32, .32, .06, sx, h, -1.21, ink); add(d.tilt, .17, .17, .08, sx, h, -1.23, amber); add(d.tilt, .42, .42, .16, sx, h, .76, ivory); }
      bake(d.turn, d.tilt);
    }
    if (X.has(up, 'radar')) {
      const d = dev.radar = { g: new T.Group(), dish: new T.Group() }, h = pivot('radar');
      add(d.g, 1.2, .3, 1.2, 0, .15, 0, dark); for (const s of [-1, 1]) add(d.g, .14, h, .14, s * .35, h / 2, 0, steel);
      add(d.g, .9, .14, .14, 0, h * .55, 0, steel); d.dish.position.y = h; d.g.add(d.dish);
      const bowl = new T.Mesh(new T.CylinderGeometry(1.5, .35, .45, 16, 1, true), lambert(0xe7e4dc, { side: T.DoubleSide })); bowl.name = 'radar dish'; bowl.rotation.x = Math.PI / 2 - .35; bowl.position.z = -.25; d.dish.add(bowl);
      add(d.dish, .1, .1, 1.2, 0, .15, -.8, dark); add(d.dish, .22, .22, .22, 0, .2, -1.4, amber); add(d.dish, .5, .5, .3, 0, 0, .25, paint);
      bake(d.g, d.dish);
    }
    if (X.has(up, 'jammer')) {
      const d = dev.jammer = { g: new T.Group(), mast: new T.Group() }, h = pivot('jammer');
      add(d.g, 1, .8, 1, 0, .4, 0, steel); add(d.g, .9, .2, .9, 0, .85, 0, paint); d.g.add(d.mast);
      add(d.mast, .16, h - .8, .16, 0, .8 + (h - .8) / 2, 0, dark);
      for (let j = 0; j < 3; j++) { const y = 1.8 + j * .75; add(d.mast, 1.4 - j * .35, .07, .07, 0, y, 0, ivory); add(d.mast, .07, .07, 1.4 - j * .35, 0, y + .1, 0, ivory); }
      add(d.mast, .26, .26, .26, 0, h, 0, amber);
      bake(d.g, d.mast);
    }
    // the repair crew: three figures in your colour with helmets, inside the walls by the core
    const crew = new T.Group(); crew.visible = X.has(up, 'repair'); g.add(crew);
    if (crew.visible) for (let j = 0; j < 3; j++) {
      const man = new T.Group(), a = j * 2.1 + .6; man.position.set(Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3); man.rotation.y = -a;
      add(man, .45, .9, .32, 0, .75, 0, paint); add(man, .5, .18, .36, 0, 1.25, 0, amber); add(man, .3, .3, .3, 0, 1.45, 0, ivory); add(man, .42, .14, .42, 0, 1.62, 0, amber);
      for (const s of [-.12, .12]) add(man, .14, .55, .16, s, .28, 0, dark);
      const arm = new T.Group(); arm.position.set(.3, 1.15, 0); man.add(arm); add(arm, .12, .5, .12, 0, -.2, -.05, paint); add(arm, .32, .14, .14, 0, -.45, -.12, steel);
      bake(man); man.userData.arm = arm; man.userData.a = a; crew.add(man);
    }
    LM.Art.bakeParts(core); LM.Art.bakeParts(g); LM.Art.bakeParts(turn); LM.Art.bakeParts(tilt); for (const b of barrels) LM.Art.bakeParts(b);
    g.position.set(f.x, f.y, f.z); g.rotation.y = f.a;
    mount.position.set(f.x, f.y + B.mount, f.z);
    g.userData = { turn, tilt, barrels, kick: [0, 0], mount, core, slot, up, dev, crew };
    return g;
  };
  // A decoy: from outside it looks like a bunker (walls with a slit, a roof, a turret, the owner's flag). One box
  // the size of X.W.decoy.half, centred on its base.
  V.decoy = function (color) {
    const g = new T.Group(), box = new T.BoxGeometry(1, 1, 1), e = X.W.decoy.half, paint = lambert(color), wall = lambert(0x9d9e96), dark = lambert(0x55574f), ink = lambert(0x171f30);
    const add = (w, h, d, x, y, z, mat) => { const m = new T.Mesh(box, mat); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); return m; };
    const H2 = e[1] * 2 - .5;
    for (const s of [-1, 1]) { add(e[0] * 2, H2, .8, 0, H2 / 2, s * (e[2] - .4), wall); add(.8, H2, e[2] * 2 - 1.6, s * (e[0] - .4), H2 / 2, 0, wall); add(1.2, .3, .1, 0, H2 * .5, s * (e[2] + .02), ink); }
    for (let k = 0; k < 3; k++) add(e[0] * 2 - .6, .12, .12, 0, H2 * (.3 + k * .22), -e[2] - .02, dark);
    add(e[0] * 2 + .3, .5, e[2] * 2 + .3, 0, H2 + .25, 0, wall);
    add(2.2, .7, 2.2, 0, H2 + .85, 0, dark); add(1.6, .9, 1.4, 0, H2 + 1.6, 0, paint); for (const s of [-.35, .35]) add(.22, .22, 2.6, s, H2 + 1.7, -1.6, dark);
    add(.16, 7, .16, e[0] + 1, 3.5, -e[2] + .4, dark); add(2, 1.2, .1, e[0] + 2.05, 6.3, -e[2] + .4, paint);
    LM.Art.bakeParts(g);
    g.userData = { kind: 'decoy' };
    return g;
  };
  // Every block of every bunker: one instanced mesh per kind, whole and half, tinted by material, darker when cracked.
  // set(blocks) draws a list of [id, state, x, y, z, qx, qy, qz, qw].
  V.Fort = function (cap) {
    const g = new T.Group(), meshes = [], n = X.BK.length, tex = LM.E && LM.E.surfaceTexture ? LM.E.surfaceTexture('concrete') : null;
    const mat = keep(LM.E && LM.E.ink ? LM.E.ink(new T.MeshLambertMaterial({ color: 0xffffff, map: tex || null })) : lambert(0xffffff));
    const m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), sc = new T.Vector3(1, 1, 1), col = new T.Color(), tint = X.MATS.map(m => new T.Color(m.color));
    for (let i = 0; i < n * 2; i++) {
      const st = i % n << 2 | (i >= n ? X.HALF : 0), e = X.bext(st), mesh = new T.InstancedMesh(keep(new T.BoxGeometry(e[0] * 2, e[1] * 2, e[2] * 2)), mat, cap);
      for (let j = 0; j < cap; j++) { mesh.setMatrixAt(j, m4.makeScale(0, 0, 0)); mesh.setColorAt(j, col.set(0xffffff)); }
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'Bunker blocks ' + i;
      g.add(mesh); meshes.push(mesh);
    }
    g.userData = { meshes };
    g.set = function (blocks) {
      for (const m of meshes) m.count = 0;
      for (const k of blocks) {
        const st = k[1], kind = st >> 2 & 15, m = meshes[kind + (st & X.HALF ? n : 0)];
        if (!m || m.count >= m.instanceMatrix.count) continue;
        p.set(k[2], k[3], k[4]); q.set(k[5], k[6], k[7], k[8]); m4.compose(p, q, sc); m.setMatrixAt(m.count, m4);
        const v = .9 + ((k[0] * 37) % 11) / 55;
        col.copy(tint[st >> 6 & 3] || tint[0]).multiplyScalar(st & 1 ? v * .62 : v); m.setColorAt(m.count, col); m.count++;
      }
      for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    };
    return g;
  };

  // ---------- blocks ----------
  // One block in a cell one unit across, centred on 0. Its direction (a fin's span, a nose cone's point, a motor's
  // exhaust) is built along +y and turned to the block's d; blocks with no direction lie along the missile, nose -z.
  const DRAW = V.CELL = .75;   // metres a cell is drawn at in flight: bigger than life, so they read from far away
  const COL = { dark: 0x30343a, steel: 0x58606b, white: 0xf0ece2, red: 0xd9452b, amber: 0xffb22e, copper: 0xc8743a, blue: 0x3d7bd9, glass: 0x7fe3ff, olive: 0x6f7a4c };
  const geo = {};
  const G = (key, make) => geo[key] || (geo[key] = keep(make()));
  const along = g => g.rotateX(Math.PI / 2);   // cylinders lie along z
  V.shared = g => own.includes(g);
  V.block = function (k, d, color) {
    const K = X.BLOCKS[k], g = new T.Group(), key = K ? K.key : 'tube';
    const add = (geom, c, x, y, z) => { const m = new T.Mesh(geom, lambert(c)); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    const box = (w, h, dd) => G('b' + w + h + dd, () => new T.BoxGeometry(w, h, dd));
    const cyl = (r1, r2, h, n) => G('c' + r1 + r2 + h, () => along(new T.CylinderGeometry(r1, r2, h, n || 12)));
    const up = (r1, r2, h, n) => G('u' + r1 + r2 + h, () => new T.CylinderGeometry(r1, r2, h, n || 12));
    if (key === 'core') {
      add(box(.86, .86, .86), COL.dark); add(box(.9, .3, .9), color);
      add(cyl(.2, .2, .1), COL.glass, 0, .12, -.46); add(box(.5, .08, .08), COL.amber, 0, -.25, -.45);
    } else if (key === 'tube') { add(cyl(.4, .4, 1), color); add(cyl(.42, .42, .1), COL.dark, 0, 0, .44); }
    else if (key === 'tank') { add(cyl(.45, .45, .96), COL.white); for (const z of [-.3, .3]) add(cyl(.46, .46, .12), color, 0, 0, z); }
    else if (key === 'motor' || key === 'big' || key === 'booster') {
      const r = key === 'big' ? .47 : key === 'booster' ? .34 : .38;
      if (key === 'booster') { add(up(r, r, .7), COL.white, 0, -.12); add(up(r * 1.02, r * 1.02, .12), COL.amber, 0, -.25); add(G('bn', () => new T.ConeGeometry(.34, .25, 12).rotateX(Math.PI)), COL.red, 0, -.55); }
      else add(up(r, r, .6), COL.dark, 0, -.18);
      add(up(r * 1.05, r * .5, .32), COL.steel, 0, .3);
      add(up(r * .6, r * .6, .03), COL.amber, 0, .46);
    } else if (key === 'fin' || key === 'canard') {
      const big = key === 'fin', fg = G(key, () => {
        const b = new T.BoxGeometry(big ? .06 : .05, big ? .9 : .55, big ? .9 : .5), p = b.attributes.position;
        // sweep the tip back and narrow it
        for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) * .5 + (big ? .25 : .12));
        b.computeVertexNormals(); return b.translate(0, big ? -.05 : -.22, 0);
      });
      add(fg, big ? color : COL.amber);
      if (big) add(box(.08, .12, .3), COL.amber, 0, .36, .38);
    } else if (key === 'nose') { add(G('nose', () => new T.ConeGeometry(.42, .95, 14)), COL.white); add(G('tip', () => new T.ConeGeometry(.12, .27, 10)), COL.red, 0, .34); }
    else if (key === 'armour') { add(box(.96, .96, .96), COL.steel); for (const s of [-1, 1]) add(box(1, .12, .12), COL.dark, 0, s * .3, 0); }
    else if (key === 'he') { add(cyl(.42, .42, .9), COL.red); add(cyl(.43, .43, .12), COL.amber, 0, 0, -.25); }
    else if (key === 'shaped') { add(cyl(.42, .42, .6), COL.olive, 0, 0, .18); add(G('sh', () => new T.ConeGeometry(.42, .45, 12).rotateX(-Math.PI / 2)), COL.copper, 0, 0, -.3); }
    else if (key === 'cluster') { add(cyl(.42, .42, .9), COL.olive); const s = G('cs', () => new T.SphereGeometry(.13, 8, 6)); for (const [x, y] of [[.36, .2], [-.36, .2], [0, -.4], [.3, -.3], [-.3, -.3]]) add(s, COL.amber, x, y, 0); }
    else if (key === 'emp') { add(cyl(.4, .4, .9), COL.blue); add(G('coil', () => new T.TorusGeometry(.42, .07, 6, 16)), COL.amber, 0, 0, -.15); add(G('coil', () => new T.TorusGeometry(.42, .07, 6, 16)), COL.amber, 0, 0, .15); }
    else if (key === 'flare') { add(box(.5, .3, .7), COL.dark, 0, -.32); for (const x of [-.12, .12]) add(up(.08, .08, .2), COL.amber, x, -.1, 0); }
    else if (key === 'brake') { add(box(.75, .07, .75), COL.steel, 0, -.42); add(box(.12, .2, .12), COL.dark, 0, -.32, .25); }
    if (K && (K.face || K.axis) && d !== undefined) g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...X.DIRS[d]));
    g.userData = { key, motor: !!(K && K.motor) };
    return g;
  };
  // Move a block's meshes into a parent, cell (x, y, z) scaled by s, so the parent can be baked into one mesh
  function settle(parent, part, x, y, z, s) {
    part.position.set(x * s, y * s, z * s); part.scale.setScalar(s); part.updateMatrix();
    for (const c of part.children.slice()) { c.updateMatrix(); c.matrix.premultiply(part.matrix); c.matrix.decompose(c.position, c.quaternion, c.scale); parent.add(c); }
  }
  // A flame behind a motor: a cone of light along the exhaust
  function flame(r) {
    const m = new T.Mesh(G('flame', () => new T.ConeGeometry(1, 1, 10, 1, true).translate(0, .5, 0).rotateX(Math.PI / 2)), new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false }));
    m.scale.set(r, r, 2.4); m.name = 'flame'; return m;
  }
  // A whole missile from its design. The model's origin is the centre of mass, so it turns about the right point.
  // userData: flames (each { m, boost }), stage (the blocks that drop off with the boosters), L (length).
  V.missile = function (d, color, cell) {
    const s = cell || DRAW, g = new T.Group(), body = new T.Group(), stage = new T.Group(), com = d.com.map(v => v / X.CELL), drop = new Set(d.drop), flames = [];
    g.add(body, stage);
    let lo = 0, hi = 0;
    d.blocks.forEach((b, i) => {
      const part = V.block(b.k, b.d, color), K = X.BLOCKS[b.k], x = b.x - com[0], y = b.y - com[1], z = b.z - com[2];
      if (K.motor) {
        const f = flame(K.key === 'big' ? .45 : .34), dir = X.DIRS[b.d];
        f.position.set((x + dir[0] * .5) * s, (y + dir[1] * .5) * s, (z + dir[2] * .5) * s); f.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...dir)); f.scale.multiplyScalar(s);
        (drop.has(i) ? stage : body).add(f); flames.push({ m: f, boost: K.key === 'booster', len: f.scale.z });
      }
      settle(drop.has(i) ? stage : body, part, x, y, z, s);
      lo = Math.min(lo, z); hi = Math.max(hi, z);
    });
    LM.Art.bakeParts(body); LM.Art.bakeParts(stage);
    g.userData = { flames, stage, body, L: (hi - lo + 1) * s };
    g.rotation.order = 'YXZ';
    return g;
  };
  // An interceptor from a heat-seeker battery
  V.seeker = function () {
    const g = new T.Group(), white = lambert(0xf2efe6), red = lambert(0xd9452b);
    const c = (r1, r2, len, z, mat) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, len, 10), mat); m.rotation.x = Math.PI / 2; m.position.z = z; g.add(m); return m; };
    c(.2, .2, 1.8, 0, white); c(.02, .2, .6, -1.2, red).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.BoxGeometry(.04, .45, .4), red), a = i * Math.PI / 2; f.position.set(Math.cos(a) * .35, Math.sin(a) * .35, .7); f.rotation.z = a - Math.PI / 2; g.add(f); }
    LM.Art.bakeParts(g);
    const fl = flame(.18); fl.position.z = .9; g.add(fl);
    g.userData = { flames: [{ m: fl, boost: false, len: fl.scale.z }], L: 1.8 };
    g.rotation.order = 'YXZ';
    return g;
  };
  // Loose blocks from a missile that blew up or dropped its booster: a mesh each, at their place in the world.
  // m: the missile's drawn group. which: indices into d.blocks.
  V.debris = function (d, color, g, which) {
    const s = DRAW, com = d.com.map(v => v / X.CELL), out = [], p = new T.Vector3();
    g.updateMatrixWorld(true);
    for (const i of which) {
      const b = d.blocks[i], part = V.block(b.k, b.d, color), o = new T.Group();
      settle(o, part, 0, 0, 0, s); LM.Art.bakeParts(o);
      p.set((b.x - com[0]) * s, (b.y - com[1]) * s, (b.z - com[2]) * s).applyMatrix4(g.matrixWorld);
      o.position.copy(p); o.quaternion.copy(g.quaternion);
      out.push({ o, rx: (b.x - com[0]), ry: (b.y - com[1]), rz: (b.z - com[2]) });
    }
    return out;
  };

  // A dot that stays the same size on screen, so a missile can be found from far away
  const dotTex = (() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    if (x && x.createRadialGradient) { const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
    return new T.CanvasTexture(c);
  })();
  V.glow = function (color, size) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: dotTex, color, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }));
    s.userData.size = size || .012; s.renderOrder = 6;
    return s;
  };
  V.ring = function (color) {
    const m = new T.Mesh(new T.RingGeometry(.8, 1, 24), new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthTest: false, depthWrite: false, side: T.DoubleSide }));
    m.renderOrder = 7; return m;
  };
  // A fading line behind something that moves
  V.trail = function (color, n) {
    const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setDrawRange(0, 0);
    const line = new T.Line(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .75, depthWrite: false }));
    line.frustumCulled = false;
    line.userData = { pts: [], n, base: new T.Color(color), fade: new T.Color(0xdde4ea) };
    return line;
  };
  V.pushTrail = function (line, x, y, z) {
    const u = line.userData; u.pts.push([x, y, z]); if (u.pts.length > u.n) u.pts.shift();
    V.drawTrail(line);
  };
  V.drawTrail = function (line) {
    const u = line.userData, P = line.geometry.attributes.position.array, Cc = line.geometry.attributes.color.array, c = new T.Color(), k = u.pts.length;
    for (let i = 0; i < k; i++) { const p = u.pts[i], j = i * 3; P[j] = p[0]; P[j + 1] = p[1]; P[j + 2] = p[2]; c.copy(u.fade).lerp(u.base, i / Math.max(1, k - 1)); Cc[j] = c.r; Cc[j + 1] = c.g; Cc[j + 2] = c.b; }
    line.geometry.attributes.position.needsUpdate = line.geometry.attributes.color.needsUpdate = true; line.geometry.setDrawRange(0, k);
  };
  V.dispose = function (root) {
    if (root) root.traverse(o => { if (o.geometry && !own.includes(o.geometry)) o.geometry.dispose(); if (o.material && !own.includes(o.material)) { if (o.material.map && o.material.map !== dotTex) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); });
  };
  V.freeAll = function () { for (const x of own) x.dispose(); own.length = 0; for (const k in geo) delete geo[k]; };
})();
