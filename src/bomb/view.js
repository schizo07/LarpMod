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
      const S = this.sets[kind] || (this.sets[kind] = { p: [], n: [], u: [], c: [] }), b = Math.min(.145, h[0] * .3, h[1] * .3, h[2] * .3), rgb = tone(color, 1), lit = tone(color, 1.22), ou = r() * 3, ov = r() * 3;
      const at = (x, y, z) => [c[0] + ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, c[1] + ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, c[2] + ax[0][2] * x + ax[1][2] * y + ax[2][2] * z], dir = (x, y, z) => { const L = Math.hypot(x, y, z); x /= L; y /= L; z /= L; return [ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, ax[0][2] * x + ax[1][2] * y + ax[2][2] * z]; };
      // Wind each face after transforming it, including mirrored ramp bases.
      const [u,v,w]=ax,hand=u[0]*(v[1]*w[2]-v[2]*w[1])+u[1]*(v[2]*w[0]-v[0]*w[2])+u[2]*(v[0]*w[1]-v[1]*w[0]);
      const face = (pts, n, k, uv) => {   // a flat convex outline, wound to face n
        const [p, q, s] = pts, cx = (q[1] - p[1]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[1] - p[1]), cy = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]), cz = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
        if ((cx * n[0] + cy * n[1] + cz * n[2]) * hand < 0) pts = pts.slice().reverse();
        const N = dir(...n);
        for (let i = 1; i < pts.length - 1; i++) for (const v of [pts[0], pts[i], pts[i + 1]]) { const point=at(...v);
          // Identical displacement at shared edges keeps each little slab watertight.
          const clay=kind!=='wood' && kind!=='plain';
          if(clay && b>.035) point[1]+=.016*Math.sin(point[0]*3.1+point[2])*Math.cos(point[2]*2.7);
          S.p.push(...point);
          const normal=v.map((x,j)=>Math.sign(x)*Math.max(0,Math.abs(x)-h[j]+b));
          S.n.push(...(b>.025?dir(...normal):N)); S.u.push(v[uv[0]] * .5 + ou, v[uv[1]] * .5 + ov); S.c.push(...k); }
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
        const m = new T.Mesh(g, new T.MeshPhongMaterial({vertexColors:true,map:k==='plain'||k==='stone'?null:E.surfaceTexture(k),shininess:k==='plain'?32:9,specular:0x231c22})); own.push(m.material); m.castShadow = m.receiveShadow = true; return m;
      });
    }
  }
  const STRAIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], TEX = { wood: 'wood', stone: 'stone', snow: 'snow', ice: 'plain', sugar: 'plain', felt: 'carpet', trim: 'wood', net: 'plain' };
  const tone2 = (c, k) => { tone(c, k); return col.getHex(); };

  // ---------- what lies below and around ----------
  const LAND = {
    yard: { rock: [0x664093, 0x385991, 0x333567, 0x496e9d], floor: 0x272141, y: -4.4 },
    mist: { rock: [0x34978b, 0x327481, 0x285872, 0x413d83], floor: 0x346874, y: -3.2, mist: 0x92ffdd },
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
  // Theatre scenery sits outside the play volume. Keep the foreground open:
  // the high camera looks toward -Z. The rim and skyline cost two draws.
  function dress(g,a,r,own){
    const shell=new Clay(), lights=new Clay(), ink=0x252133, brass=0xffb84c, cream=0xffe5a8;
    const [,right,,,back]=a.view;
    const metal=0x465266, cold=0x79e9fa, red=0xbf4638;
    const bulb=(x,y,z,w,h,c)=>lights.box(w,h,.07,c,x,y,z);
    const beam=(x,y,z,X,Y,width,color)=>{
      shell.box(Math.hypot(X-x,Y-y),width,width,color,(x+X)*.5,(y+Y)*.5,z,0,0,Math.atan2(Y-y,X-x));
    };
    // Mortised end plates and worn paint at the outside corners only.
    for(const s of a.solids){
      if(!s.straight||s.wall||s.hide||s.ramp||s.k==='net'||s.h[0]<.58||s.h[2]<.52||s.hi[1]<-.45)continue;
      const [x,,z]=s.c,[w,,d]=s.h,y=s.hi[1];
      const edge=a.scene==='frost'||a.scene==='rink'?cold:a.scene==='quilt'?0xffdec7:brass;
      for(const sign of [-1,1]){
        const face=z+d*sign;
        if(a.solids.some(o=>o!==s&&!o.hide&&o.hi[1]>=y-.1&&x>=o.lo[0]&&x<=o.hi[0]&&face+.05*sign>=o.lo[2]&&face+.05*sign<=o.hi[2]))continue;
        shell.box(w*2-.15,.12,.04,ink,x,y-.14,face);
        for(const end of [-1,1]){
          const cx=x+end*(w-.34);
          shell.box(.56,.027,.14,ink,cx,y+.009,face-sign*.17);
          shell.box(.48,.03,.078,edge,cx,y+.013,face-sign*.17);
          shell.box(.36,.25,.046,metal,cx,y-.18,face);
          for(const side of [-1,1]) shell.box(.052,.062,.065,cream,cx+.104*side,y-.14,face);
        }
        if(w>2.4) for(let i=-1;i<=1;i++)shell.box(.16,.018,.25,edge,x+i*.29,y+.012,face-sign*.23,0,.42,0);
      }
    }
    // A ramp's width axis is reversed relative to the other solids.
    // Match the longitudinal paint to the sloped collision plane.
    const paint=new Blocks();
    for(const s of a.solids) if(s.ramp && !s.hide && s.h[0]>.53){
      const [u,n,b]=s.ax;
      for(const edge of [-1,1]){
        const at=(x,y,z)=>s.c.map((v,i)=>v+u[i]*x+n[i]*(s.h[1]+y)+b[i]*edge*(s.h[2]-z));
        paint.add('plain',ink,at(0,.008,.15),[s.h[0]-.045,.012,.104],s.ax,r);
        paint.add('plain',a.scene==='mist'?cream:brass,at(0,.025,.15),[s.h[0]-.07,.009,.052],s.ax,r);
        for(let i=0;i<3;i++)paint.add('plain',cream,at(-s.h[0]+.14+.17*i,.014,.34),[.042,.012,.1],s.ax,r);
      }
    }
    for(const mesh of paint.meshes(own)) g.add(mesh);
    function gantry(x,y,z,w){
      for(const s of [-1,1])shell.box(w+.25,.13,.35,metal,x,y+s*.34,z);
      const n=Math.ceil(w/.82);
      for(let i=0;i<n;i++)beam(x-w/2+i*w/n,y+(i%2?.32:-.32),z,x-w/2+(i+1)*w/n,y+(i%2?-.32:.32),.09,ink);
    }
    const Z=back-2.35;
    for(const side of [-1,1]){
      const x=side*(right+1.65);
      if(a.scene==='yard'){
        const rail=a.key==='bbswitch', mill=a.key==='bbcross', race=a.key==='bbloop';
        const color=side<0?0xb95632:0x398790;
        // Winding drums, sawmill frames, starting lamps and rail signals.
        const y=mill?3.8:2.3;
        for(const j of [-1,1])shell.box(.26,y+5,.38,metal,x+j*.67,(y-5)*.5,Z);
        for(let i=-4;i<y-1;i+=1.35)beam(x-.67,i,Z,x+.67,i+1.35,.13,color);
        gantry(x-side*1.6,y,Z,5.4);
        if(rail||race){
          for(let j=0;j<3;j++){
            const bx=x-side*(1.2+j*.83);
            shell.box(.8,.87,.4,ink,bx,y-.75,Z);
            lights.tube(.24,.24,.09,[0xff5841,brass,0x59f8ac][j],bx,y-.75,Z+.24,Math.PI/2);
          }
          for(let j=0;j<9;j++)shell.box(.63,.33,.2,j%2?cream:ink,x-side*j*.63,y+.56,Z);
        }else{
          const hx=x-side*3.4;
          shell.tube(.51,.51,.67,color,x,y+.5,Z,Math.PI/2);
          shell.tube(.32,.32,.7,ink,x,y+.5,Z,Math.PI/2);
          for(const j of [-1,1])shell.box(.052,2.4,.052,ink,hx+j*.19,y-1.2,Z);
          shell.box(1.5,.76,1,color,hx,y-2.6,Z);
          for(let j=-2;j<=2;j++)shell.box(.105,.8,1.04,ink,hx+j*.29,y-2.6,Z);
          bulb(hx,y-2.22,Z+.55,.78,.1,cream);
        }
        for(let j=0;j<(rail?2:race?3:5);j++){
          const tx=x+side*(1+r()*3),tz=Z+3*j,top=-1+r()*2;
          if(mill||race){
            shell.box(2.45,5,2.36,metal,tx,top-2.5,tz);
            for(let w=0;w<3;w++)shell.box(2.49,.28,2.4,race?cream:brass,tx,top-.35-w*.67,tz);
            continue;
          }
          shell.tube(1,1.14,top+5,color,tx,(top-5)/2,tz);
          shell.tube(.17,1.08,.76,metal,tx,top+.38,tz);
          for(let k=0;k<3;k++)shell.tube(1.1,1.1,.12,ink,tx,top-k*1.36,tz);
        }
      }else if(a.scene==='mist'){
        const bx=x+side*.7;
        shell.box(2.3,6,2,0x69392d,bx,-1,Z);
        for(let i=0;i<3;i++){
          const y=2.4-i*1.45;
          shell.box(2.4,.9,2.1,red,bx,y-.62,Z);
          shell.tube(.8,2.65,.94,0x213c41,bx,y+.2,Z,0,Math.PI/4);
          for(let j=-2;j<=2;j++)bulb(bx+j*.43,y-.68,Z+1.06,.28,.45,cream);
        }
        for(let j=0;j<7;j++)shell.tube(.06,.36,3+r()*4,0x385446,x+side*r()*3,-.2,Z+j*2);
      }else if(a.scene==='frost'){
        shell.tube(.74,1.34,6,0xe6edee,x,-.65,Z);
        for(let j=0;j<3;j++)shell.tube(.84+j*.16,.91+j*.16,.68,red,x,1.9-1.65*j,Z);
        lights.tube(.59,.59,1,cream,x,2.8,Z);
        shell.tube(.14,1.12,.72,ink,x,3.65,Z);
        for(let j=0;j<7;j++){
          const tx=x+side*(.4+r()*2.3),tz=Z+j*2.1;
          for(let k=0;k<3;k++)shell.tube(.06,1.2-k*.22,2,k===2?0xe1f6ff:0x254755,tx,-1+k*.95,tz);
        }
      }else if(a.scene==='rink'){
        gantry(x-side*2,2.65,Z,6);
        for(let j=0;j<4;j++){
          const tx=x-side*j*1.26;
          shell.box(1.15,.88,.6,ink,tx,2.1,Z);
          for(const k of [-1,1])bulb(tx+k*.24,2.1,Z+.32,.38,.56,0xe6fbff);
        }
        for(let j=0;j<4;j++)for(let k=0;k<8;k++)
          shell.box(.86,.64,.88,j%2?(side<0?0xa94652:0x426fb0):metal,x+side*j*.92,-.9+j*.51,Z+1.6*k);
      }else{
        // Oversized tea china and thread spools give the little fighters scale.
        for(let j=0;j<3;j++){
          const tx=x+side*(j%2),tz=Z+j*5.7,c=[0xeb6672,0x33a69c,0xe8ad49][j];
          if(a.scene==='table'){
            shell.tube(2.5,2.2,.24,cream,tx,-1.5,tz);
            shell.tube(1.63,.94,2,c,tx,-.4,tz);
            shell.tube(1.65,1.65,.11,cream,tx,.63,tz);
            shell.tube(1.49,1.49,.12,0x5f2928,tx,.64,tz);
            shell.ring(.77,.2,cream,tx+side*1.6,-.34,tz);
          }else{
            for(const k of [-1,1])shell.tube(1.43,1.43,.27,cream,tx,-.5+k*1.65,tz);
            for(let k=0;k<9;k++)shell.tube(1.13,1.17,.35,k%3?c:tone2(c,.82),tx,-1.91+.35*k,tz);
            shell.tube(.38,.38,.4,ink,tx,1.18,tz);
          }
        }
      }
    }
    // A second, softer layer below the playable surfaces. Low-poly, baked into the rim.
    const garden=a.scene==='mist'||a.scene==='table',snow=a.scene==='frost'||a.scene==='rink';
    const candy=[0xff5867,0xffbf43,0xae6cf5,0x4de5dc];
    for(let i=0;i<24;i++){
      const x=(i%2?1:-1)*(right+1+r()*4),z=back-3+Math.floor(i/2)*1.58;
      const radius=.63+r()*.95, y=LAND[a.scene].y+.35+r();
      if(garden){
        shell.tube(.18,.46,2.7,0xffdcaa,x,y-.65,z);
        shell.ball(radius,candy[i%4],x,y+.68,z,1,.54,1);
        for(let j=0;j<5;j++){
          const angle=j*2.513;
          lights.ball(radius*.116,0xffefaf,x+Math.cos(angle)*radius*.58,y+radius*.44+.68,z+Math.sin(angle)*radius*.58,1,.48,1);
        }
      }else if(snow){
        for(let j=-1;j<=1;j++){
          const h=radius*(j?1:1.9);
          shell.add(new T.CylinderGeometry(.28,.45,h,5),j?0x49acce:0x74deda,x+j*.51,y+h*.5,z,0,0,-j*.23);
          shell.add(new T.ConeGeometry(.29,.58,5),0xd8fffb,x+j*(.51+h*.14),y+h+.24,z,0,0,-j*.23);
        }
      }else{
        shell.ball(radius,i%2?0x7772b0:0x5586b7,x,y,z,1.52,.69,1);
        shell.ball(radius*.79,0x959bde,x+.27,y+radius*.36,z);
        const tint=candy[i%4];
        lights.add(new T.OctahedronGeometry(.19),tint,x,y+radius*1.85,z,0,0,.29,.78,1.86,.78);
      }
    }
    g.add(shell.mesh(putty));
    if(lights.list.length){
      const lit=new T.MeshBasicMaterial({vertexColors:true});
      own.push(lit); g.add(lights.mesh(lit));
    }
  }
  V.stage = function (a) {
    const g = new T.Group(), own = g.userData.own = [], r = X.rng(a.key.length * 977 + a.key.charCodeAt(2) * 31 + a.key.charCodeAt(3)), B = new Blocks();
    for (const s of a.solids) if (!s.hide && s.k !== 'net') B.solid(s, r, s.k === 'ice' ? 99 : s.k === 'felt' ? 99 : s.ramp ? .85 : s.k === 'stone' ? 2.2 : 1.9);
    const more = (SCENE[a.key] || (() => { }))(g, a, painter(g, own));
    for (const b of [B, more]) if (b) for (const m of b.meshes(own)) g.add(m);
    if (a.goals) for (const [x1, x2, z1, z2, t] of a.goals) g.add(V.net(x1, x2, z1, z2, TEAM[t], own));
    g.userData.drift = around(g, a, r, own);
    dress(g,a,r,own);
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
  const BOMB = { normal: [0x2b2a38, 0x8b8798], sticky: [0x54b04a, 0xb6e86a], ice: [0x5264ff, 0xa7fcff], impact: [0xe0483c, 0xffd23f], curse: [0x8a4fd0, 0xd9b6ff] };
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
        c.ring(.294,.023,0x1e1c2e,0,-.018,0,Math.PI/2);
        c.ring(.294,.012,trim,0,.028,0,Math.PI/2);
        c.tube(.116,.151,.068,0x171923,0,.268,0);
        for(let j=0;j<4;j++) c.box(.048,.05,.048,trim,Math.cos(j*Math.PI/2)*.302,0,Math.sin(j*Math.PI/2)*.302);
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
  function softCube(){
    const g=new T.BoxGeometry(.66,.66,.66,5,5,5),p=g.attributes.position,n=g.attributes.normal;
    const v=new T.Vector3(),h=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i); h.copy(v).clampScalar(-.234,.234);
      v.sub(h).normalize(); n.setXYZ(i,v.x,v.y,v.z);
      h.addScaledVector(v,.096); p.setXYZ(i,h.x,h.y,h.z);
    }
    return g;
  }
  V.box = k => { const m = shared('box' + k, () => new T.Mesh(softCube(), new T.MeshPhongMaterial({ map: icon(k),shininess:22 }))), n = new T.Mesh(m.geometry, m.material); n.castShadow = true; return n; };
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
  V.heroes=[
    ['Pip',0xff9a40,'Fox courier'],['Mallow',0xe889bb,'Moon rabbit'],
    ['Bramble',0x9bd349,'Forest cub'],['Pebble',0x68cddd,'Penguin pilot'],['Taro',0xad89ff,'Pocket dragon']
  ];
  const putty=new T.MeshPhongMaterial({vertexColors:true,shininess:12,specular:0x292035});
  function mascot(color,hero,armor){
    const c=new T.Group(),u=c.userData={mv:0,air:0,run:0,ph:0};
    const coat=V.heroes[hero][1],dark=0x252039,cream=0xffecd3,gold=0xffc239;
    function joint(parent,name,x,y,z){
      const o=u[name]=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
    }
    function sculpt(parent,name,make){
      parent.add(copy(name,()=>make(new Clay()).mesh(putty)));
    }
    const body=joint(c,'body',0,0,0), waist=joint(body,'waist',0,.78,0);
    const chest=joint(waist,'torso',0,.29,0), head=joint(waist,'neck',0,.63,0);
    sculpt(chest,'jacket'+color+armor,b=>b.ball(.36,color,0,-.04,0,1,1.15,.86)
      .tube(.333,.32,.116,armor?gold:dark,0,-.17,0)
      .ball(.089,gold,0,-.17,-.31,1,1,.45).tube(.34,.31,.14,cream,0,.24,0));
    // Accessories read as silhouettes from above. Keep all five collision bodies identical.
    sculpt(chest,'gear'+hero,b=>{
      if(hero===0){
        b.box(.103,.67,.051,0x753e31,0,.03,-.294,0,0,-.83)
          .box(.28,.23,.12,0xb65a2e,.2,-.06,-.29,0,-.25,-.09)
          .box(.215,.053,.04,cream,.2,-.035,-.366);
      }else if(hero===1){
        for(const s of [-1,1])b.ball(.106,0xcf2853,.086*s,.18,-.306,1,.76,.64);
        b.ball(.06,gold,0,.18,-.38).ball(.148,cream,0,-.17,.316);
      }else if(hero===2){
        b.ball(.205,cream,0,.025,-.19,1,.92,.7);
        for(const s of [-1,1]) b.ball(.092,coat,.059*s,.068,-.332,.58,1,.24);
      }else if(hero===3){
        b.tube(.366,.356,.118,0xf54a32,0,.21,0);
        b.box(.17,.39,.064,0xe43828,-.153,.073,-.32,0,0,-.33);
      }else for(const s of [-1,1]){
        b.add(new T.ConeGeometry(.248,.61,5),0x7336b2,.409*s,.134,.24,0,0,-s*.94,1,1,.33);
        b.ball(.089,gold,s*.61,.29,.249);
      }
      return b;
    });
    sculpt(head,'mask'+hero,b=>{
      b.ball(.415,coat,0,.14,0,1,.96,.95).ball(.342,cream,0,.129,-.134,1,.81,.87);
      b.ball(.091,hero===3?gold:dark,0,.082,-.426,1,.73,1);
      for(const side of [-1,1]){
        b.ball(.054,0xf98677,side*.22,.077,-.348,1,.65,.55);
        if(hero===3){
          b.ball(.115,gold,side*.367,.185,0,.68,1,1);
          b.ball(.15,dark,side*.147,.387,-.238,1,.86,.85);
          b.ball(.116,0x67dbee,side*.147,.425,-.292,1,.78,.76);
        }
        if(hero===0)b.add(new T.ConeGeometry(.128,.23,6),cream,side*.34,.078,-.144,0,0,-side*1.27);
        if(hero===4)b.ball(.043,gold,side*.17,.368,-.283);

        if(hero===4)b.tube(.008,.112,.32,gold,side*.26,.488,.016,0,0,-side*.44);
        if(hero===0)b.add(new T.ConeGeometry(.154,.37,8),coat,side*.26,.463,0,0,0,-side*.32);
      }
      return b;
    });
    const eyes=joint(head,'eyes',0,.208,-.371);
    sculpt(eyes,'pupils',b=>{
      for(const side of [-1,1]) b.ball(.109,0xfffdf5,side*.128,0,0,.98,1.22,.67)
        .ball(.068,dark,side*.119,-.01,-.065,.94,1.27,.55)
        .ball(.023,0xffffff,side*.119-.02,.022,-.098);
      return b;
    });
    const ears=joint(head,'ears',0,.37,.04);
    sculpt(ears,'ears'+hero,b=>{
      if(hero===1 || hero===2) for(const side of [-1,1]){
        const y=hero===1?.23:.084,h=hero===1?2.28:1;
        b.ball(.161,coat,side*.234,y,0,.9,h,.78).ball(.107,0xffb8a0,side*.234,y,-.079,.9,h,.66);
      }else for(let i=0;i<3;i++) b.ball(.11,hero===4?gold:coat,0,.134-i*.045,.165*i,.67,1.1,1);
      return b;
    });
    for(const side of [-1,1]){
      const k=side<0?'L':'R',arm=joint(waist,'arm'+k,side*.36,.37,0);
      const elbow=joint(arm,'elb'+k,0,-.32,0), thigh=joint(body,'leg'+k,side*.17,.77,0);
      const knee=joint(thigh,'knee'+k,0,-.36,0);
      sculpt(arm,'sleeve'+color,b=>b.ball(.146,color,0,-.123,0,1,1.68,1));
      sculpt(elbow,'paw'+side+hero,b=>b.ball(.106,dark,0,-.092,0,1,1.8,1)
        .tube(.139,.151,.094,cream,0,-.192,0).ball(.166,coat,0,-.318,0)
        .ball(.075,coat,-side*.116,-.27,-.088));
      sculpt(thigh,'pants',b=>b.ball(.153,dark,0,-.149,0,1,1.75,1));
      sculpt(knee,'boots'+color,b=>b.tube(.123,.134,.29,color,0,-.121,0)
        .tube(.142,.134,.058,cream,0,-.113,0)
        .ball(.174,dark,0,-.285,-.068,1,.78,1.48).ball(.152,color,0,-.27,-.127,1,.72,1.32));
    }
    return c;
  }
  V.man = function(color,opts,team,size){
    const g=new T.Group(), tilt=new T.Group(), c=mascot(color,opts.hero||0,!!opts.armor),u=c.userData;
    g.add(tilt); tilt.add(c); c.scale.setScalar(.98*size);
    const put = (geo, mat, x, y, z, to) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.visible = false; (to || g).add(m); return m; };
    const ring = put(shared('ring', () => new T.RingGeometry(.4, .52, 26).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ color: team === undefined ? color : TEAM[team], transparent: true, opacity: .85, depthWrite: false }), 0, .03, 0); ring.visible = true;
    const blob = shared('blob', () => new T.SphereGeometry(1, 14, 10)), sore = shared('sore', () => new T.MeshLambertMaterial({ color: 0x9a3f74 }));
    const gloves=['elbL','elbR'].map((k,i)=>{
      const side=i?1:-1;
      const mitt=copy('mitt'+side,()=>{
        const b=new Clay();
        b.ball(.205,0x391e2e,0,-.05,0,1,1.14,1.04);
        b.ball(.198,0xd53139,0,-.062,-.012,1,1.1,1.05);
        b.ball(.1,0xb12535,-side*.134,-.018,-.102,.94,1.35,.92);
        b.tube(.149,.171,.136,0x231b2c,0,.13,0);
        b.tube(.154,.17,.071,0xffda86,0,.131,0);
        b.box(.127,.054,.022,0xff9570,0,-.074,-.219);
        return b.mesh();
      });
      mitt.position.set(0,-.327,0);mitt.visible=false;u[k].add(mitt);return mitt;
    });
    const bruise = [[-.23,.16,-.352],[.22,.24,-.34],[.06,.43,-.285]].map(p => { const m = put(blob, sore, ...p, u.neck); m.scale.set(.05, .045, .025); return m; });
    const ice = put(shared('icecube', () => new T.BoxGeometry(1.23, 2.1, 1.12)), cube, 0, .98, 0, tilt), dome = put(blob, bubble, 0, .85, 0), hexed = put(blob, hex, 0, .85, 0); dome.scale.setScalar(1.05); hexed.scale.setScalar(.95);
    ice.scale.setScalar(size); ice.position.y*=size;
    g.userData = { char: c, u, tilt, ring, gloves, bruise, ice, dome, hexed, size };
    return g;
  };
})();
