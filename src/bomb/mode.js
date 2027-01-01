// Bomb Brawl: rounds, and the match the host runs for everyone.
//
// The host steps the match 60 times a second. Players send only what they press (`bi` in their presence).
//   hs.bk   [game, playlist, length] of this round
//   hs.bb   snapshot: Sim.pack() plus g (the game's public state), r (round) and e (recent sounds and effects).
//           A new host rebuilds the match from it.
//   bi      [buttons, move x, move z, press counters, input number, match time shown (ms)]
//   bb.a    { id: [input number, steps run with it] }, so a page can run ahead with its own keys (see ahead.js)
// Points: teams and co-op give 3 for a win, free-for-all gives 5, 3, 2 and 1 to the first four.
(function () {
  'use strict';
  const LM = window.LM, H = LM.H, X = LM.Bomb;
  const { ev, end, shuffle } = H.kit;
  const BUTTONS = X.BUTTONS, MAX = X.MAX = 8, PRE = 4, SHOW = 7;
  const KINDS = X.KINDS = ['hurt', 'blast', 'fuse', 'throw', 'grab', 'miss', 'empty', 'swing', 'punch', 'jump', 'land', 'thud', 'stick', 'clunk', 'arm', 'box', 'power', 'curse', 'tick', 'shield', 'shieldBreak', 'freeze', 'thaw', 'shatter', 'die', 'spawn', 'foe', 'leak', 'falling', 'grabbed', 'bodySlam', 'block','bump'];
  const GAME_KEYS = X.GAME_KEYS = Object.keys(X.GAMES);
  const r2 = v => Math.round(v * 100) / 100;

  // ---------- settings ----------
  const listOf = c => (X.LISTS[c.list] || X.LISTS[1])[0];
  // 0 means a different game every round
  const gameOf = c => { const k = GAME_KEYS[(c.game | 0) - 1]; return k && X.GAMES[k].lists.includes(listOf(c)) ? k : ''; };
  const least = c => listOf(c) === 'coop' ? 1 : 2;

  // ---------- player input ----------
  // A press counter (0 to 7) per button travels along, so a quick tap between two updates still lands.
  const blankFeed = () => ({ cur: X.blank(), seen: null, pend: [0, 0, 0, 0, 0], was: [0, 0, 0, 0, 0] });
  const pack = (i, counts) => [BUTTONS.reduce((n, k, b) => n | (i[k] ? 1 << b : 0), i.aim ? X.packAim(i.aim) : 0), Math.round(i.mx * 100), Math.round(i.mz * 100), counts.reduce((n, c, b) => n | (c & 7) << b * 3, 0)];
  // a[5], when sent, is the match time (ms) the page was showing everyone else at when it made this input.
  function feed(q, a) {
    if (Array.isArray(a) && a.length > 4 && a[4] !== q.seq && a.every(Number.isFinite)) { q.seq = a[4]; q.age = 0; q.view = a.length > 5 ? a[5] / 1000 : null; q.fresh = true; }
    if (!Array.isArray(a) || a.length < 4 || !a.every(v => typeof v === 'number' && isFinite(v))) return;
    let mx = a[1] / 100, mz = a[2] / 100; const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
    q.cur = { mx, mz, aim: X.readAim(a[0]) }; BUTTONS.forEach((k, b) => { q.cur[k] = a[0] >> b & 1; });
    const n = a[3] | 0;
    if (q.seen !== null) for (let b = 0; b < 5; b++) q.pend[b] = Math.min(2, q.pend[b] + ((n >> b * 3) - (q.seen >> b * 3) & 7));
    q.seen = n;
  }
  function read(q) {   // a pending press is let go first if the button still looks held
    const i = Object.assign({}, q.cur); if (q.seq !== undefined) q.applied = [q.seq, ++q.age];
    BUTTONS.forEach((k, b) => { if (k !== 'run' && q.pend[b] > 0) { if (q.was[b]) i[k] = 0; else { i[k] = 1; q.pend[b]--; } } q.was[b] = i[k] ? 1 : 0; });
    return i;
  }
  const rest = q => { q.cur = X.blank(); q.pend.fill(0); };

  // ---------- the host's match ----------
  function build(hs) {
    if (!Array.isArray(hs.bk) || !X.ARENAS[hs.map] || !X.GAMES[hs.bk[0]]) return null;
    const old = hs.bb && hs.bb.r === hs.rd && hs.bb.g && hs.bb.g.k === hs.bk[0] ? hs.bb : null;
    const men = Object.keys(hs.pl).filter(id => ['red', 'blue', 'us', 'f'].includes(hs.pl[id].t)).map(id => ({ id, cl: hs.pl[id].cl | 0, bot: !!hs.bots[id], team: hs.pl[id].t === 'f' ? '' : hs.pl[id].t, i: hs.pl[id].i | 0 })).sort((a, b) => a.i - b.i);
    if (!men.length) return null;
    const m = new X.Match(hs.map, hs.bk[0], men, { list: hs.bk[1], len: hs.bk[2], seed: Math.floor(Math.random() * 1e9), from: old,mod:hs.cfg.bomb.mod|0 });
    const W = { rd: hs.rd, key: hs.map, m, acc: 0, at: 0, frameAt: -1e9, feeds: new Map(), fx: [] };
    if (old) m.sim.n = (old.e || []).reduce((n, e) => Math.max(n, e[0] | 0), 0) + 50;
    for (const p of men) if (!p.bot) W.feeds.set(p.id, blankFeed());
    for (const id in hs.pl) if (hs.pl[id].al !== 1 && m.players.some(p => p.id === id) && !m.g.o.includes(id)) m.leave(id);
    return (hs._.bomb = W);
  }
  const world = hs => { const W = hs._ && hs._.bomb; return W && W.rd === hs.rd && W.key === hs.map ? W : build(hs); };

  function step(hs, W) {
    const m = W.m;
    // How far behind each player's page draws the others, measured when their newest input arrives.
    for (const [id, q] of W.feeds) {
      if (q.fresh) { q.fresh = false; q.lag = q.view === null ? 0 : X.clamp(m.sim.t - q.view, 0, X.LAG_MOST); }
      const f = m.sim.man(id); if (f) f.lag = q.lag || 0;
    }
    if (hs.ph !== 'pre') m.step(id => { const q = W.feeds.get(id); return q ? read(q) : null; });
    // Sim.step owns the falling flag, ragdoll and voice event together.
    for (const e of m.news.splice(0)) {
      if (e[0] !== 'k') {
        const scorer=hs.pl[e[2]];
        if(scorer && hs.ph==='play' && ['delivery','goal','touchdown','fieldgoal','capture','touch'].includes(e[0]))
          scorer.objectives=(scorer.objectives||0)+1;
        ev(hs, ['bn', ...e]); continue;
      }
      const [, vic, by, how, x, y, z] = e, k = by && hs.pl[by];
      if (k && hs.ph==='play') k.kos = (k.kos || 0) + 1;
      if (!hs.pl[vic]) continue;   // an enemy: the page sees that in the snapshot
      const f = by && !k ? m.sim.man(by) : null;
      ev(hs, ['k', vic, by, x, y, z, how, f ? f.kind : '']);
    }
    for (const id of m.g.o) if (hs.pl[id]) hs.pl[id].al = 0;
    for (const e of m.sim.events) W.fx.push([e[0], KINDS.indexOf(e[1]), r2(e[2]), r2(e[3]), r2(e[4]), r2(e[5]), e[6], m.age]);
    m.sim.events.length = 0;
    while (W.fx.length && (m.age - W.fx[0][7] > .45 || W.fx.length > 22)) W.fx.shift();
  }
  function advance(hs, dt, most) {
    const W = world(hs); if (!W) return null;
    W.acc = Math.min(most || .3, W.acc + dt);
    // A frame that comes a fraction of a millisecond early still takes its step (the debt carries over), so a
    // 60 Hz loop takes exactly one step a frame instead of none and then two.
    while (W.acc >= X.DT - .002) { W.acc -= X.DT; step(hs, W); }
    return W;
  }
  // The host's screen drives the match at the display's pace. When that page is hidden, the game loop takes over (see bots).
  function pump(hs, dt) {
    if (!hs || hs.mode !== 'bomb' || !['pre', 'play', 'end'].includes(hs.ph)) return null;
    const now = performance.now(), old = hs._ && hs._.bomb, W = advance(hs, old && old.at ? Math.min(.25, (now - old.at) / 1000) : dt, .12);
    if (W) W.frameAt = W.at = now;
    return W;
  }

  // Splits people into two even sides, humans first so they are spread out, with a new split every round.
  function sides(hs, ids) { const h = shuffle(ids.filter(id => !hs.bots[id])), b = shuffle(ids.filter(id => hs.bots[id])), flip = Math.random() < .5; return h.concat(b).map((id, i) => [id, (i % 2 === 1) !== flip ? 'blue' : 'red']); }
  function finish(hs, m) {
    const key = m.result.key, list = hs.bk[1];
    if (list === 'ffa') { if (key) m.standing().slice(0, 4).forEach((id, i) => { if (hs.pl[id]) hs.pl[id].sc = (hs.pl[id].sc || 0) + [5, 3, 2, 1][i]; }); }
    else for (const p of m.players) if (hs.pl[p.id] && p.team === key) hs.pl[p.id].sc = (hs.pl[p.id].sc || 0) + 3;
    for(const entry of m.players){
      const p=hs.pl[entry.id];if(!p||m.g.k==='practice')continue;
      const won=list==='ffa'?entry.id===key:entry.team===key;
      p.streak=won?(p.streak||0)+1:0;
      p.badges=(p.badges||0)+1+(won?2:0)+(p.streak>=2?1:0);
    }
    const awards=hs.bbAwards||(hs.bbAwards={});
    for(const [stat,record] of Object.entries({hit:m.g.hit,toss:m.g.toss,flight:m.g.flight,drop:m.g.drop,survive:m.g.survive,own:m.g.own})){
      if(record && record[1]>(awards[stat]?.[1]||0))awards[stat]=record;
    }
    if(m.g.scored && m.g.scored[1]===key && m.g.scored[2] && m.g.t<=10 && m.age-m.g.scored[3]<=10)awards.hero=[m.g.scored[2],1];
    end(hs, 'b:' + (key || (list === 'coop' ? 'lost' : ''))); hs.rem = SHOW;
  }

  const RULES = {
    rounds: hs => hs.cfg.bomb.rounds,
    maps(hs) { const c = hs.cfg.bomb, L = X.arenasFor(listOf(c), gameOf(c)); return L.length ? L : Object.keys(X.ARENAS); },
    orderMaps(hs){
      const c=hs.cfg.bomb,last=hs.bk?.[0],queue=hs.rotation;
      if(!last || gameOf(c))return;
      // Save single-game arenas for a round where they won't force a repeat.
      const i=queue.findIndex(map=>X.gamesFor(listOf(c),map).some(k=>k!==last && k!=='practice'));
      if(i>0)[queue[0],queue[i]]=[queue[i],queue[0]];
    },
    least: hs => least(hs.cfg.bomb),
    pre: hs => hs.rd===1 ? 15 : PRE, play: () => 999,
    assign(hs, ids) {
      const c = hs.cfg.bomb, list = listOf(c), last = Array.isArray(hs.bk) ? hs.bk[0] : '';
      const want = gameOf(c);
      let pool = X.gamesFor(list, hs.map).filter(k=>k!=='practice'||want===k);
      if (want && pool.includes(want)) pool = [want]; else if (pool.length > 1) pool = pool.filter(k => k !== last);
      hs.bk = [pool[Math.floor(Math.random() * pool.length)], list, Math.max(0, Math.min(2, c.len | 0))];
      delete hs.bb; hs._.bomb = null;
      // eight fight; with more, the ones who sat out longest go first
      if(hs.rd===1)hs.bbAwards={};
      const line = ids.filter(id=>hs.bk[0]!=='practice'||!hs.bots[id]).sort((a, b) => (hs.pl[a].pn || 0) - (hs.pl[b].pn || 0) || hs.order.indexOf(a) - hs.order.indexOf(b)), men = line.slice(0, MAX), pairs = list === 'teams' ? sides(hs, men) : shuffle(men).map(id => [id, list === 'coop' ? 'us' : 'f']);
      for (const id of ids) { const p = hs.pl[id]; p.t = ''; p.al = 0; delete p.i; if (hs.rd === 1) { p.streak=p.badges=0;p.fighter=ids.indexOf(id)%X.FIGHTERS.length; p.kos = 0; p.objectives=0; p.pn = 0; } p.sp = [0, 0, 0]; }
      pairs.forEach(([id, t], i) => { const p = hs.pl[id]; p.t = t; p.al = 1; p.i = i; p.pn = (p.pn || 0) + 1; });
      build(hs);
    },
    act() { },
    tick(hs, ros) {
      const W = world(hs); if (!W) return;
      for (const [id, q] of W.feeds) { const r = ros.get(id); if (r && r.me) continue; if (r && r.bi) feed(q, r.bi); else rest(q); }
      for (const p of W.m.players.slice()) if (!hs.pl[p.id] || (hs.pl[p.id].al !== 1 && !W.m.g.o.includes(p.id))) { W.m.leave(p.id); W.feeds.delete(p.id); }
    },
    check(hs) {
      const W = world(hs); if (!W) return;
      const m = W.m, left = m.players, teams = new Set(left.map(p => p.team || p.id));
      hs.rem = Math.max(0, m.g.t);
      if (!m.result && !left.length) m.end('');
      if (!m.result && m.list !== 'coop' && teams.size < 2) m.end([...teams][0] || '');   // everyone else went home
      if (m.result) finish(hs, m);
    },
    bots(hs, ros, dt) {
      const W = world(hs);
      if (W && performance.now() - W.frameAt > 150) { advance(hs, dt); W.at = performance.now(); }
    },
    pub(hs, out) {
      delete out.bb;
      const W = hs._ && hs._.bomb;
      if (hs.ph === 'lobby' || !W || W.rd !== hs.rd) return;
      const s = W.m.pack(); s.r = hs.rd; s.e = W.fx.map(e => [...e.slice(0,7),Math.round(e[7]*1000)]);
      if (s.g.q.length > 40) s.g.q.length = 40;
      s.a = {}; for (const [id, q] of W.feeds) if (q.applied) s.a[id] = q.applied;
      out.bb = s;
    },
  };
  H.addMode('bomb', { name: 'Bomb Brawl', map: 'bbyard', min: 1 }, { list: 1, game: 0, len: 1, rounds: 5, mod:0 }, RULES);

  LM.bomb = { pump, feed, read, blankFeed, pack, listOf, gameOf, least, BUTTONS,
    // the host's own keys go straight in, and so do other players' the moment their update arrives
    own(hs, id, a) { const W = hs && hs._ && hs._.bomb, q = W && W.feeds.get(id); if (q) feed(q, a); },
    heard(hs, id, a) { this.own(hs, id, a); } };
})();
