// Worst Neighbours Ever: the rules, the scheduler and the physics world the host runs for everyone. Key `hood`.
//
// Everybody gets a floating lot of their own, a jump away from the next one. Something goes wrong every few seconds,
// to one lot, one person or the whole street, and most of it is for good: lots freeze, shrink, spin, sink and vanish,
// people get bats, curses and new bodies. Rush Hour and Everything at Once allow overlapping events. Last one standing wins. The
// kind of street is rolled each round (N.GAMES in sim.js) and everything that can happen is in events.js.
//
// The host steps the world 60 times a second. Players send only what they press (`ji`, Chaos Jenga's format). The
// host publishes, next to the usual game state (each key goes out only when it changes):
//   hl   { gm, n, seed, own }: the kind of street, who it was built for, its seed, and who owns each lot
//   hp   { p: lots that differ from new (N.packPlots), s: the rising sea or 0, b: the street sweeper or 0 }
//   he   events: [key, announced, over, { its data }]. It takes effect `warn` seconds after it is announced
//   hi   { id: [item, uses left, body, N.ON bits] } for people with anything to show
//   hk   things on lawns: [id, what, lot, x, z, since] relative to the lot
//   hf   things in the air (N.FLY)
//   hb   the houses: "mask|moved" (N.packHood). Sent again only when blocks go missing, or at most every 0.6 s while
//        things move, so it costs nothing on a quiet street
//   hw   [world time, { id: person }, props, crane or 0, [gravity, grip], recent sounds,
//        { id: [input number, steps run with it] }, seconds of play, blocks that changed since hb (N.packBlocks)]
//   hv   the vote for the next street, after a round: { o: [street, ...], n: { street: votes } }. '?' leaves it to luck
//   ho   how the round ended: ['last', id] | ['time', n] | ['none']
(function () {
  'use strict';
  const LM = window.LM, H = LM.H, J = LM.Jenga, N = LM.Hood, S = N.S, DT = N.DT, clamp = J.clamp;
  const { ev, end, aliveIds, rand, shuffle } = H.kit;
  const PRE = 7, SHOW = 9, FIRST = 3, CALM = 22, TIDE = 52;   // seconds: to read the card, the last look, before the first event, before the ones that can finish you, and how long the tide takes
  const POINTS = { last: 5, time: 2, ko: 1, crown: 1, bounty: 2 };
  const BTN = ['jump', 'act', 'run'], KEYS = ['hl', 'hp', 'he', 'hi', 'hk', 'hf', 'hb', 'hw', 'ho', 'hv'];
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // ---------- the physics engine: the same Rapier the other physics modes use ----------
  const engine = N.engine = { R: null, state: 'idle', at: 0 };
  function prepare() {
    if (engine.R || engine.state === 'loading') return;
    engine.state = 'loading';
    LM.Brawl.loadRapier().then(R => { engine.R = R; engine.state = 'ready'; }, () => { engine.state = 'failed'; engine.at = Date.now(); });
  }

  // ---------- player input: [buttons, move x, move z, yaw, pitch, press counters, prop, input number] ----------
  const packInput = (i, n) => [BTN.reduce((b, k, j) => b | (i[k] ? 1 << j : 0), 0), r2(i.mx), r2(i.mz), r3(i.yaw), r3(i.pitch), BTN.reduce((b, _, j) => b | (n[j] & 7) << j * 3, 0), (i.prop | 0) | ((i.select||0)<<8)];
  const blankFeed = () => ({ cur: N.blank(), seen: null, pend: [0, 0, 0], was: [0, 0, 0] });
  function feed(q, a) {
    if (!Array.isArray(a) || a.length < 7 || !a.every(v => typeof v === 'number' && isFinite(v))) return;
    if (a.length > 7 && a[7] !== q.seq) { q.seq = a[7]; q.age = 0; }
    const c = q.cur, L = Math.max(1, Math.hypot(a[1], a[2]));
    BTN.forEach((k, j) => { c[k] = a[0] >> j & 1; });
    c.mx = a[1] / L; c.mz = a[2] / L; c.yaw = a[3]; c.pitch = clamp(a[4], -1.5, 1.5); const selection=a[6]>>>8;
    if(selection && selection!==q.lastSlot){q.select=selection&7;q.lastSlot=selection;}
    c.prop = clamp(a[6] & 255, 0, N.CRANE.length - 1);
    const n = a[5] | 0;
    if (q.seen !== null) for (let j = 0; j < 3; j++) q.pend[j] = Math.min(2, q.pend[j] + (((n >> j * 3) - (q.seen >> j * 3)) & 7));
    q.seen = n;
  }
  // i.tap: buttons pressed since last time, so a quick tap between two updates still lands
  function read(q) {
    const i = Object.assign({}, q.cur, { tap: {},select:q.select });q.select=0; if (q.seq !== undefined) q.applied = [q.seq, ++q.age];
    for (let j = 0; j < 3; j++) { const k = BTN[j]; if (q.pend[j] > 0) { if (q.was[j]) i[k] = 0; else { i[k] = 1; q.pend[j]--; i.tap[k] = 1; } } else if (i[k] && !q.was[j]) i.tap[k] = 1; q.was[j] = i[k]; }
    return i;
  }
  function rest(q) { q.cur = Object.assign(N.blank(), { yaw: q.cur.yaw, pitch: q.cur.pitch, prop: q.cur.prop }); q.pend.fill(0); }

  // ---------- the host's world ----------
  let current = null;
  function dispose() { if (current) { current.sim.free(); if (current.hs._ && current.hs._.hood === current) current.hs._.hood = null; current = null; } }
  function build(hs) {
    const R = engine.R, L = N.layoutOf(hs.hl);
    if (!R || !N.WORLDS[hs.map] || !L) return null;
    dispose();
    const w = Array.isArray(hs.hw) ? hs.hw : null, base = N.baseBlocks(L), hp = hs.hp || {};
    const old = w && typeof hs.hb === 'string' ? { t: +w[0] || 0, plots: N.unpackPlots(hp.p, L.plots.length), blocks: N.mergeBlocks(N.unpackHood(base, hs.hb), w[8]), shots: N.unpackShots(w[2]) } : null;   // a snapshot from the last host
    const W = { hs, rd: hs.rd, key: hs.map, L, G: N.GAME[L.gm], acc: 0, feeds: new Map(), minds: new Map(), sounds: [], sn: 0, at: 0, frameAt: 0, clock: 0, ev: [], next: FIRST, recent: [], lots: 0, falls: [], loot: new Map(), lootId: 1, crane: null, sea: null, bar: null, level: -7, mods: [1, 1, 0, 0], started: 0 };
    const sim = W.sim = new N.Sim(R, hs.map, L, old);
    if (old) {
      W.clock = +w[7] || 0; W.sn = (w[5] || []).reduce((m, s) => Math.max(m, s[0] | 0), 0); W.next = W.clock + 3;
      if (Array.isArray(w[4])) W.mods = [+w[4][0] || 1, +w[4][1] || 1, +w[4][2] || 0, +w[4][3] || 0];
      if (Array.isArray(hp.s)) { W.sea = hp.s.slice(); W.level = N.seaAt(W.sea, 1e9); } if (Array.isArray(hp.b)) W.bar = hp.b.slice();
      for (const l of Array.isArray(hs.hk) ? hs.hk : []) if (Array.isArray(l) && sim.plots[l[2]]) { W.loot.set(l[0], { id: l[0], k: String(l[1]), p: l[2], x: +l[3] || 0, z: +l[4] || 0, t0: +l[5] || 0, by: String(l[7] || ''), h: +l[6] || 0 }); W.lootId = Math.max(W.lootId, l[0] + 1); }
      for (const f of Array.isArray(hs.hf) ? hs.hf : []) if (Array.isArray(f) && N.FLY[f[1]]) { sim.fly.set(f[0], f.slice()); sim.nextFly = Math.max(sim.nextFly, f[0] + 1); }
      sim.plots.forEach(q => { if (q.st === 1) W.falls.push({ i: q.i, at: sim.t + 2 }); });
    } else {
      if (L.gm === 'volcano') W.sea = ['lava', 0, -12, 6, W.level];
      if (L.gm === 'sweeper') W.bar = [0, 0, .62];
    }
    for (const id in hs.pl) {
      const p = hs.pl[id], m = old && w[1] && J.unpackMan(w[1][id]), h = old && hs.hi && Array.isArray(hs.hi[id]) ? hs.hi[id] : null;
      if (p.on === 0) continue;
      if (p.t === 'v' && p.al === 1) W.started++;
      const spot = m ? m.slice(0, 3) : Array.isArray(p.sp) ? [p.sp[0], p.sp[3] || .05, p.sp[1]] : [0, 0, 0];
      const o = join(W, id, spot, m ? m[3] : 0, p.al !== 1 || !!(m && m[4] & N.FLAGS.ISLE));
      if (h && !o.isle) { if (N.ITEMS[h[0]]) { o.it = h[0]; o.n = +h[1] || 0; } sim.morph(o, N.MORPHS[h[2]] ? h[2] : ''); if (h[3] & N.ON.FLU) o.flu = sim.t + 8; if (h[3] & N.ON.SHIELD) o.shield = sim.t + 5; if (h[3] & N.ON.DUEL) o.duel = true; for (const k in N.FX) if (h[3] & N.FX[k].b) o.fx[k] = sim.t + 5; }
    }
    if (old) for (const d of Array.isArray(hs.he) ? hs.he : []) restore(W, d);
    sim.tune(...W.mods);
    for (const k of ['hw', 'hb', 'hp', 'he', 'hi', 'hk', 'hf']) delete hs[k];
    wireBlocks(W, true);
    hs._.hood = current = W;
    return W;
  }
  function join(W, id, p, yaw, isle) {
    const m = W.sim.addMan(id, p, yaw);
    Object.assign(m, { zapT: -9, cool: 0, it: '', n: 0, mo: '', on_: 0, flu: 0, shield: 0, duel: false, at: -1, fx: {} });
    if (isle) W.sim.toIsland(m, W.sim.men.size);
    if (!W.feeds.has(id)) W.feeds.set(id, blankFeed());
    return m;
  }
  const world = hs => { const W = hs._ && hs._.hood; return W && W === current && W.rd === hs.rd && W.key === hs.map ? W : build(hs); };

  // ---------- the toolbox events and gear are written with ----------
  const K = {
    rand, pick, shuffle,
    // people still in the round (not on the crane, not at the Motel)
    living: W => [...W.sim.men.values()].filter(m => !m.isle && !m.out && W.hs.pl[m.id] && W.hs.pl[m.id].al === 1),
    lots: W => W.sim.plots.filter(q => q.st === 0 && (q.P.h > 2 || W.L.kind === 'tiles')).map(q => q.i),   // stepping stones are nobody's lot
    // how many blocks of a lot's house are still on it
    housed(W, i) { const o = W.sim.plots[i].pose; let n = 0; for (const k of W.sim.blocks.values()) if (k.plot === i) { const t = k.body.translation(); if (t.y > o.y - .5 && Math.hypot(t.x - o.x, t.z - o.z) < o.h * 1.5) n++; } return n; },
    // A lot for something to happen to: likelier one with somebody on it, never one that already has something coming.
    lot(W, test) {
      const busy = new Set(W.ev.filter(e => e.d.p !== undefined && (!e.done || e.t1 > W.sim.t + 1)).map(e => e.d.p)), here = new Set(K.living(W).map(m => m.at));
      const all = W.sim.plots.filter(q => q.st === 0 && (q.P.h > 2 || W.L.kind === 'tiles') && !busy.has(q.i) && test(q, W, K)), full = all.filter(q => here.has(q.i));
      return all.length ? pick(full.length && Math.random() < .68 ? full : all).i : -1;
    },
    // A spot back in the street: your own lot if it is still fit to stand on, else somebody else's.
    home(W, id, n) {
      const sim = W.sim, sea = N.seaAt(W.sea, sim.t), ok = sim.plots.filter(q => q.st === 0 && q.pose.y > sea), good = ok.filter(q => q.sf !== 'lava' && !(q.fl) && (q.P.h > 2 || W.L.kind === 'tiles')), own = W.hs.pl[id] && W.hs.pl[id].pt, q = good.find(q => q.i === own) || pick(good.length ? good : ok.length ? ok : [sim.plots[0]]);
      for (let k = 0; k < 9; k++) { const [x, z] = N.lawn(q.P, (n || 0) + k), s = q.pose.h / q.P.h; if (k === 8 || N.onLawn(q, q.pose, x * s, z * s, .5)) return N.fromPlot(q.pose, x * s, q.mt ? 1.6 : .1, z * s); }
    },
    score(W, id, n) { const p = W.hs.pl[id]; if (p && W.hs.ph === 'play') p.sc = (p.sc || 0) + n; },
    heal(W, m, n) { const p = W.hs.pl[m.id], top = p && p.mx || 100; if (!p || p.hp >= top) return false; p.hp = Math.min(top, p.hp + n); return true; },
    // by: who did it. quiet: no stumble (rain, cold, illness)
    hurt(W, m, n, by, quiet) {
      const p = W.hs.pl[m.id];
      if (!p || !p.al || m.isle || m.out || W.hs.ph !== 'play' || m.shield > W.sim.t) return;
      if (n <= 0) return;
      p.hp = Math.max(0, Math.round(p.hp - n)); if (m.fx.nap) m.fx.nap = 0;
      if (by && by !== m.id) { m.by = by; m.byT = W.sim.t; const o = W.sim.men.get(by); if (o && o.mo === 'vamp') K.heal(W, o, Math.round(n * .5)); }
      if (!quiet) m.hit = Math.max(m.hit || 0, .2);
      if (!p.hp) K.kill(W, m, 'hp');
    },
    kill(W, m, cause) {
      const sim = W.sim, pl = W.hs.pl[m.id];
      if (m.it === 'totem' && !m.duel && pl && pl.al === 1 && W.hs.ph === 'play') {   // the gnome takes it instead
        m.it = ''; m.n = 0; m.out = false; pl.hp = Math.max(1, Math.round((pl.mx || 100) * .45)); m.fx = {}; m.shield = sim.t + 2.5; const p = K.home(W, m.id, 1); sim.place(m, p, 0); sim.cue('good', p, 1); sim.cue('break', p, .7); sim.events.push({ t: 'poof', x: p[0], y: p[1], z: p[2] }); return;
      }
      if (sim.rope && (sim.rope.a === m || sim.rope.b === m)) sim.untie(); out(W.hs, W, m.id, sim.feet(m), cause); m.out = false; sim.toIsland(m, sim.men.size); m.on_ = 0; },
    space(W,m){const p=W.hs.pl[m.id];return !m.it || !p.pack || p.pack.some((v,i)=>!v && i!==p.slot);},
    give(W, m, k) { if (!N.ITEMS[k]) return;
      const p=W.hs.pl[m.id];
      if(p && !p.pack){p.pack=[null,null,null,null];p.slot=0;}
      if(p && m.it && !m.duel){
        const empty=p.pack.findIndex((v,i)=>!v && i!==p.slot);
        if(empty>=0){p.pack[p.slot]=[m.it,m.n];p.slot=empty;}
      }
      m.it = k; m.n = N.ITEMS[k].u; m.cool = .3; W.sim.cue('pick', W.sim.feet(m), .9); },
    // k: a body from N.MORPHS, or '' for the one they came with
    become(W, m, k) { const p = W.hs.pl[m.id], D = N.MORPHS[k] || (k ? null : { hp: 100 }); if (!p || !D) return; const was = p.mx || 100; W.sim.morph(m, k); if (k) p.mx = D.hp; else delete p.mx; p.hp = Math.max(1, Math.round(p.hp / was * D.hp)); W.sim.cue(k === 'mini' ? 'shrink' : 'grow', W.sim.feet(m), 1); W.sim.events.push({ t: 'poof', x: W.sim.feet(m)[0], y: W.sim.feet(m)[1], z: W.sim.feet(m)[2] }); },
    // Something that wears off (N.FX)
    fx(W, m, k, sec) { if (m.isle || m.out || m.shield > W.sim.t && (k === 'frozen' || k === 'burn' || k === 'blind')) return; m.fx[k] = Math.max(m.fx[k] || 0, W.sim.t + sec); },
    // Along the crosshair: { hit, p, man, block }
    look(W, m, reach) {
      const sim = W.sim, f = sim.feet(m), d = J.dir(m.in.yaw, m.in.pitch), o = [f[0], f[1] + 1.5, f[2]], h = sim.world.castRay(new sim.R.Ray({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: d[1], z: d[2] }), reach, true, undefined, undefined, undefined, m.body), L = h ? h.timeOfImpact === undefined ? h.toi : h.timeOfImpact : reach, w = h && sim.owner.get(h.collider.handle);
      return { hit: !!h, p: o.map((v, i) => v + d[i] * L), man: w && w.man && !w.man.isle && !!w.man.duel === !!m.duel ? w.man : null, block: w && w.block || null };
    },
    raze(W, i) { for (const k of [...W.sim.blocks.values()]) if (k.plot === i && k.id !== undefined && !(W.L.spans.length && (k.st >> 2 & 7) === 4 && k.id >= W.sim.base.length - W.L.spans.length * 2 && k.id < W.sim.base.length)) W.sim.dropBlock(k); W.sim.rouse(i); },   // the planks between lots stay
    fit(W, i, name, par) { W.sim.alter(i, { xt: [N.FITS.indexOf(name), r2(W.sim.t), par || 0] }); },
    // Tells whatever can be hit near p that it was. n: how hard
    struck(W, p, r, n, by) {
      for (const e of [...W.ev]) if (e.D.at) { const c = e.D.at(W, e); if (c && Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) < r + c[3]) e.D.struck(W, e, n, K, by || ''); }
      for (const q of W.sim.plots) if (q.xt && N.FITS[q.xt[0]] === 'boards' && q.st < 2) { const c = N.fromPlot(q.pose, 0, 1.2, 2 * q.P.face); if (Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) < r + .8) { W.sim.alter(q.i, { xt: null }); W.sim.cue('break', c, 1); W.sim.events.push({ t: 'snap', x: c[0], y: c[1], z: c[2] }); } }
    },
    put: (W, k, i, x, z, by, h) => put(W, k, i, x, z, by, h), lootAt: (W, l) => lootAt(W, l),
    // An explosion. o: { r reach, v speed it gives, hurt at the middle, wreck how close logs break, by, skip, big }
    boom(W, p, o) {
      const sim = W.sim; sim.blast(p, o.r, o.v, o.by || '', o.skip, o.wreck || 0);
      for (const m of K.living(W)) { if (m === o.skip || m.duel) continue; const q = sim.feet(m), L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (L < o.r) K.hurt(W, m, o.hurt * (1 - .75 * L / o.r) * (o.by === m.id ? .4 : 1), o.by); }
      K.struck(W, p, o.r * .7, 3, o.by); sim.cue(o.big ? 'blast' : 'boom', p, 1); sim.events.push({ t: o.big ? 'big' : 'boom', x: p[0], y: p[1], z: p[2] });
    },
    swing(W, m, C) { const sim = W.sim, p = sim.feet(m); m.swung = sim.t; sim.cue('swing', p, 1); K.struck(W, [p[0] - Math.sin(m.in.yaw) * 1.3, p[1] + 1, p[2] - Math.cos(m.in.yaw) * 1.3], C.reach - 1.4, C.hurt > 20 ? 2 : 1, m.id); const met = sim.swing(m, m.in.yaw, C); for (const o of met) { K.hurt(W, o, C.hurt, m.id); sim.cue('bonk', sim.feet(o), 1); touch(W, m, o); } },
    throw(W, m, k, up) { const p = W.sim.feet(m), i = m.in, d = J.dir(i.yaw, clamp(i.pitch + up, -1.3, 1.3)), D = N.FLY[k], big = N.MORPHS[m.mo] ? N.MORPHS[m.mo].s[1] : 1; m.swung = W.sim.t; W.sim.cue('throw', p, .9); return W.sim.launch(k, [p[0] + d[0] * .5, p[1] + 1.55 * big, p[2] + d[2] * .5], d.map(v => v * D.v), m.id); },
    reel(W, m) {
      const sim = W.sim, o = sim.ahead(m, m.in.yaw, 15, .9), p = sim.feet(m); m.swung = sim.t; sim.cue('reel', p, 1);
      if (!o) return; const q = sim.feet(o), v = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], L = Math.hypot(v[0], v[2]) || 1, s = Math.min(17, 5 + L * 1.05);
      sim.push(o, [v[0] / L * s, 5.5 + clamp(v[1], 0, 4) * 1.2, v[2] / L * s], .55, m.id); K.hurt(W, o, 5, m.id); m.hook = [o.id, r2(sim.t)]; touch(W, m, o);
    },
    // Leaves something on the lawn under m.
    lay(W, m, k) { const q = W.sim.plots[m.at]; if (!q || m.under !== 'lawn') return false; const p = W.sim.feet(m), v = N.toPlot(q.pose, p[0], p[1], p[2]); put(W, k, m.at, v[0] + Math.sin(m.yaw) * .9, v[2] + Math.cos(m.yaw) * .9, m.id); W.sim.cue('splash', p, .5); },
    scatter(W, k, i) { const q = W.sim.plots[i]; for (let n = 0; n < 12; n++) { const h = q.pose.h - .7, x = rand(-h, h), z = rand(-h, h); if (N.onLawn(q, q.pose, x, z, .6) && clear(W, q, x, z)) return put(W, k, i, x, z, ''); } },
    crate(W, i) { const q = W.sim.plots[i], h = q.pose.h - .9, f = q.P.homes.length ? q.P.face : 0; for (let n = 0; n < 12; n++) { const x = rand(-h, h), z = f && n < 8 ? f * rand(Math.min(2.6, h), h) : rand(-h, h); if (N.onLawn(q, q.pose, x, z, .8) && clear(W, q, x, z)) return put(W, 'crate', i, x, z, ''); } },
    deeds(W,a,b){
      const x=W.hs.pl[a.id],y=W.hs.pl[b.id];
      if(W.L.own[x.pt]!==a.id||W.L.own[y.pt]!==b.id)return;
      [x.pt,y.pt]=[y.pt,x.pt];
      W.L.own[x.pt]=a.id;W.L.own[y.pt]=b.id;W.hs.hl.own=W.L.own.slice();
    },
    trade(W, a, b) { const sim = W.sim, p = sim.feet(a), q = sim.feet(b), v = [a, b].map(m => { const u = m.body.linvel(); return { x: u.x, y: u.y, z: u.z }; }), da = a.duel; a.duel = b.duel; b.duel = da; sim.place(a, q); sim.place(b, p); a.body.setLinvel(v[1], true); b.body.setLinvel(v[0], true); for (const c of [p, q]) { sim.cue('swap', c, 1); sim.events.push({ t: 'poof', x: c[0], y: c[1], z: c[2] }); } },
    // Off the crane and back on the street.
    back(W, id, held) { const p = W.hs.pl[id]; if (!p || p.on === 0) return; const m = join(W, id, K.home(W, id, 2), 0, p.al !== 1); m.ground = .2; if (held && !m.isle) { [m.it, m.n] = held; W.sim.morph(m, held[2]); } },
  };
  // Is a spot on a lawn free of house and other things?
  function clear(W, q, x, z) { for (const l of W.loot.values()) if (l.p === q.i && Math.hypot(l.x - x, l.z - z) < 1.6) return false; const p = N.fromPlot(q.pose, x, 5.5, z), y = W.sim.floor(p[0], p[1], p[2], 5.2); return y === null || q.mt > 0; }
  function put(W, k, i, x, z, by, h) { const id = W.lootId++; W.loot.set(id, { id, k, p: i, x: r2(x), z: r2(z), t0: r2(W.sim.t), by, h: r2(h || 0) }); if (W.loot.size > 44) for (const l of W.loot.values()) if (!(N.LOOT[l.k] && (N.LOOT[l.k].keep || N.LOOT[l.k].hold))) { W.loot.delete(l.id); break; } return id; }
  const lootAt = (W, l) => { const q = W.sim.plots[l.p]; return N.fromPlot(q.pose, l.x, N.hillAt(q, l.x, l.z) + (l.h || 0), l.z); };
  // The parcel changes hands when its holder touches or hits somebody.
  function touch(W, m, o) { const e = W.ev.find(e => e.k === 'parcel' && e.done); if (e && e.d.a === m.id && !e.d.x && !o.isle && !o.out) N.pass(W, e, m, o); }

  // ---------- events ----------
  function startEvent(W, k, seed) {
    const D = N.EVENTS[k]; if (!D) return null;
    const e = { k, D, t0: r2(W.sim.t), t1: r2(W.sim.t + D.warn + D.d), d: Object.assign({}, seed), _: {}, done: false };
    if (D.start && D.start(W, e, K) === false) return null;
    if (seed) Object.assign(e.d, seed);
    W.ev.push(e); if (D.w) W.recent.push(k); if (W.recent.length > 14) W.recent.shift();
    return e;
  }
  const stacked=W=>['rush','pile'].includes(W.G.k);
  const fitsBeforeFinale=(W,k)=>N.EVENTS[k].warn+N.EVENTS[k].d+4<W.hs.cfg.hood.time-TIDE-W.clock;
  // Tools that need an immediate target keep their charge while another event runs.
  // Secondary disasters from buttons and challenges wait for the next free slot.
  N.start = (W,k,seed)=>{
    if(stacked(W))return startEvent(W,k,seed);
    if(N.EVENTS[k].quiet)return W.ev.length||!fitsBeforeFinale(W,k)?null:startEvent(W,k,seed);
    if(!W.follow)W.follow={k,seed};
    return null;
  };
  function restore(W, d) {
    const D = Array.isArray(d) && N.EVENTS[d[0]]; if (!D) return;
    const e = { k: d[0], D, t0: +d[1] || W.sim.t, t1: +d[2] || W.sim.t, d: d[3] && typeof d[3] === 'object' ? JSON.parse(JSON.stringify(d[3])) : {}, _: {}, done: false };
    e.done = W.sim.t >= e.t0 + D.warn;
    if (e.k === 'permit' || e.k === 'tide') e.t1 = e.k === 'permit' ? W.sim.t : e.t1;   // a new host ends the crane early
    if (e.k === 'surge') e._.n = Math.floor((W.sim.t - e.t0) / 3);
    if (e.k === 'feud' && e.done) { const a = W.sim.men.get(e.d.a), b = W.sim.men.get(e.d.b); if (a && b) W.sim.tie(a, b, 8); }
    if (e.k === 'repo') W.falls = W.falls.filter(f => f.i !== e.d.p);
    W.ev.push(e);
  }
  // Rolls what happens next: who it is about first, then what.
  function roll(W) {
    const live = W.ev, big = live.filter(e => e.D.s === 'all' && e.D.d > 5).length, most = W.L.gm === 'pile' ? 4 : 3, r = Math.random(), lots = W.L.kind === 'lots' ? .44 : .2;
    const order = r < lots ? ['lot', 'man', 'all'] : r < lots + .33 ? ['man', 'all', 'lot'] : ['all', 'man', 'lot'];
    for (const s of order) {
      if (s === 'all' && big >= most) continue;
      const list = Object.keys(N.EVENTS).filter(k => { const D = N.EVENTS[k]; return D.s === s && D.w && (stacked(W) || fitsBeforeFinale(W,k)) && D.on.includes(W.L.kind) && !(D.hard && W.clock < CALM) && !W.recent.includes(k) && !live.some(e => e.k === k) && (!D.ok || D.ok(W, K)); });
      for (let n = 0; n < 6 && list.length; n++) {
        let q = Math.random() * list.reduce((a, k) => a + N.EVENTS[k].w, 0), i = 0; while (i < list.length - 1 && (q -= N.EVENTS[list[i]].w) > 0) i++;
        const e = startEvent(W, list[i]); if (e) return e; list.splice(i, 1);
      }
    }
    return null;
  }
  const pace = W => { const [a, b] = W.G.every, k = clamp(W.clock / Math.max(60, W.hs.cfg.hood.time - 40), 0, 1); return (a + (b - a) * k) * rand(.8, 1.2) * (W.L.n < 4 ? 1.3 : 1); };   // three people don't get the bad luck of ten
  // The sea goes to `y` over `take` seconds.
  function rise(W, kind, y, take) { const t = W.sim.t, now = Math.max(-13, N.seaAt(W.sea, t)); W.sea = [kind, r2(t), r2(now), r2(t + take), r2(y)]; }

  function out(hs, W, id, p, cause) {
    const pl = hs.pl[id], m = W.sim.men.get(id), sim = W.sim;
    if (!pl || pl.al !== 1 || pl.t !== 'v') return;
    pl.al = 0; pl.hp = 0; delete pl.mx;
    const by = m && m.by && sim.t - m.byT < 7 && hs.pl[m.by] ? m.by : '';
    if (by) { K.score(W, by, POINTS.ko); if (W.ev.some(e => e.k === 'bounty' && e.d.a === id)) K.score(W, by, POINTS.bounty); }
    ev(hs, ['k', id, by, r2(p[0]), r2(p[1]), r2(p[2]), cause]);
    if (m && m.it && N.ITEMS[m.it] && !m.duel && m.at >= 0 && sim.plots[m.at].st < 2) { const q = sim.plots[m.at], v = N.toPlot(q.pose, p[0], p[1], p[2]); put(W, m.it, m.at, v[0], v[2], ''); }
    if (m) Object.assign(m, { it: '', n: 0, cool: 0, flu: 0, shield: 0, by: '', byT: -9, crown: false, fx: {}, on_: 0, hook: null, line: null, mend: 0, mail: '', swung: -9, zapT: -9, using: false, hit: 0, sick: 0, still: 0, had: 0, parcelBy: '', slab: undefined, dj: 0 });   // nothing follows you to the Motel
    for (const e of W.ev) if (e.D.s === 'man' && e.d.a === id && e.done && e.k !== 'permit' && e.k !== 'parcel') e.t1 = Math.min(e.t1, sim.t);
    const tied = W.ev.find(e => e.k === 'link' && e.done && (e.d.a === id || e.d.b === id)), other = tied && sim.men.get(tied.d.a === id ? tied.d.b : tied.d.a);
    if (other) { tied.t1 = sim.t; W.ev.splice(W.ev.indexOf(tied), 1); if (!other.isle && !other.out && hs.pl[other.id] && hs.pl[other.id].al === 1) { other.by = by; other.byT = sim.t; K.kill(W, other, 'link'); } }
    // what a knockout does to the street
    if (W.L.gm === 'volcano' && !W.ev.some(e => e.k === 'tide')) { W.level = Math.min(-1.5, W.level + 5 / Math.max(2, W.started - 1)); rise(W, 'lava', W.level, 4); }
    if (W.bar) spin(W, 1.1);
    if (W.L.gm === 'terrace') { const i = W.L.own.indexOf(id); if (i >= 0 && sim.warn(i)) { W.falls.push({ i, at: sim.t + 3.2 }); const o = sim.plots[i].pose; sim.cue('creak', [o.x, o.y, o.z], 1); } }
  }
  function spin(W, k) { W.bar = [r3(N.barAt(W.bar, W.sim.t) % (Math.PI * 2)), r3(W.sim.t), r3(Math.min(3.6, W.bar[2] * k))]; }

  // ---------- one step ----------
  // What everybody can see about somebody, as N.ON bits.
  function bits(W, m) {
    if (m.isle) return 0;
    const F = N.ON, id = m.id, t = W.sim.t; let b = (m.flu > t ? F.FLU : 0) | (m.shield > t ? F.SHIELD : 0) | (m.duel ? F.DUEL : 0);
    for (const k in m.fx) if (m.fx[k] > t) b |= N.FX[k].b;
    if (m.dig > t - .2) b |= F.DIG;
    for (const e of W.ev) if (e.d.a === id || e.d.b === id) b |= e.k === 'link' && e.done ? F.LINK : e.k === 'mystery' && e.done ? e.d.a === id ? F.KILLER : F.DEPUTY : e.k === 'notice' && e.d.a === id ? F.NOTICE : 0;
    for (const e of W.ev) if (e.d.a === id) b |= e.k === 'parcel' && e.done && !e.d.x ? F.PARCEL : e.k === 'run' && e.done ? F.RUN : e.k === 'fuse' ? F.FUSE : e.k === 'bounty' ? F.BOUNTY : 0;
    return b;
  }
  function hands(W, m) {   // the act button: the parcel first, then whatever you are holding
    const sim = W.sim, i = m.in, e = m.on_ & N.ON.PARCEL && W.ev.find(e => e.k === 'parcel');
    if (e) { if (i.tap && i.tap.act && sim.t - (e._.t || e.t0) > .3) { K.throw(W, m, 'parcel', .16); e.d.x = 1; } return; }
    if(W.ev.some(e=>e.done&&['auction','siege'].includes(e.k)))return;
    const D = N.ITEMS[m.it]; if (!D || !D.use || m.cool > 0 || m.on_ & (N.FX.frozen.b | N.FX.nap.b)) return;
    if (D.hold) { if (!i.act) return; D.use(W, m, K); m.n = Math.max(0, m.n - DT); if (!m.n) m.it = ''; return; }
    if (!(i.tap && i.tap.act) || m.hit > .3) return;
    const was = m.it; if (D.use(W, m, K) === false || m.isle || !m.it) return;
    m.cool = D.cool; if (was === m.it) m.n--; if (m.n <= 0) { m.it = ''; m.n = 0; }
  }
  function loot(W, men) {
    const sim = W.sim;
    for (const l of [...W.loot.values()]) {
      const q = sim.plots[l.p], age = sim.t - l.t0;
      if (!q || q.st >= 2 || !N.onLawn(q, q.pose, l.x, l.z, 0)) { W.loot.delete(l.id); continue; }
      const T = N.LOOT[l.k];
      if (T && T.life && age > T.life) { W.loot.delete(l.id); continue; }
      if (age < (l.k === 'crate' ? 2.6 : .7)) continue;
      if (l.h && !q.xt && sim.t > (l.look || 0)) { l.look = sim.t + .4; const p = lootAt(W, l), y = sim.floor(p[0], p[1] + .3, p[2], 30); l.h = r2(Math.max(0, y === null ? 0 : l.h + Math.min(0, y - p[1]))); }   // the roof it was on may have gone
      if (T) {
        const p = lootAt(W, l); if (l.by_ && !men.some(m => m.id === l.by_)) l.by_ = '';
        for (const m of men) {
          if (m.duel || T.only && l.by !== m.id) continue; const f = sim.feet(m); if (Math.hypot(f[0] - p[0], f[2] - p[2]) > T.r || Math.abs(f[1] - p[1]) > 1.2) { if (l.by_ === m.id) l.by_ = ''; continue; }
          if (T.hold) { if (l.by_ && l.by_ !== m.id) continue; if (!l.by_) { l.by_ = m.id; l.got = 0; } m.dig = sim.t; if ((l.got += DT) < T.hold) { if (Math.floor(l.got * 3) !== Math.floor((l.got - DT) * 3)) sim.cue('tick', p, .5); continue; } }
          if (T.keep) { const c = l.cool = l.cool || {}; if (sim.t < (c[m.id] || 0)) continue; c[m.id] = sim.t + T.cool; }
          if (T.touch(W, m, l, K, p) === true) { W.loot.delete(l.id); break; }
        }
        continue;
      }
      if (l.k === 'crate' && !l.said) { l.said = 1; sim.cue('spawn', lootAt(W, l), .7); }
      const at = lootAt(W, l);
      for (const m of men) {
        if (m.duel) continue; const p = sim.feet(m), D = N.MORPHS[m.mo], w = D ? .35 * D.s[0] : 0;
        if (Math.hypot(p[0] - at[0], p[2] - at[2]) > (l.k === 'peel' ? .65 : l.k === 'gnome' ? 1.3 : 1.15) + w || Math.abs(p[1] - at[1]) > 1.1) continue;
        if (l.k === 'peel') { if (l.by === m.id && age < 2.5 || !m.og) continue; const v = m.body.linvel(), L = Math.hypot(v.x, v.z) || 1; m.by = l.by || m.by; m.byT = sim.t; sim.push(m, [v.x / L * 7.5, 3.2, v.z / L * 7.5], .95, l.by); sim.cue('slip', p, 1); }
        else if (l.k === 'gnome') { sim.cue('beep', at, 1); K.boom(W, at, { r: 4.4, v: 13, hurt: 24, wreck: 2.6 }); }
        else { if(m.it && !K.space(W,m))continue; if (l.k === 'crate') sim.events.push({ t: 'poof', x: at[0], y: at[1], z: at[2] }); K.give(W, m, l.k === 'crate' ? N.item(Math.random()) : l.k); }
        W.loot.delete(l.id); break;
      }
    }
  }
  // Things that hurt just by being where they are: the sea, a lava lawn, the sweeper's bar.
  function ground(W, men) {
    const sim = W.sim, t = sim.t, sea = N.seaAt(W.sea, t), Z = W.sea && N.SEAS[W.sea[0]];
    for (const m of men) {
      if (m.duel) continue; const p = sim.feet(m), q = m.at >= 0 ? sim.plots[m.at] : null;
      if (Z && p[1] < sea - .12 && t > (m.wet || 0)) { m.wet = t + Z.every; sim.cue(Z.pop ? 'sizzle' : 'splash', p, .9); if (Z.pop) sim.push(m, [0, Z.pop, 0], .1); K.hurt(W, m, Z.hurt, '', !Z.pop); if (m.isle) continue; }
      if (q && q.sf === 'lava' && m.og && m.under === 'lawn' && t > (m.burnt || 0)) { m.burnt = t + .55; sim.cue('sizzle', p, .8); K.fx(W, m, 'burn', 2.5); K.hurt(W, m, 8, '', 1); if (m.isle) continue; }
      if (q && q.sf === 'scorch' && m.og && m.under === 'lawn' && t > (m.burnt || 0)) { m.burnt = t + .9; sim.cue('sizzle', p, .4); K.hurt(W, m, 4, '', 1); if (m.isle) continue; }
      if (t > (m.half || 0)) {   // twice a second: whatever is wearing them down or helping
        m.half = t + .5; const f = m.fx; if (Z && p[1] < sea && Z.pop === 0) f.burn = 0;
        if (f.burn > t) K.hurt(W, m, 3, '', 1); if (!m.isle && f.chili > t) K.hurt(W, m, 1, '', 1);
        if (!m.isle && m.mo === 'vamp' && !W.ev.some(e => e.k === 'dark' && e.done) && !sim.roofed(m, p)) { K.hurt(W, m, 1, '', 1); }
        if (!m.isle && (m.it === 'tea' || m.mend > t)) K.heal(W, m, m.mend > t ? 3 : 1);
        if (!m.isle && f.letter && f.letter <= t) { f.letter = 0; sim.cue('bad', p, 1); sim.push(m, [0, 6, 0], .4, m.mail); K.hurt(W, m, 45, m.mail); }
        if (m.isle) continue;
      }
      if (W.bar && m.at === 0 && t > (m.swept || 0)) {
        const a = N.barAt(W.bar, t), v = N.toPlot(sim.plots[0].pose, p[0], p[1], p[2]), c = Math.cos(a), s = Math.sin(a), along = v[0] * c + v[2] * s, off = -v[0] * s + v[2] * c;
        if (Math.abs(along) > .9 && Math.abs(along) < 12.6 && Math.abs(off) < .62 && v[1] < .95 && v[1] > -.5) { m.swept = t + .6; const f = Math.sign(along) * Math.sign(W.bar[2]), k = Math.min(16, 4.5 + Math.abs(along * W.bar[2]) * .75); sim.push(m, [-s * f * k, 5.5, c * f * k], .6); sim.cue('bonk', p, 1); K.hurt(W, m, 10); }
      }
    }
  }
  function landed(W, e) {   // something thrown came down
    const sim = W.sim, [, k, , , , , , , , by] = e.f, m = e.man, from = sim.men.get(by), p = e.p;
    if (k !== 'potion' && k !== 'parcel') K.struck(W, p, .7, k === 'coal' ? 2 : 1, by);
    if (k === 'coco' || k === 'coal') { sim.cue('bonk', p, .8); if (m) { sim.push(m, [e.d[0] * 8, 3, e.d[2] * 8], .35, by); K.hurt(W, m, 11, by); } else if (e.block) { sim.kick(e.block, [e.d[0], .2, e.d[2]]); if (Math.random() < .3) sim.harm(e.block); } }
    else if (k === 'rocket') K.boom(W, p, { r: 5, v: 14, hurt: 26, wreck: 3.2, by });
    else if (k === 'snow') { sim.cue('splash', p, .6); if (m) { sim.push(m, [e.d[0] * 6.5, 2.6, e.d[2] * 6.5], .3, by); K.hurt(W, m, 5, by); } else if (e.block) sim.kick(e.block, [e.d[0] * .5, 0, e.d[2] * .5]); }
    else if (k === 'potion') { sim.cue('break', p, .5); if (from && !from.isle && !from.out) { if (m && !m.isle && !m.out) { K.trade(W, from, m); m.by = by; m.byT = sim.t; } else if (!from.duel && sim.plotUnder([p[0], p[1] + .5, p[2]], .2) >= 0) { sim.place(from, [p[0], p[1] + .15, p[2]]); sim.cue('swap', p, 1); } } }
    else if (k === 'parcel') { const o = W.ev.find(o => o.k === 'parcel' && o.d.x); if (!o) return; o.d.x = 0; if (m && from && !m.isle && !m.out) { sim.push(m, [e.d[0] * 4, 2, e.d[2] * 4], .2, by); N.pass(W, o, from, m); } else { o._.t = sim.t; sim.cue('pick', p, .7); } }   // return to sender
  }
  function step(hs, W) {
    const sim = W.sim, live = hs.ph === 'play', T = hs.cfg.hood.time;
    for (const [id, m] of [...sim.men]) {
      const p = hs.pl[id];
      if (!p || p.on === 0) { if (!hs.bots[id]) { sim.dropMan(m); W.feeds.delete(id); } continue; }
      m.in = hs.bots[id] ? N.think(hs, W, id, m, K) : read(W.feeds.get(id));
      m.on_ = bits(W, m); m.safe = m.shield > sim.t; m.cool = Math.max(0, m.cool - DT); m.using = false;
      if(live&&m.isle&&m.in.tap?.act&&!m.gifted&&p.al!==1){
        const friend=K.living(W).sort((a,b)=>hs.pl[a.id].hp-hs.pl[b.id].hp)[0];
        if(friend){K.heal(W,friend,12);m.gifted=true;p.gifted=true;sim.cue('good',sim.feet(friend),1);}
      }
      if(live && !m.isle && !m.out && p.al===1 && !m.duel){
        const slot=m.in.select-1;
        if(!p.pack){p.pack=[null,null,null,null];p.slot=0;}
        const next=p.pack[slot];
        if(next && slot!==p.slot){
          p.pack[p.slot]=m.it?[m.it,m.n]:null;
          [m.it,m.n]=next;p.pack[slot]=null;p.slot=slot;
          m.cool=Math.max(m.cool,.15);sim.cue('pick',sim.feet(m),.5);
        }
      }
      if (live && !m.isle && !m.out && p.al === 1 && !(m.duel && m.it !== 'bat')) hands(W, m);
    }
    if (W.crane) W.crane.in = hs.bots[W.crane.id] ? N.operate(hs, W, W.crane, K) : W.feeds.get(W.crane.id) ? read(W.feeds.get(W.crane.id)) : N.blank();
    if (live) {
      W.clock += DT;
      const sequential = !stacked(W);
      const tide = W.ev.some(e => e.k === 'tide');
      if (!tide && W.clock > T - TIDE) { if(sequential){for(const e of W.ev)if(e.done && e.D.stop)e.D.stop(W,e,K);W.ev=[];} const top = Math.max(...sim.plots.filter(q => q.st < 2).map(q => q.pose.y), 0); startEvent(W, 'tide').t1 = 9999; W.ev = W.ev.filter(e => e.k !== 'flood' && e.k !== 'flash'); rise(W, W.L.gm === 'volcano' ? 'lava' : 'tide', Math.min(top, 14) + 5.5, TIDE - 4); }
      house(W, tide);
      if (W.clock >= W.next && (!sequential || (!W.ev.length && W.clock < T-TIDE-5))) {
        const [a,b]=W.G.many||[1,1], n=a+Math.floor(Math.random()*(b-a+1));
        const next=W.follow; W.follow=null;
        if(!next || !fitsBeforeFinale(W,next.k) || !startEvent(W,next.k,next.seed)){
          for(let i=0;i<n;i++)roll(W);
        }
        W.next=W.clock+pace(W);
      }
      // paving: the first step on a slab cracks it, the next one (or standing about) drops it
      if (W.L.kind === 'tiles' && W.clock > 1.5) for (const m of K.living(W)) {
        if (!m.og || m.under !== 'lawn' || m.duel || m.at < 0 || sim.feet(m)[1] < sim.plots[m.at].pose.y - .5 || sim.feet(m)[1] > sim.plots[m.at].pose.y + .5) continue;   // really on it, not falling towards it
        const q = sim.plots[m.at], fresh = m.slab !== m.at; if (fresh) { m.slab = m.at; m.since = sim.t; }
        if (q.st || q.sf !== 'worn') { if (!q.st && !q.sf) { q.sf = 'worn'; sim.cue('crack', sim.feet(m), .4); } continue; }
        if ((fresh || sim.t - m.since > 1.1) && sim.warn(m.at)) W.falls.push({ i: m.at, at: sim.t + (W.clock > 75 ? .5 : .8) });
      }
      if (W.bar && W.clock > (W.spun || 20)) { W.spun = W.clock + 20; spin(W, 1.07); }
      if (W.L.gm === 'volcano' && !tide && W.clock > (W.bumped || 18)) { W.bumped = W.clock + 18; W.level = Math.min(-1.5, W.level + .5); rise(W, 'lava', W.level, 8); }
      for (const f of W.falls.filter(f => sim.t >= f.at)) { W.falls.splice(W.falls.indexOf(f), 1); sim.drop(f.i); }
    }
    for (const e of [...W.ev]) {
      const go = e.t0 + e.D.warn; if (!live || sim.t < go) continue;
      if (!e.done) { e.done = true; if (e.D.go) e.D.go(W, e, K); }
      if (e.D.tick && sim.t < e.t1 + DT) e.D.tick(W, e, K, sim.t - go);
    }
    for (const e of W.ev.filter(e => sim.t >= e.t1 && e.done || !live && e.k !== 'tide')) { W.ev.splice(W.ev.indexOf(e), 1); if (e.D.stop) e.D.stop(W, e, K);
        if(live && e.D.hard)for(const m of K.living(W)){
          const p=hs.pl[m.id];if(m.at===p.pt && (p.renovated||0)<3){
            p.renovated=(p.renovated||0)+1; p.mx=(p.mx||100)+5;K.heal(W,m,5);
          }
        }
        if(!stacked(W))W.next=W.clock+rand(4,6); }
    const mods = [1, 1, 0, 0]; for (const e of W.ev) if (e.D.mods && e.done) { mods[0] *= e.D.mods[0]; mods[1] *= e.D.mods[1]; if (e.d.wind) { mods[2] += +e.d.wind[0] || 0; mods[3] += +e.d.wind[1] || 0; } }
    if (mods.some((v, i) => v !== W.mods[i])) { W.mods = mods; sim.tune(...mods); }
    sim.step();
    if (live) { const men = K.living(W); loot(W, men); ground(W, men); }
    for (const e of sim.events) {
      if (e.t === 'cue') W.sounds.push({ time: sim.t, cue: [++W.sn, e.k, r1(e.x), r1(e.y), r1(e.z), r2(e.v)] });
      else if (e.t === 'snap' || e.t === 'boom' || e.t === 'poof' || e.t === 'big' || e.t === 'bolt') W.sounds.push({ time: sim.t, cue: [++W.sn, { snap: 99, boom: 98, poof: 97, big: 96, bolt: 95 }[e.t], r1(e.x), r1(e.y), r1(e.z), 1] });
      else if (e.t === 'land') landed(W, e);
      else if (e.t === 'hit') { const m = sim.men.get(e.who); if (m && sim.t - (m.bonkAt ?? -10) > .85) { m.bonkAt = sim.t; K.hurt(W, m, 14, m.byT === sim.t ? m.by : ''); } }
      else if (e.t === 'fall') {
        const m = sim.men.get(e.who); if (!m) continue;
        if (live && !m.isle) K.kill(W, m, 'fall');
        else { m.out = false; if ((live || hs.ph === 'pre') && hs.pl[e.who] && hs.pl[e.who].al === 1) sim.place(m, K.home(W, e.who, 1), 0); else sim.toIsland(m, sim.men.size); }   // before Go you get another try
      }
    }
    sim.events.length = 0;
    while (W.sounds.length && (sim.t - W.sounds[0].time > .5 || W.sounds.length > 26)) W.sounds.shift();
    for (const id in hs.bots) { const m = sim.men.get(id), q = hs.bots[id]; if (m) { [q.x, q.y, q.z] = sim.feet(m); q.yaw = m.yaw; q.vy = 0; } }
  }
  // What some streets do by themselves.
  function house(W, tide) {
    const k = W.L.gm, c = W.clock;
    if (k === 'party' && c > (W.extra || 0)) { if (!W.extra && c < 1) for (const m of K.living(W)) K.give(W, m, N.item(Math.random())); if (c > 1) N.start(W, 'crates'); W.extra = c < 1 ? 13 : c + 15; }
    else if (k === 'plain' && !tide && c > (W.extra || 15)) { if (!W.sea) N.start(W, 'flood'); W.extra = c + 33; }
    else if (k === 'evict' && c > (W.extra || 12)) { if (K.lots(W).length > Math.max(2, K.living(W).length * .6)) N.start(W, 'repo'); W.extra = c + Math.max(6, 12 - c / 20); }
  }
  function advance(hs, dt, most) {
    const W = world(hs);
    if (!W) return null;
    W.acc = Math.min(most || .3, W.acc + dt);
    let n = 0;
    while (W.acc >= DT - .002) { W.acc -= DT; step(hs, W); n++; }
    if (n) wireBlocks(W);
    return W;
  }
  // The houses on the wire: a baseline (hb) and, every snapshot, the blocks that moved since it (hw[8]). The baseline
  // is sent again when a block goes, when the list of moved ones gets long, or every 0.6 s while anything moves.
  function wireBlocks(W, now) {
    const list = W.sim.list(), was = W.sent, diff = [];
    let gone = !was;
    if (was) { if (was.size !== list.length) gone = true; for (const k of list) { const o = was.get(k[0]); if (!o) { diff.push(k); continue; } if (o[1] !== k[1] || Math.abs(o[2] - k[2]) + Math.abs(o[3] - k[3]) + Math.abs(o[4] - k[4]) > .005 || Math.abs(o[5] * k[5] + o[6] * k[6] + o[7] * k[7] + o[8] * k[8]) < .99999) diff.push(k); } }
    if (now || gone || diff.length > 48 || diff.length && W.sim.t - W.sentAt > .6) { W.blocks = N.packHood(W.sim.base, list); W.sent = new Map(list.map(k => [k[0], k])); W.sentAt = W.sim.t; W.moved = ''; }
    else W.moved = diff.length ? N.packBlocks(diff) : '';
  }
  function pump(hs, dt) {
    if (!hs || hs.mode !== 'hood' || !['pre', 'play', 'end'].includes(hs.ph)) return null;
    const now = performance.now(), W0 = hs._ && hs._.hood, W = advance(hs, W0 && W0.at ? Math.min(.25, (now - W0.at) / 1000) : dt, .1);
    if (W) W.frameAt = W.at = now;
    return W;
  }

  // ---------- the rules ----------
  const RULES = {
    rounds: hs => hs.cfg.hood.rounds, pre: () => PRE, play: hs => hs.cfg.hood.time,
    lobby() { if (current) dispose(); if (engine.state === 'idle') prepare(); },
    assign(hs, ids) {
      dispose(); prepare(); const set = N.GAMES[(hs.cfg.hood.gm | 0) - 1], won = !set && elect(hs);
      for (const k of KEYS) delete hs[k];
      hs._.hoodWait = 0;
      // Past twelve the rest watch from the Motel, and the places move along each round.
      const n = hs.order.length, turn = hs.order.map((_, i) => hs.order[(hs.rd - 1 + i) % n]).filter(id => ids.includes(id)), play = turn.slice(0, S.MAX);
      const last = hs._.hoodGames = hs._.hoodGames || [], gm = (set || won || pick(N.GAMES.filter(g => !last.includes(g.k)))).k;
      last.push(gm); if (last.length > 6) last.shift();
      const seed = 1 + Math.floor(Math.random() * 9999), L = N.layout(gm, Math.max(1, play.length), seed), own = L.plots.map(() => ''), shared = L.kind !== 'lots' || gm === 'share' || gm === 'ring', lawns = L.plots.filter(p => p.h > 2 || L.kind === 'tiles').map(p => p.i);
      const lots = shared ? play.map((_, k) => L.kind === 'tiles' ? Math.floor((k + .5) * L.plots.length / 3 / play.length) : k % L.plots.length) : shuffle(lawns);
      if (!shared) play.forEach((id, k) => { own[lots[k]] = id; });
      hs.hl = { gm, n: Math.max(1, play.length), seed, own: L.kind === 'tiles' ? [] : own };
      turn.forEach((id, k) => {
        const p = hs.pl[id]; delete p.mx;
        if (k >= S.MAX) { p.t = ''; p.al = 0; delete p.sp; delete p.pt; return; }
        const P = L.plots[lots[k]], v = L.kind === 'tiles' ? [0, 0] : N.lawn(P, shared ? Math.floor(k / L.plots.length) + (L.kind === 'disc' ? 1 : 0) : 0);
        p.t = 'v'; p.hp = 100;p.renovated=0;p.gifted=false;p.pack=[null,null,null,null];p.slot=0; p.pt = lots[k];
        // look along the street, not at a wall: a house close behind would push the camera into your back
        const dx = P.homes.length ? P.x > .1 ? -1 : P.x < -.1 ? 1 : Math.random() < .5 ? -1 : 1 : -P.x - v[0], dz = P.homes.length ? P.face * .3 : -P.z - v[1];
        p.sp = [r2(P.x + v[0]), r2(P.z + v[1]), r2(Math.atan2(-dx, -dz)), r2(P.y + .05)];
        if (hs.bots[id]) Object.assign(hs.bots[id], { x: p.sp[0], y: p.sp[3], z: p.sp[1], yaw: p.sp[2], vy: 0, m: '', r: 0 });
      });
    },
    act() { },
    tick(hs, ros) { inputs(hs, ros); },
    check(hs) {
      const W = hs._.hood;
      if (!W) return;
      const left = aliveIds(hs).filter(id => hs.pl[id].t === 'v');
      let how = '';
      if (W.started >= 2 && left.length <= 1) how = left.length ? 'last' : 'none';
      else if (!left.length) how = 'none';
      else if (hs.rem <= 0) how = 'time';
      if (!how) return;
      for (const id of left) hs.pl[id].sc = (hs.pl[id].sc || 0) + (how === 'last' ? POINTS.last : POINTS.time);
      hs.ho = how === 'last' ? ['last', left[0]] : how === 'time' ? ['time', left.length] : ['none'];
      end(hs, how === 'none' ? '' : 'v');
      ballot(hs); hs.rem = hs.hv ? SHOW + 4 : SHOW;   // long enough to read three streets
    },
    bots(hs, ros, dt) {
      if (!engine.R) {
        hs.rem = Math.max(hs.rem, PRE); hs._.hoodWait = (hs._.hoodWait || 0) + dt;
        if (engine.state === 'failed') { if (hs._.hoodWait > 12) { ev(hs, ['jx']); H.toLobby(hs); return; } if (Date.now() - engine.at > 2500) prepare(); } else prepare();
        return;
      }
      const W = world(hs);
      if (!W) return;
      if (hs.ph === 'end') { inputs(hs, ros); count(hs, ros); }
      if (performance.now() - W.frameAt > 150) { advance(hs, dt); W.at = performance.now(); }
    },
    pub(hs, o) {
      for (const k of KEYS) delete o[k];
      if (hs.ph === 'lobby') return;
      o.hl = hs.hl;
      if (hs.ph === 'end') { o.ho = hs.ho; if (hs.hv) o.hv = hs.hv; }
      const W = hs._ && hs._.hood;
      if (!W || W.rd !== hs.rd) return;
      const men = {}, acks = {}, sim = W.sim, C = W.crane;
      for (const [id, q] of W.feeds) if (q.applied) acks[id] = q.applied;
      for (const [id, m] of sim.men) men[id] = J.packMan([...sim.feet(m), m.yaw, flags(W, m), m.spd, m.vy]);
      o.hw = [r3(sim.t), men, N.packShots(sim.shotList()), C ? [C.id, C.shots, r2(C.cool), C.prop, r3(C.yaw), r3(C.pitch)] : 0, W.mods, W.sounds.map(s => s.cue), acks, r2(W.clock), W.moved || ''];
      o.hb = W.blocks;
      Object.assign(o, slow(W));
    },
  };
  // ---------- the vote for the next street ----------
  // Three streets not seen lately and a wild card, while the result is up. Everybody has one vote and can change it. A
  // tie is drawn. Bots leave it to the people. With no votes, or one kind of street set in the lobby, there is none.
  function ballot(hs) {
    delete hs.hv; if (hs.cfg.hood.gm | 0 || hs.rd >= hs.cfg.hood.rounds) return;
    const last = hs._.hoodGames || []; hs.hv = { o: shuffle(N.GAMES.filter(g => !last.includes(g.k) && g.k !== (hs.hl && hs.hl.gm))).slice(0, 3).map(g => g.k).concat('?'), n: {} };
  }
  function count(hs, ros) { if (!hs.hv) return; const n = {}; for (const [, r] of ros) if (hs.hv.o.includes(r.jv)) n[r.jv] = (n[r.jv] || 0) + 1; if (JSON.stringify(n) !== JSON.stringify(hs.hv.n)) hs.hv = { o: hs.hv.o, n }; }
  function elect(hs) { const v = hs.hv; if (!v || !v.n || !Array.isArray(v.o)) return null; const top = Math.max(0, ...v.o.map(k => v.n[k] | 0)); return top ? N.GAME[pick(v.o.filter(k => (v.n[k] | 0) === top))] || null : null; }
  // What a moment of the world looks like, apart from where everybody is.
  const slow = W => ({
    hp: { p: N.packPlots(W.sim.plots), s: W.sea || 0, b: W.bar || 0 }, he: W.ev.map(e => [e.k, e.t0, e.t1, Object.assign({}, e.d)]),
    hi: people(W), hk: [...W.loot.values()].map(l => [l.id, l.k, l.p, l.x, l.z, l.t0, l.h || 0, N.LOOT[l.k] && N.LOOT[l.k].only ? l.by : '']), hf: [...W.sim.fly.values()],
  });
  function people(W) { const o = {}; for (const [id, m] of W.sim.men) { if (m.isle) continue; const t = W.sim.t, h = m.hook && t - m.hook[1] < .5 ? m.hook[0] : m.line && t - m.line[3] < .35 ? m.line.slice(0, 3) : ''; if (m.it || m.mo || m.on_ || h) o[id] = h ? [m.it, Math.ceil(m.n), m.mo, m.on_, h] : [m.it, Math.ceil(m.n), m.mo, m.on_]; } return o; }
  function flags(W, m) { const F = N.FLAGS, rope = W.sim.rope, t = W.sim.t; return (m.og ? 0 : F.AIR) | (m.hit > 0 ? F.HIT : 0) | (m.isle ? F.ISLE : 0) | (m.using ? F.BLOW : 0) | (m.crown ? F.CROWN : 0) | (t - (m.swung ?? -9) < .3 ? F.SWING : 0) | (rope && (rope.a === m || rope.b === m) ? F.TIED : 0) | (t - m.zapT < .5 ? F.ZAP : 0); }
  function inputs(hs, ros) {
    const W = world(hs);
    if (!W) return;
    for (const [id, r] of ros) {
      if (!W.sim.men.has(id) && !(W.crane && W.crane.id === id) && hs.pl[id]) join(W, id, [0, 0, 0], 0, true);
      const q = W.feeds.get(id);
      if (q && !r.me) { if (r.ji) feed(q, r.ji); else rest(q); }   // the host's own keys come in through own()
    }
  }

  H.addMode('hood', { name: 'Worst Neighbours Ever', map: N.MAPS[0], min: 2 }, { rounds: 5, time: 180, gm: 0 }, RULES);
  LM.hood = Object.assign(LM.hood || {}, { prepare, pump, step1: hs => { const W = world(hs); if (W) step(hs, W); return W; }, feed, read, blankFeed, packInput, dispose, BTN, POINTS, PRE, SHOW, KEYS, slow, flags, startEvent, roll, kit: K,
    own(hs, id, a) { const W = hs && hs._ && hs._.hood, q = W && W.feeds.get(id); if (q) feed(q, a); },
    world: hs => hs && hs._ && hs._.hood });
})();
