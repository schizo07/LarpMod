// Missile Mania: rounds, inputs and the match the host runs for everyone.
//
// The host steps the match 60 times a second. Players send only their controls (`bi` in their presence) and the
// design of their next missile (`md`, the code from X.encode, at most X.MAX_CODE characters):
//   bi   [buttons, aim yaw ×1000, aim pitch ×1000, press counters, gun yaw ×1000, gun pitch ×1000, engine power %, input number, match time shown (ms)]
//        buttons: X.BUTTONS. The aim is where the missile's nose should point while steer is held. Counters
//        (3 bits each) for X.EDGE (launch, flare, detonate, super boost, split, cloak), so a quick tap between two updates still lands.
//   md   checked and rebuilt here (X.design); a code that fails the checks is ignored and the last good one stays.
//   hs.mm  snapshot: X.pack() plus r (round), e (recent events) and a ({ id: [input number, steps run with it] }).
//   hs.md  the designs of the missiles in the air ({ id: code }), which pages need to draw and fly them.
//   hs.mb  the bunkers' blocks: "mask|moved" (X.packFort) against the starting blocks, which every page builds
//          itself from the bunkers' slots and materials in hs.mm. Sent again only when a block goes, when many have
//          moved, or at most every 0.6 s while things move, so it costs nothing while the bunkers stand still.
//   hs.mv  the blocks that moved since hs.mb (X.packBlocks), every snapshot.
//          A new host rebuilds the match from all four.
// A round is a run of waves (X.WAVE): the round's build clock is the first build phase, then flight and build phases
// take turns inside the match (Game.clock) until one bunker is left or the last wave (hs.cfg.missile.waves) is flown.
// Upgrades are bought with the action ['buy', item (its place in X.SHOP), round]; the host checks each one (Game.buy)
// and answers with the event ['mbuy', player, item, why] (why is '' when it went through). A player's credits and
// upgrades live in the match (hs.mm) during a round and are kept in hs.pl[id] (cr, up, and bm, the wall material)
// from one round to the next. Credits are earned only on the host (X.EARN, Game.award); no action or input a page
// sends can add any. Missiles are paid for from the same credits at launch (X.price).
// Quick play (hs.cfg.missile.quick, X.QUICK) leaves out the workshop, the shop and the credits. Between flights its
// pages send ['pick', which of the three (0-2), round] and ['site', the piece (its place in X.SITES), round]; what is
// on offer, the points and everything built are in the snapshot, and ['msite', player, why] says what was refused.
// Points: 5, 3, 2 and 1 for the first four places, plus 1 for every bunker you finish off.
(function () {
  'use strict';
  const LM = window.LM, H = LM.H, X = LM.Missile;
  const { ev, end, shuffle } = H.kit;
  const MAX = X.MAX = 8, SHOW = 7;
  X.BUILD = [90, 40];   // seconds to build in the first round and the later ones; everyone pressing Ready ends it sooner
  const BUTTONS = X.BUTTONS = ['launch', 'flare', 'det', 'fire', 'man', 'boost', 'ready', 'brake', 'steer', 'thrust', 'hook', 'slow', 'snap', 'split', 'cloak'], EDGE = X.EDGE = ['launch', 'flare', 'det', 'boost', 'split', 'cloak'], EDGES = EDGE.length;
  const KINDS = X.KINDS = ['launch', 'fire', 'burst', 'boom', 'hit', 'down', 'struck', 'seeker', 'pop', 'flare', 'stage', 'end', 'emp', 'cl', 'wall', 'crush', 'mount', 'buy', 'pay', 'fix', 'jam', 'decoy', 'cr', 'wave', 'perk', 'site', 'split', 'veil', 'pip', 'fell', 'run'];

  // ---------- the physics engine: the same Rapier the other physics modes use ----------
  const engine = X.engine;
  function prepare() {
    if (engine.R || engine.state === 'loading' || !LM.Brawl || !LM.Brawl.loadRapier) return;
    engine.state = 'loading';
    LM.Brawl.loadRapier().then(R => { engine.R = R; engine.state = 'ready'; }, () => { engine.state = 'failed'; engine.at = Date.now(); });
  }

  // ---------- player input ----------
  const blankFeed = () => ({ cur: X.blankInput(), seen: null, pend: EDGE.map(() => 0), was: EDGE.map(() => 0), lag: 0, md: '', design: null });
  function pack(i, counts) {
    return [BUTTONS.reduce((n, k, b) => n | (i[k] ? 1 << b : 0), 0), Math.round(X.wrap(i.fy) * 1000), Math.round(X.clamp(i.fp, -1.57, 1.57) * 1000),
      counts.reduce((n, c, b) => n | (c & 7) << b * 3, 0), Math.round(X.wrap(i.ay) * 1000), Math.round(X.clamp(i.ap, -1.6, 1.6) * 1000), Math.round(X.clamp(i.pow === undefined ? 1 : i.pow, 0, 1) * 100)];
  }
  // A page's design code: only a new code is looked at, and only one that passes every check replaces the last
  function design(q, code) {
    if (typeof code !== 'string' || code === q.md || code.length > X.MAX_CODE) return;
    q.md = code; const d = X.design(code);
    if (d) q.design = d;
  }
  function feed(q, a) {
    if (!Array.isArray(a) || a.length < 7 || !a.every(v => typeof v === 'number' && isFinite(v))) return;
    if (a.length > 7 && a[7] !== q.seq) { q.seq = a[7]; q.age = 0; q.view = a.length > 8 ? a[8] / 1000 : null; q.fresh = true; }
    const c = q.cur, bits = a[0] | 0;
    BUTTONS.forEach((k, b) => { c[k] = bits >> b & 1; });
    c.fy = X.wrap(a[1] / 1000); c.fp = X.clamp(a[2] / 1000, -1.57, 1.57);
    c.pow = a[6] > 0 ? X.clamp(a[6] / 100, X.FLY.idle, 1) : 1;
    c.ay = X.wrap(a[4] / 1000); c.ap = X.clamp(a[5] / 1000, -1.6, 1.6);
    const n = a[3] | 0;
    // The very first sample can itself be a launch. Ignore stale counters on reconnect.
    if(q.seen===null && c.launch)q.pend[0]=1;
    if (q.seen !== null) for (let b = 0; b < EDGES; b++) q.pend[b] = Math.min(2, q.pend[b] + ((n >> b * 3) - (q.seen >> b * 3) & 7));
    q.seen = n;
  }
  // a pending press is let go first if the button still looks held, so two presses are two steps apart
  function read(q) {
    const i = Object.assign({}, q.cur); i.design = q.design;
    if (q.seq !== undefined) q.applied = [q.seq, ++q.age];
    for (let b = 0; b < EDGES; b++) { const k = EDGE[b]; if (q.pend[b] > 0) { if (q.was[b]) i[k] = 0; else { i[k] = 1; q.pend[b]--; } } else i[k] = 0; q.was[b] = i[k] ? 1 : 0; }
    return i;
  }
  const rest = q => { const keep = q.cur; q.cur = Object.assign(X.blankInput(), { pow: keep.pow, ay: keep.ay, ap: keep.ap, fy: keep.fy, fp: keep.fp }); q.pend.fill(0); };

  // ---------- the host's match ----------
  function dispose(hs) { const W = hs && hs._ && hs._.missile; if (W && W.m) W.m.free(); if (hs && hs._) hs._.missile = null; }
  // The bunkers' blocks from a snapshot: the base blocks of its bunkers, the mask and what moved
  X.snapBlocks = function (mm, mb, mv) {
    const plans = X.plans((mm && mm.p || []).map(a => [a[1], a[15]]));
    return X.mergeBlocks(X.unpackFort(X.baseBlocks(plans), mb), mv);
  };
  function build(hs) {
    if (!engine.R) return null;
    const old = hs.mm && hs.mm.r === hs.rd ? hs.mm : null;
    const men = Object.keys(hs.pl).filter(id => hs.pl[id].t === 'f').map(id => ({ id, bot: !!hs.bots[id], i: hs.pl[id].i | 0, cr: hs.pl[id].cr, up: hs.pl[id].up | 0, eq: hs.pl[id].eq })).sort((a, b) => a.i - b.i);
    if (!men.length) return null;
    dispose(hs);
    // more bunkers means more guns on the way in, so each core needs less to destroy
    const blocks = old && typeof hs.mb === 'string' ? X.snapBlocks(old, hs.mb, hs.mv) : null;
    const m = new X.Game(men, { course:hs.map, quick: hs.cfg.missile.quick, R: engine.R, waves: hs.cfg.missile.waves || X.WAVE.count, len: hs.cfg.missile.len || X.WAVE.fly, hp: X.coreHp(men.length), from: old, designs: old && hs.md, blocks });
    m.coop=hs.map==='mmport'&&men.some(p=>p.bot)&&men.some(p=>!p.bot);
    hs.crew=m.coop?men.filter(p=>!p.bot).map(p=>p.id):null;
    const W = { rd: hs.rd, key: hs.map, m, acc: 0, at: 0, frameAt: -1e9, feeds: new Map(), fx: [], blocks: '', moved: '', sent: null, sentAt: -9 };
    if (old) W.fx = (old.e || []).map(e => e.slice());
    for (const p of men) if (!p.bot) W.feeds.set(p.id, blankFeed());
    for (const id in hs.pl) if (hs.pl[id].t === 'f' && hs.pl[id].al !== 1) m.leave(id);
    m.events.length = 0; wallet(hs, m);
    wireBlocks(W, true);
    return (hs._.missile = W);
  }
  // The bunkers on the wire: a baseline (hs.mb) and, every snapshot, the blocks that moved since it (hs.mv). The
  // baseline is sent again when a block goes, when the list of moved ones gets long, or every 0.6 s while anything moves.
  function wireBlocks(W, now) {
    const F = W.m.fort, list = F.list(), was = W.sent, diff = [];
    let gone = !was;
    if (was) { if (was.size !== list.length) gone = true; for (const k of list) { const o = was.get(k[0]); if (!o) { diff.push(k); continue; } if (o[1] !== k[1] || Math.abs(o[2] - k[2]) + Math.abs(o[3] - k[3]) + Math.abs(o[4] - k[4]) > .005 || Math.abs(o[5] * k[5] + o[6] * k[6] + o[7] * k[7] + o[8] * k[8]) < .99999) diff.push(k); } }
    if (now || gone || diff.length > 40 || diff.length && F.t - W.sentAt > .6) { W.blocks = X.packFort(F.base, list); W.sent = new Map(list.map(k => [k[0], k])); W.sentAt = F.t; W.moved = ''; }
    else W.moved = diff.length ? X.packBlocks(diff) : '';
  }
  // Credits and upgrades are kept on the players between rounds (and the walls' material, bm, for the bunkers)
  function wallet(hs, m) { for (const p of m.pl.values()) { const q = hs.pl[p.id]; if (q) { q.cr = p.cr; q.up = p.up; q.eq = p.eq; q.bm = X.matOf(p.up); } } }
  const world = hs => { const W = hs._ && hs._.missile; return W && W.rd === hs.rd && W.key === hs.map ? W : build(hs); };
  const r1 = v => Math.round(v * 10) / 10;
  function step(hs, W) {
    const m = W.m;
    for (const [id, q] of W.feeds) {
      if (q.fresh) { q.fresh = false; q.lag = q.view === null ? 0 : X.clamp(m.t - q.view, 0, .35); }
      const p = m.pl.get(id); if (p) p.lag = Math.round((q.lag || 0) / X.DT);
    }
    if (hs.ph === 'play' && !m.on) m.start();
    m.step(id => { const q = W.feeds.get(id); return q ? read(q) : X.blankInput(); });
    for (const e of m.events) {
      const k = KINDS.indexOf(e[1]); if (k < 0) continue;
      W.fx.push([e[0], k, Math.round(e[2] * 1000), ...e.slice(3)]);
      if (e[1] === 'down') { const [, , , vic, by, how] = e; if (hs.pl[vic]) ev(hs, ['k', vic, by, 0, 0, 0, how]); }
    }
    m.events.length = 0; wallet(hs, m);
    const now = Math.round(m.t * 1000);
    while (W.fx.length && (now - W.fx[0][2] > 400 || W.fx.length > 40)) W.fx.shift();
    for (const id of m.outs) if (hs.pl[id]) hs.pl[id].al = 0;
  }
  function advance(hs, dt, most) {
    const W = world(hs); if (!W) return null;
    W.acc = Math.min(most || .3, W.acc + dt);
    let n = 0;
    while (W.acc >= X.DT - .002) { W.acc -= X.DT; step(hs, W); n++; }
    if (n) wireBlocks(W);
    return W;
  }
  // The host's screen drives the match at the display's pace. When that page is hidden, the game loop takes over (see bots).
  function pump(hs, dt) {
    if (!hs || hs.mode !== 'missile' || !['pre', 'play', 'end'].includes(hs.ph)) return null;
    const now = performance.now(), old = hs._ && hs._.missile, W = advance(hs, old && old.at ? Math.max(dt || 0, Math.min(.25, (now - old.at) / 1000)) : dt, .12);
    if (W) W.frameAt = W.at = now;
    return W;
  }
  function finish(hs, m) {
    const order = m.standing();
    if(m.coop){
      const winner=m.pl.get(m.result.winner);
      if(winner)for(const p of m.pl.values())if(p.bot===winner.bot&&hs.pl[p.id])hs.pl[p.id].sc+=5;
    }else order.slice(0, 4).forEach((id, i) => { if (hs.pl[id]) hs.pl[id].sc = (hs.pl[id].sc || 0) + [5, 3, 2, 1][i]; });
    for (const p of m.pl.values()) if (hs.pl[p.id]) { hs.pl[p.id].sc = (hs.pl[p.id].sc || 0) + p.kills; hs.pl[p.id].kos = (hs.pl[p.id].kos || 0) + p.kills; }
    end(hs, 'm:' + (m.result.winner || '')); hs.rem = SHOW;
  }

  const RULES = {
    rounds: hs => hs.cfg.missile.rounds,
    maps: () => LM.MAP_MODES.missile,
    least: () => 2,
    pre: hs => hs.cfg.missile.quick ? X.QUICK.ready : hs.rd === 1 ? X.BUILD[0] : X.BUILD[1], play: () => 999,
    lobby(hs) { dispose(hs); if (engine.state === 'idle') prepare(); },
    assign(hs, ids) {
      dispose(hs); prepare();
      delete hs.mm; delete hs.md; delete hs.mb; delete hs.mv; hs._.missileWait = 0;
      // eight bunkers; with more people, the ones who sat out longest play first
      const line = ids.slice().sort((a, b) => (hs.pl[a].pn || 0) - (hs.pl[b].pn || 0) || hs.order.indexOf(a) - hs.order.indexOf(b)), men = shuffle(line.slice(0, MAX));
      // the wallet: a fresh start each match, and a bonus each later round on top of what was earned (X.ECON)
      for (const id of ids) {
        const p = hs.pl[id]; p.t = ''; p.al = 0; delete p.i; if (hs.rd === 1) { p.kos = 0; p.pn = 0; } p.sp = [0, 0, 0];
        if (hs.rd === 1 || !Number.isFinite(p.cr)) { p.cr = X.ECON.start; p.up = 0; p.bm = 0; p.eq = 0; } else p.cr += X.ECON.round;
      }
      men.forEach((id, i) => { const p = hs.pl[id]; p.t = 'f'; p.al = 1; p.i = i; p.pn = (p.pn || 0) + 1; });
      build(hs);
    },
    // a purchase from the shop: checked by the match, answered with an event the buyer's page shows
    act(hs, pid, a) {
      const W = world(hs); if (!W || !hs.pl[pid] || hs.pl[pid].al !== 1) return;
      // quick play: an upgrade off the three on offer, and a piece of bunker. Only a refusal is worth an answer
      if ((a[1] === 'pick' || a[1] === 'site') && a[3] === hs.rd) { const no = W.m.quick ? a[1] === 'pick' ? W.m.pick(pid, a[2]) : W.m.build(pid, a[2]) : 'closed'; if (no) ev(hs, ['msite', pid, no]); return; }
      if (a[1] !== 'buy') return;
      const i = Number.isInteger(a[2]) ? a[2] : -1, why = a[3] !== hs.rd ? 'late' : W.m.buy(pid, i);
      wallet(hs, W.m); ev(hs, ['mbuy', pid, i, why]);
    },
    tick(hs, ros) {
      const W = world(hs); if (!W) return;
      for (const [id, q] of W.feeds) { const r = ros.get(id); if (r) design(q, r.md); if (r && r.me) continue; if (r && r.bi) feed(q, r.bi); else rest(q); }
      for (const p of W.m.pl.values()) if (!p.out && (!hs.pl[p.id] || hs.pl[p.id].al !== 1)) W.m.leave(p.id);
      // everyone has pressed Ready: no need to wait for the build clock
      if (hs.ph === 'pre') {
        const humans = [...W.feeds.keys()].filter(id => ros.has(id) && hs.pl[id] && hs.pl[id].al === 1);
        if (humans.length && humans.every(id => W.feeds.get(id).cur.ready)) hs.rem = Math.min(hs.rem, 0);
      }
    },
    check(hs) {
      const W = world(hs); if (!W) return;
      const m = W.m;
      hs.rem = Math.max(0, m.left > 0 || m.phase !== 'fly' ? m.left : m.len + X.WAVE.late - m.pt);
      if (m.result) finish(hs, m);
    },
    bots(hs, ros, dt) {
      // no physics engine yet: the build clock waits for it (and gives up after a while)
      if (!engine.R) {
        hs.rem = Math.max(hs.rem, 3); hs._.missileWait = (hs._.missileWait || 0) + dt;
        if (engine.state === 'failed') { if (hs._.missileWait > 12) { ev(hs, ['jx']); H.toLobby(hs); return; } if (Date.now() - engine.at > 2500) prepare(); } else prepare();
        return;
      }
      const W = world(hs);
      if (W && performance.now() - W.frameAt > 150) { advance(hs, dt); W.at = performance.now(); }
    },
    pub(hs, out) {
      delete out.mm; delete out.md; delete out.mb; delete out.mv;
      const W = hs._ && hs._.missile;
      if (hs.ph === 'lobby' || !W || W.rd !== hs.rd) return;
      const s = X.pack(W.m); s.r = hs.rd; s.e = W.fx.map(e => e.map(v => typeof v === 'number' && !Number.isInteger(v) ? r1(v) : v));
      if (W.m.result) s.w = W.m.result.winner;
      s.a = {}; for (const [id, q] of W.feeds) if (q.applied) s.a[id] = q.applied;
      s.broken=W.m.broken.slice();out.mm = s; if (W.m.missiles.size) out.md = X.designs(W.m);
      out.mb = W.blocks; if (W.moved) out.mv = W.moved;
    },
  };
  H.addMode('missile', { name: 'Missile Mania', map: 'mmbay', min: 2 }, { rounds: 2, waves: 4, len: 60, quick: 1 }, RULES);

  LM.missile = Object.assign(LM.missile || {}, { pump, feed, read, design, restFeed: rest, blankFeed, pack, KINDS, prepare, dispose,
    // the host's own keys go straight in, and so do other players' the moment their update arrives
    own(hs, id, a) { const W = hs && hs._ && hs._.missile, q = W && W.feeds.get(id); if (q) feed(q, a); },
    heard(hs, id, a) { this.own(hs, id, a); } });
})();
