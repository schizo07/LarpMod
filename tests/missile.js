'use strict';
// Missile Mania: blocks, design codes and checks, stats from the blocks, flight (a sensible build against lopsided
// ones, the booster drop), hits and warheads, flak, the auto turret, heat-seekers and flares, rounds and scoring,
// input and designs over the network, a change of host, bots finishing rounds, snapshot size and the cost of a step.
// node tests/missile.js [part]   parts: blocks, flight, fort, hits, defence, mode, host, bots, size, cost
const assert = require('assert').strict;
let R;
try { R = require('@dimforge/rapier3d-compat'); } catch (e) { console.log('missile: skipped (install @dimforge/rapier3d-compat to run it)'); process.exit(0); }
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM; let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['missile/sim', 'missile/blocks', 'missile/bunker', 'missile/bots', 'guesswho', 'modes', 'missile/mode']) require('../src/' + f + '.js');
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

(async () => {
await R.init(); X.engine.R = R;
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

if (want('fort')) {
  // the layout: courses of wall that interlock at the corners, two firing slits, a roof of slabs and the turret mount
  const plan = X.plan, side = n => plan.filter(b => b[5] === n);
  assert.equal(plan.length, 49); assert.equal(side(4).length, 4, 'four roof slabs'); assert.equal(side(5).length, 1, 'one mount');
  for (const s of [0, 1, 2, 3]) assert.ok(side(s).length >= 10, 'side ' + s);
  assert.equal(plan.filter(b => b[0] === 2).length, 4, 'two firing slits, a block either side of each');
  // no two blocks overlap, and every block rests on the pad or on another block
  const box = b => { const e = X.BK[b[0]], hx = b[4] ? e[2] : e[0], hz = b[4] ? e[0] : e[2]; return [b[1] - hx, b[1] + hx, b[2] - e[1], b[2] + e[1], b[3] - hz, b[3] + hz]; };
  const over = (a, b, i) => Math.min(a[i + 1], b[i + 1]) - Math.max(a[i], b[i]);
  plan.forEach((a, i) => { const A = box(a); plan.forEach((b, j) => { if (j <= i) return; const B = box(b); assert.ok(over(A, B, 0) < .01 || over(A, B, 2) < .01 || over(A, B, 4) < .01, 'blocks ' + i + ' and ' + j + ' overlap'); });
    assert.ok(A[2] < .01 || plan.some(b => { const B = box(b); return Math.abs(B[3] - A[2]) < .01 && over(A, B, 0) > .2 && over(A, B, 4) > .2; }), 'block ' + i + ' floats'); });
  // a slit you can see the core through: a ray from out front through the slit reaches it
  { const F = new X.Fort(R, X.plans([[4, 0]])), f = X.frame(4), o = X.toWorld(f, 0, 2.1, -30), t = X.toWorld(f, 0, 1.2, 0), d = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], L = hyp(...d);
    const hit = F.ray(o, d.map(v => v / L), L + 2, 0); assert.ok(hit && hit.core === 4, 'the slit shows the core'); assert.ok(F.exposure(o, 4) > 0, 'a blast out there reaches it');
    const side = X.toWorld(f, -30, 2, 0); assert.equal(F.exposure(side, 4), 0, 'a solid wall hides it'); F.free(); }
  // where bots aim: the middle of the wall that faces them, the roof from high above, a hole once there is one,
  // and the core once it can be seen
  { const F = new X.Fort(R, X.plans([[4, 0]])), f = X.frame(4), loc = p => X.toLocal(f, ...p), from = X.toWorld(f, -60, 4, 0);
    let a = loc(F.aimAt(4, from)); assert.ok(a[0] < -5.5 && Math.abs(a[2]) < .1 && a[1] > 2 && a[1] < 4.2, 'the left wall: ' + a.map(v => v.toFixed(1)));
    a = loc(F.aimAt(4, X.toWorld(f, -10, 40, -10))); assert.ok(Math.abs(a[0]) < .1 && a[1] > 4, 'the roof from above');
    const hole = [...F.blocks.values()].find(b => X.sideOf(b.id) === 2 && Math.abs(loc(b.pose)[2] - 3.25) < .1 && b.pose[1] - f.y > 2.8); F.drop(hole);
    a = loc(F.aimAt(4, from)); assert.ok(a[0] < -5 && a[2] > 2.5, 'the hole: ' + a.map(v => v.toFixed(1)));
    for (const b of [...F.blocks.values()]) if (X.sideOf(b.id) === 2) F.drop(b);
    assert.deepEqual(F.aimAt(4, from), X.coreAt(4).p, 'the core, once it shows'); F.free(); }
  // the same blocks on every page, with a material field: stronger walls swap in by material
  const plans = X.plans([[4, 0], [0, 2]]), base = X.baseBlocks(plans);
  assert.equal(base.length, 98); assert.deepEqual(base, X.baseBlocks(X.plans([[0, 2], [4, 0]]))); assert.deepEqual(plans, [[0, 2], [4, 0]]);
  assert.equal(X.bmat(base[0][1]), 2); assert.equal(X.bslot(base[0][1]), 0); assert.equal(X.bmat(base[60][1]), 0); assert.equal(X.bslot(base[60][1]), 4);
  assert.ok(X.bhp(base[0][1]) > X.bhp(base[60][1]) * 2, 'steel-faced walls are tougher'); assert.equal(X.mountId(plans, 4), 97); assert.equal(X.bkind(base[97][1]), X.MOUNT_KIND);
  // the wire: what goes in comes out, and still bunkers send only the mask
  const k = [120, X.bst(1, 1, 5) | 3, -12.34, 3.5, 7.21, .5, -.5, .5, -.5], [o] = X.unpackBlocks(X.packBlocks([k]));
  assert.deepEqual(o.slice(0, 2), k.slice(0, 2)); k.slice(2, 5).forEach((v, i) => near(o[i + 2], v, .006, 'position'));
  const mb = X.packFort(base, base); assert.ok(mb.length < 24, 'still bunkers are ' + mb.length + ' characters'); assert.equal(X.unpackFort(base, mb).length, base.length);
  const moved = base.map(b => b.slice()); moved[3][3] += 1; moved.splice(10, 1); moved.push([base.length, X.bst(0, 0, 4) | 2, 0, 1, 0, 0, 0, 0, 1]);
  const back = X.unpackFort(base, X.packFort(base, moved)); assert.equal(back.length, base.length); near(back.find(b => b[0] === 3)[3], base[3][3] + 1, .01, 'moved');
  assert.ok(!back.some(b => b[0] === 10), 'gone'); assert.ok(back.some(b => b[0] === base.length), 'a new half');
  for (const bad of [null, 5, '!!', '|', '|AAAA']) assert.ok(Array.isArray(X.unpackFort(base, bad)));
  // eight still bunkers stand, sleep and cost next to nothing
  const g = new X.Game(Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i })), {}); g.start();
  const was = g.fort.list(); let t0 = performance.now(); for (let i = 0; i < 300; i++) g.step(() => X.blankInput()); const still = (performance.now() - t0) / 300;
  g.fort.list().forEach((b, i) => assert.ok(hyp(b[2] - was[i][2], b[3] - was[i][3], b[4] - was[i][4]) < .01, 'block ' + i + ' drifts'));
  assert.ok([...g.fort.blocks.values()].every(b => b.body.isSleeping()), 'still bunkers sleep');
  for (const p of g.pl.values()) assert.ok(p.mount && p.walls === 1 && p.hp === g.hm, p.id);
  assert.ok(still < 1, 'eight quiet bunkers cost ' + still.toFixed(2) + ' ms a step');
  g.free();
  console.log('  fort: 49 blocks a bunker,', mb.length, 'characters while still, 8 quiet bunkers', still.toFixed(3), 'ms a step');
}

