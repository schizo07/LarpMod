// Missile Mania blocks: the catalogue players build missiles from, the compact design code that goes over the
// network, the checks every design has to pass, and the stats worked out from the blocks. Plain arithmetic, no
// three.js or DOM: the host recomputes everything from the block list and never trusts a page's numbers.
// A design is a list of blocks { k, x, y, z, d } on a grid round the core at 0,0,0. The missile's nose points along
// -z, +x is its right and +y its top. d is one of the six directions in DIRS: the way a fin sticks out, a nose cone
// points or a motor's exhaust blows.
(function (root) {
  'use strict';
  const X = root.LM.Missile, clamp = X.clamp;
  const CELL = X.CELL = .5;   // metres per grid cell in the flight maths
  const DIRS = X.DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const dirOf = v => DIRS.findIndex(d => d[0] === v[0] && d[1] === v[1] && d[2] === v[2]);
  X.dirOf = dirOf;
  X.GRID = { x: 4, y: 4, z: 10 };   // |x|, |y| and |z| at most this
  X.LIMIT_BLOCKS = 32; X.BUDGET = 1000; X.MAX_WARHEADS = 3;
  // A missile is paid for from the same wallet as the bunker's upgrades, at launch: the first `free` points of its
  // blocks cost nothing (the Starter is free, so everyone can always launch), every point past that `rate` credits.
  // X.BUDGET still caps how big a design may be.
  X.PRICE = { free: 250, rate: .6 };
  X.price = d => { const c = d && Number.isFinite(d.cost) ? d.cost : typeof d === 'number' ? d : 0; return Math.max(0, Math.ceil((c - X.PRICE.free) * X.PRICE.rate)); };
  // leaf: nothing attaches to it, and it needs the block it sits on (the one behind its d). face: d is set by the
  // face it was put on. axis: d starts as `d0` and turns with Rotate. hp is the hull it adds.
  // fuel: seconds of one small motor. thrust and use (fuel a second). surf: fin area; eff: how well it steers.
  const BLOCKS = X.BLOCKS = [
    { key: 'core', name: 'Guidance core', cost: 0, mass: .45, hp: 12, fuel: 1.2, info: 'The brain. Every missile has exactly one, and every block must hang off it' },
    { key: 'tube', name: 'Body tube', cost: 10, mass: .2, hp: 6, info: 'Light structure to build on' },
    { key: 'tank', name: 'Fuel tank', cost: 30, mass: .55, hp: 6, fuel: 3, info: 'Three more seconds of small-motor burn' },
    { key: 'motor', name: 'Small motor', cost: 45, mass: .35, hp: 6, thrust: 75, use: 1, axis: 1, d0: 4, info: 'Pushes away from its nozzle' },
    { key: 'big', name: 'Big motor', cost: 100, mass: .8, hp: 9, thrust: 165, use: 2.4, axis: 1, d0: 4, info: 'Twice the push, drinks fuel' },
    { key: 'booster', name: 'Booster stage', cost: 60, mass: .7, hp: 4, thrust: 120, burn: 2, axis: 1, d0: 4, info: 'Fires first on its own fuel for 2 s, then drops off with anything hung on it' },
    { key: 'fin', name: 'Fin', cost: 15, mass: .08, hp: 2, leaf: 1, face: 1, surf: .55, eff: 1, info: 'Keeps the tail behind the nose and steers. Put them behind the centre of mass' },
    { key: 'canard', name: 'Canard', cost: 20, mass: .07, hp: 2, leaf: 1, face: 1, surf: .3, eff: 2.2, info: 'Small moving fin: lots of steering, little stability. Best near the front' },
    { key: 'nose', name: 'Nose cone', cost: 15, mass: .12, hp: 4, leaf: 1, axis: 1, d0: 5, info: 'Cuts the drag of the column behind it when it is the front of it' },
    { key: 'armour', name: 'Armour plate', cost: 25, mass: .65, hp: 28, info: 'Soaks up flak. Heavy' },
    { key: 'he', name: 'HE warhead', cost: 60, mass: .5, hp: 4, blast: 34, info: 'A big bang that also hurts what is near' },
    { key: 'shaped', name: 'Shaped charge', cost: 70, mass: .45, hp: 4, blast: 10, pierce: 46, info: 'Punches through walls: hits a bunker very hard, does little around it' },
    { key: 'cluster', name: 'Cluster warhead', cost: 70, mass: .5, hp: 4, blast: 12, bomblets: 6, info: 'Scatters six bomblets round the impact' },
    { key: 'emp', name: 'EMP warhead', cost: 65, mass: .4, hp: 4, blast: 6, emp: 5, info: 'Shuts down the defences of bunkers near it for 5 s' },
    { key: 'flare', name: 'Flare pod', cost: 20, mass: .12, hp: 3, leaf: 1, face: 1, flares: 2, info: 'Two flares that pull heat-seekers away' },
    { key: 'brake', name: 'Air brake', cost: 20, mass: .12, hp: 3, leaf: 1, face: 1, brake: .7, info: 'Opens while you hold Brake: slows you and tightens turns' },
  ];
  const KIND = X.KIND = {}; BLOCKS.forEach((b, i) => { b.i = i; KIND[b.key] = i; });
  const WARHEADS = ['he', 'shaped', 'cluster', 'emp'];
  BLOCKS.forEach(b => { b.warhead = WARHEADS.includes(b.key); b.motor = !!b.thrust; });

  // ---------- the design code ----------
  // '1' then four characters a block: kind (5 bits), x, y (4 bits each), z (5 bits) and d (3 bits).
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', VAL = {};
  for (let i = 0; i < 64; i++) VAL[ABC[i]] = i;
  X.encode = function (blocks) {
    let s = '1';
    for (const b of X.sortBlocks(blocks)) {
      const n = b.k | (b.x + 7) << 5 | (b.y + 7) << 9 | (b.z + 15) << 13 | b.d << 18;
      s += ABC[n & 63] + ABC[n >> 6 & 63] + ABC[n >> 12 & 63] + ABC[n >> 18 & 63];
    }
    return s;
  };
  X.sortBlocks = list => list.slice().sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x || a.k - b.k);
  X.MAX_CODE = 1 + 4 * 40;
  // null if it is not a design code at all; the checks below say whether it is a buildable one
  X.decode = function (s) {
    if (typeof s !== 'string' || s[0] !== '1' || s.length > X.MAX_CODE || (s.length - 1) % 4) return null;
    const out = [];
    for (let i = 1; i < s.length; i += 4) {
      let n = 0;
      for (let j = 0; j < 4; j++) { const v = VAL[s[i + j]]; if (v === undefined) return null; n |= v << 6 * j; }
      out.push({ k: n & 31, x: (n >> 5 & 15) - 7, y: (n >> 9 & 15) - 7, z: (n >> 13 & 31) - 15, d: n >> 18 & 7 });
    }
    return out;
  };
  const cellKey = (x, y, z) => x + ',' + y + ',' + z;
  X.cellKey = cellKey;
  // Which blocks hang off the core. Leaf blocks count only through the block they sit on.
  function reach(blocks, skip) {
    const at = new Map(); blocks.forEach((b, i) => { if (!skip || !skip(b)) at.set(cellKey(b.x, b.y, b.z), i); });
    const core = at.get('0,0,0'), seen = new Set();
    if (core === undefined) return seen;
    const todo = [core]; seen.add(core);
    while (todo.length) {
      const b = blocks[todo.pop()];
      for (const [dx, dy, dz] of DIRS) {
        const j = at.get(cellKey(b.x + dx, b.y + dy, b.z + dz));
        if (j === undefined || seen.has(j)) continue;
        const q = blocks[j], K = BLOCKS[q.k];
        if (K.leaf) { const d = DIRS[q.d]; if (q.x - d[0] !== b.x || q.y - d[1] !== b.y || q.z - d[2] !== b.z) continue; seen.add(j); continue; }
        seen.add(j); todo.push(j);
      }
    }
    return seen;
  }
  X.reach = reach;
  // The problems with a design, in words, and its cost. An empty list means it can fly.
  X.check = function (blocks, budget) {
    const errs = [];
    if (!Array.isArray(blocks)) return { ok: false, errs: ['Not a design'], cost: 0, n: 0 };
    budget = budget || X.BUDGET;
    let cost = 0, cores = 0, motors = 0, heads = 0, bad = 0, dup = 0;
    const cells = new Set();
    for (const b of blocks) {
      const K = BLOCKS[b.k];
      if (!K || !Number.isInteger(b.x) || !Number.isInteger(b.y) || !Number.isInteger(b.z) || !Number.isInteger(b.d) || b.d < 0 || b.d > 5 ||
        Math.abs(b.x) > X.GRID.x || Math.abs(b.y) > X.GRID.y || Math.abs(b.z) > X.GRID.z) { bad++; continue; }
      const c = cellKey(b.x, b.y, b.z); if (cells.has(c)) dup++; cells.add(c);
      cost += K.cost;
      if (K.key === 'core') { cores++; if (b.x || b.y || b.z) bad++; }
      if (K.motor) motors++;
      if (K.warhead) heads++;
    }
    if (bad) errs.push('A block is off the grid');
    if (dup) errs.push('Two blocks share a cell');
    if (cores !== 1) errs.push(cores ? 'Only one core' : 'The core is missing');
    if (!motors) errs.push('Needs at least one motor');
    if (blocks.length > X.LIMIT_BLOCKS) errs.push('Too many blocks: ' + blocks.length + ' of ' + X.LIMIT_BLOCKS);
    if (heads > X.MAX_WARHEADS) errs.push('At most ' + X.MAX_WARHEADS + ' warheads');
    if (cost > budget) errs.push('Over budget: ' + cost + ' of ' + budget);
    if (!bad && !dup && cores === 1) { const n = reach(blocks).size; if (n < blocks.length) errs.push((blocks.length - n) + ' block' + (blocks.length - n > 1 ? 's are' : ' is') + ' not attached'); }
    return { ok: !errs.length, errs, cost, n: blocks.length };
  };

  // ---------- stats ----------
  const F = X.FLY = {
    kd: .008,        // drag force per unit of drag at 1 m/s
    grav: 7.5,       // gentler than the real thing, so a coasting missile glides
    idle: .2,        // the least the engine can be throttled down to
    kick: .5,        // seconds off the pad the motor lights by itself
    rcs: 8,          // turning the core can do by itself, however slow it flies
    snap: 2.4, snapPush: 2.2,   // how much faster, and harder, the nose swings round when it is snapped to the camera
    Q: 40,           // aerodynamic torque at 60 m/s per unit of fin area and metre of lever
    stab: 1, ctl: 1.8, damp: .9, roll: 1.4, grip: 3.4, tv: .03, base: .25, lag: .07, resp: .08, lop: 3,
    rate: 3.4,       // the fastest the guidance asks the nose to turn, radians a second
    top: 170,
  };
  // One stage's numbers. blocks: the ones still on. live: which motors fire.
  function stage(blocks, live) {
    const s = { mass: 0, com: [0, 0, 0], I: [.04, .04, .02], force: [0, 0, 0], thrust: 0, torque: [0, 0, 0], use: 0, fuel: 0, drag: 0, dtq: [0, 0, 0],
      side: [0, 0], stab: [0, 0], ctl: [F.base, F.base, F.base * .6], dampA: [0, 0, .05], rollT: 0, brake: 0, hp: 0 };
    const P = b => [b.x * CELL, b.y * CELL, b.z * CELL];
    for (const b of blocks) { const K = BLOCKS[b.k], p = P(b); s.mass += K.mass; s.hp += K.hp; for (let a = 0; a < 3; a++) s.com[a] += K.mass * p[a]; }
    for (let a = 0; a < 3; a++) s.com[a] /= s.mass || 1;
    const rel = b => { const p = P(b); return [p[0] - s.com[0], p[1] - s.com[1], p[2] - s.com[2]]; };
    // the front of each column of blocks takes the drag: a nose cone pointing forward makes it slippery
    const front = new Map();
    for (const b of blocks) { const K = BLOCKS[b.k]; if (K.surf || K.key === 'flare' || K.key === 'brake') continue; const c = b.x + ',' + b.y, f = front.get(c); if (!f || b.z < f.z) front.set(c, b); }
    const dragAt = (r, cd) => { s.drag += cd; s.dtq[0] += r[1] * cd; s.dtq[1] -= r[0] * cd; };
    for (const b of front.values()) { const K = BLOCKS[b.k]; dragAt(rel(b), K.key === 'nose' && b.d === 5 ? .22 : K.warhead ? .7 : 1); }
    let rx = 0, ry = 0;
    for (const b of blocks) {
      const K = BLOCKS[b.k], r = rel(b), d = DIRS[b.d];
      s.I[0] += K.mass * (r[1] * r[1] + r[2] * r[2]); s.I[1] += K.mass * (r[0] * r[0] + r[2] * r[2]); s.I[2] += K.mass * (r[0] * r[0] + r[1] * r[1]);
      if (K.fuel && b.k !== KIND.booster) s.fuel += K.fuel;
      if (K.motor && live(b)) {
        const T = K.thrust, f = [-d[0] * T, -d[1] * T, -d[2] * T];
        for (let a = 0; a < 3; a++) s.force[a] += f[a];
        s.thrust += T; s.use += K.use || 0;
        s.torque[0] += r[1] * f[2] - r[2] * f[1]; s.torque[1] += r[2] * f[0] - r[0] * f[2]; s.torque[2] += r[0] * f[1] - r[1] * f[0];
      }
      if (K.surf || K.key === 'flare' || K.key === 'brake') dragAt(r, K.surf ? .05 : .08); else dragAt(r, .025);
      if (K.brake) s.brake += K.brake;
      // side area: fins work in the plane they lie in (one spanning sideways steers pitch), the body in both
      const area = K.surf ? [d[0] ? K.surf : 0, d[1] ? K.surf : 0] : K.leaf ? [0, 0] : [.09, .09];
      for (let a = 0; a < 2; a++) {
        if (!area[a]) continue;
        s.side[a] += area[a]; s.stab[a] += area[a] * r[2]; s.dampA[a] += area[a] * r[2] * r[2];
        if (K.surf) s.ctl[a] += area[a] * K.eff * Math.max(.25, Math.abs(r[2]));
      }
      if (K.surf) { const arm = Math.hypot(r[0], r[1]); s.ctl[2] += K.surf * K.eff * arm; s.dampA[2] += K.surf * arm * arm; rx += K.surf * d[0]; ry += K.surf * d[1]; }
    }
    // lopsided fins roll the missile
    s.rollT = (Math.abs(rx) + Math.abs(ry)) * (rx + ry >= 0 ? 1 : -1);
    s.burn = s.use ? s.fuel / s.use : 0;
    return s;
  }
  // Everything about a design, worked out once per launch: the stages, and the numbers the build panel shows.
  X.build = function (blocks) {
    const live = b => BLOCKS[b.k].key !== 'booster';
    const boosters = blocks.filter(b => b.k === KIND.booster);
    const out = { blocks, stages: [], dmg: 0, pierce: 0, bomblets: 0, emp: 0, flares: 0, cost: 0, drop: [] };
    for (const b of blocks) {
      const K = BLOCKS[b.k]; out.cost += K.cost;
      out.dmg += K.blast || 0; out.pierce += K.pierce || 0; out.bomblets += K.bomblets || 0; out.emp = Math.max(out.emp, K.emp || 0); out.flares += K.flares || 0;
    }
    if (boosters.length) {
      const s0 = stage(blocks, b => b.k === KIND.booster); s0.burn = BLOCKS[KIND.booster].burn; s0.fuel = s0.burn; s0.use = 1; s0.boost = true;
      // what stays on: everything still attached to the core once the boosters go
      const keep = reach(blocks, b => b.k === KIND.booster), rest = blocks.filter((b, i) => keep.has(i) && b.k !== KIND.booster);
      out.drop = blocks.map((b, i) => !keep.has(i) || b.k === KIND.booster ? i : -1).filter(i => i >= 0);
      out.stages.push(s0, stage(rest, live));
    } else out.stages.push(stage(blocks, live));
    const s = out.stages[0], last = out.stages[out.stages.length - 1];
    out.mass = s.mass; out.hp = s.hp; out.com = s.com;
    // the centre of thrust of the motors that fire first
    const firing = blocks.filter(b => BLOCKS[b.k].motor && (boosters.length ? b.k === KIND.booster : true));
    let T = 0; out.cot = [0, 0, 0];
    for (const b of firing) { const t = BLOCKS[b.k].thrust; T += t; out.cot[0] += t * b.x * CELL; out.cot[1] += t * b.y * CELL; out.cot[2] += t * b.z * CELL; }
    for (let a = 0; a < 3; a++) out.cot[a] /= T || 1;
    out.cop = [0, 0, s.side[0] + s.side[1] ? s.com[2] + (s.stab[0] + s.stab[1]) / (s.side[0] + s.side[1]) : s.com[2]];
    out.burn = out.stages.reduce((n, q) => n + q.burn, 0);
    out.tw = s.thrust / (s.mass * 9.8);
    const tops = out.stages.filter(q => q.thrust).map(q => Math.sqrt(Math.max(0, q.force[2] < 0 ? -q.force[2] : 0) / (F.kd * q.drag)));
    out.top = Math.min(F.top, Math.max(0, ...tops));
    out.range = out.stages.reduce((n, q) => n + q.burn * Math.min(F.top, Math.sqrt(Math.max(0, -q.force[2]) / (F.kd * q.drag))) * .85, 0) + 40;
    out.dmg = out.dmg || 4 + last.mass * 2;   // no warhead: it still hits like a lump of metal
    out.turn = 0;
    return out;
  };
  // Decode, check and build in one go, remembered by code. Bad codes give null.
  const memo = new Map();
  X.design = function (code) {
    if (memo.has(code)) return memo.get(code);
    const blocks = X.decode(code), c = blocks && X.check(blocks);
    let d = null;
    if (c && c.ok) { d = X.build(blocks); d.code = X.encode(blocks); d.turn = X.turnTest(d); }
    if (memo.size > 200) memo.delete(memo.keys().next().value);
    memo.set(code, d);
    return d;
  };
  // How fast it can really turn: fly it at 70 m/s, ask for a hard right and measure the heading after a second
  X.turnTest = function (d) {
    if (!X.fly) return 0;
    const m = X.launch('t', 0, d); Object.assign(m, { x: 0, y: 100, z: 0 }); X.setPose(m, 0, 0, 0, 70);
    m.stage = d.stages.length - 1; m.fuel = Math.max(1, m.fuel);
    const i = Object.assign(X.blankInput(), { steer: 1, thrust: 1, fy: -Math.PI / 2, fp: 0 });
    for (let k = 0; k < 60; k++) X.fly(m, i, X.DT);
    return Math.abs(Math.atan2(-m.vx, -m.vz));
  };

  // ---------- presets ----------
  const B = (k, x, y, z, d) => ({ k: KIND[k], x, y, z, d: d === undefined ? (BLOCKS[KIND[k]].d0 || 0) : d });
  const fins = (z, k) => [B(k || 'fin', 1, 0, z, 0), B(k || 'fin', -1, 0, z, 1), B(k || 'fin', 0, 1, z, 2), B(k || 'fin', 0, -1, z, 3)];
  const LISTS = {
    Starter: [B('nose', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('motor', 0, 0, 3), ...fins(3)],
    Hornet: [B('nose', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), ...fins(-1, 'canard'), B('tank', 0, 0, 1), B('motor', 0, 0, 2), ...fins(2), B('flare', 0, 1, 1, 2)],
    Bulldog: [B('nose', 0, 0, -4), B('he', 0, 0, -3), B('he', 0, 0, -2), B('armour', 0, 0, -1), B('core', 0, 0, 0), B('armour', 0, 0, 1), B('tank', 0, 0, 2), B('tank', 0, 0, 3), B('big', 0, 0, 4), ...fins(4), ...fins(-1, 'canard')],
    Longbow: [B('nose', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('tank', 0, 0, 3), B('motor', 0, 0, 4), ...fins(4),
      B('booster', 1, 0, 2), B('booster', -1, 0, 2), B('flare', 0, 1, 2, 2)],
    Drill: [B('nose', 0, 0, -3), B('shaped', 0, 0, -2), B('armour', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('motor', 0, 0, 3), ...fins(3)],
    Hailstorm: [B('nose', 0, 0, -2), B('cluster', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('motor', 0, 0, 3), ...fins(3), B('flare', 1, 0, 1, 0), B('flare', -1, 0, 1, 1)],
    Static: [B('nose', 0, 0, -3), B('emp', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('motor', 0, 0, 3), ...fins(3), B('brake', 0, 1, 1, 2), B('brake', 0, -1, 1, 3)],
  };
  X.PRESETS = Object.entries(LISTS).map(([name, list]) => ({ name, code: X.encode(list) }));
  X.DEFAULT_CODE = X.PRESETS[0].code;
  // ---------- quick play (the lobby's Style setting, cfg.missile.quick) ----------
  // No workshop, shop or credits: three ready-made missiles to choose from on the pad, the same kit on every bunker,
  // and the next missile up almost at once. Before the first flight (ready seconds) and after every wave (build seconds)
  // everyone builds round their bunker (points: to start with, more each wave, the most kept) and takes an upgrade. The motor burns by itself and never runs dry: you only steer and boost.
  const QUICK = [
    ['Dart', 'Quick and twitchy. Threads gaps', [B('nose', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), ...fins(-1, 'canard'), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('motor', 0, 0, 3), ...fins(3), B('flare', 0, 1, 1, 2)]],
    ['Hammer', 'Heavy and fast. Huge bang, wide turns', [B('nose', 0, 0, -4), B('he', 0, 0, -3), B('he', 0, 0, -2), B('armour', 0, 0, -1), B('core', 0, 0, 0), B('armour', 0, 0, 1), B('tank', 0, 0, 2), B('tank', 0, 0, 3), B('tank', 0, 0, 4), B('big', 0, 0, 5), ...fins(5), ...fins(-1, 'canard')]],
    ['Swarm', 'Bursts into six bombs on impact', LISTS.Hailstorm],
  ];
  X.QUICK = { picks: QUICK.map(([name, info, list]) => ({ name, info, code: X.encode(list) })), ready: 35, build: 16, rearm: 1, points: [6, 3, 9], up: X.upMask('flak', 'radar', 'burst', 'slow') };
})(typeof window !== 'undefined' ? window : globalThis);
