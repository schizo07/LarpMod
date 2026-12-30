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
    for (let v = -560; v < -250; v += 22) a.push(v);
    for (let v = -250; v <= 250; v += 3) a.push(v);
    for (let v = 272; v <= 560; v += 22) a.push(v);
    return a;
  }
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
    const m = new T.Mesh(keep(new T.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2)), keep(new T.MeshPhongMaterial({ color: 0x2f78a6, transparent: true, opacity: .8, shininess: 60, specular: 0x9fd4ff, depthWrite: false })));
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
      const x = (rng() - .5) * 440, z = (rng() - .5) * 440, h = X.ground(x, z);
      if (h < 3 || h > 60 || Math.hypot(X.ground(x + 2, z) - X.ground(x - 2, z), X.ground(x, z + 2) - X.ground(x, z - 2)) > 2.2) continue;
      if (X.BUNKERS.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 26)) continue;
      spots.push([x, h, z, .8 + rng() * .7]);
    }
    const top = new T.InstancedMesh(keep(new T.ConeGeometry(2.4, 7, 7)), keep(lambert(0x3f6b34)), spots.length);
    const stem = new T.InstancedMesh(keep(new T.CylinderGeometry(.35, .45, 2.4, 5)), keep(lambert(0x6a4b32)), spots.length);
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3();
    spots.forEach(([x, y, z, k], i) => {
      s.set(k, k, k); p.set(x, y + 5.5 * k, z); m.compose(p, q, s); top.setMatrixAt(i, m);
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
  const B = X.BUNKER;
  V.bunker = function (slot, color, def) {
    const [x, y, z] = X.bunkerAt(slot), g = new T.Group(), box = (new T.BoxGeometry(1, 1, 1)), paint = (lambert(color));
    const part = (w, h, d, px, py, pz, mat) => { const m = new T.Mesh(box, mat); m.scale.set(w, h, d); m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
    const concrete = (lambert(0x9a9b94)), dark = (lambert(0x55574f));
    part(B.half * 2, B.tall - 1.2, B.half * 2, 0, (B.tall - 1.2) / 2 - .6, 0, concrete);
    part(B.half * 2 - 2.4, 1.6, B.half * 2 - 2.4, 0, B.tall - 1, 0, concrete);
    part(B.half * 2 + .3, .9, B.half * 2 + .3, 0, B.tall - 2.6, 0, paint);      // the band in your colour
    part(4.2, .3, 3.2, -2.6, B.tall - .2 + .05, 2.4, dark);                        // the silo hatch
    part(6, .6, 1.2, 0, .9, B.half + .5, dark);                                     // the firing slit's sill
    // a flag
    part(.18, 7, .18, B.half - .6, B.tall + 2.4, -B.half + .6, dark);
    part(2.4, 1.4, .1, B.half - .6 + 1.3, B.tall + 5.1, -B.half + .6, paint);
    // the turret: turns about y, its guns tilt about x
    const turn = new T.Group(); turn.position.set(0, B.top - .4, 0); g.add(turn);
    const tilt = new T.Group(); tilt.position.y = .9; turn.add(tilt);
    const add = (p, w, h, d, px, py, pz, mat) => { const m = new T.Mesh(box, mat); m.scale.set(w, h, d); m.position.set(px, py, pz); p.add(m); return m; };
    add(turn, 3.2, .9, 3.2, 0, 0, 0, dark);
    const kind = X.DEFS[def] ? X.DEFS[def].key : 'flak';
    if (kind === 'flak') { add(tilt, 2.2, 1.3, 1.8, 0, 0, 0, paint); for (const s of [-.45, .45]) add(tilt, .26, .26, 3.6, s, .15, -2.4, dark); }
    else if (kind === 'auto') {
      add(tilt, 2, 1.6, 2, 0, .2, 0, concrete); add(tilt, .3, .3, 2.8, 0, .2, -2.2, dark);
      const dish = new T.Mesh((new T.CylinderGeometry(.9, .2, .35, 10)), paint); dish.rotation.x = Math.PI / 2 - .4; dish.position.set(0, 1.6, .5); tilt.add(dish);
    } else { add(tilt, 2.6, .5, 2.2, 0, -.2, 0, dark); for (const s of [-.6, .6]) for (const h of [.3, .85]) add(tilt, .45, .45, 2.4, s, h, -.3, paint); }
    g.position.set(x, y, z);
    g.userData = { turn, tilt, kind, slot };
    return g;
  };

  // ---------- missiles ----------
  // Built along -z, nose first. Bigger than life so they read from a bunker 200 m away.
  V.missile = function (parts, color, seeker) {
    const g = new T.Group(), body = g;
    const paint = (lambert(color)), white = (lambert(0xf2efe6)), dark = (lambert(0x3a3d40)), red = (lambert(0xd9452b));
    const [b, , f, a, x] = seeker ? [0, 0, 0, 0, -1] : parts;
    const r = seeker ? .2 : [.36, .46, .56][b], L = seeker ? 1.8 : [3.2, 3.8, 4.4][b];
    const cyl = (r1, r2, len, z, mat) => { const m = new T.Mesh((new T.CylinderGeometry(r1, r2, len, 10)), mat); m.rotation.x = Math.PI / 2; m.position.z = z; body.add(m); return m; };
    cyl(r, r, L, 0, seeker ? white : paint);
    const big = x === 2;
    cyl(.02, big ? r * 1.25 : r, big ? 1.4 : 1.1, -L / 2 - (big ? .7 : .55), big ? red : seeker ? red : white).rotation.x = -Math.PI / 2;
    if (a > 0) for (let k = 0; k < a + 1; k++) cyl(r * 1.13, r * 1.13, .32, -L / 2 + .7 + k * (L - 1.4) / Math.max(1, a), dark);
    if (x === 3) cyl(r * 1.2, r * 1.2, L * .4, .1, white);
    if (x === 1) { const p = cyl(r * .45, r * .45, L * .5, .3, dark); p.position.y = -r - .2; }
    if (x === 0) for (const s of [-1, 1]) { const p = new T.Mesh((new T.BoxGeometry(.18, .3, .6)), red); p.position.set(s * (r + .08), 0, .6); body.add(p); }
    const span = seeker ? .4 : [.55, .8, 1.15][f], fin = (new T.BoxGeometry(.06, span, .9));
    for (let k = 0; k < 4; k++) {
      const p = new T.Mesh(fin, seeker ? red : dark), ang = k * Math.PI / 2 + Math.PI / 4;
      p.position.set(Math.cos(ang) * (r + span / 2), Math.sin(ang) * (r + span / 2), L / 2 - .5); p.rotation.z = ang - Math.PI / 2; body.add(p);
    }
    if (!seeker && f > 0) for (const s of [-1, 1]) { const p = new T.Mesh((new T.BoxGeometry(span * .8, .05, .5)), dark); p.position.set(s * (r + span * .4), 0, -L / 2 + .9); body.add(p); }
    // the flame: a cone of light behind the nozzle
    const flame = new T.Mesh((new T.ConeGeometry(r * .9, 2.6, 10, 1, true)), (new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false })));
    flame.rotation.x = -Math.PI / 2; flame.position.z = L / 2 + 1.3; body.add(flame);
    g.userData = { flame, L };
    g.rotation.order = 'YXZ';
    return g;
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
  V.freeAll = function () { for (const x of own) x.dispose(); own.length = 0; };
})();