if (want('hits')) {
  const named = n => X.design(X.PRESETS.find(p => p.name === n).code);
  const swap = (k, n) => D(BASE.map(b => b.k === K.he ? B(k, 0, 0, -1) : b).concat(fins(3)).concat(n ? [B(k, 0, 1, -1)] : []));
  // Fly a design into p1's bunker at `at` (the bunker's own frame), from `from` (also its own frame), at speed v
  function strike(d, o) {
    o = o || {};
    const s = quiet(2), P1 = s.g.pl.get('p1'), f = X.frame(P1.slot), at = X.toWorld(f, ...(o.at || [0, 2.1, -6])), from = X.toWorld(f, ...(o.from || [0, 3.3, -15]));
    if (o.before) o.before(s, P1, f);
    P1.def = 0; const [y0, p0] = aimAt(from, at), m = place(s.g, 'p0', from, y0, p0, d, o.v || 70);
    const was = new Map(s.g.fort.list().map(b => [b[0], b]));
    s.step(o.t || 150);
    const now = new Map(s.g.fort.list().map(b => [b[0], b])), gone = [...was.keys()].filter(id => !now.has(id) && X.bslot(was.get(id)[1]) === P1.slot).map(id => was.get(id));
    const cracked = [...now.values()].filter(b => b[1] & 1 && was.has(b[0]) && !(was.get(b[0])[1] & 1));
    const boom = s.ev('boom').find(e => e[3] === 'p0'), hitAt = boom ? [boom[4], boom[5], boom[6]] : at;
    return { s, P1, f, m, at: hitAt, how: boom && boom[7], core: s.g.hm - P1.hp, gone, cracked, was, now, wall: s.ev('wall').filter(e => e[3] === 'p1').reduce((n, e) => n + e[4], 0) };
  }
  const lat = (r, b) => { const L = X.toLocal(r.f, b[2], b[3], b[4]), A = X.toLocal(r.f, ...r.at); return [L[0] - A[0], L[1] - A[1], L[2] - A[2]]; };
  // high explosive: a round blast, a hole about a block wide in the wall it hit; the wall takes the blast for the core
  const he = strike(named('Starter'), { at: [-3, 2.1, -6], from: [-3, 3.3, -15] });
  assert.equal(he.how, 'bunker'); assert.ok(he.gone.length >= 2 && he.wall >= 3, 'HE breaks ' + he.wall + ' blocks');
  const heR = Math.max(...he.gone.map(b => hyp(...lat(he, b)))); assert.ok(heR < 6, 'all within the blast: ' + heR.toFixed(1));
  assert.ok(he.gone.some(b => lat(he, b)[0] < -.5) && he.gone.some(b => lat(he, b)[0] > .5), 'round: both sides of the impact');
  assert.ok(he.now.size > 80, 'the rest stands'); assert.ok(he.core < 3, 'the core is safe behind the wall: ' + he.core.toFixed(1));
  // the firing slit is a weak spot: the same blast in front of it reaches in
  const slit = strike(named('Starter')); assert.ok(slit.core > 5, 'through the slit: ' + slit.core.toFixed(0));
  // the shaped charge: a narrow hole straight through, as deep as the core, and a hard hit on it
  const dr = strike(named('Drill'), { at: [0, 1, -6], from: [0, 1.6, -15] });
  assert.equal(dr.how, 'bunker'); assert.ok(dr.gone.length >= 1, 'it punches through');
  for (const b of dr.gone) { const l = lat(dr, b); assert.ok(hyp(l[0], l[1]) < 2.3, 'narrow: ' + l.map(v => v.toFixed(1))); }
  assert.ok(dr.core > 25 && dr.core > slit.core * 2, 'the jet reaches the core: ' + dr.core.toFixed(0) + ' against HE ' + slit.core.toFixed(0));
  assert.ok(dr.gone.length < he.gone.length + he.wall, 'and breaks less round it');
  // cluster: bomblets chip spots all over the roof
  const cl = strike(named('Hailstorm'), { at: [0, 4.8, 0], from: [0, 18, -10] });
  const spots = cl.s.ev('cl')[0]; assert.ok(spots && spots.length === 4 + 3 * X.BLOCKS[K.cluster].bomblets, 'bomblets');
  const hurt = cl.gone.concat(cl.cracked).map(b => lat(cl, b)); let spread = 0; for (const a of hurt) for (const b of hurt) spread = Math.max(spread, hyp(a[0] - b[0], a[2] - b[2]));
  assert.ok(hurt.length >= 4 && spread > 6, 'many spots, ' + spread.toFixed(1) + ' m apart: ' + hurt.length);
  // EMP: nothing breaks (only the knock of the hull), the defences go quiet
  const emp = strike(swap('emp'), { before: (s, P) => { P.def = 0; } });
  assert.equal(emp.how, 'bunker'); assert.ok(emp.gone.length <= 1 && emp.wall <= 2, 'EMP breaks no walls: ' + emp.wall); assert.ok(emp.P1.emp > 2 && emp.s.ev('emp').some(h => h[3] === 'p1'), 'EMP');
  const ei = emp.s.inp.get('p1'); Object.assign(ei, { fire: 1, ay: 0, ap: .5 }); emp.s.step(30); assert.equal(emp.s.ev('fire').length, 0, 'the flak gun is dead');
  emp.s.step(5 * 60); assert.ok(emp.s.ev('fire').length > 0, 'and comes back');
  // speed and weight matter: the same missile faster breaks more, and a heavy hull with no warhead knocks harder than a light one
  const slow = strike(named('Starter'), { v: 35 }), fast = strike(named('Starter'), { v: 110 });
  assert.ok(fast.wall > slow.wall, 'faster breaks more: ' + fast.wall + ' vs ' + slow.wall);
  const dent = d => { const r = strike(d, { t: 40 }), id = [...r.was.keys()].find(i => !r.now.has(i) || hyp(r.now.get(i)[2] - r.was.get(i)[2], r.now.get(i)[4] - r.was.get(i)[4]) > .02); let most = 0; for (const [i, b] of r.was) { const q = r.now.get(i); most = Math.max(most, q ? hyp(q[2] - b[2], q[3] - b[3], q[4] - b[4]) : 9); } void id; return { most, wall: r.wall, core: r.core }; };
  const light = dent(D([B('nose', 0, 0, -1), B('core', 0, 0, 0), B('tank', 0, 0, 1), B('motor', 0, 0, 2), ...fins(2)])), heavy = dent(D(LIST.heavy.map(b => b.k === K.he ? B('armour', 0, 0, -3) : b)));
  assert.ok(heavy.most > light.most * 1.5 || heavy.wall > light.wall, 'heavy ' + heavy.most.toFixed(2) + ' m against light ' + light.most.toFixed(2) + ' m');
  // a bunker is out when its core goes: hit straight on through a hole
  const open = (s, P) => { for (const id of s.g.fort.missing(P.slot).concat([...s.g.fort.blocks.values()].filter(b => b.slot === P.slot && X.sideOf(b.id) === 0).map(b => b.id))) { const b = s.g.fort.blocks.get(id); if (b) s.g.fort.drop(b); } };
  const direct = strike(named('Starter'), { at: [0, .8, 0], from: [0, 2, -15], before: (s, P) => { open(s, P); P.hp = 30; } });
  assert.ok(direct.P1.out, 'core hit: out'); const down = direct.s.ev('down')[0]; assert.ok(down && down[3] === 'p1' && down[4] === 'p0');
  assert.ok(direct.s.ev('hit').some(h => h[3] === 'p1' && h[4] >= 30), 'a direct hit does the whole blast');
  // ...or exposed: the same blast just outside a side wall, the walls up and the walls gone
  const beside = gap => { const s = quiet(2), P = s.g.pl.get('p1'), f = X.frame(P.slot); if (gap) { open(s, P); for (const b of [...s.g.fort.blocks.values()]) if (b.slot === P.slot && X.sideOf(b.id) === 2) s.g.fort.drop(b); }
    const m = place(s.g, 'p0', X.toWorld(f, -7.2, .6, 0), 0, -1, named('Starter'), 60); s.g.explode(m, 'ground'); return { core: s.g.hm - P.hp, s }; };
  const shut = beside(false), bare = beside(true);
  assert.ok(bare.core > 6, 'in the open it does ' + bare.core.toFixed(0)); assert.ok(shut.core < bare.core * .6, 'behind a wall less: ' + shut.core.toFixed(1));
  // ...or crushed: knock the side walls out and the roof comes down on it
  { const s = quiet(2), P = s.g.pl.get('p1'), F = s.g.fort; P.hp = 25;
    for (const b of [...F.blocks.values()]) if (b.slot === P.slot && (X.sideOf(b.id) === 2 || X.sideOf(b.id) === 3)) F.drop(b);
    F.wake(X.coreAt(P.slot).p, 9); s.step(240);
    assert.ok(s.ev('crush').some(e => e[3] === 'p1'), 'falling blocks hit the core'); assert.ok(P.hp < 25, 'and hurt it: ' + P.hp.toFixed(0));
    assert.ok(P.walls < .7, 'walls ' + P.walls.toFixed(2)); }
  // a defence on a mount that falls stops working: the roof under it goes and the auto turret never fires again
  { const s = quiet(2), P = s.g.pl.get('p1'), F = s.g.fort; P.def = 1;
    for (const b of [...F.blocks.values()]) if (b.slot === P.slot && X.sideOf(b.id) === 4) F.drop(b);
    F.wake(X.coreAt(P.slot).p, 9); s.step(120);
    assert.equal(P.mount, 0, 'the mount fell'); assert.ok(s.ev('mount').some(e => e[3] === 'p1'));
    const f = X.frame(P.slot), from = X.toWorld(f, 0, 30, -120), [y, pi] = aimAt(from, [P.x, P.y + 3, P.z]); place(s.g, 'p0', from, y, pi, DEF, 50).fuel = 30;
    s.step(120); assert.equal(s.ev('fire').length, 0, 'no shots from a fallen turret');
    const q = quiet(2), Q = q.g.pl.get('p1'); Q.def = 1; place(q.g, 'p0', from, y, pi, DEF, 50).fuel = 30; q.step(120); assert.ok(q.ev('fire').length > 0, 'one on its mount fires'); }
  // enough hits and the bunker is gone: out, the last one standing wins
  const kk = quiet(3), KB = kk.g.pl.get('p2');
  KB.hp = 5; kk.g.hurtBunker(KB, 10, 'p1');
  assert.ok(KB.out && kk.g.pl.get('p1').kills === 1 && kk.ev('down')[0][3] === 'p2' && kk.ev('down')[0][4] === 'p1');
  assert.ok(!kk.g.result, 'two left'); kk.step();
  kk.g.pl.get('p0').hp = 1; kk.g.hurtBunker(kk.g.pl.get('p0'), 50, 'p1'); kk.step();
  assert.deepEqual(kk.g.result, { winner: 'p1' }); assert.deepEqual(kk.g.standing(), ['p1', 'p0', 'p2']);
  // while the target flies its own missile its core takes a quarter more
  { const e = quiet(2), P = e.g.pl.get('p1'); place(e.g, 'p1', [0, 140, 0], 0, 0); e.g.hurtBunker(P, 20, 'p0'); near(e.g.hm - P.hp, 20 * X.W.exposed, 1e-9, 'exposed'); }
  // the clock runs out: most damage dealt wins
  const c = quiet(3, { time: 1 }); c.g.pl.get('p2').dealt = 40; c.g.pl.get('p0').dealt = 10; c.step(70);
  assert.deepEqual(c.g.result, { winner: 'p2' });
  // leaving destroys your bunker and your missile
  const l = quiet(3); place(l.g, 'p0', [0, 120, 0], 0, 0); l.g.leave('p0'); assert.ok(l.g.pl.get('p0').out && !l.g.missiles.size);
  console.log('  hits: HE', he.wall, 'blocks and', he.core.toFixed(0), 'core (', slit.core.toFixed(0), 'through the slit) · shaped', dr.gone.length, 'blocks and', dr.core.toFixed(0), 'core · cluster', hurt.length, 'spots over', spread.toFixed(0), 'm · EMP', emp.wall,
    'blocks · slow', slow.wall, 'fast', fast.wall, '· heavy hull', heavy.most.toFixed(1), 'm light', light.most.toFixed(1), 'm · beside the core', bare.core.toFixed(0));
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
  // knock a hole in a bunker first, so there are broken and moved blocks to carry over
  { const o = g.hs._.missile.m, T = [...o.pl.values()][1], f = X.frame(T.slot), from = X.toWorld(f, 0, 3.3, -15), at = X.toWorld(f, 0, 2.1, -6), [y, p] = aimAt(from, at), q = place(o, [...o.pl.values()][2].id, from, y, p, DEF, 70); void q; for (let i = 0; i < 6; i++) g.step(); }
  const old = g.hs._.missile.m, wire = JSON.parse(JSON.stringify(H.pub(g.hs))), was = old.fort.list();
  assert.ok(was.some(k => k[0] >= old.fort.base.length || k[1] & 1), 'something is broken');
  g.hs = H.fix(wire); g.hs._.missile = null; g.step(); const m = g.hs._.missile.m;
  assert.notEqual(m.fort, old.fort); assert.equal(m.fort.blocks.size, X.snapBlocks(wire.mm, wire.mb, wire.mv).length, 'the blocks on the wire');
  for (const k of was) { const b = m.fort.blocks.get(k[0]); assert.ok(b && b.st === k[1] && hyp(b.pose[0] - k[2], b.pose[1] - k[3], b.pose[2] - k[4]) < .3, 'block ' + k[0] + ' carried over'); }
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
  let hits = 0, crashes = 0, close = 0, total = 0, shot = 0, outright = 0, small = 0, rounds = 0, secs = 0;
  for (const [n, many] of [[2, 4], [4, 3], [8, 2]]) for (let r = 0; r < many; r++) {
    const g = new X.Game(Array.from({ length: n }, (_, i) => ({ id: 'b' + i, bot: true })), { time: 240, hp: X.coreHp(n) }); g.start();
    let s = 0; for (; !g.result && s < 60 * 260; s++) {
      g.step(() => null);
      for (const e of g.events) if (e[1] === 'boom') {
        total++; if (e[7] === 'bunker') hits++; if (e[7] === 'shot') shot++;
        // into the ground right in front of a bunker still breaks its walls; anywhere else it is a crash
        if (e[7] === 'ground' || e[7] === 'water') { if (Math.min(...[...g.pl.values()].filter(p => p.id !== e[3]).map(p => hyp(p.x - e[4], p.z - e[6]))) < 20) close++; else crashes++; }
      }
      g.events.length = 0;
    }
    assert.ok(g.result && g.result.winner, n + ' bots finish a round with a winner'); rounds++; secs += s / 60;
    for (const k of g.fort.list()) assert.ok(k.every(Number.isFinite));
    g.free();
    if (n <= 4) { small++; if (g.alive().length <= 1) outright++; }
  }
  assert.ok(outright >= small - 1, 'small games end with one bunker left: ' + outright + ' of ' + small);
  assert.ok(hits + close > total * .3, 'bots hit bunkers: ' + hits + ' and ' + close + ' just short, of ' + total);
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
  console.log('  bots:', hits, 'hits,', close, 'just short,', shot, 'shot down,', crashes, 'crashes of', total, 'missiles; rounds last', (secs / rounds).toFixed(0), 's on average');
}

