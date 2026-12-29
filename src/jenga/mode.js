// Chaos Jenga: the rules, the bots and the physics world the host runs for everyone. The mode's key is `trash`.
//
// The host steps the world 60 times a second. Players send only what they press (`ji` in their presence) and the map
// they want next (`jv`). The host publishes, next to the usual game state:
//   js   seed of this round's tower
//   jb   every block, packed. It doesn't change while the tower is still, so it costs nothing then
//   jw   [world time, { id: person }, props, [launcher x, y, reload left, charge, prop], recent sounds,
//        { id: [input number, steps run with it] }] (see ahead.js)
//   jt   [survivor wins, attacker wins] since the room opened      jv   votes per map
//   ji   [buttons, move x, move z, yaw, pitch, press counters, prop, input number]
(function () {
  'use strict';
  const LM = window.LM, H = LM.H, J = LM.Jenga, S = J.S, DT = J.DT, clamp = J.clamp;
  const { ev, end, aliveIds, rand } = H.kit;
  const PRE = 5, SHOW = 12, GATHER = 4.5;      // countdown; the vote after a round; seconds of it before everybody is on the island
  const POINTS = { out: 1, survive: 3, escape: 2 };
  const BTN = ['jump', 'fire', 'run'];
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;

  // ---------- the physics engine: the same Rapier that Wobble Royale uses ----------
  const engine = J.engine = { R: null, state: 'idle', at: 0 };
  function prepare() {
    if (engine.R || engine.state === 'loading') return;
    engine.state = 'loading';
    LM.Brawl.loadRapier().then(R => { engine.R = R; engine.state = 'ready'; }, () => { engine.state = 'failed'; engine.at = Date.now(); });
  }

  // ---------- player input ----------
  // A press counter (0 to 7) per button travels along, so a quick tap between two updates still lands.
  const packInput = (i, n) => [BTN.reduce((b, k, j) => b | (i[k] ? 1 << j : 0), 0), r2(i.mx), r2(i.mz), r3(i.yaw), r3(i.pitch), BTN.reduce((b, _, j) => b | (n[j] & 7) << j * 3, 0), i.prop | 0];
  const blankFeed = () => ({ cur: J.blank(), seen: null, pend: [0, 0, 0], was: [0, 0, 0] });
  function feed(q, a) {
    if (!Array.isArray(a) || a.length < 7 || !a.every(v => typeof v === 'number' && isFinite(v))) return;
    if (a.length > 7 && a[7] !== q.seq) { q.seq = a[7]; q.age = 0; }
    const c = q.cur, L = Math.max(1, Math.hypot(a[1], a[2]));
    BTN.forEach((k, j) => { c[k] = a[0] >> j & 1; });
    c.mx = a[1] / L; c.mz = a[2] / L; c.yaw = a[3]; c.pitch = clamp(a[4], -1.5, 1.5); c.prop = J.PROPS[a[6] | 0] ? a[6] | 0 : 0;
    const n = a[5] | 0;
    if (q.seen !== null) for (let j = 0; j < 3; j++) q.pend[j] = Math.min(2, q.pend[j] + (((n >> j * 3) - (q.seen >> j * 3)) & 7));
    q.seen = n;
  }
  function read(q) {
    const i = Object.assign({}, q.cur); if (q.seq !== undefined) q.applied = [q.seq, ++q.age];
    for (let j = 0; j < 3; j++) { const k = BTN[j]; if (q.pend[j] > 0) { if (q.was[j]) i[k] = 0; else { i[k] = 1; q.pend[j]--; } } q.was[j] = i[k]; }
    return i;
  }
  // A page that went quiet lets go of everything instead of running on.
  function rest(q) { q.cur = Object.assign(J.blank(), { yaw: q.cur.yaw, pitch: q.cur.pitch, prop: q.cur.prop }); q.pend.fill(0); }

  // ---------- the host's world ----------
  let current = null;   // only one world is ever alive, whichever game state owns it
  function dispose() { if (current) { current.sim.free(); if (current.hs._ && current.hs._.jenga === current) current.hs._.jenga = null; current = null; } }
  const spot = i => { const n = i % 25; return [(n % 5 - 2) * 1.7, S.top + .03, (Math.floor(n / 5) - 2) * 1.7]; };
  function build(hs) {
    const R = engine.R;
    if (!R || !J.WORLDS[hs.map]) return null;
    dispose();
    const w = Array.isArray(hs.jw) ? hs.jw : null, old = w && hs.jb ? { blocks: J.unpackBlocks(hs.jb), shots: J.unpackShots(w[2]), car: w[3] } : null;   // a snapshot from the last host
    const W = { hs, rd: hs.rd, key: hs.map, t: old ? +w[0] || 0 : 0, acc: 0, feeds: new Map(), minds: new Map(), sounds: [], sn: old ? (w[4] || []).reduce((m, s) => Math.max(m, s[0] | 0), 0) : 0, at: 0, frameAt: 0, power: 0, prop: old ? w[3][4] | 0 : 0, was: 0, done: '' };
    const sim = W.sim = new J.Sim(R, hs.map, hs.js, old);
    let i = 0;
    for (const id in hs.pl) {
      const p = hs.pl[id], m = old && w[1] && J.unpackMan(w[1][id]);
      if (p.on === 0) continue;
      if (p.t === 'boss' && p.al === 1) { W.boss = id; W.feeds.set(id, blankFeed()); continue; }
      join(W, id, m ? m.slice(0, 3) : Array.isArray(p.sp) ? [p.sp[0], p.sp[3] || 0, p.sp[1]] : spot(i), m ? m[3] : 0, p.al !== 1);
      i++;
    }
    delete hs.jw; delete hs.jb;
    W.blocks = J.packBlocks(sim.list());
    hs._.jenga = current = W;
    return W;
  }
  function join(W, id, p, yaw, isle) {
    const m = W.sim.addMan(id, p, yaw);
    if (isle) { if (Math.hypot(p[0] - S.island.x, p[2] - S.island.z) > S.island.r) W.sim.toIsland(m, W.sim.men.size); else m.isle = true; }
    if (!W.feeds.has(id)) W.feeds.set(id, blankFeed());
    return m;
  }
  const world = hs => { const W = hs._ && hs._.jenga; return W && W === current && W.rd === hs.rd && W.key === hs.map ? W : build(hs); };

  function out(hs, W, id, p, how) {
    const pl = hs.pl[id], boss = W.boss && hs.pl[W.boss];
    if (!pl || pl.al !== 1 || pl.t !== 'v') return;
    pl.al = 0; pl.hp = 0;
    if (boss && how === 'fall') boss.sc = (boss.sc || 0) + POINTS.out;
    ev(hs, ['k', id, how === 'fall' && boss ? W.boss : '', r2(p[0]), r2(p[1]), r2(p[2]), how]);
  }
  function step(hs, W) {
    const sim = W.sim, live = hs.ph === 'play';
    W.t += DT;
    for (const [id, m] of [...sim.men]) {
      const p = hs.pl[id];
      if (!p || p.on === 0) { if (!hs.bots[id]) { sim.dropMan(m); W.feeds.delete(id); } continue; }
      m.in = hs.bots[id] ? think(hs, W, id, m) : read(W.feeds.get(id));
    }
    const b = W.boss, boss = b && hs.pl[b];
    if (boss && boss.al === 1 && hs.ph !== 'end') {
      const i = hs.bots[b] ? attack(hs, W, b) : read(W.feeds.get(b));
      sim.drive(i);
      W.prop = i.prop;
      // hold to wind the launcher up, let go to fire
      if (i.fire && sim.cool <= 0 && live) W.power = Math.min(1, (W.power || S.minPower) + DT * (1 - S.minPower) / S.charge);
      else if (W.power) {
        if (live && !i.fire) { if (sim.launch(i.prop, i.yaw, i.pitch, W.power)) hs.pl[b].shots = (hs.pl[b].shots || 0) + 1; }
        W.power = 0;
      }
    } else W.power = 0;
    sim.step();
    if (live) for (const m of sim.men.values()) {
      if (m.isle || m.out || m.screamed || m.og) continue;
      const p=sim.feet(m);
      if (sim.doomed(m,p)) {
        m.screamed=true;
        ev(hs,['wf',m.id,...p.map(r2)]);
      }
    }
    for (const e of sim.events) {
      if (e.t === 'cue') W.sounds.push({ time: W.t, cue: [++W.sn, e.k, r2(e.x), r2(e.y), r2(e.z), r2(e.v)] });
      else if (e.t === 'snap') W.sounds.push({ time: W.t, cue: [++W.sn, 99, r2(e.x), r2(e.y), r2(e.z), 1] });
      else if (e.t === 'fall') {
        const m = sim.men.get(e.who);
        if (live && !m.screamed) ev(hs,['wf',m.id,...e.p.map(r2)]);
        if (live) out(hs, W, e.who, e.p, 'fall');
        m.out = false;
        if (hs.ph === 'pre') sim.place(m, spot(sim.men.size + W.sn), 0); else sim.toIsland(m, sim.men.size);   // before Go you get another try
      }
      else if (e.t === 'escape') {
        if (live && !W.done && hs.pl[e.who] && hs.pl[e.who].al === 1) { W.done = e.who; ev(hs, ['je', e.who]); }
        const m = sim.men.get(e.who); sim.toIsland(m, sim.men.size); m.out = false;
      }
    }
    sim.events.length = 0;
    while (W.sounds.length && (W.t - W.sounds[0].time > .5 || W.sounds.length > 16)) W.sounds.shift();
    for (const id in hs.bots) { const m = sim.men.get(id), q = hs.bots[id]; if (m) { [q.x, q.y, q.z] = sim.feet(m); q.yaw = m.yaw; q.vy = 0; } }
  }
  // most: seconds of physics to catch up on at once, so a slow device slows the round a little instead of stalling
  function advance(hs, dt, most) {
    const W = world(hs);
    if (!W) return null;
    W.acc = Math.min(most || .3, W.acc + dt);
    let n = 0;
    while (W.acc >= DT - .002) { W.acc -= DT; step(hs, W); n++; }   // one step a frame at 60 Hz (see bomb/mode.js)
    if (n) W.blocks = J.packBlocks(W.sim.list());
    return W;
  }
  // The host's own screen drives the world. When that page is hidden or slow, the 20 Hz game loop does (see bots).
  function pump(hs, dt) {
    if (!hs || hs.mode !== 'trash' || !['pre', 'play', 'end'].includes(hs.ph)) return null;
    const now = performance.now(), W0 = hs._ && hs._.jenga, W = advance(hs, W0 && W0.at ? Math.min(.25, (now - W0.at) / 1000) : dt, .1);
    if (W) W.frameAt = W.at = now;
    return W;
  }

  // ---------- survivor bots ----------
  // They pick a block top they could walk, hop or drop to, and move on when theirs cracks, tilts or slides.
  // Some would rather stay up. The rest work their way down to the escape hole.
  const upY = q => 1 - 2 * (q[0] * q[0] + q[2] * q[2]);
  function think(hs, W, id, m) {
    const i = plan(hs, W, id, m);
    if (m.isle || hs.ph !== 'play') return i;
    const a = W.minds.get(id), p = W.sim.feet(m), v = m.body.linvel(), sp = Math.hypot(v.x, v.z), g = a.goal;
    if (p[1] < 1.2 || g && g.drop && m.og) return i;
    // don't run or slide over an edge by accident, and steer for something solid while in the air
    if (m.og && sp > .4 && !i.jump && !W.sim.probe(m, p[0] + v.x * .3, p[1], p[2] + v.z * .3, 2.7)) { i.mx = -v.x / sp; i.mz = -v.z / sp; i.run = 1; }
    if (!m.og && !(g && Math.hypot(g.x - p[0], g.z - p[2]) < 4)) { const L = Math.hypot(p[0], p[2]) || 1; i.mx = -p[0] / L; i.mz = -p[2] / L; i.run = 1; }
    return i;
  }
  function plan(hs, W, id, m) {
    const sim = W.sim, i = J.blank();
    let a = W.minds.get(id);
    if (!a) W.minds.set(id, a = { diver: Math.random() < .55, wait: rand(0, .5), goal: null, dodge: 0, nerve: rand(.25, .75), dive: rand(8, 40), stuck: 0 });
    i.yaw = m.yaw;
    if (m.isle || hs.ph !== 'play') { if ((a.wait -= DT) < 0) { a.wait = rand(.8, 3); a.idle = Math.random() < .5 && m.isle ? rand(-3, 3) : null; } if (a.idle != null) { i.mx = Math.cos(a.idle) * .4; i.mz = Math.sin(a.idle) * .4; const p = sim.feet(m); if (Math.hypot(p[0] - S.island.x, p[2] - S.island.z) > 3.5) { i.mx = (S.island.x - p[0]) * .15; i.mz = (S.island.z - p[2]) * .15; } } return i; }
    const p = sim.feet(m);
    // on the plinth: walk through the tunnel to the hole
    if (p[1] < 1.2) { const L = Math.hypot(p[0], p[2]) || 1; i.mx = -p[0] / L; i.mz = -p[2] / L; if (Math.abs(p[2]) > 1.2 && Math.abs(p[0]) > S.hole + .5) i.mx *= .2; i.run = 1; if (m.spd < .5 && Math.random() < .02) i.jump = 1; return i; }
    // something is coming: sidestep, and hop if it is low
    if (a.dodge > 0) { a.dodge -= DT; i.mx = a.dx; i.mz = a.dz; i.run = 1; if (!safe(sim, m, p, i)) i.mx = i.mz = 0; if (a.hop) { i.jump = 1; a.hop = false; } return i; }
    a.wait -= DT;
    if (a.wait <= 0) {
      a.wait = rand(.16, .3);
      for (const s of sim.shots.values()) {
        const q = s.body.translation(), v = s.body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
        if (sp < 8) continue;
        const t = clamp(((p[0] - q.x) * v.x + (p[1] + .9 - q.y) * v.y + (p[2] - q.z) * v.z) / (sp * sp), 0, .8), wide = Math.max(...J.PROPS[s.type].size);
        if (t > .03 && Math.hypot(q.x + v.x * t - p[0], q.y + v.y * t - p[1] - .9, q.z + v.z * t - p[2]) < wide + .9 && Math.random() < a.nerve) {
          const side = (p[0] - q.x - v.x * t) >= 0 ? 1 : -1; a.dx = side * (Math.abs(p[0]) > 3.6 && Math.sign(p[0]) === side ? -1 : 1); a.dz = 0; a.dodge = .4; a.hop = Math.random() < .5; return i;
        }
      }
      const on = m.on, v = on && on.body.linvel(), q = on && on.body.rotation(), up = on ? upY([q.x, q.y, q.z, q.w]) : 0;
      const bad = !on || on.st & 1 || Math.abs(up) < .93 && Math.abs(up) > .2 || Math.hypot(v.x, v.y, v.z) > .5;
      if ((a.dive -= .23) < 0 && a.diver) a.eager = true;
      if (!a.goal || bad || a.eager && Math.random() < .3 || (a.goal.life -= .23) < 0) a.goal = pick(sim, m, p, a.eager || bad && a.diver, bad, on);
    }
    const g = a.goal;
    if (g) {
      const dx = g.x - p[0], dz = g.z - p[2], L = Math.hypot(dx, dz);
      if (L > .35) {
        i.mx = dx / L; i.mz = dz / L; i.run = L > 2.4 || g.gap ? 1 : 0;
        if (!safe(sim, m, p, i)) {
          if (g.gap && m.og && L < 3.8 && m.spd > 3.5 && g.y > p[1] - 3) i.jump = 1;          // hop the gap
          else if (!g.drop && m.og) { i.mx = i.mz = 0; a.goal = null; }
        }
        if (m.og && m.spd < .4) { if ((a.stuck += DT) > .6) { i.jump = Math.max(Math.abs(p[0]), Math.abs(p[2])) < 3.4 ? 1 : 0; a.stuck = 0; if (Math.random() < .4) a.goal = null; } } else a.stuck = 0;
      } else if (g.drop && m.og) a.goal = null;
    }
    return i;
  }
  // Is there something to stand on half a stride ahead, no more than one layer and a bit below?
  function safe(sim, m, p, i) { const h = sim.probe(m, p[0] + i.mx * .75, p[1], p[2] + i.mz * .75, 2.7); return !!h; }
  function pick(sim, m, p, down, bad, on) {
    let best = null, top = -1e9;
    for (const k of sim.blocks.values()) {
      const b = sim.xf(k), q = b.slice(5), up = upY(q);
      if (Math.abs(up) < .9 || k.v > 1.5) continue;
      const e = J.ext(k.st);
      for (const f of [-.75, 0, .75]) {
        const o = J.rot(q, [f * e[0], Math.sign(up) * e[1], (Math.random() - .5) * 1.4]), x = b[2] + o[0], y = b[3] + o[1], z = b[4] + o[2], d = Math.hypot(x - p[0], z - p[2]), dy = y - p[1];
        if (d > 7 || dy > 1 || dy < -4.6 || Math.abs(x) > 6 || Math.abs(z) > 6) continue;
        const drop = dy < -.6;
        let score = -d * .7 + Math.random() * 2 - (k.st & 1 ? 5 : 0) + (k === on && bad ? -6 : 0) - Math.max(Math.abs(x), Math.abs(z)) * .35;
        if (drop) score += down ? 7 : -7;
        if (d < .5 && !bad) score -= 1;
        if (score <= top) continue;
        // room to stand there: nothing overhead within a person's height, and the way in is open for a drop
        const roof = sim.world.castRay(new sim.R.Ray({ x, y: y + .08, z }, { x: 0, y: 1, z: 0 }), drop ? Math.min(3, -dy + .8) : 1.6, true, undefined, undefined, undefined, m.body);
        if (roof) continue;
        top = score; best = { x, y, z, drop, gap: k !== on && !drop, life: rand(1.5, 4) };
      }
    }
    return best;
  }

  // ---------- the attacker bot ----------
  // Snipes crowds or pulls supports out from under them, whichever it feels like, with a shaky hand.
  function attack(hs, W, id) {
    const sim = W.sim, i = J.blank();
    let a = W.minds.get(id);
    if (!a) W.minds.set(id, a = { wait: 1.2, plan: null });
    if (hs.ph !== 'play') return i;
    a.wait -= DT;
    if (!a.plan) {
      const men = [...sim.men.values()].filter(m => !m.isle && !m.out), blocks = [...sim.blocks.values()].map(k => sim.xf(k)).filter(b => Math.abs(b[2]) < 5 && Math.abs(b[4]) < 6 && b[3] > 1);
      let t, crowd = Math.random() < .5 && men.length;
      if (crowd) { const m = men.map(m => ({ p: sim.feet(m), n: men.filter(o => { const c = sim.feet(o), d = sim.feet(m); return Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) < 3; }).length + Math.random() })).sort((x, y) => y.n - x.n)[0]; t = [m.p[0], m.p[1] + .3, m.p[2]]; }
      else if (blocks.length) { const lowest = Math.min(...men.map(m => sim.feet(m)[1]), S.top), under = blocks.filter(b => b[3] < lowest), b = (under.length ? under : blocks)[Math.floor(Math.random() * (under.length || blocks.length))]; t = [b[2], b[3], b[4] + 2]; }
      else return i;
      const heavy = Math.random();
      a.plan = { t, prop: crowd ? [4, 5, 6, 7, 8, 9, 10, 1][Math.floor(Math.random() * 8)] : heavy < .2 ? 3 : heavy < .55 ? 0 : heavy < .85 ? 2 : 1, hold: rand(.4, 1), y: clamp(t[1] + rand(-3, 2.5), S.car.y0, S.car.y1), x: clamp(t[0] + rand(-4, 4), -S.car.x, S.car.x), off: [rand(-.055, .055), rand(-.04, .04)], t0: 0 };
    }
    const P = a.plan, dx = P.x - sim.car[0], dy = P.y - sim.car[1];
    P.t0 += DT;
    i.prop = P.prop; i.mx = clamp(dx * 2, -1, 1); i.mz = clamp(dy * 2, -1, 1);
    const o = [sim.car[0] + S.eye[0], sim.car[1] + S.eye[1], S.car.z + S.eye[2]], d = P.t.map((v, k) => v - o[k]);
    i.yaw = Math.atan2(-d[0], -d[2]) + P.off[0]; i.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])) + P.off[1];
    if (a.wait < 0 && sim.cool <= 0 && (Math.abs(dx) + Math.abs(dy) < 1.5 || P.t0 > 3)) {
      i.fire = 1; P.held = (P.held || 0) + DT;
      if (P.held > P.hold * S.charge) { i.fire = 0; a.plan = null; a.wait = rand(.9, 2.6); }
    }
    return i;
  }

  // ---------- votes ----------
  // One vote per person, from the lobby and again after every round. Bots don't vote. A tie goes to whichever of the
  // tied maps comes first in the rotation, and with no votes the rotation carries on.
  function tally(hs, ros) {
    const n = {};
    for (const r of ros.values()) if (J.WORLDS[r.jv]) n[r.jv] = (n[r.jv] || 0) + 1;
    hs.jv = n;
    const most = Math.max(0, ...Object.values(n));
    return most ? Object.keys(n).filter(k => n[k] === most) : [];
  }

  // ---------- the rules ----------
  const RULES = {
    rounds: hs => hs.cfg.trash.rounds, pre: () => PRE, play: hs => hs.cfg.trash.time,
    lobby(hs, ros) {
      if (current) dispose();
      if (engine.state === 'idle') prepare();
      const won = tally(hs, ros);
      if (won.length) hs.mp = won.includes(hs.mp) ? hs.mp : won[0]; else hs.mp = '?';
    },
    assign(hs, ids) {
      dispose(); prepare();
      delete hs.jw; delete hs.jb; hs.jv = {};
      if (!Array.isArray(hs.jt)) hs.jt = [0, 0];
      hs.js = 1 + Math.floor(Math.random() * 1e6);
      hs._.jengaWait = 0; hs._.queue = null;
      // Everybody takes a turn. Past 24 the rest watch, and the places move along each round.
      const n = hs.order.length, turn = hs.order.map((_, i) => hs.order[(hs.rd - 1 + i) % n]).filter(id => ids.includes(id));
      turn.forEach((id, i) => {
        const p = hs.pl[id];
        p.shots = 0;
        if (i >= J.MAX) { p.t = ''; p.al = 0; delete p.sp; return; }
        p.t = i ? 'v' : 'boss';
        const s = i ? spot(i - 1) : [0, S.top * .45, S.car.z];
        p.sp = [r2(s[0]), r2(s[2]), 0, r2(s[1])];
        if (hs.bots[id]) Object.assign(hs.bots[id], { x: s[0], y: s[1], z: s[2], yaw: 0, vy: 0, m: '', r: 0 });
      });
    },
    act() { },
    tick(hs, ros) { inputs(hs, ros); },
    check(hs) {
      const W = hs._.jenga;
      if (!W) return;
      const left = aliveIds(hs).filter(id => hs.pl[id].t === 'v'), boss = W.boss && hs.pl[W.boss] && hs.pl[W.boss].al === 1;
      let win = '';
      if (W.done) win = 'v'; else if (!left.length) win = 'boss'; else if (!boss || hs.rem <= 0) win = 'v';
      if (!win) return;
      if (win === 'v') for (const id of left) hs.pl[id].sc = (hs.pl[id].sc || 0) + POINTS.survive;
      if (W.done && hs.pl[W.done]) hs.pl[W.done].sc += POINTS.escape;
      hs.jt = Array.isArray(hs.jt) ? hs.jt.slice() : [0, 0]; hs.jt[win === 'v' ? 0 : 1]++;
      hs.jo = W.done ? 'hole' : win === 'boss' ? 'fell' : boss ? 'time' : 'left';
      end(hs, win);
      hs.rem = SHOW;
    },
    bots(hs, ros, dt) {
      if (!engine.R) {   // still loading: hold the countdown, and give up after a while
        hs.rem = Math.max(hs.rem, PRE); hs._.jengaWait = (hs._.jengaWait || 0) + dt;
        if (engine.state === 'failed') { if (hs._.jengaWait > 12) { ev(hs, ['jx']); H.toLobby(hs); return; } if (Date.now() - engine.at > 2500) prepare(); } else prepare();
        return;
      }
      const W = world(hs);
      if (!W) return;
      if (hs.ph === 'end') {
        inputs(hs, ros);
        const won = tally(hs, ros), base = hs._.queue || (hs._.queue = hs.rotation.slice()), first = won.length ? base.find(k => won.includes(k)) || won[0] : '';
        hs.rotation = first ? [first, ...base.filter(k => k !== first)] : base.slice();
        // everybody waits for the next round on the lobby island
        if (hs.rem < SHOW - GATHER && !W.gathered) {
          W.gathered = true;
          if (W.boss && !W.sim.men.has(W.boss) && hs.pl[W.boss] && hs.pl[W.boss].on !== 0) join(W, W.boss, [0, 0, 0], 0, true);
          let n = 0; for (const m of W.sim.men.values()) if (!m.isle) W.sim.toIsland(m, n++);
        }
      }
      if (performance.now() - W.frameAt > 150) { advance(hs, dt); W.at = performance.now(); }
    },
    pub(hs, o) {
      for (const k of ['jw', 'jb', 'jo']) delete o[k];
      if (hs.ph === 'lobby') { delete o.js; return; }
      if (hs.ph === 'end') o.jo = hs.jo;
      const W = hs._ && hs._.jenga;
      if (!W || W.rd !== hs.rd) return;
      const men = {}, acks = {};
      for (const [id, q] of W.feeds) if (q.applied) acks[id] = q.applied;
      for (const [id, m] of W.sim.men) men[id] = J.packMan([...W.sim.feet(m), m.yaw, (m.og ? 0 : J.FLAGS.AIR) | (m.hit > 0 ? J.FLAGS.HIT : 0) | (m.isle ? J.FLAGS.ISLE : 0), m.spd, m.vy]);
      o.jw = [r3(W.t), men, J.packShots(shots(W.sim)), [r2(W.sim.car[0]), r2(W.sim.car[1]), r2(W.sim.cool), r2(W.power), W.prop | 0], W.sounds.map(s => s.cue), acks];
      o.jb = W.blocks;
    },
  };
  // Takes everybody's keys, and gives people who arrive mid-round a place on the island.
  function inputs(hs, ros) {
    const W = world(hs);
    if (!W) return;
    for (const [id, r] of ros) {
      if (id !== W.boss && !W.sim.men.has(id) && hs.pl[id]) join(W, id, [0, 0, 0], 0, true);
      const q = W.feeds.get(id);
      if (q && !r.me) { if (r.ji) feed(q, r.ji); else rest(q); }   // the host's own keys come in through own()
    }
  }
  function shots(sim) { return [...sim.shots.values()].map(s => { const t = s.body.translation(), q = s.body.rotation(), v = s.body.linvel(); return [s.id, s.type, t.x, t.y, t.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z]; }); }

  H.addMode('trash', { name: 'Chaos Jenga', map: J.MAPS[0], min: 2 }, { rounds: 6, time: 120 }, RULES);
  LM.jenga = { prepare, pump, feed, read, blankFeed, packInput, shots, dispose, BTN, POINTS, PRE, SHOW,
    own(hs, id, a) { const W = hs && hs._ && hs._.jenga, q = W && W.feeds.get(id); if (q) feed(q, a); },
    world: hs => hs && hs._ && hs._.jenga };
})();
