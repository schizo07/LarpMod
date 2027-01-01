// Missile Mania's own effects: fire, smoke, sparks, water, shock waves and lights, at the size of a bay.
// Every particle is one camera-facing quad in a single instanced mesh, so a bunker going up costs one draw call
// however much smoke it makes. Nothing here touches the simulation. client.js makes one of these with X.Fx(root),
// calls the recipes at the bottom when something happens and step() every frame.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, X = LM.Missile, T = window.THREE;
  const R = (a, b) => a + Math.random() * (b - a), PI2 = Math.PI * 2, clamp = X.clamp;
  // the atlas, four masks across and two down. The first five are the noise masks src/effects.js draws
  const HALO = 0, SMOKE = 1, FIRE = 2, STAR = 3, BAR = 4, RING = 5;
  let atlas = null;
  function sheet() {
    if (atlas) return atlas;
    const c = document.createElement('canvas'), n = 128; c.width = n * 4; c.height = n * 2; const g = c.getContext('2d');
    ['halo', 'vapor', 'fireball', 'flare'].forEach((k, i) => { const m = E.effects && E.effects.mask && E.effects.mask(k); if (m && g.drawImage) g.drawImage(m.image, i * n, 0); });
    if (g.createLinearGradient) {
      const a = g.createLinearGradient(0, n, n, n); for (const [k, o] of [[0, 0], [.55, .7], [.9, 1], [1, 0]]) a.addColorStop(k, 'rgba(255,255,255,' + o + ')');
      g.fillStyle = a; for (let y = 0; y < n; y++) { const k = (y - n / 2) / (n / 2); g.globalAlpha = Math.exp(-k * k * 9); g.fillRect(0, n + y, n, 1); } g.globalAlpha = 1;
      const r = g.createRadialGradient(n * 1.5, n * 1.5, n * .3, n * 1.5, n * 1.5, n * .49); for (const [k, o] of [[0, 0], [.6, .25], [.85, 1], [1, 0]]) r.addColorStop(k, 'rgba(255,255,255,' + o + ')'); g.fillStyle = r; g.fillRect(n, n, n, n);
    }
    atlas = new T.CanvasTexture(c); return atlas;
  }
  // what a particle looks like over its life: [when, red, green, blue, how much of it is light rather than paint]
  const RAMP = {
    fire: [[0, 1, .96, .78, 1], [.14, 1, .78, .3, .95], [.34, 1, .42, .1, .7], [.55, .52, .17, .07, .25], [.75, .2, .15, .14, 0], [1, .13, .12, .12, 0]],
    flame: [[0, 1, .95, .7, 1], [.4, 1, .55, .15, 1], [1, .7, .15, .03, 1]],
    blue: [[0, .9, 1, 1, 1], [.4, .35, .75, 1, 1], [1, .1, .25, .8, 1]],
    soot: [[0, .3, .2, .15, 0], [.1, .11, .1, .1, 0], [1, .2, .19, .19, 0]],
    smoke: [[0, .78, .76, .73, 0], [1, .58, .58, .59, 0]],
    trail: [[0, 1, .7, .35, .6], [.07, .95, .92, .88, 0], [1, .74, .76, .79, 0]],
    dust: [[0, .72, .65, .52, 0], [1, .66, .61, .53, 0]],
    water: [[0, .93, .98, 1, 0], [1, .74, .88, .95, 0]],
    spark: [[0, 1, 1, .85, 1], [.3, 1, .75, .25, 1], [1, .9, .25, .04, 1]],
    ember: [[0, 1, .7, .2, 1], [1, .8, .15, .03, 1]],
    white: [[0, 1, 1, 1, 1], [1, 1, .8, .5, 1]],
    teal: [[0, .8, 1, .96, 1], [1, .15, .75, .72, 1]],
  };
  const VERT = `attribute vec4 aPos; attribute vec4 aCol; attribute vec4 aMisc; attribute vec3 aVel;
varying vec2 vUv; varying vec4 vCol; varying float vAdd; varying float vFog; uniform vec2 uFog;
void main(){ vec4 mv = viewMatrix * vec4(aPos.xyz, 1.); vec2 p = position.xy;
if (aMisc.w > 0.) { vec3 d3 = (viewMatrix * vec4(aVel, 0.)).xyz; float L = length(d3.xy); vec2 d = L > 1e-4 ? d3.xy / L : vec2(1., 0.);
  float len = max(aPos.w, aMisc.w * L / max(1e-4, length(d3))); mv.xy += d * p.x * len + vec2(-d.y, d.x) * p.y * aPos.w; }
else { float c = cos(aMisc.x), s = sin(aMisc.x); mv.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c) * aPos.w; }
float t = floor(aMisc.y + .5), col = mod(t, 4.); vUv = vec2((col + uv.x) / 4., 1. - (floor(t / 4.) + 1. - uv.y) / 2.);
vCol = aCol; vAdd = aMisc.z; vFog = clamp((-mv.z - uFog.x) / (uFog.y - uFog.x), 0., 1.); gl_Position = projectionMatrix * mv; }`;
  const FRAG = `uniform sampler2D uMap; uniform vec3 uTint; varying vec2 vUv; varying vec4 vCol; varying float vAdd; varying float vFog;
void main(){ vec4 t = texture2D(uMap, vUv); float a = t.a * vCol.a; if (a < .004) discard;
vec3 c = mix(mix(t.rgb * vCol.rgb, uTint, vFog * .85), vCol.rgb * (.35 + .65 * t.rgb) * (1. - vFog * .5), vAdd); gl_FragColor = vec4(c * a, a * (1. - vAdd)); }`;

  X.Fx = function (root) {
    const cap = E.mobile ? 520 : 1700, quad = new T.PlaneGeometry(1, 1), geo = new T.InstancedBufferGeometry(), at = {};
    geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
    for (const [k, n] of [['aPos', 4], ['aCol', 4], ['aMisc', 4], ['aVel', 3]]) { at[k] = new T.InstancedBufferAttribute(new Float32Array(cap * n), n); if (at[k].setUsage) at[k].setUsage(T.DynamicDrawUsage); geo.setAttribute(k, at[k]); }
    geo.instanceCount = 0;
    const mat = new T.ShaderMaterial({ uniforms: { uMap: { value: sheet() }, uFog: { value: new T.Vector2(260, 950) }, uTint: { value: new T.Color(0xb6d2e6) } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'Missile effects'; root.add(mesh);
    const live = [], order = [], jobs = [], waves = [];
    // one light for everything that flashes, there from the start so no shader is rebuilt in the middle of a fight
    const light = E.high ? new T.PointLight(0xffb05c, 0, 90, 1.6) : null; if (light) root.add(light);
    let glowing = 0, fade = 9, clock = 0;
    const fx = { mesh, live, jobs, waves, light };

    // o: x y z, vx vy vz, size [from, to], life, and optionally ramp, tile, a (opacity), drag, g (gravity), rise,
    // delay, spin, long (a streak this many metres long), soft (share of its life spent fading in), floor (bounce)
    const put = fx.put = function (o) {
      if (live.length >= cap) { let i = live.findIndex(p => p.keep < 1); live.splice(i < 0 ? 0 : i, 1); }
      const p = Object.assign({ vx: 0, vy: 0, vz: 0, ramp: 'smoke', tile: SMOKE, a: 1, drag: 1.5, g: 0, rise: 0, delay: 0, spin: R(-.6, .6), long: 0, soft: 0, floor: 0, t: 0, rot: R(0, PI2), keep: 0 }, o);
      p.R = Array.isArray(p.ramp) ? p.ramp : RAMP[p.ramp] || RAMP.smoke; live.push(p); return p;
    };
    const later = fx.later = (s, f) => jobs.push({ at: clock + s, f });
    fx.flash = function (x, y, z, power, reach, color) {
      if (!light || power < glowing) return; light.position.set(x, y, z); light.color.set(color || 0xffb05c); light.distance = reach || 60; glowing = power; fade = reach > 120 ? 5 : 9;
    };
    // a shock wave: a ring lying on the ground or a shell of pressed air, growing as it fades
    const ringGeo = new T.RingGeometry(.72, 1, 56, 3).rotateX(-Math.PI / 2), ballGeo = new T.SphereGeometry(1, 28, 16);
    { const P = ringGeo.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const k = (Math.hypot(P.getX(i), P.getZ(i)) - .72) / .28; const v = Math.sin(clamp(k, 0, 1) * Math.PI) ** .7; c.push(v, v, v); } ringGeo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); }
    const wave = fx.wave = function (x, y, z, size, life, o) {
      o = o || {}; if (waves.length > 14) { root.remove(waves[0].m); waves[0].m.material.dispose(); waves.shift(); }
      const ball = !!o.ball, m = new T.Mesh(ball ? ballGeo : ringGeo, new T.MeshBasicMaterial({ color: o.color || 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: ball ? T.BackSide : T.DoubleSide, vertexColors: !ball, fog: false }));
      m.position.set(x, y, z); m.renderOrder = 3; if (o.dir) m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...o.dir).normalize());
      root.add(m); waves.push({ m, t: -(o.delay || 0), life, size, a: o.a || .8 });
    };

    fx.step = function (dt) {
      clock += dt;
      for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].at <= clock) { const f = jobs[i].f; jobs.splice(i, 1); f(); }
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i]; if (p.delay > 0) { p.delay -= dt; continue; }
        p.t += dt; if (p.t >= p.life) { live[i] = live[live.length - 1]; live.pop(); continue; }
        const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k + (p.rise - p.g) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
        if (p.floor) { const g = X.floorAt(p.x, p.y, p.z) + .2; if (p.y < g) { p.y = g; p.vy = Math.abs(p.vy) * .35; p.vx *= .6; p.vz *= .6; } }
      }
      // the furthest first, so near smoke covers far smoke
      const cam = E.camera && E.camera.position; order.length = 0;
      for (const p of live) if (p.delay <= 0) { p.d = cam ? (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2 : 0; order.push(p); }
      order.sort((a, b) => b.d - a.d);
      const P = at.aPos.array, C = at.aCol.array, M = at.aMisc.array, W = at.aVel.array;
      order.forEach((p, i) => {
        const u = p.t / p.life, r = p.R; let j = 1; while (j < r.length - 1 && r[j][0] < u) j++;
        const a = r[j - 1], b = r[j], m = clamp((u - a[0]) / (b[0] - a[0] || 1), 0, 1), i4 = i * 4, i3 = i * 3;
        // smoke right in front of the lens would hide everything: thin it out
        const near = p.tile === SMOKE || p.tile === FIRE ? clamp((Math.sqrt(p.d) - 2) / 9, .06, 1) : 1;
        P[i4] = p.x; P[i4 + 1] = p.y; P[i4 + 2] = p.z; P[i4 + 3] = p.size[0] + (p.size[1] - p.size[0]) * (1 - (1 - u) * (1 - u));
        C[i4] = a[1] + (b[1] - a[1]) * m; C[i4 + 1] = a[2] + (b[2] - a[2]) * m; C[i4 + 2] = a[3] + (b[3] - a[3]) * m; C[i4 + 3] = p.a * near * Math.min(1, (1 - u) * 1.8) * (p.soft ? Math.min(1, u / p.soft) : 1);
        M[i4] = p.rot; M[i4 + 1] = p.tile; M[i4 + 2] = a[4] + (b[4] - a[4]) * m; M[i4 + 3] = p.long; W[i3] = p.vx; W[i3 + 1] = p.vy; W[i3 + 2] = p.vz;
      });
      geo.instanceCount = order.length; for (const k in at) at[k].needsUpdate = true;
      const fog = E.scene && E.scene.fog; if (fog) { mat.uniforms.uFog.value.set(fog.near, fog.far); mat.uniforms.uTint.value.copy(fog.color); }
      if (light) { glowing *= Math.exp(-dt * fade); light.intensity = glowing < .02 ? 0 : glowing; }
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]; w.t += dt; const u = w.t / w.life; if (u >= 1) { root.remove(w.m); w.m.material.dispose(); waves.splice(i, 1); continue; }
        w.m.visible = u >= 0; const e = 1 - (1 - Math.max(0, u)) ** 3; w.m.scale.setScalar(Math.max(.01, w.size * e)); w.m.material.opacity = w.a * (1 - Math.max(0, u)) ** 1.5;
      }
    };
    fx.clear = function () { live.length = jobs.length = 0; geo.instanceCount = 0; glowing = 0; if (light) light.intensity = 0; for (const w of waves) { root.remove(w.m); w.m.material.dispose(); } waves.length = 0; };
    fx.close = function () { fx.clear(); root.remove(mesh); if (light) root.remove(light); geo.dispose(); quad.dispose(); mat.dispose(); ringGeo.dispose(); ballGeo.dispose(); };

    // ---------- recipes ----------
    // k: fewer particles on a phone, and for anything far from the camera
    const few = (n, x, y, z) => { const c = E.camera && E.camera.position, d = c && x !== undefined ? Math.hypot(x - c.x, y - c.y, z - c.z) : 0; return Math.max(1, Math.round(n * (E.mobile ? .5 : 1) * (d > 300 ? .5 : 1))); };
    const ball = (s, up) => { const a = R(0, PI2), h = R(up === undefined ? -1 : up, 1), q = Math.sqrt(1 - h * h); return [Math.cos(a) * q * s, h * s, Math.sin(a) * q * s]; };
    const sparks = fx.sparks = (x, y, z, n, speed, o) => { for (let i = few(n, x, y, z); i > 0; i--) { const v = ball(speed * R(.35, 1), o && o.up); put(Object.assign({ x, y, z, vx: v[0], vy: v[1], vz: v[2], size: [.22, .08], long: 2.4, life: R(.35, .9), ramp: 'spark', tile: BAR, drag: 1.1, g: 16 }, o)); } };
    // dust hanging in a tunnel, streaking past: [x, y, z] is ahead of the missile, v its velocity, t the tunnel
    fx.rush = (x, y, z, v, r) => { const l = Math.hypot(...v) || 1, d = v.map(c => c / l), s = [-d[2], 0, d[0]]; for (let i = few(2); i > 0; i--) { const a = R(0, PI2), w = r * R(.45, .85), c = Math.cos(a) * w, u = Math.sin(a) * w; put({ x: x + s[0] * c, y: y + u, z: z + s[2] * c, vx: -d[0] * 14, vy: -d[1] * 14, vz: -d[2] * 14, size: [.07, .07], long: R(2, 4.5), life: R(.35, .6), ramp: 'white', tile: BAR, a: R(.25, .5), drag: 0, soft: .3 }); } };
    fx.smoke = (x, y, z, n, size, life, ramp, o) => { for (let i = few(n, x, y, z); i > 0; i--) { const v = ball(size * .5); put(Object.assign({ x: x + v[0] * .5, y: y + v[1] * .5, z: z + v[2] * .5, vx: v[0], vy: v[1] + size * .25, vz: v[2], size: [size * .5, size * R(1, 1.5)], life: life * R(.7, 1.2), ramp: ramp || 'smoke', a: .55, drag: 2.2, rise: 1 }, o)); } };
    // dust running out along the ground
    const skirt = fx.skirt = (x, y, z, size, n, ramp, o) => { n = few(n, x, y, z); for (let i = 0; i < n; i++) { const a = i / n * PI2 + R(-.1, .1), v = size * R(1.5, 2.3); put(Object.assign({ x: x + Math.cos(a) * size * .25, y: y + size * .08, z: z + Math.sin(a) * size * .25, vx: Math.cos(a) * v, vy: R(.2, 1.4), vz: Math.sin(a) * v, size: [size * .22, size * R(.5, .8)], life: R(.9, 1.7), ramp: ramp || 'dust', a: .6, drag: 2.1, rise: .6 }, o)); } };

    // a shell leaving a barrel: fire along it, a ring of smoke and sparks. d: the way it points
    fx.muzzle = function (x, y, z, d, big) {
      const s = big ? 1 : .45, n = few(big ? 6 : 3, x, y, z);
      put({ x: x + d[0] * .5 * s, y: y + d[1] * .5 * s, z: z + d[2] * .5 * s, size: [3.2 * s, 4.4 * s], life: .07, ramp: 'white', tile: STAR, drag: 0 });
      put({ x, y, z, size: [5 * s, 7 * s], life: .1, ramp: 'flame', tile: HALO, a: .6, drag: 0 });
      for (let i = 0; i < n; i++) { const v = R(14, 46) * s; put({ x: x + d[0] * i * .25 * s, y: y + d[1] * i * .25 * s, z: z + d[2] * i * .25 * s, vx: d[0] * v + R(-2, 2) * s, vy: d[1] * v + R(-2, 2) * s, vz: d[2] * v + R(-2, 2) * s, size: [.7 * s, 1.9 * s], life: R(.07, .15), ramp: 'flame', tile: FIRE, drag: 7 }); }
      if (big) {
        for (let i = few(4, x, y, z); i > 0; i--) { const v = R(4, 13); put({ x, y, z, vx: d[0] * v + R(-1, 1), vy: d[1] * v + R(-.6, 1), vz: d[2] * v + R(-1, 1), size: [.6, R(2, 3)], life: R(.4, .8), a: .34, drag: 4, rise: 1.5 }); }
        for (let i = few(5, x, y, z); i > 0; i--) { const v = R(20, 55); put({ x, y, z, vx: d[0] * v + R(-9, 9), vy: d[1] * v + R(-9, 9), vz: d[2] * v + R(-9, 9), size: [.09, .04], long: 1.3, life: R(.1, .24), ramp: 'spark', tile: BAR, drag: 3, g: 8 }); }
        fx.flash(x, y, z, 1.6, 26);
      }
    };
    // a shell bursting in the air: a black puff with a hot middle and shrapnel out of it. hit: it caught something
    fx.flak = function (x, y, z, hit, small) {
      const s = small ? .5 : 1;
      put({ x, y, z, size: [5 * s, 8 * s], life: .09, ramp: 'white', tile: STAR, drag: 0 });
      for (let i = few(hit ? 5 : 3, x, y, z); i > 0; i--) { const v = ball(9 * s); put({ x, y, z, vx: v[0], vy: v[1], vz: v[2], size: [1.6 * s, 4.4 * s], life: R(.22, .42), ramp: 'fire', tile: FIRE, drag: 5 }); }
      fx.smoke(x, y, z, small ? 2 : 5, 4.2 * s, 1.5, 'soot', { a: .72 });
      sparks(x, y, z, hit ? 16 : 7, (hit ? 46 : 30) * s, { life: R(.2, .5), drag: 2.5 });
      if (hit) fx.flash(x, y, z, 1.8, 34);
    };
    // an explosion size metres across
    const boom = fx.boom = function (x, y, z, size, o) {
      o = o || {}; const s = size, fl = X.floorAt(x, y, z), low = y - fl < s * .7;
      put({ x, y, z, size: [s * 1.6, s * 2.6], life: .12, ramp: 'white', tile: STAR, drag: 0 });
      put({ x, y, z, size: [s * 2.4, s * 3.4], life: .26, ramp: 'flame', tile: HALO, a: .8, drag: 0 });
      for (let i = few(7 + s * .5, x, y, z); i > 0; i--) { const v = ball(s * R(.8, 2.4), low ? -.1 : -1); put({ x: x + v[0] * .06, y: y + v[1] * .06, z: z + v[2] * .06, vx: v[0], vy: v[1] + s * .3, vz: v[2], size: [s * .35, s * R(.75, 1.1)], life: R(.7, 1.25), ramp: 'fire', tile: i % 3 ? FIRE : SMOKE, drag: 3.2, rise: 3 }); }
      for (let i = few(4 + s * .4, x, y, z); i > 0; i--) { const v = ball(s * .8, 0); put({ x, y: y + s * .2, z, vx: v[0], vy: v[1] + s * .35, vz: v[2], size: [s * .5, s * R(1.1, 1.6)], life: R(1.6, 2.8), ramp: 'soot', a: .6, delay: R(.05, .25), soft: .15, drag: 1.5, rise: 1.6 }); }
      sparks(x, y, z, 10 + s, s * 4.2, { up: low ? 0 : -1, long: s * .22, floor: 1, life: R(.5, 1.1) });
      if (low) skirt(x, fl, z, s * .9, 14);
      wave(x, low ? fl + .5 : y, z, s * 1.9, .42, low ? { a: .55 } : { ball: 1, a: .22 });
      fx.flash(x, y + 2, z, Math.min(5, 1.4 + s * .25), s * 7);
    };
    // into the sea: a column of water, a ring of foam and drops coming back down
    fx.splash = function (x, z, size) {
      const s = size || 7;
      for (let i = few(16); i > 0; i--) { const h = Math.random(); put({ x: x + R(-1, 1), y: .4, z: z + R(-1, 1), vx: R(-1, 1) * s * .35, vy: s * (1 + h * 2.6), vz: R(-1, 1) * s * .35, size: [s * .25, s * R(.4, .7)], life: R(.8, 1.5), ramp: 'water', a: .8, drag: .9, g: 15 }); }
      skirt(x, .2, z, s * .8, 16, 'water'); sparks(x, 1, z, 14, s * 3, { up: .3, ramp: 'water', long: 1.2, size: [.3, .12], life: R(.6, 1.1) }); wave(x, .35, z, s * 2, .9, { color: 0xdff4ff, a: .6 });
    };
    // a missile leaving its pad: flame into the roof and smoke rolling out from under it
    fx.lift = function (x, y, z) {
      skirt(x, y, z, 6.5, 18, 'smoke', { a: .5 }); fx.smoke(x, y + 1, z, 7, 5, 1.6, 'trail');
      for (let i = few(8); i > 0; i--) put({ x: x + R(-1, 1), y: y + 1.5, z: z + R(-1, 1), vx: R(-7, 7), vy: R(-9, 2), vz: R(-7, 7), size: [1.2, 3.4], life: R(.25, .5), ramp: 'flame', tile: FIRE, drag: 4 });
      fx.flash(x, y + 4, z, 2.6, 46);
    };
    // what a motor leaves behind it, a step at a time. n: out of the nozzle, k: how hard it burns
    fx.exhaust = function (x, y, z, n, k, boost, far) {
      put({ x, y, z, vx: n[0] * 7 + R(-.6, .6), vy: n[1] * 7 + R(-.6, .6), vz: n[2] * 7 + R(-.6, .6), size: [.7 + k * .3, far ? 4.6 : 2.9], life: far ? 2.6 : R(1.3, 2), ramp: 'trail', a: boost ? .55 : .38, drag: 2.4, rise: .3, keep: 0 });
      if (far) return;
      put({ x, y, z, vx: n[0] * 16, vy: n[1] * 16, vz: n[2] * 16, size: [boost ? 1.5 : .9, boost ? .5 : .25], life: boost ? .16 : .1, ramp: boost ? 'blue' : 'flame', tile: FIRE, drag: 2 });
      if (boost && Math.random() < .5) put({ x, y, z, vx: n[0] * 30 + R(-6, 6), vy: n[1] * 30 + R(-6, 6), vz: n[2] * 30 + R(-6, 6), size: [.1, .04], long: 1.2, life: R(.15, .35), ramp: 'blue', tile: BAR });
    };
    // the kick of a super boost: a ring punched through the air behind it
    fx.kick = (x, y, z, n) => { wave(x, y, z, 7, .38, { dir: n, color: 0x9fdcff, a: .9 }); wave(x + n[0] * 3, y + n[1] * 3, z + n[2] * 3, 4.5, .32, { dir: n, color: 0xffd9a0, a: .8, delay: .05 }); put({ x, y, z, size: [4, 7], life: .12, ramp: 'blue', tile: STAR, drag: 0 }); fx.flash(x, y, z, 1.6, 30, 0x8fd0ff); };
    // one missile becoming several, and a missile going in or out of sight
    fx.split = (x, y, z, n) => { wave(x, y, z, 9, .4, { dir: n, color: 0xffd27a, a: .9 }); put({ x, y, z, size: [7, 11], life: .13, ramp: 'white', tile: STAR, drag: 0 }); sparks(x, y, z, 22, 30, { ramp: 'spark', g: 4 }); fx.smoke(x, y, z, 5, 3.5, .9, 'smoke'); fx.flash(x, y, z, 2.2, 40); };
    fx.veil = (x, y, z) => { wave(x, y, z, 5.5, .5, { ball: 1, color: 0x6ff0e2, a: .5 }); for (let i = few(20); i > 0; i--) { const v = ball(R(3, 9)); put({ x: x + v[0] * .2, y: y + v[1] * .2, z: z + v[2] * .2, vx: v[0], vy: v[1], vz: v[2], size: [.5, .1], life: R(.3, .7), ramp: 'teal', tile: HALO, drag: 2.5 }); } };
    fx.shimmer = (x, y, z) => put({ x: x + R(-.8, .8), y: y + R(-.8, .8), z: z + R(-.8, .8), size: [.7, 1.8], life: R(.25, .5), ramp: 'teal', tile: RING, a: .16, drag: 0 });

    // A bunker going up. (x, y, z) is the floor of it. About five seconds: the core cracks and light comes out of it,
    // it all goes at once, the magazine cooks off in a string of smaller blasts, and the smoke climbs into a
    // mushroom that hangs over the bay. chunk(x, y, z, vx, vy, vz) throws a burning lump of it (client.js draws those).
    fx.doom = function (x, y, z, chunk) {
      const top = y + 4;
      // the breath before it
      for (let i = few(26); i > 0; i--) { const v = ball(R(9, 16), -.1); put({ x: x + v[0], y: top + v[1], z: z + v[2], vx: -v[0] * 3.4, vy: -v[1] * 3.4, vz: -v[2] * 3.4, size: [.35, .1], long: 3, life: .14, ramp: 'white', tile: BAR, drag: 0, keep: 1 }); }
      put({ x, y: top, z, size: [3, 20], life: .3, ramp: 'flame', tile: HALO, a: .9, drag: 0, keep: 1 }); fx.flash(x, top + 3, z, 3, 130);
      later(.13, () => {
        put({ x, y: top, z, size: [60, 95], life: .2, ramp: 'white', tile: STAR, drag: 0, keep: 1 });
        put({ x, y: top + 4, z, size: [75, 120], life: .5, ramp: 'flame', tile: HALO, a: .9, drag: 0, keep: 1 });
        fx.flash(x, top + 9, z, 6, 240);
        wave(x, y + .8, z, 62, 1.1, { a: 1 }); wave(x, y + 1.2, z, 40, .8, { a: .8, delay: .1, color: 0xffb060 }); wave(x, top, z, 46, .6, { ball: 1, a: .34 }); wave(x, top + 16, z, 30, 1.2, { a: .5, delay: .25 });
        // the fireball, low and wide first and then straight up
        for (let i = few(46); i > 0; i--) { const v = ball(R(9, 34), 0); put({ x: x + v[0] * .1, y: top + v[1] * .08, z: z + v[2] * .1, vx: v[0], vy: v[1] * .9 + 5, vz: v[2], size: [5, R(11, 19)], life: R(1.1, 2.2), ramp: 'fire', tile: i % 3 ? FIRE : SMOKE, drag: 2.1, rise: 5, keep: 1 }); }
        for (let i = few(20); i > 0; i--) { const h = R(.1, 1); put({ x: x + R(-2, 2), y: top, z: z + R(-2, 2), vx: R(-5, 5), vy: 20 + h * 42, vz: R(-5, 5), size: [5, R(9, 15)], life: R(1.1, 2), ramp: 'fire', tile: FIRE, drag: 1.5, delay: (1 - h) * .2, keep: 1 }); }
        skirt(x, y, z, 24, 40, 'dust', { life: R(2, 3.2), a: .7 }); skirt(x, y, z, 13, 22, 'fire', { life: R(.6, 1), tile: FIRE });
        sparks(x, top, z, 90, 62, { up: .05, long: 4.5, size: [.5, .15], floor: 1, life: R(1, 2.2), drag: .6, g: 20, keep: 1 });
        for (let i = few(26); i > 0; i--) { const v = ball(R(4, 15), .2); put({ x, y: top, z, vx: v[0], vy: v[1] + 9, vz: v[2], size: [.5, .25], life: R(2.4, 4.6), ramp: 'ember', tile: HALO, drag: .7, g: 2.5, keep: 1 }); }
        if (chunk) for (let i = few(18); i > 0; i--) { const v = ball(R(14, 34), .25); chunk(x + v[0] * .12, top + 1, z + v[2] * .12, v[0], v[1] + 8, v[2]); }
      });
      // the ammunition going: blasts that walk round the ruin
      for (let i = 0; i < 6; i++) later(.55 + i * R(.16, .3), () => { const a = R(0, PI2), r = R(3, 10); boom(x + Math.cos(a) * r, y + R(1, 6), z + Math.sin(a) * r, R(5, 9)); });
      // the stem and the cap of the cloud
      for (let i = few(34); i > 0; i--) later(.35 + i * (E.mobile ? .1 : .05), () => put({ x: x + R(-3, 3), y: y + 3, z: z + R(-3, 3), vx: R(-1.5, 1.5), vy: R(15, 21), vz: R(-1.5, 1.5), size: [6, R(13, 18)], life: R(4.2, 6), ramp: 'soot', a: .82, drag: .42, soft: .05, spin: R(-.3, .3), keep: 1 }));
      for (let i = few(24); i > 0; i--) later(.9 + i * .03, () => { const a = R(0, PI2), v = R(3, 9); put({ x: x + Math.cos(a) * 4, y: y + R(30, 38), z: z + Math.sin(a) * 4, vx: Math.cos(a) * v, vy: R(3, 7), vz: Math.sin(a) * v, size: [10, R(20, 29)], life: R(4, 6), ramp: i % 4 ? 'soot' : 'fire', a: .8, drag: .55, soft: .12, spin: R(-.3, .3), keep: 1 }); });
    };
    // what is left of it burns for the rest of the round
    fx.ruin = function (x, y, z) {
      const a = R(0, PI2), r = R(0, 4);
      put({ x: x + Math.cos(a) * r, y: y + R(.5, 2), z: z + Math.sin(a) * r, vx: R(-.5, .5), vy: R(3, 6), vz: R(-.5, .5), size: [1.4, 3.4], life: R(.5, .9), ramp: 'flame', tile: FIRE, drag: .8 });
      if (Math.random() < .5) put({ x: x + R(-2, 2), y: y + 3, z: z + R(-2, 2), vx: R(.3, 1.4), vy: R(5, 8), vz: R(-.4, .4), size: [2.5, R(8, 12)], life: R(4, 6), ramp: 'soot', a: .5, drag: .25, soft: .1, spin: R(-.3, .3) });
    };
    return fx;
  };
})();