if (want('size')) {
  // eight players with everything flying and bunkers coming apart: the game snapshot still fits the presence budget
  // (4 KB), the whole state stays under what tests/hood.js allows, and what the relay sends each update (only the keys
  // that changed, see physics-rooms.js) stays small
  let big = 0, mm = 0, md = 0, mb = 0, mv = 0, sent = 0, n = 0, prev = null, broke = 0;
  const g = game(1, 7, { rounds: 1 });
  g.hs.pl.p0 && (g.ros.get('p0').bi = input({ ready: 1 }, null, 1));
  for (let i = 0; i < 2400; i++) {
    g.step();
    const out = JSON.parse(JSON.stringify(H.pub(g.hs)));
    if (out.mm) {
      big = Math.max(big, JSON.stringify(out).length); mm = Math.max(mm, JSON.stringify(out.mm).length); md = Math.max(md, JSON.stringify(out.md || {}).length);
      mb = Math.max(mb, (out.mb || '').length); mv = Math.max(mv, (out.mv || '').length);
      if (prev) { for (const k in out) if (JSON.stringify(out[k]) !== JSON.stringify(prev[k])) sent += JSON.stringify(out[k]).length + k.length + 4; n++; }
      prev = out;
    }
    if (g.hs.ph !== 'play' && g.hs.ph !== 'pre') break;
    const W = g.hs._.missile; if (W && !(i % 20)) broke = Math.max(broke, [...W.m.pl.values()].reduce((t, p) => t + W.m.fort.missing(p.slot).length, 0));
  }
  assert.ok(mm < 4000, 'snapshot ' + mm + ' bytes'); assert.ok(md < 1500, 'designs ' + md + ' bytes'); assert.ok(big < 14000, 'state ' + big + ' bytes');
  assert.ok(sent / n < 4000, 'each update sends ' + (sent / n).toFixed(0) + ' bytes'); assert.ok(broke > 40, 'the bunkers did come apart: ' + broke);
  // the blocks on the wire are the host's: rebuilt from the published state, every block is where the host has it
  { const out = JSON.parse(JSON.stringify(H.pub(g.hs))), W = g.hs._.missile, blocks = X.snapBlocks(out.mm, out.mb, out.mv), truth = W.m.fort.list();
    assert.equal(blocks.length, truth.length); for (const k of truth) { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && o[1] === k[1] && hyp(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .02, 'block ' + k[0] + ' on the wire'); } }
  console.log('  size: biggest snapshot', mm, 'bytes, designs', md, ', blocks', mb, 'baseline and', mv, 'moved; whole state', big, 'bytes, each update', (sent / n).toFixed(0), 'bytes on average;', broke, 'blocks gone or moved');
}

