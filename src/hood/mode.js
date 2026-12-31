// Worst Neighbours Ever: the rules, the events, the bots and the physics world the host runs for everyone. Key `hood`.
//
// Everybody gets a log house on a plot of a floating island. Something goes wrong in the neighbourhood every few
// seconds, more often as the round goes on, and in the last minute the plots are repossessed one by one. Fall off and
// you are out; the last one standing wins. The host steps the world 60 times a second. Players send only what they
// press (`ji`, Chaos Jenga's format). The host publishes, next to the usual game state:
//   hl   { own: [player id per plot, '' for an empty one] }. The grid and every house follow from it (see sim.js)
//   hb   the houses: "mask|moved" (N.packHood). Sent again only when blocks go missing, or at most every 0.6 s while
//        things move, so it costs nothing on a quiet street
//   hw   [world time, { id: person }, props, [[plot, state, since, tip]], events, recent sounds,
//        { id: [input number, steps run with it] }, seconds of play, [gravity, grip], crane or 0,
//        blocks that changed since hb (N.packBlocks)]
//        an event is [key, start, end, ...what it needs] (see `wire` below)
//   ho   how the round ended: ['last', id] | ['time', n] | ['none']
(function () {
  'use strict';
  const LM = window.LM, H = LM.H, J = LM.Jenga, N = LM.Hood, S = N.S, DT = N.DT, clamp = J.clamp;
  const { ev, end, aliveIds, rand, shuffle } = H.kit;
  const PRE = 5, SHOW = 9;
  const POINTS = { survive: 3, last: 2, ko: 1, crown: 1 };
  const BTN = ['jump', 'act', 'run'];
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // ---------- the physics engine: the same Rapier the other physics modes use ----------
  const engine = N.engine = { R: null, state: 'idle', at: 0 };
  function prepare() {
    if (engine.R || engine.state === 'loading') return;
    engine.state = 'loading';
    LM.Brawl.loadRapier().then(R => { engine.R = R; engine.state = 'ready'; }, () => { engine.state = 'failed'; engine.at = Date.now(); });
  }

  // ---------- player input: [buttons, move x, move z, yaw, pitch, press counters, prop, input number] ----------
  const packInput = (i, n) => [BTN.reduce((b, k, j) => b | (i[k] ? 1 << j : 0), 0), r2(i.mx), r2(i.mz), r3(i.yaw), r3(i.pitch), BTN.reduce((b, _, j) => b | (n[j] & 7) << j * 3, 0), i.prop | 0];
  const blankFeed = () => ({ cur: N.blank(), seen: null, pend: [0, 0, 0], was: [0, 0, 0] });
  function feed(q, a) {
    if (!Array.isArray(a) || a.length < 7 || !a.every(v => typeof v === 'number' && isFinite(v))) return;
    if (a.length > 7 && a[7] !== q.seq) { q.seq = a[7]; q.age = 0; }
    const c = q.cur, L = Math.max(1, Math.hypot(a[1], a[2]));
    BTN.forEach((k, j) => { c[k] = a[0] >> j & 1; });
    c.mx = a[1] / L; c.mz = a[2] / L; c.yaw = a[3]; c.pitch = clamp(a[4], -1.5, 1.5); c.prop = clamp(a[6] | 0, 0, N.CRANE.length - 1);
    const n = a[5] | 0;
    if (q.seen !== null) for (let j = 0; j < 3; j++) q.pend[j] = Math.min(2, q.pend[j] + (((n >> j * 3) - (q.seen >> j * 3)) & 7));
    q.seen = n;
  }
  // i.tap: buttons pressed since last time, so a quick tap between two updates still lands
  function read(q) {
    const i = Object.assign({}, q.cur, { tap: {} }); if (q.seq !== undefined) q.applied = [q.seq, ++q.age];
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
    const w = Array.isArray(hs.hw) ? hs.hw : null, base = N.baseBlocks(L);
    const old = w && typeof hs.hb === 'string' ? { blocks: N.mergeBlocks(N.unpackHood(base, hs.hb), w[10]), shots: N.unpackShots(w[2]) } : null;   // a snapshot from the last host
    const W = { hs, rd: hs.rd, key: hs.map, L, acc: 0, feeds: new Map(), minds: new Map(), sounds: [], sn: 0, at: 0, frameAt: 0, clock: 0, ev: [], next: 9, deck: [], falls: null, crane: null, mods: [1, 1], started: 0, lastKey: '' };
    const sim = W.sim = new N.Sim(R, hs.map, L, old);
    if (old) {
      sim.t = +w[0] || 0; W.clock = +w[7] || 0; W.sn = (w[5] || []).reduce((m, s) => Math.max(m, s[0] | 0), 0);
      for (const p of Array.isArray(w[3]) ? w[3] : []) { const q = sim.plots[p[0]]; if (!q) continue; if (p[1] >= 2) { q.st = 1; sim.drop(p[0], p[3]); q.t0 = +p[2] || sim.t; } else { q.st = p[1]; q.t0 = +p[2] || 0; } }
      if (Array.isArray(w[8])) W.mods = [+w[8][0] || 1, +w[8][1] || 1];
      W.next = W.clock + 4;
    }
    for (const id in hs.pl) {
      const p = hs.pl[id], m = old && w[1] && J.unpackMan(w[1][id]);
      if (p.on === 0) continue;
      if (p.t === 'v' && p.al === 1) W.started++;
      const spot = m ? m.slice(0, 3) : Array.isArray(p.sp) ? [p.sp[0], p.sp[3] || .05, p.sp[1]] : [0, 0, 0];
      join(W, id, spot, m ? m[3] : 0, p.al !== 1 || !!(m && m[4] & N.FLAGS.ISLE));
    }
    if (old) for (const d of Array.isArray(w[4]) ? w[4] : []) restore(W, d);
    sim.tune(W.mods[0], W.mods[1]);
    delete hs.hw; delete hs.hb;
    wireBlocks(W, true);
    hs._.hood = current = W;
    return W;
  }
  function join(W, id, p, yaw, isle) {
    const m = W.sim.addMan(id, p, yaw);
    m.zapT = -9; m.still = 0; m.cool = 0;
    if (isle) W.sim.toIsland(m, W.sim.men.size);
    if (!W.feeds.has(id)) W.feeds.set(id, blankFeed());
    return m;
  }
  const world = hs => { const W = hs._ && hs._.hood; return W && W === current && W.rd === hs.rd && W.key === hs.map ? W : build(hs); };
  // People still in the round and on the island (not on the crane, not at the Motel).
  const living = W => [...W.sim.men.values()].filter(m => !m.isle && !m.out && W.hs.pl[m.id] && W.hs.pl[m.id].al === 1);
  const standing = W => W.sim.plots.filter(p => p.st === 0).map(p => p.i);
  const nameOf = (W, id) => (W.hs.pl[id] && W.hs.pl[id].nm) || 'Somebody';
  // A spot back in the neighbourhood: your own house if it is still there, else somebody else's.
  function home(W, id, n) {
    const pt = W.hs.pl[id] && W.hs.pl[id].pt, ok = standing(W);
    const i = ok.includes(pt) ? pt : ok.length ? pick(ok) : 0;
    return N.inside(W.L, i, n || 0);
  }

  // ---------- the events ----------
  // Each: ok(W) can it start now, start(W, e), tick(W, e) every step, stop(W, e), wire(e) for the snapshot,
  // load(W, e, rest) to carry on after a change of host.
  function hurt(W, m, amount) {
    const p = W.hs.pl[m.id];
    if (!p || !p.al || m.isle || W.hs.ph !== 'play') return;
    p.hp = Math.max(0, p.hp - amount);
    m.hit = Math.max(m.hit || 0, .28);
    if (!p.hp) {
      out(W.hs, W, m.id, W.sim.feet(m));
      if (W.sim.rope && [W.sim.rope.a,W.sim.rope.b].includes(m)) W.sim.untie();
      W.sim.toIsland(m, W.sim.men.size);
    }
  }
  const EV = {
    surge: {
      start(W,e) { e.beat = 0; },
      tick(W,e) {
        const beat = Math.floor((W.sim.t-e.t0)/3);
        if (beat <= e.beat) return;
        e.beat = beat;
        W.sim.cue('thump',[0,1,0],1);
        for (const m of living(W)) if (m.og) {
          W.sim.push(m,[0,8,0],.25); hurt(W,m,12);
        }
      },
      wire:e=>[e.beat], load(W,e,d){ e.beat=d[0]||0; }
    },
    acid: {
      start(W,e) { e.next=e.t0+4; },
      tick(W,e) {
        if (W.sim.t<e.next) return;
        e.next=W.sim.t+1;
        for(const m of living(W)) if(!W.sim.roofed(m,W.sim.feet(m))) hurt(W,m,6);
      },
      wire:e=>[e.next], load(W,e,d){e.next=d[0];}
    },
    mortar: {
      start(W,e) { e.mark=[]; e.next=e.t0+1; },
      tick(W,e) {
        const sim=W.sim;
        if(sim.t<e.next) return;
        if(e.mark.length) {
          const [x,z]=e.mark;
          sim.cue('boom',[x,1,z],1);
          sim.events.push({t:'boom',x,y:1,z});
          sim.blast([x,1,z],5,12,'',null,3);
          for(const m of living(W)){
            const p=sim.feet(m);
            if(Math.hypot(x-p[0],z-p[2])<3.5) hurt(W,m,22);
          }
        }
        const targets=living(W);
        e.mark=[]; e.next=sim.t+2.5;
        if(targets.length && e.next<e.t1){
          const p=sim.feet(pick(targets)); e.mark=[r2(p[0]),r2(p[2])];
        }
      },
      wire:e=>[e.next,e.mark], load(W,e,d){[e.next,e.mark]=d;}
    },
    hoa: {
      start(W, e) { const ok = Object.keys(N.RULES).filter(r => r !== W.lastRule && (r !== 'stayhome' || standing(W).length > 2)); e.rule = W.lastRule = pick(ok); e.zaps = []; e.say = N.RULES[e.rule]; },
      tick(W, e) {
        const sim = W.sim;
        if (sim.t < e.t0 + 3) return;   // the drone reads the notice out first
        for (const m of living(W)) {
          const p = sim.feet(m), i = m.in || N.blank(), pt = W.hs.pl[m.id].pt;
          m.still = m.spd < .6 && m.og ? m.still + DT : 0;
          let bad = false;
          if (e.rule === 'nojump') bad = m.ground > .13;
          else if (e.rule === 'move') bad = m.still > 1.6;
          else if (e.rule === 'nosprint') bad = i.run && m.og && m.spd > J.S.walk + .4;
          else if (e.rule === 'stayhome') bad = m.og && sim.plots[pt] && sim.plots[pt].st === 0 && sim.plotUnder(p) !== pt;
          else if (e.rule === 'indoors') bad = m.og && sim.t > e.t0 + 5 && !sim.roofed(m, p);
          if (!bad || sim.t - m.zapT < 2.4) continue;
          const a = Math.random() * 6.28; m.zapT = sim.t; m.still = 0;
          sim.push(m, [Math.cos(a) * 7, 6, Math.sin(a) * 7], .6);
          hurt(W,m,16); sim.cue('zap', [p[0], p[1] + 1, p[2]], 1); e.zaps.push([m.id, r2(sim.t)]); if (e.zaps.length > 4) e.zaps.shift();
        }
      },
      wire: e => [e.rule, e.zaps], load(W, e, d) { e.rule = N.RULES[d[0]] ? d[0] : 'nojump'; e.zaps = Array.isArray(d[1]) ? d[1] : []; e.say = N.RULES[e.rule]; },
    },
    termites: {
      start(W, e) { e.every = 0; },
      tick(W, e) {
        if ((e.every -= DT) > 0) return; e.every = .33;
        const sim = W.sim, all = [...sim.blocks.values()].filter(k => !(k.st & N.HALF) && sim.plots[k.plot] && sim.plots[k.plot].st < 2);
        if (!all.length) return;
        const near = Math.random() < .5 && living(W).map(m => sim.plotUnder(sim.feet(m))).filter(i => i >= 0), list = near && near.length ? all.filter(k => near.includes(k.plot)) : all;
        sim.harm(pick(list.length ? list : all));
      },
    },
    sale: {
      start(W, e) { e.every = .4; },
      tick(W, e) {
        if ((e.every -= DT) > 0) return; e.every = .45;
        const sim = W.sim, men = living(W), L = W.L;
        let x, z;
        if (men.length && Math.random() < .65) { const p = sim.feet(pick(men)); x = p[0] + rand(-2.5, 2.5); z = p[2] + rand(-2.5, 2.5); } else { x = rand(-L.hx + 1, L.hx - 1); z = rand(-L.hz + 1, L.hz - 1); }
        const s = sim.addShot(pick(N.SALE), [x, rand(20, 27), z], [rand(-1, 1), -5, rand(-1, 1)], null, undefined, .4);
        s.body.setAngvel({ x: rand(-3, 3), y: rand(-3, 3), z: rand(-3, 3) }, true);
      },
    },
    tornado: {
      start(W, e) {
        const L = W.L, a = Math.random() * 6.28, R = Math.hypot(L.hx, L.hz) + 5, turn = rand(-.7, .7);
        e.d = [7, r2(Math.cos(a) * R), r2(Math.sin(a) * R), r2(-Math.cos(a + turn) * R), r2(-Math.sin(a + turn) * R), r2(rand(2, 5))];
        W.sim.cue('wind', [0, 4, 0], 1);
      },
      tick(W, e) { const k = (W.sim.t - e.t0) / (e.t1 - e.t0), [x, z] = N.twisterAt(e.d, k); W.sim.twist(x, z, e.d[0] * (k < .1 ? k * 10 : k > .9 ? (1 - k) * 10 : 1)); },
      wire: e => e.d, load(W, e, d) { e.d = d.slice(0, 6).map(Number); },
    },
    blower: { start() { }, tick() { } },   // the act button turns into a blower while this runs (see step)
    noisy: {
      ok: W => living(W).length > 1,
      start(W, e) { e.a = pick(living(W)).id; e.beat = W.sim.t + 1; e.say = N.EVENTS.noisy.say.replace('{a}', nameOf(W, e.a)); },
      tick(W, e) {
        const sim = W.sim, m = sim.men.get(e.a);
        if (!m || m.out || m.isle) { e.t1 = sim.t; return; }
        if (sim.t < e.beat) return; e.beat = sim.t + 1.6;
        const p = sim.feet(m); sim.blast([p[0], p[1] + .5, p[2]], 9, 11, e.a, m, 0); sim.cue('thump', p, 1); e.last = r2(sim.t);
      },
      wire: e => [e.a, e.last || 0], load(W, e, d) { e.a = String(d[0]); e.last = +d[1] || 0; e.beat = W.sim.t + 1; },
    },
    parcel: {
      ok: W => living(W).length > 1 && !W.crane,
      start(W, e) { e.holder = pick(living(W)).id; e.shot = -1; e.last = e.holder; e.lastT = W.sim.t; e.say = N.EVENTS.parcel.say.replace('{a}', nameOf(W, e.holder)); },
      tick(W, e) {
        const sim = W.sim;
        if (e.holder) {
          const m = sim.men.get(e.holder);
          if (!m || m.out || m.isle) { e.holder = ''; e.t1 = sim.t; return; }
          if (m.in && m.in.tap && m.in.tap.act && sim.t - e.lastT > .25) {   // throw it where you are looking
            const p = sim.feet(m), d = J.dir(m.in.yaw, clamp(m.in.pitch, -.2, .7) + .35), v = m.body.linvel();
            const s = sim.addShot(N.PROP.parcel, [p[0] + d[0] * .7, p[1] + 1.9, p[2] + d[2] * .7], [d[0] * 13 + v.x * .5, d[1] * 13 + 2, d[2] * 13 + v.z * .5]);
            s.keep = true; s.by = e.holder; e.shot = s.id; e.last = e.holder; e.lastT = sim.t; e.holder = ''; sim.cue('launch', p, .5);
          }
        } else {
          const s = sim.shots.get(e.shot);
          if (!s) { e.t1 = sim.t; return; }
          const t = s.body.translation();
          if (sim.t - e.lastT > .5 && s.v < 7) for (const m of living(W)) { const p = sim.feet(m); if (Math.hypot(p[0] - t.x, p[1] + .8 - t.y, p[2] - t.z) < 1.3 && (m.id !== e.last || sim.t - e.lastT > 1.2)) { sim.dropShot(s); e.holder = m.id; e.shot = -1; e.lastT = sim.t; sim.cue('pick', p, .8); break; } }
        }
        if (sim.t >= e.t1 - DT) {   // boom
          const m = e.holder && sim.men.get(e.holder), s = sim.shots.get(e.shot), t = m ? sim.feet(m) : s ? [s.body.translation().x, s.body.translation().y, s.body.translation().z] : null;
          if (s) sim.dropShot(s);
          if (t) { sim.blast([t[0], t[1] + (m ? .8 : 0), t[2]], 6.5, 15, m ? '' : e.last, null, 3.2); sim.cue('boom', t, 1); sim.events.push({ t: 'boom', x: t[0], y: t[1], z: t[2] }); }
          e.holder = ''; e.shot = -1;
        }
      },
      wire: e => [e.holder || '', e.shot, e.last || ''], load(W, e, d) { e.holder = String(d[0] || ''); e.shot = d[1] | 0; e.last = String(d[2] || ''); e.lastT = W.sim.t; },
    },
    feud: {
      ok: W => living(W).length > 1,
      start(W, e) { const men = shuffle(living(W)); e.a = men[0].id; e.b = men[1].id; W.sim.tie(men[0], men[1], 4.5); e.say = N.EVENTS.feud.say.replace('{a}', nameOf(W, e.a)).replace('{b}', nameOf(W, e.b)); },
      tick(W, e) { const a = W.sim.men.get(e.a), b = W.sim.men.get(e.b); if (!a || !b || a.out || b.out || a.isle || b.isle || !W.sim.rope) e.t1 = W.sim.t; },
      stop(W) { W.sim.untie(); },
      wire: e => [e.a, e.b], load(W, e, d) { e.a = String(d[0]); e.b = String(d[1]); const a = W.sim.men.get(e.a), b = W.sim.men.get(e.b); if (a && b) W.sim.tie(a, b, 4.5); },
    },
    swap: {
      ok: W => living(W).length > 1 && standing(W).length > 1,
      start(W) {
        const sim = W.sim, lots = shuffle(standing(W)), owners = W.L.own.slice();
        // Rotate deeds as one permutation, including vacant lots.
        lots.forEach((to,i) => {
          const id = W.L.own[lots[(i+1)%lots.length]];
          owners[to] = id;
          if (!id || !W.hs.pl[id]) return;
          W.hs.pl[id].pt = to;
          const m = sim.men.get(id);
          if (!m || m.isle || m.out) return;
          const p=N.inside(W.L,to,0);
          sim.place(m,p,Math.random()*6.28); sim.cue('pick',p,1);
        });
        W.L.own = owners;
        W.hs.hl = {own:owners.slice()};
      },
    },
    king: {
      start(W, e) { e.plot = pick(standing(W)); e.pts = {}; },
      tick(W, e) {
        const sim = W.sim;
        if (!sim.plots[e.plot] || sim.plots[e.plot].st >= 2) { e.t1 = sim.t; return; }
        for (const m of living(W)) {
          m.crown = sim.plotUnder(sim.feet(m)) === e.plot;
          if (!m.crown) continue;
          e.pts[m.id] = (e.pts[m.id] || 0) + DT;
          if (e.pts[m.id] >= 4) { e.pts[m.id] -= 4; const p = W.hs.pl[m.id]; if (p && W.hs.ph === 'play') { p.sc = (p.sc || 0) + POINTS.crown; p.hp=Math.min(100,p.hp+12); } }
        }
      },
      stop(W) { for (const m of W.sim.men.values()) m.crown = false; },
      wire: e => [e.plot], load(W, e, d) { e.plot = d[0] | 0; e.pts = {}; },
    },
    permit: {
      ok: W => !W.crane && living(W).length > 1,
      start(W, e) {
        const sim = W.sim, m = pick(living(W).filter(m => !(sim.rope && (sim.rope.a === m || sim.rope.b === m)))) || pick(living(W));
        const p = sim.feet(m); sim.dropMan(m);
        W.crane = { id: m.id, shots: 3, cool: 1, prop: 0, yaw: 0, pitch: -.45, back: p };
        e.a = m.id; e.say = N.EVENTS.permit.say.replace('{a}', nameOf(W, e.a));
      },
      tick(W, e) {
        const sim = W.sim, C = W.crane, pl = C && W.hs.pl[C.id];
        if (!C || !pl || pl.al !== 1 || pl.on === 0) { e.t1 = sim.t; return; }
        const i = C.in || N.blank();
        C.yaw = clamp(Math.atan2(Math.sin(i.yaw), Math.cos(i.yaw)), -1, 1); C.pitch = clamp(i.pitch, -1, .15); C.prop = clamp(i.prop | 0, 0, N.CRANE.length - 1);
        C.cool = Math.max(0, C.cool - DT);
        if (i.tap && i.tap.act && C.cool <= 0 && C.shots > 0 && W.hs.ph === 'play') {
          const type = N.CRANE[C.prop], d = N.PROPS[type], at = N.aim(sim.list(), W.L, C.yaw, C.pitch), a = [W.L.crane.x, W.L.crane.y - .5, W.L.crane.z - 2.4];
          const s = sim.addShot(type, a, J.lob(a, at.p, d.v * .8, sim.K.g), null, undefined, .5);
          s.by = C.id; s.body.setAngvel({ x: rand(-2, 2), y: rand(-2, 2), z: rand(-2, 2) }, true);
          C.shots--; C.cool = 1.4; sim.cue('launch', a, 1);
          if (!C.shots) e.t1 = Math.min(e.t1, sim.t + 2.5);
        }
      },
      stop(W) {
        const C = W.crane; W.crane = null;
        if (!C || !W.hs.pl[C.id] || W.hs.pl[C.id].on === 0) return;
        const m = join(W, C.id, home(W, C.id, 2), 0, W.hs.pl[C.id].al !== 1); m.ground = .2;
      },
      wire: e => { return [e.a]; }, load(W, e, d) { e.a = String(d[0]); e.t1 = W.sim.t; },   // a new host ends the permit early
    },
    reno: {
      start(W, e) {
        const sim = W.sim, count = {};
        for (const k of sim.blocks.values()) if (sim.plots[k.plot].st === 0) count[k.plot] = (count[k.plot] || 0) + 1;
        const list = Object.keys(count).filter(k => count[k] >= 8).map(Number);
        e.plot = list.length ? pick(list) : pick(standing(W)); e.at = sim.t + 1.6; e.done = false; sim.cue('creak', [W.L.plots[e.plot].x, 2, W.L.plots[e.plot].z], 1);
        const own = W.L.own[e.plot]; e.say = own ? N.EVENTS.reno.say.replace('{a}', nameOf(W, own)) : 'The empty house was built on the cheap';
      },
      tick(W, e) {
        const sim = W.sim;
        if (e.done || sim.t < e.at) return;
        e.done = true;
        const h = W.L.plots[e.plot].home;
        for (const k of [...sim.blocks.values()]) {
          if (k.plot !== e.plot) continue;
          if (!(k.st & N.HALF) && (k.st >> 2 & 7) < 4 && Math.random() < .3) { k.st |= 1; sim.snap(k); continue; }
          const t = k.body.translation(), dx = t.x - h[0], dz = t.z - h[1], L = Math.hypot(dx, dz) || 1, roof = (k.st >> 2 & 7) >= 4;
          if (!(k.st & N.HALF)) k.st |= 1;
          sim.kick(k, roof ? [rand(-1.5, 1.5), -2, rand(-1.5, 1.5)] : [dx / L * rand(2.5, 4.5), rand(.5, 2), dz / L * rand(2.5, 4.5)]);
          k.body.setAngvel({ x: rand(-1.5, 1.5), y: rand(-1, 1), z: rand(-1.5, 1.5) }, true);
        }
        sim.cue('rumble', [h[0], 2, h[1]], 1);
      },
      wire: e => [e.plot, r2(e.at)], load(W, e, d) { e.plot = d[0] | 0; e.at = +d[1] || 0; e.done = W.sim.t > e.at; },
    },
    sprinkler: { start() { }, tick() { } },
    moon: { start() { }, tick() { } },
    evict: { start() { }, tick() { } },
  };
  // Mild ones first, so the street has a moment to get to know itself.
  const OPENERS = ['mortar','surge','acid','sale','hoa','tornado'];
  function startEvent(W, k, t1) {
    const sim = W.sim, D = N.EVENTS[k], e = { k, t0: sim.t, t1: t1 || sim.t + D.d, say: D.say || '' };
    EV[k].start(W, e);
    W.ev.push(e); W.lastKey = k;
    sim.cue(k === 'evict' ? 'rumble' : 'creak', [0, 6, 0], .7);
    return e;
  }
  function nextEvent(W) {
    const busy = new Set(W.ev.map(e => e.k));
    if (!W.deck.length) W.deck = shuffle(Object.keys(EV).filter(k => k !== 'evict'));
    const first = !W.lastKey, ok = k => !busy.has(k) && k !== W.lastKey && (!EV[k].ok || EV[k].ok(W)) && (!first || OPENERS.includes(k));
    const i = W.deck.findIndex(ok);
    if (i < 0) return null;
    const k = W.deck.splice(i, 1)[0];
    return startEvent(W, k);
  }
  function restore(W, d) {
    if (!Array.isArray(d) || !EV[d[0]] || !N.EVENTS[d[0]]) return;
    const e = { k: d[0], t0: +d[1] || W.sim.t, t1: +d[2] || W.sim.t, say: N.EVENTS[d[0]].say || '' };
    if (EV[e.k].load) EV[e.k].load(W, e, d.slice(3)); else if (EV[e.k].start && ['termites', 'sale'].includes(e.k)) EV[e.k].start(W, e);
    if (e.k === 'evict') W.falls = W.falls || plan(W);
    W.ev.push(e);
  }
  const wire = e => [e.k, r2(e.t0), r2(Math.min(e.t1, 9999)), ...(EV[e.k].wire ? EV[e.k].wire(e) : [])];
  // The finale's order: every plot but one goes, the last a few seconds before the end.
  function plan(W) {
    const T = W.hs.cfg.hood.time, fin = finale(T), sim = W.sim, ok = sim.plots.filter(p => p.st === 0).map(p => p.i), order = shuffle(ok).slice(0, Math.max(0, ok.length - 1));
    const from = Math.max(W.clock + 1, fin + 2), gap = order.length ? Math.max(3.5, (T - 4 - from) / order.length) : 0;
    return order.map((i, n) => ({ i, warn: from + n * gap, fall: from + n * gap + 3 }));
  }
  const finale = T => Math.max(T * .5, T - 60);
  const restTime = 6;

  function out(hs, W, id, p, cause='hp') {
    const pl = hs.pl[id], m = W.sim.men.get(id);
    if (!pl || pl.al !== 1 || pl.t !== 'v') return;
    pl.al = 0; pl.hp = 0;
    const by = m && m.by && W.sim.t - m.byT < 7 && hs.pl[m.by] ? m.by : '';
    if (by) hs.pl[by].sc = (hs.pl[by].sc || 0) + POINTS.ko;
    ev(hs, ['k', id, by, r2(p[0]), r2(p[1]), r2(p[2]), cause]);
  }
  function step(hs, W) {
    const sim = W.sim, live = hs.ph === 'play', T = hs.cfg.hood.time;
    for (const [id, m] of [...sim.men]) {
      const p = hs.pl[id];
      if (!p || p.on === 0) { if (!hs.bots[id]) { sim.dropMan(m); W.feeds.delete(id); } continue; }
      m.in = hs.bots[id] ? think(hs, W, id, m) : read(W.feeds.get(id));
    }
    if (W.crane) W.crane.in = hs.bots[W.crane.id] ? operate(hs, W, W.crane) : W.feeds.get(W.crane.id) ? read(W.feeds.get(W.crane.id)) : N.blank();
    // the act button: a leaf blower while that event runs, or a throw while you hold the parcel
    const blowing = W.ev.some(e => e.k === 'blower'), parcel = W.ev.find(e => e.k === 'parcel');
    for (const m of sim.men.values()) {
      m.cool = Math.max(0, m.cool - DT); m.blowing = false;
      if (m.isle || m.out || !live || !m.in || (parcel && parcel.holder === m.id)) continue;
      if (blowing) { if (m.in.act) { sim.blow(m, m.in.yaw); m.blowing = true; if (sim.t - (m.blewSay || -9) > .6) { m.blewSay = sim.t; sim.cue('blow', sim.feet(m), .7); } } }
    }
    if (live) {
      W.clock += DT;
      if (W.clock >= finale(T) && !W.ev.length && W.clock >= W.next) { startEvent(W, 'evict', sim.t + Math.max(5, T - W.clock) + 20); W.falls = plan(W); }
      for (const f of W.falls || []) {
        const p = sim.plots[f.i];
        if (p.st === 0 && W.clock >= f.warn) { p.st = 1; p.t0 = sim.t; sim.cue('creak', [W.L.plots[f.i].x, 1, W.L.plots[f.i].z], 1); }
        if (p.st === 1 && W.clock >= f.fall) sim.drop(f.i);
      }
      if (W.clock >= W.next && !W.ev.length && W.clock < finale(T)-restTime-9) {
        const event=nextEvent(W);
        if(event) event.t1=Math.min(event.t1,sim.t+finale(T)-W.clock-restTime);
        W.next=event ? finale(T) : W.clock+1;
      }
    }
    for (const e of W.ev) if (EV[e.k].tick) EV[e.k].tick(W, e);
    for (const e of W.ev.filter(e => sim.t >= e.t1 || !live && e.k !== 'evict')) { if (EV[e.k].stop) EV[e.k].stop(W, e); W.ev.splice(W.ev.indexOf(e), 1); W.next=W.clock+restTime; }
    const mods = [W.ev.some(e => e.k === 'moon') ? .32 : 1, W.ev.some(e => e.k === 'sprinkler') ? .2 : 1];
    if (mods[0] !== W.mods[0] || mods[1] !== W.mods[1]) { W.mods = mods; sim.tune(mods[0], mods[1]); }
    sim.step();
    for (const e of sim.events) {
      if (e.t === 'cue') W.sounds.push({ time: sim.t, cue: [++W.sn, e.k, r2(e.x), r2(e.y), r2(e.z), r2(e.v)] });
      else if (e.t === 'snap' || e.t === 'boom' || e.t === 'poof') W.sounds.push({ time: sim.t, cue: [++W.sn, { snap: 99, boom: 98, poof: 97 }[e.t], r2(e.x), r2(e.y), r2(e.z), 1] });
      else if (e.t === 'hit') {
        const m=sim.men.get(e.who);
        if(m && sim.t-(m.bonkAt ?? -10)>.85){m.bonkAt=sim.t;hurt(W,m,14);}
      }
      else if (e.t === 'fall') {
        const m = sim.men.get(e.who);
        if (sim.rope && (sim.rope.a === m || sim.rope.b === m)) sim.untie();
        if (live && !m.isle) out(hs,W,e.who,e.p,'fall');
        m.out = false; m.by = '';
        if ((live || hs.ph === 'pre') && hs.pl[e.who] && hs.pl[e.who].al === 1) sim.place(m, home(W, e.who, 1), 0); else sim.toIsland(m, sim.men.size);   // before Go you get another try
      }
    }
    sim.events.length = 0;
    while (W.sounds.length && (sim.t - W.sounds[0].time > .5 || W.sounds.length > 20)) W.sounds.shift();
    for (const id in hs.bots) { const m = sim.men.get(id), q = hs.bots[id]; if (m) { [q.x, q.y, q.z] = sim.feet(m); q.yaw = m.yaw; q.vy = 0; } }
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
  // The houses on the wire: a baseline (hb) and, every snapshot, the blocks that moved since it (hw[10]). The baseline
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

  // ---------- bots ----------
  // They keep to solid ground away from the edges, go indoors or stay home when the HOA says so, get away from
  // twisters and plots that are about to go, throw the parcel at somebody, and use the leaf blower.
  const safeAt = (W, x, z, edge) => { for (const [dx, dz] of [[0, 0], [edge, 0], [-edge, 0], [0, edge], [0, -edge]]) { const i = N.plotAt(W.L, x + dx, z + dz); if (i < 0 || W.sim.plots[i].st !== 0) return false; } return true; };
  const inHouse = (W, i, p) => { const h = W.L.plots[i] && W.L.plots[i].home; return !!h && Math.abs(p[0] - h[0]) < S.A - .2 && Math.abs(p[2] - h[1]) < S.A - .2; };
  const near = (W, m, list) => { const p = W.sim.feet(m); let best = null, bd = 1e9; for (const o of list) { if (o === m) continue; const q = W.sim.feet(o), d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (d < bd) { bd = d; best = o; } } return best ? { m: best, d: bd } : null; };
  const face = (p, q) => Math.atan2(-(q[0] - p[0]), -(q[2] - p[2]));
  function think(hs, W, id, m) {
    const sim = W.sim, i = N.blank(); i.yaw = m.yaw; i.tap = {};
    let a = W.minds.get(id);
    if (!a) W.minds.set(id, a = { wait: rand(0, .4), goal: null, aggro: rand(.15, .6), greed: Math.random(), stuck: 0, hold: 0, nerve: rand(.4, .9) });
    const p = sim.feet(m);
    if (m.isle || hs.ph !== 'play' && hs.ph !== 'pre') { if ((a.wait -= DT) < 0) { a.wait = rand(1, 3); a.idle = Math.random() < .5 ? rand(-3, 3) : null; } if (a.idle != null) { i.mx = Math.cos(a.idle) * .4; i.mz = Math.sin(a.idle) * .4; if (Math.hypot(p[0] - S.isle.x, p[2] - S.isle.z) > 3.5) { i.mx = (S.isle.x - p[0]) * .15; i.mz = (S.isle.z - p[2]) * .15; } } return i; }
    if (hs.ph === 'pre') return i;
    const men = living(W), hoa = W.ev.find(e => e.k === 'hoa' && sim.t > e.t0 + 1), rule = hoa && hoa.rule, tw = W.ev.find(e => e.k === 'tornado');
    const parcel = W.ev.find(e => e.k === 'parcel'), king = W.ev.find(e => e.k === 'king'), blowing = W.ev.some(e => e.k === 'blower');
    const here = sim.plotUnder(p), pt = hs.pl[id].pt;
    a.wait -= DT;
    if (a.wait <= 0) {
      a.wait = rand(.2, .35);
      const ok = standing(W), my = ok.includes(pt) ? pt : -1;
      let goal = null, why = '';
      // 1. the ground is going: get to the nearest solid plot
      if (here < 0 || sim.plots[here].st !== 0) { let bd = 1e9; for (const j of ok) { const P = W.L.plots[j], d = Math.hypot(P.x - p[0], P.z - p[2]); if (d < bd) { bd = d; goal = [P.x + (p[0] - P.x) * .3, P.z + (p[2] - P.z) * .3]; } } why = 'flee'; }
      // 2. a twister nearby: run from it
      if (!goal && tw) { const [x, z] = N.twisterAt(tw.d, (sim.t - tw.t0) / (tw.t1 - tw.t0)), d = Math.hypot(p[0] - x, p[2] - z); if (d < 12) { const L = d || 1; goal = [p[0] + (p[0] - x) / L * 6, p[2] + (p[2] - z) / L * 6]; why = 'twister'; } }
      const strike=W.ev.find(e=>e.k==='mortar' && e.mark.length);
      if (!goal && strike && Math.hypot(p[0]-strike.mark[0],p[2]-strike.mark[1])<4) {
        // Try escape routes away from the impact, avoiding missing plots.
        for(let n=0;n<8;n++){
          const angle=n*Math.PI/4, x=p[0]+Math.cos(angle)*5,z=p[2]+Math.sin(angle)*5;
          if(Math.hypot(x-strike.mark[0],z-strike.mark[1])>4 && safeAt(W,x,z,.8)){
            goal=[x,z]; why='dodge'; break;
          }
        }
      }
      // 3. what the HOA wants
      if (!goal && (rule === 'indoors' || W.ev.some(e=>e.k==='acid'))) { let bd = 1e9; for (const j of ok) { const h = W.L.plots[j].home, d = Math.hypot(h[0] - p[0], h[1] - p[2]); if (d < bd && sim.roofed(m, [h[0], p[1], h[1]])) { bd = d; goal = [h[0], h[1], j]; } } why = 'house'; }
      if (!goal && rule === 'stayhome' && my >= 0 && here !== my) { goal = [W.L.plots[my].home[0], W.L.plots[my].home[1] + W.L.plots[my].face * 4]; why = 'home'; }
      // 4. the crown
      if (!goal && king && ok.includes(king.plot) && a.greed > .4) { const P = W.L.plots[king.plot]; goal = [P.x + rand(-2, 2), P.z + W.L.plots[king.plot].face * 3 + rand(-1, 1)]; why = 'crown'; }
      // 5. otherwise potter about on this plot, mostly indoors
      if (!goal) {
        const at = here >= 0 ? here : my >= 0 ? my : ok[0];
        if (a.goal && a.why === 'potter' && Math.random() < .85 && !(rule === 'move' && Math.hypot(a.goal[0] - p[0], a.goal[1] - p[2]) < .8)) goal = a.goal;
        else if (at !== undefined) { const P = W.L.plots[at], inside = Math.random() < .6; goal = inside ? [P.home[0] + rand(-1.6, 1.6), P.home[1] + rand(-1.6, 1.6), at] : [P.x + rand(-4, 4), P.z + P.face * rand(2.5, 4.5)]; }
        why = 'potter';
      }
      a.goal = goal; a.why = why;
    }
    // walking there, through the door when the goal is inside a house
    const g = a.goal;
    if (g) {
      let tx = g[0], tz = g[1];
      const j = g[2] !== undefined ? g[2] : -1, Pj = j >= 0 && W.L.plots[j];
      if (Pj && inHouse(W, j, [tx, 0, tz]) && !inHouse(W, j, p)) { const door = [Pj.home[0], Pj.home[1] + Pj.face * (S.A + 1.1)]; if (Math.hypot(door[0] - p[0], door[1] - p[2]) > .9 && Math.abs(p[0] - Pj.home[0]) > .5) { tx = door[0]; tz = door[1]; } else { tx = Pj.home[0]; tz = Pj.home[1]; } }
      else if (here >= 0 && inHouse(W, here, p) && !(j === here && inHouse(W, j, [g[0], 0, g[1]]))) { const P = W.L.plots[here]; if (Math.abs(p[0] - P.home[0]) > .45) { tx = P.home[0]; tz = p[2]; } else { tx = P.home[0]; tz = P.home[1] + P.face * (S.A + 1.5); } }
      const dx = tx - p[0], dz = tz - p[2], L = Math.hypot(dx, dz);
      if (L > .4) {
        i.mx = dx / L; i.mz = dz / L; i.run = L > 3 && a.why !== 'potter' ? 1 : 0;
        // never walk off an edge: check half a stride ahead
        if (a.why !== 'flee' && !safeAt(W, p[0] + i.mx * 1.1, p[2] + i.mz * 1.1, .9)) { i.mx = i.mz = 0; a.goal = null; }
        if (m.og && m.spd < .35 && (i.mx || i.mz)) { if ((a.stuck += DT) > .7) { a.stuck = 0; if (rule !== 'nojump') i.jump = 1; if (Math.random() < .5) a.goal = null; } } else a.stuck = 0;
      }
    }
    // the edge itself: if the ground ahead is gone, back off whatever else is going on
    const v = m.body.linvel(), sp = Math.hypot(v.x, v.z);
    if (m.og && sp > 1 && !safeAt(W, p[0] + v.x * .35, p[2] + v.z * .35, .4) && safeAt(W, p[0] - v.x * .3, p[2] - v.z * .3, .4)) { i.mx = -v.x / sp; i.mz = -v.z / sp; i.run = 1; }
    if (!m.og && here < 0) { const P = W.L.plots[standing(W)[0]]; if (P) { const dx = P.x - p[0], dz = P.z - p[2], L = Math.hypot(dx, dz) || 1; i.mx = dx / L; i.mz = dz / L; } }
    if (rule === 'nosprint') i.run = 0;
    const grid=W.ev.find(e=>e.k==='surge');
    if(grid && (sim.t-grid.t0)%3>2.72 && m.og && a.nerve>.52) i.jump=1;
    if (rule === 'nojump') i.jump = 0;
    if (rule === 'move' && !i.mx && !i.mz) { const t = sim.t * .9 + id.length; i.mx = Math.cos(t) * .6; i.mz = Math.sin(t) * .6; if (!safeAt(W, p[0] + i.mx * 1.2, p[2] + i.mz * 1.2, .9)) { i.mx = -i.mx; i.mz = -i.mz; } }
    // hands: throw the parcel, or use the blower
    const o = near(W, m, men);
    if (parcel && parcel.holder === id) { if ((a.hold += DT) > rand(1, 2.5) && o) { i.yaw = face(p, sim.feet(o.m)); i.pitch = clamp((o.d - 6) / 30, -.1, .4); i.act = 1; i.tap.act = 1; a.hold = 0; } }
    else if (blowing) { if (o && o.d < 8) { i.yaw = face(p, sim.feet(o.m)); i.act = Math.random() < .9 ? 1 : 0; } }
    if (!i.act) a.hold = parcel && parcel.holder === id ? a.hold : 0;
    if (i.mx || i.mz) { if (!i.act) i.yaw = Math.atan2(-i.mx, -i.mz); }
    return i;
  }
  // A bot with a demolition permit: aims at the busiest house and fires.
  function operate(hs, W, C) {
    const sim = W.sim, i = N.blank(); i.tap = {};
    let a = W.minds.get('crane:' + C.id);
    if (!a || a.round !== C) { a = { round: C, wait: rand(1, 2), target: null }; W.minds.set('crane:' + C.id, a); }
    if (!a.target || (a.wait -= DT) < -2) {
      const count = {}; for (const m of living(W)) { const j = sim.plotUnder(sim.feet(m)); if (j >= 0) count[j] = (count[j] || 0) + 1; }
      const best = Object.keys(count).sort((x, y) => count[y] - count[x])[0], P = W.L.plots[best !== undefined ? +best : pick(standing(W)) || 0];
      a.target = [P.home[0] + rand(-1.5, 1.5), 1.2 + rand(0, 1.5), P.home[1] + rand(-1.5, 1.5)]; a.prop = Math.floor(Math.random() * N.CRANE.length);
      if (a.wait < -2) a.wait = rand(.8, 1.6);
    }
    const o = W.L.crane.eye, d = a.target.map((v, k) => v - o[k]);
    i.yaw = Math.atan2(-d[0], -d[2]); i.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); i.prop = a.prop;
    if (a.wait <= 0 && C.cool <= 0) { i.act = 1; i.tap.act = 1; a.target = null; a.wait = rand(.5, 1.2); }
    return i;
  }

  // ---------- the rules ----------
  const RULES = {
    rounds: hs => hs.cfg.hood.rounds, pre: () => PRE, play: hs => hs.cfg.hood.time,
    lobby() { if (current) dispose(); if (engine.state === 'idle') prepare(); },
    assign(hs, ids) {
      dispose(); prepare();
      delete hs.hw; delete hs.hb; delete hs.ho;
      hs._.hoodWait = 0;
      // Past twelve the rest watch from the Motel, and the places move along each round.
      const n = hs.order.length, turn = hs.order.map((_, i) => hs.order[(hs.rd - 1 + i) % n]).filter(id => ids.includes(id)), play = turn.slice(0, S.MAX);
      const L = N.layout(play.length), plots = shuffle(L.plots.map(p => p.i)), own = L.plots.map(() => '');
      play.forEach((id, k) => { own[plots[k]] = id; });
      hs.hl = { own };
      turn.forEach((id, k) => {
        const p = hs.pl[id];
        if (k >= S.MAX) { p.t = ''; p.al = 0; delete p.sp; delete p.pt; return; }
        p.t = 'v'; p.hp = 100; p.pt = plots[k];
        const s = N.inside(L, plots[k], 0);
        p.sp = [r2(s[0]), r2(s[2]), 0, r2(s[1])];
        if (hs.bots[id]) Object.assign(hs.bots[id], { x: s[0], y: s[1], z: s[2], yaw: 0, vy: 0, m: '', r: 0 });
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
      for (const id of left) hs.pl[id].sc = (hs.pl[id].sc || 0) + POINTS.survive + (how === 'last' ? POINTS.last : 0);
      hs.ho = how === 'last' ? ['last', left[0]] : how === 'time' ? ['time', left.length] : ['none'];
      end(hs, how === 'none' ? '' : 'v');
      hs.rem = SHOW;
    },
    bots(hs, ros, dt) {
      if (!engine.R) {
        hs.rem = Math.max(hs.rem, PRE); hs._.hoodWait = (hs._.hoodWait || 0) + dt;
        if (engine.state === 'failed') { if (hs._.hoodWait > 12) { ev(hs, ['jx']); H.toLobby(hs); return; } if (Date.now() - engine.at > 2500) prepare(); } else prepare();
        return;
      }
      const W = world(hs);
      if (!W) return;
      if (hs.ph === 'end') inputs(hs, ros);
      if (performance.now() - W.frameAt > 150) { advance(hs, dt); W.at = performance.now(); }
    },
    pub(hs, o) {
      for (const k of ['hw', 'hb', 'ho', 'hl']) delete o[k];
      if (hs.ph === 'lobby') return;
      o.hl = hs.hl;
      if (hs.ph === 'end') o.ho = hs.ho;
      const W = hs._ && hs._.hood;
      if (!W || W.rd !== hs.rd) return;
      const F = N.FLAGS, men = {}, acks = {}, sim = W.sim, parcel = W.ev.find(e => e.k === 'parcel'), rope = sim.rope;
      for (const [id, q] of W.feeds) if (q.applied) acks[id] = q.applied;
      for (const [id, m] of sim.men) men[id] = J.packMan([...sim.feet(m), m.yaw, (m.og ? 0 : F.AIR) | (m.hit > 0 ? F.HIT : 0) | (m.isle ? F.ISLE : 0) | (m.blowing ? F.BLOW : 0) | (m.crown ? F.CROWN : 0) | (parcel && parcel.holder === id ? F.PARCEL : 0) | (rope && (rope.a === m || rope.b === m) ? F.TIED : 0) | (sim.t - m.zapT < .5 ? F.ZAP : 0), m.spd, m.vy]);
      const plots = sim.plots.filter(p => p.st > 0).map(p => [p.i, p.st, r2(p.t0), r2(p.ax)]);
      const C = W.crane, crane = C ? [C.id, C.shots, r2(C.cool), C.prop, r3(C.yaw), r3(C.pitch)] : 0;
      o.hw = [r3(sim.t), men, N.packShots(sim.shotList()), plots, W.ev.map(wire), W.sounds.map(s => s.cue), acks, r2(W.clock), W.mods, crane, W.moved || ''];
      o.hb = W.blocks;
    },
  };
  function inputs(hs, ros) {
    const W = world(hs);
    if (!W) return;
    for (const [id, r] of ros) {
      if (!W.sim.men.has(id) && !(W.crane && W.crane.id === id) && hs.pl[id]) join(W, id, [0, 0, 0], 0, true);
      const q = W.feeds.get(id);
      if (q && !r.me) { if (r.ji) feed(q, r.ji); else rest(q); }   // the host's own keys come in through own()
    }
  }

  H.addMode('hood', { name: 'Worst Neighbours Ever', map: N.MAPS[0], min: 2 }, { rounds: 5, time: 180 }, RULES);
  LM.hood = Object.assign(LM.hood || {}, { prepare, pump, feed, read, blankFeed, packInput, dispose, BTN, POINTS, PRE, SHOW, EV,
    own(hs, id, a) { const W = hs && hs._ && hs._.hood, q = W && W.feeds.get(id); if (q) feed(q, a); },
    world: hs => hs && hs._ && hs._.hood });
})();
