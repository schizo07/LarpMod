// Wobble Royale: the rules, and the physics world the host runs for everyone.
//
// The host steps the world 60 times a second. Players send only what they press (`bi` in their presence);
// the host publishes `wb`, a snapshot of every fighter and loose body, with the rest of the game state.
//   hs.ws   seed of this round's collapse plan (see arenas.js)
//   wb      [seconds since Go, world time, { id: pose }, loose bodies, recent sounds]
//   bi      [buttons, move x, move z, yaw, pitch, press counters]
// Points are round wins. The first to cfg.rounds wins takes the match.
(function () {
  'use strict';
  const LM = window.LM, H = LM.H, B = LM.Brawl;
  const { ev, end, aliveIds, shuffle } = H.kit;
  const BUTTONS = ['gl', 'gr', 'jump', 'head', 'kick'];
  const PRE = 4, SHOW = 8.5;                    // countdown, and the result with its replay
  const OVERTIME = 10;                          // seconds past the clock before a round is called a draw
  const r2 = v => Math.round(v * 100) / 100;
  // sounds that travel with a snapshot, by number. Footsteps are made on each page.
  const SOUNDS = B.ASSETS.sfx.map(e => e.id);
  const QUIET = new Set(['brawl_footstep_squish']);

  // ---------- the physics engine ----------
  // About 2 MB from a CDN, fetched when somebody picks the mode. Everyone loads it, because anyone may have to
  // take over as host.
  B.engine = { R: null, state: 'idle', error: '' };
  function prepare() {
    const G = B.engine;
    if (G.R || G.state === 'loading') return;
    G.state = 'loading';
    B.loadRapier().then(R => { G.R = R; G.state = 'ready'; }, e => { G.state = 'failed'; G.error = String(e && e.message || e); G.at = Date.now(); });
  }

  // ---------- player input ----------
  // A press counter (0 to 7) per button travels along, so a quick tap between two updates still lands.
  const packInput = (i, counts) => B.packInput(i).concat(BUTTONS.reduce((n, k, b) => n | (counts[b] & 7) << b * 3, 0));
  // The aim glides to each new value over the steps since the last one (at most 4), so a swing sent 20 to 30 times
  // a second still turns smoothly at 60.
  const blankFeed = () => ({ cur: B.blankInput(), seen: null, pend: [0, 0, 0, 0, 0], was: [0, 0, 0, 0, 0], yaw: null, pitch: 0, age: 1, left: 0 });
  const arc = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function feed(q, a) {
    if (!Array.isArray(a) || a.length < 5 || !a.every(v => typeof v === 'number' && isFinite(v))) return;
    const yaw = q.cur.yaw, pitch = q.cur.pitch;
    // Optional sequence number after the button counters. Old clients omit it.
    const seq=Number.isSafeInteger(a[6]) && a[6]>0 ? a[6] : 0;
    if(seq!==q.seq){ q.seq=seq; q.steps=0; }
    q.cur = B.unpackInput(a);
    if (q.yaw === null) { q.yaw = q.cur.yaw; q.pitch = q.cur.pitch; q.age = 0; }
    else if (yaw !== q.cur.yaw || pitch !== q.cur.pitch) { q.left = Math.max(1, Math.min(4, q.age)); q.age = 0; }
    const L = Math.hypot(q.cur.mx, q.cur.mz); if (L > 1) { q.cur.mx /= L; q.cur.mz /= L; }
    const n = a[5] | 0;
    if (q.seen !== null) for (let b = 0; b < 5; b++) q.pend[b] = Math.min(2, q.pend[b] + (((n >> b * 3) - (q.seen >> b * 3)) & 7));
    q.seen = n;
  }
  // what the next physics step sees: a pending press is let go first if the button still looks held
  function read(q) {
    const i = Object.assign({}, q.cur);
    // Publishing can fall between receiving input and stepping physics.
    // Acknowledge only the input that actually produced the published pose.
    q.applied=q.seq;
    q.appliedSteps=q.seq ? ++q.steps : 0;
    q.age++;
    if (q.yaw !== null) {
      if (q.left > 0) { q.yaw += arc(q.yaw, i.yaw) / q.left; q.pitch += (i.pitch - q.pitch) / q.left; q.left--; }
      i.yaw = q.yaw; i.pitch = q.pitch;
    }
    for (let b = 0; b < 5; b++) {
      const k = BUTTONS[b];
      if (q.pend[b] > 0) { if (q.was[b]) i[k] = 0; else { i[k] = 1; q.pend[b]--; } }
      q.was[b] = i[k] ? 1 : 0;
    }
    return i;
  }

  // Somebody whose page went quiet lets go of everything instead of running on with the last keys they held.
  function rest(q) { q.seq=0; const c = q.cur; q.cur = Object.assign(B.blankInput(), { yaw: c.yaw, pitch: c.pitch }); q.pend.fill(0); }

  // ---------- the host's world ----------
  function dispose(hs) { const W = hs._ && hs._.brawl; if (W) { W.sim.free(); hs._.brawl = null; } }
  function build(hs) {
    const R = B.engine.R, a = B.ARENAS[hs.map];
    if (!R || !a) return null;
    dispose(hs);
    const W = { hs, rd: hs.rd, key: hs.map, seed: hs.ws | 0, T: hs.cfg.brawl.time, A: 0, t: 0, acc: 0, feeds: new Map(), bots: new Map(), who: new Map(), sounds: [], sn: 0, frameAt: 0, cheer: 0, alone: 0 };
    const old = Array.isArray(hs.wb) ? hs.wb : null;   // a snapshot from the last host
    if (old) { W.A = +old[0] || 0; W.t = +old[1] || 0; W.sn = (old[4] || []).reduce((m, s) => Math.max(m, s[0] | 0), 0); }
    const sim = W.sim = new B.Sim(R, { killY: a.killY, moves: 1 });
    W.arena = a.build(sim, W);
    sim.risky = W.arena.risky;
    sim.movers.push(dt => W.arena.update(dt));
    for (const id in hs.pl) {
      const p = hs.pl[id];
      if (p.al !== 1 || !Array.isArray(p.sp)) continue;
      const pose = old && old[2] && old[2][id] ? B.unpackPose(old[2][id]) : null;
      if (old && !pose) continue;
      const f = sim.addFighter(id, { x: p.sp[0], z: p.sp[1], y: p.sp[3] || 0, yaw: p.sp[2] + Math.PI, bot: !!hs.bots[id] });
      if (pose) { sim.setPose(f, pose.xf); f.s.stam = pose.stam; if (pose.flags & B.FLAGS.KO) { f.s.koN = 1; f.s.koDur = f.s.ko = 2; } }
      W.who.set(id, f); W.feeds.set(id, blankFeed());
      if (hs.bots[id]) W.bots.set(id, new B.Bot(sim, f, { skill: .55 + Math.random() * .3 }));
    }
    if (old && W.arena.restore) W.arena.restore(B.unpackBodies(old[3]));
    W.last = W.arena.pack();
    W.bodies = W.last;
    delete hs.wb;
    hs._.brawl = W;
    return W;
  }
  const world = hs => { const W = hs._ && hs._.brawl; return W && W.rd === hs.rd && W.key === hs.map ? W : build(hs); };

  // Resting hands lean toward the person in front of you, so a grab doesn't need pixel aim from behind your back,
  // and a swing is lifted or lowered toward them. It moves only the arms, never the aim: a hit still needs a swing.
  function assist(W, f, i) {
    const s = f.s, a = s.arms;
    if (!(i.gl || i.gr) || s.ko > 0 || a.l.mode === 'held' || a.r.mode === 'held') return i;
    let best = null, score = 1.5;
    for (const g of W.sim.fighters) {
      if (g === f || !g.s.alive) continue;
      const dx = g.xf[7] - f.xf[7], dz = g.xf[9] - f.xf[9], d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
      const off = Math.abs(Math.atan2(Math.sin(yaw - i.yaw), Math.cos(yaw - i.yaw)));
      if (d > 1.5 || off > 1 || Math.abs(g.xf[8] - f.xf[8]) > 1.3) continue;
      if (d + off * .8 < score) { score = d + off * .8; best = { g, d, yaw }; }
    }
    if (!best) return i;
    // the chest when they are down, between chest and head when they stand
    const y = best.g.s.ko > 0 ? best.g.xf[8] : best.g.xf[8] + (best.g.xf[15] - best.g.xf[8]) * .7;
    const pitch = Math.max(-1.25, Math.min(.9, Math.atan2(y - f.xf[8] - .1, Math.max(.25, best.d))));
    const turn = Math.atan2(Math.sin(best.yaw - i.yaw), Math.cos(best.yaw - i.yaw));
    i.ay = turn * .7; i.ap = (pitch - i.pitch) * (best.g.s.ko > 0 ? .9 : .5);
    return i;
  }

  function step(hs, W) {
    const sim = W.sim, live = hs.ph === 'play';
    W.t += B.DT;
    if (live) W.A += B.DT;
    for (const [id, f] of W.who) {
      const p = hs.pl[id];
      if (!p || p.al !== 1) { if (f.s.alive) { f.s.lastBy = null; sim.eliminate(f, 'left'); } continue; }
      if (live && sim.doomed(f)) {
        f.s.screamed = true;
        ev(hs, ['wf',id,r2(f.xf[0]),r2(f.xf[1]),r2(f.xf[2])]);
      }
      const q = W.feeds.get(id), bot = W.bots.get(id);
      let i;
      if (bot) {
        i = live ? bot.think(B.DT) : B.blankInput();
        if (hs.ph !== 'play') i.yaw = f.s.yaw;
        if (hs.ph === 'end') { W.cheer += B.DT; i.jump = W.cheer % 1.1 < .1 ? 1 : 0; i.gl = i.gr = W.cheer % 1.1 > .3 ? 1 : 0; i.pitch = 1.4; }
      } else {
        i = assist(W, f, read(q));
        if (hs.ph === 'pre') i = Object.assign(B.blankInput(), { yaw: i.yaw, pitch: i.pitch });
      }
      sim.setInput(f, i);
    }
    W.last = W.bodies;
    sim.step();
    W.bodies = W.arena.pack();
    for (const e of sim.events) {
      if (e.t === 'snd') {
        if (QUIET.has(e.id)) continue;
        const cue = [++W.sn, SOUNDS.indexOf(e.id), r2(e.x), r2(e.y), r2(e.z), r2(e.v)];
        // Only contacts carry a direction. Preserve the first six sound fields.
        if (e.dir) cue.push(r2(e.dir.x), r2(e.dir.y), r2(e.dir.z));
        W.sounds.push({ cue, time: W.t });
      } else if (e.t === 'ko') {
        const s = W.who.get(e.who).s, by = s.lastBy && W.sim.t - s.lastByT < 4 ? s.lastBy : '';
        if (by && by !== e.who && hs.pl[by]) hs.pl[by].kos = (hs.pl[by].kos || 0) + 1;
        ev(hs, ['wk', e.who, by, r2(e.dur)]);
      } else if (e.t === 'elim' && live && hs.pl[e.who] && hs.pl[e.who].al === 1) {
        const by = e.by && e.by !== e.who && hs.pl[e.by] ? e.by : '';
        hs.pl[e.who].al = 0;
        if (by) hs.pl[by].outs = (hs.pl[by].outs || 0) + 1;
        if (e.how === 'fall' && !W.who.get(e.who).s.screamed)
          ev(hs, ['wf',e.who,r2(e.x),-2.25,r2(e.z)]);
        ev(hs, ['k', e.who, by, r2(e.x), r2(e.y), r2(e.z), e.how, r2(W.t)]);
      }
    }
    sim.events.length = 0;
    while (W.sounds.length && (W.t - W.sounds[0].time > .5 || W.sounds.length > 14)) W.sounds.shift();
    for (const id in hs.bots) {
      const f = W.who.get(id), b = hs.bots[id];
      if (f && f.s.alive) { b.x = f.xf[0]; b.y = f.xf[1] - .6; b.z = f.xf[2]; b.yaw = f.s.yaw - Math.PI; b.vy = 0; }
    }
  }
  // most: seconds of physics to catch up on at once. A device that can't keep up slows the fight down a little
  // instead of falling further behind with every frame.
  function advance(hs, dt, most) {
    const W = world(hs);
    if (!W) return null;
    W.acc = Math.min(most || .3, W.acc + dt);
    while (W.acc >= B.DT - .002) { W.acc -= B.DT; step(hs, W); }   // one step a frame at 60 Hz (see bomb/mode.js)
    return W;
  }
  // The host's own screen drives the world, so it moves at the display's pace. When that page is hidden or
  // slow, the 20 Hz game loop takes over (see bots below).
  function pump(hs, dt) {
    if (!hs || hs.mode !== 'brawl' || !['pre', 'play', 'end'].includes(hs.ph)) return null;
    // real time since the world last moved: a slow screen must not slow the fight down
    const now = performance.now(), old = hs._ && hs._.brawl;
    const W = advance(hs, old && old.at ? Math.min(.25, (now - old.at) / 1000) : dt, .1);
    if (W) W.frameAt = W.at = now;
    return W;
  }

  const champion = hs => Object.keys(hs.pl).find(id => (hs.pl[id].sc || 0) >= hs.cfg.brawl.rounds) || '';
  const RULES = {
    rounds: hs => champion(hs) || hs.rd >= 30 ? hs.rd : Infinity,
    pre: () => PRE, play: hs => hs.cfg.brawl.time,
    assign(hs, ids) {
      dispose(hs); delete hs.wb; prepare();
      hs.ws = 1 + Math.floor(Math.random() * 1e6);
      hs._.brawlWait = 0;
      const def = LM.MAPS[hs.map](), sp = def.spawns;
      shuffle(ids).forEach((id, i) => {
        const s = sp[i % sp.length], extra = i >= sp.length ? .5 : 0, x = s[0] + extra, z = s[1], p = hs.pl[id];
        p.t = 'f'; p.sp = [x, z, r2(Math.atan2(x, z)), s[2] || 0];
        if (hs.rd === 1) p.outs = p.kos = 0;
        if (hs.bots[id]) Object.assign(hs.bots[id], { x, y: s[2] || 0, z, yaw: p.sp[2], vy: 0, m: '', r: 0 });
      });
    },
    act() { },
    tick(hs, ros) {
      const W = world(hs);
      if (W) for (const [id, q] of W.feeds) {
        const r = ros.get(id);
        if (hs.bots[id] || (r && r.me)) continue;   // the host's own keys come in through own()
        if (r && r.bi) feed(q, r.bi); else rest(q);
      }
    },
    check(hs, ros, dt) {
      const W = hs._.brawl;
      if (!W) return;
      const ids = aliveIds(hs);
      W.alone = ids.length < 2 ? W.alone + dt : 0;
      if (W.alone < .35 && hs.rem > -OVERTIME) return;   // the last two may fall together
      const win = ids.length === 1 ? ids[0] : '';
      if (win) hs.pl[win].sc = (hs.pl[win].sc || 0) + 1;
      end(hs, 'p:' + win);
      hs.rem = SHOW;
    },
    bots(hs, ros, dt) {
      if (!B.engine.R) {   // still loading: hold the countdown, and give up after a while
        hs.rem = Math.max(hs.rem, PRE);
        hs._.brawlWait = (hs._.brawlWait || 0) + dt;
        if (B.engine.state === 'failed') { if (hs._.brawlWait > 12) { ev(hs, ['wx']); H.toLobby(hs); return; } if (Date.now() - B.engine.at > 2500) prepare(); } else prepare();
        return;
      }
      const W = world(hs);
      if (W && performance.now() - W.frameAt > 150) { advance(hs, dt); W.at = performance.now(); }
    },
    pub(hs, out) {
      delete out.wb;
      const W = hs._ && hs._.brawl;
      if (hs.ph === 'lobby' || !W || W.rd !== hs.rd) return;
      const poses = {}, motion = Object.create(null), held = new Set();
      for(const f of W.who.values()) for(const hand of [f.s.arms.l,f.s.arms.r])
        if(hand.otherF) held.add(hand.otherF);
      for(const [id,q] of W.feeds){
        const f=W.who.get(id);
        if(!q.applied || !q.appliedSteps || !f?.s.alive || held.has(f)) continue;
        const v=f.bodies[0].linvel(),s=f.s;
        motion[id]=[q.applied,q.appliedSteps,r2(v.x),r2(v.y),r2(v.z),r2(s.gvx||0),r2(s.gvz||0),s.grounded?1:0,f.prev.jump?1:0];
      }
      for (const [id, f] of W.who) if (f.s.alive) poses[id] = B.packPose(f.xf, W.sim.flagsOf(f), f.s.stam);
      out.wb = [Math.round(W.A * 1000) / 1000, Math.round(W.t * 1000) / 1000, poses, B.packBodies(W.bodies), W.sounds.map(s => s.cue), motion];
    },
  };
  H.addMode('brawl', { name: 'Wobble Royale', map: 'gondola', min: 2 }, { rounds: 3, time: 90 }, RULES);

  LM.brawl = { prepare, pump, feed, read, blankFeed, packInput, champion, SOUNDS, OVERTIME, BUTTONS,
    // the host's own keys go straight in, without waiting for a network turn
    own(hs, id, a) { const W = hs && hs._ && hs._.brawl, q = W && W.feeds.get(id); if (q) feed(q, a); },
    // and so do other players' the moment their update arrives
    heard(hs, id, a) { this.own(hs, id, a); } };
})();
