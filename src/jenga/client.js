// Chaos Jenga on each player's screen: the tower, props and people, camera, controls, HUD text, sounds and the map vote.
// The host draws its own physics. Everyone else plays snapshots back a little late, so there is always a next one to
// blend towards.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, J = LM.Jenga, X = LM.jenga, S = J.S, F = J.FLAGS, T = window.THREE, clamp = J.clamp;
  let root = null, key = '', G = null, blocks = new Map(), shots = new Map(), men = new Map(), launcher = null, ring = null, chips = null;
  let snaps = [], lastWire = null, lastBlocks = '', decoded = [], offset = null, delay = .09, heard = -1, round = -1, shown = null, cam = null, dist = 6.2, voteEl = null, voteKey = '';
  const counts = [0, 0, 0], held = [0, 0, 0]; let last = null, sent = null, sentAt = 0, prop = 0;
  let own = null, led = false, drawn = null;   // you, ahead of the host
  const style = `#jenga-vote{position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:8;width:min(720px,94vw);background:#12182bee;border-left:5px solid #ffc534;padding:10px 14px 12px;color:#fffdf5;pointer-events:auto}
#jenga-vote h3{margin:0 0 8px;font:700 20px/1.1 var(--f-cond);text-transform:uppercase;letter-spacing:.03em}.jenga-ballot{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:8px;margin-top:6px}
.jenga-ballot button{min-height:56px;padding:7px 8px;text-align:left;border:2px solid #ffffff2e;background:#1f252b;color:#fffdf5;font:700 17px/1.1 var(--f-cond);cursor:pointer}.jenga-ballot button.on{border-color:#ffc534;background:#4a3d1c}.jenga-ballot button:focus-visible{outline:3px solid #fff}
.jenga-ballot small{display:block;margin-top:3px;font:400 12px/1.25 var(--f-body);opacity:.85}.jenga-ballot b{float:right;color:#ffc534}
body.touch #jenga-vote{bottom:auto;top:64px}`;

  // ---------- snapshots ----------
  const mapOf = list => new Map(list.map(k => [k[0], k]));
  function decode(s) {
    const w = s.jw;
    if (s.jb !== lastBlocks) { lastBlocks = s.jb; decoded = mapOf(J.unpackBlocks(s.jb)); }
    const people = new Map();
    for (const id in w[1] || {}) { const m = J.unpackMan(w[1][id]); if (m) people.set(id, m); }
    return { t: +w[0] || 0, blocks: decoded, shots: mapOf(J.unpackShots(w[2])), men: people, car: Array.isArray(w[3]) ? w[3] : [0, 0, 0, 0, 0] };
  }
  const arc = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function mix(p, q, k) {   // two bodies: place at 2, turn at 5
    if (!q || Math.hypot(q[2] - p[2], q[3] - p[3], q[4] - p[4]) > 9) return p;
    const o = p.slice(); for (let i = 2; i < 5; i++) o[i] += (q[i] - p[i]) * k;
    const s = p[5] * q[5] + p[6] * q[6] + p[7] * q[7] + p[8] * q[8] < 0 ? -k : k; let L = 0;
    for (let i = 5; i < 9; i++) { o[i] = p[i] * (1 - k) + q[i] * s; L += o[i] * o[i]; } L = Math.sqrt(L) || 1; for (let i = 5; i < 9; i++) o[i] /= L;
    return o;
  }
  function blend(a, b, k) {
    const all = (p, q) => { if (p === q) return p; const o = new Map(); for (const [id, v] of p) if (q.has(id)) o.set(id, mix(v, q.get(id), k)); for (const [id, v] of q) if (!p.has(id)) o.set(id, v); return o; };
    const people = new Map();
    for (const [id, p] of a.men) { const q = b.men.get(id); if (!q) continue; people.set(id, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 5 ? q : [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, arc(p[3], q[3], k), q[4], q[5], q[6]]); }
    for (const [id, q] of b.men) if (!people.has(id)) people.set(id, q);
    return { t: a.t + (b.t - a.t) * k, blocks: all(a.blocks, b.blocks), shots: all(a.shots, b.shots), men: people, car: [0, 1].map(i => a.car[i] + (b.car[i] - a.car[i]) * k).concat(b.car.slice(2)) };
  }
  function at(t) {
    if (!snaps.length) return null;
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].t <= t) return snaps[i + 1] ? blend(snaps[i], snaps[i + 1], clamp((t - snaps[i].t) / Math.max(.001, snaps[i + 1].t - snaps[i].t), 0, 1)) : snaps[i];
    return snaps[0];
  }
  function hostFrame(W) {   // the last step, carried forward by the part of a step that hasn't run yet
    const s = W.sim, a = W.acc, go = (k, v) => { k[2] += v.x * a; k[3] += v.y * a; k[4] += v.z * a; return k; }, people = new Map();
    for (const [id, m] of s.men) { const p = s.feet(m), v = m.body.linvel(); people.set(id, [p[0] + v.x * a, p[1] + v.y * a, p[2] + v.z * a, m.yaw, (m.og ? 0 : F.AIR) | (m.hit > 0 ? F.HIT : 0) | (m.isle ? F.ISLE : 0), m.spd, m.vy]); }
    return { t: W.t, blocks: mapOf([...s.blocks.values()].map(k => go(s.xf(k), k.body.linvel()))), shots: mapOf(X.shots(s).map(k => go(k, { x: k[9], y: k[10], z: k[11] }))), men: people, car: [s.car[0], s.car[1], s.cool, W.power, W.prop] };
  }

  // ---------- splinters ----------
  const N = 160, _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  function burst(p, colors, n, speed, size) {
    if (!chips) { const mesh = new T.InstancedMesh(new T.BoxGeometry(1, .3, .35), new T.MeshLambertMaterial({ color: 0xffffff }), N); mesh.frustumCulled = false; for (let i = 0; i < N; i++) { mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); mesh.setColorAt(i, _c.set(0xffffff)); } root.add(mesh); chips = { mesh, i: 0, live: Array(N).fill(null) }; }
    if (E.mobile || G.reduce) n = Math.ceil(n / 2);
    for (let k = 0; k < n; k++) { const i = chips.i; chips.i = (i + 1) % N; const r = () => (Math.random() - .5) * 2; chips.live[i] = { x: p[0] + r(), y: p[1] + r() * .5, z: p[2] + r(), vx: r() * speed, vy: Math.random() * speed, vz: r() * speed, r: r() * 3, s: size * (.5 + Math.random()), t: 0 }; chips.mesh.setColorAt(i, _c.set(colors[k % colors.length])); }
    chips.mesh.instanceColor.needsUpdate = true;
  }
  function drawChips(dt) {
    if (!chips) return;
    const g = J.WORLDS[key].g; let any = false;
    chips.live.forEach((c, i) => { if (!c) return; any = true; c.t += dt; if (c.t > 1.6) { chips.live[i] = null; chips.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; } c.vy -= g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += dt * 7; const s = c.s * Math.min(1, (1.6 - c.t) * 2); chips.mesh.setMatrixAt(i, _m.compose(_v.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.r, c.r * .6, c.r * 1.3)), _s.set(s, s, s))); });
    if (any) chips.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- sounds ----------
  const SOUND = { wood: [['impact_wood', 1], ['thud', .8]], crack: [['trap_crush', .8], ['impact_wood', 1]], break: [['trap_crush', 1], ['blast', .35]], launch: [['trap_push', 1], ['swing', .8]], bonk: [['impact_flesh', .8], ['shove', 1]], metal: [['impact_metal', 1], ['gate', .45]], quack: [['bounce', 1]], rumble: [['blast', .6], ['gate', .6]] };
  function playCues(list) {
    if (!Array.isArray(list)) return;
    const top = list.reduce((m, s) => Math.max(m, s[0] | 0), 0);
    if (heard < 0 || top < heard - 200) { heard = top; return; }
    const wood = J.LOOK[key].blocks;
    for (const [n, k, x, y, z, v] of list) {
      if (!(n > heard) || ![x, y, z, v].every(Number.isFinite)) continue;
      if (k === 99) { burst([x, y, z], wood, 26, 6, .5); shake([x, y, z], .6); continue; }
      const name = J.CUES[k]; if (!name) continue;
      for (const [cue, vol] of SOUND[name]) LM.sfx.at(cue, x, y, z, vol * v, 'j' + name + n);
      if (name === 'crack') burst([x, y, z], wood, 9, 3.5, .3);
      else if ((name === 'metal' || name === 'wood') && v > .6) { E.fx('poof', [x, y, z]); shake([x, y, z], .45 * v); }
      else if (name === 'rumble') G.shake = Math.max(G.shake || 0, .5 * v);
    }
    heard = Math.max(heard, top);
  }
  function shake(p, k) { const d = E.camera.position.distanceTo(_v.set(p[0], p[1], p[2])); if (d < 22) G.shake = Math.max(G.shake || 0, k * (1 - d / 22)); }

  // ---------- setting up and clearing ----------
  function open(map) {
    close();
    if (!document.getElementById('jenga-css')) { const s = document.createElement('style'); s.id = 'jenga-css'; s.textContent = style; document.head.appendChild(s); }
    key = map; root = new T.Group(); root.name = 'Chaos Jenga'; E.scene.add(root);
    launcher = J.launcher(J.LOOK[map]); root.add(launcher);
    ring = new T.Mesh(new T.RingGeometry(.55, .8, 32), new T.MeshBasicMaterial({ color: 0xffda55, side: T.DoubleSide, transparent: true, opacity: .9, depthTest: false })); ring.renderOrder = 5; ring.visible = false; root.add(ring);
    reset();
  }
  function reset() { if (own) own.free(); own = null; led = false; drawn = null; snaps = []; lastWire = null; lastBlocks = ''; decoded = new Map(); offset = null; heard = -1; shown = null; cam = null; }
  function dropMan(id) { const v = men.get(id); if (!v) return; root.remove(v.g); E.disposeLabel(v.tag); men.delete(id); }
  function close() {
    if (voteEl) { voteEl.remove(); voteEl = null; voteKey = ''; }
    if (!root) return;
    for (const id of [...men.keys()]) dropMan(id);
    E.scene.remove(root);
    if (chips) { chips.mesh.geometry.dispose(); chips.mesh.material.dispose(); chips = null; }
    ring.geometry.dispose(); ring.material.dispose(); J.freeModels();
    blocks.clear(); shots.clear(); root = launcher = ring = null; key = ''; reset(); round = -1;
  }

  // ---------- one drawn frame ----------
  // c: { G, s, id, dt, host, hs, rem, inPlay, touch, look(id), color(cl), name(id), say, toast, feed, mark }
  let idle = null, idleFor = '';
  function frame(c) {
    G = c.G; const s = c.s;
    if (!s || s.mode !== 'trash' || !J.WORLDS[s.map]) { if (root) close(); X.dispose(); return; }
    X.prepare();
    if (key !== s.map) open(s.map);
    if (!c.inPlay) {   // the lobby shows a fresh tower
      if (idleFor !== key) { idleFor = key; idle = { t: 0, blocks: mapOf(J.tower(1).map((k, i) => [i, 0, k[0], k[1], k[2], 0, k[3] ? Math.SQRT1_2 : 0, 0, k[3] ? Math.SQRT1_2 : 1])), shots: new Map(), men: new Map(), car: [0, S.top * .4, 0, 0, 0] }; }
      shown = idle; round = -1; draw(c, shown); G.machines = []; vote(c); return;
    }
    if (round !== s.rd) { round = s.rd; reset(); prop = 0; if (s.ph !== 'end') c.vote(null); }
    const now = performance.now() / 1000, W = c.host ? X.pump(c.hs, c.dt) : null;
    if (Array.isArray(s.jw) && s.jw !== lastWire) {
      lastWire = s.jw;
      const f = decode(s), prev = snaps[snaps.length - 1];
      if (prev && f.t < prev.t - 1) { snaps = []; offset = null; }
      if (!prev || f.t > prev.t || !snaps.length) snaps.push(f);
      while (snaps.length > 30) snaps.shift();
      const o = f.t - now;
      if (prev && f.t > prev.t) delay += (clamp((f.t - prev.t) * 1.3 + .025, .045, .28) - delay) * .1;
      offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06);
      playCues(s.jw[4]);
      if (!W && c.id && J.engine.R) { const me = s.pl[c.id]; if (!own) own = new J.Climber(J.engine.R, key, c.id); own.snapshot(f, s.jw[5] && s.jw[5][c.id], !!me && me.t === 'boss' && me.al === 1 && s.ph !== 'end'); }
    }
    shown = W && W.sim ? hostFrame(W) : lead(at(now + (offset || 0) - delay), c, now);
    G.machines = [];
    vote(c);
    if (!shown) return;
    draw(c, shown); drawChips(c.dt);
  }
  // Your own survivor or launcher where your keys have it by now. Moving between that and the host's version is smooth.
  function lead(f, c, now) {
    if (!f || !own) return f;
    const p = own.now(now), old = f.men.get(c.id), g = own.glide;
    const to = p && p.car ? [p.car[0], p.car[1], 0] : p ? p.man : old && old.slice(); if (!to) { led = false; drawn = null; return f; }
    if (drawn && led !== !!p) { g.clear(); g.add({ x: drawn[0], y: drawn[1], z: drawn[2] }, { x: to[0], y: to[1], z: to[2] }); }
    led = !!p; g.fade(c.dt); to[0] += g.x; to[1] += g.y; to[2] += g.z; drawn = to;
    if (p && p.car) return Object.assign({}, f, { car: [to[0], to[1], ...f.car.slice(2)] });
    if (old && p) to[4] |= old[4] & F.ISLE;
    return Object.assign({}, f, { men: new Map(f.men).set(c.id, to) });
  }
  const place = (g, k) => { g.position.set(k[2], k[3], k[4]); g.quaternion.set(k[5], k[6], k[7], k[8]); };
  function draw(c, f) {
    const look = J.LOOK[key], t = performance.now() / 1000, hot = E.texMat(0xc2603c, 'wood');
    for (const [id, k] of f.blocks) {
      const half = k[1] & J.HALF ? 1 : 0; let g = blocks.get(id);
      if (g && g.userData.half !== half) { root.remove(g); blocks.delete(id); g = null; }
      if (!g) { g = J.blockMesh(id, half, look); root.add(g); blocks.set(id, g); }
      place(g, k);
      const bad = !!(k[1] & 1); g.userData.c.visible = bad; g.userData.m.material = bad && !half ? hot : g.userData.plain;
      if (bad && !half) g.position.x += Math.sin(t * 43 + id) * .012;
    }
    for (const [id, g] of blocks) if (!f.blocks.has(id)) { root.remove(g); blocks.delete(id); }
    for (const [id, k] of f.shots) {
      let g = shots.get(id);
      if (g && g.userData.type !== k[1]) { root.remove(g); shots.delete(id); g = null; }
      if (!g) { g = J.model(k[1]); g.userData.type = k[1]; root.add(g); shots.set(id, g); }
      place(g, k);
    }
    for (const [id, g] of shots) if (!f.shots.has(id)) { E.fx('poof', [g.position.x, g.position.y, g.position.z]); root.remove(g); shots.delete(id); }
    // the launcher, with the loaded prop on its ramp
    const u = launcher.userData, me = c.s.pl && c.s.pl[c.id], boss = me && me.t === 'boss' && me.al === 1 && c.s.ph !== 'end', type = boss ? prop : f.car[4] | 0, cool = f.car[2], d = J.PROPS[type];
    launcher.position.set(f.car[0], f.car[1], S.car.z); u.ramp.rotation.x = .16 + (boss ? clamp(c.G.me.pitch * .5, -.3, .4) : 0);
    if (u.type !== type) { if (u.load) u.ramp.remove(u.load); u.load = J.model(type); u.load.scale.setScalar(1.15 / Math.max(...d.size)); u.load.position.set(0, 1, -.4); u.ramp.add(u.load); u.type = type; }
    u.load.visible = cool <= 0; u.sled.position.z = 1.2 + f.car[3] * .8 - (cool > d.cool - .25 ? 3 : 0);
    // who is where. The attacker stands on the launcher.
    const boss1 = c.inPlay && Object.keys(c.s.pl).find(id => c.s.pl[id].t === 'boss' && c.s.pl[id].al === 1), people = new Map(f.men);
    if (boss1 && !people.has(boss1)) people.set(boss1, [f.car[0] - 1.6, f.car[1], S.car.z + 1.6, 0, 0, 0, 0]);
    for (const [id, m] of people) {
      const pl = c.s.pl[id]; if (!pl) continue;
      let v = men.get(id); const L = c.look(id);
      if (v && v.key !== L.key) { dropMan(id); v = null; }
      if (!v) { v = { g: new T.Group(), key: L.key, ch: E.makeChar(L.color, L.opts), tag: E.label(c.name(id), id === boss1 ? '#ff786a' : '#' + c.color((pl.cl | 0) % 10).toString(16).padStart(6, '0')), step: 0 }; v.tag.position.y = 2.15; v.g.add(v.ch, v.tag); root.add(v.g); men.set(id, v); }
      v.g.position.set(m[0], m[1], m[2]); v.ch.rotation.y = m[3]; const air = !!(m[4] & F.AIR);
      E.animChar(v.ch, m[5], c.dt, 0, false, { air, vy: m[6], pitch: 0 }); v.ch.rotation.z = m[4] & F.HIT ? Math.sin(t * 16) * .35 : 0;
      v.tag.visible = id !== c.id; v.ch.visible = !(id === c.id && cam && cam.d < .9);
      // footsteps and landings on wood
      if (!air) { if (v.air > .35) LM.sfx.at('land', m[0], m[1], m[2], .8, 'jl' + id); v.air = 0; v.step += m[5] * c.dt; if (v.step > 2.1) { v.step = 0; LM.sfx.at('step_wood', m[0], m[1], m[2], id === c.id ? .5 : .8, 'js' + id); } } else v.air = (v.air || 0) + c.dt;
    }
    for (const id of [...men.keys()]) if (!people.has(id)) dropMan(id);
    // the aiming mark
    ring.visible = !!boss;
    if (boss) { const a = J.aim(f.blocks.values(), f.car, c.G.me.yaw, c.G.me.pitch); ring.position.set(a.p[0] + a.n[0] * .05, a.p[1] + a.n[1] * .05, a.p[2] + a.n[2] * .05); ring.quaternion.setFromUnitVectors(_v.set(0, 0, 1), _s.set(...a.n)); ring.scale.setScalar(1.5 - f.car[3] * .7); ring.material.color.setHex(cool > 0 ? 0xff6152 : a.id < 0 ? 0xc9ccd6 : 0xffda55); }
  }

  // ---------- camera ----------
  function solid(from, dir, want) {   // how far back the camera can go
    let d = want; const hit = shown && J.rayBlocks(shown.blocks.values(), from, dir, want + .3); if (hit) d = hit.t - .3;
    const W = E.world(), h = W && W.solid && E.ray(_v.set(...from).clone(), _s.set(...dir).clone(), want + .3, W.solid); if (h) d = Math.min(d, h.distance - .3);
    return Math.max(.4, d);
  }
  // next: watch somebody else once you are out. back: your own spot on the island.
  function camera(c, sh) {
    const cm = E.camera, m = c.G.me, dt = c.dt, s = c.s, me = s.pl[c.id];
    if (Math.abs(cm.fov - 68) > .05) { cm.fov = 68; cm.updateProjectionMatrix(); }
    if (!shown) { cm.position.set(24, 22, 34); cm.lookAt(0, 12, 0); return; }
    const boss = me && me.t === 'boss' && me.al === 1 && !shown.men.has(c.id);
    if (boss) {
      const p = [shown.car[0] + S.eye[0], shown.car[1] + S.eye[1], S.car.z + S.eye[2]]; m.x = p[0]; m.y = p[1]; m.z = p[2]; cam = null;
      cm.position.set(...p); cm.rotation.set(m.pitch + sh[1], m.yaw + sh[0], sh[2], 'YXZ'); return;
    }
    if (c.wheel) dist = clamp(dist + c.wheel * .8, .4, 11);
    const playing = me && me.al === 1, mine = shown.men.get(c.id);
    if (!playing && s.ph === 'play') {
      const list = Object.keys(s.pl).filter(id => s.pl[id].al === 1 && (s.pl[id].t === 'boss' || shown.men.has(id)));
      if (c.next && list.length) { c.G.specId = list[(list.indexOf(c.G.specId) + 1) % list.length]; cam = null; }
      if (c.back || !list.includes(c.G.specId)) { if (c.G.specId) cam = null; c.G.specId = ''; }
    } else c.G.specId = '';
    const spec = c.G.specId, f = spec ? (shown.men.get(spec) || [shown.car[0], shown.car[1], S.car.z, 0, 0, 0, 0]) : mine;
    if (!f) { cm.position.set(24, 22, 34); cm.lookAt(0, 12, 0); return; }
    m.x = f[0]; m.y = f[1]; m.z = f[2];
    if (!cam || Math.hypot(f[0] - cam.x, f[1] + 1.65 - cam.y, f[2] - cam.z) > 8) { const jump = !!cam; cam = { x: f[0], y: f[1] + 1.65, z: f[2], d: dist }; if (jump && f[4] & F.ISLE) { m.yaw = Math.atan2(f[0], f[2]); m.pitch = -.05; } }
    const k = 1 - Math.exp(-dt * 18); cam.x += (f[0] - cam.x) * k; cam.y += (f[1] + 1.65 - cam.y) * k; cam.z += (f[2] - cam.z) * k;
    const yaw = m.yaw + sh[0], pitch = clamp(m.pitch, -1.4, 1.2) + sh[1], d = J.dir(yaw, pitch).map(v => -v), want = dist, room = solid([cam.x, cam.y, cam.z], d, want);
    cam.d = room < cam.d ? room : cam.d + (Math.min(room, want) - cam.d) * (1 - Math.exp(-dt * 6));
    cm.position.set(cam.x + d[0] * cam.d, cam.y + d[1] * cam.d, cam.z + d[2] * cam.d); cm.rotation.set(pitch, yaw, sh[2], 'YXZ');
  }

  // ---------- your controls ----------
  function control(c) {
    const { IN, m, s, me } = c, K = IN.keys, i = J.blank(), boss = me && me.t === 'boss' && me.al === 1 && s.ph !== 'end', edge = [0, 0, 0];
    let x = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + IN.jx, z = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) - IN.jy; const L = Math.hypot(x, z); if (L > 1) { x /= L; z /= L; }
    if (IN.pick >= 0 && s.ph === 'end') c.vote(J.MAPS[IN.pick]);
    if (boss) {   // the stick slides and climbs the launcher
      i.mx = x; i.mz = z; m.yaw = clamp(Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw)), -1.1, 1.1);
      const by = IN.edge.b ? 1 : IN.edge.q ? -1 : IN.wheel ? (IN.wheel > 0 ? 1 : -1) : 0;
      if (by) { prop = (prop + by + J.PROPS.length) % J.PROPS.length; LM.sfx.play('swap', .5); } IN.wheel = 0;
      if (IN.pick >= 0 && s.ph !== 'end') prop = IN.pick;
      i.fire = IN.fire ? 1 : 0; if (IN.edge.a && !IN.edge.e) edge[1] = 1;
    } else if (!c.spec) { const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw); i.mx = cy * x - sy * z; i.mz = -sy * x - cy * z; i.jump = K.Space || IN.jhold ? 1 : 0; if (IN.edge.j) edge[0] = 1; i.run = K.ShiftLeft || K.ShiftRight || IN.run || IN.outer ? 1 : 0; }
    i.yaw = m.yaw; i.pitch = m.pitch; i.prop = prop;
    let changed = false;
    X.BTN.forEach((k, b) => { const on = i[k] ? 1 : 0; if (edge[b] || (on && !held[b])) { counts[b] = (counts[b] + 1) & 7; changed = true; } if (on !== held[b]) changed = true; held[b] = on; });
    // presses and new directions go out at once; small changes while turning at most 30 times a second
    const a = X.packInput(i, counts), o = sent, now = performance.now(); let aim = false; last = a;
    if (!o || Math.hypot(o[1] - a[1], o[2] - a[2]) > .3 || (o[1] || o[2]) && !(a[1] || a[2]) || o[6] !== a[6]) changed = true;
    else if (now - sentAt > 33 && a.some((v, k) => v !== o[k])) aim = true;
    if (changed || aim) { sent = a; sentAt = now; }
    return { a: own ? a.concat(own.input(a, now / 1000)) : a, changed, aim };
  }

  // ---------- words ----------
  function vote(c) {
    const s = c.s, on = c.inPlay && s.ph === 'end' && c.rem < X.SHOW - 2;
    if (!on) { if (voteEl) { voteEl.remove(); voteEl = null; voteKey = ''; } return; }
    if (!voteEl) { voteEl = document.createElement('div'); voteEl.id = 'jenga-vote'; voteEl.setAttribute('role', 'group'); voteEl.setAttribute('aria-label', 'Vote for the next map'); document.body.appendChild(voteEl); }
    // the buttons are only rebuilt when a vote changes, so a click never loses its button to the countdown
    const k = JSON.stringify([s.jv, c.G.jv, c.touch]), left = 'Next map in ' + Math.max(0, Math.ceil(c.rem)) + (c.touch ? ' · Tap to vote' : ' · Press 1 to 4 to vote');
    if (k !== voteKey) { voteKey = k; voteEl.innerHTML = `<h3></h3><div class="jenga-ballot">${ballot(s, c.G.jv, c.touch)}</div>`; }
    const h = voteEl.querySelector('h3'); if (h && h.textContent !== left) h.textContent = left;
  }
  const ballot = (s, mine, touch) => J.MAPS.map((k, i) => `<button type="button" data-a="jvote" data-m="${k}" class="${mine === k ? 'on' : ''}" aria-pressed="${mine === k}"><b>${(s.jv && s.jv[k]) | 0 || ''}</b>${touch ? '' : i + 1 + ' · '}${J.WORLDS[k].title}<small>${J.WORLDS[k].note}</small></button>`).join('');
  const layerOf = y => clamp(Math.round(y / S.H), 0, S.layers);
  Object.assign(X, {
    frame, camera, control, close, ballot,
    rest() { held.fill(0); last = last ? [0, 0, 0, last[3], last[4], last[5], last[6]] : X.packInput(J.blank(), counts); return own ? last.concat(own.input(last, performance.now() / 1000)) : last; },
    event(e, c) {
      const k = e[1], s = c.s;
      if (k === 'jx') { c.toast('Couldn’t load the physics engine. Check the connection and try again.'); return true; }
      if (k === 'je') { c.feed(c.name(e[2]) + ' reached the escape hole'); LM.sfx.play('clue_done', .8); return true; }
      if (k !== 'k') return false;
      const [, , vic, , x, y, z] = e, me = vic === c.id;
      c.feed(c.name(vic) + (J.WORLDS[s.map].lava ? ' went into the lava' : ' fell off the tower'));
      if (key) { E.fx('poof', [x, y, z]); if (J.WORLDS[s.map].lava) { burst([x, J.WORLDS[s.map].lava, z], [0xff5a1a, 0xffc534, 0x7a1a10], 30, 8, .35); LM.sfx.at('trap_fire', x, y, z, 1, 'jf' + vic); } }
      if (me) { c.say('You fell', 'You are on the lobby island. ' + (c.touch ? 'Tap Watch to follow the others' : 'Click to watch the others')); if (G) G.shake = .5; }
      else if (e[3] === c.id) c.mark(true);
      return true;
    },
    go: t => t === 'boss' ? ['Knock them down!', 'Hold to wind up, let go to launch'] : t === 'v' ? ['Hold on!', 'Outlast the clock, or climb down to the escape hole'] : ['Watch from the island', 'You join next round'],
    role: (t, touch) => t === 'boss' ? ['You are the Attacker', (touch ? 'Stick' : 'WASD') + ' moves the launcher. Aim at a layer and fire'] : t === 'v' ? ['You are a Survivor', 'Stay on the tower. Cracked blocks give way'] : ['You join next round', 'Wait on the lobby island'],
    over(s, name) { const w = s.win === 'v', o = s.jo; return [w ? 'Survivors win' : 'Attacker wins', o === 'hole' ? 'Somebody reached the escape hole' : o === 'time' ? 'They outlasted the clock' : o === 'left' ? 'The attacker left' : 'Everybody fell']; },
    top(s) {
      if (s.ph === 'pre' && !J.engine.R) return '<span>Loading physics…</span>';
      const n = Object.values(s.pl).filter(p => p.t === 'v'), t = Array.isArray(s.jt) ? s.jt : [0, 0];
      return `<span>${n.filter(p => p.al === 1).length}/${n.length} survivors</span><span>Wins: Survivors ${t[0] | 0} · Attacker ${t[1] | 0}</span>`;
    },
    stats(me, id, touch) {
      if (!shown) return '';
      if (me.t === 'boss') {
        const d = J.PROPS[prop], cool = shown.car[2], pow = shown.car[3], v = cool > 0 ? 1 - cool / Math.max(d.cool, cool) : pow || S.minPower, W = (t, n) => `<span style="opacity:.75">${t}</span> ${'●'.repeat(n)}${'○'.repeat(5 - n)}`;
        return `<div class="stat"><b>${d.n}</b> · ${cool > 0 ? 'Loading ' + cool.toFixed(1) + ' s' : pow > 0 ? 'Power ' + Math.round(pow * 100) + '%' : 'Ready'}</div><div class="bar"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${cool > 0 ? '#ff786a' : '#ffc534'}"></i></div><div class="stat" style="font-size:13px">${d.tip} · ${W('Weight', clamp(Math.round(Math.log2(d.m / 350)) + 1, 1, 5))}</div><div class="stat" style="font-size:13px">Launcher at layer ${layerOf(shown.car[1] + 1.6)} · ${touch ? 'Next changes prop' : 'F, Q or scroll changes prop'}</div>`;
      }
      const m = shown.men.get(id); if (!m) return '';
      const on = J.rayBlocks(shown.blocks.values(), [m[0], m[1] + .4, m[2]], [0, -1, 0], 1.2), st = on && shown.blocks.get(on.id);
      return `<div class="stat">Layer <b>${layerOf(m[1])}</b> of ${S.layers} · ${Math.max(0, m[1]).toFixed(0)} m to the escape hole</div>` + (m[4] & F.HIT ? '<div class="stat" style="color:#ff9d8a">Knocked off balance</div>' : st && st[1] & 1 && !(st[1] & J.HALF) ? '<div class="stat" style="color:#ff9d8a">This block is cracked. Move!</div>' : '');
    },
    hint(me, id, s) {
      if (!shown || s.ph !== 'play') return '';
      if (me.t === 'boss') return '';
      const m = shown.men.get(id); if (!m || m[4] & F.ISLE) return '';
      if (m[1] < 1.4) return 'The escape hole is in the middle of the tunnel';
      const inc = [...shown.shots.values()].some(k => Math.hypot(k[9], k[10], k[11]) > 14 && k[4] > m[2] && Math.hypot(k[2] - m[0], k[3] - m[1]) < 4);
      return inc ? 'Incoming!' : '';
    },
    island: id => !!(shown && shown.men.get(id) && shown.men.get(id)[4] & F.ISLE),
    debug: () => ({ root, key, shown, snaps: snaps.length, blocks: blocks.size, shots: shots.size, men: men.size, ring, launcher, cam, prop, voting: !!voteEl }),
  });
})();