if (want('cost')) {
  // what eight bunkers cost the host a physics step: standing still, then all eight hit at once, then a bot round
  const g = new X.Game(Array.from({ length: 8 }, (_, i) => ({ id: 'b' + i, bot: true })), { time: 240, hp: X.coreHp(8) });
  const time = (k, f) => { let t = 0, most = 0; for (let i = 0; i < k; i++) { if (f) f(i); const a = performance.now(); g.step(() => null); const d = performance.now() - a; t += d; most = Math.max(most, d); } return [t / k, most]; };
  time(30); const [quiet] = time(240);
  g.start(); for (const p of g.pl.values()) p.brain = { wait: 1e9, def: 0, way: [], k: 0 };
  const salvo = () => { for (const p of g.pl.values()) { const q = [...g.pl.values()][(p.slot + 1) % 8] || p, T = g.pl.get(q.id), f = X.frame(T.slot), from = X.toWorld(f, 0, 3.3, -15), at = X.toWorld(f, 0, 2.1, -6), [y, pi] = aimAt(from, at); place(g, p.id, from, y, pi, X.design(X.PRESETS.find(r => r.name === 'Bulldog').code), 70); } };
  const [busy, peak] = time(240, i => { if (i === 0) salvo(); });
  const [busy2, peak2] = time(240, i => { if (i === 0) salvo(); });   // again, warmed up, into what is left
  for (const p of g.pl.values()) p.brain = null;
  const [play] = time(60 * 60);
  console.log('  cost: 8 bunkers quiet', quiet.toFixed(3), 'ms a step; all eight hit at once', busy.toFixed(2), 'ms (worst step', peak.toFixed(1), 'ms), and again', busy2.toFixed(2), 'ms (worst', peak2.toFixed(1), 'ms); a minute of bots', play.toFixed(2), 'ms');
  assert.ok(quiet < .5, 'quiet ' + quiet.toFixed(2)); assert.ok(busy < 4 && busy2 < 4, 'busy ' + busy.toFixed(2)); assert.ok(play < 3, 'bots ' + play.toFixed(2));
  g.free();
}
console.log('missile: blocks, flight, hits, defences, rounds, input, host change, bots and snapshot size');
})().catch(e => { console.error(e); process.exit(1); });
