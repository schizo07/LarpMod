// Missile Mania on each player's screen: playback of the host's snapshots, your own missile drawn ahead of the
// host, the missile and gun cameras, the build screen between flights (yard.js), controls, effects, falling blocks,
// what stands on each bunker, missiles that split or go out of sight, radar warnings, a jammed camera, sounds, HUD text.
// The host draws its own match directly. Everyone else plays snapshots back a moment late, and their own missile
// is flown ahead from the newest snapshot with their current stick, so steering answers at once.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, X = LM.Missile, V = X.View, Y = X.Yard, Fl = X.Pilot, M = LM.missile, T = window.THREE, SND = LM.sfx;
  const clamp = X.clamp, wrap = X.wrap, hyp = Math.hypot;
  const text = c => '#' + ((c >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[q]);
  const css = `body.mm-on #menu{z-index:15}body.mm-on #top-l{z-index:9}
#mm-build{position:fixed;z-index:7;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);max-width:96vw;padding:10px 12px;text-align:center;color:#f4efe2;font:600 14px/1.25 var(--f-body);pointer-events:auto;--hue:var(--night);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-night) 15 fill/15px/5px stretch}
#mm-build h3{font:900 23px/1 var(--f-cond);margin:0 0 8px}
#mm-build .mm-chips{display:flex;gap:6px;justify-content:center}
#mm-build button{width:150px;padding:5px 9px 8px;font:400 15px/1.15 var(--f-cond);text-align:left;--hue:var(--c-bone);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-bone) var(--sheet);color:var(--c-ink);cursor:pointer}
#mm-build button.on{--hue:var(--c-butter);border-image-source:var(--cut-butter);transform:rotate(-1.5deg)}
#mm-build b{font-size:20px;font-weight:900}#mm-build small{display:block;margin-top:3px;opacity:.85}
body.touch #mm-build{bottom:auto;top:58px}body.touch #mm-build button{width:104px;font-size:11px}
#mm-warn{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:6;pointer-events:none;font:900 clamp(26px,5vw,44px)/1 var(--f-cond);color:#ff6a4f;-webkit-text-stroke:.16em #241a18;paint-order:stroke fill;text-align:center}
#mm-warn small{display:block;font-size:.5em;color:#ffe2a8;margin-top:4px}
#mm-reticle{position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid rgba(255,255,255,.85);border-radius:50%;z-index:4;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.4)}
#mm-reticle.gun{width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:2px;border-color:#ffd23f}
#mm-nose,#mm-vel{position:fixed;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #7ed957;border-radius:50%;z-index:4;pointer-events:none}
#mm-vel{width:16px;height:16px;margin:-8px 0 0 -8px;border:0;border-radius:0;background:linear-gradient(#fff,#fff) center/2px 100% no-repeat,linear-gradient(#fff,#fff) center/100% 2px no-repeat;opacity:.8;filter:drop-shadow(0 0 1px #000)}
#mm-dash{position:fixed;left:50%;bottom:max(8px,env(safe-area-inset-bottom));width:420px;height:96px;margin-left:-210px;z-index:4;pointer-events:none}
body.touch #mm-dash{width:300px;height:68px;margin-left:-150px;bottom:max(4px,env(safe-area-inset-bottom))}
#mm-slow{position:fixed;inset:0;z-index:3;pointer-events:none;background:radial-gradient(circle,rgba(20,60,90,0) 45%,rgba(20,60,90,.55));transition:opacity .15s}
#mm-map{position:fixed;right:10px;top:calc(max(8px,env(safe-area-inset-top)) + 46px);width:132px;height:132px;z-index:3;border:3px solid var(--c-ink);border-radius:4px 9px 3px 8px/8px 3px 9px 4px;box-shadow:0 0 0 3px #f0e9da,3px 6px 0 2px #1a100c80;pointer-events:none;background:#2f78a6}
@media(max-width:560px){#mm-map,body.touch #mm-map{top:calc(max(8px,env(safe-area-inset-top)) + 88px)!important}}
body.touch #mm-map{width:104px;height:104px;top:calc(max(8px,env(safe-area-inset-top)) + 80px)}
body.mm-on:not(.touch) #hint{top:auto;bottom:112px}
body.mm-on #feed{top:calc(max(8px,env(safe-area-inset-top)) + 186px)}
#mm-dir{position:fixed;width:0;height:0;z-index:5;pointer-events:none;border-left:13px solid transparent;border-right:13px solid transparent;border-bottom:24px solid #ff5b3b;filter:drop-shadow(0 1px 1px #000);margin:-12px 0 0 -13px}
#mm-jam{position:fixed;inset:0;z-index:5;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,255,255,.13) 0 2px,rgba(0,0,0,.2) 2px 4px),radial-gradient(circle,rgba(40,60,50,.15),rgba(10,14,12,.75));animation:mmjam .12s steps(2) infinite;display:flex;align-items:flex-start;justify-content:center}
#mm-jam b{margin-top:30vh;font:900 clamp(22px,4.4vw,38px)/1 var(--f-cond);color:#d7ffd0;text-shadow:0 0 6px #3f3}
@keyframes mmjam{0%{background-position:0 0,0 0}50%{background-position:0 3px,0 0}100%{background-position:0 -2px,0 0}}
body.touch.mm-on #feed{top:calc(max(8px,env(safe-area-inset-top)) + 192px)}
.mm-bar{height:11px;border:2px solid var(--chalk);border-radius:5px 3px 6px 3px/3px 6px 3px 5px;overflow:hidden;margin:2px 0 5px;width:180px;max-width:42vw}.mm-bar>i{display:block;height:100%}`;

  // ---------- state ----------
  let root = null, fx = null, world = null, style = null, round = -1, panel = null, warnEl = null, reticle = null, nose = null, leadMark = null;
  let mini = null, miniBase = null, miniT = 0;
  const bunkers = new Map(), missiles = new Map(), seekers = new Map(), kids = new Map(), flares = new Map(), tracers = [], ghosts = [];
  let snaps = [], lastMm = null, offset = null, gap = .05, late = 0, delay = .06, playback = -Infinity, shown = null, pending = [], heard = -1;
  let fore = null, foreAt = 0, foreGap = { x: 0, y: 0, z: 0 }, drawnMe = null, lastStick = X.blankInput();
  let G = null, man = false, flying = false, gunAim = null, flyAim = null, seq = 0, lastA = null, sentAt = 0, shownAt = null;
  let gunRound = -1, zoom = 0, watchId = '', watchT = 0, warned = 0, lockBeep = 0, readyPre = false, panelKey = '';
  const counts = X.EDGE.map(() => 0), keysWas = {}, bits = [];
  let launchClick=false, launchBuffer=0;
  let lastC = null, sentCode = '', dirEl = null, jamEl = null, seen = new Set();
  // flying: where the camera looked last frame and a super boost just asked for
  let camWas = null, boostT = 0, held = {}, padHeld = {}, view = null, velEl = null, slowEl = null, burnT = 0, skimT = 0, washT = 0, inTube = 0, rushT = 0, boomT = 0;
  const ropes = new Map(), chutes = new Map();
  // the build phase the Ready button was last pressed for
  let readyKey = '';
  // the bunkers' blocks: the drawn set, the base blocks they are measured against and the last baseline decoded
  let fortMesh = null, baseKey = '', bases = [], mbSeen = null, mbList = null, drawnBlocks = new Map(), chips = null;
  // which of the three missiles (X.QUICK.picks) is on the pad
  let pick = 0;
  const code = () => X.QUICK.picks[pick].code;
  const choose = n => { if (!X.QUICK.picks[n] || n === pick) return; pick = n; panelKey = ''; SND.play('ui_tick', .6); };

  // ---------- frames ----------
  // The blocks in a snapshot: the base blocks (rebuilt only when the bunkers change), the baseline and what moved
  function blocksOf(s, mb, mv) {
    const plans = X.plans((s.p || []).map(a => [a[1], a[15]])), key = X.terrain + JSON.stringify(plans);
    if (key !== baseKey) { baseKey = key; bases = X.baseBlocks(plans); mbSeen = null; }
    if (mb !== mbSeen) { mbSeen = mb; mbList = X.unpackFort(bases, mb); }
    return new Map(X.mergeBlocks(mbList, mv).map(k => [k[0], k]));
  }
  function decode(s, designs, mb, mv) {
    const f = { t: (s.t || 0) / 1000, left: (s.l || 0) / 10, on: !!s.on, hm: s.hm || X.FORT.coreHp, w: s.w, p: new Map(), m: new Map(), s: new Map(), k: new Map(), f: new Map(), b: null,
      wave: s.wv | 0, waves: s.wn | 0 || X.WAVE.count, len: s.wf || X.WAVE.fly, phase: s.on && !s.ph ? 'build' : 'fly', lead: s.ld || '' };
    for (const a of s.p || []) f.p.set(a[0], { id: a[0], slot: a[1], state: a[2], cool: a[3] / 10, hp: a[4], up: a[5] | 0, dealt: a[6], kills: a[7], downs: a[8], ty: a[9] / 100, tp: a[10] / 100, firing: a[11] & 1, man: a[11] & 2, mount: !(a[11] & 4), afire: a[11] & 8,
      last: a[12], emp: (a[13] || 0) / 10, walls: a[14] === undefined ? 1 : a[14] / 100, mat: a[15] | 0, dn: a[16] | 0, cr: a[17] | 0, aty: (a[18] || 0) / 100, atp: (a[19] || 0) / 100, decoy: a[20] | 0, side: a[21] < 0 ? -1 : 1, jcd: (a[22] || 0) / 10, sy: (a[23] || 0) / 100, eq: a[25] | 0,
      pk: X.PERKS.map((k, i) => typeof a[26] === 'string' ? +a[26][i] | 0 : 0), of: Array.isArray(a[27]) ? a[27].filter(i => X.PERKS[i]) : [], pts: a[28] | 0, sites: a[29] | 0 });
    if (mb !== undefined) f.b = blocksOf(s, mb, mv);
    for (const a of s.m || []) { const d = designs && typeof designs[a[0]] === 'string' && X.design(designs[a[0]]); if (d && a.length >= 23) f.m.set(a[0], X.unpackMissile(a, d)); }
    for (const a of s.s || []) f.s.set(a[0], { n: a[0], own: a[1], x: a[2] / 10, y: a[3] / 10, z: a[4] / 10, yaw: a[5] / 100, pitch: a[6] / 100, tgt: a[7] });
    for (const a of s.k || []) { const yaw = a[5] / 100, pitch = a[6] / 100, v = a[7] / 10, q = X.forward(yaw, pitch); f.k.set(a[0], { id: '~' + a[0], n: a[0], own: a[1], x: a[2] / 10, y: a[3] / 10, z: a[4] / 10, yaw, pitch, v, vx: q[0] * v, vy: q[1] * v, vz: q[2] * v, hp: a[8], cl: a[11] / 10 }); }
    for (const a of s.f || []) f.f.set(a[0], { n: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10 });
    return f;
  }
  const FAR = 25;
  function slerp(a, b, k) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d *= s;
    const o = d > .9995 ? a.map((v, i) => v + (s * b[i] - v) * k) : (() => { const th = Math.acos(d), sa = Math.sin((1 - k) * th) / Math.sin(th), sb = Math.sin(k * th) / Math.sin(th) * s; return a.map((v, i) => v * sa + b[i] * sb); })();
    const L = Math.hypot(...o); return o.map(v => v / L);
  }
  function mix(a, b, k) {
    const f = Object.assign({}, k < .5 ? a : b, { t: a.t + (b.t - a.t) * k, left: a.left + (b.left - a.left) * k, p: new Map(), m: new Map(), s: new Map(), k: new Map(), f: new Map() });
    for (const set of ['p', 'm', 's', 'k', 'f']) for (const [id, p] of a[set]) {
      const q = b[set].get(id); if (!q) { if (set === 'p' || k < .5) f[set].set(id, p); continue; }
      const o = Object.assign({}, k < .5 ? p : q); f[set].set(id, o);
      if (set === 'p') { o.ty = p.ty + wrap(q.ty - p.ty) * k; o.tp = p.tp + (q.tp - p.tp) * k; o.aty = p.aty + wrap(q.aty - p.aty) * k; o.atp = p.atp + (q.atp - p.atp) * k; o.sy = p.sy + wrap(q.sy - p.sy) * k; continue; }
      if (hyp(q.x - p.x, q.y - p.y, q.z - p.z) > FAR) continue;
      for (const v of ['x', 'y', 'z']) o[v] = p[v] + (q[v] - p[v]) * k;
      if (p.q) { o.q = slerp(p.q, q.q, k); X.angles(o); }
      else if (p.yaw !== undefined) { o.yaw = p.yaw + wrap(q.yaw - p.yaw) * k; o.pitch = p.pitch + (q.pitch - p.pitch) * k; }
    }
    for (const set of ['m', 's', 'k', 'f']) for (const [id, q] of b[set]) if (!a[set].has(id) && k >= .5) f[set].set(id, q);
    if (a.b && b.b) { f.b = new Map(); for (const [id, p] of a.b) { const q = b.b.get(id); if (q) f.b.set(id, mixBlock(p, q, k)); } for (const [id, q] of b.b) if (!a.b.has(id)) f.b.set(id, q); }
    return f;
  }
  // one block between two snapshots
  function mixBlock(p, q, k) {
    if (p === q || hyp(q[2] - p[2], q[3] - p[3], q[4] - p[4]) > 9) return q;
    const o = p.slice(); for (let i = 2; i < 5; i++) o[i] += (q[i] - p[i]) * k;
    const sg = p[5] * q[5] + p[6] * q[6] + p[7] * q[7] + p[8] * q[8] < 0 ? -k : k; let n = 0;
    for (let i = 5; i < 9; i++) { o[i] = p[i] * (1 - k) + q[i] * sg; n += o[i] * o[i]; } n = Math.sqrt(n) || 1; for (let i = 5; i < 9; i++) o[i] /= n;
    o[1] = q[1];
    return o;
  }
  function at(t) {
    if (snaps.length) t = playback = Math.max(playback, Math.min(t, snaps[snaps.length - 1].t));
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].t <= t || !i) { const a = snaps[i], b = snaps[i + 1]; return b ? mix(a, b, clamp((t - a.t) / Math.max(.001, b.t - a.t), 0, 1)) : a; }
    return null;
  }
  function take(list) { for (const e of list || []) if (e[0] > heard) { heard = e[0]; pending.push(e); } }

  // ---------- your own missile, ahead of the host ----------
  // From the newest snapshot, fly on with the stick you are holding now for about as long as the round trip, so
  // what you see is where the host will have it once your input arrives. Corrections fade out instead of jumping.
  function ahead(c, newest, fresh) {
    const base = newest && newest.m.get(c.id);
    if (!base) { fore = null; drawnMe = null; return null; }
    if (fresh || !fore) {
      const p = Object.assign({}, base, { hist: [], q: base.q.slice(), w: base.w.slice(), hk: base.hk && base.hk.slice(), u: null }), ping = (G && G.net && G.net.ping && G.net.ping()) || 80;
      const lead = clamp(ping / 1000 + Math.max(0, performance.now() / 1000 - foreAt), 0, .35);
      for (let t = 0; t < lead; t += X.DT) X.fly(p, man ? base : lastStick, X.DT);
      if (fore && drawnMe) { foreGap.x = drawnMe.x - p.x; foreGap.y = drawnMe.y - p.y; foreGap.z = drawnMe.z - p.z; if (hyp(foreGap.x, foreGap.y, foreGap.z) > 30) foreGap.x = foreGap.y = foreGap.z = 0; }
      fore = p;
    } else for (let t = 0; t < c.dt - 1e-6; t += X.DT) X.fly(fore, man ? base : lastStick, Math.min(X.DT, c.dt - t));
    fore.slung = 0;
    const k = Math.exp(-c.dt * 6); foreGap.x *= k; foreGap.y *= k; foreGap.z *= k;
    const o = Object.assign({}, fore, { x: fore.x + foreGap.x, y: fore.y + foreGap.y, z: fore.z + foreGap.z });
    drawnMe = o; return o;
  }

  // ---------- scene ----------
  function open() {
    close();
    if (!style) { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    root = new T.Group(); root.name = 'Missile Mania'; world = V.world(); root.add(world); E.scene.add(root); fx = X.Fx(root);
    leadMark = V.ring(0xffd23f); leadMark.visible = false; root.add(leadMark);
    if (document.body && document.body.classList) document.body.classList.add('mm-on');
    reset();
  }
  function reset() { launchBuffer=0;launchClick=false;gunRound = -1; snaps = []; lastMm = null; offset = null; playback = -Infinity; shown = null; pending = []; heard = -1; gap = .05; late = 0; delay = .06; fore = null; drawnMe = null; man = false; flying = false; view = null; camWas = null; boostT = 0; watchId = ''; readyPre = false; panelKey = ''; gunAim = flyAim = null; camPos = null; }
  // a bunker's drawn parts: its group, the flak mount, the other upgrades on the roof, the decoy and the labels
  const partsOf = b => [b.g.userData.mount, ...Object.values(b.g.userData.dev).map(d => d.g), b.decoy].filter(Boolean);
  function dropBunker(b) {
    for (const o of [b.g, ...partsOf(b)]) { root.remove(o); V.dispose(o); }
    for (const k of ['label', 'dlabel']) if (b[k]) { root.remove(b[k]); E.disposeLabel(b[k]); b[k] = null; }
    b.key = b.dkey = '';
  }
  // ---------- the bunkers' blocks, and what breaks off them ----------
  // A block that is there one frame and gone the next shattered (or fell away): it bursts into chips and dust.
  function blocks(list, dt) {
    if (!list) return;
    if (!fortMesh) { fortMesh = V.Fort(X.plan.length * 8 * 2 + 40); root.add(fortMesh); }
    // a piece just put up drops into place from above it
    let draw = list; const now = riseT += dt * 1000;
    if (rising.size) {
      draw = new Map(list);
      for (const [id, t] of rising) { const u = (now - t) / 300, k = list.get(id); if (u >= 1 || !k) { rising.delete(id); continue; } if (u < 0) { draw.delete(id); continue; } const q = k.slice(); q[3] += 7 * (1 - u) * (1 - u); draw.set(id, q); }
    }
    fortMesh.set(draw.values());
    const far = !E.camera ? null : E.camera.position;
    for (const [id, k] of drawnBlocks) if (!list.has(id)) {
      const e = X.bext(k[1]), big = e[0] * e[1] * e[2], halves = [...list.values()].some(q => q[0] >= X.plan.length * bunkers.size && hyp(q[2] - k[2], q[3] - k[3], q[4] - k[4]) < e[0] + .5);
      chip(k, halves ? 4 : Math.min(14, 5 + Math.round(big * 4)), halves ? 3 : 7);
      if (!halves) { puff(k[2], k[3], k[4], 0xb8b4a8, 4 + big * 2, 1.4, false); if (far && hyp(k[2] - far.x, k[4] - far.z) < 160) SND.at('impact_wood', k[2], k[3], k[4], .45, 'mmk'); }
    }
    drawnBlocks = list;
    stepChips(dt);
  }
  const rising = new Map(); let riseT = 0;
  const NCH = E.mobile ? 150 : 320, _m4 = new T.Matrix4(), _q4 = new T.Quaternion(), _e4 = new T.Euler(), _p4 = new T.Vector3(), _s4 = new T.Vector3();
  function chipMesh() {
    if (chips) return;
    { const mesh = new T.InstancedMesh(new T.BoxGeometry(.5, .32, .4), new T.MeshLambertMaterial({ color: 0xffffff }), NCH); mesh.frustumCulled = false; for (let i = 0; i < NCH; i++) mesh.setMatrixAt(i, _m4.makeScale(0, 0, 0)); root.add(mesh); chips = { mesh, i: 0, live: Array(NCH).fill(null) }; }
  }
  // one burning lump of a bunker, trailing smoke
  function lump(x, y, z, vx, vy, vz, color) {
    chipMesh(); const i = chips.i; chips.i = (i + 1) % NCH;
    chips.live[i] = { x, y, z, vx, vy, vz, r: (Math.random() - .5) * 5, s: 2.2 + Math.random() * 3, t: 0, life: 6, hot: 0 };
    chips.mesh.setColorAt(i, _c.set(color).multiplyScalar(.5 + Math.random() * .3)); if (chips.mesh.instanceColor) chips.mesh.instanceColor.needsUpdate = true;
  }
  function chip(k, n, speed) {
    chipMesh();
    if (E.mobile || (G && G.reduce)) n = Math.ceil(n / 2);
    const col = new T.Color((X.MATS[X.bmat(k[1])] || X.MATS[0]).color), r = () => (Math.random() - .5) * 2, e = X.bext(k[1]);
    for (let j = 0; j < n; j++) {
      const i = chips.i; chips.i = (i + 1) % NCH;
      chips.live[i] = { x: k[2] + r() * e[0], y: k[3] + r() * e[1], z: k[4] + r() * e[2], vx: r() * speed, vy: Math.random() * speed, vz: r() * speed, r: r() * 3, s: .5 + Math.random() * 1.1, t: 0 };
      chips.mesh.setColorAt(i, col.clone().multiplyScalar(.75 + Math.random() * .3));
    }
    if (chips.mesh.instanceColor) chips.mesh.instanceColor.needsUpdate = true;
  }
  function stepChips(dt) {
    if (!chips) return;
    for (let i = 0; i < NCH; i++) {
      const c = chips.live[i]; if (!c) continue;
      c.t += dt; const life = c.life || 3; if (c.t > life) { chips.live[i] = null; chips.mesh.setMatrixAt(i, _m4.makeScale(0, 0, 0)); continue; }
      c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      const g = X.floorAt(c.x, c.y, c.z) + .15; if (c.y < g) { c.y = g; c.vy = Math.abs(c.vy) * .25; c.vx *= .5; c.vz *= .5; }
      _e4.set(c.r * c.t * 3, c.r * c.t * 2, 0); _q4.setFromEuler(_e4); _s4.setScalar(c.s * Math.min(1, (life - c.t) * 2));
      if (c.hot !== undefined && c.t < 3.4 && (c.hot -= dt) <= 0) { c.hot = E.mobile ? .09 : .028; fx.put({ x: c.x, y: c.y, z: c.z, vy: 1, size: [1.1, 4], life: 1.5, ramp: 'soot', a: .55, drag: 1, rise: 1 }); fx.put({ x: c.x, y: c.y, z: c.z, vy: 2, size: [1.9, .5], life: .3, ramp: 'flame', tile: 2, a: .8, drag: 1 }); } _p4.set(c.x, c.y, c.z);
      chips.mesh.setMatrixAt(i, _m4.compose(_p4, _q4, _s4));
    }
    chips.mesh.instanceMatrix.needsUpdate = true;
  }
  function dropMissile(o) { ghost(o, false); root.remove(o.g); V.dispose(o.g); if (o.glow) { root.remove(o.glow); o.glow.material.dispose(); } if (o.trail) { ghosts.push({ o: o.trail, t: 0 }); } }
  function clear() {
    for (const o of bunkers.values()) dropBunker(o); bunkers.clear();
    if (fortMesh) { root.remove(fortMesh); V.dispose(fortMesh); fortMesh = null; } drawnBlocks = new Map();
    if (chips) { root.remove(chips.mesh); chips.mesh.geometry.dispose(); chips.mesh.material.dispose(); chips.mesh.dispose(); chips = null; }
    for (const o of missiles.values()) dropMissile(o); missiles.clear();
    for (const o of seekers.values()) dropMissile(o); seekers.clear(); for (const o of kids.values()) dropMissile(o); kids.clear(); rising.clear();
    for (const set of [ropes, chutes]) { for (const o of set.values()) { root.remove(o); V.dispose(o); } set.clear(); }
    for (const o of flares.values()) { root.remove(o); o.material.dispose(); } flares.clear();
    for (const t of tracers) { root.remove(t.o); } tracers.length = 0; hitCam = null;
    if (fx) fx.clear();
    for (const g of ghosts) { root.remove(g.o); g.o.geometry.dispose(); g.o.material.dispose(); } ghosts.length = 0;
    for (const b of bits) { root.remove(b.o); V.dispose(b.o); } bits.length = 0;
    Y.close();
  }
  function close() {
    if (mini) { mini.remove(); mini = null; } if (document.body && document.body.classList) document.body.classList.remove('mm-on');
    Y.close(); if (panel) { panel.remove(); panel = null; } if (warnEl) { warnEl.remove(); warnEl = null; }
    if (dirEl) { dirEl.remove(); dirEl = null; } jammed(false); if (jamEl) { jamEl.remove(); jamEl = null; } seen.clear(); if (reticle) { reticle.remove(); reticle = null; } if (nose) { nose.remove(); nose = null; } if (velEl) { velEl.remove(); velEl = null; } if (slowEl) { slowEl.remove(); slowEl = null; } Fl.closeDash();
    if (!root) return;
    clear(); fx.close(); fx = null; V.dispose(leadMark); E.scene.remove(root); V.dispose(world); V.freeAll(); root = world = leadMark = null; round = -1; reset();
    const cm = E.camera; if (cm) { cm.far = 400; cm.updateProjectionMatrix(); }
  }
  const tracerGeo = new T.BoxGeometry(.2, .2, 7), glowGeo = new T.BoxGeometry(.46, .46, 9), tracerMat = new T.MeshBasicMaterial({ color: 0xfff3c4 }), autoMat = new T.MeshBasicMaterial({ color: 0xffc08a });
  const glowMat = new T.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: .55, depthWrite: false });
  function bolt(auto) { const o = new T.Mesh(tracerGeo, auto ? autoMat : tracerMat); o.add(new T.Mesh(glowGeo, glowMat)); if (auto) o.scale.set(.7, .7, .6); return o; }
  const _b = new T.Vector3();
  // one soft puff of a colour. add: it glows
  const _c = new T.Color();
  function puff(x, y, z, color, size, life, add) {
    _c.set(color); const a = [0, _c.r, _c.g, _c.b, add ? 1 : 0];
    fx.put({ x, y, z, size: [size * .4, size * 1.2], life, ramp: [a, [1, ...a.slice(1)]], tile: add ? 0 : 1, a: add ? .9 : .6, drag: 1, vy: 1.2 });
  }
  const camDist = (x, y, z) => { const q = E.camera.position; return hyp(x - q.x, y - q.y, z - q.z); };
  // the ground shakes by how big it was and how close
  const rock = (x, y, z, k, reach) => { if (G && !G.reduce) G.shake = Math.max(G.shake || 0, k * clamp(1 - camDist(x, y, z) / reach, 0, 1)); };
  function boom(x, y, z, size, water) {
    if (water) return fx.splash(x, z, 7);
    fx.boom(x, y, z, size); rock(x, y, z, .07 * size, 30 + size * 7);
  }
  // A bunker going up (fx.doom), with burning lumps of it thrown across the bay, and the sound of it everywhere
  function doom(id, b) {
    const { x, y, z } = b.g.position, d = camDist(x, y, z), C = X.MATS[0].color;
    fx.doom(x, y, z, (px, py, pz, vx, vy, vz) => lump(px, py, pz, vx, vy, vz, Math.random() < .25 ? b.cl : C));
    SND.at('mm_doom', x, y + 4, z, d < 120 ? 1 : .8, 'mmd' + id); if (d > 320) SND.play('mm_doom', .35);
    if (!G.reduce) { const k = clamp(1.5 - d / 260, .25, 1.3); setTimeout(() => { if (G) G.shake = Math.max(G.shake || 0, k); }, 140); setTimeout(() => { if (G) G.shake = Math.max(G.shake || 0, k * .6); }, 800); }
  }
  // ---------- loose blocks ----------
  // A missile that blows up or drops its booster comes apart into the blocks it was built from.
  function scatter(o, d, which, vx, vy, vz, hard, cl) {
    for (const p of V.debris(d, cl, o.g, which)) {
      while (bits.length > 140) { const b = bits.shift(); root.remove(b.o); V.dispose(b.o); }
      const L = hyp(p.rx, p.ry, p.rz) || 1, out = hard ? 8 + Math.random() * 12 : 1.5 + Math.random() * 2.5, k = hard ? .3 : .95;
      root.add(p.o);
      bits.push({ o: p.o, t: 0, life: 2.6 + Math.random(), vx: vx * k + (p.rx / L + Math.random() - .5) * out, vy: vy * k + (p.ry / L) * out + Math.random() * (hard ? 7 : 1), vz: vz * k + (p.rz / L + Math.random() - .5) * out,
        sx: (Math.random() - .5) * (hard ? 14 : 4), sy: (Math.random() - .5) * (hard ? 14 : 4), sz: (Math.random() - .5) * (hard ? 14 : 4) });
    }
  }
  function stepBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i], o = b.o; b.t += dt;
      if (b.t > b.life) { root.remove(o); V.dispose(o); bits.splice(i, 1); continue; }
      b.vy -= 9.8 * dt; o.position.x += b.vx * dt; o.position.y += b.vy * dt; o.position.z += b.vz * dt;
      o.rotation.x += b.sx * dt; o.rotation.y += b.sy * dt; o.rotation.z += b.sz * dt;
      const g = X.floorAt(o.position.x, o.position.y, o.position.z) + .3;
      if (o.position.y < g) { o.position.y = g; b.vy = Math.abs(b.vy) * .3; b.vx *= .55; b.vz *= .55; b.sx *= .5; b.sy *= .5; b.sz *= .5; }
      if (b.t > b.life - .5) o.scale.setScalar(Math.max(.01, (b.life - b.t) * 2));
    }
  }
  // Every block of a missile that is still on it
  const kept = (m, o) => m.d.blocks.map((b, i) => i).filter(i => !(o.dropped && m.d.drop.includes(i)));

  // ---------- events, at the time they happened on the host ----------
  function play(c, now) {
    const me = c.id, near = (x, y, z) => hyp(x - E.camera.position.x, y - E.camera.position.y, z - E.camera.position.z);
    // A nearby explosion, local damage and destruction can describe the same
    // impact. Share the local playback cooldown, keeping distant cues separate.
    const blastKey = (x, y, z, key) => near(x, y, z) < 30 ? 'global' : key;
    for (let i = 0; i < pending.length; i++) {
      const e = pending[i]; if (e[2] / 1000 > now + .02) continue;
      pending.splice(i--, 1);
      const k = M.KINDS[e[1]];
      if (k === 'fire') {
        const [, , t, n, own, gun, x, y, z, vx, vy, vz] = e, auto = gun & 1, side = gun >> 1 & 1, o = bolt(auto), L = hyp(vx, vy, vz) || 1, dir = [vx / L, vy / L, vz / L], b = bunkers.get(own);
        o.position.set(x, y, z); o.lookAt(x + vx, y + vy, z + vz); root.add(o);
        // the flash is at the end of the barrel as it is drawn, and that barrel kicks back
        let px = x, py = y, pz = z; const u = b && b.g.userData, br = u && !auto && u.barrels[side];
        if (br) { u.kick[side] = 1; br.updateWorldMatrix(true, false); _b.set(0, 0, -4.5).applyMatrix4(br.matrixWorld); px = _b.x; py = _b.y; pz = _b.z; }
        // the shell leaves from there too, and is back on its true line a moment later
        tracers.push({ o, n, x, y, z, vx, vy, vz, t0: t / 1000, life: auto ? X.W.auto.life : X.W.flak.life, ox: px - x, oy: py - y, oz: pz - z });
        if (camDist(px, py, pz) < 420) fx.muzzle(px, py, pz, dir, !auto);
        if (own === me && !auto && !flying) G.shake = Math.max(G.shake || 0, .1);
        if (own === me) SND.play(auto ? 'smg' : 'mm_flak', auto ? .18 : .3, auto ? 0 : side ? .25 : -.25, auto ? 1 : side ? 1.04 : .97); else SND.at(auto ? 'smg' : 'mm_flak', x, y, z, .55, 'mmf' + own);
      } else if (k === 'burst') {
        const [, , , n, x, y, z, bits] = e, hit = bits & 1, wall = bits & 2, j = tracers.findIndex(q => q.n === n);
        const small = j >= 0 && tracers[j].o.material === autoMat;
        if (j >= 0) { root.remove(tracers[j].o); tracers.splice(j, 1); }
        if (wall) { fx.sparks(x, y, z, 9, 18, { life: .35 }); fx.smoke(x, y, z, 3, 2.4, .9, 'dust'); } else fx.flak(x, y, z, !!hit, small);
        if (hit) SND.at('mm_blast', x, y, z, .5, 'mmb'); else if (wall) SND.at('impact_metal', x, y, z, .25, 'mmw');
      } else if (k === 'boom') {
        const [, , , id, x, y, z, how, by] = e, o = missiles.get(id), mm = (shown && shown.m.get(id)) || (o && o.last);
        if (o && mm && !o.burst) { o.burst = true; scatter(o, mm.d, kept(mm, o), mm.vx, mm.vy, mm.vz, how !== 'fuel', o.cl); o.g.visible = false; }
        boom(x, y, z, how === 'bunker' ? 13 : how === 'decoy' ? 11 : 8, how === 'water');
        if (how !== 'lost' && how !== 'range') SND.at(how === 'water' ? 'snow_splat' : 'mm_blast', x, y, z, how === 'bunker' ? 1 : .8, blastKey(x, y, z, 'mmx' + id));
        if (id === me) {
          G.shake = Math.max(G.shake || 0, .4);
          if ((how === 'bunker' || how === 'decoy') && by !== me && mm && !hitCam) hitCam = { x, y: y + 1, z, t: 0, life: 1.25, far: 26, yaw: Math.atan2(-mm.vx, -mm.vz) };
          const why = hitCam && hitCam.down && hitCam.t < .1 ? '' : { ground: 'Crashed', water: 'Into the water', bunker: by === me ? 'You hit your own bunker' : 'Direct hit!', decoy: by === me ? 'You hit your own decoy' : 'Hit a decoy', shot: 'Shot down', fuel: 'Out of fuel', clock: 'Flight clock ran out', det: 'Detonated', range: 'Left the range', time: 'Out of time' }[how];
          if (why) c.say(why, how === 'shot' && by && c.s.pl[by] ? 'by ' + c.name(by) : shown && shown.left > X.WAVE.rearm ? 'Hold on, another one is coming up' : '', 1600);
        } else if (how === 'shot' && by === me) { c.feed('You shot down ' + c.name(id) + '’s missile'); c.mark(false); }
      } else if (k === 'pip') {
        // one of the missiles somebody's split into
        const [, , , id, x, y, z, how] = e;
        boom(x, y, z, how === 'bunker' || how === 'decoy' ? 7 : 5, how === 'water'); if (how !== 'lost' && how !== 'range') SND.at(how === 'water' ? 'snow_splat' : 'mm_blast', x, y, z, how === 'bunker' ? .7 : .45, 'mmk' + id + Math.round(x));
      } else if (k === 'split') {
        const [, , , id, n] = e, m = shown && shown.m.get(id); if (!m) continue;
        fx.split(m.x, m.y, m.z, X.forward(m.yaw, m.pitch)); if (id === me) { SND.play('mm_split', .8); G.shake = Math.max(G.shake || 0, .15); c.say(n + 1 + ' missiles', 'The others go for whatever bunker you fly at', 1300); } else SND.at('mm_split', m.x, m.y, m.z, .7, 'mmsp' + id);
      } else if (k === 'run') {
        if (e[3] === me) { c.say(e[4] === 'tunnel' ? 'Straight through!' : 'Canyon run!', 'You get a boost back', 1300); SND.play('install', .7); }
      } else if (k === 'veil') {
        const [, , , id] = e, m = shown && shown.m.get(id); if (!m) continue;
        fx.veil(m.x, m.y, m.z); if (id === me) SND.play('mm_cloak', .8); else SND.at('mm_cloak', m.x, m.y, m.z, .6, 'mmcl' + id);
      } else if (k === 'perk') {
        const [, , , id, i, lvl] = e, it = X.PERKS[i], b = bunkers.get(id); if (!it) continue;
        if (id === me) { SND.play('install', .7); if (!Y.isOpen()) c.say(it.name + (lvl > 1 ? ' ' + lvl : ''), it.info(lvl), 2200); }
        if (b && it.side === 'b') puff(b.g.position.x, b.g.position.y + 7, b.g.position.z, 0xffe2a0, 9, .7, true);
      } else if (k === 'site') {
        const [, , , id, n] = e, b = bunkers.get(id), S = X.SITES[n]; if (!b || !S) continue;
        const f = X.frame(b.g.userData.slot), at = X.toWorld(f, ...S.at), t = riseT, first = X.seatId(plansOf(shown), b.g.userData.slot, 0);
        S.blocks.forEach((j, q) => { if (!drawnBlocks.has(first + j)) rising.set(first + j, t + q * 45); });
        const land = () => { if (!fx) return; fx.skirt(at[0], X.floor(at[0], at[2]) + .2, at[2], 4, 12); SND.at('bb_thud', at[0], at[1], at[2], id === me ? .8 : .4, 'mmst' + id); };
        setTimeout(land, 280 + S.blocks.length * 20); if (id === me) SND.play('install', .5);
      } else if (k === 'hit') {
        const [, , , vic, dmg, by] = e, b = bunkers.get(vic);
        if (vic === me) { G.shake = Math.max(G.shake || 0, .9); SND.play('mm_blast', .8); if (by && by !== me) c.feed(c.name(by) + ' hit your core for ' + dmg); }
        if (by === me && vic !== me) { c.mark(false); c.feed('+' + dmg + ' on ' + c.name(vic) + '’s core'); }
        if (b) b.flash = .4;
      } else if (k === 'wall') {
        const [, , , vic, n, by] = e;
        if (vic === me && by !== me) { G.shake = Math.max(G.shake || 0, .6); if (n > 2) c.feed(c.name(by) + ' blew ' + n + ' blocks off your bunker'); }
        if (by === me && vic !== me) { c.mark(false); c.feed(n + (n === 1 ? ' block' : ' blocks') + ' off ' + c.name(vic) + '’s bunker'); }
      } else if (k === 'crush') {
        const [, , , vic, dmg] = e;
        if (vic === me) { G.shake = Math.max(G.shake || 0, .5); c.say('The roof is coming in', 'Falling blocks hit your core for ' + dmg, 1600); }
      } else if (k === 'mount') {
        const [, , , vic, item] = e, b = bunkers.get(vic), it = X.SHOP[item] || X.ITEM.flak;
        if (vic === me) { c.say(it.name + ' knocked out', 'Its block fell off the roof' + (X.has((shown && shown.p.get(me) || {}).up, 'repair') ? ' until the crew rebuilds it' : ''), 2200); SND.play('impact_metal', .8); }
        if (b) b.flash = .5;
      } else if (k === 'fell') {
        const b = X.land.marks[e[3]];
        if (b && e[4] === me) { hitCam = { x: b[0], y: b[1], z: b[2], t: 0, life: 1.9, far: 22 + b[4] * 1.6, yaw: Math.atan2(b[0], b[2]) + Math.PI, down: 1 }; c.say(({ light: 'Lighthouse', crane: 'Crane', mast: 'Radio mast', wreck: 'Wreck' })[b.kind] + ' down!', '', 1600); }
        if (b && fx) { boom(b[0], b[1] + b[4] * .4, b[2], 9); boom(b[0], b[1] - b[4] * .6, b[2], 7); for (let i = 0; i < 26; i++) lump(b[0] + (Math.random() - .5) * b[3] * 2, b[1] - b[4] + Math.random() * b[4] * 2, b[2] + (Math.random() - .5) * b[5] * 2, (Math.random() - .5) * 16, 4 + Math.random() * 12, (Math.random() - .5) * 16, [0xd6452f, 0xf3ece0, 0x6b4a30][i % 3]); }
      } else if (k === 'down') {
        const [, , , vic] = e, b = bunkers.get(vic);
        if (b) {
          const { x, y, z } = b.g.position; doom(vic, b);
          // everybody with nothing better to look at sees it go, and so does whoever did it
          if (vic === me || e[4] === me || (shown && shown.p.get(me) || { state: 3 }).state === 3) hitCam = { x, y: y + 9, z, t: 0, life: vic === me ? 5 : 3.4, far: 76, yaw: hitCam ? hitCam.yaw : Math.atan2(x, z) + Math.PI, down: 1 };
        }
      } else if (k === 'struck') {
        const [, , , id] = e;
        if (id === me) { G.shake = Math.max(G.shake || 0, .25); SND.play('impact_metal', .5); }
      } else if (k === 'seeker') {
        const [, , , , own, tgt] = e, b = bunkers.get(own);
        if (b) SND.at('mm_ignite', b.g.position.x, b.g.position.y + 10, b.g.position.z, .7, 'mms' + own);
        if (tgt === me) { c.say('Heat-seeker locked on!', fore && fore.flares > 0 ? 'Drop a flare' : 'Turn hard', 1400); SND.play('mm_lock', .8); }
      } else if (k === 'pop') {
        const [, , , , x, y, z, hit] = e; boom(x, y, z, hit ? 6 : 4.5); SND.at('mm_blast', x, y, z, hit ? .8 : .5, 'mmp');
      } else if (k === 'flare') {
        const [, , , id] = e, m = shown && shown.m.get(id); if (m) SND.at('bb_light', m.x, m.y, m.z, .6, 'mml' + id);
      } else if (k === 'emp') {
        const [, , , vic, secs] = e, b = bunkers.get(vic);
        if (b) { puff(b.g.position.x, b.g.position.y + 6, b.g.position.z, 0x6fb6ff, 22, .7, true); b.flash = .6; }
        if (vic === me) { c.say('EMP!', 'Your defences are down for ' + secs + ' s', 1800); SND.play('impact_metal', .7); }
      } else if (k === 'cl') {
        for (let j = 4; j + 2 < e.length; j += 3) { const x = e[j], z = e[j + 1], y = e[j + 2] + 1; setTimeout(() => { if (fx) boom(x, y, z, 5); }, (j - 4) * 35); }
        if (e.length > 6) SND.at('mm_blast', e[4], e[6], e[5], .6, 'mmc');
      } else if (k === 'wave') {
        const [, , , n, fly] = e;
        readyPre = false; readyKey = '';
        if (fly && n > 1) { SND.play('go', .55); c.say('Wave ' + n + ' \u00b7 Launch!', X.ramp(n) > 1 ? 'Hits on cores count \u00d7' + X.ramp(n).toFixed(1) : '', 1800); }
        else if (!fly) SND.play('ui_confirm', .5);
      } else if (k === 'fix') {
        const [, , , own, id] = e, kb = shown && shown.b && shown.b.get(id), b = bunkers.get(own);
        if (b) b.fixT = 1.2;
        if (kb) { puff(kb[2], kb[3], kb[4], 0xd8d2c0, 4, 1, false); SND.at('install', kb[2], kb[3], kb[4], .35, 'mmr' + own); }
      } else if (k === 'jam') {
        const [, , , own, mid] = e;
        if (mid === me) { c.say('Jammed!', 'Your camera is scrambled for a moment', 1500); SND.play('beep', .6); }
        if (own === me) c.feed('Your jammer scrambled ' + c.name(mid) + '’s missile');
      } else if (k === 'decoy') {
        const [, , , own, by, x, y, z] = e;
        boom(x, y + 2, z, 13); SND.at('mm_blast', x, y, z, .9, 'mmy' + own);
        chip([0, X.bst(0, 0, 0), x, y + 1.5, z, 0, 0, 0, 1], 14, 8); puff(x, y + 1, z, 0xb8b4a8, 10, 1.6, false);
        if (by === me && own !== me) c.say('That was a decoy', c.name(own) + '’s real bunker is still standing', 1800);
        if (own === me) c.feed(by && by !== me ? c.name(by) + ' fell for your decoy' : 'Your decoy is gone');
      } else if (k === 'launch') {
        const [, , , id] = e, b = bunkers.get(id);
        if (b) fx.lift(b.g.position.x, b.g.position.y + X.BUNKER.top, b.g.position.z);
        if (b && id !== me) SND.at('mm_ignite', b.g.position.x, b.g.position.y + 9, b.g.position.z, .65, 'mml' + id);
        if (id === me) { man = false; SND.play('mm_ignite', .86); }
      }
      void near;
    }
    if (pending.length > 80) pending.splice(0, pending.length - 80);
  }

  // ---------- one drawn frame ----------
  function frame(c) {
    G = c.G; const s = c.s;
    if (!s || s.mode !== 'missile') { if (root) close(); return; }
    const broken=s.mm?.broken||[],key=[s.map,s.rd,...broken].join('/');
    if(!root||world.userData.course!==key){
      X.course(s.map,broken);
      if(!root||world.userData.map!==s.map){miniBase=null;open();world.userData.map=s.map;}
      else{const old=world.children[2];world.remove(old);V.dispose(old);const next=V.rocks();world.add(next);world.children.splice(2,0,world.children.pop());}
      world.userData.course=key;
    }
    if (E.camera.far !== 1500) { E.camera.far = 1500; E.camera.updateProjectionMatrix(); }
    lastC = c;
    if (!c.inPlay) { if (round !== -1) { clear(); reset(); round = -1; } between(c, null); warn(''); overlay(c, null); if (mini) mini.hidden = true; return; }
    if (round !== s.rd) { clear(); reset(); round = s.rd; }
    const W = c.host ? M.pump(c.hs, c.dt) : null, now = performance.now() / 1000;
    let newest = null, fresh = false;
    if (W) { shown = decode(X.pack(W.m), X.designs(W.m)); shown.b = new Map(W.m.fort.list().map(k => [k[0], k])); shown.w = W.m.result ? W.m.result.winner : undefined; take(W.fx); newest = shown; playback = shown.t; }
    else {
      const s2 = s.mm;
      if (s2 && s2 !== lastMm && s2.r === s.rd && Array.isArray(s2.p)) {
        lastMm = s2; const f = decode(s2, s.md, s.mb, s.mv), prev = snaps[snaps.length - 1]; take(s2.e);
        if (prev && f.t < prev.t - 1) { snaps = []; offset = null; playback = -Infinity; }
        if (prev && f.t === prev.t) snaps[snaps.length - 1] = f; else if (!prev || f.t > prev.t) snaps.push(f);
        while (snaps.length > 30) snaps.shift();
        if (!prev || f.t > prev.t) {
          const o = f.t - now; if (prev) gap += (Math.min(.25, f.t - prev.t) - gap) * .08;
          late = Math.max(late * Math.pow(.92, prev ? Math.min(.25, f.t - prev.t) * 30 : 1), offset === null ? 0 : Math.min(.15, offset - o));
          delay += (clamp(gap * 1.25 + late * .6, .03, .12) - delay) * .08;
          offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06);
          fresh = true; foreAt = now;
        }
      }
      if (snaps.length) { shown = at(now + (offset || 0) - delay); newest = snaps[snaps.length - 1]; }
    }
    if (!shown) { between(c, null); return; }
    const nb = newest && newest.m.get(c.id); jamNow = nb && nb.jam || 0;
    const mine = W ? shown.m.get(c.id) : ahead(c, newest, fresh);
    if (mine) { shown = Object.assign({}, shown, { m: new Map(shown.m) }); shown.m.set(c.id, mine); }
    flying = !!mine; if (!flying) man = false;
    play(c, shown.t);
    draw(c, now);
    between(c, shown);
    overlay(c, shown);
    map(c, now);
  }

  const plansOf = f => X.plans([...f.p.values()].map(q => [q.slot, q.mat]));
  function draw(c, now) {
    const s = c.s, dt = c.dt;
    // bunkers, with the upgrades bought for them (rebuilt when that changes)
    const plans = plansOf(shown);
    for (const [id, p] of shown.p) {
      let b = bunkers.get(id);
      const cl = c.color((s.pl[id] && s.pl[id].cl | 0) % 10);
      if (!b || b.up !== p.up || b.cl !== cl || b.side !== p.side) {
        if (b) dropBunker(b);
        b = Object.assign(b || {}, { g: V.bunker(p.slot, cl, p.up), up: p.up, cl, side: p.side, flash: 0, dead: false, decoy: null, fixT: 0 });
        if (X.has(p.up, 'decoy')) b.decoy = V.decoy(cl);
        root.add(b.g, ...partsOf(b)); bunkers.set(id, b);
      }
      const u = b.g.userData, gunHere = id === c.id && (!flying || man) && gunAim, dead = p.state === 3, f = X.frame(p.slot);
      // each upgrade rides on its block; one whose block fell goes along with it, dead
      for (const k in X.SEATS) {
        const d = k === 'flak' ? { g: u.mount } : u.dev[k]; if (!d) continue;
        // The guns are bolted to independent supports, not destructible roof panels.
        const fixed=k==='flak'||k==='auto', seat=X.SEATS[k];
        const base=fixed && X.toWorld(f,seat.pivot[0],k==='flak'?X.BUNKER.mount:X.BUNKER.tall,seat.pivot[2]);
        const kb = fixed?[0,0,...base,0,Math.sin(f.a/2),0,Math.cos(f.a/2)]:shown.b && shown.b.get(X.seatId(plans, p.slot, X.SEATS[k].j)), on = !!kb && !dead;
        d.g.visible = !!kb;
        if (!kb) continue;
        const q = [kb[5], kb[6], kb[7], kb[8]], at = fixed?[0,0,0]:X.qrot(q, X.SEATS[k].at), ok = on && !(p.dn & X.ITEM[k].bit) && p.emp <= 0;
        d.g.position.set(kb[2] + at[0], kb[3] + at[1], kb[4] + at[2]); d.g.quaternion.set(q[0], q[1], q[2], q[3]);
        if (k === 'auto' && ok) { d.turn.rotation.y = p.aty - f.a; d.tilt.rotation.x = p.atp; }
        if (k === 'seeker' && ok) d.turn.rotation.y = p.sy - f.a;
        if (k === 'radar' && ok) d.dish.rotation.y += dt * 1.8;
        if (k === 'jammer') d.mast.rotation.y += ok && p.jcd <= 0 ? dt * 3 : 0;
      }
      const flakOk = !(p.dn & X.ITEM.flak.bit);
      u.turn.rotation.y = flakOk ? (gunHere ? gunAim.yaw : p.ty) - f.a : 0; u.tilt.rotation.x = flakOk ? (gunHere ? gunAim.pitch : p.tp) : -.3;
      for (const n of [0, 1]) { const br = u.barrels[n]; if (br) { u.kick[n] = Math.max(0, u.kick[n] - dt * 5.5); br.position.z = 1.15 * u.kick[n] * u.kick[n]; } }
      if (dead && (b.burn = (b.burn || 0) - dt) <= 0) { b.burn = E.mobile ? .3 : .12; fx.ruin(b.g.position.x, b.g.position.y, b.g.position.z); }
      // the repair crew walks round inside, and works fast when it has just put a block back
      b.fixT = Math.max(0, (b.fixT || 0) - dt);
      if (u.crew.visible) { const tt = performance.now() / 1000; u.crew.children.forEach((man, j) => { const a = man.userData.a + Math.sin(tt * .3 + j) * .5; man.position.set(Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3); man.rotation.y = -a; man.userData.arm.rotation.x = -Math.abs(Math.sin(tt * (b.fixT > 0 ? 14 : 3) + j)) * 1.2; }); u.crew.visible = !dead; }
      // the decoy, where it stands, until it is destroyed
      if (b.decoy) {
        const D = X.decoyAt(p.slot, p.side), up = p.decoy > 0 && !dead;
        b.decoy.visible = up; b.decoy.position.set(D.c[0], D.c[1] - D.half[1], D.c[2]); b.decoy.rotation.y = f.a;
      }
      if (dead !== !!b.dead) { b.dead = dead; u.core.traverse(o => { if (o.material && o.material.color) o.material.color.multiplyScalar(dead ? .3 : 1 / .3); }); if (dead) u.core.rotation.set(.25, .4, -.18); }
      b.flash = Math.max(0, (b.flash || 0) - dt);
      // the label over a rival bunker, and the same over its decoy: from out there you can't tell which is real
      const bounty = !dead && shown.lead === id, key = (dead ? 'x' : Math.ceil(p.hp)) + '|' + c.name(id) + (bounty ? '|$' : '');
      const tag = words => { const l = E.label(words, dead ? '#9aa0a6' : text(cl), true); l.material.depthTest = false; l.renderOrder = 8; root.add(l); return l; };
      if (id !== c.id && b.key !== key) { if (b.label) { root.remove(b.label); E.disposeLabel(b.label); } b.key = key; b.label = tag(dead ? c.name(id) + ' · out' : c.name(id) + ' · ' + Math.ceil(p.hp) + (bounty ? ' · bounty' : '')); }
      const fake = id !== c.id && b.decoy && b.decoy.visible, dk = fake ? key : '';
      if (b.dkey !== dk) { if (b.dlabel) { root.remove(b.dlabel); E.disposeLabel(b.dlabel); b.dlabel = null; } b.dkey = dk; if (fake) b.dlabel = tag(c.name(id) + ' · ' + Math.ceil(p.hp) + (bounty ? ' · bounty' : '')); }
      const place = (l, x, y, z) => { if (!l) return; const d = hyp(x - E.camera.position.x, z - E.camera.position.z); l.position.set(x, y + 16 + d * .02, z); const k = clamp(d * .045, 3, 22); l.scale.set(4 * k, k, 1); l.visible = !(flying && !man && d < 30) && !Y.isOpen(); };
      place(b.label, b.g.position.x, b.g.position.y, b.g.position.z);
      if (b.dlabel) place(b.dlabel, b.decoy.position.x, b.decoy.position.y, b.decoy.position.z);
    }
    for (const [id, b] of bunkers) if (!shown.p.has(id)) { dropBunker(b); bunkers.delete(id); }
    blocks(shown.b, dt);
    // missiles, built from their designs
    const cam = E.camera.position;
    for (const [id, m] of shown.m) {
      let o = missiles.get(id);
      const cl = c.color((s.pl[id] && s.pl[id].cl | 0) % 10);
      if (o && o.burst) continue;   // blown apart: its blocks are falling already
      if (!o || o.code !== m.d.code) {
        if (o) dropMissile(o);
        o = { g: V.missile(m.d, cl), code: m.d.code, cl, trail: V.trail(cl, 70), glow: V.glow(cl), tt: 0, dropped: m.stage > 0 };
        if (o.dropped) o.g.userData.stage.visible = false;
        o.glow.material.depthTest = true; root.add(o.g, o.trail, o.glow); missiles.set(id, o);
      }
      o.g.position.set(m.x, m.y, m.z); o.g.quaternion.set(m.q[0], m.q[1], m.q[2], m.q[3]); o.last = m;
      // the booster stage lets go
      if (m.stage > 0 && !o.dropped) { o.dropped = true; o.g.userData.stage.visible = false; scatter(o, m.d, m.d.drop, m.vx, m.vy, m.vz, false, cl); SND.at('mm_boost', m.x, m.y, m.z, .7, 'mmo' + id); }
      // out of sight: gone for everybody else, a pale ghost for whoever flies it (and for those who are out)
      const gone = m.cl > 0, hide = gone && !sees(c, id);
      if (gone && o.trail) { ghosts.push({ o: o.trail, t: 0 }); o.trail = null; } else if (!gone && !o.trail) { o.trail = V.trail(cl, 70); root.add(o.trail); if (o.was) { fx.veil(m.x, m.y, m.z); if (id === c.id) SND.play('mm_cloak', .5); else SND.at('mm_cloak', m.x, m.y, m.z, .5, 'mmcl' + id); } }
      o.was = gone; ghost(o, gone); o.g.visible = !hide;
      if (hide && (o.sh = (o.sh || 0) - dt) <= 0 && camDist(m.x, m.y, m.z) < 70) { o.sh = .09; fx.shimmer(m.x, m.y, m.z); }
      const burn = m.burning, last = m.d.stages.length - 1;
      for (const f of o.g.userData.flames) { const on = burn && (f.boost ? m.stage === 0 : m.stage === last); f.m.visible = on; if (on) f.m.scale.z = f.len * (f.boost ? 1 : .35 + 1.1 * (m.pow === undefined ? 1 : m.pow)) * (.85 + Math.random() * .3); }
      // smoke laid along the way it flew, a puff every few metres; thinner for the ones far off
      if ((burn || m.boosting) && !gone) {
        const n = X.qrot(m.q, [0, 0, 1]), tail = o.g.userData.L * .5, ax = m.x + n[0] * tail, ay = m.y + n[1] * tail, az = m.z + n[2] * tail, far = camDist(ax, ay, az) > 170;
        const w = o.ex || [ax, ay, az], gone = hyp(ax - w[0], ay - w[1], az - w[2]), gap = far ? 7 : m.boosting ? 1.3 : 2;
        if (gone > 60) o.ex = [ax, ay, az]; else { const k = Math.min(far ? 2 : 6, Math.floor(gone / gap)); for (let j = 1; j <= k; j++) { const q = j * gap / gone; fx.exhaust(w[0] + (ax - w[0]) * q, w[1] + (ay - w[1]) * q, w[2] + (az - w[2]) * q, n, m.pow === undefined ? 1 : m.pow, m.boosting, far); } if (k) o.ex = k * gap > gone - gap ? (q => [w[0] + (ax - w[0]) * q, w[1] + (ay - w[1]) * q, w[2] + (az - w[2]) * q])(k * gap / gone) : [ax, ay, az]; else o.ex = w; }
        if (m.boosting && !o.kicked) fx.kick(ax, ay, az, n); o.kicked = !!m.boosting;
      } else { o.ex = null; o.kicked = false; }
      o.tt -= dt; if (o.tt <= 0) { o.tt = .05; if (o.trail) V.pushTrail(o.trail, m.x, m.y, m.z); }
      rig(id, m, cl, dt);
      if ((m.burning || m.boosting) && !gone && m.age > .8) wash(id, m, cam);
      const d = hyp(m.x - cam.x, m.y - cam.y, m.z - cam.z);
      o.glow.position.set(m.x, m.y, m.z); o.glow.visible = !gone && (id !== c.id || man || !flying); o.glow.scale.setScalar(Math.max(1.2, d * .018));
    }
    for (const [id, o] of missiles) if (!shown.m.has(id)) { dropMissile(o); missiles.delete(id); }
    for (const set of [ropes, chutes]) for (const [id, o] of set) if (!shown.m.has(id)) { root.remove(o); V.dispose(o); set.delete(id); }
    engine(c, shown.m.get(c.id), dt);
    stepBits(dt); fx.step(dt);
    // what missiles have split into: smaller ones of the same build
    for (const [n, q] of shown.k) {
      let o = kids.get(n); const cl = c.color((s.pl[q.own] && s.pl[q.own].cl | 0) % 10), gone = q.cl > 0, from = X.forward(q.yaw, q.pitch);
      if (!o) { const big = shown.m.get(q.own); o = { g: V.missile(big ? big.d : X.design(code()), cl, .44), trail: V.trail(cl, 40), glow: V.glow(cl), tt: 0, ex: null }; o.glow.material.depthTest = true; root.add(o.g, o.trail, o.glow); kids.set(n, o); }
      o.g.position.set(q.x, q.y, q.z); o.g.rotation.set(q.pitch, q.yaw, 0); o.g.visible = !gone || sees(c, q.own); ghost(o, gone); o.trail.visible = o.glow.visible = !gone;
      for (const f of o.g.userData.flames) { f.m.visible = !f.boost; f.m.scale.z = f.len * (.8 + Math.random() * .4); }
      o.tt -= dt; if (o.tt <= 0) { o.tt = .05; V.pushTrail(o.trail, q.x, q.y, q.z); }
      if (!gone && (!o.ex || hyp(q.x - o.ex[0], q.y - o.ex[1], q.z - o.ex[2]) > 4)) { o.ex = [q.x, q.y, q.z]; fx.exhaust(q.x - from[0], q.y - from[1], q.z - from[2], from.map(v => -v), .2, false, true); }
      o.glow.position.set(q.x, q.y, q.z); o.glow.scale.setScalar(Math.max(.8, hyp(q.x - cam.x, q.y - cam.y, q.z - cam.z) * .013));
    }
    for (const [n, o] of kids) if (!shown.k.has(n)) { dropMissile(o); kids.delete(n); }
    // interceptors
    for (const [n, q] of shown.s) {
      let o = seekers.get(n);
      if (!o) { o = { g: V.seeker(), trail: V.trail(0xff6b5b, 50), glow: V.glow(0xff6b5b), tt: 0 }; o.g.scale.setScalar(1.3); root.add(o.g, o.trail, o.glow); seekers.set(n, o); }
      o.g.position.set(q.x, q.y, q.z); o.g.rotation.set(q.pitch, q.yaw, 0);
      o.tt -= dt; if (o.tt <= 0) { o.tt = .05; V.pushTrail(o.trail, q.x, q.y, q.z); }
      const d = hyp(q.x - cam.x, q.y - cam.y, q.z - cam.z); o.glow.position.set(q.x, q.y, q.z); o.glow.scale.setScalar(Math.max(.8, d * .012));
    }
    for (const [n, o] of seekers) if (!shown.s.has(n)) { dropMissile(o); seekers.delete(n); }
    for (const [n, q] of shown.f) {
      let o = flares.get(n);
      if (!o) { o = V.glow(0xffd8a0); o.material.depthTest = true; root.add(o); flares.set(n, o); }
      o.position.set(q.x, q.y, q.z); o.scale.setScalar(3 + Math.random() * 2);
    }
    for (const [n, o] of flares) if (!shown.f.has(n)) { root.remove(o); o.material.dispose(); flares.delete(n); }
    // shells fly straight; the host says where they burst
    for (let i = tracers.length - 1; i >= 0; i--) {
      const q = tracers[i], age = shown.t - q.t0;
      if (age > q.life + .1) { root.remove(q.o); tracers.splice(i, 1); continue; }
      const near = Math.max(0, 1 - age * 9); q.o.position.set(q.x + q.vx * age + q.ox * near, q.y + q.vy * age + q.oy * near, q.z + q.vz * age + q.oz * near);
    }
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i]; g.t += dt; g.o.material.opacity = .75 * (1 - g.t / 2);
      if (g.t >= 2) { root.remove(g.o); g.o.geometry.dispose(); g.o.material.dispose(); ghosts.splice(i, 1); }
    }
  }

  // A cloaked missile is there for its own pilot, and for everyone who is out of the round
  const sees = (c, id) => id === c.id || ((shown.p.get(c.id) || { state: 3 }).state === 3);
  const unseen = (c, m) => m.cl > 0 && !sees(c, m.own || m.id);
  const ghostMat = new T.MeshBasicMaterial({ color: 0x7ff5e6, transparent: true, opacity: .38 });
  function ghost(o, on) {
    if (!!o.ghost === on) return; o.ghost = on;
    o.g.traverse(q => { if (!q.isMesh || q.name === 'flame') return; if (on) { q.userData.solid = q.material; q.material = ghostMat; } else if (q.userData.solid) { q.material = q.userData.solid; q.userData.solid = null; } });
  }

  // The grapple's rope and the drag chute, on whichever missile has them out
  function rig(id, m, cl, dt) {
    let r = ropes.get(id);
    if (m.hk) {
      if (!r) { r = V.rope(cl); r.userData.k = 0; root.add(r); ropes.set(id, r); if (id === lastC.id) SND.play('mm_hook', .8); else SND.at('mm_hook', m.x, m.y, m.z, .6, 'mmh' + id); }
      r.userData.k = Math.min(1, r.userData.k + dt * 9); V.stretch(r, m.x, m.y, m.z, m.hk, r.userData.k);
    } else if (r) { root.remove(r); V.dispose(r); ropes.delete(id); if (id === lastC.id) SND.play('mm_sling', .8); }
    let h = chutes.get(id);
    if (m.chuting) {
      if (!h) { h = V.chute(cl, id === lastC.id); h.scale.setScalar(.15); root.add(h); chutes.set(id, h); if (id === lastC.id) SND.play('mm_chute', .8); else SND.at('mm_chute', m.x, m.y, m.z, .5, 'mmc' + id); }
      h.scale.setScalar(Math.min(.55, h.scale.x + dt * 4)); h.position.set(m.x, m.y, m.z); h.lookAt(m.x - m.vx, m.y - m.vy, m.z - m.vz);
    } else if (h) { root.remove(h); V.dispose(h); chutes.delete(id); }
  }
  // Exhaust that reaches a surface spreads over it: sparks and a scorch of smoke where it lands
  function wash(id, m, cam) {
    const now = performance.now(); if (now - washT < 45 || hyp(m.x - cam.x, m.y - cam.y, m.z - cam.z) > 90) return;
    const n = X.qrot(m.q, [0, 0, 1]), hit = X.surface([m.x, m.y, m.z], n, X.EARN.scorchAt); if (!hit) return;
    washT = now; const [x, y, z] = hit.p, r = () => (Math.random() - .5) * 2.4;
    puff(x + r(), y + .4, z + r(), 0xff9a3c, 4.5, .28, true); puff(x + r(), y + .6, z + r(), 0x3b3430, 4, 1.1, false);
  }
  // Your own motor: the burn played over and over while it is lit, as loud as the power, and air past a close wall
  function engine(c, m, dt) {
    burnT -= dt; skimT -= dt;
    if (!m || man || G.menu) { inTube = 0; return; }
    if (m.burning && burnT <= 0) { burnT = .44; SND.play('mm_burn', .3 + .6 * (m.pow || 1)); }
    // in a tunnel the motor booms off the walls and the dust streaks past
    const t = X.tunnelAt(m.x, m.y, m.z); inTube += ((t && t.t.kind !== 'arch' ? 1 : 0) - inTube) * (1 - Math.exp(-dt * 5));
    if (inTube > .5) {
      if ((rushT -= dt) <= 0) { rushT = .035; const k = 34 / (m.v || 1), x = m.x + m.vx * k, y = m.y + m.vy * k, z = m.z + m.vz * k; if (X.tunnelAt(x, y, z)) fx.rush(x, y, z, [m.vx, m.vy, m.vz], 8); }
      if ((boomT -= dt) <= 0) { boomT = .62; SND.play('mm_burn', .4, 0, .55); }
    }
    if (skimT <= 0 && m.v > X.EARN.skimV && m.age > 1.5) {
      const h = hyp(m.vx, m.vz) || 1, sx = -m.vz / h * 5, sz = m.vx / h * 5;
      skimT = .12; if (X.blocked(m.x, m.y, m.z, 4) || !X.clear(m.x + sx, m.y, m.z + sz) || !X.clear(m.x - sx, m.y, m.z - sz)) { skimT = .5; SND.play('mm_skim', .8); }
    }
  }

  // ---------- warnings, reticles and the lead marker ----------
  function warn(str, sub) {
    if (!str) { if (warnEl) warnEl.hidden = true; return; }
    if (!warnEl) { warnEl = document.createElement('div'); warnEl.id = 'mm-warn'; document.body.appendChild(warnEl); }
    const h = esc(str) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    if (warnEl.innerHTML !== h) warnEl.innerHTML = h; warnEl.hidden = false;
  }
  const compass = (dx, dz) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(dx, -dz) / (Math.PI * 2)) + 1) * 8) % 8];
  const working = (me, k) => !!me && X.has(me.up, k) && !(me.dn & X.ITEM[k].bit) && me.state !== 3;
  const radarOn = me => working(me, 'radar') && me.emp <= 0;
  const air = f => [...f.m.values(), ...f.k.values()];
  // What your radar picks up (the host's own test, X.radarSees): the nearest rival missile closing on your bunker.
  // No radar, no warning: a missile that comes in low over the hills, or at a bunker without one, is a surprise.
  function incoming(c, f) {
    const me = f.p.get(c.id); if (!radarOn(me)) return null;
    const o = X.devAt(me.slot, 'radar'), [bx, by, bz] = X.bunkerAt(me.slot); let best = null, bd = 1e9;
    for (const m of air(f)) {
      if ((m.own || m.id) === c.id) continue;
      const d = hyp(m.x - bx, m.y - by, m.z - bz), close = (m.vx * (bx - m.x) + m.vz * (bz - m.z)) / Math.max(1, hyp(bx - m.x, bz - m.z));
      if (d < bd && close > m.v * .5 && X.radarSees(o, m)) { bd = d; best = m; }
    }
    return best && { m: best, d: bd, from: compass(best.x - bx, best.z - bz) };
  }
  // What the gunner sees from the flak cannon without radar: the nearest rival missile in sight, for the lead marker
  function sighted(c, f) {
    const me = f.p.get(c.id), [bx, by, bz] = X.bunkerAt(me.slot), o = [bx, by + X.BUNKER.top + 1, bz]; let best = null, bd = 220;
    for (const m of air(f)) { if ((m.own || m.id) === c.id || unseen(c, m)) continue; const d = hyp(m.x - o[0], m.y - o[1], m.z - o[2]); if (d < bd && X.sight(o[0], o[1], o[2], m.x, m.y, m.z)) { bd = d; best = m; } }
    return best;
  }
  // The arrow that points at what your radar found: on it when it is on screen, at the edge of the screen when not
  function pointer(m) {
    if (!m) { if (dirEl) dirEl.hidden = true; return; }
    if (!dirEl) { dirEl = document.createElement('div'); dirEl.id = 'mm-dir'; document.body.appendChild(dirEl); }
    const v = new T.Vector3(m.x, m.y, m.z).project(E.camera); let x = v.x, y = v.y;
    if (v.z > 1) { x = -x; y = -y; }
    const off = v.z > 1 || Math.abs(x) > .92 || Math.abs(y) > .88, a = Math.atan2(-y, x);
    if (off) { const k = Math.min(.92 / Math.max(1e-3, Math.abs(Math.cos(a))), .86 / Math.max(1e-3, Math.abs(Math.sin(a)))); x = Math.cos(a) * k; y = -Math.sin(a) * k; }
    dirEl.hidden = false; dirEl.style.left = ((x + 1) / 2 * innerWidth) + 'px'; dirEl.style.top = ((1 - y) / 2 * innerHeight) + 'px';
    dirEl.style.transform = 'rotate(' + (off ? a * 180 / Math.PI + 90 : 180) + 'deg)';
  }
  // A jammed camera: static over the screen and the picture blurred
  let blurred = false;
  function jammed(on) {
    if (on && !jamEl) { jamEl = document.createElement('div'); jamEl.id = 'mm-jam'; jamEl.innerHTML = '<b>SIGNAL JAMMED</b>'; document.body.appendChild(jamEl); }
    if (jamEl) jamEl.hidden = !on;
    if (on !== blurred) { blurred = on; const cv = document.querySelector && document.querySelector('#c'); if (cv && cv.style) cv.style.filter = on ? 'blur(3px) saturate(.35) contrast(1.4)' : ''; }
  }
  let jamNow = 0;
  function overlay(c, f) {
    const s = c.s, me = f && f.p.get(c.id), alive = me && me.state !== 3, mine = f && f.m.get(c.id);
    const gun = alive && (!mine || man), flak = working(me, 'flak');
    if (!reticle) { reticle = document.createElement('div'); reticle.id = 'mm-reticle'; document.body.appendChild(reticle); nose = document.createElement('div'); nose.id = 'mm-nose'; document.body.appendChild(nose); velEl = document.createElement('div'); velEl.id = 'mm-vel'; document.body.appendChild(velEl); slowEl = document.createElement('div'); slowEl.id = 'mm-slow'; document.body.appendChild(slowEl); }
    const show = !!(f && alive && c.inPlay && s.ph === 'play' && !G.menu && !Y.isOpen());
    reticle.hidden = !show || (gun && !flak) || !!hitCam;
    reticle.className = gun ? 'gun' : '';
    reticle.style.left=reticle.style.top='50%';
    if(show && !gun && flyAim && view){
      // The white guide tracks requested heading. The green ring is the actual nose.
      const yaw=wrap(flyAim.yaw-view.yaw),pitch=flyAim.pitch-view.pitch;
      const scale=innerHeight*.5/Math.tan(E.camera.fov*Math.PI/360);
      reticle.style.left=clamp(innerWidth*.5-Math.tan(clamp(yaw,-1.45,1.45))*scale,22,innerWidth-22)+'px';
      reticle.style.top=clamp(innerHeight*.5-Math.tan(clamp(pitch,-1.45,1.45))*scale,22,innerHeight-22)+'px';
    }
    nose.hidden = velEl.hidden = true; leadMark.visible = false;
    slowEl.hidden = !(show && mine && !man && mine.slowing);
    Fl.dash(show && mine && !man ? mine : null, c.touch);
    jammed(!!(show && mine && !man && jamNow > 0));
    if (!f || !alive) { warn(''); pointer(null); return; }
    // the green ring is where your missile's nose points, the cross where its momentum is really taking it
    if (show && mine && !man) {
      const dot = (el, q) => { const v = new T.Vector3(mine.x + q[0] * 80, mine.y + q[1] * 80, mine.z + q[2] * 80).project(E.camera); if (v.z < 1) { el.hidden = false; el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; } };
      dot(nose, X.forward(mine.yaw, mine.pitch)); if (mine.v > 8) dot(velEl, [mine.vx / mine.v, mine.vy / mine.v, mine.vz / mine.v]);
    }
    const inc = s.ph === 'play' && !hitCam ? incoming(c, f) : null, aimAt = gun && flak && s.ph === 'play' ? (inc ? inc.m : sighted(c, f)) : null;
    if (aimAt) {
      const [bx, by, bz] = X.bunkerAt(me.slot), [ay, ap] = X.lead({ x: bx, y: by, z: bz }, aimAt, X.W.flak.speed), d = 60, q = X.forward(ay, ap);
      leadMark.visible = true; leadMark.position.set(bx + q[0] * d, by + X.BUNKER.top + .5 + q[1] * d, bz + q[2] * d); leadMark.lookAt(E.camera.position); leadMark.scale.setScalar(1.1);
    }
    pointer(show && inc && !(mine && !man) ? inc.m : null);
    // a ping for every missile the radar picks up for the first time
    if (inc && !inc.m.own && !seen.has(inc.m.id)) { seen.add(inc.m.id); SND.play('mm_lock', .45); }
    for (const id of seen) if (!f.m.has(id)) seen.delete(id);
    const lock = mine && f.s && [...f.s.values()].some(q => q.tgt === c.id);
    if (lock) { warn('Heat-seeker on you', mine.flares > 0 ? (c.touch ? 'Tap Flare' : 'F · Flare') : 'Turn hard'); lockBeep -= c.dt; if (lockBeep <= 0) { lockBeep = .45; SND.play('beep', .35); } }
    else if (inc && inc.d < 260) { warn('Radar: incoming', 'from the ' + inc.from + ' · ' + Math.round(inc.d) + ' m' + (mine && !man && flak ? (c.touch ? ' · Tap Gun' : ' · Q · Man the gun') : '')); if (performance.now() - warned > 2500) { warned = performance.now(); SND.play('mm_lock', .5); } }
    else if (mine && !man && Math.max(Math.abs(mine.x), Math.abs(mine.z)) > X.LIMIT - 32) warn('Edge of the range', 'Turn back');
    else warn('');
  }

  // ---------- the map in the corner ----------
  // North is up. Bunkers are squares in their owner's colour (yours outlined; a rival's decoy looks the same as its
  // bunker, yours is hollow), your missile is a white dot with a tail, and rival missiles show only while your
  // radar sees them (with a ring round the map's edge when it is on).
  const SPAN = X.LIMIT+4, PX = 176, toPx = v => (v + SPAN) / (SPAN * 2) * PX;
  function base() {
    const c = document.createElement('canvas'); c.width = c.height = PX; const g = c.getContext('2d');
    if (!g || !g.createImageData) return c;
    const img = g.createImageData(PX, PX), col = new T.Color();
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
      const x = i / PX * SPAN * 2 - SPAN, z = j / PX * SPAN * 2 - SPAN, h = X.ground(x, z), k = (j * PX + i) * 4;
      if (X.terrain === 'mmice' && h >= 0) col.set(h < 24 ? 0x4f9ccb : 0xe4f2fa); else if (X.terrain === 'mmport' && h >= 2.2) col.set(0x8fa452).lerp(new T.Color(0xd9b27c), Math.min(1, h / 50)); else if (h < 0) col.setRGB(.18, .45, .63).lerp(new T.Color(0x123a55), Math.min(1, -h / 12));
      else if (h < 2.2) col.set(0xd8c38c); else col.set(0x6f9a4a).lerp(new T.Color(0x8a7f72), Math.min(1, h / 70)).lerp(new T.Color(0xeef1f2), Math.max(0, (h - 80) / 15));
      const shade = .82 + .18 * Math.max(-1, Math.min(1, (X.ground(x - 2, z - 2) - h) * .15 + .3));
      img.data[k] = col.r * 255 * shade; img.data[k + 1] = col.g * 255 * shade; img.data[k + 2] = col.b * 255 * shade; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // tunnels: dark with a dotted line
    for (const t of X.land.tubes) { if (t.kind === 'arch') continue; const line = () => { g.beginPath(); t.p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](toPx(q[0]), toPx(q[2]))); g.stroke(); }; g.lineWidth = 4; g.strokeStyle = 'rgba(25,20,24,.75)'; line(); g.lineWidth = 1.5; g.setLineDash?.([2.5, 2]); g.strokeStyle = '#ffd23f'; line(); g.setLineDash?.([]); }
    return c;
  }
  function map(c, now) {
    const f = shown, s = c.s;
    if (!f || G.menu) { if (mini) mini.hidden = true; return; }
    if (!mini) { mini = document.createElement('canvas'); mini.id = 'mm-map'; mini.width = mini.height = PX; document.body.appendChild(mini); }
    mini.hidden = false;
    if (now - miniT < .08) return; miniT = now;
    const g = mini.getContext('2d'); if (!g) return;
    if (!miniBase) miniBase = base();
    g.drawImage(miniBase, 0, 0);
    const me = f.p.get(c.id), radar = radarOn(me), eye = radar && X.devAt(me.slot, 'radar');
    for (const p of f.p.values()) {
      const [x, , z] = X.bunkerAt(p.slot), px = toPx(x), pz = toPx(z), cl = text(c.color((s.pl[p.id] && s.pl[p.id].cl | 0) % 10));
      if (p.state === 3) { g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px - 4, pz - 4); g.lineTo(px + 4, pz + 4); g.moveTo(px + 4, pz - 4); g.lineTo(px - 4, pz + 4); g.stroke(); continue; }
      g.fillStyle = cl; g.fillRect(px - 4, pz - 4, 8, 8);
      if (p.id === c.id) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(px - 5.5, pz - 5.5, 11, 11); }
      if (p.decoy > 0) {
        const D = X.decoyAt(p.slot, p.side).c, qx = toPx(D[0]), qz = toPx(D[2]);
        if (p.id === c.id) { g.strokeStyle = cl; g.lineWidth = 1.5; g.strokeRect(qx - 3.5, qz - 3.5, 7, 7); } else { g.fillStyle = cl; g.fillRect(qx - 4, qz - 4, 8, 8); }
      }
    }
    if (radar) { g.strokeStyle = 'rgba(126,217,87,.9)'; g.lineWidth = 2; g.strokeRect(1, 1, PX - 2, PX - 2); }
    for (const q of f.k.values()) { if (unseen(c, q) || q.own !== c.id && !(radar && X.radarSees(eye, q))) continue; g.fillStyle = text(c.color((s.pl[q.own] && s.pl[q.own].cl | 0) % 10)); g.fillRect(toPx(q.x) - 1.2, toPx(q.z) - 1.2, 2.4, 2.4); }
    for (const m of f.m.values()) {
      if (m.id !== c.id && !(radar && X.radarSees(eye, m))) continue;
      const px = toPx(m.x), pz = toPx(m.z), q = X.forward(m.yaw, 0), cl = m.id === c.id ? '#ffffff' : text(c.color((s.pl[m.id] && s.pl[m.id].cl | 0) % 10));
      g.strokeStyle = cl; g.lineWidth = 2; g.beginPath(); g.moveTo(px - q[0] * 6, pz - q[2] * 6); g.lineTo(px, pz); g.stroke();
      g.fillStyle = cl; g.beginPath(); g.arc(px, pz, m.id === c.id ? 3.2 : 2.4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ff6b5b'; for (const q of f.s.values()) if (q.own === c.id || radar) g.fillRect(toPx(q.x) - 1.5, toPx(q.z) - 1.5, 3, 3);
  }

  // ---------- between flights ----------
  // A build phase: the one before the round's first flight, or the one between two waves. The build screen is up.
  const building = (s, f) => s.ph === 'pre' || !!(s.ph === 'play' && f && f.on && f.phase === 'build');
  function captureFlight(){
    if(G?.menu || lastC?.touch || document.pointerLockElement)return;
    const cv=document.querySelector?.('#c');
    try{cv?.requestPointerLock?.()?.catch?.(()=>{});}catch{}
  }
  const ready = () => { readyPre = !readyPre; SND.play('ui_confirm', .6); };
  let baseFor = ['', []];
  function between(c, f) {
    const s = c.s, me = f && f.p.get(c.id), pre = building(s, f), alive = !!(me && me.state !== 3);
    // Ready is pressed again for each build phase
    const rk = s.rd + ':' + (s.ph === 'pre' ? 0 : f ? f.wave : 0);
    if (pre && rk !== readyKey) { readyKey = rk; readyPre = false; }
    const want = !!(c.inPlay && alive && pre && !G.menu && !hitCam);
    if (want && !Y.isOpen()) {
      Y.open({ parent: root, slot: me.slot, touch: c.touch, onMissile: choose, onReady: ready,
        onPick: n => { lastC.push(['pick', n, lastC.s.rd]); SND.play('ui_tick', .6); }, onSite: n => { const q = shown && shown.p.get(lastC.id); if (!q) return; if (q.pts < 1) { lastC.toast('No pieces left. You get more after every wave'); return; } lastC.push(['site', n, lastC.s.rd]); } });
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    }
    if (!want && Y.isOpen()) { Y.close(); camPos = null; }
    if (want) {
      const plans = plansOf(f), key = X.terrain + JSON.stringify(plans); if (key !== baseFor[0]) baseFor = [key, X.baseBlocks(plans)];
      Y.frame({ me, base: baseFor[1], first: X.seatId(plans, me.slot, 0), blocks: f.b || new Map(), ready: readyPre, picks: X.QUICK.picks, pick, opening: s.ph === 'pre', waveN: f.wave, waves: f.waves, dt: c.dt, touch: c.touch });
    }
    // in a flight phase, when not flying: what flies next
    const small = !!(c.inPlay && alive && !want && !G.menu && s.ph === 'play' && !pre && me.state !== 1);
    if (!small) { if (panel) panel.hidden = true; return; }
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'mm-build'; document.body.appendChild(panel);
      const tap = e => { const b = e.target.closest && e.target.closest('button'); if (!b || !panel.contains(b)) return; e.preventDefault(); e.stopPropagation(); choose(+b.dataset.p); };
      panel.addEventListener('click', tap); panel.addEventListener('touchstart', tap, { passive: false });
    }
    panel.hidden = false;
    const key = [pick, c.touch, me.state, launchBuffer > 0].join('|');
    if (key === panelKey) return; panelKey = key;
    const say = me.state === 4 ? 'Last missiles landing' : launchBuffer > 0 && me.state === 2 ? 'Launching\u2026' : c.touch ? 'Tap Launch' : 'Space to launch';
    panel.innerHTML = '<h3>' + say + '</h3><div class="mm-chips">' + X.QUICK.picks.map((p, n) => `<button data-p="${n}" class="${n === pick ? 'on' : ''}">${c.touch ? '' : '<kbd>' + (n + 1) + '</kbd> '}<b>${p.name}</b><small>${p.info}</small></button>`).join('') + '</div>';
  }

  // ---------- camera ----------
  const _v = new T.Vector3(), _l = new T.Vector3();
  let camPos = null, camLook = null, overview = 0, hitCam = null;
  function camera(c, shake) {
    const cm = E.camera, s = c.s, f = shown;
    if (cm.far !== 1500) { cm.far = 1500; cm.updateProjectionMatrix(); }
    const fog = E.scene.fog; if (fog) { fog.near = X.land.c.far[1]; fog.far = X.land.c.far[2]; }
    if (Y.isOpen()) { Y.camera(cm, Math.min(.1, c.dt)); camPos = null; G.me.x = cm.position.x; G.me.y = cm.position.y; G.me.z = cm.position.z; return; }
    if (!f) return;
    const me = f.p.get(c.id), alive = me && me.state !== 3, mine = f.m.get(c.id), dt = Math.min(.1, c.dt);
    zoom = clamp(zoom + (c.wheel || 0) * -.5, 0, 1);
    let fov = 66, pos, look;
    if (hitCam && (hitCam.t += dt) > hitCam.life || hitCam && mine) { hitCam = null; camPos = null; }
    if (hitCam) {
      // what you just hit, seen from a little way back, pulling out as it burns
      const h = hitCam, k = Math.min(1, h.t / h.life), d = h.far * (.8 + .45 * k), a = h.yaw + k * .35;
      pos = _v.set(h.x + Math.sin(a) * d, h.y + d * (h.down ? .3 : .34), h.z + Math.cos(a) * d); look = _l.set(h.x, h.y + (h.down ? 7 * k + 2 : 0), h.z); fov = 62;
      const g = X.floorAt(pos.x, pos.y, pos.z) + 3; if (pos.y < g) pos.y = g;
    } else if (alive && mine && !man) {
      // behind your missile, looking where the mouse looks (which way the missile points is its own business). The
      // camera swings after the mouse as heavily as the drag setting says, and falls back a little at speed
      if (!view) view = { yaw: G.me.yaw, pitch: G.me.pitch, back: 11 };
      const kd = Fl.set.drag > .01 ? 1 - Math.exp(-dt * (34 - 28 * Fl.set.drag)) : 1;
      view.yaw += wrap(G.me.yaw - view.yaw) * kd; view.pitch += (G.me.pitch - view.pitch) * kd;
      view.back += (10 + Math.min(200, mine.v) * .035 + (mine.boosting ? 4 : 0) - view.back) * (1 - Math.exp(-dt * 5));
      const q = X.forward(view.yaw, view.pitch), up = Math.cos(view.pitch) * 2.8;
      pos = _v.set(mine.x - q[0] * view.back, mine.y - q[1] * view.back + up, mine.z - q[2] * view.back);
      fov = 68 + clamp((mine.v - 40) * .16, 0, 18) + (mine.boosting ? 8 : 0) - (mine.slowing ? 12 : 0) + inTube * 7;
      // Shorten the chase arm before a ridge or tower can hide the missile.
      const dx=pos.x-mine.x,dy=pos.y-mine.y,dz=pos.z-mine.z;
      for(let j=1;j<=12;j++){
        const k=j/12,x=mine.x+dx*k,y=mine.y+dy*k,z=mine.z+dz*k;
        if(X.clear(x,y,z,.55) && !X.blocked(x,y,z,.35))continue;
        const arm=Math.max(.08,(j-1)/12);
        pos.set(mine.x+dx*arm,mine.y+dy*arm,mine.z+dz*arm);
        break;
      }
      const tun = X.tunnelAt(pos.x, pos.y, pos.z), g = X.floorAt(pos.x, pos.y, pos.z) + (tun ? .8 : 1.5); if (pos.y < g) pos.y = g;
      look = _l.set(pos.x + q[0] * 40, pos.y + q[1] * 40, pos.z + q[2] * 40);
      // Keep boost readable through the field of view without shaking the camera.
      camPos = pos.clone(); camLook = look.clone();
    } else if (alive) {
      // at the gun on your bunker
      const [bx, by, bz] = X.bunkerAt(me.slot), a = gunAim || { yaw: me.ty, pitch: me.tp }, q = X.forward(a.yaw, a.pitch);
      pos = _v.set(bx - q[0] * 3.5, by + X.BUNKER.top + 3.2 - q[1] * 2, bz - q[2] * 3.5);
      look = _l.set(pos.x + q[0] * 50, pos.y + q[1] * 50, pos.z + q[2] * 50);
      fov = 62 - zoom * 34;
    } else {
      // watching: follow a missile in the air, or circle the bay
      watchT -= dt;
      if (c.next || !f.m.has(watchId) && watchT <= 0) { const ids = [...f.m.keys()]; watchId = ids.length ? ids[(ids.indexOf(watchId) + 1) % ids.length] : ''; watchT = 1.5; }
      const w = f.m.get(watchId);
      if (w) { const q = X.forward(w.yaw, w.pitch); pos = _v.set(w.x - q[0] * 16, w.y - q[1] * 16 + 5, w.z - q[2] * 16); look = _l.set(w.x + q[0] * 20, w.y + q[1] * 20, w.z + q[2] * 20); fov = 70; }
      else { overview += dt * .06; pos = _v.set(Math.sin(overview) * 380, 230, Math.cos(overview) * 380); look = _l.set(0, 10, 0); }
    }
    if (!(alive && mine && !man)) view = null;
    if (!camPos || camPos.distanceTo(pos) > 60) { camPos = pos.clone(); camLook = look.clone(); }
    const k = 1 - Math.exp(-dt * (alive && !mine ? 30 : man ? 30 : 12));
    camPos.lerp(pos, k); camLook.lerp(look, 1 - Math.exp(-dt * 16));
    cm.position.copy(camPos); cm.up.set(0, 1, 0); cm.lookAt(camLook);
    cm.rotateX(shake[1] * .5); cm.rotateZ(shake[2] * .5);
    if (Math.abs(cm.fov - fov) > .05) { cm.fov += (fov - cm.fov) * Math.min(1, dt * 6); cm.updateProjectionMatrix(); }
    G.me.x = cm.position.x; G.me.y = cm.position.y; G.me.z = cm.position.z;
  }

  // ---------- your controls ----------
  // The mouse (or a drag, or the right stick) turns the aim, the camera goes with it and the nose follows; WASD or the
  // left stick push the aim across the screen. In the rocket car scheme the keys turn the nose and the mouse only
  // looks. Either way what goes out is the same: an aim. The motor looks after itself.
  function control({ IN, dt, m, s, id }) {
    if(G?.menu){
      launchClick=false;launchBuffer=0;
      IN={touch:IN.touch,keys:{},edge:{},jx:0,jy:0};
    }
    const t = IN.touch, gp = G?.menu?{keys:{},x:0,y:0,lx:0,ly:0}:Fl.pad(), k = Object.assign({}, IN.keys, gp.keys), e = Object.assign({}, IN.edge), f = shown, me = f && f.p.get(id), mine = f && f.m.get(id), build = building(s, f);
    // what the controller pressed since the last frame, as the presses the keyboard makes
    for (const [key, ...to] of [['Space', 'j'], ['KeyQ', 'q'], ['KeyF', 'b'], ['KeyE', 'e'], ['Thrust', 'j']]) { if (gp.keys[key] && !padHeld[key]) for (const n of to) e[n] = true; }
    if (e.alt && !IN.keys.KeyF && !gp.keys.KeyF) e.b = false;   // the right mouse button is slow motion here, not a flare
    padHeld = gp.keys;
    const i = X.blankInput(), tap = key => { const on = !!k[key], was = keysWas[key]; keysWas[key] = on; return on && !was; };
    if (hitCam && hitCam.t > .35 && !hitCam.down && IN.fire) { hitCam = null; camPos = null; }
    if (!(flying && !man)) for (let n = 0; n < 3; n++) if (tap('Digit' + (n + 1))) choose(n);
    // The first input packet can overwrite the host turret angle before the
    // local player appears. Aim from the assigned pad toward the bay instead.
    if (me && gunRound !== s.rd) {
      gunRound = s.rd;
      const [x, , z] = X.bunkerAt(me.slot);
      m.yaw = Math.atan2(x, z); m.pitch = .35;
      gunAim = { yaw: m.yaw, pitch: m.pitch };
    }
    const flak = working(me, 'flak'), fire = !!(IN.fire || gp.keys.Mouse0), cloakKey = !!k.KeyC;
    // switching between the missile and the gun
    const swap = flying && flak && (e.q || (t && e.j));
    if (swap) { man = !man; SND.play('ui_tick', .5); }
    const nose = flying && !man ? mine : null;
    if (nose) {
      const S = Fl.set, car = S.scheme === 'car';
      // off the pad towards wherever you were looking, with the camera behind it
      if (!flyAim && gunAim) flyAim = { yaw: gunAim.yaw, pitch: clamp(gunAim.pitch, .3, .9) };
      if (!flyAim || swap || !camWas) { flyAim = flyAim && !swap ? flyAim : { yaw: nose.yaw, pitch: nose.pitch }; m.yaw = flyAim.yaw; m.pitch = -.12; camWas = { yaw: m.yaw, pitch: m.pitch }; if (swap) held = { split: fire, cloak: cloakKey, boost: true }; }
      // what the mouse or a drag turned since last frame, by this mode's own sensitivity and inversion, plus the right stick
      const mx = wrap(m.yaw - camWas.yaw), my = m.pitch - camWas.pitch, fx = S.ix ? -1 : 1, fy = S.iy ? -1 : 1;
      const lx = (mx * S.sens - gp.lx * 2.7 * S.stick * dt) * fx, ly = (my * S.sens - gp.ly * 2.1 * S.stick * dt) * fy;
      const kx = clamp((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + IN.jx + gp.x, -1, 1), ky = clamp((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) - IN.jy - gp.y, -1, 1), px = kx * 2.3 * S.stick * dt * fx, py = ky * 1.9 * S.stick * dt * fy;
      flyAim.yaw = wrap(flyAim.yaw - px + (car ? 0 : lx)); flyAim.pitch = clamp(flyAim.pitch + py + (car ? 0 : ly), -1.45, 1.45);
      if (car) { m.yaw = wrap(camWas.yaw + lx); m.pitch = clamp(camWas.pitch + ly, -1.45, 1.45); } else { m.yaw = flyAim.yaw; m.pitch = flyAim.pitch; }
      // Use the existing high-authority steering for committed turns, then
      // return to normal guidance for small corrections and final approach.
      const lead=hyp(wrap(flyAim.yaw-nose.yaw),flyAim.pitch-nose.pitch);
      if(lead>.32 && (kx || ky || Math.abs(lx)+Math.abs(ly)>.008))i.snap=1;
      if (k.ControlLeft || k.ControlRight) { flyAim.yaw = m.yaw; flyAim.pitch = m.pitch; i.snap = 1; }
      camWas.yaw = m.yaw; camWas.pitch = m.pitch;
      i.steer = i.thrust = i.pow = 1; i.fy = wrap(flyAim.yaw); i.fp = clamp(flyAim.pitch, -1.5, 1.5);
      // abilities: on a phone the side buttons are boost and (with one on board) the grapple, else slow motion
      const ab = nose.ab | 0, has = n => X.has(ab, n), other = has('hook') ? 'hook' : 'slow', no = () => SND.play('ui_tick', .4);
      const boost = !!(k.ShiftLeft || k.ShiftRight || k.Space || k.Thrust || t && IN.crouch), split = fire && has('split'), cloak = has('cloak') && !!(cloakKey || t && e.c);
      if (boost && !held.boost) { if (nose.bc > 0 && nose.bt <= 0) { i.boost = 1; boostT = .3; SND.play('mm_burst', .8); } else no(); }
      if (split && !held.split) { if (nose.su > 0) i.split = 1; else no(); }
      if (cloak && !held.cloak) { if (nose.cu > 0) i.cloak = 1; else no(); }
      boostT = Math.max(0, boostT - dt);
      i.slow = !t && (IN.alt || k.Mouse2) || t && IN.run && other === 'slow' ? 1 : 0; i.hook = has('hook') && (k.KeyR || t && IN.run) ? 1 : 0;
      if (i.slow && !held.slow && nose.sl > 0) SND.play('mm_slow', .7);
      held = { boost, split, cloak, slow: i.slow };
      if (e.b) i.flare = 1;
      if (t ? e.c && !has('cloak') : e.e) i.det = 1;
    } else {
      // still holding a key from before the launch does nothing in the air
      held = { boost: !!(k.Space || k.Thrust), split: fire, cloak: cloakKey }; boostT = 0;
      if (flyAim) { flyAim = camWas = null; if (gunAim) { m.yaw = gunAim.yaw; m.pitch = gunAim.pitch; } }
      m.pitch = clamp(m.pitch, -.25, 1.45);
      gunAim = { yaw: m.yaw, pitch: m.pitch };
      // Buffer one request through the reload, never through a wave change.
      if(build || G?.menu || s.ph!=='play' || !me || me.state>2)launchBuffer=0;
      else {
        if(e.j && launchBuffer>0 && me.state===2 && !launchClick){
          launchBuffer=0;
          lastC.say('Launch cancelled','Missile will stay on the pad',1100);
        }else if(e.j || launchClick){
          captureFlight();
          launchBuffer=me.state===2?me.cool+1:1;
          if(me.state===2)lastC.say('Launch queued','Taking off after reload',1200);
        }
        if(launchBuffer>0 && me.state===0){i.launch=1;launchBuffer=0;}
        launchBuffer=Math.max(0,launchBuffer-dt);
      }
      launchClick=false;
      if (build && e.j && !G?.menu) ready();
      i.fire = !G?.menu && (fire || gp.keys.Thrust) && !Y.isOpen() ? 1 : 0;
      if (gp.lx || gp.ly) { m.yaw -= gp.lx * 2.2 * dt; m.pitch = clamp(m.pitch - gp.ly * 1.7 * dt, -.25, 1.45); gunAim = { yaw: m.yaw, pitch: m.pitch }; }
    }
    if (gunAim) { i.ay = gunAim.yaw; i.ap = gunAim.pitch; }
    i.man = man ? 1 : 0; i.ready = build && readyPre ? 1 : 0;
    lastStick = { steer: i.steer, fy: i.fy, fp: i.fp, thrust: i.thrust, pow: i.pow, boost: boostT > 0 ? 1 : 0, brake: 0, hook: i.hook, slow: i.slow, snap: i.snap, det: i.det };
    X.EDGE.forEach((b, n) => { if (i[b]) counts[n] = (counts[n] + 1) & 7; });
    const a = M.pack(i, counts), now = performance.now();
    // buttons and another missile go out at once; aim changes about 30 times a second
    const big = !lastA || a[0] !== lastA[0] || a[3] !== lastA[3] || a[6] !== lastA[6] || code() !== sentCode;
    const small = lastA && (Math.abs(wrap((a[1] - lastA[1]) / 1000)) > .004 || Math.abs(a[2] - lastA[2]) > 4 || Math.abs(wrap((a[4] - lastA[4]) / 1000)) > .004 || Math.abs(a[5] - lastA[5]) > 4);
    const changed = big || (small && now - sentAt > 33);
    if (changed) { lastA = a.slice(); sentAt = now; seq++; sentCode = code(); shownAt = Number.isFinite(playback) ? Math.round(playback * 1000) : null; }
    a.push(seq); if (shownAt !== null) a.push(shownAt);
    return { a, changed };
  }

  // ---------- words ----------
  const stateOf = () => shown;
  // The first seconds of a flight say how to fly; after that the instruments say enough
  const flightHint = m => { const K = Fl.key; return m.age < 6 ? `${Fl.padState.on ? 'Stick' : 'Mouse'} steers · ${K('Space')} boost · ${K('Mouse2')} slow motion` + (X.has(m.ab, 'split') ? ` · ${K('Mouse0')} split` : '') + (X.has(m.ab, 'cloak') ? ` · ${K('KeyC')} vanish` : '') : ''; };
  const bar = (v, c) => `<div class="mm-bar"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${c}"></i></div>`;
  Object.assign(M, {
    frame, camera, control, close,
    rest() { lastA = null; const i = X.blankInput(); i.ay = gunAim ? gunAim.yaw : 0; i.ap = gunAim ? gunAim.pitch : .3; const a = M.pack(i, counts); a.push(++seq); return a; },
    // the design code that goes out in the presence (md)
    code,
    intro(s, id) { const p = s.pl[id]; return p && p.t ? ['Missile Mania · Gannet Bay', 'Build up your bunker, take an upgrade, then fly missile after missile into everybody else. Last bunker standing wins'] : ['Missile Mania', 'You play next round']; },
    event(e, c) {
      const k = e[1];
      if (k === 'k') {
        const [, , vic, by, , , , how] = e;
        c.feed(how === 'left' ? c.name(vic) + ' left' : (by && by !== vic ? c.name(by) + ' destroyed ' + c.name(vic) + '’s bunker' : c.name(vic) + '’s bunker is gone'));
        if (vic === c.id) c.say('Your bunker is gone', 'Watch the rest of the round', 2600);
        else if (by === c.id) { c.mark(true); c.say('Bunker destroyed!', c.name(vic) + ' is out', 1800); }
        return true;
      }
      // the host said no to a piece or an upgrade
      if (k === 'msite') {
        const no = { points: 'No pieces left. You get more after every wave', blocked: 'Something is in the way there', decoy: 'One decoy at a time' }[e[3]];
        if (e[2] === c.id && no) { c.toast(no); SND.play('beep', .4); } return true;
      }
      if (k === 'jx') { c.toast('Couldn’t load the physics engine. Check the connection and try again.'); return true; }
      if (k === 'go') { SND.play('go', .66); c.say('Wave 1 · Launch!', (c.touch ? 'Tap Launch and steer with a drag' : Fl.key('Space') + ' launches where you look. Then steer with the mouse') + '. Fly as many as you can before the clock runs out', 3200); return true; }
      return false;
    },
    result(w, s, id) {
      const k = String(w).slice(2), me = s.pl[id];
      if(s.crew && k)return [s.crew.includes(k)?'Crew victory':'Bots win','Breakwater bunker defence',s.crew.includes(k)===s.crew.includes(id)];
      const up = shown ? [...shown.p.values()].filter(p => p.state !== 3).length : 1, how = up > 1 ? 'Most core left after the last wave' : 'Last bunker standing';
      return !k ? ['Draw', 'No bunker left standing', false] : [k === id ? 'You win the round!' : (s.pl[k] ? s.pl[k].nm || 'Player' : 'Nobody') + ' wins', how, k === id && !!me];
    },
    top(s, id) {
      const f = stateOf(); if (!f) return '';
      const up = [...f.p.values()].filter(p => p.state !== 3).length, me = f.p.get(id);
      let h = s.ph === 'play' && f.on ? `<span>Wave <b>${f.wave}/${f.waves}</b> · ${f.phase === 'build' ? 'Build' : 'Flight'}${X.ramp(f.wave) > 1 ? ' · cores ×' + X.ramp(f.wave).toFixed(1) : ''}</span>` : '';
      if(s.crew)h+='<span>Crew against bots</span>';
      h += `<span>Bunkers <b>${up}/${f.p.size}</b></span>`;
      if (me && me.state !== 3) h += `<span class="mm-own">Core <b>${Math.ceil(me.hp)}</b> · Walls <b>${Math.round(me.walls * 100)}%</b></span>`;
      return h;
    },
    stats(s, id) {
      const f = stateOf(), me = f && f.p.get(id); if (!me || me.state === 3) return '';
      const mine = f.m.get(id), hm = f.hm || X.FORT.coreHp;
      let h = `<div class="stat">Core <b>${Math.ceil(me.hp)}</b>/${hm}${mine && !man ? ' <span style="color:#ffb35c">exposed</span>' : ''}</div>` + bar(me.hp / hm, me.hp / hm < .3 ? '#ff5b5b' : '#7ed957');
      h += `<div class="stat">Walls <b>${Math.round(me.walls * 100)}%</b>${me.mount ? '' : ' <span style="color:#ff5b5b">roof breached</span>'}</div>` + bar(me.walls, me.walls < .5 ? '#ffb35c' : '#b9bdb4');
      if (mine) h += `<div class="stat">Missile hull <b>${Math.max(0, Math.ceil(mine.hp))}</b>${mine.flares ? ' · Flares ' + mine.flares : ''}</div>`;
      else if (s.ph === 'play' && f.phase === 'build') h += '<div class="stat">Next wave in <b>' + Math.max(1, Math.ceil(f.left)) + '</b> s</div>';
      else if (me.state === 4) h += `<div class="stat">Last missiles landing</div>`;
      else if (me.state === 2) h += `<div class="stat">Next missile in <b>${Math.max(1, Math.ceil(me.cool))}</b> s</div>`;
      else if (s.ph === 'play') h += `<div class="stat" style="color:#7ed957">Missile ready to launch</div>`;
      if (me.emp > 0) h += `<div class="stat" style="color:#6fb6ff">Defences down <b>${me.emp.toFixed(1)}</b></div>`;
      // the upgrades on your bunker (struck through when knocked out), and the jammer's charge
      const ups = X.SHOP.filter(it => X.has(me.up, it.key) && !it.mat && (!it.abil || me.eq & it.bit)).map(it => me.dn & it.bit ? `<s>${esc(it.name)}</s>` : esc(it.name) + (it.key === 'jammer' && me.jcd > 0 ? ' ' + Math.ceil(me.jcd) + 's' : '') + (it.key === 'flak' && man ? ' · manned' : ''));
      if (mine && !man) return h;
      h += `<div class="stat" style="font-size:12px;opacity:.85">${ups.length ? ups.join(' · ') : 'No defences yet'}${radarOn(me) ? '' : X.has(me.up, 'radar') ? ' · <span style="color:#ff5b5b">radar down</span>' : ''}</div>`;
      h += `<div class="stat" style="font-size:12px;opacity:.85">dealt ${me.dealt} · shot down ${me.downs}</div>`;
      return h;
    },
    hint(s, id, touch) {
      const f = stateOf(), me = f && f.p.get(id); if (!me || me.state === 3 || s.ph !== 'play') return '';
      const mine = f.m.get(id), flak = working(me, 'flak');
      if (f.phase === 'build' || !mine) return '';
      if (!man) return touch ? mine.age < 7 ? 'Drag or the stick to steer' : '' : flightHint(mine);
      return touch ? 'Tap Missile to fly again' : 'Q · Back to your missile (it flies straight meanwhile)';
    },
    // touch buttons [a, b, c] and the jump button's label
    buttons(s, id) {
      const f = stateOf(), me = f && f.p.get(id), b = building(s, f); if (!me || me.state === 3 || s.ph !== 'play' || b) return ['', '', '', ''];
      const mine = f.m.get(id), flak = working(me, 'flak');
      if (mine && !man) return [mine.su > 0 && X.has(mine.ab, 'split') ? 'Split' : '', mine.flares ? 'Flare' : '', X.has(mine.ab, 'cloak') ? mine.cu > 0 ? 'Vanish' : '' : 'Detonate', flak ? 'Gun' : ''];
      return [flak ? 'Fire' : '', '', '', mine ? 'Missile' : me.state === 0 ? 'Launch' : me.state===2?(launchBuffer?'Cancel':'Queue'):''];
    },
    // the two extra touch buttons in flight
    extra(s, id) {
      const f = stateOf(), m = f && f.m.get(id); if (!m || man || s.ph !== 'play') return ['', ''];
      return [m.bc > 0 ? 'Boost' : '', X.has(m.ab, 'hook') ? 'Grapple' : 'Slow'];
    },
    watching: () => watchId,
    debug: () => ({ root, mini, shown, fort: fortMesh, chips, snaps: snaps.length, delay, fore, man, flying, bunkers, missiles, seekers, tracers, fx, bits, kids, rising, pick, panel, gunAim, flyAim, hitCam, dir: dirEl, jam: jamEl, warn: warnEl, jamNow, yard: Y.debug() }),
  });
})();
