// Bomb Brawl scenery and models: toy-block arenas over soft rocks, bombs, boxes, flags and ice cubes.
// Arena blocks are drawn from the same list the physics uses, cut into chunky pieces, so what you see is what you hit.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, X = LM.Bomb, T = window.THREE, Clay = LM.Brawl.Clay;
  const V = X.View = {};
  const TEAM = V.TEAM = { red: 0xf0604d, blue: 0x4f9bf0, us: 0x6fd08c, foe: 0xffa23a, '': 0xfff1cf };
  const col = new T.Color(), tone = (c, k) => { col.set(c); col.r = Math.min(1, col.r * k); col.g = Math.min(1, col.g * k); col.b = Math.min(1, col.b * k); return [col.r, col.g, col.b]; };

  // ---------- building with blocks ----------
  // Collects chamfered boxes into one mesh per texture. Corners are shaved, so every block catches the light.
  class Blocks {
    constructor() { this.sets = {}; }
    add(kind, color, c, h, ax, r) {
      const S = this.sets[kind] || (this.sets[kind] = { p: [], n: [], u: [], c: [] }), b = Math.min(.09, h[0] * .3, h[1] * .3, h[2] * .3), rgb = tone(color, 1), lit = tone(color, 1.22), ou = r() * 3, ov = r() * 3;
      const at = (x, y, z) => [c[0] + ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, c[1] + ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, c[2] + ax[0][2] * x + ax[1][2] * y + ax[2][2] * z], dir = (x, y, z) => { const L = Math.hypot(x, y, z); x /= L; y /= L; z /= L; return [ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, ax[0][2] * x + ax[1][2] * y + ax[2][2] * z]; };
      const face = (pts, n, k, uv) => {   // a flat convex outline, wound to face n
        const [p, q, s] = pts, cx = (q[1] - p[1]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[1] - p[1]), cy = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]), cz = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
        if (cx * n[0] + cy * n[1] + cz * n[2] < 0) pts = pts.slice().reverse();
        const N = dir(...n);
        for (let i = 1; i < pts.length - 1; i++) for (const v of [pts[0], pts[i], pts[i + 1]]) { S.p.push(...at(...v)); S.n.push(...N); S.u.push(v[uv[0]] * .5 + ou, v[uv[1]] * .5 + ov); S.c.push(...k); }
      };
      const [X1, Y1, Z1] = h, a = X1 - b, d = Y1 - b, e = Z1 - b;
      for (const s of [-1, 1]) {
        face([[-a, s * Y1, -e], [a, s * Y1, -e], [a, s * Y1, e], [-a, s * Y1, e]], [0, s, 0], rgb, [0, 2]);
        face([[s * X1, -d, -e], [s * X1, d, -e], [s * X1, d, e], [s * X1, -d, e]], [s, 0, 0], rgb, [2, 1]);
        face([[-a, -d, s * Z1], [a, -d, s * Z1], [a, d, s * Z1], [-a, d, s * Z1]], [0, 0, s], rgb, [0, 1]);
        for (const q of [-1, 1]) {
          const k = s > 0 ? lit : rgb;
          face([[-a, s * Y1, q * e], [a, s * Y1, q * e], [a, s * d, q * Z1], [-a, s * d, q * Z1]], [0, s, q], k, [0, 2]);
          face([[q * a, s * Y1, -e], [q * a, s * Y1, e], [q * X1, s * d, e], [q * X1, s * d, -e]], [q, s, 0], k, [2, 0]);
          face([[s * a, -d, q * Z1], [s * a, d, q * Z1], [s * X1, d, q * e], [s * X1, -d, q * e]], [s, 0, q], rgb, [0, 1]);
          for (const w of [-1, 1]) face([[s * a, w * Y1, q * e], [s * X1, w * d, q * e], [s * a, w * d, q * Z1]], [s, w, q], w > 0 ? lit : rgb, [0, 2]);
        }
      }
      return this;
    }
    // One solid cut into pieces no longer than `piece`, laid like bricks. The outline and top stay exactly where they are.
    solid(s, r, piece) {
      const n = s.h.map((v, i) => Math.max(1, Math.round(v * 2 / (i === 1 ? piece * .62 : piece)))), g = .012;
      for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
        const cuts = [0]; for (let i = 1; i < n[0]; i++) cuts.push((i + ((j + k) % 2 ? .22 : -.22) * (n[0] > 1 ? 1 : 0)) / n[0]); cuts.push(1);
        for (let i = 0; i < n[0]; i++) {
          const w = (cuts[i + 1] - cuts[i]) * s.h[0], x = (cuts[i] + cuts[i + 1] - 1) * s.h[0], y = ((j + .5) / n[1] * 2 - 1) * s.h[1], z = ((k + .5) / n[2] * 2 - 1) * s.h[2], A = s.ax;
          const c = [0, 1, 2].map(v => s.c[v] + A[0][v] * x + A[1][v] * y + A[2][v] * z);
          this.add(TEX[s.k] || 'wood', tone2(s.tint, .9 + r() * .2), c, [w - g, s.h[1] / n[1] - (j < n[1] - 1 ? g : 0), s.h[2] / n[2] - g], A, r);
        }
      }
    }
    meshes(own) {
      return Object.keys(this.sets).map(k => {
        const S = this.sets[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(S.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(S.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(S.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(S.c, 3));
        const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: k === 'plain' ? null : E.surfaceTexture(k) })); own.push(m.material); m.castShadow = m.receiveShadow = true; return m;
      });
    }
  }
  const STRAIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], TEX = { wood: 'wood', stone: 'stone', snow: 'snow', ice: 'plain', sugar: 'plain', felt: 'carpet', trim: 'wood', net: 'plain' };
  const tone2 = (c, k) => { tone(c, k); return col.getHex(); };

  // ---------- what lies below and around ----------
  const LAND = {
    yard: { rock: [0x4a3b45, 0x5b4650, 0x3a3038, 0x6a5250], floor: 0x231b20, y: -4.4 },
    mist: { rock: [0x8c7a4c, 0xa08a55, 0x6f6a45, 0x76804a], floor: 0xb08c4c, y: -3.2, mist: 0xffe2a0 },
    rink: { rock: [0x574a63, 0x6b5a70, 0x453b52], floor: 0x2a2431, y: -3.4 },
    quilt: { rock: [0xc78aa0, 0x8f7fc0, 0xe0b48c, 0x7fa6b8], floor: 0x4b3a62, y: -3.2, soft: 1 },
    frost: { rock: [0xc6dbe6, 0xdcebf2, 0xa9c8d8], floor: 0x2f6d8f, y: -1.5, sea: 1 },
    table: { rock: [0x6d4350, 0x865460, 0x55333f], floor: 0x3a2632, y: -4.6 },
  };
  function around(g, a, r, own) {
    const L = LAND[a.scene], [x0, x1, , , z0, z1] = a.view, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const base = new T.Mesh(new T.CircleGeometry(95, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: L.floor })); base.position.set(cx, L.y - (L.sea ? 0 : 1.1), cz); base.receiveShadow = true; own.push(base.material); g.add(base);
    // rounded boulders: a lumpy ball, squashed and turned
    const geo = new T.IcosahedronGeometry(1, E.mobile ? 1 : 2), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = L.soft ? 1 : 1 + .13 * Math.sin(x * 4.1 + z * 2.3) * Math.cos(y * 3.7 + x); P.setXYZ(i, x * k, y * k, z * k); } geo.computeVertexNormals();
    const spots = []; const n = E.mobile ? 90 : 170;
    for (let i = 0; i < n * 3 && spots.length < n; i++) {
      const t = r() * 6.283, k = .15 + Math.sqrt(r()) * 1.35, x = cx + Math.cos(t) * W * .72 * k, z = cz + Math.sin(t) * D * .95 * k - 1.5, s = .7 + r() * 1.7;
      const top = L.y - .7 + s * .7, over = a.solids.some(q => !q.hide && q.lo[1] < top + .5 && x > q.lo[0] - s && x < q.hi[0] + s && z > q.lo[2] - s && z < q.hi[2] + s && top > q.lo[1] - .1);
      if (over || (L.sea && r() < .5)) continue; spots.push([x, L.y - .75, z, s]);
    }
    const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: 0xffffff }), spots.length), o = new T.Object3D(); own.push(m.material);
    spots.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(r() * .5, r() * 6, r() * .5); o.scale.set(s * (1 + r() * .5), s * (L.sea ? .35 : .72), s * (1 + r() * .3)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(L.rock[Math.floor(r() * L.rock.length)]).multiplyScalar(.85 + r() * .3)); });
    m.receiveShadow = true; m.castShadow = false; g.add(m);
    const drift = [];
    if (L.mist) {   // glowing banks of mist between the islets
      const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.5, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
      const map = new T.CanvasTexture(c), mat = new T.MeshBasicMaterial({ map, color: L.mist, transparent: true, opacity: .42, depthWrite: false, fog: false }); own.push(map, mat); const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      for (let i = 0; i < 26; i++) { const p = new T.Mesh(plane, mat), s = 7 + r() * 9; p.scale.set(s * 1.6, 1, s); p.position.set(cx + (r() - .5) * W * 1.7, -2.3 + r() * 1.2, cz + (r() - .5) * D * 1.6); p.userData = { x: p.position.x, k: r() * 6, v: .2 + r() * .3 }; g.add(p); drift.push(p); }
    }
    return drift;
  }

  // ---------- painted floors ----------
  // Flat shapes a hair above the floor. y is the floor height.
  function painter(g, own) {
    const mats = {}; const mat = (c, o) => { const k = c + '|' + o; if (!mats[k]) { mats[k] = new T.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }); own.push(mats[k]); } return mats[k]; };
    let lift = .006; const put = (geo, c, o, x, y, z, ry) => { const m = new T.Mesh(geo, mat(c, o === undefined ? 1 : o)); m.position.set(x, y + (lift += .0004), z); m.rotation.y = ry || 0; m.receiveShadow = true; m.renderOrder = 1; g.add(m); return m; };
    return {
      rect: (x, y, z, w, d, c, o, ry) => put(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, o, x, y, z, ry),
      ring: (x, y, z, r1, r2, c, o, from, len) => put(new T.RingGeometry(r1, r2, 44, 1, from || 0, len || 6.2832).rotateX(-Math.PI / 2), c, o, x, y, z),
      arrow: (x, y, z, s, ry, c, o) => put(new T.CircleGeometry(s, 3).rotateX(-Math.PI / 2), c, o, x, y, z, ry),
    };
  }
  const SCENE = {
    bbrink(g, a, P) {
      const red = 0xd2524a, blue = 0x3e78c8; P.rect(0, 0, 0, .16, 10.6, red); P.ring(0, 0, 0, 1.72, 1.86, blue); P.ring(0, 0, 0, 0, .17, blue);
      for (const s of [-1, 1]) { P.rect(s * 3.3, 0, 0, .2, 10.6, blue); P.rect(s * 8.28, 0, 0, .09, 9.6, red); P.ring(s * 8.28, 0, 0, 0, 1.75, s < 0 ? 0xf3b3a6 : 0xa9cbf2, .8, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI); P.ring(s * 8.28, 0, 0, 1.72, 1.8, red, 1, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI); for (const q of [-1, 1]) { P.ring(s * 5.7, 0, q * 3, .92, 1.02, red); P.ring(s * 5.7, 0, q * 3, 0, .13, red); } }
      const r = X.rng(4); for (let i = 0; i < 34; i++) { const k = 1.2 + r() * 2.6; P.ring((r() - .5) * 15, 0, (r() - .5) * 6, k, k + .025, 0xffffff, .55, r() * 6, .4 + r() * .7); }   // skate marks
      // a crate of blocks holds the rink
      const B = new Blocks(), q = X.rng(9), C = [0xc58d52, 0xe2b579, 0xa9743f, 0xd9a262, 0x8a5a38];
      for (let x = -13; x <= 13; x += 2.2) for (const s of [-1, 1]) for (let j = 0; j < (s < 0 ? 2 : 1); j++) B.add('wood', C[Math.floor(q() * 5)], [x + (j ? .9 : 0), -.55 + j * 1.15 - (s > 0 ? .45 : 0), s * 7.05], [1.07, .55, 1], STRAIGHT, q);
      for (let z = -4.6; z <= 5; z += 2.3) for (const s of [-1, 1]) for (let j = 0; j < 2; j++) B.add('wood', C[Math.floor(q() * 5)], [s * (12.15 + j * .15), -.55 + j * 1.15 - .2, z + j * .4], [1.05, .55, 1.12], STRAIGHT, q);
      return B;
    },
    bbquilt(g, a, P) {
      const C = [0x7fb066, 0x6aa05c, 0x8cbb72, 0x5f9668];
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) P.rect(-8.4 + i * 2.4, 0, -4 + j * 2.67, 2.34, 2.6, C[(i + j * 3) % 4]);
      for (const s of [-1, 1]) { P.rect(s * 10.8, 0, 0, 2.35, 10.6, s < 0 ? 0xc65a50 : 0x4d80c4); for (let k = -4; k <= 4; k += 2) P.arrow(s * 10.8, 0, k, .5, s < 0 ? Math.PI : 0, 0xfff1d6, .8); P.rect(s * 9.6, 0, 0, .14, 10.6, 0xfff6e2); }
      for (let i = -3; i <= 3; i++) P.rect(i * 2.4, 0, 0, i ? .07 : .14, 10.6, 0xfff6e2, i ? .7 : 1); P.ring(0, 0, 0, 1.3, 1.4, 0xfff6e2);
    },
    bbtable(g, a, P) {
      P.ring(0, 0, 0, 2.4, 2.5, 0xf2d7a8, .8); P.ring(0, 0, 0, 4.9, 5, 0xf2d7a8, .5); P.ring(3.9, 0, 4.6, .55, .7, 0x6b3a22, .55); P.ring(-6.6, 0, -4, .6, .72, 0x6b3a22, .5);
      const c = new Clay(), pot = 0x6fa8a0;   // a tea set, out of reach behind the table
      c.ball(2.1, pot, 0, 0, 0, 1, .85, 1).tube(.75, .95, .3, 0xf3e6cf, 0, 1.75, 0).ball(.3, 0xe58d62, 0, 2.1, 0).ring(1.1, .22, pot, 2.4, .1, 0).add(new T.CylinderGeometry(.22, .5, 2.2, 10), pot, -2.4, .5, 0, 0, 0, .75);
      for (const [x, z] of [[6, .6], [-6.4, -.4]]) c.tube(1.3, .8, 1.6, 0xf3e6cf, x, -.6, z).tube(1.16, 1.16, .05, 0x8a5030, x, .2, z).ring(.5, .13, 0xf3e6cf, x + 1.45, -.5, z);
      const m = c.mesh(); m.position.set(0, -1.4, -9.8); g.add(m);
    },
    bbloop(g, a, P) { for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) P.rect(-.2 + i * .36, 0, 3.75 + j * .36, .36, .36, (i + j) % 2 ? 0x2a2227 : 0xfff3df); },
    bbfrost(g, a, P) {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 11; j++) P.rect(-.2 + i * .36, 0, 2.55 + j * .36, .36, .36, (i + j) % 2 ? 0x2c4a63 : 0xffffff);
      const c = new Clay(); for (const [x, z, s] of [[-11.8, -6.4, 1.1], [-13, -3, .8], [12, -5.8, 1.2], [13.2, -1.6, .9], [11.6, 4.6, .8]]) c.tube(.13 * s, .18 * s, .9 * s, 0x6b4a3a, x, -1.1, z).add(new T.ConeGeometry(1 * s, 1.5 * s, 8), 0x4f8f86, x, .1 * s, z).add(new T.ConeGeometry(.78 * s, 1.3 * s, 8), 0x68a99b, x, .9 * s, z).add(new T.ConeGeometry(.5 * s, 1 * s, 8), 0xe8f4f6, x, 1.7 * s, z); g.add(c.mesh());
    },
    bbisles(g) {   // paper lanterns on posts
      const c = new Clay(), glow = new T.MeshBasicMaterial({ color: 0xffd98a }); g.userData.own.push(glow); for (const [x, y, z] of [[-10.1, 0, 6.2], [10.1, 0, 6.2], [-10.1, 3, -6.2], [10.1, 3, -6.2], [-4.5, 2.1, -6.3], [4.5, 2.1, -6.3]]) { c.box(.12, 1.2, .12, 0x6a4630, x, y + .6, z).box(.42, .08, .42, 0x4b3226, x, y + 1.62, z).box(.42, .08, .42, 0x4b3226, x, y + 1.18, z); const m = new T.Mesh(new T.BoxGeometry(.32, .38, .32), glow); m.position.set(x, y + 1.4, z); g.add(m); } g.add(c.mesh());
    },
    bbyard(g) { const B = new Blocks(), r = X.rng(6), C = [0xcf5b46, 0x4a86c5, 0xe2b579, 0x7aa66a, 0xf0c04f]; for (const [x, y, z] of [[-12.4, -2, 5], [-12.8, -2.4, 1], [12.6, -2.2, 4.4], [12.9, -2, -.6], [-12, -1.6, -6], [12.2, -1.4, -6.4], [-5.8, -2.6, .4], [5.9, -2.7, .2]]) B.add('wood', C[Math.floor(r() * 5)], [x, y - .6, z], [1.1, 1, 1.05], [[Math.cos(x), 0, -Math.sin(x)], [0, 1, 0], [Math.sin(x), 0, Math.cos(x)]], r); return B; },
    bbcross(g, a, P) { P.ring(0, .7, 0, 1.05, 1.2, 0xffe3b0, .85); },
    bbswitch(g, a, P) { const p = a.path; for (let i = 0; i < p.length - 1; i++) { const [x, z, y] = p[i], [u, w, v] = p[i + 1], L = Math.hypot(u - x, w - z); if (Math.abs(y - v) > .2) continue; for (let k = 1.6; k < L - 1; k += 2.4) P.arrow(x + (u - x) * k / L, y, z + (w - z) * k / L, .3, Math.atan2(-(w - z), u - x), 0xfff0c8, .5); } const c = new Clay(); c.box(.3, 1.9, .3, 0x4a86c5, 10.85, .95, 3.7).box(.3, 1.9, .3, 0x4a86c5, 10.85, .95, 6.1).box(.34, .36, 2.9, 0xf0c04f, 10.85, 1.95, 4.9); g.add(c.mesh()); },
  };
  V.stage = function (a) {
    const g = new T.Group(), own = g.userData.own = [], r = X.rng(a.key.length * 977 + a.key.charCodeAt(2) * 31 + a.key.charCodeAt(3)), B = new Blocks();
    for (const s of a.solids) if (!s.hide && s.k !== 'net') B.solid(s, r, s.k === 'ice' ? 99 : s.k === 'felt' ? 99 : s.ramp ? .85 : s.k === 'stone' ? 2.2 : 1.9);
    const more = (SCENE[a.key] || (() => { }))(g, a, painter(g, own));
    for (const b of [B, more]) if (b) for (const m of b.meshes(own)) g.add(m);
    if (a.goals) for (const [x1, x2, z1, z2, t] of a.goals) g.add(V.net(x1, x2, z1, z2, TEAM[t], own));
    g.userData.drift = around(g, a, r, own);
    return g;
  };
  V.net = function (x1, x2, z1, z2, color, own) {
    const g = new T.Group(), c = new Clay(), mouth = x1 < 0 ? x2 : x1, back = x1 < 0 ? x1 : x2, h = 1.35, t = .07; z1 -= .08; z2 += .08;
    for (const z of [z1, z2]) c.tube(t, t, h, color, mouth, h / 2, z).tube(.045, .045, h * .8, color, back, h * .4, z).box(Math.hypot(back - mouth, h * .2), .08, .08, color, (mouth + back) / 2, h * .9, z, 0, 0, Math.atan2(h * .2, mouth - back) + (mouth < back ? Math.PI : 0));
    c.box(.13, .13, z2 - z1 + .13, color, mouth, h, (z1 + z2) / 2).box(.08, .08, z2 - z1, color, back, h * .8, (z1 + z2) / 2); g.add(c.mesh());
    const p = [], line = (a, b) => p.push(...a, ...b), n = 11; for (let i = 0; i <= n; i++) { const z = z1 + (z2 - z1) * i / n; line([mouth, h, z], [back, h * .8, z]); line([back, h * .8, z], [back, 0, z]); } for (let i = 1; i < 5; i++) { const y = h * .8 * i / 5, x = mouth + (back - mouth) * i / 5; line([back, y, z1], [back, y, z2]); line([x, h - h * .2 * i / 5, z1], [x, h - h * .2 * i / 5, z2]); for (const z of [z1, z2]) { line([mouth, y, z], [back, y, z]); line([x, 0, z], [x, h - h * .2 * i / 5, z]); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 }); own.push(m); g.add(new T.LineSegments(geo, m)); return g;
  };
  V.dispose = function (g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const m of g.userData.own || []) m.dispose(); };

  // ---------- small things ----------
  // Geometry is built once per kind and shared. Only the glowing tip is a separate mesh.
  const cache = {}, shared = (k, f) => cache[k] || (cache[k] = f()), copy = (k, f) => { const m = shared(k, f), n = new T.Mesh(m.geometry, m.material); n.castShadow = true; return n; };
  const BOMB = { normal: [0x2b2a38, 0x8b8798], sticky: [0x54b04a, 0xb6e86a], ice: [0x6fd0ee, 0xeafcff], impact: [0xe0483c, 0xffd23f], curse: [0x8a4fd0, 0xd9b6ff] };
  const lampOn = new T.MeshBasicMaterial({ color: 0xffe27a }), lampRed = new T.MeshBasicMaterial({ color: 0xff3b2a }), lampOff = new T.MeshBasicMaterial({ color: 0x5b2420 });
  V.lamps = { lampOn, lampRed, lampOff };
  V.bomb = function (type) {
    const g = new T.Group();
    if (type === 'tnt') {
      g.add(copy('tnt', () => { const c = new Clay(); for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) c.tube(.125, .125, .74, (x + z) % 2 ? 0xd8432f : 0xee5a3c, x * .245, 0, z * .245); for (const y of [-.2, .2]) c.box(.79, .11, .79, 0xf5e3b8, 0, y, 0); c.box(.32, .1, .32, 0x3a2f38, 0, .41, 0).tube(.02, .02, .22, 0xe9dcc0, 0, .53, 0); return c.mesh(); })); g.userData.lamp = null; return g;
    }
    if (type === 'mine') { g.add(copy('mine', () => { const c = new Clay(); c.tube(.24, .32, .16, 0x4a5a48, 0, -.08, 0).tube(.15, .19, .08, 0x7e9170, 0, .03, 0); for (let i = 0; i < 6; i++) { const a = i * 1.047; c.box(.1, .07, .1, 0xf0c04f, Math.cos(a) * .27, -.05, Math.sin(a) * .27, 0, -a, 0); } return c.mesh(); })); }
    else {
      const [base, trim] = BOMB[type] || BOMB.normal;
      g.add(copy('bomb' + type, () => {
        const c = new Clay(); c.ball(.3, base, 0, 0, 0).tube(.1, .12, .1, trim, 0, .29, 0).tube(.022, .022, .16, 0xe9dcc0, .02, .4, 0, 0, 0, -.25).ball(.07, 0xffffff, -.13, .16, .19, 1, .7, .5);
        if (type === 'sticky') for (let i = 0; i < 9; i++) { const a = i * 2.4, y = Math.cos(i * 1.3) * .2; c.ball(.09, trim, Math.cos(a) * .27, y, Math.sin(a) * .27); }
        if (type === 'ice') for (let i = 0; i < 8; i++) { const a = i * .785; c.add(new T.OctahedronGeometry(.1), trim, Math.cos(a) * .3, i % 2 ? .1 : -.1, Math.sin(a) * .3, 0, a, .4); }
        if (type === 'impact') for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 1 - (i + .5) / 5, q = Math.sqrt(1 - y * y); c.add(new T.ConeGeometry(.06, .17, 6), trim, Math.cos(a) * q * .34, y * .34, Math.sin(a) * q * .34, 0, -a, -Math.acos(y) + 0); }
        return c.mesh();
      }));
    }
    const lamp = new T.Mesh(shared('spark', () => new T.IcosahedronGeometry(.075, 0)), lampOn); lamp.position.set(type === 'mine' ? 0 : .05, type === 'mine' ? .1 : .49, 0); g.add(lamp); g.userData.lamp = lamp;
    return g;
  };
  // powerup cubes: a chunky block with a picture on every side
  const BOX = V.BOX = { triple: ['Triple bombs', 0xf0a53c], ice: ['Ice bombs', 0x5cc3ea], gloves: ['Boxing gloves', 0xe2503f], impact: ['Trigger bombs', 0xf4d143], sticky: ['Sticky bombs', 0x69bb4d], mine: ['Land mines', 0x6f7f69], shield: ['Shield', 0x5583e8], med: ['Med pack', 0xf6f1e6], curse: ['Curse!', 0x8a4fd0] };
  function icon(k) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'), hex = '#' + BOX[k][1].toString(16).padStart(6, '0'); q.fillStyle = hex; q.fillRect(0, 0, 96, 96); q.strokeStyle = 'rgba(40,24,40,.55)'; q.lineWidth = 9; q.strokeRect(4, 4, 88, 88);
    q.fillStyle = q.strokeStyle = k === 'med' ? '#dd3e3e' : '#fffaf0'; q.lineWidth = 9; q.lineCap = q.lineJoin = 'round'; const L = (...p) => { q.beginPath(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); }, O = (x, y, r) => { q.beginPath(); q.arc(x, y, r, 0, 6.3); q.fill(); };
    if (k === 'triple') { O(48, 32, 13); O(32, 60, 13); O(64, 60, 13); } else if (k === 'ice') for (let i = 0; i < 3; i++) { const a = i * 1.047 + .52; L([48 - Math.cos(a) * 28, 48 - Math.sin(a) * 28], [48 + Math.cos(a) * 28, 48 + Math.sin(a) * 28]); q.stroke(); }
    else if (k === 'gloves') { O(50, 40, 20); O(30, 46, 10); q.fillRect(38, 58, 26, 16); } else if (k === 'impact') { L([54, 20], [34, 52], [50, 52], [42, 78], [64, 42], [48, 42]); q.closePath(); q.fill(); } else if (k === 'sticky') { O(48, 40, 20); O(34, 60, 8); O(50, 70, 7); O(62, 58, 6); }
    else if (k === 'mine') { O(48, 48, 17); for (let i = 0; i < 8; i++) { const a = i * .785; L([48, 48], [48 + Math.cos(a) * 28, 48 + Math.sin(a) * 28]); q.stroke(); } } else if (k === 'shield') { L([48, 20], [72, 30], [68, 58], [48, 78], [28, 58], [24, 30]); q.closePath(); q.fill(); } else if (k === 'med') { q.fillRect(39, 22, 18, 52); q.fillRect(22, 39, 52, 18); }
    else { O(48, 42, 22); q.fillRect(36, 56, 24, 16); q.fillStyle = hex; O(39, 42, 6); O(57, 42, 6); }
    return new T.CanvasTexture(c);
  }
  V.box = k => { const m = shared('box' + k, () => new T.Mesh(new T.BoxGeometry(.66, .66, .66), new T.MeshLambertMaterial({ map: icon(k) }))), n = new T.Mesh(m.geometry, m.material); n.castShadow = true; return n; };
  V.thing = function (kind, team) {
    const g = new T.Group();
    if (kind === 'puck') g.add(copy('puck', () => new Clay().tube(.4, .4, .2, 0x1f1b26, 0, 0, 0).tube(.34, .34, .03, 0x4a4456, 0, .1, 0).mesh()));
    else if (kind === 'ball') g.add(copy('ball', () => { const c = new Clay(); c.ball(.36, 0xa9592f, 0, 0, 0, 1.35, .86, .86).box(.36, .03, .05, 0xfff3df, 0, .31, 0); for (const x of [-.12, 0, .12]) c.box(.03, .035, .15, 0xfff3df, x, .315, 0); for (const x of [-.3, .3]) c.ring(.245, .02, 0xfff3df, x, 0, 0, 0, Math.PI / 2, 0); return c.mesh(); }));
    else {
      g.add(copy('pole', () => new Clay().tube(.045, .045, 1.7, 0xf0d3a0, 0, .55, 0).ball(.09, 0xf0c04f, 0, 1.43, 0).tube(.24, .3, .1, 0x7d4f34, 0, -.33, 0).mesh())); const geo = shared('cloth', () => { const q = new T.PlaneGeometry(.95, .6, 6, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .475; p.setXYZ(i, u, p.getY(i) * (1 - u * .25), Math.sin(u * 6) * .07 * (u + .2)); } q.computeVertexNormals(); return q; });
      const cloth = new T.Mesh(geo, new T.MeshLambertMaterial({ color: TEAM[team] || TEAM[''], side: T.DoubleSide })); cloth.position.set(.03, 1.06, 0); cloth.castShadow = true; g.add(cloth); g.userData.cloth = cloth;
    }
    return g;
  };
  const cube = new T.MeshPhongMaterial({ color: 0x9fe2ff, transparent: true, opacity: .5, shininess: 60, depthWrite: false }), bubble = new T.MeshBasicMaterial({ color: 0x7fb4ff, transparent: true, opacity: .28, depthWrite: false }), hex = new T.MeshBasicMaterial({ color: 0xa45cff, transparent: true, opacity: .35, depthWrite: false, blending: T.AdditiveBlending });
  // One runner: a big-headed figure with a team ring, and the props for whatever state they are in.
  // From this far away the shared navy workwear hides whose figure it is, so its cloth takes most of the player's colour.
  const dyed = new Map(), _hue = new T.Color();
  function dye(geo, color) {
    const k = geo.uuid + color; let g = dyed.get(k); if (g) return g;
    dyed.set(k, g = geo.clone()); const C = g.attributes.color, hsl = {}; _hue.set(color).getHSL(hsl); const l = Math.max(.3, Math.min(.62, hsl.l * .82)), c = new T.Color().setHSL(hsl.h, hsl.s * .85, l);
    for (let i = 0; i < C.count; i++) { const x = C.getX(i), y = C.getY(i), z = C.getZ(i), m = Math.max(x, y, z); if (z <= x * 1.25 || m < .12 || m > .5) continue; const v = .55 + Math.min(.6, m * 1.6); C.setXYZ(i, c.r * v, c.g * v, c.b * v); }
    return g;
  }
  V.man = function (color, opts, team, size) {
    opts = Object.assign({}, opts); if (team === 'red' || team === 'blue') opts.hat = TEAM[team];
    const g = new T.Group(), tilt = new T.Group(), c = E.makeChar(color, opts), u = c.userData; g.add(tilt); tilt.add(c); c.traverse(o => { if (o.isMesh && o.geometry.attributes.color) o.geometry = dye(o.geometry, color); }); c.scale.setScalar(.98 * size); u.neck.scale.setScalar(1.42);
    const put = (geo, mat, x, y, z, to) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.visible = false; (to || g).add(m); return m; };
    const ring = put(shared('ring', () => new T.RingGeometry(.4, .52, 26).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ color: team === undefined ? color : TEAM[team], transparent: true, opacity: .85, depthWrite: false }), 0, .03, 0); ring.visible = true;
    const blob = shared('blob', () => new T.SphereGeometry(1, 14, 10)), glove = shared('gloveM', () => new T.MeshLambertMaterial({ color: 0xe2402f })), sore = shared('sore', () => new T.MeshLambertMaterial({ color: 0x9a3f74 })), gloves = ['elbL', 'elbR'].map(k => { const m = put(blob, glove, 0, -.34, 0, u[k]); m.scale.setScalar(.2); return m; });
    const bruise = [[-.13, .2, -.17], [.12, .28, -.17], [.02, .1, -.19]].map(p => { const m = put(blob, sore, ...p, u.neck); m.scale.set(.05, .045, .025); return m; });
    const ice = put(shared('icecube', () => new T.BoxGeometry(1.05, 1.75, 1.05)), cube, 0, .9, 0), dome = put(blob, bubble, 0, .85, 0), hexed = put(blob, hex, 0, .85, 0); dome.scale.setScalar(1.05); hexed.scale.setScalar(.95);
    g.userData = { char: c, u, tilt, ring, gloves, bruise, ice, dome, hexed, size };
    return g;
  };
})();
