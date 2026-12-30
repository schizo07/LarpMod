'use strict';
// Missile Mania: blocks, design codes and checks, stats from the blocks, flight (a sensible build against lopsided
// ones, the booster drop), hits and warheads, flak, the auto turret, heat-seekers and flares, rounds and scoring,
// input and designs over the network, a change of host, bots finishing rounds, snapshot size and the cost of a step.
// node tests/missile.js [part]   parts: blocks, flight, hits, defence, mode, host, bots, size
const assert = require('assert').strict;
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM; let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['missile/sim', 'missile/blocks', 'missile/bots', 'guesswho', 'modes', 'missile/mode']) require('../src/' + f + '.js');
const H = LM.H, X = LM.Missile, M = LM.missile, only = process.argv[2], want = k => !only || only === k;
// Shell spread, bots and the rest use Math.random: seeded, so every run is the same (MISSILE_SEED picks another)
Math.random = LM.rng(+process.env.MISSILE_SEED || 7);
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not within ${e} of ${b}`);
const hyp = Math.hypot;
// Blocks and designs
const K = X.KIND, B = (k, x, y, z, d) => ({ k: K[k], x, y, z, d: d === undefined ? (X.BLOCKS[K[k]].d0 || 0) : d });
const fins = (z, k) => [B(k || 'fin', 1, 0, z, 0), B(k || 'fin', -1, 0, z, 1), B(k || 'fin', 0, 1, z, 2), B(k || 'fin', 0, -1, z, 3)];
const BASE = [B('nose', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('motor', 0, 0, 3)];
const LIST = { good: BASE.concat(fins(3)),
  light: [B('nose', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('motor', 0, 0, 2), ...fins(2)],
  heavy: [B('nose', 0, 0, -4), B('he', 0, 0, -3), B('armour', 0, 0, -2), B('armour', 0, 0, -1), B('core', 0, 0, 0), B('armour', 0, 0, 1), B('armour', 0, 0, 2), B('tank', 0, 0, 3), B('tank', 0, 0, 4), B('motor', 0, 0, 5), ...fins(5)],
  twoFins: BASE.concat([B('fin', 1, 0, 3, 0), B('fin', 0, 1, 3, 2)]),
  offMotor: [B('nose', 0, 0, -2), B('he', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('tank', 0, 0, 2), B('tube', 1, 0, 2), B('motor', 1, 0, 3), B('fin', 2, 0, 3, 0), B('fin', 0, 0, 3, 1), B('fin', 1, 1, 3, 2), B('fin', 1, -1, 3, 3)],
  staged: BASE.concat(fins(3), [B('booster', 1, 0, 1), B('booster', -1, 0, 1), B('fin', 2, 0, 1, 0), B('fin', -2, 0, 1, 1)]) };
const D = k => { const d = X.design(X.encode(LIST[k] || k)); assert.ok(d, 'design ' + k); return d; };
const DEF = X.design(X.DEFAULT_CODE);
// A quiet game: humans that do nothing unless told to
function quiet(n, opts) {
  const g = new X.Game(Array.from({ length: n }, (_, i) => ({ id: 'p' + i })), opts); g.start();
  const inp = new Map(); for (const id of g.pl.keys()) inp.set(id, X.blankInput());
  return { g, inp, step(k = 1) { for (let i = 0; i < k; i++) g.step(id => inp.get(id)); }, ev(kind) { return g.events.filter(e => e[1] === kind); } };
}
// Put a missile somewhere, pointing somewhere, holding that course
function place(g, id, at, yaw, pitch, d, v) {
  const p = g.pl.get(id), m = X.launch(id, p.slot, d || DEF);
  Object.assign(m, { x: at[0], y: at[1], z: at[2] }); X.setPose(m, yaw, pitch || 0, 0, v || 60);
  m.stage = m.d.stages.length - 1; m.fuel = m.d.stages[m.stage].burn; m.fy = yaw; m.fp = pitch || 0; m.steer = 1;
  g.missiles.set(id, m); p.state = 'fly'; return m;
}
const aimAt = (from, to) => [Math.atan2(-(to[0] - from[0]), -(to[2] - from[2])), Math.atan2(to[1] - from[1], hyp(to[0] - from[0], to[2] - from[2]))];
// Fly a design alone in clear air: { m, err (the worst the velocity strays from the aim), spin }
function solo(d, aim, t, opts) {
  const m = X.launch('a', 0, d); Object.assign(m, { x: 0, y: 100, z: 0 }); X.setPose(m, 0, 0, 0, (opts && opts.v) || 60);
  if (opts && opts.last) { m.stage = d.stages.length - 1; m.fuel = d.stages[m.stage].burn; }
  const i = Object.assign(X.blankInput(), { steer: 1, fy: aim[0], fp: aim[1] }, opts && opts.i);
  let err = 0, spin = 0;
  for (let k = 0; k < t * 60; k++) {
    X.fly(m, i, X.DT);
    const v = [m.vx / m.v, m.vy / m.v, m.vz / m.v], a = X.forward(i.fy, i.fp);
    err = Math.max(err, Math.acos(Math.min(1, v[0] * a[0] + v[1] * a[1] + v[2] * a[2]))); spin = Math.max(spin, Math.abs(m.w[2]));
  }
  return { m, err, spin };
}

assert.equal(H.MODES.missile.name, 'Missile Mania');
assert.deepEqual(LM.MAP_MODES.missile, ['mmbay']);
{ const d = LM.MAPS.mmbay(); assert.ok(d.spawns.length === 8 && d.theme && d.bounds && LM.MAP_TITLES.mmbay === 'Gannet Bay'); }

if (want('blocks')) {
  // codes: four characters a block, the same blocks in any order give the same code, junk is not a design
  const code = X.encode(LIST.good); assert.equal(code.length, 1 + 4 * LIST.good.length);
  assert.equal(X.encode(LIST.good.slice().reverse()), code);
  assert.deepEqual(X.sortBlocks(X.decode(code)), X.sortBlocks(LIST.good));
  for (const bad of [null, 7, '', '2AAAA', '1AAA', '1AA*A', '1' + 'AAAA'.repeat(41), {}]) assert.equal(X.decode(bad), null, String(bad));
  for (const k of X.BLOCKS) { const one = { k: k.i, x: -4, y: 4, z: -10, d: 5 }; assert.deepEqual(X.decode(X.encode([one]))[0], one, k.key); }
  // checks
  const errs = list => X.check(list).errs.join(' · ');
  assert.equal(errs(LIST.good), '');
  assert.match(errs(LIST.good.filter(b => b.k !== K.core)), /core is missing/);
  assert.match(errs(LIST.good.concat([B('core', 0, 0, 4)])), /Only one core/);
  assert.match(errs(LIST.good.filter(b => b.k !== K.motor)), /at least one motor/);
  assert.match(errs(LIST.good.concat([B('tube', 0, 3, 0)])), /1 block is not attached/);
  assert.match(errs(LIST.good.concat([B('tube', 2, 0, 3)])), /not attached/, 'nothing hangs off a fin');
  assert.match(errs(LIST.good.concat([B('fin', 0, 1, 0, 0)])), /not attached/, 'a fin needs the block it sticks out of');
  assert.equal(errs(LIST.good.concat([B('fin', 0, 1, 0, 2)])), '');
  assert.match(errs(LIST.good.concat([B('tube', 0, 0, 3)])), /share a cell/);
  assert.match(errs(LIST.good.concat([B('tube', 9, 0, 0)])), /off the grid/);
  const long = [B('core', 0, 0, 0), B('motor', 0, 0, 1)]; for (let z = -1; z >= -10; z--) long.push(B('tube', 0, 0, z)); for (let z = -10; z <= 1; z++) long.push(B('tube', 0, 1, z)); for (let z = -10; z <= 1; z++) long.push(B('tube', 0, -1, z));
  assert.match(errs(long), /Too many blocks/);
  assert.match(errs([B('core', 0, 0, 0), B('motor', 0, 0, 1), B('he', 0, 0, -1), B('he', 0, 0, -2), B('he', 0, 0, -3), B('he', 0, 0, -4)]), /At most 3 warheads/);
  assert.match(X.check(LIST.good, 200).errs.join(), /Over budget: 240 of 200/);
  // every preset can be built, is under the budget and flies
  for (const p of X.PRESETS) { const d = X.design(p.code); assert.ok(d && d.cost <= X.BUDGET && d.top > 60 && d.turn > .7 && d.burn > 2.5, p.name); }
  // stats come from the blocks
  const good = D('good'), light = D('light'), heavy = D('heavy');
  near(good.mass, LIST.good.reduce((n, b) => n + X.BLOCKS[b.k].mass, 0), 1e-9, 'mass');
  assert.equal(good.hp, LIST.good.reduce((n, b) => n + X.BLOCKS[b.k].hp, 0)); assert.equal(good.cost, X.check(LIST.good).cost);
  assert.ok(good.com[0] === 0 && good.com[1] === 0 && good.com[2] > 0, 'centre of mass on the axis, behind the core');
  near(good.cot[2], 3 * X.CELL, 1e-9, 'centre of thrust at the motor');
  assert.ok(good.cop[2] > good.com[2], 'fins at the back: the centre of pressure is behind the centre of mass');
  assert.ok(D(BASE.concat(fins(-1))).cop[2] < D(BASE.concat(fins(-1))).com[2], 'fins at the front put it in front');
  near(good.burn, (X.BLOCKS[K.core].fuel + 2 * X.BLOCKS[K.tank].fuel) / X.BLOCKS[K.motor].use, 1e-9, 'burn time from the fuel');
  assert.ok(D(LIST.good.concat([B('tank', 0, 1, 1)])).burn > good.burn, 'another tank burns longer');
  near(good.tw, X.BLOCKS[K.motor].thrust / (good.mass * 9.8), 1e-9, 'thrust to weight');
  assert.ok(heavy.hp > good.hp * 2 && heavy.mass > good.mass * 1.5 && heavy.turn < good.turn, 'armour: hull and weight, turns wider');
  const blunt = D(LIST.good.filter(b => b.k !== K.nose)); assert.ok(blunt.stages[0].drag > good.stages[0].drag * 1.6 && blunt.top < good.top - 15, 'a nose cone cuts the drag');
  assert.ok(D(LIST.good.concat(fins(-1, 'canard'))).turn > good.turn, 'canards turn harder');
  assert.ok(D([B('core', 0, 0, 0), B('motor', 0, 0, 1), B('tank', 0, 0, 2)]).turn < good.turn * .9, 'no fins, poor turns');
  assert.ok(good.dmg === X.BLOCKS[K.he].blast && D(LIST.good.concat([B('he', 0, 1, -1)])).dmg === 2 * good.dmg, 'warheads add up');
  assert.ok(light.dmg > 0 && light.dmg < 15, 'no warhead: a small knock');
  assert.equal(D(LIST.good.concat([B('flare', 0, 1, 1, 2), B('flare', 0, -1, 1, 3)])).flares, 4);
  // a booster stage: fires first, then drops off with the fins hung on it
  const st = D('staged'); assert.equal(st.stages.length, 2); assert.ok(st.stages[0].thrust === 2 * X.BLOCKS[K.booster].thrust && st.stages[1].thrust === X.BLOCKS[K.motor].thrust);
  assert.equal(st.drop.length, 4); assert.ok(st.stages[1].mass < st.stages[0].mass - 1.5); near(st.burn, X.BLOCKS[K.booster].burn + good.burn, 1e-9, 'both stages burn');
  assert.ok(st.range > good.range * 1.2, 'and it goes further');
  console.log('  blocks: starter', good.cost, 'credits,', good.top.toFixed(0), 'm/s,', good.turn.toFixed(2), 'rad/s · armoured', heavy.top.toFixed(0), 'm/s,', heavy.turn.toFixed(2), 'rad/s');
}

if (want('flight')) {
  // straight and level: a light, fast missile goes further in five seconds than an armoured one
  const run = (d, t = 5) => { const r = solo(d, [0, 0], t, { last: 1 }); return { m: r.m, d: -r.m.z }; };
  const fast = run(D('good')), slow = run(D('heavy'));
  assert.ok(fast.d > slow.d * 1.1, fast.d + ' vs ' + slow.d);
  near(fast.m.v, D('good').top, 12, 'gets near its top speed');
  // it flies where its nose points: aim right and it turns right, aim up and it climbs
  const right = solo(DEF, [-Math.PI / 2, 0], 1).m, up = solo(DEF, [0, .8], .7).m;
  assert.ok(right.yaw < -.8 && right.x > 5, 'facing north, aiming east turns east');
  assert.ok(up.pitch > .4 && up.y > 105, 'aiming up climbs');
  // and keeps its momentum: the velocity lags the nose, more for a heavy build, which carves a wider arc
  const arc = d => { const r = solo(d, [-Math.PI / 2, 0], .5, { v: 70, last: 1 }); return [wrapA(r.m.yaw - Math.atan2(-r.m.vx, -r.m.vz)), r.m.x]; };
  function wrapA(a) { return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }
  const [slipG, xG] = arc(D('good')), [slipH, xH] = arc(D('heavy'));
  assert.ok(slipG > .05, 'the nose turns ahead of the velocity'); assert.ok(xH < xG, 'heavy builds swing wider: ' + xH.toFixed(1) + ' vs ' + xG.toFixed(1));
  // no steering held: it holds its attitude
  const hold = solo(DEF, [0, 0], 1, { i: { steer: 0 } }).m; assert.ok(Math.abs(hold.yaw) < .05, 'holds its heading');
  // a sensible symmetric build flies straight and level; lopsided ones misbehave
  const sym = solo(D('good'), [0, 0], 3, { v: 40 }), two = solo(D('twoFins'), [0, 0], 3, { v: 40 });
  assert.ok(sym.err < .1 && sym.spin < .05, 'symmetric: on line, no roll');
  assert.ok(two.spin > 1, 'two fins on one side: it rolls ' + two.spin.toFixed(2));
  const pad = d => { const m = X.launch('a', 0, d); m.y = 80; const i = Object.assign(X.blankInput(), { steer: 1, fy: m.yaw, fp: .3 }); let e = 0;
    for (let k = 0; k < 240; k++) { X.fly(m, i, X.DT); if (k > 60) { const n = X.forward(m.yaw, m.pitch), a = X.forward(i.fy, i.fp); e = Math.max(e, Math.acos(Math.min(1, n[0] * a[0] + n[1] * a[1] + n[2] * a[2]))); } } return e; };
  const padGood = pad(D('good')), padOff = pad(D('offMotor'));
  assert.ok(padGood < .3, 'symmetric launch settles: ' + padGood.toFixed(2)); assert.ok(padOff > 1, 'a motor off the centre line throws it about: ' + padOff.toFixed(2));
  // fuel burns one second a second, then the motor stops; boosting burns it faster and goes faster
  const f = solo(DEF, [0, 0], 1).m; near(f.fuel, DEF.burn - 1, .02, 'fuel');
  const nb = solo(DEF, [0, 0], 2).m, bo = solo(DEF, [0, 0], 2, { i: { boost: 1 } }).m;
  assert.ok(bo.v > nb.v + 5 && bo.fuel < nb.fuel - 2, 'boost');
  const out = solo(DEF, [0, 0], DEF.burn + 1).m; assert.equal(out.fuel, 0); assert.ok(out.dead > .9, 'burnt out');
  // air brakes slow you down, and do nothing on a build without them
  const br = D(LIST.good.concat([B('brake', 0, 1, 1, 2), B('brake', 0, -1, 1, 3)]));
  const open = solo(br, [0, 0], 1.5, { i: { brake: 1 }, v: 90 }).m, shut = solo(br, [0, 0], 1.5, { v: 90 }).m;
  assert.ok(open.v < shut.v - 15, 'brakes ' + open.v.toFixed(0) + ' vs ' + shut.v.toFixed(0));
  near(solo(DEF, [0, 0], 1.5, { i: { brake: 1 }, v: 90 }).m.v, solo(DEF, [0, 0], 1.5, { v: 90 }).m.v, 1e-9, 'no brakes, no braking');
  // the booster stage drops off when its fuel is gone and the main motor takes over
  const sq = quiet(2), sm = place(sq.g, 'p0', [0, 140, 0], 0, .2, D('staged'), 40); sm.stage = 0; sm.fuel = sm.d.stages[0].burn;
  sq.step(60); assert.equal(sm.stage, 0); const v0 = sm.v;
  sq.step(70); assert.equal(sm.stage, 1, 'dropped'); assert.equal(sq.ev('stage').length, 1); assert.equal(sq.ev('stage')[0][3], 'p0');
  assert.ok(sm.fuel > 5 && sm.fuel < sm.d.stages[1].burn, 'the main motor burns on'); assert.ok(v0 > 40);
  // the whole thing in a game: launching, out of fuel, the ground, the water and the edge of the range
  const q = quiet(2); q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0;
  assert.equal(q.g.pl.get('p0').state, 'fly'); assert.equal(q.ev('launch').length, 1);
  q.inp.get('p0').launch = 1; q.step(); assert.equal(q.ev('launch').length, 1, 'one at a time'); q.inp.get('p0').launch = 0;
  const how = (at, yaw, pitch, d) => { const t = quiet(2); place(t.g, 'p0', at, yaw, pitch, d); t.step(1500); return t.ev('boom')[0][7]; };
  assert.equal(how([0, 130, 0], 0, -1.2), 'ground');
  assert.equal(how([-85, 30, 25], 0, -1.2), 'water', 'the lake');
  assert.equal(how([0, 40, 160], Math.PI, -.6), 'water', 'the sea');
  assert.equal(how([0, 200, 200], Math.PI, .2), 'range');
  assert.equal(how([-40, 135, -60], 0, 1.2, D([B('core', 0, 0, 0), B('motor', 0, 0, 1), ...fins(1)])), 'fuel', 'burns out high up');
  const t = quiet(2); t.step(); place(t.g, 'p0', [0, 120, 0], 0, 0); t.step(30); assert.equal(t.g.pl.get('p0').state, 'fly');
  t.g.missiles.get('p0').fuel = 0; t.g.missiles.get('p0').dead = X.W.burnout + 1; t.step(); assert.equal(t.g.pl.get('p0').state, 'cool');
  t.step(X.W.cool * 60 + 2); assert.equal(t.g.pl.get('p0').state, 'ready', 'the next one is ready after the cooldown');
  // detonate where you are
  const d = quiet(2); place(d.g, 'p0', [0, 120, 0], 0, 0); d.inp.get('p0').det = 1; d.step(); assert.equal(d.ev('boom')[0][7], 'det');
  // the bridge over the canyon is solid
  const BR = X.BRIDGE; assert.ok(X.blocked(BR[0], BR[1], BR[2], 0) && !X.blocked(BR[0], BR[1] + 6, BR[2], 0));
  console.log('  flight: five seconds flies', fast.d.toFixed(0), 'm against', slow.d.toFixed(0), 'm; lopsided fins roll at', two.spin.toFixed(1), 'rad/s; an offset motor strays', padOff.toFixed(2), 'rad');
}

if (want('hits')) {
  // a direct hit does warhead × speed damage; while the target flies its own missile it takes a quarter more
  const q = quiet(2), A = q.g.pl.get('p0'), Bk = q.g.pl.get('p1'), T = [Bk.x, Bk.y + 3, Bk.z];
  const from = [T[0] - 25, T[1] + 2, T[2] + 25], [yaw, pitch] = aimAt(from, T);
  const m = place(q.g, 'p0', from, yaw, pitch, DEF, 60), sp = () => .65 + .35 * Math.min(1.4, m.v / 60);
  let k = 0; for (let i = 0; i < 60 && q.g.missiles.has('p0'); i++) { k = sp(); q.step(); }
  const want = DEF.dmg * k;
  const boom = q.ev('boom')[0]; assert.equal(boom[7], 'bunker'); assert.equal(boom[8], 'p1');
  const v = q.ev('hit')[0]; assert.equal(v[3], 'p1'); near(v[4], want, 3, 'damage');
  near(Bk.hp, q.g.hm - want, 3, 'bunker health'); near(A.dealt, want, 3, 'credited');
  // shutters open: the same hit on a bunker whose missile is up
  const e = quiet(2); place(e.g, 'p1', [0, 140, 0], 0, 0); place(e.g, 'p0', from, yaw, pitch, DEF, 60); e.step(60);
  near(e.ev('hit').find(h => h[3] === 'p1')[4], want * X.W.exposed, 4, 'exposed');
  // a near miss still hurts, less
  const n = quiet(2), N = n.g.pl.get('p1'), miss = [N.x + 12, X.floor(N.x + 12, N.z) + .2, N.z];
  place(n.g, 'p0', [miss[0], miss[1] + 20, miss[2]], 0, -1.5, DEF, 40); n.step(120);
  const splash = n.ev('hit').find(h => h[3] === 'p1'); assert.ok(splash && splash[4] > 2 && splash[4] < want * .6, 'splash ' + (splash && splash[4]));
  // warheads: a shaped charge hits a wall harder than high explosive and does little around it; a cluster spreads;
  // an EMP shuts the defences down
  const strike = (list, off) => {
    const s = quiet(2), P1 = s.g.pl.get('p1'), at = [P1.x + (off || 0), off ? X.floor(P1.x + off, P1.z) + .3 : P1.y + 3, P1.z], f0 = [at[0] - 25, at[1] + 2, at[2] + 25], [y0, p0] = aimAt(f0, at);
    P1.def = 0; place(s.g, 'p0', f0, y0, p0, D(list), 60); s.step(90); return { s, P1, dmg: s.ev('hit').filter(h => h[3] === 'p1').reduce((t, h) => t + h[4], 0) };
  };
  const he = strike(BASE.concat(fins(3))), sc = strike(BASE.map(b => b.k === K.he ? B('shaped', 0, 0, -1) : b).concat(fins(3)));
  assert.ok(sc.dmg > he.dmg * 1.3, 'shaped ' + sc.dmg + ' vs HE ' + he.dmg);
  const heNear = strike(BASE.concat(fins(3)), 14), scNear = strike(BASE.map(b => b.k === K.he ? B('shaped', 0, 0, -1) : b).concat(fins(3)), 14);
  assert.ok(heNear.dmg > scNear.dmg, 'HE splashes more ' + heNear.dmg + ' vs ' + scNear.dmg);
  const cl = strike(BASE.map(b => b.k === K.he ? B('cluster', 0, 0, -1) : b).concat(fins(3)), 14);
  const bl = cl.s.ev('cl')[0]; assert.ok(bl && bl.length === 4 + 2 * X.BLOCKS[K.cluster].bomblets, 'bomblets'); assert.ok(cl.s.ev('hit').length >= 2, 'several hits');
  const emp = strike(BASE.map(b => b.k === K.he ? B('emp', 0, 0, -1) : b).concat(fins(3)));
  assert.ok(emp.P1.emp > 2 && emp.s.ev('emp').some(h => h[3] === 'p1'), 'EMP');
  const ei = emp.s.inp.get('p1'); Object.assign(ei, { fire: 1, ay: 0, ap: .5 }); emp.s.step(30); assert.equal(emp.s.ev('fire').length, 0, 'the flak gun is dead');
  emp.s.step(5 * 60); assert.ok(emp.s.ev('fire').length > 0, 'and comes back');
  // enough hits and the bunker is gone: out, the last one standing wins
  const kk = quiet(3), KB = kk.g.pl.get('p2');
  KB.hp = 5; const kf = [KB.x - 20, KB.y + 4, KB.z], [ky, kp] = aimAt(kf, [KB.x, KB.y + 3, KB.z]); place(kk.g, 'p1', kf, ky, kp); kk.step(60);
  assert.ok(KB.out && kk.g.pl.get('p1').kills === 1 && kk.ev('down')[0][3] === 'p2' && kk.ev('down')[0][4] === 'p1');
  assert.ok(!kk.g.result, 'two left');
  kk.g.pl.get('p0').hp = 1; kk.g.hurtBunker(kk.g.pl.get('p0'), 50, 'p1'); kk.step();
  assert.deepEqual(kk.g.result, { winner: 'p1' }); assert.deepEqual(kk.g.standing(), ['p1', 'p0', 'p2']);
  // the clock runs out: most damage dealt wins
  const c = quiet(3, { time: 1 }); c.g.pl.get('p2').dealt = 40; c.g.pl.get('p0').dealt = 10; c.step(70);
  assert.deepEqual(c.g.result, { winner: 'p2' });
  // leaving destroys your bunker and your missile
  const l = quiet(3); place(l.g, 'p0', [0, 120, 0], 0, 0); l.g.leave('p0'); assert.ok(l.g.pl.get('p0').out && !l.g.missiles.size);
  console.log('  hits: direct', want.toFixed(0), 'near miss', splash[4], 'shaped', sc.dmg, 'cluster near', cl.dmg, 'exposed', (want * X.W.exposed).toFixed(0));
}

if (want('defence')) {
  // An incoming missile flying straight at a bunker from 260 m away
  function raid(def, d, input) {
    const q = quiet(2), Dk = q.g.pl.get('p1'); Dk.def = X.DEFS.findIndex(x => x.key === def);
    const T = [Dk.x, Dk.y + 3, Dk.z];
    // the first direction with a clear run in, inside the range
    let from = null;
    for (let k = 0; k < 72 && !from; k++) { const a = k * Math.PI / 36, f = [T[0] + Math.cos(a) * 260, T[1] + 30, T[2] + Math.sin(a) * 260]; if (Math.abs(f[0]) < 210 && Math.abs(f[2]) < 210 && X.sight(...f, ...T)) from = f; }
    const [yaw, pitch] = aimAt(from, T);
    const m = place(q.g, 'p0', from, yaw, pitch, d, 55); m.fuel = 30;
    for (let s = 0; s < 8 * 60 && q.g.missiles.has('p0'); s++) { const [y, p] = aimAt([m.x, m.y, m.z], T), pi = q.inp.get('p0'); pi.steer = 1; pi.fy = y + Math.atan2(Math.sin(m.yaw - Math.atan2(-m.vx, -m.vz)), Math.cos(m.yaw - Math.atan2(-m.vx, -m.vz))); pi.fp = p + m.pitch - Math.atan2(m.vy, hyp(m.vx, m.vz)); if (input) input(q, Dk, m); q.step(); }
    const b = q.ev('boom').find(e => e[3] === 'p0') || []; if (process.env.DEBUG) console.log(def, JSON.stringify(b), T.map(Math.round), process.env.DEBUG === '2' ? JSON.stringify(q.g.events.filter(e => e[1] !== 'fire' && e[1] !== 'burst')) : '');
    return { q, D: Dk, m, how: b[7] };
  }
  const aim = (q, Dk, m) => { const i = q.inp.get('p1'), [ay, ap] = X.lead(Dk, m, X.W.flak.speed); i.ay = ay; i.ap = ap; i.fire = 1; };
  // flak, aimed with the lead, shoots it down; held fire is five shots a second
  const f = raid('flak', DEF, aim);
  assert.equal(f.how, 'shot'); assert.equal(f.D.downs, 1); assert.ok(f.q.ev('struck').length >= 2, 'several hits');
  const fires = f.q.ev('fire').map(e => e[2]); near((fires.length - 1) / (fires.at(-1) - fires[0]), 1 / X.W.flak.every, .3, 'rate');
  // nobody at the gun, nothing fires: flying your own missile leaves the flak gun idle unless you switch to it
  const away = (q, Dk) => { if (Dk.state !== 'fly') place(q.g, 'p1', [0, 140, -100], Math.PI / 2, 0).fuel = 99; const mm = q.g.missiles.get('p1'), i = q.inp.get('p1'); if (mm) Object.assign(i, { steer: 1, fy: mm.yaw + .6, fp: 0 }); };
  const idle = raid('flak', DEF, (q, Dk, m) => { aim(q, Dk, m); away(q, Dk); });
  assert.equal(idle.how, 'bunker', 'the gun is idle while you fly'); assert.equal(idle.q.ev('fire').length, 0);
  const manned = raid('flak', DEF, (q, Dk, m) => { aim(q, Dk, m); q.inp.get('p1').man = 1; away(q, Dk); });
  assert.equal(manned.how, 'shot', 'switched to the gun: it fires, and your missile holds its course');
  // the auto turret shoots it down on its own; a heavy one gets through
  const dart = D([B('core', 0, 0, 0), B('motor', 0, 0, 1), ...fins(1)]), spread = X.W.auto.spread; X.W.auto.spread = 0; const a = raid('auto', dart); X.W.auto.spread = spread;   // no luck in it assert.equal(a.how, 'shot', 'auto turret vs a light missile');
  assert.ok(a.q.ev('fire').every(e => e[5] === 1)); assert.ok(a.q.ev('fire').length >= 3);
  const tank = raid('auto', D('heavy')); assert.equal(tank.how, 'bunker', 'auto turret is weaker'); assert.ok(tank.m.hp < tank.m.d.hp, 'but it scratched it');
  // terrain hides you from the turret
  const q = quiet(2), Dq = q.g.pl.get('p1'); Dq.def = 1; place(q.g, 'p0', [-30, 60, -80], 0, 0).fuel = 99;
  assert.equal(q.g.spot(Dq, 400), null, 'the massif is in the way');
  // heat-seekers kill a fragile missile that has no flares...
  const s = raid('seeker', dart); assert.equal(s.how, 'shot'); assert.ok(s.q.ev('seeker').length >= 1);
  // ...and flares pull them off
  const fl = raid('seeker', D(LIST.light.concat([B('flare', 0, 1, 1, 2), B('flare', 0, -1, 1, 3)])), (q, Dk, m) => { const i = q.inp.get('p0'); i.flare = q.g.seekers.some(z => z.tgt === m.id && !z.flare && hyp(z.x - m.x, z.y - m.y, z.z - m.z) < 50) ? 1 : 0; });
  assert.equal(fl.how, 'bunker', 'flares save it'); assert.ok(fl.q.ev('flare').length >= 1 && fl.q.ev('pop').length >= 1);
  // lag compensation: a shell fired by someone who sees the world 0.2 s late is judged against where they saw the
  // missile, not where it is now; the same shot with no lag misses behind it
  const lagShot = lag => {
    const lc = quiet(2), L = lc.g.pl.get('p1'); L.def = 0; L.lag = lag;
    const lm = place(lc.g, 'p0', [L.x - 100, L.y + 30, L.z + 40], 0, 0, D('heavy'), 60); lm.fuel = 30;
    for (let i = 0; i < 12; i++) lc.step();
    const then = lm.hist[lm.hist.length - 12], [ly, lp] = X.lead(L, { x: then.x, y: then.y, z: then.z, vx: lm.vx, vy: lm.vy, vz: lm.vz }, X.W.flak.speed);
    Object.assign(lc.inp.get('p1'), { ay: ly, ap: lp, fire: 1 }); const sp = X.W.flak.spread; X.W.flak.spread = 0; lc.step(); lc.inp.get('p1').fire = 0; lc.step(60); X.W.flak.spread = sp;
    return lc.ev('struck').length;
  };
  assert.ok(lagShot(12) >= 1, 'hit where the shooter saw it'); assert.equal(lagShot(0), 0, 'without the lag it would be behind');
  console.log('  defence: flak hits', f.q.ev('struck').length, '· auto fires', a.q.ev('fire').length, '· seekers', s.q.ev('seeker').length, '· flares', fl.q.ev('flare').length);
}

// ---------- as a game mode ----------
function game(people, bots, cfg) {
  const hs = H.newState('missile'), ros = new Map(); Object.assign(hs.cfg.missile, cfg || {});
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: M.pack(X.blankInput(), [0, 0, 0], 0), md: '' });
  H.tick(hs, ros, .05); for (let i = 0; i < bots; i++) H.addBot(hs); H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(g.hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; } };
  return g;
}
const input = (o, counts, def) => { const i = Object.assign(X.blankInput(), o); return [...M.pack(i, counts || [0, 0, 0], def || 0), o.seq || 1]; };

if (want('mode')) {
  { // build phase: the defence comes from the input and the design from md; everyone ready skips the clock
    const g = game(2, 1), { hs, ros } = g; assert.equal(hs.ph, 'pre'); assert.equal(hs.rem, X.BUILD[0]);
    const code = X.encode(LIST.heavy); ros.get('p0').bi = input({ ready: 1 }, null, 2); ros.get('p0').md = code; g.step();
    const P0 = hs._.missile.m.pl.get('p0'); assert.equal(P0.design.code, code); assert.equal(P0.def, 2);
    assert.equal(hs.ph, 'pre', 'one of two is ready');
    ros.get('p1').bi = input({ ready: 1 }); g.step(); g.step(); assert.equal(hs.ph, 'play', 'all ready');
    ros.get('p0').bi = input({}, null, 0); g.step(); assert.equal(P0.def, 2, 'the defence is locked once the round starts');
    // the host never trusts a page: it rebuilds the stats from the blocks, and a design that fails a check is ignored
    assert.equal(P0.design.mass, D('heavy').mass);
    for (const bad of [X.encode(LIST.good.filter(b => b.k !== K.motor)), X.encode(LIST.good.concat([B('tube', 0, 3, 0)])), '1' + 'AAAA'.repeat(50), 'junk', 42, null, X.encode(LIST.heavy.concat(LIST.heavy.map(b => ({ ...b, y: b.y + 2 }))))]) {
      ros.get('p0').md = bad; g.step(); assert.equal(P0.design.code, code, 'ignored: ' + String(bad).slice(0, 20));
    }
    const rich = []; for (let z = 1; z <= 10; z++) rich.push(B('big', 0, 0, z)); ros.get('p0').md = X.encode([B('core', 0, 0, 0), ...rich, ...fins(10)]); assert.match(X.check(X.decode(ros.get('p0').md)).errs.join(), /^Over budget/); g.step();
    assert.equal(P0.design.code, code, 'over budget');
    ros.get('p0').md = X.DEFAULT_CODE; g.step(); assert.equal(P0.design.code, X.DEFAULT_CODE, 'a good one replaces it');
    // a missile in flight keeps the design it launched with
    ros.get('p0').bi = input({}, [1, 0, 0], 0); g.step(); assert.ok(hs._.missile.m.missiles.has('p0'));
    ros.get('p0').md = code; g.step(); assert.equal(hs._.missile.m.missiles.get('p0').d.code, X.DEFAULT_CODE); assert.equal(P0.design.code, X.DEFAULT_CODE, 'not while it flies');
    assert.deepEqual(H.pub(hs).md, { p0: X.DEFAULT_CODE }, 'pages get the designs in the air');
    assert.equal(Object.values(hs.pl).filter(p => p.t === 'f').length, 3);
  }
  { // a quick tap between two updates still counts once, and nonsense is ignored
    const q = M.blankFeed(); M.feed(q, input({})); M.feed(q, input({}, [1, 0, 0])); M.feed(q, input({}, [1, 0, 0]));
    assert.deepEqual(q.pend, [1, 0, 0]); assert.equal(M.read(q).launch, 1); assert.equal(M.read(q).launch, 0);
    const was = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0, 0], [0, 0, Infinity, 0, 0, 0, 0], {}]) M.feed(q, bad); assert.equal(JSON.stringify(q), was);
    M.feed(q, [0, 99999, -9999, 0, 99999, 99999, 999999]); const r = M.read(q);
    assert.ok(Math.abs(r.fy) <= Math.PI && r.fp === -1.57 && Math.abs(r.ay) <= Math.PI && r.ap <= 1.6 && r.def < X.DEFS.length);
    // held buttons: boost, brake and steer with the aim
    M.feed(q, input({ boost: 1, brake: 1, steer: 1, fy: -1.2, fp: .4 })); const h = M.read(q);
    assert.ok(h.boost && h.brake && h.steer); near(h.fy, -1.2, 1e-3, 'aim yaw'); near(h.fp, .4, 1e-3, 'aim pitch');
  }
  { // a guest launches with a tap, steers, and their page going quiet lets go of the stick
    const g = game(2, 0, { rounds: 1 }), { hs, ros } = g; g.until(() => hs.ph === 'play', X.BUILD[0] + 1);
    ros.get('p1').bi = input({}, [1, 0, 0]); g.step();
    const m = hs._.missile.m.missiles.get('p1'); assert.ok(m, 'launched');
    const y = m.yaw; ros.get('p1').bi = input({ steer: 1, fy: y - 1, fp: .6 }, [1, 0, 0]); g.step(); g.step(); assert.ok(m.yaw < y, 'turns towards the aim');
    ros.get('p1').bi = null; g.step(); g.step(); const w = m.w.map(Math.abs); g.step(); g.step(); assert.ok(m.w[1] === 0 || Math.abs(m.w[1]) < w[1], 'quiet page: it stops turning');
    const out = H.pub(hs); assert.ok(out.mm.m.some(a => a[0] === 'p1')); assert.ok(out.mm.e.some(e => M.KINDS[e[1]] === 'launch')); assert.ok(!('_' in out));
    assert.ok(out.rem > 200 && out.rem <= 240, 'the clock is the round’s ' + out.rem);
  }
  { // lag: a page sends the match time it shows with each new input number
    const g = game(2, 0), { hs, ros } = g; g.until(() => hs.ph === 'play', X.BUILD[0] + 1); g.step();
    const m = hs._.missile.m, t = m.t;
    ros.get('p1').bi = [...input({}).slice(0, 7), 7, Math.round((t - .15) * 1000)]; g.step();
    near(m.pl.get('p1').lag, 9, 1, 'steps behind'); ros.get('p1').bi = [...input({}).slice(0, 7), 8, Math.round((m.t - 9) * 1000)]; g.step(); assert.equal(m.pl.get('p1').lag, 21, 'capped');
    ros.get('p1').bi = [...input({}).slice(0, 7), 9]; g.step(); assert.equal(m.pl.get('p1').lag, 0, 'no time sent, none');
  }
  { // the round ends, points are shared out and the match ends
    const g = game(2, 2, { rounds: 2 }), { hs } = g; g.until(() => hs.ph === 'play', X.BUILD[0] + 1);
    const m = hs._.missile.m, ids = [...m.pl.keys()], [w, a, b, c] = [ids[0], ids[1], ids[2], ids[3]];
    m.hurtBunker(m.pl.get(c), 999, w); m.hurtBunker(m.pl.get(b), 999, a); m.hurtBunker(m.pl.get(a), 999, w); g.step(); g.step();
    assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'm:' + w);
    assert.equal(hs.pl[w].sc, 5 + 2); assert.equal(hs.pl[a].sc, 3 + 1); assert.equal(hs.pl[b].sc, 2); assert.equal(hs.pl[c].sc, 1);
    assert.ok(hs.ev.some(e => e[1] === 'k' && e[2] === c && e[3] === w), 'kill feed');
    assert.ok(g.until(() => hs.rd === 2, 12) > 0); hs._.missile.m.end(''); g.until(() => hs.ph === 'lobby', X.BUILD[1] + 20);
    const rows = hs.results.rows; assert.equal(rows.length, 4); assert.ok(rows.every((r, i) => !i || rows[i - 1].sc >= r.sc), 'final scores in order'); assert.ok(rows.find(r => r.id === w).sc >= 7); assert.ok(!hs.mm);
  }
  { // someone leaves: their bunker is gone and the other one wins
    const g = game(2, 0), { hs, ros } = g; g.until(() => hs.ph === 'play', X.BUILD[0] + 1); ros.delete('p1'); g.step(); g.step();
    assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'm:p0');
  }
  { // nine people: eight bunkers, the ninth plays next round
    const g = game(9, 0), { hs } = g, playing = Object.keys(hs.pl).filter(id => hs.pl[id].t === 'f');
    assert.equal(playing.length, 8); assert.equal(new Set([...hs._.missile.m.pl.values()].map(p => p.slot)).size, 8);
    const sat = Object.keys(hs.pl).find(id => !hs.pl[id].t); g.until(() => hs.ph === 'play', X.BUILD[0] + 1); hs._.missile.m.end(''); g.step(); g.until(() => hs.rd === 2, 12); assert.equal(hs.pl[sat].t, 'f');
  }
  console.log('  mode: build phase, input, lag, scoring, leaving and the bench');
}

if (want('host')) {
  // a new host carries on from the published state
  const g = game(1, 3); g.until(() => g.hs.ph === 'play', X.BUILD[0] + 1);
  g.until(() => g.hs._.missile.m.missiles.size >= 2 && g.hs._.missile.m.seekers.length + g.hs._.missile.m.flares.length >= 0, 30);
  for (let i = 0; i < 40; i++) g.step();
  const old = g.hs._.missile.m, wire = JSON.parse(JSON.stringify(H.pub(g.hs)));
  g.hs = H.fix(wire); g.hs._.missile = null; g.step(); const m = g.hs._.missile.m;
  assert.notEqual(m, old); near(m.left, old.left, .2, 'clock');
  for (const p of old.pl.values()) { const q = m.pl.get(p.id); assert.ok(q && q.hp === Math.ceil(p.hp) && q.out === p.out && q.slot === p.slot && q.def === p.def, p.id); near(q.dealt, p.dealt, 1, 'dealt'); }
  for (const a of old.missiles.values()) { const b = m.missiles.get(a.id); if (!b) continue; assert.ok(hyp(a.x - b.x, a.y - b.y, a.z - b.z) < 6, 'missile ' + a.id); assert.equal(b.d.code, a.d.code); assert.equal(b.stage, a.stage); near(b.v, a.v, 3, 'speed'); }
  assert.ok([...old.missiles.keys()].some(id => m.missiles.has(id)), 'missiles keep flying');
  for (let i = 0; i < 200; i++) g.step();
  assert.ok(['play', 'end'].includes(g.hs.ph));
  console.log('  host: carried on with', m.missiles.size, 'missiles in the air');
}

if (want('bots')) {
  // bots finish rounds: they pick routes, hit bunkers and shoot back
  const random = Math.random; Math.random = LM.rng(20261230);   // the same rounds every run
  let hits = 0, crashes = 0, total = 0, shot = 0, outright = 0, small = 0;
  for (const [n, rounds] of [[2, 4], [4, 3], [8, 2]]) for (let r = 0; r < rounds; r++) {
    const g = new X.Game(Array.from({ length: n }, (_, i) => ({ id: 'b' + i, bot: true })), { time: 240, hp: X.bunkerHp(n) }); g.start();
    let s = 0; for (; !g.result && s < 60 * 260; s++) { g.step(() => null); for (const e of g.events) if (e[1] === 'boom') { total++; if (e[7] === 'bunker') hits++; if (e[7] === 'ground' || e[7] === 'water') crashes++; if (e[7] === 'shot') shot++; } g.events.length = 0; }
    assert.ok(g.result && g.result.winner, n + ' bots finish a round with a winner');
    if (n <= 4) { small++; if (g.alive().length <= 1) outright++; }
  }
  assert.ok(outright >= small - 1, 'small games end with one bunker left: ' + outright + ' of ' + small);
  assert.ok(hits > total * .25, 'bots hit bunkers: ' + hits + ' of ' + total);
  assert.ok(crashes < total * .12, 'bots rarely crash: ' + crashes + ' of ' + total);
  assert.ok(shot > 0, 'bots shoot missiles down');
  // routes: some bots take the canyon, and every route is flyable by the missile chosen for it
  const route = (a, b) => X.routes(X.BUNKERS[a], X.BUNKERS[b]).sort((p, q) => p.score - q.score);
  const ew = route(3, 7); assert.ok(ew[0].way.length && ew[0].score < ew.find(o => !o.way.length).score - 100, 'east to west goes round the massif');
  assert.ok(!route(0, 4)[0].way.length, 'north-west to south-east: straight down the canyon');
  for (let t = .1; t < .9; t += .05) assert.ok(X.floor(-74 + 158 * t, -89 + 158 * t) < 6, 'the canyon floor is low all the way');
  // the game mode with bots and a human who does nothing
  const g = game(1, 3, { rounds: 1 }); assert.ok(g.until(() => g.hs.ph === 'lobby', X.BUILD[0] + 260) > 0, 'a whole match'); assert.equal(g.hs.results.rows.length, 4);
  Math.random = random;
  console.log('  bots:', hits, 'hits,', shot, 'shot down,', crashes, 'crashes of', total, 'missiles');
}

if (want('size')) {
  // the biggest snapshot still fits the presence budget (4 KB), with eight players and everything flying
  let big = 0, mm = 0, md = 0, cost = 0, steps = 0;
  const g = game(1, 7, { rounds: 1 });
  g.hs.pl.p0 && (g.ros.get('p0').bi = input({ ready: 1 }, null, 1));
  for (let i = 0; i < 2400; i++) {
    const W = g.hs._.missile, t0 = performance.now(); g.step(); if (W && g.hs.ph === 'play') { cost += performance.now() - t0; steps++; }
    if (i % 5 === 0 && g.hs.mm !== undefined || true) { const out = H.pub(g.hs); if (out.mm) { big = Math.max(big, JSON.stringify(out).length); mm = Math.max(mm, JSON.stringify(out.mm).length); md = Math.max(md, JSON.stringify(out.md || {}).length); } }
    if (g.hs.ph !== 'play' && g.hs.ph !== 'pre') break;
  }
  assert.ok(mm < 4000, 'snapshot ' + mm + ' bytes'); assert.ok(md < 1500, 'designs ' + md + ' bytes'); assert.ok(big < 9000, 'state ' + big + ' bytes');
  // a step at 60 Hz: the game loop runs three per 50 ms tick
  const per = cost / Math.max(1, steps) / 3;
  assert.ok(per < 1, per + ' ms a step');
  console.log('  size: biggest snapshot', mm, 'bytes, designs', md, 'bytes, whole state', big, 'bytes, about', per.toFixed(3), 'ms a step with 8 players');
}
console.log('missile: blocks, flight, hits, defences, rounds, input, host change, bots and snapshot size');
