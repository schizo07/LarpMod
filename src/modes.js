// LarpMod rules. Only the host's copy of the page runs this: it reads everyone's moves, decides
// what happens and publishes the result. It also drives the bots.
(function () {
  'use strict';
  const LM = window.LM;
  const E = LM.E;
  const H = LM.H = {};

  const MODES = {
    ph: { name: 'Prop Hunt', map: 'house', min: 2 },
    bomb: { name: 'Bomb Tag', map: 'roof', min: 2 },
    slash: { name: 'Slasher', map: 'camp', min: 2 },
    mur: { name: 'Murder', map: 'manor', min: 3 },
    dr: { name: 'Deathrun', map: 'lava', min: 2 },
    ttt: { name: 'TTT', map: 'office', min: 3 },
    flood: { name: 'Flood', map: 'tideway', min: 2 },
    dodge: { name:'Dodgeball', map:'bakery', min:2 },
    trash: { name: 'Trash Compactor', map: 'scrapyard', min: 2 },
    gw: { name: 'Guess Who', map: 'plaza', min: 2 },
  };
  for (const k in MODES) if (LM.MAP_MODES && LM.MAP_MODES[k]) MODES[k].map = LM.MAP_MODES[k][0];
  const mapsFor = (mode) => (LM.MAP_MODES && LM.MAP_MODES[mode]) || [MODES[mode].map];
  H.mapsFor = mapsFor;
  H.MODES = MODES;
  H.startLocked=(mode,role)=>mode==='dr' || mode==='bomb' || mode==='dodge' ||
    (mode==='ph' && role==='h') || (mode==='slash' && role==='k') || (mode==='gw' && role==='s');
  const CFG = { flood: { rounds: 4, time: 120, build: 30 }, ttt: { rounds: 4, time: 300 }, trash: { rounds: 4, time: 60 }, dodge: { rounds: 6, time: 60 }, ph: { rounds: 6, time: 240, blind: 30, auto: 1 }, bomb: { rounds: 8, fuse: 1 }, slash: { rounds: 4, time: 300 }, mur: { rounds: 5, time: 300 }, dr: { rounds: 6, time: 240 }, gw: { rounds: 4, time: 240, blind: 30 } };
  const BOT_NAMES = ['Pickles', 'Biscuit', 'Noodle', 'Waffles', 'Sprout', 'Gizmo', 'Pebble', 'Turnip', 'Muffin', 'Bean', 'Zippy', 'Clover'];
  const clone = o => JSON.parse(JSON.stringify(o));
  const rand = (a, b) => a + Math.random() * (b - a);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2;

  H.newState = function (mode) {
    return { v: 1, mode: mode || 'ph', ph: 'lobby', rd: 0, rem: 0, pl: {}, bots: {}, ev: [], evn: 0, win: '', cfg: clone(CFG), order: [], bh: '', bt: 0, fz: [], gate: 0, need: 0, map: MODES[mode || 'ph'].map, mp: '?', rotation: [], bs: 0, bp: 0, gd: [], lt: [], np: [], sm: [], ta: {}, tu: [], bd: [], kf: 0, fn: 0, nf: 0, dn: 0, _: null };
  };
  // the private part of the state, which is not published (rebuilt when a new host takes over)
  function fix(hs) {
    if (!hs._) hs._ = { ai: {}, seen: {}, tt: {}, gap: 1, kc: 0, bc: 0 };
    if (hs.bs === 1 && Array.isArray(hs.bv)) {
      hs._.bv = hs.bv.slice(0,3); hs._.roll = hs.bv[3]; hs._.bft = hs.bv[4];
      delete hs.bv;
    }
    if (!hs.cfg) hs.cfg = clone(CFG);
    for (const k in CFG) if (!hs.cfg[k]) hs.cfg[k] = clone(CFG[k]);
    if (!hs.pl) hs.pl = {};
    if (!Array.isArray(hs.order)) hs.order = Object.keys(hs.pl);
    if (!hs.ev) hs.ev = [];
    if (!MODES[hs.mode]) hs.mode = 'ph';
    if (!hs.map || !LM.MAPS[hs.map]) hs.map = MODES[hs.mode].map;
    if (!hs.mp) hs.mp = hs.map;
    if (!Array.isArray(hs.gd)) hs.gd = [];
    if (!Array.isArray(hs.lt)) hs.lt = [];
    if (!Array.isArray(hs.np)) hs.np = [];
    if (!Array.isArray(hs.tu)) hs.tu = [];
    if (!Array.isArray(hs.bd)) hs.bd = [];
    if (!Array.isArray(hs.sm)) hs.sm = [];
    if (!hs.ta || typeof hs.ta !== 'object') hs.ta = {};
    // Guess Who crowd, rebuilt from the published list when a new host takes over
    if (!hs._.npc) hs._.npc = hs.np.filter(Array.isArray).map(a => ({ i: a[0], x: a[1], y: a[2], z: a[3], yaw: a[4], sk: a[5], vy: 0, ai: {}, dec: a[0] >= 1000 ? 2 : 0 }));
    for (const k of ['gcd', 'tc', 'sw', 'swr', 'sd', 'tl', 'ab', 'spt', 'spc', 'sy']) if (!hs._[k]) hs._[k] = {};
    if (!hs._.ta) { hs._.ta = {}; for (const k in hs.ta) hs._.ta[k] = +hs.ta[k] || 0; }
    if (!hs._.known) hs._.known = {};
    // bots arrive as arrays when adopted from a published state
    for (const id in hs.bots || {}) {
      const b = hs.bots[id];
      if (Array.isArray(b)) hs.bots[id] = { nm: b[0], cl: b[1], x: b[2], y: b[3], z: b[4], yaw: b[5], m: b[6], r: b[7], vy: 0, po: b[8] | 0, fb: b[9] === undefined ? 100 : +b[9] };
    }
    return hs;
  }
  H.fix = fix;

  H.pub = function (hs) {
    const out = {};
    for (const k in hs) if (k !== '_' && k !== 'bots') out[k] = hs[k];
    out.rem = Math.round(hs.rem * 10) / 10;
    out.bt = Math.round(hs.bt * 10) / 10;
    const r2 = v => Math.round(v * 100) / 100;
    out.bots = {};
    for (const id in hs.bots) { const b = hs.bots[id]; out.bots[id] = [b.nm, b.cl, r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), b.m || '', r2(b.r || 0), b.po | 0, b.fb === undefined ? 100 : Math.round(b.fb)]; }
    const r1 = v => Math.round(v * 10) / 10;
    out.np = hs.mode === 'gw' && hs._ && hs._.npc ? hs._.npc.map(n => [n.i, r1(n.x), r1(n.y), r1(n.z), r1(n.yaw), n.sk, n.mv ? 1 : 0, n.po | 0]) : [];
    out.sm = hs.mode === 'gw' && Array.isArray(hs.sm) ? hs.sm.map(a => [r1(a[0]), r1(a[1]), r1(a[2]), r1(a[3])]) : [];
    out.bp = hs.bs && Array.isArray(hs.bp) ? hs.bp.map(r2) : 0;
    if (hs.bs === 1 && hs._?.bv) out.bv = [...hs._.bv.map(r2), hs._.roll || 0, Math.round(hs._.bft * 1000) / 1000];
    if (hs.mode==='dodge' && hs.pies) out.pies=hs.pies.map(([id,...v])=>[id,...v.map(r2)]);
    if (hs.mode !== 'gw') { delete out.np; delete out.sm; }
    if (hs.mode === 'trash' && hs.ph !== 'lobby') out.junk = (hs.junk || []).map(a => a.map(r2));
    else { delete out.junk; delete out.cool; delete out.serial; delete out.stock; }
    if (hs.mode !== 'mur' && hs.mode !== 'ttt') { delete out.gd; delete out.lt; delete out.bd; delete out.kf; }
    if (hs.mode !== 'dr') { delete out.ta; delete out.tu; delete out.fn; }
    if (hs.mode !== 'bomb') { delete out.bs; delete out.bp; delete out.nf; delete out.dn; }
    if (hs.mode !== 'slash') { delete out.fz; delete out.gate; delete out.need; }
    return out;
  };

  function ev(hs, arr) {
    hs.evn = (hs.evn || 0) + 1;
    hs.ev.push([hs.evn].concat(arr));
    while (hs.ev.length > 14) hs.ev.shift();
  }

  H.addBot = function (hs) {
    const used = new Set(Object.values(hs.bots).map(b => b.nm));
    const nm = 'Bot ' + (BOT_NAMES.find(n => !used.has('Bot ' + n)) || ('#' + (Object.keys(hs.bots).length + 1)));
    const id = 'b' + Math.random().toString(36).slice(2, 7);
    hs.bots[id] = { nm, cl: Math.floor(Math.random() * 10), x: 0, y: 0, z: 0, yaw: 0, m: '', r: 0, vy: 0 };
  };
  H.removeBot = function (hs) {
    const ids = Object.keys(hs.bots);
    if (!ids.length) return;
    const id = ids[ids.length - 1];
    delete hs.bots[id]; delete hs.pl[id];
    hs.order = hs.order.filter(x => x !== id);
  };

  const BLAST = 4.5; // bomb blast radius in metres
  function where(hs, ros, id) {
    const b = hs.bots[id];
    if (b) return [b.x, b.y, b.z, b.yaw];
    const r = ros.get(id);
    if (r && Array.isArray(r.p)) return r.p;
    return null;
  }
  const isBot = (hs, id) => !!hs.bots[id];

  function participants(hs, ros) {
    return [...ros.keys()].concat(Object.keys(hs.bots));
  }

  function mapQueue(maps,count) {
    const pool=shuffle(maps);
    if (count>5) return pool;
    const large=['castle','depot','school','mall','ship','camp','farm'];
    return pool.sort((a,b)=>Number(large.includes(a))-Number(large.includes(b)));
  }
  H.start = function (hs, ros) {
    fix(hs);
    const maps = mapsFor(hs.mode);
    delete hs.results;
    hs.rotation = mapQueue(maps,participants(hs,ros).length);
    if (maps.includes(hs.mp)) {
      hs.rotation.splice(hs.rotation.indexOf(hs.mp), 1);
      hs.rotation.unshift(hs.mp);
    }
    hs.order = shuffle(participants(hs, ros));
    hs.rd = 0; hs.dn = 0;
    const was = hs.pl || {};
    hs.pl = {};
    for (const id of hs.order) { hs.pl[id] = { sc: 0 }; if (was[id] && was[id].cl !== undefined) hs.pl[id].cl = was[id].cl; }
    startRound(hs, ros);
  };
  H.toLobby = function (hs) {
    delete hs.pies; delete hs.rafts; delete hs.jobs; delete hs.reports;
    hs.rotation = []; hs.rem = 0;
    hs.ph = 'lobby'; hs.rd = 0; hs.win = ''; hs.bh = ''; hs.fz = []; hs.gate = 0;
    hs.bs = 0; hs.bp = 0; hs.gd = []; hs.lt = []; hs.np = []; hs.sm = []; hs.ta = {}; hs.tu = []; hs.bd = []; hs.kf = 0; hs.fn = 0; hs.dn = 0;
    if (hs._) { hs._.npc = []; hs._.ta = {}; hs._.known = {}; hs._.kn = null; }
    for (const id in hs.pl) { hs.pl[id].t = ''; hs.pl[id].al = 0; }
  };
  H.setMode = function (hs, mode) { if (MODES[mode]) { hs.mode = mode; hs.mp = '?'; hs.map = mapsFor(mode)[0]; H.toLobby(hs); } };
  // Hosts select an opener. Every mode rotates through its own map pool.
  H.setMap = function (hs, name) {
    if (name === '?') { hs.mp = '?'; return; }
    if (mapsFor(hs.mode).includes(name)) hs.mp = hs.map = name;
  };

  function startRound(hs, ros) {
    const ids = participants(hs, ros);
    for (const id of ids) if (!hs.order.includes(id)) hs.order.push(id);
    hs.order = hs.order.filter(id => ids.includes(id));
    hs.rd++; hs.win = ''; hs.bh = ''; hs.bt = 0; hs.fz = []; hs.gate = 0;
    hs.bs = 0; hs.bp = 0; hs.gd = []; hs.lt = []; hs.np = []; hs.sm = []; hs.ta = {}; hs.tu = []; hs.bd = []; hs.kf = 0; hs.fn = 0;
    hs._.kn = null;
    for (const k of ['tc', 'sw', 'swr', 'sd', 'tl', 'ab', 'spt', 'spc', 'sy']) hs._[k] = {};
    for (const id in hs.bots) { hs.bots[id].po = 0; hs.bots[id].fb = 100; }
    hs._.known = {}; hs._.gap = 1; hs._.kc = 0; hs._.bc = 0; hs._.ai = {}; hs._.tt = {}; hs._.npc = []; hs._.ta = {}; hs._.known = {}; hs._.gcd = {}; hs._.lootT = 4;
    // Publish the remaining order with the match so a new host keeps it.
    // Refill before results, keeping the last map out of the next opening slot.
    const list = mapsFor(hs.mode);
    function refill() {
      const queue = mapQueue(list,ids.length);
      if (queue.length > 1 && queue[0] === hs.map) {
        const i = 1 + Math.floor(Math.random() * (queue.length - 1));
        [queue[0], queue[i]] = [queue[i], queue[0]];
      }
      return queue;
    }
    if (!Array.isArray(hs.rotation) || !hs.rotation.length || !hs.rotation.every(n => list.includes(n))) hs.rotation = refill();
    hs.map = hs.rotation.shift();
    if (!hs.rotation.length) hs.rotation = refill();
    E.loadMap(hs.map);
    for (const id in hs.pl) if (!ids.includes(id)) delete hs.pl[id];
    for (const id of ids) {
      const p = hs.pl[id] = hs.pl[id] || { sc: 0 };
      const r = ros.get(id), b = hs.bots[id];
      p.nm = r ? r.name : b.nm; if (p.cl === undefined) p.cl = r ? r.cl : b.cl;
      p.al = 1; p.hp = 100; p.m = ''; p.on = 1;
      delete p.hidden; delete p.down; delete p.guard; delete p.help; delete p.cn; delete p.gn; delete p.lo; delete p.nb; delete p.sk; delete p.rc; delete p.sl; delete p.br; delete p.st;
    }
    M[hs.mode].assign(hs, ids, ros);
    hs.ph = 'pre';
    hs.rem = M[hs.mode].pre(hs);
    ev(hs, ['r', hs.rd]);
  }

  function end(hs, win) {
    hs.ph = 'end'; hs.rem = hs.mode==='dodge'?3:7; hs.win = win;
    ev(hs, ['w', win]);
  }

  function spawnAll(hs, ids, spawns, jitter) {
    const sp = shuffle(spawns);
    ids.forEach((id, i) => {
      const s = sp[i % sp.length];
      const a = i >= sp.length ? (i * 2.4) : 0;
      const x = s[0] + Math.cos(a) * (i >= sp.length ? .9 : 0) + (jitter ? rand(-.3, .3) : 0), z = s[1] + Math.sin(a) * (i >= sp.length ? .9 : 0);
      const yaw = rand(-Math.PI, Math.PI), y = +(s[2] || 0);
      hs.pl[id].sp = [Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round(yaw * 100) / 100];
      if (y) hs.pl[id].sp.push(Math.round(y * 100) / 100);
      const b = hs.bots[id];
      if (b) { b.x = x; b.z = z; b.y = y; b.vy = 0; b.yaw = yaw; b.m = ''; b.r = 0; }
    });
  }

  // ---------- Prop Hunt ----------
  const PH = {
    pre: hs => hs.cfg.ph.blind,
    play: hs => hs.cfg.ph.time,
    rounds: hs => hs.cfg.ph.rounds,
    assign(hs, ids) {
      const n = ids.length, k = Math.max(1, Math.round(n * .4));
      const start = ((hs.rd - 1) * k) % n;
      const hunters = new Set();
      for (let i = 0; i < k; i++) hunters.add(hs.order[(start + i) % n]);
      const W = E.world();
      for (const id of ids) {
        const p = hs.pl[id];
        p.t = hunters.has(id) ? 'h' : 'p';
        if (p.t === 'p') { p.m = 'smallbox'; p.hp = E.propHp('smallbox'); }
      }
      spawnAll(hs, ids, W.spawns, true);
      // prop bots pick something from the house and a quiet spot
      const types = [...new Set(W.def.props.map(p => p[0]))].filter(t => E.propInfo(t).h < 2.1);
      for (const id of ids) {
        const b = hs.bots[id];
        if (!b || hs.pl[id].t !== 'p') continue;
        const t = types[Math.floor(Math.random() * types.length)];
        const info = E.propInfo(t);
        const s = E.freeSpot(Math.random, info.rad + .1);
        b.x = s[0]; b.z = s[1]; b.y = s[2] || 0; b.vy = 0; b.m = t; b.r = Math.floor(Math.random() * 4) * Math.PI / 2;
        hs.pl[id].m = t; hs.pl[id].hp = info.hp;
        hs._.ai[id] = { taunt: rand(20, 60) };
      }
    },
    act(hs, pid, a, ros) {
      const p = hs.pl[pid];
      if (!p || p.al !== 1) return;
      if (a[1] === 's' && p.t === 'h' && hs.ph === 'play') {
        // weapons: 0 rifle, 1 SMG, 2 shotgun (eight pellets, a[2] then maps each prop hit to its pellet count)
        const wi = Math.max(0, Math.min(2, a[7] | 0)), DMG = [12, 7, 9], wp = +a[3];
        let hit = false;
        if (a[2] && typeof a[2] === 'object' && !Array.isArray(a[2])) {
          let n = 0;
          for (const id of Object.keys(a[2]).slice(0, 8)) {
            const q = hs.pl[id], k = Math.max(0, Math.min(8 - n, a[2][id] | 0));
            if (!k || !q || q.t !== 'p' || q.al !== 1) continue;
            n += k; hit = true; hurtProp(hs, ros, id, DMG[wi] * k, pid);
          }
        } else {
          const tgt = typeof a[2] === 'string' ? a[2] : '', q = hs.pl[tgt];
          if (q && q.t === 'p' && q.al === 1) { hit = true; hurtProp(hs, ros, tgt, DMG[wi], pid); }
        }
        // a shot into real furniture (not a hiding player) hurts the hunter
        if (!hit && wp >= 0) phSelf(hs, ros, pid, PH_HURT[wi]);
      } else if (a[1] === 'u' && p.t === 'p' && (hs.ph === 'play' || hs.ph === 'pre')) {
        // a taunt by hand: at most one every TAUNT_CD seconds per prop
        if ((hs._.tc[pid] || 0) > 0) return;
        hs._.tt[pid] = 0; hs._.tc[pid] = TAUNT_CD;
        const i = Math.max(0, Math.min(LM.sfx.taunts - 1, a[2] | 0));
        hs._.tl[pid] = i;
        ev(hs, ['u', pid, i, 1]);
      }
    },
    tick(hs, ros, dt) {
      for (const id in hs._.tc) hs._.tc[id] -= dt;
      for (const id in hs._.sd) hs._.sd[id] = Math.max(0, hs._.sd[id] - SELF_RATE * dt);
      for (const id in hs.pl) {
        const p = hs.pl[id];
        if (p.t !== 'p' || p.al !== 1) continue;
        hs._.sw[id] = (hs._.sw[id] === undefined ? 99 : hs._.sw[id]) + dt;
        const r = ros.get(id);
        const m = r ? (typeof r.m === 'string' && LM.PROPS[r.m] ? r.m : p.m) : p.m;
        // at a round start, wait until the prop's page shows the new round's box (or 3 s) before reading swaps
        let sync = hs._.sy[id] === 1;
        if (!sync) { if (m === p.m) sync = hs._.sy[id] = 1; else { hs._.sy[id] = (hs._.sy[id] || 0) + dt; sync = hs._.sy[id] > 3; } }
        if (sync && m && m !== p.m) {
          // the host enforces the swap cooldown: a second swap too soon is refused once, and the prop is told
          if (hs._.sw[id] < SWAP_CD) {
            if (hs._.swr[id] !== m) { hs._.swr[id] = m; ev(hs, ['sr', id, p.m]); }
          } else {
            const was = E.propHp(p.m || 'smallbox');
            p.hp = Math.max(1, Math.round(E.propHp(m) * p.hp / was));
            p.m = m; hs._.sw[id] = 0; hs._.swr[id] = '';
          }
        }
        if (hs.ph === 'play' && hs.cfg.ph.auto && !isBot(hs, id)) {
          hs._.tt[id] = (hs._.tt[id] || 0) + dt;
          if (hs._.tt[id] > 45 && (hs._.tc[id] || 0) <= 0) { hs._.tt[id] = 0; hs._.tc[id] = TAUNT_CD; ev(hs, ['u', id, nextTaunt(hs, id)]); }
        }
      }
    },
    check(hs) {
      let props = 0, hunters = 0;
      for (const id in hs.pl) { const p = hs.pl[id]; if (p.al === 1) { if (p.t === 'p') props++; else if (p.t === 'h') hunters++; } }
      if (props === 0) end(hs, 'h');
      else if (hunters === 0 || hs.rem <= 0) {
        for (const id in hs.pl) if (hs.pl[id].t === 'p' && hs.pl[id].al === 1) hs.pl[id].sc++;
        end(hs, 'p');
      }
    },
    bots(hs, ros, dt) {
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id];
        if (!p || p.al !== 1) continue;
        const ai = hs._.ai[id] = hs._.ai[id] || {};
        if (p.t === 'p') {
          if (hs.ph === 'play') {
            ai.taunt = (ai.taunt === undefined ? 40 : ai.taunt) - dt;
            if (ai.taunt <= 0 && (hs._.tc[id] || 0) <= 0) { ai.taunt = rand(25, 55); hs._.tc[id] = TAUNT_CD; ev(hs, ['u', id, nextTaunt(hs, id)]); }
          }
          continue;
        }
        if (hs.ph === 'pre') continue;
        wander(b, ai, dt, 4.2);
        if (hs.ph !== 'play') continue;
        ai.shoot = (ai.shoot === undefined ? rand(1, 3) : ai.shoot) - dt;
        if (ai.shoot > 0) continue;
        ai.shoot = rand(1.2, 3.2);
        const eye = [b.x, b.y + 1.6, b.z];
        // a hiding player nearby?
        let best = null, bd = 81;
        for (const tid in hs.pl) {
          const q = hs.pl[tid];
          if (q.t !== 'p' || q.al !== 1) continue;
          const w = where(hs, ros, tid);
          if (!w) continue;
          const dd = d2(w, eye);
          if (dd < bd && E.los(eye, [w[0], w[1] + .3, w[2]])) { bd = dd; best = [tid, w]; }
        }
        if (best && Math.random() < .4) {
          const w = best[1];
          b.yaw = Math.atan2(-(w[0] - b.x), -(w[2] - b.z));
          ev(hs, ['s', id, w[0], w[1] + .3, w[2]]);
          hurtProp(hs, ros, best[0], 12, id);
        } else {
          const W = E.world();
          const near = W.props.filter(q => d2([q.x, 0, q.z], eye) < 100 && E.los(eye, [q.x, q.y + .3, q.z]));
          if (near.length && p.hp > 30) {
            const q = near[Math.floor(Math.random() * near.length)];
            b.yaw = Math.atan2(-(q.x - b.x), -(q.z - b.z));
            ev(hs, ['s', id, q.x, q.y + .3, q.z]);
            phSelf(hs, ros, id, PH_HURT[0]);
          }
        }
      }
    },
  };
  // Prop Hunt: what one shot into furniture costs a hunter (rifle, SMG per bullet, shotgun per blast),
  // with a cap of SELF_RATE health a second on average, so spraying the SMG hurts a lot but doesn't kill in an instant
  const PH_HURT = [6, 5, 10], SELF_RATE = 20, SELF_BURST = 20, SWAP_CD = 2, TAUNT_CD = 4;
  function phSelf(hs, ros, pid, dmg) {
    const p = hs.pl[pid];
    if (!p || p.al !== 1) return;
    const room = Math.max(0, SELF_BURST - (hs._.sd[pid] || 0));
    const d = Math.min(dmg, room);
    if (d <= 0) return;
    hs._.sd[pid] = (hs._.sd[pid] || 0) + d;
    p.hp = Math.round((p.hp - d) * 10) / 10;
    if (p.hp <= 0) { p.hp = 0; p.al = 0; const w = where(hs, ros, pid) || [0, 0, 0]; ev(hs, ['k', pid, '', w[0], w[1], w[2]]); }
  }
  // auto taunts go through all 12, never the same one twice in a row for a prop
  function nextTaunt(hs, id) {
    const n = LM.sfx.taunts, last = hs._.tl[id];
    let i = Math.floor(Math.random() * n);
    if (i === last) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n;
    hs._.tl[id] = i;
    return i;
  }
  function hurtProp(hs, ros, tgt, dmg, by) {
    const q = hs.pl[tgt];
    q.hp -= dmg;
    if (q.hp > 0) return;
    q.hp = 0; q.al = 0;
    const h = hs.pl[by];
    if (h) { h.sc++; h.hp = Math.min(100, h.hp + 25); }
    const w = where(hs, ros, tgt) || [0, 0, 0];
    ev(hs, ['k', tgt, by, w[0], w[1], w[2]]);
  }

  // ---------- Bomb Tag ----------
  function fuseRange(hs) {
    const seconds=[15,20,30][hs.cfg.bomb.fuse] || 20;
    return [seconds,seconds];
  }
  const BOMB = {
    pre: () => 4,
    play: () => 0,
    rounds: hs => hs.cfg.bomb.rounds,
    assign(hs, ids) {
      for (const id of ids) hs.pl[id].t = 'b';
      spawnAll(hs, ids, E.world().spawns, false);
      hs._.gap = .5; hs.nf = fuseRange(hs);
    },
    act(hs, pid, a, ros) {
      if (hs.ph !== 'play' || pid !== hs.bh) return;
      if (a[1] === 'th') return throwBomb(hs, ros, pid, +a[2], +a[3], a[4]);
      if (a[1] === 'z') { if (hs.bs) { hs.bs = 0; hs.bp = 0; hs._.bc = .4; ev(hs, ['bz', pid]); } return; }
      if (a[1] !== 't' || hs._.bc > 0 || hs.bs) return;
      const tgt = a[2], q = hs.pl[tgt];
      if (!q || q.al !== 1 || tgt === pid || (tgt === hs._.lf && hs._.lft > 0)) return;
      const wa = where(hs, ros, pid), wb = where(hs, ros, tgt);
      if (!wa || !wb || d2(wa, wb) > 3.2 * 3.2 || Math.abs(wa[1]-wb[1])>2 || !sight(wa,wb)) return;
      pass(hs, pid, tgt, ros);
    },
    tick() { },
    check(hs, ros, dt) {
      const alive = Object.keys(hs.pl).filter(id => hs.pl[id].al === 1);
      if (!hs.bh) {
        if (alive.length <= 1) { if (alive[0]) hs.pl[alive[0]].sc++; end(hs, alive[0] ? 'b:' + alive[0] : 'b:'); return; }
        hs._.gap -= dt;
        if (hs._.gap <= 0) {
          hs.bh = alive[Math.floor(Math.random() * alive.length)];
          hs._.lf=''; hs._.lft=0;
          const f = hs.nf = fuseRange(hs);
          hs.bt = rand(f[0], f[1]); hs._.bc = 1;
          ev(hs, ['b', hs.bh]);
        }
        return;
      }
      hs._.bc -= dt; hs._.lft = (hs._.lft || 0) - dt;
      hs.bt -= dt;
      const holder = hs.pl[hs.bh];
      if (!holder || holder.al !== 1) { hs.bh = ''; hs.bs = 0; hs.bp = 0; hs._.gap = 1; return; }
      if (hs.bs) flyBomb(hs, ros, dt);
      if (hs.bt <= 0) {
        hs.bs = 0; hs.bp = 0;
        holder.al = 0;
        const w = where(hs, ros, hs.bh) || [0, 0, 0];
        // the blast takes out everyone close by who isn't behind a wall
        const caught = [], positions=[];
        for (const id in hs.pl) {
          const q = hs.pl[id];
          if (id === hs.bh || q.al !== 1) continue;
          const o = where(hs, ros, id);
          if (!o) continue;
          const dist = Math.hypot(o[0] - w[0], o[2] - w[2]), dy = (o[1] || 0) - (w[1] || 0);
          if (dist > BLAST || Math.abs(dy) > 2.6) continue;
          if (!E.los([w[0], (w[1] || 0) + 1.1, w[2]], [o[0], (o[1] || 0) + 1.1, o[2]])) continue;
          q.al = 0; caught.push(id); positions.push(o.slice(0,3).map(r2));
        }
        ev(hs, ['x', hs.bh, Math.round(w[0] * 100) / 100, Math.round((w[1] || 0) * 100) / 100, Math.round(w[2] * 100) / 100, caught, positions]);
        hs.bh = ''; hs.bt = 0; hs._.gap = 2.5;
        hs.dn = (hs.dn | 0) + 1; hs.nf = fuseRange(hs);
        const left = Object.keys(hs.pl).filter(id => hs.pl[id].al === 1);
        if (left.length <= 1) { if (left[0]) hs.pl[left[0]].sc++; end(hs, left[0] ? 'b:' + left[0] : 'b:'); }
      }
    },
    bots(hs, ros, dt) {
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id];
        if (!p || p.al !== 1 || hs.ph === 'pre') continue;
        const ai = hs._.ai[id] = hs._.ai[id] || {};
        // shoved by a tag: fly off with no control for a moment
        if (ai.kb && ai.kb[2] > 0) { ai.kb[2] -= dt; b.vy = b.vy || 0; E.move(b, ai.kb[0], ai.kb[1], dt, .35, 1.8); continue; }
        if (hs.ph === 'play' && hs.bh === id) {
          let best = null, bd = 1e9;
          for (const tid in hs.pl) {
            if (tid === id || hs.pl[tid].al !== 1 || (tid === hs._.lf && hs._.lft > 0)) continue;
            const w = where(hs, ros, tid);
            if (!w) continue;
            const dd = d2(w, [b.x, 0, b.z]);
            if (dd < bd) { bd = dd; best = [tid, w]; }
          }
          if (hs.bs === 2 && Array.isArray(hs.bp)) {
            // go and get the bomb back, or call it back when it is far away
            ai.fetch = (ai.fetch || 0) + dt;
            if (ai.fetch > 2.5 && d2(hs.bp, [b.x, 0, b.z]) > 36) { hs.bs = 0; hs.bp = 0; hs._.bc = .4; ai.fetch = 0; ev(hs, ['bz', id]); }
            else steer(b, ai, hs.bp[0], hs.bp[2], 6.7, dt, false, hs.bp[1] - .2);
          } else if (hs.bs === 1) { ai.fetch = 0; }
          else if (best) {
            ai.fetch = 0;
            steer(b, ai, best[1][0], best[1][2], 6.7, dt, false, best[1][1]);
            ai.thr = (ai.thr === undefined ? rand(1, 3) : ai.thr) - dt;
            if (bd < 1.5 * 1.5 && hs._.bc <= 0 && sight([b.x,b.y,b.z],best[1])) pass(hs, id, best[0], ros);
            else if (ai.thr <= 0 && bd > 3.5 * 3.5 && bd < 11 * 11 && hs._.bc <= 0 && E.los([b.x, b.y + 1.5, b.z], [best[1][0], best[1][1] + 1.2, best[1][2]])) {
              ai.thr = rand(2.5, 6);
              if (Math.random() < .55) {
                const dx = best[1][0] - b.x, dz = best[1][2] - b.z, dd = Math.hypot(dx, dz);
                const yaw = Math.atan2(-dx, -dz) + rand(-.12, .12);
                b.yaw = yaw;
                throwBomb(hs, ros, id, yaw, Math.min(1, Math.max(.2, (dd - 2.5) / 10)));
              }
            }
          }
        } else if (hs.ph === 'play' && hs.bh) {
          const w = where(hs, ros, hs.bh);
          if (w && d2(w, [b.x, 0, b.z]) < 81) {
            const dx = b.x - w[0], dz = b.z - w[2], l = Math.hypot(dx, dz) || 1;
            steer(b, ai, b.x + dx / l * 4 + rand(-1, 1), b.z + dz / l * 4 + rand(-1, 1), 5.8, dt);
          } else wander(b, ai, dt, 4);
        } else wander(b, ai, dt, 3.5);
      }
    },
  };
  function pass(hs, from, to, ros) {
    hs.bh = to; hs._.bc = .8; hs._.lf = from; hs._.lft = 2.5; hs.bs = 0; hs.bp = 0;
    ev(hs, ['p', from, to]);
    // the tag shoves the new holder about 4 m away from the passer with a small hop
    const wa = ros && where(hs, ros, from), wb = ros && where(hs, ros, to);
    let dx = wa && wb ? wb[0] - wa[0] : 0, dz = wa && wb ? wb[2] - wa[2] : 0;
    const l = Math.hypot(dx, dz);
    if (l < .05) { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= l; dz /= l; }
    const b = hs.bots[to];
    if (b) { const ai = hs._.ai[to] = hs._.ai[to] || {}; ai.kb = [dx * KB_SPEED, dz * KB_SPEED, .36]; b.vy = KB_HOP; b.og = false; }
    ev(hs, ['kb', to, Math.round(dx * 100) / 100, Math.round(dz * 100) / 100]);
  }
  const KB_SPEED = 11, KB_HOP = 4; // 11 m/s for the 0.36 s hop: about 4 m
  // the holder aims the bomb with camera yaw and pitch; power 0..1 comes from holding to charge.
  // it bounces off floors and walls, rolls to a stop, and passes to whoever it hits
  H.throwVelocity = (yaw,power,pitch) => {
    const angle=Math.max(-.9,Math.min(.95,pitch))+.12;
    const speed=12+13*Math.max(.15,Math.min(1,power)), sp=speed*Math.cos(angle);
    return [-Math.sin(yaw)*sp,speed*Math.sin(angle),-Math.cos(yaw)*sp];
  };
  H.throwOrigin = ([x,y,z], yaw) => [x - Math.sin(yaw)*.5, y + 1.2, z - Math.cos(yaw)*.5];
  function throwBomb(hs, ros, pid, yaw, power, pitch=0) {
    // The handoff cooldown blocks direct passes. A new carrier can aim and
    // throw immediately, with the previous carrier still immune to a return.
    if (hs.bs || !Number.isFinite(yaw) || !Number.isFinite(power)) return;
    const w = where(hs, ros, pid);
    if (!w) return;
    if (!Number.isFinite(pitch)) return;
    hs._.roll=0;
    hs.bs = 1;
    hs.bp = H.throwOrigin(w,yaw);
    hs._.bv = H.throwVelocity(yaw,power,pitch);
    hs._.bft = 0; hs._.bc = .5;
    ev(hs, ['th', pid]);
  }
  function bump(hs) { const t = Date.now(); if (t - (hs._.bbT || 0) > 300) { hs._.bbT = t; ev(hs, ['bb']); } }
  function flyBomb(hs, ros, dt) {
    const p = hs.bp;
    if (!Array.isArray(p)) { hs.bs = 0; return; }
    if (hs.bs === 2) {
      const w = where(hs, ros, hs.bh);
      if (w && d2(w, p) < 1.4 * 1.4 && Math.abs(w[1] - p[1]) < 2) { hs.bs = 0; hs.bp = 0; hs._.bc = .3; ev(hs, ['bk', hs.bh]); }
      return;
    }
    const v = hs._.bv || [0, 0, 0], T3 = window.THREE;
    hs._.bft = (hs._.bft || 0) + dt;
    const steps = Math.max(ros ? 4 : 1,Math.ceil(dt*100)), R = .18;
    for (let k = 0; k < steps; k++) {
      const h = dt / steps;
      if (!hs._.roll) v[1] -= 22 * h;
      const nx = p[0] + v[0] * h, ny = p[1] + v[1] * h, nz = p[2] + v[2] * h;
      // did it hit someone? fast bombs tag, slow rolling ones only bump into feet
      const fast = Math.hypot(v[0], v[2]) > 2.5 || Math.abs(v[1]) > 2.5;
      for (const id in hs.pl) {
        const q = hs.pl[id];
        if (q.al !== 1 || (id === hs._.lf && hs._.lft > 0) || (id === hs.bh && hs._.bft < .6)) continue;
        const w = where(hs, ros, id);
        if (!w) continue;
        if ((w[0] - nx) ** 2 + (w[2] - nz) ** 2 < .8 * .8 && ny > w[1] - .3 && ny < w[1] + 2.15 && E.los(p,[w[0],w[1]+1,w[2]])) {
          if (id === hs.bh) { hs.bs = 0; hs.bp = 0; hs._.roll = 0; ev(hs, ['bk', id]); return; }
          if (fast) { hs._.roll = 0; pass(hs, hs.bh, id, ros); return; }
        }
      }
      // walls: bounce back along the wall's face
      const len = Math.hypot(nx - p[0], nz - p[2]);
      if (len > 1e-4) {
        const hit = E.ray(new T3.Vector3(p[0], p[1], p[2]), new T3.Vector3((nx - p[0]) / len, 0, (nz - p[2]) / len), len + R, E.world().solid);
        if (hit && hit.face) {
          const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
          let nxn = n.x, nzn = n.z; const nl = Math.hypot(nxn, nzn);
          if (nl > .3) {
            nxn /= nl; nzn /= nl;
            const dot = v[0] * nxn + v[2] * nzn;
            if (dot < 0) { v[0] = (v[0] - 2 * dot * nxn) * .6; v[2] = (v[2] - 2 * dot * nzn) * .6; }
            if (Math.abs(dot) > 3) bump(hs);
            continue;
          }
        }
        if (hit) { v[0] *= -.5; v[2] *= -.5; continue; }
      }
      p[0] = nx; p[2] = nz;
      const g = E.groundAt(nx, nz, .15, Math.max(p[1], ny));
      if (ny <= g + R && v[1] <= 0) {
        p[1] = g + R;
        if (v[1] < -2) {
          // bounce
          if (v[1] < -4) bump(hs);
          v[1] = -v[1] * .55; v[0] *= .82; v[2] *= .82; hs._.roll = 0;
        } else {
          // roll along the ground and slow down
          v[1] = 0; hs._.roll = 1;
          const sp = Math.hypot(v[0], v[2]), ns = Math.max(0, sp - 7 * h);
          if (ns < .35) { hs.bs = 2; hs._.roll = 0; v[0] = v[1] = v[2] = 0; ev(hs, ['bl', hs.bh]); return; }
          v[0] *= ns / sp; v[2] *= ns / sp;
        }
      } else {
        // rolled off an edge
        if (hs._.roll && ny > g + R + .05) hs._.roll = 0;
        p[1] = hs._.roll ? g + R : ny;
      }
      if (p[1] < -30) { hs.bs = 2; hs._.roll = 0; p[1] = Math.max(g, -30); return; }
    }
  }

  // Render flight between snapshots. An empty player list keeps tags and
  // pickups host-only, while walls, gravity and bounces use the same physics.
  H.bombView = function () {
    let sim, owner, round, released, last, until, sample, pending;
    const offset = [0,0,0];
    function seed(p,v) {
      sim = {bs:1, bp:p.slice(), pl:{}, ev:[], _:{bv:v.slice(0,3), roll:v[3] || 0, bft:0}};
    }
    function reset() {
      sim = sample = released = null; pending = false; offset.fill(0);
      return null;
    }
    function launch(s,p,yaw,power,pitch,now) {
      reset();
      owner = s.bh; round = s.rd; pending = true;
      released = last = now; until = now + .6;
      seed(H.throwOrigin(p,yaw), H.throwVelocity(yaw,power,pitch));
    }
    function frame(s,now) {
      if (!s || s.ph !== 'play' || s.mode !== 'bomb' || !s.bh) return reset();
      if (owner !== s.bh || round !== s.rd) reset();
      if (!s.bs && (!pending || now >= until)) return reset();
      if (s.bs && (!Array.isArray(s.bp) || s.bp.length !== 3 || !s.bp.every(Number.isFinite))) return reset();
      if (s.bs && (s.bs === 2 || !Array.isArray(s.bv) || s.bv.length !== 5 || !s.bv.every(Number.isFinite))) {
        reset(); return s.bp;
      }
      const dt = sim ? Math.max(0, now - last) : 0;
      if (sim?.bs === 1 && last < until && dt) flyBomb(sim,null,Math.min(dt,until-last));
      last = now;
      if (s.bs && sample !== s.bv[4]) {
        const previous = sim?.bp;
        owner = s.bh; round = s.rd; pending = false; sample = s.bv[4];
        seed(s.bp,s.bv);
        // Match the thrower's release clock without running indefinitely ahead.
        const lead = released == null ? 0 : Math.min(.2, now - released - sample);
        if (lead > 0) flyBomb(sim,null,lead);
        until = now + .15;
        if (previous) {
          for (let i=0;i<3;i++) offset[i] += previous[i] - sim.bp[i];
          if (Math.hypot(...offset) > 3) offset.fill(0);
        }
      }
      const decay = Math.exp(-dt * 28);
      return sim.bp.map((v,i) => v + (offset[i] *= decay));
    }
    return {launch, frame, reset, get pending() { return pending; }};
  };

  // ---------- Slasher ----------
  const powers = H.slashPowers = {
    Burst: {duration:3, cd:32, info:'Run at full speed for 3s'},
    Focus: {duration:8, cd:35, info:'Double repair and rescue speed for 8s'},
    Mend: {duration:0, cd:65, info:'Heal one injury after the escape burst'},
    Sense: {duration:4, cd:32, info:'Reveal survivors for 4s'},
    Rush: {duration:3, cd:24, info:'Surge forward at high speed for 3s'},
    Shroud: {duration:12, cd:36, info:'Suppress heartbeat and sight warnings for 12s'}
  };
  function usePower(hs,id) {
    const p=hs.pl[id], power=powers[p.power];
    if (!power || p.down || p.cooldown>0) return;
    if (p.power==='Mend') {
      if (p.hp!==50 || p.guard>0) return;
      p.hp=100;
    }
    p.active=power.duration; p.cooldown=power.cd;
    ev(hs,['power',id,p.power]);
  }
  const SL = {
    pre: () => 10,
    play: hs => hs.cfg.slash.time,
    rounds: hs => hs.cfg.slash.rounds,
    assign(hs, ids) {
      const n = ids.length;
      const killer = hs.order[(hs.rd - 1) % n];
      const W = E.world();
      const surv = ids.filter(id => id !== killer);
      let deck=[];
      for (const id of ids) {
        const p=hs.pl[id];
        p.t=id===killer?'k':'s';
        if (!deck.length) deck=shuffle(['Burst','Focus','Mend']);
        p.power=id===killer?shuffle(['Sense','Rush','Shroud'])[0]:deck.pop();
        p.cooldown=p.active=0;
      }
      spawnAll(hs, surv, W.spawns, true);
      const ks = W.def.killerSpawn[Math.floor(Math.random() * W.def.killerSpawn.length)];
      hs.pl[killer].sp = [ks[0], ks[1], 0];
      if (hs.bots[killer]) { const b = hs.bots[killer]; b.x = ks[0]; b.z = ks[1]; b.y = 0; b.yaw = 0; }
      hs.need = Math.min(4,Math.max(2,surv.length));
      for (const id of ids) { delete hs.pl[id].task; delete hs.pl[id].revives; }
      const spots=shuffle(W.def.fuseSpots);
      // Guarantee one elevated objective and keep the other routes optional.
      const upper=spots.findIndex(s=>s[2]>0);
      if (upper>0) spots.unshift(...spots.splice(upper,1));
      hs.fz = spots.slice(0, hs.need + 3).map(s => ({ x:s[0],z:s[1],y:s[2]||0,progress:0,in:0 }));
      hs.gate = 0;
    },
    act(hs, pid, a, ros) {
      const p = hs.pl[pid];
      if (!p || p.al !== 1 || hs.ph !== 'play') return;
      const w = where(hs, ros, pid);
      if (a[1]==='power') return usePower(hs,pid);
      if (a[1] === 'k' && p.t === 'k') {
        if (hs._.kc > 0) return;
        const tgt = a[2], q = hs.pl[tgt];
        if (!q || q.t !== 's' || q.al !== 1) return;
        const wt = where(hs, ros, tgt);
        if (!w || !wt || q.down || q.guard>0 || Math.abs(w[1]-wt[1])>2 || d2(w,wt)>2.9**2 || !sight(w,wt)) return;
        killSurvivor(hs, ros, tgt, pid);
      } else if (p.t==='s' && !p.down && (a[1]==='repair'||a[1]==='rescue')) {
        p.task=[a[1],a[2]];
      }
    },
    tick(hs, ros, dt) {
      hs._.kc -= dt;
      if (hs.ph!=='play') return;
      spotted(hs, ros, dt);
      const helped=new Set();
      for (const id of aliveIds(hs)) {
        const p=hs.pl[id], w=where(hs,ros,id);
        if (p.cooldown>0) p.cooldown=Math.max(0,r2(p.cooldown-dt));
        if (p.active>0) p.active=Math.max(0,r2(p.active-dt));
        const work=p.active && p.power==='Focus'?dt*2:dt;
        if (!w || p.t!=='s') continue;
        if (p.guard>0) p.guard=Math.max(0,r2(p.guard-dt));
        if (p.down) {
          p.down=r2(p.down-dt);
          if (p.down<=0) eliminate(hs,ros,id,p.by);
          continue;
        }
        if (!p.task) continue;
        const [kind,key]=p.task;
        if (kind==='rescue') {
          const q=hs.pl[key], v=where(hs,ros,key);
          if (!q?.down || q.al!==1 || !v || d2(w,v)>2.5**2 || !sight(w,v) || Math.abs(w[1]-v[1])>1.8) { delete p.task; continue; }
          if (helped.has(key)) continue;
          helped.add(key); q.help=r2((q.help||0)+work);
          if (q.help>=4) {
            q.down=q.help=0; q.hp=50; q.guard=4; q.revives=1;
            p.sc++; delete p.task; ev(hs,['saved',key,id]);
          }
        } else {
          const f=hs.fz[key];
          if (!Number.isInteger(key) || !f || f.in || hs.gate || Math.hypot(w[0]-f.x,w[2]-f.z)>2.6 || Math.abs(w[1]-f.y)>1.8 || !sight(w,[f.x,f.y,f.z])) { delete p.task; continue; }
          f.progress=Math.min(12,r2(f.progress+work));
          if (f.progress>=12) {
            f.in=1; delete p.task; p.sc++; ev(hs,['f',id,key]);
            if (hs.fz.filter(x=>x.in).length>=hs.need) { hs.gate=1; ev(hs,['g']); }
          }
        }
      }
      for (const [id,p] of Object.entries(hs.pl)) if (p.down && !helped.has(id)) p.help=0;
      if (hs.gate && hs.ph === 'play') {
        const ez = E.world().def.exitZ;
        for (const id in hs.pl) {
          const q = hs.pl[id];
          if (q.t !== 's' || q.al !== 1) continue;
          const w = where(hs, ros, id);
          if (!q.down && w && Math.abs(w[0])<2.5 && Math.abs(w[2]) > -ez) { q.al = 2; q.sc += 2; ev(hs, ['e', id]); }
        }
      }
    },
    check(hs,ros) {
      let alive = 0, out = 0;
      for (const id in hs.pl) { const q = hs.pl[id]; if (q.t === 's') { if (q.al === 1) alive++; else if (q.al === 2) out++; } }
      if (!aliveIds(hs).some(id=>hs.pl[id].t==='k')) return end(hs,'s');
      if (alive && !aliveIds(hs).some(id=>hs.pl[id].t==='s' && !hs.pl[id].down)) {
        for (const id of aliveIds(hs)) if (hs.pl[id].down) eliminate(hs,ros,id,hs.pl[id].by);
        alive=0;
      }
      if (alive === 0 || hs.rem <= 0) end(hs, out > 0 ? 's' : 'k');
    },
    bots(hs, ros, dt) {
      const W = E.world();
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id];
        if (!p || p.al !== 1) continue;
        const ai = hs._.ai[id] = hs._.ai[id] || {};
        if (hs.ph === 'pre' && p.t === 'k') continue;
        if (hs.ph !== 'play') { wander(b, ai, dt, 2.5); continue; }
        if (p.t === 'k') {
          let best = null, bd = 18 * 18;
          for (const tid in hs.pl) {
            const q = hs.pl[tid];
            if (q.t !== 's' || q.al !== 1 || q.down || q.guard>0) continue;
            const w = where(hs, ros, tid);
            if (!w) continue;
            const dd = d2(w, [b.x, 0, b.z]);
            if (dd < bd) { bd = dd; best = [tid, w]; }
          }
          if (!p.cooldown && (best || p.power==='Sense')) usePower(hs,id);
          if (best) {
            steer(b, ai, best[1][0], best[1][2], p.active && p.power==='Rush'?8.6:5.3, dt, false, best[1][1]);
            if (bd < 1.7 * 1.7 && hs._.kc <= 0) SL.act(hs,id,[0,'k',best[0]],ros);
          } else wander(b, ai, dt, 4.4);
          continue;
        }
        if (p.down) { b.fb=-1; idle(b,dt); continue; }
        if (!p.cooldown && (p.power==='Mend' || (p.power==='Focus' && p.task))) usePower(hs,id);
        // survivor bot
        let kw = null;
        for (const tid in hs.pl) if (hs.pl[tid].t === 'k' && hs.pl[tid].al === 1) kw = where(hs, ros, tid);
        // the flashlight: off to hide when the slasher is close, on otherwise; same battery rules as players
        botLight(b, ai, dt, !(kw && d2(kw, [b.x, 0, b.z]) < 10 * 10));
        if (kw && d2(kw, [b.x, 0, b.z]) < 8 * 8) {
          const dx = b.x - kw[0], dz = b.z - kw[2], l = Math.hypot(dx, dz) || 1;
          if (p.power==='Burst') usePower(hs,id);
          steer(b, ai, b.x + dx / l * 5, b.z + dz / l * 5, p.active && p.power==='Burst'?9:6.2, dt);
          continue;
        }
        const target=aliveIds(hs).find(k=>hs.pl[k].down);
        const v=target && where(hs,ros,target);
        if (v) {
          if (Math.hypot(v[0]-b.x,v[2]-b.z)<2 && sight([b.x,b.y,b.z],v)) { p.task=['rescue',target]; idle(b,dt); }
          else steer(b,ai,v[0],v[2],4.7,dt,false,v[1]);
        } else if (hs.gate) {
          const side=b.z>=0?1:-1;
          steer(b,ai,0,side*(2.5-W.def.exitZ),5,dt,false,0);
        }
        else {
          const dist=f=>Math.hypot(f.x-b.x,f.z-b.z,f.y-b.y);
          const f=hs.fz.filter(f=>!f.in).sort((a,c)=>dist(a)-dist(c))[0];
          if (f && dist(f)<2 && sight([b.x,b.y,b.z],[f.x,f.y,f.z])) { p.task=['repair',hs.fz.indexOf(f)]; idle(b,dt); }
          else if (f) steer(b,ai,f.x,f.z,4.4,dt,false,f.y);
        }
      }
    },
  };
  // Slasher: the killer sees a survivor in front of them (20 m, a cone of about 45 degrees each side, nothing
  // in the way) for 0.3 s: that survivor is told (once every 8 s)
  const SPOT_R = 20, SPOT_CONE = .8, SPOT_T = .3, SPOT_CD = 8;
  function spotted(hs, ros, dt) {
    for (const id in hs._.spc) hs._.spc[id] -= dt;
    let kid = '';
    for (const id in hs.pl) if (hs.pl[id].t === 'k' && hs.pl[id].al === 1) kid = id;
    const kw = kid && !(hs.pl[kid].power==='Shroud' && hs.pl[kid].active) && where(hs, ros, kid);
    for (const id in hs.pl) {
      const q = hs.pl[id];
      if (q.t !== 's') continue;
      let see = false;
      const w = q.al === 1 && kw && where(hs, ros, id);
      if (w) {
        const dx = w[0] - kw[0], dz = w[2] - kw[2], d = Math.hypot(dx, dz);
        if (d < SPOT_R && Math.abs((w[1] || 0) - (kw[1] || 0)) < 6) {
          let a = Math.atan2(-dx, -dz) - (kw[3] || 0);
          a = Math.atan2(Math.sin(a), Math.cos(a));
          if (Math.abs(a) < SPOT_CONE || d < 1.5) {
            const eye = [kw[0], (kw[1] || 0) + 1.75, kw[2]];
            see = E.los(eye, [w[0], (w[1] || 0) + 1.3, w[2]]) || E.los(eye, [w[0], (w[1] || 0) + .5, w[2]]);
          }
        }
      }
      hs._.spt[id] = see ? (hs._.spt[id] || 0) + dt : 0;
      if (see && hs._.spt[id] >= SPOT_T && (hs._.spc[id] || 0) <= 0) { hs._.spc[id] = SPOT_CD; ev(hs, ['sp', id, kid]); }
    }
  }
  // a bot survivor's flashlight battery (b.fb: -1 off, else the charge 0-100 while on); 90 s on, recharges at half that
  function botLight(b, ai, dt, want) {
    if (ai.bat === undefined) { ai.bat = 1; ai.dead = 0; }
    const on = want && !ai.dead;
    if (on) { ai.bat -= dt / 90; if (ai.bat <= 0) { ai.bat = 0; ai.dead = 1; } }
    else { ai.bat = Math.min(1, ai.bat + dt / 180); if (ai.dead && ai.bat >= .15) ai.dead = 0; }
    b.fb = on && !ai.dead ? Math.round(ai.bat * 100) : -1;
  }
  function killSurvivor(hs, ros, tgt, by) {
    const q = hs.pl[tgt];
    hs._.kc=1.8; q.active=0; delete q.task;
    if (q.hp>50) {
      q.hp=50; q.guard=2; ev(hs,['wound',tgt]); return;
    }
    if (q.revives) return eliminate(hs,ros,tgt,by);
    q.down=35; q.by=by; q.hp=0; q.help=0; ev(hs,['down',tgt]);
  }
  function eliminate(hs,ros,tgt,by) {
    const q=hs.pl[tgt]; q.al=0; q.down=0;
    if (hs.pl[by]) hs.pl[by].sc++;
    const w = where(hs, ros, tgt) || [0, 0, 0];
    ev(hs, ['k', tgt, by, w[0], w[1], w[2]]);
  }

  // ---------- Murder ----------
  const CODE_N = 12;
  const CLUE_NEED = 7, GUN_CD = 2.9, KNIFE_SPEED = 24, KNIFE_G = 12, KNIFE_BACK = 25;
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  // a clue somewhere on a walkable floor: [x, z, y]
  const clueCap = hs => Math.min(14, 4 + aliveIds(hs).length);
  const clueDelay = hs => Math.max(4, 13 - aliveIds(hs).length);
  function addClue(hs) {
    // Prefer lightly stocked floors, including walkways above other clues.
    let best, count = Infinity;
    for (let k = 0; k < 12; k++) {
      const s = E.freeSpot(Math.random, .45);
      const floor = hs.lt.filter(l => Math.abs(l[2]-s[2]) < 1.8);
      if (floor.length >= count || floor.some(l => Math.hypot(l[0]-s[0],l[1]-s[1]) < 3)) continue;
      best = s; count = floor.length;
      if (!count) break;
    }
    if (best) hs.lt.push([r1(best[0]), r1(best[1]), r2(best[2] || 0)]);
  }
  const MUR = {
    pre: () => 8,
    play: hs => hs.cfg.mur.time,
    rounds: hs => hs.cfg.mur.rounds,
    assign(hs, ids) {
      const killer = shuffle(ids)[0];
      const others = shuffle(ids.filter(id => id !== killer));
      const names = shuffle([...Array(CODE_N).keys()]);
      ids.forEach((id, i) => { const p = hs.pl[id]; p.t = id === killer ? 'm' : 'i'; p.cn = names[i % CODE_N]; if (id===killer) p.hidden=1; p.gn = 0; p.lo = 0; p.nb = 0; });
      if (others.length) hs.pl[others[0]].gn = 1;
      const spots = []; const r = Math.random;
      for (let i = 0; i < ids.length; i++) spots.push(E.freeSpot(r, .45));
      spawnAll(hs, ids, spots, false);
      hs.lt = []; hs.gd = []; hs.bd = []; hs.kf = 0; hs._.kn = null;
      for (let i = 0; i < clueCap(hs); i++) addClue(hs);
      hs._.lootT = clueDelay(hs);
    },
    act(hs, pid, a, ros) {
      const p = hs.pl[pid];
      if (!p || p.al !== 1 || hs.ph !== 'play') return;
      const w = where(hs, ros, pid);
      if (a[1] === 'k' && p.t === 'm') {
        if (p.hidden) return;
        if (hs._.kc > 0 || hs.kf) return;
        const tgt = a[2], q = hs.pl[tgt];
        if (!q || q.al !== 1 || tgt === pid) return;
        const wt = where(hs, ros, tgt);
        if (w && wt && d2(w, wt) > 3.2 * 3.2) return;
        murKill(hs, ros, tgt, pid, 'k');
      } else if (a[1]==='hideKnife' && p.t==='m' && !hs.kf) {
        p.hidden=p.hidden?0:1;
      } else if (a[1] === 'kt' && p.t === 'm' && !p.hidden) {
        if (hs._.kc > 0 || hs.kf) return;
        throwKnife(hs, ros, pid, +a[2], +a[3]);
      } else if (a[1] === 'dg' && p.t === 'm') {
        disguise(hs, ros, pid, typeof a[2] === 'string' ? a[2] : '');
      } else if (a[1] === 's' && p.gn && p.t !== 'm') {
        const cd = hs._.gcd[pid] || 0;
        if (cd > 0) return;
        hs._.gcd[pid] = GUN_CD;
        const tgt = typeof a[2] === 'string' ? a[2] : '', q = hs.pl[tgt];
        if (!q || q.al !== 1 || tgt === pid) return;
        const wt = where(hs, ros, tgt);
        if (w && wt && !E.los([w[0], w[1] + 1.5, w[2]], [wt[0], wt[1] + 1.1, wt[2]]) && !E.los([w[0], w[1] + 1.5, w[2]], [wt[0], wt[1] + 1.6, wt[2]])) return;
        gunHit(hs, ros, pid, tgt);
      }
    },
    tick(hs, ros, dt) {
      hs._.kc -= dt;
      for (const id in hs._.gcd) hs._.gcd[id] -= dt;
      const down = v => Math.max(0,r2(v-dt));
      for (const id in hs.pl) {
        const q = hs.pl[id];
        if (q.nb > 0) q.nb = down(q.nb);
        if (q.sl > 0) q.sl = down(q.sl); // slowed after shooting an innocent
        if (q.br > 0) q.br = down(q.br); // the murderer drips blood after a kill
      }
      for (const g of hs.gd) if (g[4] > 0) g[4] = down(g[4]);
      if (hs.ph !== 'play') return;
      // Replenish faster in crowded rounds.
      hs._.lootT = (hs._.lootT ?? clueDelay(hs)) - dt;
      if (hs._.lootT <= 0) { hs._.lootT = clueDelay(hs); if (hs.lt.length < clueCap(hs)) addClue(hs); }
      if (hs.kf || hs._.kn) flyKnife(hs, ros, dt);
      for (const id in hs.pl) {
        const q = hs.pl[id];
        if (q.al !== 1) continue;
        const w = where(hs, ros, id);
        if (!w) continue;
        // Everyone can collect clues. Only unarmed bystanders receive revolvers.
        for (let i = hs.lt.length - 1; i >= 0; i--) {
          const l = hs.lt[i];
          if ((l[0] - w[0]) ** 2 + (l[1] - w[2]) ** 2 > 1.2 * 1.2 || Math.abs(w[1] - (l[2] || 0)) > 1.6) continue;
          hs.lt.splice(i, 1);
          q.lo = (q.lo | 0) + 1;
          if (q.lo >= CLUE_NEED) {
            q.lo = 0;
            if (q.t === 'i' && !q.gn) { q.gn = 1; hs._.gcd[id] = 0; ev(hs, ['lb', id]); } else { q.sc++; ev(hs, ['lp', id]); }
          } else ev(hs, ['lo', id]);
        }
        // pick up a dropped revolver (not the murderer, and not someone who just threw it away by shooting an innocent)
        if (q.t !== 'm' && !q.gn) {
          const gi = hs.gd.findIndex(g => (g[0] - w[0]) ** 2 + (g[1] - w[2]) ** 2 < 1.3 * 1.3 && Math.abs(w[1] - (g[2] || 0)) < 1.6 && !(g[3] === id && g[4] > 0));
          if (gi >= 0) { hs.gd.splice(gi, 1); q.gn = 1; hs._.gcd[id] = 0; ev(hs, ['gg', id]); }
        }
      }
    },
    check(hs) {
      let killer = 0, rest = 0;
      for (const id in hs.pl) { const q = hs.pl[id]; if (q.al === 1) { if (q.t === 'm') killer++; else if (q.t === 'i') rest++; } }
      if (!killer) { for (const id in hs.pl) if (hs.pl[id].t === 'i' && hs.pl[id].al === 1) hs.pl[id].sc++; end(hs, 'i'); }
      else if (!rest) { for (const id in hs.pl) if (hs.pl[id].t === 'm') hs.pl[id].sc += 2; end(hs, 'm'); }
      else if (hs.rem <= 0) { for (const id in hs.pl) if (hs.pl[id].t === 'i' && hs.pl[id].al === 1) hs.pl[id].sc++; end(hs, 'i'); }
      if (hs.ph === 'end') { for (const id in hs.pl) { const q = hs.pl[id]; if (q.rc !== undefined) { q.cn = q.rc; delete q.rc; } } }
    },
    bots(hs, ros, dt) {
      let mid = '';
      for (const id in hs.pl) if (hs.pl[id].t === 'm' && hs.pl[id].al === 1) mid = id;
      const mw = mid ? where(hs, ros, mid) : null;
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id];
        if (!p || p.al !== 1) continue;
        const ai = hs._.ai[id] = hs._.ai[id] || {};
        if (hs.ph !== 'play') { wander(b, ai, dt, 2.6, 3); continue; }
        const me = [b.x, b.y, b.z];
        if (p.t === 'm') {
          // just killed: maybe take the body's identity
          if (ai.dg > 0) { ai.dg -= dt; if (ai.dg <= 0) { const bd = hs.bd.find(x => !x[4] && (x[1] - b.x) ** 2 + (x[2] - b.z) ** 2 < 2.4 * 2.4); if (bd) disguise(hs, ros, id, bd[0]); } }
          // the knife is out: go and get it back
          const kn = hs._.kn;
          if (kn) { if (kn.st === 2) steer(b, ai, kn.p[0], kn.p[2], 5.2, dt, false, kn.p[1] - .1); else idle(b, dt); continue; }
          // pick someone who is alone
          let best = null, bd = 16 * 16;
          for (const tid in hs.pl) {
            const q = hs.pl[tid];
            if (tid === id || q.al !== 1) continue;
            const w = where(hs, ros, tid);
            if (!w) continue;
            const dd = d2(w, me);
            if (dd >= bd) continue;
            let seen = 0;
            for (const oid in hs.pl) { if (oid === id || oid === tid || hs.pl[oid].al !== 1) continue; const o = where(hs, ros, oid); if (o && d2(o, w) < 10 * 10 && E.los([o[0], o[1] + 1.5, o[2]], [w[0], w[1] + 1.2, w[2]])) { seen = 1; break; } }
            if (seen && hs.rem > 30 && !p.br) continue;
            bd = dd; best = [tid, w];
          }
          p.hidden=best && bd<2.4**2 ? 0 : 1;
          if (best) {
            const w = best[1];
            ai.thr = (ai.thr === undefined ? rand(2, 5) : ai.thr) - dt;
            // sometimes throw the knife from a distance instead
            if (ai.thr <= 0 && bd > 4 * 4 && bd < 11 * 11 && hs._.kc <= 0 && E.los([b.x, b.y + 1.5, b.z], [w[0], w[1] + 1.2, w[2]])) {
              ai.thr = rand(4, 8);
              if (Math.random() < .5) {
                const dx = w[0] - b.x, dz = w[2] - b.z, D = Math.hypot(dx, dz), tf = D / KNIFE_SPEED;
                const yaw = Math.atan2(-dx, -dz) + rand(-.05, .05);
                const pitch = Math.atan2((w[1] + 1.1) - (b.y + 1.5) + .5 * KNIFE_G * tf * tf, D);
                b.yaw = yaw; throwKnife(hs, ros, id, yaw, pitch);
                continue;
              }
            }
            steer(b, ai, w[0], w[2], 5.2, dt, false, w[1]);
            if (bd < 1.8 * 1.8 && hs._.kc <= 0) { ai.k = (ai.k || 0) + dt; if (ai.k > .35) { ai.k = 0; murKill(hs, ros, best[0], id, 'k'); if (Math.random() < .5) ai.dg = .6; } }
          } else {
            const clue=hs.lt.find(([x,z])=>Math.hypot(x-b.x,z-b.z)<16);
            if (clue) steer(b,ai,clue[0],clue[1],3.4,dt,false,clue[2]);
            else wander(b,ai,dt,3.4,4);
          }
          continue;
        }
        const sf = p.sl > 0 ? .6 : 1; // slowed after shooting an innocent
        const knows = mid && hs._.known[id] === mid;
        const mdist = mw ? d2(mw, me) : 1e9;
        const canSee = mw && mdist < 26 * 26 && E.los([b.x, b.y + 1.5, b.z], [mw[0], mw[1] + 1.2, mw[2]]);
        if (p.gn && knows && canSee) {
          if (mdist > 8 * 8) steer(b, ai, mw[0], mw[2], 5 * sf, dt, false, mw[1]); else idle(b, dt);
          b.yaw = Math.atan2(-(mw[0] - b.x), -(mw[2] - b.z));
          ai.aim = (ai.aim || 0) + dt;
          if (ai.aim > .9 && !((hs._.gcd[id] || 0) > 0)) { ai.aim = 0; hs._.gcd[id] = GUN_CD; ev(hs, ['s', id, mw[0], mw[1] + 1.2, mw[2]]); if (Math.random() < .7) gunHit(hs, ros, id, mid); }
          continue;
        }
        ai.aim = 0;
        if (knows && canSee && mdist < 12 * 12) {
          const dx = b.x - mw[0], dz = b.z - mw[2], l = Math.hypot(dx, dz) || 1;
          steer(b, ai, b.x + dx / l * 5, b.z + dz / l * 5, 5 * sf, dt);
          continue;
        }
        // clues, or a gun on the floor
        let goal = null, gd = 14 * 14;
        if (!p.gn) for (const g of hs.gd) { if (g[3] === id && g[4] > 0) continue; const dd = d2([g[0], g[2] || 0, g[1]], me); if (dd < gd) { gd = dd; goal = g; } }
        if (!goal) for (const l of hs.lt) { const dd = d2([l[0], l[2] || 0, l[1]], me); if (dd < gd) { gd = dd; goal = l; } }
        if (goal) steer(b, ai, goal[0], goal[1], 4.2 * sf, dt, false, goal[2] || 0);
        else wander(b, ai, dt, 3.2 * sf, 4);
      }
    },
  };
  function murKill(hs, ros, tgt, by, how) {
    const q = hs.pl[tgt];
    if (!q || q.al !== 1) return;
    q.al = 0;
    const w = where(hs, ros, tgt) || [0, 0, 0];
    const gy = r2(E.groundBelow(w[0], w[2], w[1] + .2));
    if (q.gn) { q.gn = 0; hs.gd.push([r1(w[0]), r1(w[2]), gy]); }
    // the body stays: the murderer can take its code name and colour
    hs.bd.push([tgt, r1(w[0]), r1(w[2]), gy, 0]);
    while (hs.bd.length > 12) hs.bd.shift();
    if (how === 'k' || how === 'kt') {
      hs._.kc = 1;
      const m = hs.pl[by];
      if (m) {
        m.sc++;
        // a kill ends a disguise, and the murderer drips blood for a while
        if (m.rc !== undefined) { m.cn = m.rc; delete m.rc; }
        m.br = 4;
      }
      // everyone who saw it now knows
      const bw = where(hs, ros, by);
      if (bw) for (const id in hs.pl) {
        if (id === by || hs.pl[id].al !== 1) continue;
        const o = where(hs, ros, id);
        if (o && d2(o,bw)<16**2 && sight(o,bw) && sight(o,w) &&
            (bw[0]-o[0])*-Math.sin(o[3])+(bw[2]-o[2])*-Math.cos(o[3])>0) hs._.known[id] = by;
      }
    }
    ev(hs, ['k', tgt, by, w[0], w[1], w[2], how]);
  }
  function gunHit(hs, ros, by, tgt) {
    const q = hs.pl[tgt], p = hs.pl[by];
    if (!q || !p) return;
    if (q.t === 'm') { p.sc += 2; murKill(hs, ros, tgt, by, 'g'); return; }
    // an innocent: the shooter lives, but drops the gun where they stand, is blinded for a moment and slowed
    murKill(hs, ros, tgt, by, 'g');
    p.sc = Math.max(0, p.sc - 1);
    p.gn = 0; p.sl = 8;
    const w = where(hs, ros, by) || [0, 0, 0];
    hs.gd.push([r1(w[0]), r1(w[2]), r2(E.groundBelow(w[0], w[2], w[1] + .2)), by, 20]);
    ev(hs, ['rdm', by]);
  }
  // the murderer takes a body's code name and colour, until they kill again or the round ends
  function disguise(hs, ros, pid, vid) {
    const p = hs.pl[pid], v = hs.pl[vid];
    const b = hs.bd.find(x => x[0] === vid && !x[4]);
    if (!p || !v || !b || vid === pid) return;
    const w = where(hs, ros, pid);
    if (w && ((w[0] - b[1]) ** 2 + (w[2] - b[2]) ** 2 > 2.6 * 2.6 || Math.abs(w[1] - b[3]) > 2)) return;
    b[4] = 1;
    if (p.rc === undefined) p.rc = p.cn;
    p.cn = v.rc !== undefined ? v.rc : v.cn;
    ev(hs, ['dg', pid]);
  }
  // the thrown knife: a fast arc that kills whoever it hits and sticks where it lands
  function throwKnife(hs, ros, pid, yaw, pitch) {
    if (!isFinite(yaw) || !isFinite(pitch)) return;
    const w = where(hs, ros, pid);
    if (!w) return;
    pitch = Math.max(-1.2, Math.min(1.2, pitch));
    const cp = Math.cos(pitch), d = [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
    hs._.kn = { p: [w[0] + d[0] * .3, (w[1] || 0) + 1.5, w[2] + d[2] * .3], v: [d[0] * KNIFE_SPEED, d[1] * KNIFE_SPEED, d[2] * KNIFE_SPEED], o: pid, t: 0, st: 1, yaw };
    hs._.kc = .5;
    hs.kf = [1, r2(hs._.kn.p[0]), r2(hs._.kn.p[1]), r2(hs._.kn.p[2]), r2(yaw), r2(pitch)];
    ev(hs, ['kt', pid]);
  }
  function flyKnife(hs, ros, dt) {
    let k = hs._.kn;
    let mid = ''; for (const id in hs.pl) if (hs.pl[id].t === 'm') mid = id;
    // a new host only has the published knife: it lies where it is
    if (!k) { if (!Array.isArray(hs.kf)) { hs.kf = 0; return; } k = hs._.kn = { p: [hs.kf[1], hs.kf[2], hs.kf[3]], v: [0, 0, 0], o: mid, t: 0, st: 2, yaw: hs.kf[4] || 0 }; }
    k.t += dt;
    const stick = (x, y, z, who) => { k.st = 2; k.p = [x, y, z]; ev(hs, ['kh', r2(x), r2(y), r2(z), who || '']); };
    if (k.st === 1) {
      const T3 = window.THREE, steps = 4;
      for (let i = 0; i < steps && k.st === 1; i++) {
        const h = dt / steps, p = k.p, v = k.v;
        v[1] -= KNIFE_G * h;
        const n = [p[0] + v[0] * h, p[1] + v[1] * h, p[2] + v[2] * h];
        // people
        let hit = '';
        for (const id in hs.pl) {
          const q = hs.pl[id];
          if (id === k.o || q.al !== 1) continue;
          const w = where(hs, ros, id);
          if (!w) continue;
          if ((w[0] - n[0]) ** 2 + (w[2] - n[2]) ** 2 < .5 * .5 && n[1] > (w[1] || 0) + .1 && n[1] < (w[1] || 0) + 1.95) { hit = id; break; }
        }
        if (hit) {
          const w = where(hs, ros, hit);
          murKill(hs, ros, hit, k.o, 'kt');
          stick(n[0], E.groundBelow(n[0], n[2], (w[1] || 0) + .2) + .04, n[2], hit);
          break;
        }
        // walls and floors
        const len = Math.hypot(n[0] - p[0], n[1] - p[1], n[2] - p[2]);
        if (len > 1e-5) {
          const dir = new T3.Vector3((n[0] - p[0]) / len, (n[1] - p[1]) / len, (n[2] - p[2]) / len);
          const h2 = E.ray(new T3.Vector3(p[0], p[1], p[2]), dir, len + .05, E.world().solid);
          if (h2) { const q = h2.point; stick(q.x - dir.x * .06, q.y - dir.y * .06, q.z - dir.z * .06); break; }
        }
        const g = E.groundAt(n[0], n[2], .05, Math.max(p[1], n[1]));
        if (n[1] <= g + .03) { stick(n[0], g + .03, n[2]); break; }
        k.p = n;
        if (n[1] < -20) { k.t = KNIFE_BACK; break; }
      }
    } else if (k.st === 2) {
      // the murderer walks over it to take it back
      const w = k.o && hs.pl[k.o] && hs.pl[k.o].al === 1 ? where(hs, ros, k.o) : null;
      if (w && (w[0] - k.p[0]) ** 2 + (w[2] - k.p[2]) ** 2 < 1.3 * 1.3 && Math.abs((w[1] || 0) - k.p[1]) < 2) { hs._.kn = null; hs.kf = 0; ev(hs, ['kp', k.o]); return; }
    }
    // it comes back by itself after a while (or when its owner is gone)
    if (k.t >= KNIFE_BACK || !hs.pl[k.o] || hs.pl[k.o].al !== 1) { hs._.kn = null; hs.kf = 0; ev(hs, ['kr', k.o]); return; }
    const v = k.v, sp = Math.hypot(v[0], v[2]);
    hs.kf = [k.st, r2(k.p[0]), r2(k.p[1]), r2(k.p[2]), k.st === 1 && sp > .1 ? r2(Math.atan2(-v[0], -v[2])) : r2(k.yaw), k.st === 1 ? r2(Math.atan2(v[1], sp)) : -.9];
    if (k.st === 1 && sp > .1) k.yaw = Math.atan2(-v[0], -v[2]);
  }

  // ---------- Deathrun ----------
  // Death stands in a walled corridor beside the course, with a button by a window over each trap.
  // The first runner into the end room picks the finale: freerun, or a knife, pistol or fist duel with Death in the arena.
  const FINALES = ['free', 'knife', 'pistol', 'brawl'];
  const DUEL = { knife: { dmg: 50, cd: .7, reach: 2.7 }, brawl: { dmg: 34, cd: .5, reach: 2.5 }, pistol: { dmg: 25, cd: .2, reach: 90 } };
  const DR = {
    pre: () => 6,
    play: hs => hs.cfg.dr.time,
    rounds: hs => hs.cfg.dr.rounds,
    assign(hs, ids) {
      const n = ids.length;
      const death = hs.order[(hs.rd - 1) % n];
      const W = E.world();
      const runners = ids.filter(id => id !== death);
      for (const id of ids) hs.pl[id].t = id === death ? 'd' : 'r';
      spawnAll(hs, runners, W.spawns, true);
      const ds = W.def.deathSpawn, dy = ds[2] || 0, yaw = Math.PI / 2;
      hs.pl[death].sp = [ds[0], ds[1], r2(yaw), dy];
      if (hs.bots[death]) { const b = hs.bots[death]; b.x = ds[0]; b.z = ds[1]; b.y = dy; b.vy = 0; b.yaw = yaw; }
      hs.ta = {}; hs.tu = []; hs._.ta = {}; hs.fn = 0;
    },
    act(hs, pid, a, ros) {
      const p = hs.pl[pid];
      if (!p || p.al !== 1 || hs.ph !== 'play') return;
      const fn = hs.fn;
      if (a[1] === 'tr') { if (p.t === 'd' && !(fn && fn.st === 'duel')) fireTrap(hs, ros, pid, a[2] | 0); return; }
      if (a[1] === 'fc') { if (fn && fn.st === 'choose' && fn.w === pid) startFinale(hs, ros, a[2] | 0); return; }
      if (!fn || fn.st !== 'duel' || (pid !== fn.w && pid !== fn.d)) return;
      const tgt = pid === fn.w ? fn.d : fn.w, D = DUEL[fn.m];
      if (!D || (hs._.gcd[pid] || 0) > 0) return;
      const w = where(hs, ros, pid), wt = where(hs, ros, tgt);
      if (a[1] === 'k' && fn.m !== 'pistol') {
        hs._.gcd[pid] = D.cd - .1;
        if (a[2] !== tgt || !w || !wt || d2(w, wt) > D.reach * D.reach) return;
        duelHit(hs, ros, pid, tgt, D.dmg);
      } else if (a[1] === 's' && fn.m === 'pistol') {
        hs._.gcd[pid] = D.cd - .05;
        if (a[2] !== tgt || !w || !wt) return;
        if (!E.los([w[0], w[1] + 1.5, w[2]], [wt[0], wt[1] + 1.1, wt[2]]) && !E.los([w[0], w[1] + 1.5, w[2]], [wt[0], wt[1] + 1.6, wt[2]])) return;
        duelHit(hs, ros, pid, tgt, D.dmg);
      }
    },
    tick(hs, ros, dt) {
      const W = E.world(), def = W.def, traps = def.traps || [];
      const ta = {};
      for (const k in hs._.ta) { hs._.ta[k] += dt; if (hs._.ta[k] < 6) ta[k] = r2(hs._.ta[k]); }
      hs.ta = ta;
      for (const id in hs._.gcd) hs._.gcd[id] -= dt;
      if (hs.ph !== 'play') return;
      let death = '';
      for (const id in hs.pl) if (hs.pl[id].t === 'd') death = id;
      const fn = hs.fn;
      if (fn) {
        fn.t = Math.max(0, r2(fn.t-dt));
        if (fn.st === 'choose' && fn.t <= 0) startFinale(hs, ros, Math.floor(Math.random() * 4));
        if (fn.st === 'duel') return; // everyone else is watching
      }
      for (const id in hs.pl) {
        const q = hs.pl[id];
        if (q.t !== 'r' || q.al !== 1) continue;
        const w = where(hs, ros, id);
        if (!w) continue;
        if (w[1] < -2.5) { drKill(hs, ros, id, '', w, 'fall'); continue; }
        let hit = false;
        for (const k in hs._.ta) {
          const tr = traps[k];
          if (tr && hs._.ta[k] < E.TRAP_TIME && E.trapKills(tr, hs._.ta[k], w[0], w[1], w[2])) { hit = true; break; }
        }
        if (hit) { drKill(hs, ros, id, death, w, 'trap'); continue; }
        if (w[2] > def.finishZ && def.finishZ-q.sp[1] <= 11*(hs.cfg.dr.time-hs.rem)+1) {
          if (!hs.fn) {
            // the first one in picks the finale (the room holds them while they choose)
            q.sc += 2;
            hs.fn = { st: 'choose', w: id, d: death, m: '', t: 12 };
            ev(hs, ['fc', id]);
          } else if (id !== hs.fn.w) { q.al = 2; q.sc += 2; ev(hs, ['e', id]); }
        }
      }
    },
    check(hs) {
      const fn = hs.fn;
      if (fn && fn.st === 'duel') {
        const a = hs.pl[fn.w], b = hs.pl[fn.d];
        let win = '';
        if (!a || a.al !== 1) win = 'd';
        else if (!b || b.al !== 1) win = 'r';
        else if (fn.t <= 0 || hs.rem <= 0) win = (a.hp | 0) > (b.hp | 0) ? 'r' : 'd';
        if (win) {
          const wid = win === 'r' ? fn.w : fn.d;
          if (hs.pl[wid]) hs.pl[wid].sc += 2;
          fn.st = 'done';
          end(hs, win);
        }
        return;
      }
      if (fn && fn.st === 'free' && fn.t <= 0) {
        for (const id in hs.pl) { const q = hs.pl[id]; if (q.t === 'r' && q.al === 1) { q.al = 2; if (id !== fn.w) q.sc += 2; } }
        fn.st = 'done'; end(hs, 'r'); return;
      }
      let alive = 0, out = 0;
      for (const id in hs.pl) { const q = hs.pl[id]; if (q.t === 'r') { if (q.al === 1) alive++; else if (q.al === 2) out++; } }
      if (fn && hs.pl[fn.w] && hs.pl[fn.w].al === 1) out++;
      if (alive === 0 || hs.rem <= 0) {
        if (!out) for (const id in hs.pl) if (hs.pl[id].t === 'd') hs.pl[id].sc += 2;
        end(hs, out ? 'r' : 'd');
      }
    },
    bots(hs, ros, dt) {
      const W = E.world(), def = W.def, traps = def.traps || [], fn = hs.fn;
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id];
        if (!p || p.al !== 1) continue;
        const ai = hs._.ai[id] = hs._.ai[id] || {};
        if (fn && fn.st === 'duel') {
          if (hs.ph === 'play' && (id === fn.w || id === fn.d)) duelBot(hs, ros, b, ai, dt, id, id === fn.w ? fn.d : fn.w);
          else idle(b, dt);
          continue;
        }
        if (fn && fn.st === 'choose' && fn.w === id) {
          idle(b, dt);
          ai.pick = (ai.pick === undefined ? rand(1, 2.5) : ai.pick) - dt;
          if (ai.pick <= 0 && hs.ph === 'play') { ai.pick = undefined; startFinale(hs, ros, Math.floor(Math.random() * 4)); }
          continue;
        }
        if (p.t === 'd') {
          if (hs.ph !== 'play') { idle(b, dt); continue; }
          // walk along the corridor to the button of the next trap ahead of the runners and set it off when someone is on it
          const rs = [];
          for (const rid in hs.pl) { const q = hs.pl[rid]; if (q.t === 'r' && q.al === 1) { const w = where(hs, ros, rid); if (w) rs.push(w); } }
          let tgt = -1;
          traps.forEach((tr, i) => { if (hs.tu.includes(i) || tgt >= 0) return; if (rs.some(w => w[2] < tr.zone[3])) tgt = i; });
          if (tgt < 0) { idle(b, dt); continue; }
          const tr = traps[tgt];
          steer(b, ai, tr.btn[0] + 1.1, tr.btn[1], 6, dt, true);
          const near = Math.hypot(b.x - tr.btn[0], b.z - tr.btn[1]) < 2.4;
          const on = rs.some(w => w[0] > tr.zone[0] - .2 && w[0] < tr.zone[1] + .2 && w[2] > tr.zone[2] + .2 && w[2] < tr.zone[3] - .4);
          if (near && on) { ai.react = (ai.react === undefined ? rand(.15, .6) : ai.react) - dt; if (ai.react <= 0) { ai.react = undefined; fireTrap(hs, ros, id, tgt); } }
          continue;
        }
        if (hs.ph !== 'play') { idle(b, dt); continue; }
        if (b.z > def.finishZ + 1.5) { idle(b, dt); continue; } // made it: wait in the end room
        runBot(hs, b, ai, dt, traps);
      }
    },
  };
  function teleport(hs, id, x, z, y, yaw) {
    const b = hs.bots[id];
    if (b) { b.x = x; b.z = z; b.y = y; b.vy = 0; b.yaw = yaw; const ai = hs._.ai[id]; if (ai) { ai.path = null; ai.lock = null; } }
    ev(hs, ['tp', id, x, z, y, r2(yaw)]);
  }
  function startFinale(hs, ros, k) {
    const fn = hs.fn;
    if (!fn || fn.st !== 'choose') return;
    const m = FINALES[Math.max(0, Math.min(3, k | 0))], d = hs.pl[fn.d], A = E.world().def.arena;
    if (m === 'free' || !d || d.al !== 1 || !A) {
      fn.st = 'free'; fn.m = 'free'; fn.t = 20;
      ev(hs, ['fm', 'free', fn.w, fn.d]);
      return;
    }
    fn.st = 'duel'; fn.m = m; fn.t = 90;
    for (const id in hs.pl) { const q = hs.pl[id]; if (q.t === 'r' && q.al === 1 && id !== fn.w) q.al = 4; } // watching
    hs.pl[fn.w].hp = 100; d.hp = 100;
    hs._.gcd[fn.w] = hs._.gcd[fn.d] = .8;
    const [ax, az] = A.c, y = A.y || 0;
    teleport(hs, fn.w, ax, az - 6, y, Math.PI);
    teleport(hs, fn.d, ax, az + 6, y, 0);
    ev(hs, ['fm', m, fn.w, fn.d]);
  }
  function duelHit(hs, ros, by, tgt, dmg) {
    const q = hs.pl[tgt];
    if (!q || q.al !== 1) return;
    q.hp = Math.max(0, (q.hp | 0) - dmg);
    if (q.hp > 0) { ev(hs, ['hd', by, tgt, q.hp]); return; }
    const w = where(hs, ros, tgt) || [0, 0, 0];
    drKill(hs, ros, tgt, by, w, hs.fn ? hs.fn.m : 'knife');
  }
  // a duel bot: close in for knives and fists, keep some distance and strafe with the pistol
  function duelBot(hs, ros, b, ai, dt, id, opp) {
    const fn = hs.fn, D = DUEL[fn.m], w = where(hs, ros, opp);
    if (!w || !D) { idle(b, dt); return; }
    const dx = w[0] - b.x, dz = w[2] - b.z, d = Math.hypot(dx, dz) || .01;
    const face = Math.atan2(-dx, -dz);
    if (fn.m === 'pistol') {
      ai.sd = (ai.sd || 0) - dt; if (ai.sd <= 0) { ai.sd = rand(.8, 1.8); ai.sg = Math.random() < .5 ? 1 : -1; }
      let tx = b.x - dz / d * 3 * ai.sg, tz = b.z + dx / d * 3 * ai.sg;
      if (d > 10) { tx = w[0]; tz = w[2]; } else if (d < 4.5) { tx = b.x - dx / d * 3; tz = b.z - dz / d * 3; }
      steer(b, ai, tx, tz, 4.6, dt, true);
      b.yaw = face;
      const eye = [b.x, b.y + 1.5, b.z], tgt = [w[0], w[1] + 1.2, w[2]];
      ai.sh = (ai.sh === undefined ? rand(.6, 1.2) : ai.sh) - dt;
      if (ai.sh <= 0 && (hs._.gcd[id] || 0) <= 0 && E.los(eye, tgt)) {
        ai.sh = rand(.55, 1.1); hs._.gcd[id] = D.cd;
        const miss = Math.random() > .45;
        ev(hs, ['s', id, r2(w[0] + (miss ? rand(-1, 1) : 0)), r2(w[1] + 1.2 + (miss ? rand(-.4, .6) : 0)), r2(w[2] + (miss ? rand(-1, 1) : 0))]);
        if (!miss) duelHit(hs, ros, id, opp, D.dmg);
      }
      return;
    }
    if (d > 1.3) steer(b, ai, w[0], w[2], 5.4, dt, true); else idle(b, dt);
    b.yaw = face;
    if (d < D.reach - .7 && (hs._.gcd[id] || 0) <= 0) {
      ai.k = (ai.k || 0) + dt;
      if (ai.k > .25) { ai.k = 0; hs._.gcd[id] = D.cd + rand(0, .35); ev(hs, ['sw', id]); if (Math.random() < .7) duelHit(hs, ros, id, opp, D.dmg); }
    }
  }
  function fireTrap(hs, ros, pid, i) {
    const tr = (E.world().def.traps || [])[i];
    if (!tr || hs.tu.includes(i)) return;
    const w = where(hs, ros, pid);
    if (w && (Math.hypot(w[0] - tr.btn[0], w[2] - tr.btn[1]) > 3 || Math.abs((w[1] || 0) - (tr.btn[2] || 0)) > 2)) return;
    hs.tu.push(i); hs._.ta[i] = 0; hs.ta[i] = 0;
    ev(hs, ['tr', pid, i]);
  }
  function drKill(hs, ros, id, by, w, how) {
    const q = hs.pl[id];
    q.al = 0;
    if (by && hs.pl[by]) hs.pl[by].sc++;
    ev(hs, ['k', id, by, w[0], w[1], w[2], how]);
  }
  // a runner bot: follow the course, jump gaps, wait for traps that are going off
  function runBot(hs, b, ai, dt, traps) {
    const has = (x, z, up) => { const g = E.groundAt(x, z, .2, b.y + (up || .1)); return g > b.y - 1.6 ? g : null; };
    // wait in front of a trap that is going off
    for (const k in hs._.ta) {
      const tr = traps[k];
      if (!tr || hs._.ta[k] > E.TRAP_TIME - .3) continue;
      if (b.z < tr.zone[2] && b.z > tr.zone[2] - 3) { idle(b, dt); return; }
    }
    ai.hes = (ai.hes === undefined ? rand(0, 1.5) : ai.hes) - dt;
    if (ai.hes > 0) { idle(b, dt); return; }
    const xs = [];
    for (let x = -2.6; x <= 2.61; x += .3) xs.push(x);
    xs.sort((a, c) => Math.abs(a - b.x) - Math.abs(c - b.x));
    const solid = (x, z) => { const g = has(x, z, .6); return g !== null && g <= b.y + 1 && has(x - .28, z, .6) !== null && has(x + .28, z, .6) !== null && has(x, z - .25, .6) !== null && has(x, z + .25, .6) !== null; };
    let tx = b.x, tz = b.z + 3;
    // in the air: keep going where we jumped to
    if (!b.og && ai.lock) { steer(b, ai, ai.lock[0], ai.lock[1], 5.4, dt, true); return; }
    ai.lock = null;
    const ahead = has(b.x, b.z + 1.0, .6);
    if (ahead !== null && ahead <= b.y + .4) {
      // keep going; move over to a line with ground further on
      const lane = xs.find(x => solid(x, b.z + 1.6) && solid(x, b.z + 2.6));
      if (lane !== undefined) { let lo = lane, hi = lane; const z = b.z + 1.6; while (lo > -3 && solid(lo - .15, z)) lo -= .15; while (hi < 3 && solid(hi + .15, z)) hi += .15; tx = Math.abs(hi - lo) < 2.5 ? (lo + hi) / 2 : lane; }
      if (Math.abs(tx - b.x) > .3) tz = b.z + 1.1;
      else { const any = xs.find(x => solid(x, b.z + 1.4)); if (any !== undefined) tx = any; }
    } else if (ahead !== null && ahead > b.y + .4) {
      const up = has(b.x, b.z + .6, .6);
      if (b.og && up !== null && up > b.y + .4) { b.vy = 6.2; ai.lock = [b.x, b.z + 1.6]; }
    } else {
      // a gap: pick somewhere safe to land, then jump at the edge
      let land = null;
      for (let d = .9; d <= 3.6 && !land; d += .25) for (const x of xs) if (solid(x, b.z + d) && solid(x, b.z + d + .4)) {
        // aim for the middle of that platform, not its edge
        const z = b.z + d + .45;
        let lo = x, hi = x;
        while (lo > -3 && solid(lo - .15, z)) lo -= .15;
        while (hi < 3 && solid(hi + .15, z)) hi += .15;
        land = [(lo + hi) / 2, z]; break;
      }
      if (land) {
        tx = land[0]; tz = land[1];
        const dx = tx - b.x, dz = tz - b.z, l = Math.hypot(dx, dz) || 1;
        const edge = has(b.x + dx / l * .5, b.z + dz / l * .5, .3) === null;
        if (b.og && (edge || l < 2.4)) { b.vy = 6.2; ai.lock = [tx, tz]; }
      }
    }
    ai.dbg = [Math.round(tx * 100) / 100, Math.round(tz * 100) / 100, ahead === null ? 'gap' : ahead > b.y + .4 ? 'up' : 'run', b.og ? 1 : 0];
    steer(b, ai, tx, tz, 5.4, dt, true);
  }

  // ---------- Guess Who ----------
  // seats townsfolk (and players) can sit on: [local x spots], local z of the seat, seat height
  const SEATS = { bench: [[-.45, 0, .45], .03, .48], chair: [[0], .02, .48], armchair: [[0], .08, .42], sofa: [[-.5, 0, .5], .1, .42], officechair: [[0], .02, .53] };
  H.SEATS = SEATS;
  // every seat spot of the map: {x, z, y (floor), yaw (facing out), fx, fz (standing spot in front), h}
  function seatSpots() {
    const W = E.world();
    if (W.seatSpots) return W.seatSpots;
    const out = [];
    for (const p of W.props) {
      const S = SEATS[p.type];
      if (!S) continue;
      const th = (p.rot || 0) * Math.PI / 2, c = Math.cos(th), sn = Math.sin(th);
      const ox = sn, oz = c; // the way a sitter faces, in the world
      for (const lx of S[0]) {
        const lz = S[1], x = p.x + lx * c + lz * sn, z = p.z - lx * sn + lz * c;
        const fx = x + ox * .62, fz = z + oz * .62;
        if (!E.navOk(fx, fz, p.y)) continue;
        out.push({ x, z, y: p.y, yaw: Math.atan2(-ox, -oz), fx, fz, h: S[2], wp: p.id });
      }
    }
    W.seatSpots = out;
    return out;
  }
  H.seatSpots = seatSpots;
  // one townsperson (or a hiding bot): walk somewhere, stop, sit on a bench or the floor, turn, look around, hop.
  // n.po: 0 standing, 1 on a seat, 2 on the floor. speedK: a speed burst.
  function npcStep(hs, n, ai, dt, speedK) {
    ai.tm = (ai.tm === undefined ? rand(0, 3) : ai.tm) - dt;
    const st = ai.bs || 'pause';
    if (st === 'seat' || st === 'floor') {
      n.mv = 0;
      if (st === 'floor') idle(n, dt);
      if (ai.tm > 0 && !ai.up) return;
      // get up
      if (st === 'seat' && ai.seat) { n.x = ai.seat.fx; n.z = ai.seat.fz; hs._.seatUse && delete hs._.seatUse[ai.seat.k]; }
      ai.seat = null; ai.up = 0; n.po = 0; n.vy = 0;
      ai.bs = 'pause'; ai.tm = rand(.4, 1.5);
      return;
    }
    if (st === 'job') {
      const [x,z,y]=ai.goal;
      if (Math.hypot(n.x-x,n.z-z)<1.4 && Math.abs(n.y-y)<1 && sight([n.x,n.y,n.z],[x,y,z])) {
        n.mv=0; idle(n,dt); ai.station=(ai.station||0)+dt;
      } else { n.mv=1; steer(n,ai,x,z,2.5,dt,false,y); ai.station=0; }
      if (ai.station>=3.5 || ai.tm<=0) { ai.bs='pause'; ai.tm=1; ai.station=0; }
      return;
    }
    if (st === 'goseat') {
      const S = ai.seat;
      if (!S || ai.tm <= 0) { if (S) delete hs._.seatUse[S.k]; ai.seat = null; ai.bs = 'pause'; ai.tm = rand(.5, 2); return; }
      n.mv = 1;
      steer(n, ai, S.fx, S.fz, 2.5 * (speedK || 1), dt, false, S.y);
      if (Math.hypot(n.x - S.fx, n.z - S.fz) < .45 && Math.abs((n.y || 0) - S.y) < .5) {
        n.x = S.x; n.z = S.z; n.y = S.y; n.vy = 0; n.yaw = S.yaw; n.po = 1; n.mv = 0;
        ai.bs = 'seat'; ai.tm = rand(6, 22);
      }
      return;
    }
    if (st === 'walk') {
      n.mv = 1;
      if (!ai.goal || ai.tm <= 0 || (Math.hypot(ai.goal[0] - n.x, ai.goal[1] - n.z) < 1.2 && Math.abs((ai.goal[2] || 0) - (n.y || 0)) < 1)) { pickNext(hs, n, ai); return; }
      steer(n, ai, ai.goal[0], ai.goal[1], 2.5 * (speedK || 1), dt, false, ai.goal[2] || 0);
      // now and then a little hop while walking
      if (n.og && Math.random() < dt * .02) n.vy = 5.2;
      return;
    }
    n.mv = 0;
    idle(n, dt);
    if (st === 'turn' || st === 'look') {
      // turn to a new heading; looking around swings the head and shoulders side to side
      const want = st === 'turn' ? ai.yaw : ai.yaw + Math.sin((ai.t0 - ai.tm) * 1.7) * .85;
      let d = want - (n.yaw || 0); d = Math.atan2(Math.sin(d), Math.cos(d));
      n.yaw = (n.yaw || 0) + Math.max(-dt * 3, Math.min(dt * 3, d));
    }
    if (ai.tm <= 0) pickNext(hs, n, ai);
  }
  function pickNext(hs, n, ai) {
    const r = Math.random();
    n.po = 0;
    if (hs.jobs && hs.ph==='play' && Math.random()<.34) {
      const p=hs.pl[ai.player];
      const jobs=hs.jobs.filter((_,i)=>!(p?.done & (1<<i)));
      if (jobs.length) {
        ai.goal=shuffle(jobs)[0]; ai.bs='job'; ai.tm=35; ai.pr=0; return;
      }
    }
    // a walk goes somewhere within about 12 m, so the crowd keeps changing what it does
    const near = () => { const x = n.x, z = n.z; const q = E.freeSpot(Math.random, .4, [x - 12, x + 12, z - 12, z + 12]); return q && (q[0] || q[1]) ? q : E.freeSpot(Math.random, .4); };
    if (r < .27) { ai.bs = 'walk'; ai.goal = near(); ai.pr = 0; ai.tm = rand(6, 12); return; }
    if (r < .45) { ai.bs = 'pause'; ai.tm = rand(1, 6); return; }
    if (r < .59) { ai.bs = 'look'; ai.yaw = n.yaw || 0; ai.tm = ai.t0 = rand(2.5, 5); return; }
    if (r < .69) { ai.bs = 'turn'; ai.yaw = (n.yaw || 0) + (Math.random() < .5 ? -1 : 1) * rand(.8, 3); ai.tm = rand(1.5, 3.5); return; }
    if (r < .75) { if (n.og !== false) n.vy = 5.6; ai.bs = 'pause'; ai.tm = rand(.8, 2.5); return; }
    if (r < .9) {
      // a free seat within 14 m
      const use = hs._.seatUse = hs._.seatUse || {};
      const list = seatSpots().filter(S => !use[S.wp + ':' + S.x.toFixed(2)] && Math.abs(S.y - (n.y || 0)) < 1 && (S.x - n.x) ** 2 + (S.z - n.z) ** 2 < 14 * 14);
      if (list.length) {
        const S = list[Math.floor(Math.random() * list.length)];
        ai.seat = Object.assign({ k: S.wp + ':' + S.x.toFixed(2) }, S); use[ai.seat.k] = 1;
        ai.bs = 'goseat'; ai.tm = 14; ai.pr = 0;
        return;
      }
    }
    if (r >= .9 && r < .96) { ai.bs = 'floor'; n.po = 2; ai.tm = rand(5, 14); return; }
    ai.bs = 'pause'; ai.tm = rand(1.5, 4);
  }
  // hider abilities: 0 speed burst (2 s at 1.8x, 25 s), 1 smoke (one a round), 2 disguise swap (30 s), 3 decoy (one a round)
  const AB_CD = [25, 999, 30, 999], SMOKE_T = 8, DECOY_T = 8;
  H.AB_CD = AB_CD;
  function gwAbility(hs, ros, id, k) {
    const p = hs.pl[id];
    if (!p || p.t !== 'h' || p.al !== 1 || hs.ph !== 'play' || !(k >= 0 && k < 4)) return false;
    const cd = hs._.ab[id] = hs._.ab[id] || [0, 0, 0, 0];
    if (cd[k] > 0) return false;
    const w = where(hs, ros, id);
    if (!w) return false;
    cd[k] = AB_CD[k];
    if (k === 0) { ev(hs, ['ab', id, 0, r1(w[0]), r1(w[1]), r1(w[2])]); if (hs.bots[id]) (hs._.ai[id] = hs._.ai[id] || {}).burst = 2; }
    else if (k === 1) { hs.sm.push([w[0], w[1] || 0, w[2], SMOKE_T]); ev(hs, ['ab', id, 1, r1(w[0]), r1(w[1]), r1(w[2])]); }
    else if (k === 2) {
      let sk = p.sk | 0;
      for (let i = 0; i < 8 && sk === (p.sk | 0); i++) sk = Math.floor(Math.random() * 60);
      p.sk = sk;
      ev(hs, ['ab', id, 2, r1(w[0]), r1(w[1]), r1(w[2])]);
    } else {
      hs._.dcn = (hs._.dcn || 0) + 1;
      hs._.npc.push({ i: 1000 + hs._.dcn, x: w[0], y: w[1] || 0, z: w[2], yaw: w[3] || 0, sk: p.sk | 0, vy: 0, ai: {}, dec: DECOY_T, mv: 1, po: 0 });
      ev(hs, ['ab', id, 3, r1(w[0]), r1(w[1]), r1(w[2])]);
    }
    return true;
  }
  // a smoke cloud between two points? (bots can't see through smoke)
  function smoky(hs, a, b) {
    for (const c of hs.sm || []) {
      const cx = c[0], cy = (c[1] || 0) + 1.2, cz = c[2];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = dx * dx + dy * dy + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy + (cz - a[2]) * dz) / L));
      const px = a[0] + dx * t - cx, py = a[1] + dy * t - cy, pz = a[2] + dz * t - cz;
      if (px * px + py * py * 2 + pz * pz < 2.1 * 2.1) return true;
    }
    return false;
  }
  // Jobs use wall-clock countdowns so a time bonus never advances a pending report.
  H.jobs=['Sort mail','Stock shelves','Scan tickets','Trip alarm'];
  function workShift(hs,ros,dt) {
    if (!hs.jobs || hs.ph!=='play') return;
    for (const a of hs.reports) {
      const waiting=a[3]>0;
      a[3]=r2(a[3]-dt);
      if (waiting && a[3]<=0) ev(hs,['report',a[4]]);
    }
    hs.reports=hs.reports.filter(a=>a[3]>-8);
    for (const id of aliveIds(hs)) {
      const p=hs.pl[id], w=where(hs,ros,id);
      if (p.t!=='h' || !w) continue;
      if (p.done===(1<<hs.jobs.length)-1) continue;
      p.due=r2(p.due-dt);
      const i=hs.jobs.findIndex(([x,z,y],j)=>!(p.done & (1<<j)) &&
        Math.hypot(x-w[0],z-w[2])<1.7 && Math.abs(y-w[1])<1 && sight(w,[x,y,z]));
      if (p.job!==i) { p.job=i; p.work=0; }
      if (i>=0) p.work=r2(p.work+dt);
      if (p.work<3) {
        if (p.due<=0) {
          hs.reports.push([r1(w[0]),r1(w[2]),r1(w[1]),0,-1]);
          ev(hs,['report',-1]);
          p.due=20;
        }
        continue;
      }
      p.done|=1<<i; p.work=0; p.job=-1; p.due=55;
      const loud=i===3, cut=Math.min(Math.ceil(hs.rem),loud?20:8);
      hs.rem=Math.max(0,hs.rem-cut);
      hs.reports.push([...hs.jobs[i],loud?0:10,i]);
      if (loud) ev(hs,['report',i]);
      ev(hs,['work',id,i,cut]);
    }
  }
  const GW = {
    pre: hs => hs.cfg.gw.blind,
    play: hs => hs.cfg.gw.time,
    rounds: hs => hs.cfg.gw.rounds,
    assign(hs, ids) {
      const n = ids.length, k = Math.max(1, Math.round(n / 3));
      const start = ((hs.rd - 1) * k) % n;
      const seek = new Set();
      for (let i = 0; i < k; i++) seek.add(hs.order[(start + i) % n]);
      const W = E.world();
      const hiders = ids.filter(id => !seek.has(id)), seekers = ids.filter(id => seek.has(id));
      for (const id of ids) { const p = hs.pl[id]; p.t = seek.has(id) ? 's' : 'h'; p.st = 0; if (p.t === 'h') p.sk = Math.floor(Math.random() * 60); }
      const spots = hiders.map(() => E.freeSpot(Math.random, .45));
      spawnAll(hs, hiders, spots.length ? spots : W.spawns, false);
      spawnAll(hs, seekers, W.spawns, true);
      hs.jobs=[]; hs.reports=[];
      for (let j=0;j<4;j++) {
        let spot;
        for (let tries=0;tries<30;tries++) {
          spot=E.freeSpot(Math.random,.55).map(r2);
          if (hs.jobs.every(([x,z])=>Math.hypot(x-spot[0],z-spot[1])>9)) break;
        }
        hs.jobs.push([spot[0],spot[1],spot[2]||0]);
      }
      for (const id of ids) Object.assign(hs.pl[id],{done:0,job:-1,work:0,due:55});
      const count = Math.max(16, Math.min(24, 12 + hiders.length * 2));
      hs._.npc = []; hs._.seatUse = {}; hs._.dcn = 0; hs.sm = [];
      for (let i = 0; i < count; i++) {
        const q = E.freeSpot(Math.random, .45);
        hs._.npc.push({ i, x: q[0], z: q[1], y: q[2] || 0, vy: 0, yaw: rand(-3, 3), sk: Math.floor(Math.random() * 60), po: 0, ai: { tm: rand(0, 4) } });
      }
      for (const id of hiders) if (hs.bots[id]) hs._.ai[id] = { tm: rand(0, 4), abT: rand(4, 10) };
    },
    act(hs, pid, a, ros) {
      const p = hs.pl[pid];
      if (!p || p.al !== 1 || hs.ph !== 'play') return;
      if (a[1] === 'ab' && p.t === 'h') { gwAbility(hs, ros, pid, a[2] | 0); return; }
      if (p.t !== 's' || a[1] !== 's') return;
      const cd = hs._.gcd[pid] || 0;
      // stunned after hitting a townsperson: no shooting
      if (cd > 0 || p.st > 0) return;
      hs._.gcd[pid] = .35;
      gwShot(hs, ros, pid, typeof a[2] === 'string' ? a[2] : '');
    },
    tick(hs, ros, dt) {
      for (const id in hs._.gcd) hs._.gcd[id] -= dt;
      for (const id in hs._.ab) { const c = hs._.ab[id]; for (let i = 0; i < 4; i++) c[i] -= dt; }
      for (const id in hs.pl) { const q = hs.pl[id]; if (q.st > 0) q.st = Math.max(0, Math.round((q.st - dt) * 100) / 100); }
      workShift(hs,ros,dt);
      for (const c of hs.sm) c[3] -= dt;
      hs.sm = hs.sm.filter(c => c[3] > 0);
      for (let i = hs._.npc.length - 1; i >= 0; i--) {
        const n = hs._.npc[i];
        if (n.dec) {
          // a decoy walks off the way its hider faced, then vanishes in a puff
          n.dec -= dt; n.mv = 1;
          const fx = -Math.sin(n.yaw || 0), fz = -Math.cos(n.yaw || 0);
          n.vy = n.vy || 0;
          E.move(n, fx * 2.6, fz * 2.6, dt, .35, 1.8);
          if (n.dec <= 0) { hs._.npc.splice(i, 1); ev(hs, ['dp', r1(n.x), r1(n.y || 0), r1(n.z)]); }
          continue;
        }
        npcStep(hs, n, n.ai, dt);
      }
    },
    check(hs) {
      let h = 0, s = 0;
      for (const id in hs.pl) { const q = hs.pl[id]; if (q.al === 1) { if (q.t === 'h') h++; else if (q.t === 's') s++; } }
      if (!h) end(hs, 's');
      else if (!s || hs.rem <= 0) { for (const id in hs.pl) if (hs.pl[id].t === 'h' && hs.pl[id].al === 1) hs.pl[id].sc++; end(hs, 'h'); }
    },
    bots(hs, ros, dt) {
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id];
        if (!p || p.al !== 1) {
          if (b) b.po = 0;
          const ai0 = hs._.ai[id];
          if (ai0 && ai0.seat && hs._.seatUse) { delete hs._.seatUse[ai0.seat.k]; ai0.seat = null; }
          continue;
        }
        const ai = hs._.ai[id] = hs._.ai[id] || {};
        if (p.t === 'h') {
          // hiding bots act like the townsfolk, and use their abilities when a seeker comes close
          ai.burst = Math.max(0, (ai.burst || 0) - dt);
          if (hs.ph === 'play') {
            ai.abT = (ai.abT === undefined ? rand(4, 10) : ai.abT) - dt;
            if (ai.abT <= 0) {
              ai.abT = rand(6, 14);
              let near = false;
              for (const tid in hs.pl) { const q = hs.pl[tid]; if (q.t !== 's' || q.al !== 1) continue; const w = where(hs, ros, tid); if (w && d2(w, [b.x, 0, b.z]) < 9 * 9) near = true; }
              if (near) {
                const cd = hs._.ab[id] || [0, 0, 0, 0], ok = [0, 1, 2, 3].filter(k => cd[k] <= 0);
                const k = ok.length ? ok[Math.floor(Math.random() * ok.length)] : -1;
                if (k >= 0 && gwAbility(hs, ros, id, k) && k === 0) {
                  // run off somewhere while it lasts
                  if (ai.bs === 'seat' || ai.bs === 'floor') ai.up = 1; else { ai.bs = 'walk'; ai.goal = E.freeSpot(Math.random, .4); ai.tm = rand(5, 9); ai.pr = 0; }
                }
              }
            }
          }
          ai.player=id;
          npcStep(hs, b, ai, dt, ai.burst > 0 ? 1.8 : 1);
          continue;
        }
        b.po = 0;
        if (hs.ph !== 'play') continue;
        const stun = p.st > 0;
        const report=hs.reports?.filter(a=>a[3]<=0).sort((a,b)=>b[3]-a[3])[0];
        if (report && !stun) steer(b,ai,report[0],report[1],4.4,dt,false,report[2]);
        else wander(b, ai, dt, stun ? 1.8 : 3.6, 2);
        if (stun) continue;
        ai.shoot = (ai.shoot === undefined ? rand(2, 5) : ai.shoot) - dt;
        if (ai.shoot > 0) continue;
        ai.shoot = rand(2.5, 6);
        const eye = [b.x, b.y + 1.6, b.z];
        const hid = [], npc = [];
        const sees = (t) => E.los(eye, t) && !smoky(hs, eye, t);
        for (const tid in hs.pl) { const q = hs.pl[tid]; if (q.t !== 'h' || q.al !== 1) continue; const w = where(hs, ros, tid); if (w && d2(w, eye) < 18 * 18 && sees([w[0], w[1] + 1.2, w[2]])) hid.push([tid, w]); }
        for (const n of hs._.npc) if (d2([n.x, 0, n.z], eye) < 18 * 18 && sees([n.x, (n.y || 0) + 1.2, n.z])) npc.push(['n' + n.i, [n.x, n.y || 0, n.z]]);
        let pick = null;
        if (hid.length && Math.random() < .4) pick = hid[Math.floor(Math.random() * hid.length)];
        else if (npc.length && p.hp > 30 && Math.random() < .5) pick = npc[Math.floor(Math.random() * npc.length)];
        if (!pick) continue;
        const w = pick[1];
        b.yaw = Math.atan2(-(w[0] - b.x), -(w[2] - b.z));
        ev(hs, ['s', id, w[0], (w[1] || 0) + 1.2, w[2]]);
        gwShot(hs, ros, id, pick[0]);
      }
    },
  };
  H.smoky = smoky;
  const STUN = 1.5;
  function gwShot(hs, ros, by, tgt) {
    const p = hs.pl[by];
    if (tgt[0] === 'n' && /^n\d+$/.test(tgt)) {
      const i = +tgt.slice(1), k = hs._.npc.findIndex(n => n.i === i);
      if (k < 0) return;
      const n = hs._.npc[k];
      hs._.npc.splice(k, 1);
      if (n.ai && n.ai.seat && hs._.seatUse) delete hs._.seatUse[n.ai.seat.k];
      ev(hs, ['nk', i, by, Math.round(n.x * 10) / 10, Math.round(n.z * 10) / 10, Math.round((n.y || 0) * 10) / 10, n.sk, r2(n.yaw)]);
      // a wrong shot costs 10 health and stuns the seeker for a moment: no shooting, slowed
      p.hp -= 10; p.st = STUN;
      if (p.hp <= 0) { p.hp = 0; p.al = 0; const w = where(hs, ros, by) || [0, 0, 0]; ev(hs, ['k', by, '', w[0], w[1], w[2], 'npc']); }
      return;
    }
    const q = hs.pl[tgt];
    if (!q || q.t !== 'h' || q.al !== 1) return;
    q.al = 0; p.sc++;
    const w = where(hs, ros, tgt) || [0, 0, 0];
    ev(hs, ['k', tgt, by, w[0], w[1], w[2], 'g']);
  }

  // Trouble in Terrorist Town. Deal roles only after the preparation clock.
  const aliveIds = hs => Object.keys(hs.pl).filter(id => hs.pl[id].al === 1);
  const sight = (a,b) => E.los([a[0],a[1]+1.35,a[2]], [b[0],b[1]+1,b[2]]);
  H.gear = { t: ['Armor','Radar','Knife'], d: ['Armor','Radar','Medkit'] };
  const TTT = {
    rounds: hs => hs.cfg.ttt.rounds,
    pre: () => 15,
    play(hs) {
      const ids = shuffle(aliveIds(hs)), n = ids.length;
      ids.forEach((id,i) => {
        const p = hs.pl[id];
        p.t = i < Math.max(1, Math.floor(n/4)) ? 't' : n >= 4 && i === n-1 ? 'd' : 'i';
        p.lo = p.t === 'i' ? 0 : 1;
      });
      return hs.cfg.ttt.time;
    },
    assign(hs, ids) {
      for (const id of ids) {
        const p = hs.pl[id];
        p.t = '';
        p.karma = p.karma ?? 1000;
        p.penalty = 0;
      }
      spawnAll(hs,ids,E.world().spawns,false);
      for (let i=0; i<Math.max(1,Math.floor(ids.length/3)); i++) hs.gd.push(E.freeSpot(Math.random,.5).map(r2));
    },
    act(hs,id,a,ros) {
      const p=hs.pl[id], w=where(hs,ros,id);
      if (!w || p.al!==1) return;
      if (a[1]==='take' && !p.gn) {
        const i=hs.gd.findIndex(([x,z,y])=>Math.hypot(x-w[0],z-w[2],y-w[1])<2 && sight(w,[x,y,z]));
        if (i>=0) { hs.gd.splice(i,1); p.gn=1; }
      }
      if (hs.ph!=='play') return;
      if (a[1]==='buy' && p.lo>0) {
        const gear=H.gear[p.t]?.[a[2]|0];
        if (gear==='Armor' && !p.br) p.br=1;
        else if (gear==='Radar' && !p.sk) p.sk=1;
        else if (gear==='Knife' && !p.sl) p.sl=1;
        else if (gear==='Medkit' && p.hp<100) p.hp=Math.min(100,p.hp+50);
        else return;
        p.lo--; ev(hs,['gear',id,gear]);
      }
      if (a[1]==='inspect') {
        const b=hs.bd.find(q=>q[0]===a[2]);
        if (!b || Math.hypot(w[0]-b[1],w[2]-b[2],w[1]-b[3])>2.2 || !sight(w,[b[1],b[3],b[2]])) return;
        if (!b[4]) { b[4]=1; ev(hs,['found',id,b[0],b[7]]); }
        if (p.t==='d' && !b[8] && b[6]-hs.rem<45) {
          b[8]=1; p.st=[b[5],r1(hs.rem-10)]; ev(hs,['scan',id]);
        }
      }
      if (a[1]!=='s' && a[1]!=='blade') return;
      if ((hs._.gcd[id]||0)>0) return;
      const knife=a[1]==='blade';
      if (knife && !p.sl) return;
      hs._.gcd[id]=knife ? .7 : p.gn ? .14 : .32;
      const victim=a[2], q=hs.pl[victim], v=where(hs,ros,victim);
      if (!v || !q || q.al!==1 || victim===id || !sight(w,v)) return;
      if (knife) {
        if (d2(w,v)>2.3**2 || Math.abs(w[1]-v[1])>1.6) return;
        delete p.sl;
      }
      if (hs.bots[id] && !knife) ev(hs,['s',id,r2(v[0]),r2(v[1]+1),r2(v[2])]);
      // Witnesses react to visible attacks, never to a hidden team flag alone.
      for (const bot in hs.bots) {
        const o=where(hs,ros,bot);
        if (bot===victim || (d2(o,w)<400 &&
            (w[0]-o[0])*-Math.sin(o[3])+(w[2]-o[2])*-Math.cos(o[3])>0 && sight(o,w) && sight(o,v) && hs._.known[bot]!==victim))
          hs._.known[bot]=id;
      }
      const head=!knife && Number.isFinite(a[5]) && a[5]>v[1]+1.48;
      const friendly = (q.t==='t') === (p.t==='t');
      const multiplier = Math.max(.5, p.karma / 1000);
      const damage = Math.round((knife ? 100 : (p.gn ? 23 : 34) * (head ? 2 : 1) * (q.br ? .7 : 1)) * multiplier);
      if (friendly) p.penalty += Math.round(Math.min(q.hp,damage) * q.karma / 1000);
      q.hp=Math.max(0,q.hp-damage);
      if (q.hp) return;
      q.al=0;
      const weapon=knife?'knife':p.gn?'rifle':'pistol';
      hs.bd.push([victim,r2(v[0]),r2(v[2]),r2(v[1]),0,id,r1(hs.rem),weapon]);
      if (q.gn) hs.gd.push([r2(v[0]),r2(v[2]),r2(v[1])]);
      if (friendly) { p.sc-=2; p.penalty+=100; }
      else { p.sc++; if (p.t==='t') p.lo++; }
      if (q.t==='t') for (const k of aliveIds(hs)) if (hs.pl[k].t==='d') hs.pl[k].lo++;
      ev(hs,['k',victim,id,r2(v[0]),r2(v[1]),r2(v[2]),knife?'knife':'g']);
    },
    tick(hs,ros,dt) {
      for (const id in hs._.gcd) hs._.gcd[id]-=dt;
    },
    check(hs) {
      const live=aliveIds(hs), traitors=live.filter(id=>hs.pl[id].t==='t');
      const win=!traitors.length ? 'i' : live.length===traitors.length ? 't' : hs.rem<=0 ? 'i' : '';
      if (!win) return;
      for (const p of Object.values(hs.pl)) {
        if (!p.t) continue;
        if ((p.t==='t')===(win==='t')) p.sc+=2;
        p.karma = Math.max(500, Math.min(1000, p.karma + (p.penalty ? -p.penalty : 75)));
      }
      end(hs,win);
    },
    bots(hs,ros,dt) {
      for (const id in hs.bots) {
        const p=hs.pl[id], b=hs.bots[id], ai=hs._.ai[id]||(hs._.ai[id]={});
        if (p.al!==1 || hs.ph==='end') continue;
        const w=where(hs,ros,id);
        if (!p.gn) TTT.act(hs,id,[0,'take'],ros);
        if (p.lo && !p.br) TTT.act(hs,id,[0,'buy',0],ros);
        const body=hs.bd.find(q=>!q[4] && Math.hypot(q[1]-b.x,q[2]-b.z,q[3]-b.y)<2);
        if (body) TTT.act(hs,id,[0,'inspect',body[0]],ros);
        let target, pos, best=32**2;
        for (const k of aliveIds(hs)) {
          if (k===id || (p.t==='t' ? hs.pl[k].t==='t' : hs._.known[id]!==k)) continue;
          const v=where(hs,ros,k);
          if (v && d2(v,w)<best && sight(w,v)) { target=k; pos=v; best=d2(v,w); }
        }
        // Look for a quieter opening before starting a public firefight.
        if (target && p.t==='t' && !ai.exposed && !hs._.known[id] &&
            hs.rem > 30) {
          const watched = aliveIds(hs).some(k => {
            if (k===target || hs.pl[k].t==='t') return false;
            const o=where(hs,ros,k);
            return o && d2(o,w)<400 && sight(o,w) && sight(o,pos);
          });
          if (watched || hs.cfg.ttt.time-hs.rem < (ai.cover ??= rand(6,14))) target=null;
        }
        if (!target) { ai.delay=rand(.7,1.6); wander(b,ai,dt,3.7,1); continue; }
        b.yaw=Math.atan2(b.x-pos[0],b.z-pos[2]);
        idle(b,dt);
        ai.delay=(ai.delay??1)-dt;
        if (ai.delay<=0) {
          ai.exposed=true;
          ai.delay=rand(.45,.95);
          if (Math.random()<.68) TTT.act(hs,id,[0,'s',target],ros);
          else ev(hs,['s',id,r1(pos[0]+1),r1(pos[1]+1),r1(pos[2])]);
        }
      }
    },
  };

  // Type, half width, half height, half depth, starting supply, recovery time.
  H.junk = [['barrel',.34,.45,.34,38,.9],['washer',.36,.43,.35,24,1.1],
    ['sofa',.9,.45,.46,15,1.5],['dumpster',.9,.65,.55,12,1.8],['car',1, .85,2,6,2.6]];
  // Solve launch velocity for a floor target. Pitch determines range.
  H.landing = (x,z,yaw,pitch,bin,i,eye=7.6) => {
    const [,rx,,rz]=H.junk[i];
    const range=eye/Math.tan(Math.max(.12,Math.min(1.5,-pitch)));
    return [Math.max(rx-bin[0],Math.min(bin[0]-rx,x-Math.sin(yaw)*range)),
      Math.max(rz,Math.min(bin[1]-rz,z-Math.cos(yaw)*range))];
  };
  function toss(hs,id,x,tx,tz,i) {
    const j=H.junk[i];
    if (!j || hs.stock[i]<=0 || hs.cool>0) return;
    const time=.39+tz*.016, y=7.6;
    hs.stock[i]--; hs.cool=r2(j[5]*.72);
    // serial, model, centre xyz, velocity xyz, age
    hs.junk.push([++hs.serial,i,r2(x),y,j[3],r2((tx-x)/time),r2((j[2]-y)/time+11*time),r2((tz-j[3])/time),0]);
    ev(hs,['toss',id,i]);
  }
  // Resolve the shallowest axis first. Use approximate volume as mass so
  // a car can send a resting barrel across the bin on a second impact.
  function collideJunk(a,b) {
    const A=H.junk[a[1]], B=H.junk[b[1]];
    let axis=0, overlap=Infinity;
    for (let k=2;k<=4;k++) {
      const depth=A[k-1]+B[k-1]-Math.abs(a[k]-b[k]);
      if (depth<=0) return;
      if (depth<overlap) { overlap=depth; axis=k; }
    }
    const massA=A[1]*A[2]*A[3], massB=B[1]*B[2]*B[3], share=massB/(massA+massB);
    const normal=a[axis]<b[axis] ? -1 : 1, v=axis+3;
    a[axis]+=normal*overlap*share;
    b[axis]-=normal*overlap*(1-share);
    const relative=a[v]-b[v];
    if (relative*normal>=0) return;
    a[v]-=1.5*relative*share;
    b[v]+=1.5*relative*(1-share);
  }
  const TRASH = {
    rounds: hs=>hs.cfg.trash.rounds, pre:()=>6, play:hs=>hs.cfg.trash.time,
    assign(hs,ids) {
      const owner=hs.order[(hs.rd-1)%ids.length];
      hs.stock=H.junk.map(j=>j[4]); hs.serial=0; hs.junk=[]; hs.cool=0;
      spawnAll(hs,ids.filter(id=>id!==owner),E.world().spawns,false);
      for (const id of ids) {
        const p=hs.pl[id], boss=id===owner;
        p.t=boss?'boss':'v';
        if (boss) p.sp=[0,-.12,Math.PI,6]; else p.sp[2]=0;
        if (hs.bots[id]) Object.assign(hs.bots[id],{x:p.sp[0],z:p.sp[1],y:p.sp[3]||0,yaw:p.sp[2],vy:0});
      }
    },
    act(hs,id,a,ros) {
      if (a[1]!=='throw' || hs.ph!=='play' || hs.pl[id].t!=='boss' || hs.pl[id].al!==1) return;
      const w=where(hs,ros,id), bin=E.world().def.bin;
      if (!w || !Number.isFinite(a[3]) || !Number.isFinite(a[4]) || Math.cos(a[3])>=0) return;
      const x=Math.max(2-bin[0],Math.min(bin[0]-2,w[0]));
      const i=a[2]|0;
      const eye=w[1]+(ros.get(id)?.cr ? 1 : 1.6);
      if (H.junk[i]) toss(hs,id,x,...H.landing(w[0],w[2],a[3],a[4],bin,i,eye),i);
    },
    tick(hs,ros,dt) {
      if (hs.ph!=='play') return;
      const [width,depth]=E.world().def.bin, ids=aliveIds(hs), boss=ids.find(id=>hs.pl[id].t==='boss');
      hs.cool=Math.max(0,r2(hs.cool-dt));
      const steps=Math.max(1,Math.ceil(dt/.016)), h=dt/steps;
      for (let n=0;n<steps;n++) {
        for (let i=0;i<hs.junk.length;i++) {
          const a=hs.junk[i];
          a[2]+=a[5]*h; a[3]+=a[6]*h-11*h*h; a[4]+=a[7]*h; a[6]-=22*h;
          for (let j=0;j<i;j++) collideJunk(a,hs.junk[j]);
        }
        for (const a of hs.junk) {
          const [,rx,ry,rz]=H.junk[a[1]];
          if (Math.abs(a[2])>width-rx) {
            a[2]=Math.sign(a[2])*(width-rx);
            if (a[2]*a[5]>0) a[5]*=-.76;
          }
          if (a[4]<rz || a[4]>depth-rz) {
            if ((a[4]-depth/2)*a[7]>0) a[7]*=-.76;
            a[4]=Math.max(rz,Math.min(depth-rz,a[4]));
          }
          if (a[3]<ry) {
            a[3]=ry; a[6]=a[6]<-1 ? -a[6]*.44 : Math.max(0,a[6]);
            a[5]*=Math.exp(-2*h); a[7]*=Math.exp(-2*h);
          }
          if (Math.hypot(a[5],a[6],a[7])<2) continue;
          for (const id of ids) {
            const p=hs.pl[id], w=where(hs,ros,id);
            if (!w || id===boss || !p.al || Math.abs(w[0]-a[2])>rx+.32 || Math.abs(w[2]-a[4])>rz+.32 ||
                w[1]>a[3]+ry || w[1]+(ros.get(id)?.cr?1.2:1.8)<a[3]-ry) continue;
            p.hp=0; p.al=0;
            if (boss) hs.pl[boss].sc++;
            ev(hs,['k',id,boss||'',r1(w[0]),r1(w[1]),r1(w[2]),'junk']);
          }
        }
      }
      for (const a of hs.junk) a[8]=r2(a[8]+dt);
      hs.junk=hs.junk.filter(a=>a[8]<6);
    },
    check(hs) {
      const ids=aliveIds(hs), left=ids.filter(id=>hs.pl[id].t==='v');
      if (left.length && left.length<ids.length && hs.rem>0 && (hs.junk.length || hs.stock.some(n=>n))) return;
      for (const id of left) hs.pl[id].sc+=3;
      end(hs,left.length?'v':'boss');
    },
    bots(hs,ros,dt) {
      const [width,depth]=E.world().def.bin;
      for (const id in hs.bots) {
        const b=hs.bots[id], p=hs.pl[id], ai=hs._.ai[id]||(hs._.ai[id]={});
        if (!p.al || hs.ph!=='play') continue;
        if (p.t==='boss') {
          if (hs.cool>0) continue;
          const victim=shuffle(aliveIds(hs).filter(k=>k!==id))[0];
          const w=where(hs,ros,victim);
          if (!w) continue;
          b.yaw=Math.atan2(b.x-w[0],b.z-w[2]);
          const i=shuffle(H.junk.map((_,i)=>i).filter(i=>hs.stock[i]))[0];
          if (i===undefined) continue;
          const [,rx,,rz]=H.junk[i];
          toss(hs,id,b.x,Math.max(rx-width,Math.min(width-rx,w[0]+rand(-1,1))),Math.max(rz,Math.min(depth-rz,w[2]+rand(-1,1))),i);
          hs.cool+=.25;
        } else {
          ai.timer=(ai.timer||0)-dt;
          if (ai.timer<=0) { ai.x=rand(1-width,width-1); ai.z=rand(1,depth-1); ai.timer=rand(.7,2); }
          steer(b,ai,ai.x,ai.z,4.3,dt,true);
        }
      }
    },
  };

  // Dodgeball. Red plays at positive Z. The centre stripe blocks feet only.
  const side = p => p.t==='red'?1:-1;
  function throwPie(hs,id,w,yaw,pitch,low) {
    const p=hs.pl[id];
    if (!w || p.reload>0 || p.catching>0 || w[2]*side(p)<.3 ||
        !Number.isFinite(yaw) || !Number.isFinite(pitch) || Math.cos(yaw)*side(p)<=0) return;
    const speed=26*Math.cos(pitch);
    // Owner, centre XYZ, velocity XYZ. Pies travel through the centre barrier.
    hs.pies.push([id,w[0],w[1]+(low?1:1.5),w[2],-Math.sin(yaw)*speed,26*Math.sin(pitch)+1,-Math.cos(yaw)*speed]);
    p.reload=1.15;
  }
  function outPie(hs,ros,id,by,caught) {
    const p=hs.pl[id], w=where(hs,ros,id);
    if (p?.al!==1 || !w) return;
    p.hp=p.al=0; hs.pl[by].sc++;
    ev(hs,['k',id,by,r1(w[0]),r1(w[1]),r1(w[2]),caught?'catch':'pie']);
  }
  const DODGE = {
    rounds:hs=>hs.cfg.dodge.rounds, pre:()=>4, play:hs=>hs.cfg.dodge.time,
    assign(hs) {
      hs.pies=[];
      const order=hs.order.slice();
      // Rotate the extra player in odd-sized games.
      if (order.length%2) order.push(...order.splice(0,(hs.rd-1)%order.length));
      order.forEach((id,i)=>{
        const p=hs.pl[id], slot=i>>1, count=Math.ceil((order.length-i%2)/2);
        p.t=i%2?'blue':'red'; p.reload=p.catching=p.glove=0;
        const x=14*((slot+.5)/count-.5), z=side(p)*(7+slot%2*1.5), yaw=z>0?0:Math.PI;
        p.sp=[x,z,yaw];
        if (hs.bots[id]) Object.assign(hs.bots[id],{x,y:0,z,yaw,vy:0});
      });
    },
    act(hs,id,a,ros) {
      const p=hs.pl[id];
      if (hs.ph!=='play' || p?.al!==1) return;
      if (a[1]==='pie') throwPie(hs,id,where(hs,ros,id),a[2],a[3],ros.get(id)?.cr);
      if (a[1]==='catch' && !p.glove && p.reload<=.95) { p.catching=.32; p.glove=2.5; }
    },
    tick(hs,ros,dt) {
      if (hs.ph!=='play') return;
      const ids=aliveIds(hs), steps=Math.max(1,Math.ceil(dt/.01)), h=dt/steps;
      hs.pies=hs.pies.filter(a=>{
        const owner=hs.pl[a[0]];
        if (!owner) return false;
        for (let i=0;i<steps;i++) {
          a[1]+=a[4]*h; a[2]+=a[5]*h-1.5*h*h; a[3]+=a[6]*h; a[5]-=3*h;
          if (Math.abs(a[1])>8 || Math.abs(a[3])>11 || a[2]<.12 || a[2]>8) return false;
          for (const id of ids) {
            const p=hs.pl[id];
            if (!p.al || p.t===owner.t) continue;
            const w=where(hs,ros,id);
            if (!w || Math.hypot(w[0]-a[1],w[2]-a[3])>.63 || a[2]<w[1]-.12 ||
                a[2]>w[1]+(ros.get(id)?.cr?1.32:1.92)) continue;
            if (p.catching>i*h) {
              p.catching=0; p.reload=0;
              outPie(hs,ros,a[0],id,true);
            } else outPie(hs,ros,id,a[0],false);
            return false;
          }
        }
        return true;
      });
      for (const id of ids) for (const k of ['reload','catching','glove']) {
        const p=hs.pl[id]; p[k]=Math.max(0,r2(p[k]-dt));
      }
    },
    check(hs) {
      const ids=aliveIds(hs), red=ids.filter(id=>hs.pl[id].t==='red').length, blue=ids.length-red;
      if (red && blue && hs.rem>0) return;
      const win=red===blue?'draw':red>blue?'red':'blue';
      for (const p of Object.values(hs.pl)) if (p.t===win && p.on) p.sc++;
      hs.pies=[]; end(hs,win);
    },
    bots(hs,ros,dt) {
      if (hs.ph!=='play') return;
      for (const id in hs.bots) {
        const p=hs.pl[id], b=hs.bots[id], ai=hs._.ai[id] ||= {};
        if (p?.al!==1) continue;
        ai.move=(ai.move||0)-dt; ai.fire=(ai.fire??rand(.3,1.1))-dt;
        if (ai.move<=0) { ai.x=rand(-7,7); ai.z=side(p)*rand(2,9); ai.move=rand(.5,1.4); }
        steer(b,ai,ai.x,ai.z,5.3,dt,true);
        if (!p.glove && hs.pies.some(a=>hs.pl[a[0]].t!==p.t && Math.hypot(a[1]-b.x,a[3]-b.z)<5) && Math.random()<.18)
          DODGE.act(hs,id,[0,'catch'],ros);
        if (ai.fire>0 || p.reload || p.catching) continue;
        const target=shuffle(aliveIds(hs).filter(k=>hs.pl[k].t!==p.t))[0];
        const w=target && where(hs,ros,target);
        if (!w) continue;
        b.yaw=Math.atan2(b.x-w[0]+rand(-.75,.75),b.z-w[2]);
        throwPie(hs,id,[b.x,b.y,b.z],b.yaw,-.03,false);
        ai.fire=rand(1.3,2.1);
      }
    }
  };

  // Flood. Each cell packs material and remaining hit points into two digits.
  const F = H.flood = {
    parts: [{name:'Empty',cost:0,hp:0}, {name:'Pallet',cost:1,hp:3},
      {name:'Drums',cost:2,hp:5}, {name:'Steel',cost:3,hp:8}],
    spare: cells => 14 - cells.reduce((sum,c)=>sum+F.parts[Math.floor(c/10)].cost,0),
    level: s => s.ph==='pre' ? 0 : s.ph==='end' ? 2 : Math.min(2,Math.max(0,(s.cfg.flood.time-s.rem)*.5)),
    cell(s,id,i) {
      const [x,z,yaw]=s.pl[id].sp, dx=(i%3-1)*2, dz=(Math.floor(i/3)-1)*2;
      return [x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,z-Math.sin(yaw)*dx+Math.cos(yaw)*dz];
    },
    support(s,id,x,z) {
      const [cx,cz,yaw]=s.pl[id].sp;
      const dx=(x-cx)*Math.cos(yaw)-(z-cz)*Math.sin(yaw);
      const dz=(x-cx)*Math.sin(yaw)+(z-cz)*Math.cos(yaw);
      return s.rafts[id].some((c,i)=>c && Math.abs(dx-(i%3-1)*2)<1.14 && Math.abs(dz-(Math.floor(i/3)-1)*2)<1.14);
    },
    // Select the closest panel under the sight, allowing a small angular tolerance.
    aim(s,id,x,y,z,yaw,pitch) {
      let best=null, score=Infinity;
      for (const k in s.rafts) {
        if (id===k || s.pl[k].al!==1) continue;
        s.rafts[k].forEach((c,i)=>{
          if (!c) return;
          const [tx,tz]=F.cell(s,k,i), dx=tx-x,dz=tz-z;
          const d=-dx*Math.sin(yaw)-dz*Math.cos(yaw);
          if (d<1) return;
          const side=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));
          const up=Math.abs((F.level(s)-.16-y)*Math.cos(pitch)-d*Math.sin(pitch));
          const error=Math.hypot(side,up*1.5);
          if (side>1.1+d*.016 || up>.53+d*.022 || error>=score) return;
          score=error; best=[k,i,tx,tz];
        });
      }
      return best;
    },
  };
  function crack(hs,id,target) {
    if (!target) return;
    const [k,i,x,z]=target, cells=hs.rafts[k];
    if (!cells[i]) return;
    if (cells[i]%10===1) {
      cells[i]=0; hs.pl[id].sc++;
      ev(hs,['sink',k,r2(x),r2(z),id]);
    } else cells[i]--;
  }
  const FLOOD = {
    rounds:hs=>hs.cfg.flood.rounds, pre:hs=>hs.cfg.flood.build, play:hs=>hs.cfg.flood.time,
    assign(hs,ids) {
      hs.rafts={};
      // Leave clearance between adjacent 6 m decks, including their inward corners.
      const clearance=3+3.2/Math.tan(Math.PI/ids.length);
      const radius=Math.min(19,Math.max(clearance,E.world().def.baseRadius+ids.length*.75));
      shuffle(ids).forEach((id,n)=>{
        const a=n*2*Math.PI/ids.length, x=r2(Math.sin(a)*radius), z=r2(Math.cos(a)*radius);
        const p=hs.pl[id], b=hs.bots[id];
        p.t='sail'; p.sp=[x,z,r2(a)]; p.gn=b?1:0;
        hs.rafts[id]=b ? (n%2 ? [13,25,13,25,38,25,13,13,13] : [0,25,0,38,38,38,0,38,0])
          : [0,13,0,13,38,13,0,13,0];
        if (b) Object.assign(b,{x,z,y:0,yaw:a,vy:0});
      });
    },
    act(hs,id,a,ros) {
      const p=hs.pl[id], cells=hs.rafts[id];
      if (!cells || p.al!==1) return;
      if (hs.ph==='pre') {
        if (a[1]==='ready') p.gn=p.gn?0:1;
        if (a[1]!=='build' || p.gn) return;
        const i=a[2], type=a[3], part=F.parts[type];
        if (!Number.isInteger(i)||i<0||i>8||!Number.isInteger(type)||!part||(!type&&i===4)) return;
        if (F.spare(cells)+F.parts[Math.floor(cells[i]/10)].cost>=part.cost) cells[i]=10*type+part.hp;
        return;
      }
      const w=where(hs,ros,id);
      if (a[1]!=='blast'||!w||!Number.isFinite(a[2])||!Number.isFinite(a[3])||hs._.gcd[id]>0) return;
      hs._.gcd[id]=.18;
      const target=F.aim(hs,id,w[0],w[1]+(ros.get(id)?.cr?1:1.6),w[2],a[2],a[3]);
      if (target) ev(hs,['volley',id,r2(target[2]),r2(target[3])]);
      crack(hs,id,target);
    },
    tick(hs,ros,dt) {
      if (hs.ph==='pre') {
        if (aliveIds(hs).every(id=>hs.pl[id].gn)) hs.rem=Math.min(1,hs.rem);
        return;
      }
      for (const id of aliveIds(hs)) {
        const p=hs.pl[id], w=where(hs,ros,id);
        hs._.gcd[id]=(hs._.gcd[id]||0)-dt;
        if (!w) continue;
        if (hs.rafts[id].some(Boolean) && (F.support(hs,id,w[0],w[2]) || w[1]>F.level(hs)+.05)) continue;
        p.hp=Math.max(0,r2(p.hp-32*dt));
        if (!p.hp) {
          p.al=0; ev(hs,['k',id,'',r1(w[0]),F.level(hs)-.6,r1(w[2]),'water']);
        }
      }
    },
    check(hs) {
      const ids=aliveIds(hs);
      if (ids.length>1 && hs.rem>0) return;
      const strength=id=>hs.rafts[id].reduce((a,c)=>a+c%10,0);
      ids.sort((a,b)=>strength(b)-strength(a));
      const winner=ids.length && (ids.length===1 || strength(ids[0])>strength(ids[1])) ? ids[0] : '';
      if (winner) hs.pl[winner].sc+=5;
      end(hs,'f:'+winner);
    },
    bots(hs,ros,dt) {
      if (hs.ph!=='play') return;
      for (const id in hs.bots) {
        const b=hs.bots[id], p=hs.pl[id], ai=hs._.ai[id]||(hs._.ai[id]={});
        if (!p.al) continue;
        const tiles=hs.rafts[id];
        let nearest, dist=Infinity;
        tiles.forEach((c,i)=>{
          if (!c) return;
          const [x,z]=F.cell(hs,id,i), d=Math.hypot(b.x-x,b.z-z);
          if (d<dist) { dist=d; nearest=[x,z]; }
        });
        if (nearest) {
          const k=Math.min(1,dt*3.8/(dist||1));
          b.x+=(nearest[0]-b.x)*k; b.z+=(nearest[1]-b.z)*k;
        }
        b.y=F.level(hs)-(F.support(hs,id,b.x,b.z)?0:.85);
        ai.next=(ai.next??rand(2,4))-dt;
        if (!nearest || ai.next>0) continue;
        ai.next=rand(.45,.9);
        const k=shuffle(aliveIds(hs).filter(k=>k!==id && hs.rafts[k].some(Boolean)))[0];
        if (!k) continue;
        const i=shuffle(hs.rafts[k].map((_,i)=>i).filter(i=>hs.rafts[k][i]))[0];
        const [x,z]=F.cell(hs,k,i);
        b.yaw=Math.atan2(b.x-x,b.z-z);
        ev(hs,['volley',id,r2(x),r2(z)]);
        crack(hs,id,[k,i,x,z]);
      }
    },
  };

  const M = { dodge:DODGE, flood: FLOOD, ttt: TTT, trash: TRASH, ph: PH, bomb: BOMB, slash: SL, mur: MUR, dr: DR, gw: GW };

  // ---------- bot movement ----------
  // walk toward a point, following a path around walls when there is one
  // ty: height of the target's floor (default: the bot's own floor)
  function steer(b, ai, tx, tz, speed, dt, direct, ty) {
    let gx = tx, gz = tz;
    if (ty === undefined || ty === null || !isFinite(ty)) ty = b.y || 0;
    if (!direct) {
      ai.pr = (ai.pr || 0) - dt;
      const moved = !ai.pt || Math.hypot(ai.pt[0] - tx, ai.pt[1] - tz) > 1.5 || Math.abs((ai.pt[2] || 0) - ty) > 1;
      if ((moved && ai.pr < .6) || ai.pr <= 0) {
        ai.path = E.path(b.x, b.z, tx, tz, b.y || 0, ty); ai.pt = [tx, tz, ty]; ai.pr = 2.2; ai.pi = 0;
      }
      const P = ai.path;
      if (P && P.length) {
        ai.pi = E.pathNext ? E.pathNext(b, P, ai.pi) : ai.pi;
        gx = P[ai.pi][0]; gz = P[ai.pi][1];
        if (ai.pi >= P.length - 1 && Math.abs((P[P.length - 1][2] || 0) - ty) < .6) { gx = tx; gz = tz; }
      }
    }
    let dx = gx - b.x, dz = gz - b.z;
    const l = Math.hypot(dx, dz);
    if (l < .2) { b.vy = b.vy || 0; E.move(b, 0, 0, dt, .35, 1.8); return; }
    dx /= l; dz /= l;
    if (ai.det > 0 && !direct) { ai.det -= dt; const c = Math.cos(ai.da), s = Math.sin(ai.da); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; }
    b.vy = b.vy || 0;
    E.move(b, dx * speed, dz * speed, dt, .35, 1.8);
    // turn smoothly
    const want = Math.atan2(-dx, -dz);
    let dy = want - (b.yaw || 0); dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    b.yaw = (b.yaw || 0) + dy * Math.min(1, dt * 10);
    ai.st = (ai.st || 0) + dt;
    if (ai.st > .7 && !direct) {
      const mv = Math.hypot(b.x - (ai.lx || 0), b.z - (ai.lz || 0));
      if (mv < speed * .7 * .25) { ai.det = .6; ai.da = (Math.random() < .5 ? 1 : -1) * rand(1.2, 2.2); ai.pr = 0; if (b.og && Math.random() < .3) b.vy = 6.2; }
      ai.st = 0; ai.lx = b.x; ai.lz = b.z;
    }
  }
  function idle(b, dt) { b.vy = b.vy || 0; E.move(b, 0, 0, dt, .35, 1.8); }
  // pause sometimes, like a person (wait > 0 gives pauses)
  function wander(b, ai, dt, speed, wait) {
    ai.wt = (ai.wt || 0) - dt;
    if (ai.pause > 0) { ai.pause -= dt; idle(b, dt); b.mv = 0; return; }
    if (!ai.goal || ai.wt <= 0 || (Math.hypot(ai.goal[0] - b.x, ai.goal[1] - b.z) < 1.2 && Math.abs((ai.goal[2] || 0) - (b.y || 0)) < 1)) {
      if (ai.goal && wait) ai.pause = rand(.5, wait);
      ai.goal = E.freeSpot(Math.random, .4); ai.wt = rand(6, 14); ai.pr = 0;
    }
    b.mv = 1;
    steer(b, ai, ai.goal[0], ai.goal[1], speed, dt, false, ai.goal[2] || 0);
  }

  // ---------- one host step ----------
  // ros: Map pid -> {pid, name, cl, p:[x,y,z,yaw,pitch], m, r, a:{s, n, l}}
  H.tick = function (hs, ros, dt) {
    fix(hs);
    const mode = M[hs.mode] || PH;
    if (hs.ph === 'lobby') {
      for (const id in hs.pl) if (!ros.has(id) && !hs.bots[id]) delete hs.pl[id];
      for (const [id, r] of ros) { const p = hs.pl[id] = hs.pl[id] || { sc: 0 }; p.nm = r.name; p.cl = r.cl; p.t = ''; p.al = 0; p.on = 1; }
      for (const id in hs.bots) { const b = hs.bots[id]; const p = hs.pl[id] = hs.pl[id] || { sc: 0 }; p.nm = b.nm; p.cl = b.cl; p.t = ''; p.al = 0; p.on = 1; }
      // no two players share a colour
      const used = new Set();
      for (const id of Object.keys(hs.pl).sort()) {
        const p = hs.pl[id];
        let c = p.cl | 0;
        for (let i = 0; i < 10 && used.has(c); i++) c = (c + 1) % 10;
        p.cl = c; used.add(c);
        if (hs.bots[id]) hs.bots[id].cl = c;
      }
      return;
    }
    // who is here
    for (const [id, r] of ros) {
      let p = hs.pl[id];
      if (!p) { p = hs.pl[id] = { sc: 0, t: '', al: 0, hp: 0 }; if (!hs.order.includes(id)) hs.order.push(id); }
      p.nm = r.name; if (p.cl === undefined) p.cl = r.cl; p.on = 1;
    }
    for (const id in hs.pl) {
      if (ros.has(id) || hs.bots[id]) continue;
      const p = hs.pl[id];
      if (p.on) { p.on = 0; if (p.al === 1) { p.al = 0; ev(hs, ['l', id]); } }
    }
    // moves since last time
    for (const [id, r] of ros) {
      const a = r.a;
      if (!a || !Array.isArray(a.l)) continue;
      const key = id + ':' + a.s;
      const seen = hs._.seen;
      if (seen[key] === undefined) { seen[key] = +a.n || 0; continue; }
      for (const act of a.l) {
        if (!Array.isArray(act)) continue;
        const n = +act[0];
        if (!(n > seen[key])) continue;
        seen[key] = n;
        if (hs.ph === 'pre' || hs.ph === 'play') mode.act(hs, id, act, ros);
      }
    }
    if (hs.ph === 'pre' || hs.ph === 'play' || hs.ph === 'end') hs.rem -= dt;
    if (hs.ph === 'pre' && hs.rem <= 0) { hs.ph = 'play'; hs.rem = mode.play(hs); ev(hs, ['go']); }
    if (hs.ph === 'pre' || hs.ph === 'play') mode.tick(hs, ros, dt);
    if (hs.ph === 'play') mode.check(hs, ros, dt);
    if (hs.ph === 'pre' || hs.ph === 'play' || hs.ph === 'end') mode.bots(hs, ros, dt);
    // A newly elected host can inherit 'over' from an older client.
    if (hs.ph === 'over' || (hs.ph === 'end' && hs.rem <= 0)) {
      if (hs.ph === 'end' && hs.rd < mode.rounds(hs)) startRound(hs, ros);
      else {
        // Keep the standings independent of later joins, departures and mode changes.
        hs.results = { mode: hs.mode, rows: Object.entries(hs.pl).map(([id, p]) =>
          ({ id, nm: p.nm, cl: p.cl, sc: p.sc | 0 })).sort((a, b) => b.sc - a.sc) };
        H.toLobby(hs);
      }
    }
  };
})();
