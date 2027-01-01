// Worst Neighbours Ever on each player's screen: the street, houses, people and props, what the events look like,
// banners, camera, controls, HUD text and sounds. How things look is in view.js. The host draws its own physics.
// Everyone else plays snapshots back a little late, so there is always a next one to blend towards, and walks their
// own neighbour ahead of the host.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, J = LM.Jenga, N = LM.Hood, X = LM.hood, V = N.View, S = N.S, F = N.FLAGS, ON = N.ON, T = window.THREE, clamp = J.clamp, pi = Math.PI;
  let root = null, key = '', G = null, L = null, base = [], baseFor = '', lots = [], tiles = null, men = new Map(), shots = new Map(), loot = new Map(), fly = new Map(), inst = [], fx = null;
  let snaps = [], lastWire = null, lastBlocks = '', decoded = new Map(), lastLots = null, records = [], offset = null, delay = .09, heard = -1, round = -1, shown = null, cam = null, dist = 8;
  let feed = null, rows = [], said = new Set(), dark = null, voteEl = null, voteKey = '', votedFor = -1, bolts = [];
  const counts = [0, 0, 0], held = [0, 0, 0]; let last = null, sent = null, sentAt = 0, prop = 0;
  let own = null, led = false, drawn = null;
  const style = `#hood-feed{position:fixed;left:50%;top:max(62px,10%);transform:translateX(-50%);z-index:7;width:min(560px,92vw);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none}
.hood-row{transform:rotate(-.8deg);min-width:min(420px,84vw);max-width:100%;padding:4px 22px 8px;text-align:center;box-shadow:3px 5px 0 #1a100c8c;border:3px solid var(--c-ink);border-radius:4px 9px 3px 8px/8px 3px 9px 4px;transition:opacity .3s,transform .3s;animation:hood-in .22s ease-out}
.hood-row b{display:block;font:900 clamp(25px,4.4vw,43px)/1 var(--f-cond)}.hood-row span{display:block;margin-top:3px;font:600 clamp(13px,1.9vw,17px)/1.2 var(--f-body)}
.hood-row.old{padding:1px 14px 3px;min-width:0;opacity:.94}.hood-row:nth-child(2n){transform:rotate(.7deg)}.hood-row.old b{display:inline;font-size:clamp(17px,2.4vw,22px)}.hood-row.old span{display:inline;margin:0 0 0 8px;font-size:13px}.hood-row.gone{opacity:0;transform:translateY(-10px)}
.hood-row.me{box-shadow:0 0 0 4px #fff8ea,0 0 0 7px var(--c-ink),4px 10px 0 4px #1a100c8c}@keyframes hood-in{from{opacity:0;transform:rotate(3deg) scale(1.18)}}
.hood-ev{display:inline-block;margin:3px 5px 0 0;padding:0 8px 1px;font:400 15px/1.4 var(--f-cond);color:#fff;border-radius:3px 6px 4px 5px}
#hood-dark{position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .6s}#hood-dark.dark{opacity:1;background:radial-gradient(circle at 50% 54%,#05070f55 0,#05070fd9 23%,#05070ff7 46%)}#hood-dark.snow{opacity:1;background:radial-gradient(circle at 50% 50%,#e8f4ff11 0,#dcecf98c 80%,#eef7ffc0)}#hood-dark.hot{opacity:1;background:radial-gradient(circle at 50% 50%,#ff5a1c00 40%,#ff5a1c99)}#hood-dark.ice{opacity:1;background:radial-gradient(circle at 50% 50%,#8fe3ff22 20%,#c9f2ffcc 90%)}#hood-dark.nap{opacity:1;background:radial-gradient(ellipse at 50% 50%,#0a0c1c66 0,#0a0c1cf2 62%)}#hood-dark.flash{opacity:0;transition:none;animation:hood-flash 3.2s ease-in;background:radial-gradient(circle at 50% 50%,#fffffff2 30%,#fffbe6d9 100%)}
@keyframes hood-flash{0%,25%{opacity:1}to{opacity:.12}}
#hood-vote{position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:8;width:min(760px,94vw);background:none;border:3px solid transparent;border-image:var(--cut-board) 24 fill/24px/8px stretch;padding:10px 16px 16px;color:var(--c-ink);pointer-events:auto}
#hood-vote h3{margin:0 0 8px;font:900 26px/1.1 var(--f-cond)}.hood-ballot{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.hood-ballot button{min-height:74px;padding:7px 9px;text-align:left;--hue:var(--c-bone);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-bone) var(--sheet);color:var(--c-ink);font:900 20px/1.05 var(--f-cond);cursor:pointer}.hood-ballot button.on{--hue:var(--c-butter);border-image-source:var(--cut-butter)}.hood-ballot button:hover{transform:rotate(-1deg)}.hood-ballot button:focus-visible{outline:3px solid #fff}
.hood-ballot small{display:block;margin-top:4px;font:500 13px/1.25 var(--f-body)}.hood-ballot b{float:right;color:#b53824}body.touch #hood-vote{bottom:auto;top:58px}
@media(max-width:640px){.hood-ballot{grid-template-columns:repeat(2,1fr)}.hood-ballot button{min-height:56px}}
body.touch #hood-feed{top:52px;gap:3px}
@media(max-height:520px){.hood-row{min-width:0;padding:2px 16px 4px;outline-width:2px}.hood-row b{font-size:21px}.hood-row span{font-size:12px;margin-top:1px}.hood-row:nth-child(n+3){display:none}}`;

  // ---------- snapshots ----------
  const mapOf = list => new Map(list.map(k => [k[0], k]));
  function layout(s) {
    const k = JSON.stringify(s.hl);
    if (k !== baseFor) { baseFor = k; L = N.layoutOf(s.hl); base = L ? N.baseBlocks(L) : []; lastBlocks = ''; lastLots = null; }
    return L;
  }
  const slow = (o, lots) => ({ lots, sea: o.hp && o.hp.s || null, bar: o.hp && o.hp.b || null, ev: Array.isArray(o.he) ? o.he.filter(d => Array.isArray(d) && N.EVENTS[d[0]]) : [], hi: o.hi || {}, loot: Array.isArray(o.hk) ? o.hk : [], fly: Array.isArray(o.hf) ? o.hf.filter(k => Array.isArray(k) && N.FLY[k[1]]) : [] });
  function decode(s) {
    const w = s.hw;
    if (s.hb !== lastBlocks) { lastBlocks = s.hb; decoded = mapOf(N.unpackHood(base, s.hb)); }
    if (s.hp !== lastLots) { lastLots = s.hp; records = N.unpackPlots(s.hp && s.hp.p, L.plots.length); }
    let blocks = decoded;
    if (typeof w[8] === 'string' && w[8]) { blocks = new Map(decoded); for (const k of N.unpackBlocks(w[8])) if (N.KIND[k[1] >> 2 & 7]) blocks.set(k[0], k); }
    const people = new Map();
    for (const id in w[1] || {}) { const m = J.unpackMan(w[1][id]); if (m) people.set(id, m); }
    return Object.assign({ t: +w[0] || 0, blocks, shots: mapOf(N.unpackShots(w[2])), men: people, crane: Array.isArray(w[3]) ? w[3] : null, mods: Array.isArray(w[4]) ? w[4] : [1, 1], clock: +w[7] || 0 }, slow(s, records));
  }
  const arc = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function mix(p, q, k) {
    if (!q || Math.hypot(q[2] - p[2], q[3] - p[3], q[4] - p[4]) > 9) return p;
    const o = p.slice(); for (let i = 2; i < 5; i++) o[i] += (q[i] - p[i]) * k;
    const s = p[5] * q[5] + p[6] * q[6] + p[7] * q[7] + p[8] * q[8] < 0 ? -k : k; let n = 0;
    for (let i = 5; i < 9; i++) { o[i] = p[i] * (1 - k) + q[i] * s; n += o[i] * o[i]; } n = Math.sqrt(n) || 1; for (let i = 5; i < 9; i++) o[i] /= n;
    o[1] = q[1];
    return o;
  }
  function blend(a, b, k) {
    const all = (p, q) => { if (p === q) return p; const o = new Map(); for (const [id, v] of p) if (q.has(id)) o.set(id, mix(v, q.get(id), k)); for (const [id, v] of q) if (!p.has(id)) o.set(id, v); return o; };
    const people = new Map();
    for (const [id, p] of a.men) { const q = b.men.get(id); if (!q) continue; people.set(id, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 5 ? q : [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, arc(p[3], q[3], k), q[4], q[5], q[6]]); }
    for (const [id, q] of b.men) if (!people.has(id)) people.set(id, q);
    const crane = a.crane && b.crane && a.crane[0] === b.crane[0] ? b.crane.slice(0, 4).concat([arc(a.crane[4], b.crane[4], k), a.crane[5] + (b.crane[5] - a.crane[5]) * k]) : b.crane;
    return Object.assign({}, b, { t: a.t + (b.t - a.t) * k, blocks: all(a.blocks, b.blocks), shots: all(a.shots, b.shots), men: people, crane });
  }
  function at(t) {
    if (!snaps.length) return null;
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].t <= t) return snaps[i + 1] ? blend(snaps[i], snaps[i + 1], clamp((t - snaps[i].t) / Math.max(.001, snaps[i + 1].t - snaps[i].t), 0, 1)) : snaps[i];
    return snaps[0];
  }
  function hostFrame(W) {   // the last step, carried forward by the part of a step that hasn't run yet
    const s = W.sim, a = W.acc, go = (k, v) => { k[2] += v.x * a; k[3] += v.y * a; k[4] += v.z * a; return k; }, people = new Map(), C = W.crane;
    for (const [id, m] of s.men) { const p = s.feet(m), v = m.body.linvel(); people.set(id, [p[0] + v.x * a, p[1] + v.y * a, p[2] + v.z * a, m.yaw, X.flags(W, m), m.spd, m.vy]); }
    return Object.assign({ t: s.t + a, blocks: mapOf([...s.blocks.values()].map(k => go(s.xf(k), k.body.linvel()))), shots: mapOf(s.shotList().map(k => go(k, { x: k[9], y: k[10], z: k[11] }))), men: people, crane: C ? [C.id, C.shots, C.cool, C.prop, C.yaw, C.pitch] : null, mods: W.mods, clock: W.clock }, slow(X.slow(W), s.plots));
  }

  // ---------- you, ahead of the host ----------
  // Chaos Jenga's Climber, walking in a small world of the same lots with the houses as the last snapshot had them. Lots
  // that move are put where they will be at each step it replays, and legs() is the host's.
  const Walker = J.Climber && class extends J.Climber {
    constructor(R, map, id, Lay) { super(R, 'jclassic', id); this.sim.free(); this.sim = new N.Sim(R, map, Lay, { blocks: [] }); this.mods = [1, 1, 0, 0]; this.kit = {}; }
    snapshot(f, ack) {
      const sim = this.sim, h = f.hi[this.id] || [];
      if (this.recs !== f.lots) {
        this.recs = f.lots; sim.t = f.t;
        f.lots.forEach((r, i) => { const q = sim.plots[i]; if (!q || q.st >= 3) return; const k = JSON.stringify(N.packPlots([r])); if (q.was === k) return; q.was = k; const { P, body, cols, pose, shaped, hill, fits, fitted } = q; Object.assign(q, r, { P, body, cols, pose, shaped, hill, fits, fitted }); q.st = Math.min(q.st, 2); if (k !== '[]') q.body.setBodyType(sim.R.RigidBodyType.KinematicPositionBased, false); });
      }
      this.kit = { it: h[0] || '', mo: h[2] || '', on_: h[3] | 0 };
      const w = f.mods; if ([0, 1, 2, 3].some(k => (+w[k] || 0) !== (+this.mods[k] || 0))) { this.mods = w.slice(); sim.tune(+w[0] || 1, +w[1] || 1, +w[2] || 0, +w[3] || 0); }
      this.duel = !!(h[3] & ON.DUEL);
      super.snapshot(f, ack, false);
    }
    load(p) {
      super.load(p); const sim = this.sim, m = this.m; if (!m) return;
      sim.t = this.at.t; sim.movePlots(sim.t, true); sim.morph(m, this.kit.mo); Object.assign(m, { it: this.kit.it, on_: this.kit.on_, duel: this.duel, vy: this.at.me[6], isle: !!(this.at.me[4] & F.ISLE) });
      const q = sim.feet(m); m.at = m.isle ? -1 : sim.plotUnder(q); sim.probe(m, q[0], q[1], q[2], .22);
    }
    step(i) { const sim = this.sim; sim.t += N.DT; i.act = i.fire; this.m.in = i; sim.walk(this.m); sim.movePlots(sim.t); sim.world.step(); }
  };

  // ---------- setting up and clearing ----------
  const KINDS = N.KIND.length, hex = v => '#' + v.toString(16).padStart(6, '0');
  function open(map) {
    close();
    if (!document.getElementById('hood-css')) { const st = document.createElement('style'); st.id = 'hood-css'; st.textContent = style; document.head.appendChild(st); }
    key = map; V.use(map); root = new T.Group(); root.name = 'Worst Neighbours Ever'; E.scene.add(root);
    reset();
  }
  const lotName = i => { const P = L && L.plots[i]; if (!P) return 'a lot'; if (L.gm === 'share') return i ? 'the right-hand lot' : 'the left-hand lot'; if (L.kind !== 'lots') return 'the whole place'; const o = L.own[i], p = o && G.st && G.st.pl[o]; return p ? p.nm + '’s lot' : 'an empty lot'; };
  function furnish(s) {
    if (!L || fx) return;
    const look = N.LOOK[key];
    if (L.kind === 'tiles') {
      const b = new LM.Art.Batch('stone', false), box = new T.BoxGeometry(), m = new T.Matrix4(), w = S.tile * 2, put = (a, h, d, x, y, z, c) => b.add(box, m.makeScale(a, h, d).setPosition(x, y, z), c);
      put(w, .5, w, 0, .75, 0, 0xffffff); put(w - .24, 1.5, w - .24, 0, -.25, 0, 0x7a7488); put(w - .5, .5, w - .5, 0, -1.2, 0, 0x4c4858); for (const k of [-1, 1]) { put(w - .1, .02, .1, 0, 1.005, k * (S.tile - .1), 0xb9b2bd); put(.1, .02, w - .1, k * (S.tile - .1), 1.005, 0, 0xb9b2bd); put(w + .01, .08, .03, 0, .52, k * S.tile, 0x35313f); put(.03, .08, w + .01, k * S.tile, .52, 0, 0x35313f); } put(.5, .012, .05, -.3, 1.006, .2, 0x8a8593); put(.05, .012, .4, .4, 1.006, -.4, 0x8a8593);
      box.dispose(); const mat = E.ink(new T.MeshLambertMaterial({ vertexColors: true, map: E.surfaceTexture('stone') })); V.geo(mat);
      tiles = new T.InstancedMesh(V.geo(b.geometry()), mat, L.plots.length); tiles.frustumCulled = false; tiles.castShadow = tiles.receiveShadow = true; for (let i = 0; i < L.plots.length; i++) { tiles.setMatrixAt(i, _m.makeScale(0, 0, 0)); tiles.setColorAt(i, _c.set(0xffffff)); } root.add(tiles);
    } else for (const P of L.plots) {
      const o = L.own[P.i], pl = o && s.pl[o], v = new V.Lot(P, look, P.homes.length && L.gm !== 'share' ? pl ? pl.nm + '’s' : 'For sale' : '', pl ? hex(G.colorOf((pl.cl | 0) % 10)) : '#c9ccd6');
      root.add(v.g); lots.push(v);
    }
    // houses: one instanced mesh per kind of block, whole and half, coloured per house
    const wood = E.ink(V.geo(new T.MeshLambertMaterial({ vertexColors: true, map: E.surfaceTexture('wood') })));
    const many = n => Math.max(8, base.filter(k => N.kind(k[1]) === n).length + 24);
    for (let k = 0; k < KINDS * 2; k++) {
      const st = (k % KINDS) << 2 | (k >= KINDS ? N.HALF : 0), cap = many(k % KINDS) * (k >= KINDS ? 2 : 1);
      inst.push(crowd(V.timber(k % KINDS, N.ext(st)), wood, cap));
    }
    for (const kind of [0, 1]) inst.push(crowd(V.timber(kind, N.ext(kind << 2), true), wood, 80));
    const glow = (c, o) => { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false }); V.geo(m); return m; }, ringGeo = V.geo(new T.RingGeometry(.86, 1, 44)), diskGeo = V.geo(new T.CircleGeometry(.86, 36));
    fx = { rings: [], marks: [], poles: [], flames: [], extras: {} };
    const put = (k, o) => { fx[k] = o; o.visible = false; root.add(o); return o; };
    if (L.kind === 'lots' && L.gm !== 'hill') { put('crane', V.crane(L)); fx.crane.visible = true; }
    put('drone', V.model('drone')); put('guard', V.model('drone')); put('crown', V.model('crown')); put('speaker', V.model('speaker')); put('nuke', V.model('nuke')); put('sat', V.model('satellite')); put('sea', V.sea()); if (L.kind === 'disc') { put('bar', V.model('sweeper')); fx.bar.visible = true; }
    fx.drone.position.set(0, 12, 0); fx.guard.position.set(0, 14, 0);
    const twister = put('twister', new T.Group()), mist = new T.MeshLambertMaterial({ color: N.LOOK[key].mist || 0x8d8a9e, transparent: true, opacity: .45, side: T.DoubleSide, depthWrite: false }); V.geo(mist);
    for (let i = 0; i < 6; i++) { const m = new T.Mesh(V.geo(new T.CylinderGeometry(1.3 + i * 1.15, .7 + i * 1.1, 3.4, 16, 1, true)), mist); m.position.y = 1.7 + i * 3.2; twister.add(m); }
    for (let i = 0; i < 7; i++) { const m = V.part(twister, new T.TorusGeometry(1.1 + i * 1.1, .07 + i * .02, 5, 26, 4.4), i % 2 ? 0xf2f0fa : 0x5a566e, Math.cos(i * 2) * .3, .8 + i * 2.7, Math.sin(i * 2) * .3); m.rotation.set(pi / 2 + .12 * Math.sin(i), 0, i * 1.9); }   // bands of wind, off centre so it whirls
    for (let i = 0; i < 12; i++) { const m = V.part(twister, new T.BoxGeometry(.5, .3, .3), [0x8a6a4a, 0x7fbf5a, 0xc9995c][i % 3], 0, 0, 0); m.name = 'debris'; m.userData.a = i * 2.1; m.userData.r = 2 + (i % 4) * 1.4; m.userData.y = 1 + i * 1.3; }
    const line = (n, c) => { const g = V.geo(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); const o = new T.Line(g, V.geo(new T.LineBasicMaterial({ color: c }))); o.frustumCulled = false; return o; };
    put('rope', line(13, 0x8a5a2a)); put('beam', line(2, 0xffb526)); put('beam2', line(2, 0xff3b3b)); put('hook', line(2, 0xfff2d2));
    for (let i = 0; i < 5; i++) { const r = new T.Mesh(ringGeo, glow(0xe04fb5, 0)); r.rotation.x = -pi / 2; r.visible = false; root.add(r); fx.rings.push({ m: r, t: -9 }); }
    for (let i = 0; i < 26; i++) { const o = new T.Group(), a = new T.Mesh(ringGeo, glow(0xff2424, .95)), b = new T.Mesh(diskGeo, glow(0xff2424, .25)); a.rotation.x = b.rotation.x = -pi / 2; b.position.y = -.01; o.add(a, b); o.visible = false; root.add(o); fx.marks.push({ o, a, b, c: null, k: '' }); }
    fx.lines = []; for (let i = 0; i < 10; i++) { const m = new T.Mesh(V.geo(new T.CylinderGeometry(1, 1, 1, 6, 1, true)), glow(0xffffff, .9)); m.visible = false; root.add(m); fx.lines.push(m); }
    fx.npcs = new Map(); put('iris', V.model('iris')); put('wall', new T.Group());
    { const cone = V.geo(new T.ConeGeometry(1, 1, 7)), hot = [glow(0xf04a1c, .8), glow(0xff8a2e, .92), glow(0xffe08a, 1)]; for (let i = 0; i < 120; i++) { const m = new T.Mesh(cone, hot[i % 3]); m.renderOrder = 2 + i % 3; fx.wall.add(m); } }
    fx.blaze = []; for (let i = 0; i < 7; i++) { const o = V.model('fire'); o.visible = false; root.add(o); fx.blaze.push(o); }
    for (let i = 0; i < 5; i++) { const m = new T.Mesh(V.geo(new T.CylinderGeometry(1, 1, 1, 24, 1, true)), glow(0x3ddc84, .3)); m.visible = false; root.add(m); fx.poles.push(m); }
    for (let i = 0; i < 4; i++) { const o = new T.Group(); o.add(V.model('booster')); const f = V.model('flame'); f.name = 'flame'; f.position.y = -1.4; o.add(f); o.visible = false; root.add(o); fx.flames.push(o); }
    fx.rain = new T.InstancedMesh(V.geo(new T.BoxGeometry(.05, .8, .05)), V.geo(new T.MeshBasicMaterial({ color: 0xaaff32 })), 420); fx.rain.frustumCulled = false; fx.rain.visible = false; root.add(fx.rain);
    put('ring', new T.Mesh(V.geo(new T.RingGeometry(.55, .8, 32)), V.geo(new T.MeshBasicMaterial({ color: 0xffda55, side: T.DoubleSide, transparent: true, opacity: .9, depthTest: false })))); fx.ring.renderOrder = 5;
    // the roof terrace for duels
    const D = S.duel, look2 = new T.Group(); V.part(look2, new T.BoxGeometry(D.r * 2, .5, D.r * 2), 0xb9a27c, 0, -.25, 0, 'tile'); V.part(look2, new T.BoxGeometry(D.r * 2 + .3, .35, D.r * 2 + .3), 0x2b3a63, 0, -.6, 0); V.part(look2, new T.CylinderGeometry(3, 1.2, 2.4, 10), 0x565f76, 0, -1.9, 0, 'metal'); V.part(look2, new T.TorusGeometry(2.6, .07, 6, 40), 0xe8473c, 0, .03, 0).rotation.x = pi / 2;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.part(look2, new T.BoxGeometry(.3, .3, .3), 0xffc534, x * (D.r - .1), .15, z * (D.r - .1)); } look2.position.set(D.x, D.y, D.z); put('duel', look2);
  }
  function crowd(g, mat, cap) { const m = new T.InstancedMesh(g, mat, cap); for (let i = 0; i < cap; i++) { m.setMatrixAt(i, _m.makeScale(0, 0, 0)); m.setColorAt(i, _c.set(0xffffff)); } m.castShadow = m.receiveShadow = true; m.count = 0; m.frustumCulled = false; root.add(m); return m; }
  function reset() { if (own) own.free(); own = null; led = false; drawn = null; snaps = []; lastWire = null; lastBlocks = ''; lastLots = null; records = []; decoded = new Map(); offset = null; heard = -1; shown = null; cam = null; said = new Set(); for (const r of rows) r.el.remove(); rows = []; if (dark) dark.className = ''; }
  function dropMan(id) { const v = men.get(id); if (!v) return; root.remove(v.g); E.disposeLabel(v.tag); men.delete(id); }
  function unfurnish() {
    for (const v of lots) { if (v.tag) E.disposeLabel(v.tag); root.remove(v.g); } lots = [];
    if (tiles) { root.remove(tiles); tiles.dispose(); tiles = null; }
    for (const m of inst) { root.remove(m); m.dispose(); } inst = [];
    for (const all of [shots, loot, fly]) { for (const [, g] of all) root.remove(g.o || g); all.clear(); }
    if (fx) { fx.rain.dispose(); for (const k in fx) { const o = fx[k]; if (o && o.isObject3D) root.remove(o); } for (const [, o] of fx.npcs) root.remove(o); for (const m of [...fx.lines, ...fx.blaze]) root.remove(m); for (const b of bolts) root.remove(b.o); bolts = []; for (const o of [...fx.rings.map(r => r.m), ...fx.marks.map(m => m.o), ...fx.poles, ...fx.flames]) root.remove(o); if (fx.chips) { root.remove(fx.chips.mesh); fx.chips.mesh.material.dispose(); } fx = null; }
  }
  let belt=null,selection=0,slotTap=-1;
  function inventory(c){
    const p=c.s.pl[c.id];
    if(!c.inPlay || c.s.ph!=='play' || !p?.pack || p.al!==1 || onCrane(c.s,c.id) || c.G.menu){
      if(belt)belt.hidden=true;
      return;
    }
    if(!belt){
      belt=document.createElement('div');belt.id='hood-inventory';
      belt.style.cssText='position:fixed;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);white-space:nowrap;z-index:5;pointer-events:auto';
      belt.addEventListener('pointerdown',e=>{
        const b=e.target.closest('button');if(!b)return;
        e.preventDefault();e.stopPropagation();slotTap=+b.dataset.slot;
      });
      document.body.appendChild(belt);
    }
    belt.hidden=false;
    const slots=p.pack.slice();slots[p.slot]=holding(c.id);
    const html=slots.map((a,j)=>{
      const item=N.ITEMS[a?.[0]],active=j===p.slot&&item;
      return `<button data-slot="${j}" style="vertical-align:bottom;margin:2px;position:relative;width:clamp(46px,10vw,82px);height:68px;border:3px solid transparent;border-image:var(--cut-${active?'butter':'night'}) 15 fill/15px/4px stretch;background:none;color:var(--${active?'c-ink':'chalk'});font:400 15px/1 var(--f-cond);white-space:normal;overflow-wrap:anywhere;padding:16px 3px 2px"><b style="position:absolute;left:5px;top:1px;font-size:17px;color:${active?'#b53824':'#f3c34f'}">${j+1}</b>${item?esc(item.n):''}<small style="position:absolute;right:5px;top:3px">${item&&a[1]>1?Math.ceil(a[1]):''}</small></button>`;
    }).join('');
    if(belt.last!==html){belt.innerHTML=html;belt.last=html;}
  }
  function close() {
    if(belt)belt.remove();belt=null;slotTap=-1;selection=0;
    if (voteEl) { voteEl.remove(); voteEl = null; voteKey = ''; }
    if (feed) { feed.remove(); feed = null; } if (dark) { dark.remove(); dark = null; } rows = [];
    if (!root) return;
    for (const id of [...men.keys()]) dropMan(id);
    unfurnish();
    E.scene.remove(root);
    V.free();
    root = null; key = ''; L = null; baseFor = ''; base = []; reset(); round = -1;
  }

  // ---------- splinters and puffs ----------
  const NCH = 160, _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), _c2 = new T.Color(0x6a2a1a);
  function burst(p, colors, n, speed, size) {
    if (!fx) return;
    if (!fx.chips) { const mesh = new T.InstancedMesh(V.geo(new T.BoxGeometry(1, .3, .35)), new T.MeshLambertMaterial({ color: 0xffffff }), NCH); mesh.frustumCulled = false; for (let i = 0; i < NCH; i++) { mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); mesh.setColorAt(i, _c.set(0xffffff)); } root.add(mesh); fx.chips = { mesh, i: 0, live: Array(NCH).fill(null) }; }
    if (E.mobile || G.reduce) n = Math.ceil(n / 2);
    const ch = fx.chips;
    for (let k = 0; k < n; k++) { const i = ch.i; ch.i = (i + 1) % NCH; const r = () => (Math.random() - .5) * 2; ch.live[i] = { x: p[0] + r() * .6, y: p[1] + r() * .4, z: p[2] + r() * .6, vx: r() * speed, vy: Math.random() * speed, vz: r() * speed, r: r() * 3, s: size * (.5 + Math.random()), t: 0 }; ch.mesh.setColorAt(i, _c.set(colors[k % colors.length])); }
    ch.mesh.instanceColor.needsUpdate = true;
  }
  function drawChips(dt, g) {
    if (!fx || !fx.chips) return;
    const ch = fx.chips; let any = false;
    ch.live.forEach((c, i) => { if (!c) return; any = true; c.t += dt; if (c.t > 1.5) { ch.live[i] = null; ch.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; } c.vy -= g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += dt * 7; const sc = c.s * Math.min(1, (1.5 - c.t) * 2); ch.mesh.setMatrixAt(i, _m.compose(_v.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.r, c.r * .6, c.r * 1.3)), _s.set(sc, sc, sc))); });
    if (any) ch.mesh.instanceMatrix.needsUpdate = true;
  }
  function wave(p, color, size) { if (!fx) return; const r = fx.rings.reduce((a, b) => a.t < b.t ? a : b); r.t = performance.now() / 1000; r.p = p; r.size = size; r.m.material.color.setHex(color); }

  // ---------- sounds ----------
  const SOUND = { wood: [['impact_wood', 1], ['thud', .8]], crack: [['wn_split', .92]], break: [['wn_fall', 1]], launch: [['wn_crane', 1]], bonk: [['impact_flesh', .8], ['shove', 1]], metal: [['impact_metal', 1], ['gate', .45]], quack: [['bounce', 1]], rumble: [['blast', .6], ['gate', .6]],
    swing: [['wn_bat', 1]], zap: [['wn_zap', 1]], boom: [['boom', 1], ['bb_blast', .8]], blast: [['mm_blast', 1], ['boom', 1]], thump: [['bb_thud', 1], ['thud', .9]], wind: [['bb_steam', .9], ['smoke', .6]], creak: [['gate', .8], ['trap_crush', .3]], blow: [['bb_steam', .45]], pick: [['pick', .9]],
    boing: [['wn_boing', 1]], splash: [['wn_splash', .9]], freeze: [['wn_freeze', 1]], sizzle: [['wn_sizzle', 1]], tick: [['wn_tick', .9]], beep: [['wn_tick', 1]], siren: [['wn_siren', 1]], throw: [['swing', 1]], eat: [['wn_eat', 1]], shield: [['wn_shield', 1]], slip: [['wn_slip', 1]], grow: [['wn_grow', 1]], shrink: [['wn_shrink', 1]], swap: [['wn_swap', 1]], spawn: [['wn_grow', .7]], reel: [['wn_reel', 1]], cough: [['wn_cough', .8]], good: [['wn_good', .9]], bad: [['wn_shrink', 1]], rocket: [['wn_rocket', 1]], grind: [['wn_grind', 1]],
    flash: [['wn_tick', 1], ['wn_zap', .4]], shot: [['bb_blast', .8], ['shoot', 1]], thunder: [['boom', .9], ['wn_zap', 1]] };
  function playCues(list) {
    if (!Array.isArray(list)) return;
    const top = list.reduce((m, s) => Math.max(m, s[0] | 0), 0);
    if (heard < 0 || top < heard - 200) { heard = top; return; }
    const wood = [0xe0b273, 0xcf9a58, 0xa8743a];
    for (const [n, k, x, y, z, v] of list) {
      if (!(n > heard) || ![x, y, z, v].every(Number.isFinite)) continue;
      const p = [x, y, z];
      if (k === 99) { burst(p, wood, 18, 5.5, .45); shake(p, .4); continue; }
      if (k === 98) { burst(p, [0xffc534, 0xff7a2e, 0x2b2e3a], 26, 9, .4); E.fx('poof', [x, y + .5, z]); wave([x, y + .1, z], 0xffa040, 5.5); shake(p, 1); continue; }
      if (k === 96) { burst(p, [0xffe14a, 0xff5a26, 0x2b2e3a, 0xfff2d2], 60, 17, .7); for (let i = 0; i < 6; i++) E.fx('poof', [x + Math.cos(i) * 2, y + .5 + i % 3, z + Math.sin(i) * 2]); wave([x, y + .2, z], 0xffe14a, 17); wave([x, y + .3, z], 0xff5a26, 11); if (G) G.shake = Math.max(G.shake || 0, .9); continue; }
      if (k === 95) { const o = V.model('bolt'); o.position.set(x, y, z); o.rotation.y = n * 2.1; root.add(o); bolts.push({ o, t: performance.now() / 1000 }); burst(p, [0xfff6b0, 0xffe63c, 0xffffff], 16, 8, .24); wave([x, y + .1, z], 0xffe63c, 4); shake(p, .8); continue; }
      if (k === 97) { E.fx('poof', [x, y + .8, z]); burst([x, y + .8, z], [0xfff2d2, 0xffcf3f], 8, 4, .22); continue; }
      const name = N.CUES[k]; if (!name || !SOUND[name]) continue;
      for (const [cue, vol] of SOUND[name]) LM.sfx.at(cue, x, y, z, vol * v, 'h' + name);
      if (name === 'crack') burst(p, wood, 6, 3.5, .3);
      else if (name === 'thump') wave([x, y + .1, z], 0xe04fb5, 9);
      else if (name === 'splash') burst(p, shown && shown.sea && shown.sea[0] === 'acid' ? [0x8f8a2a, 0xe6dc7a] : [0xffffff, 0xbfe9ff], 9, 4, .2);
      else if (name === 'sizzle') burst(p, [0xff8a2e, 0xffd84a, 0x2b2e3a], 9, 5, .22);
      else if (name === 'freeze') { burst(p, [0xffffff, 0x8fe3ff], 26, 7, .3); wave([x, y + .15, z], 0x8fe3ff, 6); }
      else if (name === 'zap') burst([x, y, z], [0xffe63c, 0xffffff], 10, 5, .16);
      else if (name === 'flash') { burst(p, [0xffffff, 0xfff6b0], 8, 6, .16); wave([x, y, z], 0xffffff, 7); }
      else if (name === 'good') burst([x, y + 1, z], [0x57e7a0, 0xffd84a], 10, 4, .2);
      else if (name === 'swap') { burst([x, y + 1, z], [0xb05cff, 0xf0dcff], 12, 4, .24); }
      else if (name === 'boing') wave([x, y + .1, z], 0xff7ad1, 1.8);
      else if ((name === 'metal' || name === 'wood') && v > .6) { E.fx('poof', p); shake(p, .4 * v); }
      else if (name === 'rumble' || name === 'grind') { G.shake = Math.max(G.shake || 0, .35 * v); burst(p, [0x8a6a4a, 0x8f7f6a], 12, 5, .5); }
    }
    heard = Math.max(heard, top);
  }
  function shake(p, k) { const d = E.camera.position.distanceTo(_v.set(p[0], p[1], p[2])); if (d < 24) G.shake = Math.max(G.shake || 0, k * (1 - d / 24)); }

  // ---------- banners ----------
  // Every event gets a row in its own colour the moment it is announced. New ones go on top and push the rest down
  // smaller, so four at once still read. Dark lettering on bright colours, light on dark ones.
  function lettering(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(v => (parseInt(v,16)/255) ** 2.2);
    return .2126*r + .7152*g + .0722*b > .18 ? '#141923' : '#fff';
  }
  const about = (d, id) => d[3] && (d[3].a === id || d[3].b === id || L && L.kind === 'lots' && L.gm !== 'share' && d[3].p !== undefined && L.own[d[3].p] === id && N.EVENTS[d[0]].s === 'lot');
  function banners(f, c) {
    const now = performance.now();
    for (const d of f.ev) {
      const id = d[0] + '@' + d[1]; if (said.has(id)) continue; said.add(id);
      const D = N.EVENTS[d[0]], me = about(d, c.id); if (D.quiet || f.t - d[1] > 3) continue;
      if (!feed) { feed = document.createElement('div'); feed.id = 'hood-feed'; feed.setAttribute('role', 'status'); feed.setAttribute('aria-live', 'polite'); document.body.appendChild(feed); }
      const el = document.createElement('div'); el.className = 'hood-row' + (me ? ' me' : ''); el.style.background = D.c; el.style.color = lettering(D.c);
      const b = document.createElement('b'), s = document.createElement('span'); b.textContent = D.n; s.textContent = line(d, c); el.appendChild(b); el.appendChild(s);
      for (const r of rows) r.el.classList.add('old'); if (feed.insertBefore) feed.insertBefore(el, rows.length ? rows[0].el : null); rows.unshift({ el, till: now + (me ? 4600 : 3700) }); while (rows.length > 4) rows.pop().el.remove();
      const accent={siege:'gate',auction:'sh_chips',fraud:'trap_crush',tide:'wn_splash',salvo:'wn_tick',hoa:'wn_zap',twister:'bb_steam',scorch:'wn_sizzle',icicles:'wn_freeze'}[d[0]];
      if(accent)LM.sfx.play(accent,.38);
      LM.sfx.play(D.snd === 'siren' ? 'wn_siren' : me ? 'wn_you' : D.snd === 'good' ? 'wn_good' : 'wn_notice', me ? .8 : D.snd === 'siren' ? .55 : .5);
    }
    for (const r of [...rows]) { if (now > r.till) r.el.classList.add('gone'); if (now > r.till + 320) { r.el.remove(); rows.splice(rows.indexOf(r), 1); } }
  }
  // An event's second line, with the names filled in.
  const thing = k => { const D = N.ITEMS[k]; if (!D) return 'something'; const n = D.n[0] === 'H' && D.n[1] === 'O' ? D.n : D.n.toLowerCase(); return /s$/.test(n) || k === 'shield' ? n : (/^([aeiou]|HOA)/.test(n) ? 'an ' : 'a ') + n; };
  function line(d, c) {
    const D = N.EVENTS[d[0]], o = d[3] || {}, cap = v => v[0].toUpperCase() + v.slice(1), say = (D.say || '').replace('{a}', c.name(o.a) || 'Somebody').replace('{b}', c.name(o.b) || 'somebody').replace('{p}', lotName(o.p)).replace('{i}', thing(o.i)).replace('{m}', { giant: 'a giant', wide: 'extremely wide', mini: 'pocket sized', ape: 'a silverback gorilla', hare: 'the Easter Bunny', vamp: 'a creature of the night' }[o.m] || 'different').replace('{r}', N.RULES[o.r] || '');
    return say ? cap(say) : '';
  }

  // ---------- one drawn frame ----------
  function frame(c) {
    G = c.G; const s = c.s;
    if (!s || s.mode !== 'hood' || !N.WORLDS[s.map]) { if (root) close(); X.dispose(); return; }
    X.prepare();
    if (key !== s.map) open(s.map);
    G.colorOf = c.color; G.me0 = c.id; poll(c);
    if(belt)belt.hidden=true;
    if (!c.inPlay || !s.hl) {   // the lobby shows a quiet street of six lots
      if (L === null || baseFor !== 'idle') { unfurnish(); reset(); baseFor = 'idle'; L = N.layout('quiet', 4, 3); base = N.baseBlocks(L); }
      if (!fx) furnish(s);
      shown = { t: 0, blocks: mapOf(base), shots: new Map(), men: new Map(), lots: L.plots.map(p => N.fresh(p.i)), sea: null, bar: null, ev: [], hi: {}, loot: [], fly: [], clock: 0, mods: [1, 1], crane: null };
      round = -1; draw(c, shown); G.machines = []; return;
    }
    const street = [s.rd, s.hl.gm, s.hl.n, s.hl.seed,s.hl.own.join('|')].join(); if (round !== street || baseFor === 'idle') { round = street; unfurnish(); baseFor = ''; reset(); prop = 0; }
    layout(s); if (!L) return;
    if (!fx) furnish(s);
    const now = performance.now() / 1000, W = c.host ? X.pump(c.hs, c.dt) : null;
    if (W && (!W.L || W.L.gm !== L.gm || W.L.seed !== L.seed || W.L.plots.length !== L.plots.length)) return;   // the host is already on the next street
    if (Array.isArray(s.hw) && s.hw !== lastWire) {
      lastWire = s.hw;
      const f = decode(s), prev = snaps[snaps.length - 1];
      if (prev && f.t < prev.t - 1) { snaps = []; offset = null; }
      if (!prev || f.t > prev.t || !snaps.length) snaps.push(f);
      while (snaps.length > 30) snaps.shift();
      const o = f.t - now;
      if (prev && f.t > prev.t) delay += (clamp((f.t - prev.t) * 1.3 + .025, .045, .28) - delay) * .1;
      offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06);
      playCues(s.hw[5]);
      if (!W && c.id && N.engine.R && Walker) { if (!own) own = new Walker(N.engine.R, key, c.id, N.layoutOf(s.hl)); own.snapshot(f, s.hw[6] && s.hw[6][c.id]); }
    }
    if (W && W.sounds.length) playCues(W.sounds.map(x => x.cue));
    shown = W && W.sim ? hostFrame(W) : lead(at(now + (offset || 0) - delay), c, now);
    G.machines = [];
    if (!shown) return;
    inventory(c);
    if (s.ph !== 'pre') banners(shown, c);
    draw(c, shown); drawChips(c.dt, N.WORLDS[key].g * (shown.mods[0] || 1));
  }
  function lead(f, c, now) {
    if (!f || !own) return f;
    const p = own.now(now), old = f.men.get(c.id), g = own.glide;
    const to = p && p.man ? p.man : old && old.slice(); if (!to) { led = false; drawn = null; return f; }
    if (drawn && led !== !!p) { g.clear(); g.add({ x: drawn[0], y: drawn[1], z: drawn[2] }, { x: to[0], y: to[1], z: to[2] }); }
    led = !!p; g.fade(c.dt); to[0] += g.x; to[1] += g.y; to[2] += g.z; drawn = to;
    if (old && p) to[4] = (to[4] & F.AIR) | (old[4] & ~F.AIR);
    return Object.assign({}, f, { men: new Map(f.men).set(c.id, to) });
  }
  function draw(c, f) {
    const look = N.LOOK[key], t = performance.now() / 1000, g0 = N.WORLDS[key].g, P = L.plots;
    const health = c.s.pl[c.id]?.hp;
    if (health !== undefined && health < fx.health && c.s.ph === 'play') { G.shake = Math.max(G.shake || 0, clamp((fx.health - health) / 40, .12, .5)); if (fx.health - health > 4) LM.sfx.play('impact_flesh', .5); }
    fx.health = health;
    const poses = f.poses = f.lots.map((q, i) => N.poseAt(P[i], q, f.t, g0));
    // what is coming to which lot, and in what colour
    const warn = {}, quake = f.ev.some(d => d[0] === 'quake' && f.t > d[1] + 1.2);
    for (const d of f.ev) {
      const D = N.EVENTS[d[0]], o = d[3] || {}, soon = f.t < d[1] + D.warn;
      if (o.p !== undefined && (D.s === 'lot' && soon || d[0] === 'king' || d[0] === 'repo')) warn[o.p] = D.c;
      if (d[0] === 'surge' && f.t - d[1] > 1 && (f.t - d[1]) % 3 > 2) for (const q of f.lots) warn[q.i] = '#27ffff';
      if (o.s) for (const i of o.s) warn[i] = D.c;
    }
    if (tiles) {
      f.lots.forEach((q, i) => { const o = poses[i], p = N.fromPlot(o, 0, -S.slab / 2, 0), s = q.st < 3 && p[1] > -60 ? 1 : 0, w = q.st === 1; _m.compose(_v.set(p[0] + (w ? Math.sin(t * 50 + i) * .04 : 0), p[1] - (w ? .06 : 0), p[2]), _q.set(o.q[0], o.q[1], o.q[2], o.q[3]), _s.set(s, s, s)); tiles.setMatrixAt(i, _m); tiles.setColorAt(i, _c.set(w || q.st === 2 ? 0xff6a4a : warn[i] ? 0x8ffcff : q.sf === 'worn' ? 0xc98f5e : (i + Math.floor(P[i].y ? 1 : 0)) % 2 ? look.grass[0] : look.path)); });
      tiles.instanceMatrix.needsUpdate = tiles.instanceColor.needsUpdate = true;
    }
    lots.forEach((v, i) => { const q = f.lots[i]; if (!q) return; v.draw(poses[i], q, q.st === 1 ? '#ff3b3b' : q.st ? '' : warn[i] || '', t, q.st === 1 || quake); });
    // houses
    const decks = []; for (const m of inst) m.count = 0;
    for (const [, k] of f.blocks) {
      const kd = k[1] >> 2 & 7, half = k[1] & N.HALF ? 1 : 0, windows = !half && kd < 2 && base[k[0]] && Math.abs(base[k[0]][3] - P[k[1] >> 5 & 15].y - S.LH * 1.5) < .01 && L.plots[k[1] >> 5 & 15].style !== 2, m = inst[windows ? 2 * KINDS + kd : kd + half * KINDS]; if (!m || m.count >= m.instanceMatrix.count) continue;
      const pl = k[1] >> 5 & 15, o = L.own[pl], who = o && c.s.pl[o];
      const wall = kd === 6 ? 0xd9a45a : who ? pastel(c.color((who.cl | 0) % 10), .42) : [0xf2d8a8, 0xd9e6f2, 0xf0c9c0, 0xdde8c8][pl % 4];
      let col = kd === 4 ? look.roofs[pl % look.roofs.length] : kd === 5 ? look.chimney : wall;
      if (k[1] & 1) col = _c.setHex(col).lerp(_c2, .45).getHex();
      let x = k[2], y = k[3], z = k[4]; if (kd === 4 && y < P[pl].y + 1.2 && poses[pl]) decks.push(k);
      if (k[1] & 1 && !half) x += Math.sin(t * 41 + k[0]) * .01;
      if (f.lots[pl] && (f.lots[pl].st === 1 || quake || warn[pl] && f.ev.some(d => d[0] === 'demolish' && d[3].p === pl))) { x += Math.sin(t * 53 + k[0]) * .04; z += Math.cos(t * 49 + k[0]) * .04; }
      _m.compose(_v.set(x, y, z), _q.set(k[5], k[6], k[7], k[8]), _s.set(1, 1, 1)); m.setMatrixAt(m.count, _m); m.setColorAt(m.count, _c.setHex(col)); m.count++;
    }
    for (const m of inst) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // planting under a plank or a fallen roof goes
    if (decks.length || fx.decked) { fx.decked = decks.length; for (const v of lots) for (const y of v.yard) if (y.show) { const a = v.g.position.x + y.x, b = v.g.position.z + y.z; y.o.visible = !decks.some(k => { const e = N.ext(k[1]), turned = Math.abs(k[6]) > .5; return Math.abs(k[2] - a) < (turned ? e[2] : e[0]) + .4 && Math.abs(k[4] - b) < (turned ? e[0] : e[2]) + .4; }); } }
    // props
    for (const [id, k] of f.shots) {
      let g = shots.get(id);
      if (g && g.userData.type !== k[1]) { root.remove(g); shots.delete(id); g = null; }
      if (!g) { g = V.prop(k[1]); g.userData.type = k[1]; root.add(g); shots.set(id, g); }
      g.position.set(k[2], k[3], k[4]); g.quaternion.set(k[5], k[6], k[7], k[8]);
    }
    for (const [id, g] of shots) if (!f.shots.has(id)) { E.fx('poof', [g.position.x, g.position.y, g.position.z]); root.remove(g); shots.delete(id); }
    lawns(f, poses, t); air(f, g0, t);
    // people, on the street and in the crane
    const people = new Map(f.men), C = f.crane, Cp = L.crane;
    if (C && c.s.pl[C[0]]) people.set(C[0], [Cp.x - 1, Cp.y - 1.3, Cp.z + .6, C[4], 0, 0, 0]);
    for (const [id, m] of people) person(c, f, id, m, t);
    for (const id of [...men.keys()]) if (!people.has(id)) dropMan(id);
    effects(c, f, people, poses, t);
  }
  const pastel = (h, k) => { _c.setHex(h); const r = _c.r, g = _c.g, b = _c.b; return _c.setRGB(r + (1 - r) * k, g + (1 - g) * k, b + (1 - b) * k).getHex(); };
  // Crates on parachutes, gear to pick up, peels and gnomes: placed on their lot, so they turn and tip with it.
  const UPRIGHT = new Set(['shoes', 'boots', 'brolly', 'star0', 'star1', 'jet', 'foam', 'golem', 'totem', 'cola', 'tea', 'phone', 'camera', 'cloud', 'goggles', 'freezer', 'envelope']);
  function lawns(f, poses, t) {
    const live = new Set();
    for (const l of f.loot) {
      const o = poses[l[2]], nm = l[1] === 'button' || l[1] === 'server' || l[1] === 'trade' ? 'arrow' : l[1]; if (!o || !(V.has(nm) || N.ITEMS[l[1]]) || l[7] && l[7] !== G.me0) continue; live.add(l[0]);
      let v = loot.get(l[0]); if (v && v.k !== l[1]) { root.remove(v.o); v = null; }
      if (!v) { const g = new T.Group(), trap = l[1] !== 'star0' && l[1] !== 'star1' && !N.ITEMS[l[1]] && nm !== 'arrow' || l[1] === 'peel' || l[1] === 'gnome' || l[1] === 'mine', m = V.model(nm); m.name = 'it'; g.add(m); if (l[1] === 'crate') { const p = V.model('chute'); p.name = 'chute'; p.position.y = .3; g.add(p); } else if (!trap) { m.scale.setScalar(1.35); m.rotation.x = UPRIGHT.has(l[1]) || nm === 'arrow' ? 0 : .5; } v = { o: g, k: l[1], trap }; root.add(g); loot.set(l[0], v); }
      const q = Object.assign({ pose: o }, f.lots[l[2]]), age = f.t - l[5], fall = l[1] === 'crate' ? Math.max(0, 2.6 - age) : 0, y = (l[6] || N.hillAt(q, l[3], l[4])) + (v.trap ? 0 : (nm === 'arrow' ? 1.9 : .7) + Math.sin(t * 2.4 + l[0]) * .12), p = N.fromPlot(o, l[3], y, l[4]);
      v.o.position.set(p[0] + Math.sin(t * 1.4 + l[0]) * fall * .12, p[1] + fall * 5.2, p[2]); if (v.trap) v.o.quaternion.set(o.q[0], o.q[1], o.q[2], o.q[3]); else v.o.rotation.set(0, t * 1.6 + l[0], 0);
      const ch = v.o.getObjectByName('chute'); if (ch) { ch.visible = age < 3; const k = clamp((3 - age) / .4, .01, 1); ch.scale.set(1, k, 1); }
      if (l[1] === 'portal' || l[1] === 'fire') v.o.traverse(x => { if (x.name === 'swirl') x.rotation.z = t * 2.2 * x.userData.s; else if (x.name === 'lick') x.scale.set(1, .75 + .4 * Math.abs(Math.sin(t * 9 + x.userData.i * 2)), 1); });
      if (l[1] === 'switch') { const s = v.o.getObjectByName('light'), xt = f.lots[l[2]].xt; if (s) s.material.color.setHex(xt && xt[2] ? 0x35d9ff : 0xff5141); }
      if (l[1] === 'gnome') v.o.traverse(x => { if (x.name === 'light') x.visible = Math.sin(t * 6 + l[0]) > -.2; });
    }
    for (const [id, v] of loot) if (!live.has(id)) { root.remove(v.o); loot.delete(id); }
  }
  function air(f, g0, t) {
    const live = new Set(), kind = { rocket: 'shell', snow: 'snow', potion: 'potion', parcel: 'parcel', coco: 'coco', coal: 'coal' };
    for (const k of f.fly) {
      if (f.t < k[8] - .02) continue; live.add(k[0]);
      let o = fly.get(k[0]); if (!o) { o = V.model(kind[k[1]]); o.scale.setScalar(k[1] === 'parcel' ? .7 : k[1] === 'rocket' ? .8 : 1.5); root.add(o); fly.set(k[0], o); }
      const p = N.flyAt(k, f.t, g0), n = N.flyAt(k, f.t + .03, g0); o.position.set(p[0], p[1], p[2]);
      if (k[1] === 'rocket') { o.quaternion.setFromUnitVectors(_v.set(0, -1, 0), _s.set(n[0] - p[0], n[1] - p[1], n[2] - p[2]).normalize()); if (Math.random() < .6) burst(p, [0xffc534, 0xff7a2e, 0xffffff], 1, 1.5, .24); } else o.rotation.set(t * 9, t * 7, 0);
    }
    for (const [id, o] of fly) if (!live.has(id)) { root.remove(o); fly.delete(id); }
  }
  // How each thing is carried. arm: how far the right arm is raised, at: where it sits in the hand, tip: its own tilt
  const HOLD = { bat: { arm: .45, tip: .5 }, gavel: { arm: .45, tip: .5 }, rocket: { arm: 1.5, tip: -1.5, at: [0, -.3, -.02] }, snow: { arm: .7 }, blower: { arm: 1.1, tip: -1.1, s: .8 }, rod: { arm: 1.1, tip: -.8 }, peel: { arm: .6 }, potion: { arm: .7 }, shield: { arm: .8, s: .9 }, food: { arm: 1.15, tip: -1.15 }, brolly: { arm: 1.9, tip: -1.9, at: [0, -.32, 0] },
    blade: { arm: .6, tip: .4 }, dagger: { arm: .5, tip: .1 }, coco: { arm: .7 }, coal: { arm: .7 }, camera: { arm: 1.5, tip: -1.5, at: [0, -.3, 0], s: .9 }, letter: { arm: 1.1, tip: -1 }, phone: { arm: 1.9, tip: -1.9 }, mine: { arm: .5, s: .55 }, foam: { arm: .7, tip: -.6 }, envelope: { arm: 1, tip: -1 }, freezer: { arm: 1.3, tip: -1.3 }, grapple: { arm: 1.35, tip: -1.35 }, cane: { arm: .5, tip: -1.7 },
    long: { arm: 1.45, tip: -1.45, at: [0, -.3, 0] }, staff: { arm: .8, tip: .9 }, golem: { arm: .9, tip: -.9 }, totem: { arm: .7, tip: -.7 }, cloud: { arm: .7, tip: -.7 }, tea: { arm: 1, tip: -1 }, cola: { arm: 1.1, tip: -1.1 }, chili: { arm: 1, tip: -.6 } };
  const WHACK = new Set(['bat', 'gavel', 'snow', 'potion', 'rod', 'peel', 'blade', 'dagger', 'coco', 'coal', 'staff', 'cane']);
  function person(c, f, id, m, t) {
    const pl = c.s.pl[id]; if (!pl) return;
    let v = men.get(id); const Lk = c.look(id);
    if (v && v.key !== Lk.key) { dropMan(id); v = null; }
    if (!v) { v = { g: new T.Group(), key: Lk.key, ch: E.makeChar(Lk.color, Lk.opts), tag: E.label(c.name(id), hex(c.color((pl.cl | 0) % 10))), step: 0, kit: {}, sx: 1, sy: 1, item: null, was: '' }; v.g.add(v.ch, v.tag); root.add(v.g); men.set(id, v); }
    const h = f.hi[id] || [], it = h[0] || '', D = N.MORPHS[h[2]], on = h[3] | 0, air = !!(m[4] & F.AIR), mine = id === c.id, isle = !!(m[4] & F.ISLE);
    const k = 1 - Math.exp(-c.dt * 9), wx = D ? D.s[0] : 1, wy = D ? D.s[1] : 1; v.sx += (wx - v.sx) * k; v.sy += (wy - v.sy) * k;
    v.g.position.set(m[0], m[1], m[2]); v.ch.rotation.y = m[3]; v.ch.scale.set(v.sx, v.sy, h[2] === 'wide' ? 1 + (v.sx - 1) * .45 : v.sx);
    E.animChar(v.ch, m[5], c.dt, 0, false, { air, vy: m[6], pitch: 0 });
    const u = v.ch.userData, hit = !!(m[4] & F.HIT);
    if (hit && !v.wasHit) { v.age = 0; v.side = Math.cos(m[3]) >= 0 ? 1 : -1; }   // plant the feet, throw the arms out, then recover through a crouch
    v.wasHit = hit; v.age = (v.age ?? 1) + c.dt;
    // what they are holding
    if (it !== v.was) {
      if (v.item) { for (const o of v.item) o.parent && o.parent.remove(o); v.item = null; } v.was = it;
      if (it === 'shoes' || it === 'boots') { v.item = ['kneeL', 'kneeR'].map((n, i) => { const o = new T.Group(), s = it === 'boots' ? 1 : .95, w = i ? -1 : 1; for (const y of it === 'boots' ? [[.2, .2, .22, 0xe8ecff, -.3, .02], [.21, .06, .23, 0xb28cff, -.22, .02], [.22, .12, .36, 0x5a5f7c, -.44, -.06], [.225, .05, .12, 0xb28cff, -.4, -.17]] : [[.17, .09, .33, 0x2f7bff, -.41, -.06], [.18, .045, .35, 0xfff2d2, -.46, -.06], [.175, .04, .12, 0xffd93b, -.37, -.03]]) V.part(o, new T.BoxGeometry(y[0] * s, y[1] * s, y[2] * s), y[3], w * 0, y[4], y[5]); if (u[n]) u[n].add(o); return o; }); }
      else if (it === 'jet' || it === 'goggles') { const o = V.model(it); if (it === 'jet') { o.position.set(0, .1, .3); (u.waist || v.ch).add(o); } else { o.position.set(0, .1, -.12); (u.head || u.neck || v.ch).add(o); } v.item = [o]; }
      else if (N.ITEMS[it]) { const o = V.model(it), H = HOLD[it] || {}; o.scale.setScalar(H.s || 1); o.position.set(...(H.at || [0, -.34, -.04])); o.rotation.x = H.tip || 0; if (u.handR) u.handR.add(o); v.item = [o]; }
    }
    if (m[4] & F.SWING && !v.wasSwing) v.swing = 0; v.wasSwing = !!(m[4] & F.SWING); v.swing = (v.swing ?? 9) + c.dt;
    if (it === 'dagger' && v.item) v.item[0].visible = mine || v.swing < .5;
    const H = !isle && HOLD[it] && (it !== 'dagger' || v.swing < .5) && HOLD[it];
    if (H && u.armR) { u.armR.rotation.x = Math.max(H.arm, u.armR.rotation.x * .35 + H.arm * .7); u.armR.rotation.z = .08; if (u.elbR) u.elbR.rotation.x = 0; }
    if (u.armR && v.swing < .34 && (WHACK.has(it) || v.swing < .3)) { const a = v.swing / .34, z = a < .3 ? a / .3 : 1 - (a - .3) / .7; u.armR.rotation.x = a < .3 ? .45 + z * 2.1 : -.2 + z * 2.6; u.waist.rotation.y = (a < .3 ? .5 : -.7) * z; if (u.elbR) u.elbR.rotation.x = .3 * z; }
    if (v.age < .82 && u.waist) { const a = v.age / .82, brace = Math.sin(pi * Math.sqrt(a)), dip = Math.sin(pi * a) ** 2; u.waist.rotation.z = v.side * .38 * brace; u.waist.rotation.x = .44 * brace - .7 * dip; u.armL.rotation.z = -1.3 * brace; u.armR.rotation.z = 1.3 * brace; u.armL.rotation.x = .86 * brace; if (!H) u.armR.rotation.x = .58 * brace; u.neck.rotation.x = -.25 * brace; }
    const top = 1.75 * v.sy; v.tag.position.y = top + .42; v.tag.visible = !mine; v.ch.visible = !(mine && cam && cam.d < .9);
    // what has happened to them
    const extra = (name, show, y, s, make) => { let o = v.kit[name]; if (show && !o) { o = v.kit[name] = make ? make() : V.model(name); v.g.add(o); } if (o) { o.visible = show; if (show) { o.position.set(0, y, 0); if (s) o.scale.setScalar(s); } } return show ? o : null; };
    const up = top + (mine ? .35 : .75), fuse = f.ev.find(d => (d[0] === 'fuse' || d[0] === 'parcel') && d[3].a === id), left = fuse ? Math.max(0, fuse[2] - f.t) : 9, blink = Math.sin(t * (9 + 40 / (1 + left))) > 0;
    const bx = extra('parcel', !!(on & ON.PARCEL), up + .15, .75); if (bx) { bx.rotation.y = m[3]; const l = bx.getObjectByName('light'); if (l) l.visible = blink; bx.scale.setScalar(.75 * (blink && left < 4 ? 1.12 : 1)); }
    const bg = extra('bag', !!(on & ON.RUN), 1.12 * v.sy, 1); if (bg) { bg.position.set(Math.sin(m[3]) * .34, 1.12 * v.sy, Math.cos(m[3]) * .34); bg.rotation.y = m[3]; }
    const cr = extra('crown', !!(m[4] & F.CROWN), top + .28, .9); if (cr) cr.rotation.y = m[3];
    const po = extra('poster', !!(on & ON.BOUNTY), up + .4, 1); if (po) po.rotation.y = t * 1.8;
    const bo = extra('bang', !!(on & ON.FUSE), up + .2, 1.3); if (bo) { bo.scale.setScalar(blink ? 1.6 : 1.15); bo.rotation.y = t * 3; }
    const bu = extra('bubble', !!(on & ON.SHIELD), top * .52, 1, () => { const o = new T.Mesh(V.geo(new T.IcosahedronGeometry(1.15, 2)), V.geo(new T.MeshPhongMaterial({ color: 0xbfe9ff, transparent: true, opacity: .34, shininess: 90, depthWrite: false }))); const w = new T.Mesh(V.geo(new T.IcosahedronGeometry(1.17, 1)), V.geo(new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .4 }))); o.add(w); return o; }); if (bu) { bu.rotation.y = t * .7; bu.scale.set(Math.max(1, v.sx * .85), Math.max(1, v.sy * .95), Math.max(1, v.sx * .85)); }
    // creatures
    const ch = v.ch.userData, limb = ch.head || ch.neck; if (v.mo !== (h[2] || '')) { v.mo = h[2] || ''; if (v.wear) { for (const o of v.wear) o.parent && o.parent.remove(o); v.wear = null; } const W = v.mo === 'hare' ? ['ears'] : v.mo === 'vamp' ? ['cape'] : v.mo === 'ape' ? ['fur'] : []; v.wear = W.map(n => { const o = V.model(n); if (n === 'ears' && limb) { o.position.y = ch.head ? -.02 : .24; limb.add(o); } else { o.position.set(0, n === 'cape' ? .45 : .42, .02); (ch.waist || v.ch).add(o); } return o; }); }
    if (h[2] === 'ghoul' && u.armR && !H) { u.armR.rotation.x = 1.45 + Math.sin(t * 3) * .1; u.armL.rotation.x = 1.4 + Math.cos(t * 2.6) * .1; if (u.waist) u.waist.rotation.z = Math.sin(t * 2.2) * .1; }
    const X_ = N.FX, dot = (p, cols, rate, sp, s) => { if (Math.random() < c.dt * rate) burst([m[0], m[1] + p * v.sy, m[2]], cols, 1, sp, s); };
    if (h[2] === 'ghoul') dot(1.2, [0x7fae3a, 0x4d7a22], 7, 1.2, .22);
    const ic = extra('ice', !!(on & X_.frozen.b), 0, 1); if (ic) ic.scale.set(v.sx, v.sy, v.sx);
    const zz = extra('zed', !!(on & X_.nap.b), up + .1 + Math.sin(t * 2) * .1, 1); if (zz) zz.rotation.y = G.me.yaw;
    if (on & X_.nap.b && u.waist) { u.waist.rotation.x = -.75; if (u.neck) u.neck.rotation.x = -.4; }
    const ml = extra('letter', !!(on & X_.letter.b), up + .55, 1.7); if (ml) ml.rotation.y = t * 2.5;
    const nt = extra('nbang', !!(on & ON.NOTICE), up + .25, 1.5, () => V.model('bang')); if (nt) { nt.rotation.y = t * 3; nt.scale.setScalar(1.3 + .3 * Math.abs(Math.sin(t * 6))); }
    const le = extra('leech', !!(on & X_.leech.b), .12, 1, () => { const o = new T.Mesh(V.geo(new T.RingGeometry(4.35, 4.6, 48)), V.geo(new T.MeshBasicMaterial({ color: 0xe0405e, transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false }))); o.rotation.x = -pi / 2; return o; }); if (le) le.scale.setScalar(1 + Math.sin(t * 5) * .03);
    if (on & (X_.burn.b | X_.chili.b)) dot(.8, [0xff5a1c, 0xffb02e, 0xffe08a], 26, 2.2, .3); if (on & X_.star.b) dot(1, [0xffe14a, 0xffffff, 0xff7ad1, 0x57e7a0], 20, 2, .2); if (on & X_.cola.b) dot(.3, [0xffffff, 0xe8b27a], 9, 1.4, .16); if (on & X_.blind.b) dot(1.9, [0xffffff, 0xfff6b0], 8, .8, .16);
    if (it === 'jet' && m[4] & F.BLOW) { dot(.8, [0xffc534, 0xff7a2e, 0xffffff], 60, 2.4, .26); } else if (it === 'foam' && m[4] & F.BLOW) { const d = J.dir(m[3], 0); for (let i = 0; i < 2; i++) burst([m[0] + d[0] * (1 + i * 1.4), m[1] + 1, m[2] + d[2] * (1 + i * 1.4)], [0xffffff, 0xeaf2ff], 1, 3.5, .42); } else
    if (it === 'cloud' && air && m[6] > 4 && v.lastVy < m[6] - 3) { E.fx('poof', [m[0], m[1], m[2]]); LM.sfx.at('wn_boing', m[0], m[1], m[2], .7, 'cl' + id); } v.lastVy = m[6];
    // through walls, for whoever has the goggles on
    const spy = !mine && !isle && holding(G.me0) && holding(G.me0)[0] === 'goggles'; const se = extra('spy', !!spy, top * .55, 1, () => { const o = new T.Mesh(V.geo(new T.RingGeometry(.5, .62, 4)), V.geo(new T.MeshBasicMaterial({ color: 0x57e7a0, depthTest: false, transparent: true, side: T.DoubleSide }))); o.renderOrder = 9; return o; }); if (se) se.quaternion.copy(E.camera.quaternion);
    if (on & ON.FLU && Math.random() < c.dt * 9) burst([m[0], m[1] + 1.4 * v.sy, m[2]], [0x9adf3a, 0xc8f56a, 0x5f9a22], 1, 1.4, .3);
    if (it === 'blower' && m[4] & F.BLOW && Math.random() < c.dt * 16) { const d = J.dir(m[3], 0); burst([m[0] + d[0] * 1.6, m[1] + 1, m[2] + d[2] * 1.6], [0xc98b2a, 0x9fbf3a, 0xd9a441], 2, 5, .22); }
    if (m[4] & F.ZAP && Math.random() < c.dt * 20) burst([m[0], m[1] + 1, m[2]], [0xffb526, 0xffffff], 2, 4, .15);
    if (it === 'shoes' && m[5] > 7 && !air && Math.random() < c.dt * 14) burst([m[0], m[1] + .1, m[2]], [0xffffff, 0xd8c7a4], 1, 1.5, .2);
    if (!air) { if (v.air > .35) LM.sfx.at('land', m[0], m[1], m[2], h[2] === 'giant' ? 1.4 : .8, 'hl' + id); v.air = 0; v.step += m[5] * c.dt; if (v.step > 2.1 * v.sy) { v.step = 0; LM.sfx.at(N.LOOK[key].step || 'step_grass', m[0], m[1], m[2], mine ? .45 : .75, 'hs' + id); } } else v.air = (v.air || 0) + c.dt;
  }
  // What falls out of the sky, by its number (FALL in antics.js): the size of its circle, its model and its colour.
  const SKY = [{ r: 4.6, m: 'shell' }, { r: 4.2, m: 'snow', c: 0x8fe3ff }, { r: 3.4, m: 'kettle', c: 0xff8a2e }, { r: 4.6, m: 'shell', c: 0xff3fd0, lead: 1 }, { r: 1.7, c: 0xffe63c, lead: 1 }, { r: 6.5, m: 'pod' }, { r: 2.6, m: 'icicle', c: 0x8fe3ff }, { r: 3.6, m: 'meteor', c: 0xff7a2e }, { r: 5.2, m: 'nuke', c: 0xb05cff }, { r: 4, m: 'star0', c: 0xffe14a }];
  // Everything an event puts in the air, on the ground or over the whole screen.
  function effects(c, f, people, poses, t) {
    if (!fx) return;
    const ev = k => f.ev.find(d => d[0] === k), on = d => d && f.t >= d[1] + N.EVENTS[d[0]].warn, now = performance.now() / 1000, set = (l, a, b) => { const p = l.geometry.attributes.position; p.setXYZ(0, ...a); p.setXYZ(1, ...b); p.needsUpdate = true; l.visible = true; }, lotAt = (i, x, y, z) => poses[i] ? N.fromPlot(poses[i], x || 0, y || 0, z || 0) : [0, 0, 0];
    const siege=ev('siege');
    if(siege && !fx.swarm){
      const swarm=fx.swarm=new T.Group();root.add(swarm);
      const pest=new T.Group();
      V.part(pest,new T.IcosahedronGeometry(.32,1),0x352448,0,0,0);
      for(const side of [-1,1]){
        V.part(pest,new T.ConeGeometry(.11,.27,5),0x9964dc,side*.17,.27,0);
        V.part(pest,new T.SphereGeometry(.08,8,6),0xffea65,side*.13,.04,.26);
        V.part(pest,new T.ConeGeometry(.044,.13,4),0xffffff,side*.09,-.15,.23).rotation.z=pi;
        V.part(pest,new T.DodecahedronGeometry(.17),0x7b42a2,side*.36,0,0).scale.set(1.45,.27,1);
      }
      for(let i=0;i<24;i++)swarm.add(pest.clone());
    }
    if(fx.swarm){
      fx.swarm.visible=!!siege;
      if(siege){
        const targets=[...f.men.values()].filter(m=>!(m[4]&F.ISLE));
        fx.swarm.children.forEach((p,i)=>{
          if(!(p.visible=i<targets.length*2))return;
          const m=targets[i>>1],a=t*2.4+i*pi,r=.8+Math.min(5,Math.max(0,siege[1]+5-f.t))+.6*Math.sin(t*3+i);
          p.position.set(m[0]+Math.sin(a)*r,m[1]+1.45+.45*Math.cos(5*t+i),m[2]+Math.cos(a)*r);
          p.rotation.set(0,a+pi,.26*Math.sin(9*t+i));
        });
      }
    }
    const tw = ev('tornado'); fx.twister.visible = !!tw;   // it grows out at sea first
    if (fx.twister.visible) { const wn = N.EVENTS.tornado.warn, k = clamp((f.t - tw[1] - wn) / (tw[2] - tw[1] - wn), 0, 1), [x, z] = N.twisterAt(tw[3].w, k), sc = clamp(Math.min((f.t - tw[1]) / wn, (1 - k) * 10), .05, 1); fx.twister.position.set(x, -2, z); fx.twister.scale.set(sc, 1, sc); fx.twister.rotation.y = t * 5; for (const m of fx.twister.children) if (m.name === 'debris') { const a = m.userData.a + t * 3; m.position.set(Math.cos(a) * m.userData.r, m.userData.y + Math.sin(t * 2 + a) * .5, Math.sin(a) * m.userData.r); m.rotation.set(a, a * .7, 0); } }
    // circles where something is about to land, with the thing on its way down
    let n = 0; const mark = (x, y, z, r, till, shell, col) => { const m = fx.marks[n++]; if (!m) return; const left = till - f.t; shell = shell || ''; if (m.k !== shell) { if (m.c) m.o.remove(m.c); m.c = shell ? V.model(shell) : null; if (m.c) m.o.add(m.c); m.k = shell; } m.a.material.color.setHex(col || 0xff2424); m.b.material.color.setHex(col || 0xff2424); m.o.visible = true; m.o.position.set(x, y + .12, z); m.a.scale.setScalar(r); m.b.scale.setScalar(r * clamp(1.1 - left / 1.9, .05, 1.1)); m.a.material.opacity = .65 + .35 * Math.sin(t * 20); if (m.c) { m.c.position.set(0, Math.max(0, left) * 19 + .4, 0); m.c.rotation.y = t * (shell === 'pod' ? 2 : 8); m.c.scale.setScalar(shell === 'shell' || shell === 'kettle' || shell === 'snow' ? shell === 'snow' ? 4.5 : 1.6 : shell === 'icicle' ? 1.5 : 1.2); if (shell === 'meteor' && Math.random() < .3) burst([x, y + left * 19 + 1.5, z], [0xff7a2e, 0xffd84a, 0x2b2e3a], 1, 2, .4); } };
    for (const d of f.ev) if (d[3] && Array.isArray(d[3].m)) for (const b of d[3].m) { const K = SKY[b[4] | 0] || SKY[0]; if (K.lead && b[3] - f.t > .75 && people.get(b[5])) { const p = people.get(b[5]); mark(p[0], p[1], p[2], K.r, b[3], K.m, K.c); } else mark(b[0], b[1], b[2], K.r, b[3], K.m, K.c); }
    const st = ev('strike'), nk = ev('nuke'); fx.sat.visible = !!st && !on(st);
    if (fx.sat.visible) { const p = lotAt(st[3].p, st[3].x, 0, st[3].z), left = st[1] + 3.4 - f.t; mark(p[0], p[1], p[2], 5.4, st[1] + 3.4); fx.sat.position.set(p[0] + left * 7, p[1] + left * 26, p[2] - left * 5); fx.sat.rotation.set(t * 2, t * 1.3, .4); if (Math.random() < .7) burst([fx.sat.position.x, fx.sat.position.y, fx.sat.position.z], [0xff7a2e, 0xffd84a, 0x2b2e3a], 2, 3, .9); }
    fx.nuke.visible = !!nk && !on(nk); if (fx.nuke.visible) { const p = lotAt(nk[3].p, 0, 0, 0), left = nk[1] + 14 - f.t, q = poses[nk[3].p].q; fx.nuke.position.set(...p); fx.nuke.quaternion.set(q[0], q[1], q[2], q[3]); const l = fx.nuke.getObjectByName('light'); if (l) l.visible = Math.sin(t * (6 + 50 / (1 + left))) > 0; fx.nuke.scale.setScalar(1 + (left < 3 ? Math.abs(Math.sin(t * 12)) * .06 : 0)); mark(p[0], p[1], p[2], 15.5, nk[1] + 14); }
    for (; n < fx.marks.length; n++) fx.marks[n].o.visible = false;
    // engines under a lot that takes off
    const rk = ev('rocket'); fx.flames.forEach((o, i) => { const go = rk && f.t < rk[2] - 1; o.visible = !!go; if (!go) return; const h = poses[rk[3].p].h - .9, p = lotAt(rk[3].p, i % 2 ? h : -h, -2.6, i > 1 ? h : -h), q = poses[rk[3].p].q; o.position.set(...p); o.quaternion.set(q[0], q[1], q[2], q[3]); const fl = o.getObjectByName('flame'), burn = f.t > rk[1] + 3.6; fl.visible = burn; fl.scale.set(1, .8 + Math.random() * .7, 1); if (burn && Math.random() < .3) E.fx('poof', [p[0], p[1] - 3, p[2]]); });
    // columns of light over lots to get to
    n = 0; const pole = (i, col) => { const m = fx.poles[n++], p = lotAt(i); if (!m) return; m.visible = true; m.material.color.set(col); m.material.opacity = .2 + .08 * Math.sin(t * 5); m.position.set(p[0], p[1] + 11, p[2]); m.scale.set(poses[i].h * .92, 22, poses[i].h * .92); };
    const ch = ev('chairs'), rn = ev('run'), bc = ev('beacon'), tr = ev('treasure'), no = ev('notice'); if (bc) pole(bc[3].p, '#ffd84a'); if (tr && tr[3].a === c.id) pole(tr[3].p, '#ffcf3f'); if (no && no[3].a === c.id && !((f.hi[c.id] || [])[3] & ON.SHIELD)) pole(no[3].p, '#7fd6ff'); if (ch) for (const i of ch[3].s || []) pole(i, '#3ddc84'); if (rn && poses[rn[3].p]) pole(rn[3].p, rn[3].a === c.id ? '#ffb02e' : '#ff9d3b'); for (; n < fx.poles.length; n++) fx.poles[n].visible = false;
    // weather
    const me = people.get(c.id), away = me && me[4] & F.ISLE && !c.G.specId, acid = !away && ev('rain'), blow = !away && ev('snow'), snow = blow || !away && (ev('snowfight') || ev('icicles')), wet = acid || snow, wd = blow && blow[3].wind || [0, 0]; fx.rain.visible = !!wet && !G.reduce || !!acid;
    if (fx.rain.visible) { fx.rain.material.color.setHex(acid ? 0xaaff32 : 0xffffff); const speed = acid ? 19 : 7, k = clamp(f.t - wet[1], .1, 1), hx = L.hx + 5, hz = L.hz + 5, m2 = Math.floor(420 * k); for (let i = 0; i < 420; i++) { const x = ((i * .61803399) % 1 - .5) * 2 * hx + (snow ? Math.sin(t * 1.5 + i) * 1.4 + (wd[0] * t * 1.2 + i) % 12 * (wd[0] ? 1 : 0) : 0), y = 19 - (i * 5.71 + t * speed) % 24, z = ((i * .41157) % 1 - .5) * 2 * hz + (wd[1] ? (wd[1] * t * 1.2 + i) % 12 : 0); _m.makeScale(snow ? 2.6 : 1, i < m2 ? snow ? .16 : 1 : 0, snow ? 2.6 : 1).setPosition(x, y, z); fx.rain.setMatrixAt(i, _m); } fx.rain.instanceMatrix.needsUpdate = true; }
    const sea = V.drawSea(fx.sea, f.sea, f.t), bits = (f.hi[c.id] || [])[3] | 0, night = !away && on(ev('dark')), mode = away ? '' : bits & N.FX.blind.b ? 'flash' : bits & N.FX.nap.b ? 'nap' : bits & N.FX.frozen.b ? 'ice' : night ? 'dark' : on(blow) ? 'snow' : me && f.sea && f.sea[0] === 'lava' && me[1] < sea + 1.4 && !(me[4] & F.ISLE) ? 'hot' : '';
    if (mode && !dark) { dark = document.createElement('div'); dark.id = 'hood-dark'; const hud = document.getElementById('hud'); if (hud && hud.parentNode) hud.parentNode.insertBefore(dark, hud); else document.body.appendChild(dark);  } if (dark && dark.className !== mode) dark.className = mode;
    if (fx.bar) { fx.bar.position.set(...lotAt(0)); fx.bar.rotation.y = f.bar ? -N.barAt(f.bar, f.t) : 0; }
    // drones: one for the HOA, one that guards a lot
    fx.beam.visible = fx.beam2.visible = false;
    const fly_ = (o, d, home, who, shot, beam) => {
      o.visible = !!d; if (!d) return; const p = who && people.get(who), to = home || (p ? [p[0] + 3, p[1] + 4.5, p[2] + 3] : [Math.sin(t * .4) * 6, 9, Math.cos(t * .3) * 4]), q = o.position, k = 1 - Math.exp(-c.dt * (p ? 6 : 2.5)); q.set(q.x + (to[0] - q.x) * k, q.y + (to[1] - q.y) * k, q.z + (to[2] - q.z) * k);
      o.rotation.y = p ? Math.atan2(p[0] - q.x, p[2] - q.z) : t * .6; const gun = o.getObjectByName('turret'); if (p) gun.lookAt(p[0], p[1] + 1.2, p[2]); else gun.rotation.set(.5, 0, 0); for (const r of o.children) if (r.name === 'rotor') r.rotation.y = t * 40; const l = o.getObjectByName('light'); if (l) l.visible = Math.sin(t * 9) > 0;
      if (p && (shot || beam)) { const tip = gun.localToWorld(_v.set(0, 0, 1)), a = [tip.x, tip.y, tip.z], b = [p[0], p[1] + 1.1, p[2]]; if (shot) set(fx.beam, a, b); else set(fx.beam2, a, b); }
    };
    const hoa = ev('hoa'), z = hoa && hoa[3].z || []; fly_(fx.drone, hoa, null, z.length && f.t - z[1] < 1.1 ? z[0] : '', z.length && f.t - z[1] < .3);
    const gd = ev('drone'), y = gd && gd[3].z || [], aim = gd && gd[3].m; fly_(fx.guard, gd, gd && lotAt(gd[3].p, 0, 7, 0), aim || (y.length && f.t - y[1] < .7 ? y[0] : ''), y.length && f.t - y[1] < .28, !!aim);
    creatures(c, f, people, poses, t);
    const king = ev('king'); fx.crown.visible = !!king; if (king) { const p = lotAt(king[3].p, 0, 6.2, 0); fx.crown.position.set(p[0], p[1] + Math.sin(t * 2) * .3, p[2]); fx.crown.rotation.y = t * 1.5; fx.crown.scale.setScalar(3); }
    // a sagging rope between the two who fell out, and a fishing line
    const fd = ev('feud'), a = fd && fd[3].l && people.get(fd[3].a), b = fd && people.get(fd[3].b); fx.rope.visible = !!(a && b);
    if (a && b) { const pos = fx.rope.geometry.attributes.position, d = Math.hypot(a[0] - b[0], a[2] - b[2]); for (let i = 0; i <= 12; i++) { const k = i / 12, sag = Math.max(0, 6 - d) * .35 * Math.sin(k * pi); pos.setXYZ(i, a[0] + (b[0] - a[0]) * k, a[1] + 1 + (b[1] - a[1]) * k - sag, a[2] + (b[2] - a[2]) * k); } pos.needsUpdate = true; }
    fx.hook.visible = false; let ln = 0;
    const beam = (a, b, r, col, op) => { const m = fx.lines[ln++]; if (!m) return; _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _v.length(); if (L < .05) { m.visible = false; return; } m.visible = true; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.scale.set(r, L, r); m.quaternion.setFromUnitVectors(_s.set(0, 1, 0), _v.divideScalar(L)); m.material.color.setHex(col); m.material.opacity = op; };
    for (const id in f.hi) {
      const h = f.hi[id], p = h[4] && people.get(id), at = Array.isArray(h[4]), q = at ? h[4] : h[4] && people.get(h[4]); if (!p || !q) continue;
      const a = [p[0] - Math.sin(p[3]) * .6 + Math.cos(p[3]) * .3, p[1] + 1.35, p[2] - Math.cos(p[3]) * .6 - Math.sin(p[3]) * .3], b = at ? q : [q[0], q[1] + 1, q[2]];
      if (h[0] === 'long') beam(a, b, .035, 0xfff2b0, .9); else if (h[0] === 'freezer') beam(a, b, .13, 0x8fe3ff, .7); else if (h[0] === 'staff') beam(a, b, .06, 0xffe63c, .9); else if (h[0] === 'letter') { const k = (t * 2) % 1; beam(a, b, .025, 0xfff2d2, .5); void k; } else if (h[0] === 'grapple' || at) beam(a, b, .035, 0x2b2e3a, 1); else set(fx.hook, [p[0], p[1] + 1.7, p[2]], b);
    }
    for (const d of f.ev) {
      if (d[0] === 'link' && f.t > d[1] + N.EVENTS.link.warn) { const p = people.get(d[3].a), q = people.get(d[3].b); if (p && q) beam([p[0], p[1] + 1, p[2]], [q[0], q[1] + 1, q[2]], .05 + .02 * Math.sin(t * 6), 0x4fe08a, .75); }
      if (d[0] === 'leech') { const p = people.get(d[3].a); if (p) for (const [id, q] of people) if (id !== d[3].a && !(q[4] & F.ISLE) && Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 4.6) beam([p[0], p[1] + 1, p[2]], [q[0], q[1] + 1, q[2]], .05, 0xe0405e, .7); }
      if (d[0] === 'eye' && poses[d[3].p]) { const e = N.fromPlot(poses[d[3].p], 0, 3, 0), z = d[3].z || [], w = people.get(d[3].m), s = z.length && f.t - z[1] < .3 && people.get(z[0]); if (w) beam(e, [w[0], w[1] + 1, w[2]], .025, 0xff5f8f, .8); if (s) beam(e, [s[0], s[1] + 1, s[2]], .16, 0xe04fff, .9); }
    }
    for (; ln < fx.lines.length; ln++) fx.lines[ln].visible = false;
    bolts = bolts.filter(b => { const a = now - b.t; b.o.visible = a < .08 || a > .13; if (a < .32) return true; root.remove(b.o); return false; });
    const ns = ev('noisy'), m = on(ns) && people.get(ns[3].a); fx.speaker.visible = !!m; if (m) { fx.speaker.position.set(m[0] + Math.cos(m[3]) * .6, m[1] + 1.3, m[2] - Math.sin(m[3]) * .6); fx.speaker.rotation.y = m[3]; fx.speaker.scale.setScalar(1.15 + Math.max(0, .25 - (f.t - (ns[3].l || 0))) * 1.8); }
    fx.duel.visible = !!ev('duel') || !!(me && me[1] > S.duel.y - 6);
    for (const r of fx.rings) { const k = (now - r.t) / .7; r.m.visible = k >= 0 && k < 1; if (r.m.visible) { r.m.position.set(r.p[0], r.p[1], r.p[2]); r.m.scale.setScalar(.5 + k * r.size); r.m.material.opacity = .8 * (1 - k); } }
    // the crane's aiming mark, for whoever is on it
    const C = f.crane, up = C && C[0] === c.id && c.s.ph === 'play'; fx.ring.visible = !!up;
    if (up) { const at = N.aim(f.blocks.values(), L, c.G.me.yaw, c.G.me.pitch); fx.ring.position.set(at.p[0] + at.n[0] * .05, at.p[1] + at.n[1] * .05, at.p[2] + at.n[2] * .05); fx.ring.quaternion.setFromUnitVectors(_v.set(0, 0, 1), _s.set(...at.n)); fx.ring.scale.setScalar(1.3); fx.ring.material.color.setHex(C[2] > 0 || !C[1] ? 0xff6152 : at.id < 0 ? 0xc9ccd6 : 0xffda55); }
  }

  // Those who are not players: the skeleton, snowmen, the eye's pupil. And the wall of fire.
  function creatures(c, f, people, poses, t) {
    const live = new Set();
    for (const d of f.ev) {
      const k = d[0], o = d[3] || {}; if (k !== 'skeleton' && k !== 'golem' || !o.n || !poses[o.p] || f.t < d[1] + N.EVENTS[k].warn) continue;
      const id = k + d[1], q = Object.assign({ pose: poses[o.p] }, f.lots[o.p]); live.add(id); let g = fx.npcs.get(id); if (!g) { g = V.model(k === 'golem' ? 'snowman' : 'skeleton'); fx.npcs.set(id, g); root.add(g); const p = N.fromPlot(poses[o.p], o.n[0], 0, o.n[1]); g.position.set(...p); E.fx('poof', p); }
      const p = N.fromPlot(poses[o.p], o.n[0], N.hillAt(q, o.n[0], o.n[1]), o.n[1]), s = 1 - Math.exp(-c.dt * 14), dx = p[0] - g.position.x, dz = p[2] - g.position.z, go = Math.hypot(dx, dz) > .02; g.position.x += dx * s; g.position.y = p[1]; g.position.z += dz * s; g.rotation.y = arc(g.rotation.y, o.n[2], s);
      if (k === 'skeleton') for (const [n, w] of [['armL', 1], ['armR', -1], ['legL', -1], ['legR', 1]]) { const l = g.getObjectByName(n); if (l) l.rotation.x = (n[0] === 'a' ? .9 : 0) + (go ? Math.sin(t * 11) * .7 * w : Math.sin(t * 3) * .1 * w); } else g.scale.setScalar(clamp((f.t - d[1]) / .5, .1, 1));
    }
    for (const [id, g] of fx.npcs) if (!live.has(id)) { E.fx('poof', [g.position.x, g.position.y + .8, g.position.z]); root.remove(g); fx.npcs.delete(id); }
    const ey = f.ev.find(d => d[0] === 'eye'), P = ey && poses[ey[3].p], built = P && f.lots[ey[3].p].xt; fx.iris.visible = !!built;
    if (built) { let to = people.get(ey[3].m); const e = N.fromPlot(P, 0, 3, 0); if (!to) { let bd = 40; for (const [, m] of people) { const D = Math.hypot(m[0] - e[0], m[2] - e[2]); if (D < bd && !(m[4] & F.ISLE)) { bd = D; to = m; } } } _v.set(to ? to[0] - e[0] : 0, to ? to[1] + 1 - e[1] : 0, to ? to[2] - e[2] : 1).normalize(); fx.iris.quaternion.slerp(_q.setFromUnitVectors(_s.set(0, 0, 1), _v), 1 - Math.exp(-c.dt * 8)); _v.set(0, 0, 1.13).applyQuaternion(fx.iris.quaternion); fx.iris.position.set(e[0] + _v.x, e[1] + _v.y, e[2] + _v.z); }
    // a burning house: flames sit on blocks picked by their number, so they stay put
    const hf = f.ev.find(d => d[0] === 'fire' && f.t > d[1] + N.EVENTS.fire.warn), own_ = hf ? [...f.blocks.values()].filter(k => (k[1] >> 5 & 15) === hf[3].p) : [];
    fx.blaze.forEach((o, i) => { const k = own_[Math.floor(own_.length * (i + .5) / fx.blaze.length)]; o.visible = !!k; if (!k) return; o.position.set(k[2], k[3] + .1, k[4]); o.scale.setScalar(1.5 + .4 * (i % 3)); for (const x of o.children) if (x.name === 'lick') x.scale.set(1, .75 + .4 * Math.abs(Math.sin(t * 9 + x.userData.i * 2 + i)), 1); if (Math.random() < c.dt * 2) E.fx('poof', [k[2], k[3] + 2, k[4]]); });
    const bw = f.ev.find(d => d[0] === 'burnwall'), w = bw && bw[3].w; fx.wall.visible = !!w;
    if (w) {   // before it sets off you see where it starts and where the gaps are
      const k = clamp((f.t - bw[1] - N.EVENTS.burnwall.warn) / 12, 0, 1), wait = f.t < bw[1] + N.EVENTS.burnwall.warn, p = w[1] + (w[2] - w[1]) * k, R = (w[0] ? L.hx : L.hz) + 4, all = fx.wall.children, top = Math.max(0, ...poses.map(o => o.y < 30 ? o.y : 0)), low = Math.min(0, ...poses.filter((o, i) => f.lots[i].st < 2).map(o => o.y));
      all.forEach((m, i) => { const j = Math.floor(i / 3), c3 = i % 3, x = (j + .5) / all.length * 3 * 2 * R - R + (c3 === 1 ? .5 : 0), gap = w.slice(3).some(g => Math.abs(g - x) < 1.75 + .55), h = (wait ? .45 + .25 * Math.sin(t * 5 + i) : 1) * ([5, 3.8, 2.2][c3] + top - low) * (.75 + .25 * Math.sin(t * 11 + i * 2.7)), r = [1.15, .85, .5][c3]; m.visible = !gap; m.scale.set(r, h, r); m.position.set(w[0] ? x : p, low - .5 + h / 2, w[0] ? p : x); });
    }
  }

  // ---------- the vote for the next street ----------
  function poll(c) {
    const s = c.s, v = s.hv, on = c.inPlay && s.ph === 'end' && v && Array.isArray(v.o) && c.rem < X.SHOW + 1;
    if (!on) { if (voteEl) { voteEl.remove(); voteEl = null; voteKey = ''; } if (s.ph !== 'end' && c.G.jv && c.vote) c.vote(null); return; }
    if (!voteEl) { voteEl = document.createElement('div'); voteEl.id = 'hood-vote'; voteEl.setAttribute('role', 'group'); voteEl.setAttribute('aria-label', 'Vote for the next street'); document.body.appendChild(voteEl); }
    const k = JSON.stringify([v, c.G.jv, c.touch]), left = 'Vote for the next street · ' + Math.max(0, Math.ceil(c.rem)) + (c.touch ? '' : ' · Press 1 to 4');
    // the buttons are only rebuilt when a vote changes, so a click never loses its button to the countdown
    if (k !== voteKey) { voteKey = k; voteEl.innerHTML = `<h3></h3><div class="hood-ballot">${v.o.map((o, i) => { const g = N.GAME[o] || { n: 'Surprise me', say: 'Any street at all' }, mine = c.G.jv === o; return `<button type="button" data-a="jvote" data-m="${o}" class="${mine ? 'on' : ''}" aria-pressed="${mine}"><b>${(v.n && v.n[o]) | 0 || ''}</b>${c.touch ? '' : i + 1 + ' · '}${g.n}<small>${g.say}</small></button>`; }).join('')}</div>`; }
    const h = voteEl.querySelector('h3'); if (h && h.textContent !== left) h.textContent = left;
  }

  // ---------- camera ----------
  // How far the camera can back off before a house or the lawn it is over gets in the way.
  function solid(from, dir, want, floor) {
    let d = dir[1] < 0 && from[1] > floor + .3 ? Math.min(want, (from[1] - floor - .3) / -dir[1]) : want;
    const hit = shown && N.rayBlocks(shown.blocks.values(), from, dir, want + .3); if (hit) d = Math.min(d, hit.t - .3);
    for (const side of [-1, 1]) {   // and not through a narrow doorway from across the room
      const w = side * (S.door + .14), edge = N.rayBlocks(shown.blocks.values(), [from[0] + dir[2] * w, from[1], from[2] - dir[0] * w], dir, d);
      if (edge && edge.t > 1.2) d = Math.min(d, edge.t - .24);
    }
    return Math.max(.4, d);
  }
  const onCrane = (s, id) => !!(shown && shown.crane && shown.crane[0] === id && s.ph !== 'end');
  const lotOf = m => { let best = -1, by = -1e9; if (!shown || !shown.poses || m[4] & F.ISLE || m[1] > S.duel.y - 6) return -1; shown.poses.forEach((o, i) => { if (shown.lots[i].st >= 2) return; const v = N.toPlot(o, m[0], m[1], m[2]); if (v[1] > -1.2 && o.y > by && N.onLawn(shown.lots[i], o, v[0], v[2], 0)) { best = i; by = o.y; } }); return best; };
  function camera(c, sh) {
    const cm = E.camera, m = c.G.me, dt = c.dt, s = c.s, me = s.pl[c.id];
    if (Math.abs(cm.fov - 68) > .05) { cm.fov = 68; cm.updateProjectionMatrix(); }
    if (!shown || !L) { cm.position.set(26, 20, 30); cm.lookAt(0, 0, 0); return; }
    if (onCrane(s, c.id)) {   // you sit in the crane's cab and can only aim
      const C = L.crane; m.yaw = clamp(Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw)), -1, 1); m.pitch = clamp(m.pitch, -1, .15);
      cm.position.set(...C.eye); cm.rotation.set(m.pitch + sh[1], m.yaw + sh[0], sh[2], 'YXZ'); cam = null; return;
    }
    if (c.wheel) dist = clamp(dist + c.wheel * .8, 2, 15);
    const playing = me && me.al === 1, mine = shown.men.get(c.id);
    if (!playing && s.ph === 'play') {
      const list = Object.keys(s.pl).filter(id => s.pl[id].al === 1 && shown.men.has(id) && !(shown.men.get(id)[4] & F.ISLE));
      if (c.next && list.length) { c.G.specId = list[(list.indexOf(c.G.specId) + 1) % list.length]; cam = null; }
      if (c.back || !list.includes(c.G.specId)) { if (c.G.specId) cam = null; c.G.specId = ''; }
    } else c.G.specId = '';
    const spec = c.G.specId, f = spec ? shown.men.get(spec) : mine;
    if (!f) { cm.position.set(26, 20, 30); cm.lookAt(0, 0, 0); return; }
    m.x = f[0]; m.y = f[1]; m.z = f[2];
    const D = N.MORPHS[(shown.hi[spec || c.id] || [])[2]], tall = D ? D.s[1] : 1, at = lotOf(f), floor = at >= 0 && !shown.lots[at].tl ? shown.poses[at].y : f[4] & F.ISLE ? S.isle.y : f[1] > S.duel.y - 2 ? S.duel.y : -1e4, reach = dist * (tall > 1 ? 1.35 : 1), eye = 1.7 * Math.max(.75, tall);
    if (!cam || Math.hypot(f[0] - cam.x, f[1] + eye - cam.y, f[2] - cam.z) > 8) { cam = { x: f[0], y: f[1] + eye, z: f[2], d: reach }; }
    const k = 1 - Math.exp(-dt * 16); cam.x += (f[0] - cam.x) * k; cam.y += (f[1] + eye + clamp(m.pitch * 1.5, 0, .84) - cam.y) * k; cam.z += (f[2] - cam.z) * k;
    const yaw = m.yaw + sh[0], pitch = clamp(m.pitch, -1.35, 1.1) + sh[1], d = J.dir(yaw, pitch).map(v => -v), room = solid([cam.x, cam.y, cam.z], d, reach, floor);
    cam.d = room < cam.d ? room : cam.d + (Math.min(room, reach) - cam.d) * (1 - Math.exp(-dt * 6));
    cm.position.set(cam.x + d[0] * cam.d, cam.y + d[1] * cam.d, cam.z + d[2] * cam.d); cm.rotation.set(pitch, yaw, sh[2], 'YXZ');
  }

  // ---------- your controls ----------
  function control(c) {
    const { IN, m, s, me } = c, K = IN.keys, i = N.blank(), edge = [0, 0, 0], crane = onCrane(s, c.id);
    let x = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + IN.jx, z = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) - IN.jy; const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
    if (crane) {   // the crane: aim, choose what to throw, fire
      const by = IN.edge.b ? 1 : IN.edge.q ? -1 : IN.wheel ? (IN.wheel > 0 ? 1 : -1) : 0;
      if (by) { prop = (prop + by + N.CRANE.length) % N.CRANE.length; LM.sfx.play('swap', .5); } IN.wheel = 0;
      if (IN.pick >= 0 && IN.pick < N.CRANE.length) prop = IN.pick;
      i.act = IN.fire ? 1 : 0; if (IN.edge.a) edge[1] = 1;
    } else if (!c.spec && me && me.al === 1) {
      const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw); i.mx = cy * x - sy * z; i.mz = -sy * x - cy * z;
      i.jump = K.Space || IN.jhold ? 1 : 0; if (IN.edge.j) edge[0] = 1;
      i.run = K.ShiftLeft || K.ShiftRight || IN.run || IN.outer ? 1 : 0;
      i.act = IN.fire || K.KeyE ? 1 : 0; if (IN.edge.a) edge[1] = 1;
    } else if (me && me.al !== 1 && shown && shown.men.get(c.id) && shown.men.get(c.id)[4] & F.ISLE) {   // walking about the Motel
      if(IN.edge.a||IN.edge.e)edge[1]=1;
      const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw); i.mx = cy * x - sy * z; i.mz = -sy * x - cy * z; i.jump = K.Space || IN.jhold ? 1 : 0; if (IN.edge.j) edge[0] = 1;
    }
    if(!crane && me?.al===1 && s.ph==='play'){
      let pick=slotTap>=0?slotTap:IN.pick;
      if(IN.wheel && me.pack){
        for(let n=1;n<4;n++){
          const j=(me.slot+Math.sign(IN.wheel)*n+4)%4;
          if(me.pack[j]){pick=j;break;}
        }
        IN.wheel=0;
      }
      if(pick>=0&&pick<4)selection=(((selection>>3)+1)%256)*8+pick+1;
    }
    slotTap=-1;i.select=selection;
    i.yaw = m.yaw; i.pitch = m.pitch; i.prop = prop;
    if (s.ph === 'end' && s.hv && Array.isArray(s.hv.o) && c.vote && IN.pick >= 0 && IN.pick < s.hv.o.length) c.vote(s.hv.o[IN.pick]);
    let changed = false;
    X.BTN.forEach((k, b) => { const on = i[k] ? 1 : 0; if (edge[b] || (on && !held[b])) { counts[b] = (counts[b] + 1) & 7; changed = true; } if (on !== held[b]) changed = true; held[b] = on; });
    const a = X.packInput(i, counts), o = sent, now = performance.now(); let aim = false; last = a;
    if (!o || Math.hypot(o[1] - a[1], o[2] - a[2]) > .3 || (o[1] || o[2]) && !(a[1] || a[2]) || o[6] !== a[6]) changed = true;
    else if (now - sentAt > 33 && a.some((v, k) => v !== o[k])) aim = true;
    if (changed || aim) { sent = a; sentAt = now; }
    return { a: own ? a.concat(own.input(a, now / 1000)) : a, changed, aim };
  }

  // ---------- words ----------
  const lookFor = (d, id) => d && d[3] && d[3].a === id;
  const left = s => Object.values(s.pl).filter(p => p.t === 'v');
  const evList = () => shown ? shown.ev : [];
  const esc = v => String(v).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const at0 = m => lotOf(m);
  const game = s => (s && s.hl && N.GAME[s.hl.gm]) || N.GAMES[0];
  const holding = id => shown && shown.hi[id] && N.ITEMS[shown.hi[id][0]] ? shown.hi[id] : null;
  Object.assign(X, {
    frame, camera, control, close,
    rest() { held.fill(0); last = last ? [0, 0, 0, last[3], last[4], last[5], last[6]] : X.packInput(N.blank(), counts); return own ? last.concat(own.input(last, performance.now() / 1000)) : last; },
    event(e, c) {
      const k = e[1];
      if (k === 'jx') { c.toast('Couldn’t load the physics engine. Check the connection and try again.'); return true; }
      if (k !== 'k') return false;
      const [, , vic, by, x, y, z, how] = e, me = vic === c.id, why = how === 'fall' ? ' fell off the map' : how === 'duel' ? ' lost on the roof' : ' ran out of HP';
      c.feed(by ? c.name(by) + (how === 'fall' ? ' knocked ' + c.name(vic) + ' off the map' : ' knocked out ' + c.name(vic)) : c.name(vic) + why);
      if (key) E.fx('poof', [x, y, z]);
      if (me) { c.say(how === 'fall' ? 'Over the edge' : how === 'duel' ? 'Shown the door' : 'Out of HP', 'You are at the Motel. ' + (c.touch ? 'Tap Watch to follow the others' : 'Click to watch the others')); if (G) G.shake = .5; }
      else if (by === c.id) c.mark(true);
      return true;
    },
    role(t) { const g = game(G && G.st || LM.G && LM.G.st); return t === 'v' ? [g.n, g.say + (/[?!.]$/.test(g.say) ? ' ' : '. ') + 'Last one standing wins'] : ['You move in next round', 'Wait at the Motel']; },
    over(s) {
      const o = Array.isArray(s.ho) ? s.ho : ['none'], nm = id => (s.pl[id] && s.pl[id].nm) || 'Somebody';
      return o[0] === 'last' ? [nm(o[1]) + ' is the last one standing', 'Worst neighbour of the round'] : o[0] === 'time' ? [o[1] + (o[1] === 1 ? ' neighbour made it' : ' neighbours made it'), 'They held on until the end'] : ['Nobody made it', 'The neighbourhood won'];
    },
    top(s) {
      if (s.ph === 'pre' && !N.engine.R) return '<span>Loading physics…</span>';
      const n = left(s);
      return `<span>${n.filter(p => p.al === 1).length}/${n.length} neighbours left</span><span>${esc(game(s).n)}</span>`;
    },
    stats(me, id, touch) {
      if (!shown || !L) return '';
      const chips = evList().filter(d => d[2] - d[1] > 5 || shown.t<d[1]+N.EVENTS[d[0]].warn).map(d => { const D = N.EVENTS[d[0]], n = d[0]==='auction'?' '+d[3].bid+' HP':''; return `<span class="hood-ev" style="background:${D.c};color:${lettering(D.c)}">${esc(D.n + (d[0] === 'hoa' ? ': ' + (N.RULES[d[3].r] || '') : '') + n)}</span>`; }).join('');
      const C = shown.crane;
      if (C && C[0] === id) { const d = N.PROPS[N.CRANE[prop]]; return `<div class="stat"><b>Crane</b> · ${C[1]} shot${C[1] === 1 ? '' : 's'} left</div><div class="stat">${esc(d.n)} · ${C[2] > 0 ? 'Loading ' + C[2].toFixed(1) + ' s' : C[1] ? 'Ready' : 'Done'}</div><div class="stat" style="font-size:13px">${touch ? 'Next changes prop' : 'F, Q or scroll changes prop'}</div>` + chips; }
      const m = shown.men.get(id); if (!m) return chips;
      const i = lotOf(m), q = i >= 0 && shown.lots[i], h = holding(id), D = h && N.ITEMS[h[0]], body = N.MORPHS[(shown.hi[id] || [])[2]];
      const where = m[4] & F.ISLE ? 'At the Motel' : m[1] > S.duel.y - 4 ? 'On the roof' : i < 0 ? m[1] > -1.2 ? 'Mid-air' : 'Over the edge!' : L.kind === 'lots' && L.gm !== 'share' ? L.own[i] === id ? 'On your own lot' : 'On ' + esc(lotName(i)) : 'Still standing';
      const top = me.mx || 100, hp = Math.max(0, me.hp ?? 100), k = hp / top * 100;
      return `<div class="stat"><b>${hp} HP</b> · ${where}${body ? ' · ' + body.n : ''}${Object.values(N.FX).filter(x => ((shown.hi[id] || [])[3] | 0) & x.b).map(x => ' · ' + x.n).join('')}<div style="height:6px;background:#171a26"><div style="height:100%;width:${k}%;background:${k > 30 ? '#57e7bd' : '#ff5141'}"></div></div></div>`
        + (D && !(m[4] & F.ISLE) ? `<div class="stat"><b>${esc(D.n)}</b>${D.u ? ' · ' + h[1] + (D.hold ? ' s' : '') + ' left' : ''}<div style="font-size:13px">${D.use ? touch ? '' : 'Click: ' + esc(D.tip) : esc(D.tip)}</div></div>` : '')
        + (q && q.st === 1 ? '<div class="stat" style="color:#ff9d8a">This one is about to drop. Move!</div>' : '') + (chips ? `<div class="stat">${chips}</div>` : '');
    },
    hint(me, id, s) {
      if (!shown || s.ph !== 'play') return '';
      const m = shown.men.get(id), C = shown.crane, on = (shown.hi[id] || [])[3] | 0, ev = k => evList().find(d => d[0] === k), secs = d => Math.max(0, d[2] - shown.t).toFixed(0);
      if (C && C[0] === id) return C[1] ? 'Aim at somebody’s house and click to fire' : '';
      if(!m)return '';if(m[4]&F.ISLE)return me?.gifted?'Motel gift delivered':'Click to heal the weakest survivor once';
      if (on & ON.PARCEL) return 'It is ticking! Click to throw it at somebody · ' + secs(ev('parcel') || [0, 0, 0]) + 's';
      if (on & ON.RUN) { const d = ev('run'), to = d && shown.poses[d[3].p]; return d && to ? 'Deliver to ' + lotName(d[3].p) + ', ' + Math.round(Math.hypot(to.x - m[0], to.z - m[2])) + ' m · ' + secs(d) + 's' : ''; }
      if (on & ON.FUSE) return 'You go off in ' + secs(ev('fuse') || [0, 0, 0]) + 's. Stand next to somebody you dislike';
      if (on & ON.DUEL) return 'Knock them off the roof';
      if (on & ON.NOTICE && !(on & ON.SHIELD)) return 'You go off in ' + secs(ev('notice') || [0, 0, 0]) + 's. There is bubble wrap on ' + lotName((ev('notice') || [0, 0, 0, {}])[3].p); if (on & ON.NOTICE) return 'Wrapped up. Hold on until it goes off';
      if (on & N.FX.frozen.b) return 'Frozen solid'; if (on & N.FX.nap.b) return 'Fast asleep';
      const bc = ev('beacon'); if (bc && at0(m) !== bc[3].p) return 'Be on ' + lotName(bc[3].p) + ' in ' + Math.max(0, bc[1] + 24 - shown.t).toFixed(0) + 's or be gone';
      const dm = ev('doom'); if (dm && (dm[3].s || []).includes(at0(m))) return 'This lot is coming down. Find one that is not red';
      if (on & ON.DIG) return 'Hold on, stay right there…'; const tr = ev('treasure'); if (lookFor(tr, id)) return 'Dig at the X on ' + lotName(tr[3].p) + ' · ' + secs(tr) + 's';
      if (on & ON.KILLER) return 'You have the letter opener. Nobody knows · ' + secs(ev('mystery') || [0, 0, 0]) + 's'; if (on & ON.DEPUTY) return 'You have the badge. Stop whoever has the letter opener';
      const lk = ev('link'); if (on & ON.LINK && lk) return 'If ' + ((s.pl[lk[3].a === id ? lk[3].b : lk[3].a] || {}).nm || 'your partner') + ' goes, you go · ' + secs(lk) + 's';
      if (on & N.FX.letter.b) return 'A strongly worded letter is on its way to you'; if (on & N.FX.leech.b) return 'Stay close to people. You drain them';
      if ((shown.hi[id] || [])[2] === 'ghoul') return 'You are undead. Touch somebody';
      const at = lotOf(m), ch = ev('chairs'); if (ch && !ch[3].s.includes(at)) return 'Get to a green lot · ' + secs(ch) + 's';
      const surge = ev('surge'); if (surge && surge[2] - shown.t > .3) { const n = 3 - (shown.t - surge[1]) % 3; return n < .48 ? 'JUMP NOW!' : 'Jump in ' + n.toFixed(1) + 's'; }
      const nk = ev('nuke'); if (nk && at >= 0 && shown.poses[nk[3].p] && Math.hypot(shown.poses[nk[3].p].x - m[0], shown.poses[nk[3].p].z - m[2]) < 16) return 'Too close to the warhead! ' + secs(nk) + 's';
      for (const d of evList()) if (d[3].p === at && at >= 0 && shown.t < d[1] + N.EVENTS[d[0]].warn && ['lava', 'repo', 'strike', 'hole', 'demolish', 'over', 'salvo', 'scorch', 'meteor', 'icicles', 'eye', 'fire'].includes(d[0])) return N.EVENTS[d[0]].n + ' right here. Move!';
      if (on & ON.FLU) return 'You are ill, and catching'; if (on & ON.BOUNTY) return 'Everybody wants you out. Survive ' + secs(ev('bounty') || [0, 0, 0]) + 's';
      if (m[4] & F.TIED) return 'You are tied to somebody. Pull together, or drag them off';
      if (m[4] & F.CROWN) return 'Stay here for points and health';
      return '';
    },
    buttons(id, s, alive) {
      if (!alive) return s.ph === 'play' ? ['Watch', G && G.specId ? 'Motel' : ''] : ['', '']; if (s.ph === 'end') return ['', '']; if (onCrane(s, id)) return ['Fire', 'Next prop'];
      const h = holding(id), k = h && h[0]; return [((shown && shown.hi[id] || [])[3] | 0) & ON.PARCEL ? 'Throw' : { bat: 'Swing', gavel: 'Order!', rocket: 'Fire', snow: 'Throw', blower: 'Blow', rod: 'Reel', peel: 'Drop', potion: 'Throw', shield: 'Wrap', food: 'Eat', blade: 'Swing', dagger: 'Stab', coco: 'Throw', coal: 'Throw', camera: 'Flash', letter: 'Send', phone: 'Call', mine: 'Leave', foam: 'Spray', envelope: 'Open', freezer: 'Freeze', grapple: 'Hook', cane: 'Vanish', long: 'Fire', staff: 'Strike', golem: 'Build', jet: 'Fly', cola: 'Drink', chili: 'Eat' }[k] || '', ''];
    },
    crane: (s, id) => onCrane(s, id),
    aiming: (s, id) => { const h = holding(id); return onCrane(s, id) || !!(h && N.ITEMS[h[0]].aim) || !!(((shown && shown.hi[id] || [])[3] | 0) & ON.PARCEL); },
    island: id => !!(shown && shown.men.get(id) && shown.men.get(id)[4] & F.ISLE),
    debug: () => ({ root, key, shown, snaps: snaps.length, blocks: inst.reduce((n, m) => n + m.count, 0), shots: shots.size, men: men.size, lots: tiles ? tiles.count : lots.length, loot: loot.size, fly: fly.size, fx, cam, prop, rows, L, own, views: men }),
  });
})();
