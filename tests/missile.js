'use strict';
// Missile Mania: blocks, design codes and checks, stats from the blocks, flight (thrust and coasting, engine power, a
// sensible build against lopsided ones, the booster drop), flight abilities, style, hits and warheads, flak, the autocannon, heat-seekers and flares, rounds and scoring,
// input and designs over the network, a change of host, the upgrade shop (prices, requirements, the host's checks,
// walls, radar, the autocannon's range, repair, the decoy and the jammer), bots finishing rounds and buying,
// snapshot size and the cost of a step.
// node tests/missile.js [part]   parts: blocks, flight, abilities, fort, hits, defence, mode, host, shop, waves, earn, bots, size, cost, quick, yard, split
const assert = require('assert').strict;
let R;
try { R = require('@dimforge/rapier3d-compat'); } catch (e) { console.log('missile: skipped (install @dimforge/rapier3d-compat to run it)'); process.exit(0); }
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM; let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['missile/land', 'missile/sim', 'missile/blocks', 'missile/bunker', 'missile/bots', 'guesswho', 'modes', 'missile/mode']) require('../src/' + f + '.js');
const H = LM.H, X = LM.Missile, M = LM.missile, only = process.argv[2], want = k => !only || only === k;
// Shell spread, bots and the rest use Math.random: seeded, so every run is the same (MISSILE_SEED picks another)
Math.random = LM.rng(+process.env.MISSILE_SEED || 7);
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not within ${e} of ${b}`);
const hyp = Math.hypot, clampP = v => Math.max(-.6, Math.min(.6, v));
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
// A sea stack, as a round column at the height you would fly past it: [x, y, z, radius there]
const stack = () => { const [x, z] = X.land.c.stacks[0]; let r = 0; while (X.ground(x - r, z) > 14) r += .25; return [x, 14, z, r]; };
// Let the bots' steering take a missile along a lane of way points [x, z, y]: { done, missed, m }
function along(g, id, way, d) {
  const yaw = Math.atan2(-(way[1][0] - way[0][0]), -(way[1][1] - way[0][1])), m = place(g, id, [way[0][0], way[0][2], way[0][1]], yaw, 0, d || X.design(X.QUICK.picks[0].code), 70), p = g.pl.get(id);
  const b = { way: way.slice(), k: 1, tgt: [...g.pl.keys()].find(k => k !== id), names: [], trick: [0, 0] }; m.age = 5; m.fuel = 60;
  for (let n = 0; n < 1400 && !m.gone; n++) { const i = X.blankInput(); X.Brain.fly(g, p, m, b, i, X.DT); g.stepMissile(m, i, X.DT); g.t += X.DT; if (b.names[0] === 'missed') return { missed: 1, m }; if (b.k >= way.length) return { done: 1, m }; }
  return { m };
}
const laneWay = l => l.p.map(q => q.length > 2 ? q : [q[0], q[1], X.floor(q[0], q[1]) + 7]);
// A quiet game: humans that do nothing unless told to. It starts in the first flight phase, or (opts.pre) before
// it, in the round's own build phase
function quiet(n, opts) {
  const g = new X.Game(Array.from({ length: n }, (_, i) => ({ id: 'p' + i })), opts); if (!(opts && opts.pre)) g.start();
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
  const m = X.launch('a', 0, d, opts && opts.ab); Object.assign(m, { x: 0, y: 100, z: 0, age: 9 }); X.setPose(m, 0, 0, 0, (opts && opts.v) || 60);
  if (opts && opts.last) { m.stage = d.stages.length - 1; m.fuel = d.stages[m.stage].burn; }
  const i = Object.assign(X.blankInput(), { steer: 1, thrust: 1, fy: aim[0], fp: aim[1] }, opts && opts.i);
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
assert.deepEqual(LM.MAP_MODES.missile, ['mmbay','mmice','mmport']);
{ const d = LM.MAPS.mmbay(); assert.ok(d.spawns.length === 8 && d.theme && d.bounds && LM.MAP_TITLES.mmbay === 'Gannet Bay'); }

if(want('terrain')){
  // every event the page draws is one the host sends
  { const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '../src/missile/client.js'), 'utf8').replace(/\r/g, ''), from = src.indexOf('function play(c, now)'), body = src.slice(from, src.indexOf('\n  }\n', from));
    const used = [...body.matchAll(/\bk === '(\w+)'/g)].map(m => m[1]); assert.ok(used.includes('fell') && used.length > 15, used.length + ' events'); for (const k of used) assert.ok(X.KINDS.includes(k), 'event ' + k + ' is sent'); }
  const signatures=new Set();
  for(const course of LM.MAP_MODES.missile){
    X.course(course);
    signatures.add(X.ground(123,-26).toFixed(2));
    for(let slot=0;slot<8;slot++){
      const [x,y,z]=X.bunkerAt(slot);
      assert(Math.max(Math.abs(x),Math.abs(z))<X.LIMIT-35);
      assert(Math.abs(X.ground(x,z)-y)<.001);
      const m=X.launch('pilot',slot,X.design(X.DEFAULT_CODE),0);
      for(let i=0;i<60;i++){
        X.fly(m,{thrust:1,pow:1},X.DT);
        assert(m.y>X.floor(m.x,m.z)&&!X.blocked(m.x,m.y,m.z,.5),course+' pad '+slot);
      }
    }
  }
  assert.equal(signatures.size,3);
  for(const course of LM.MAP_MODES.missile){
    X.course(course); const S=X.land, kinds=S.tubes.filter(t=>t.kind!=='arch').length; assert.ok(kinds>=4,course+' has tunnels: '+kinds);
    // everything solid stands in the ground: the foot of each landmark is below the land at every corner, and both
    // ends of a bridge are in the rock
    for(const b of S.marks) for(const sx of [-1,1]) for(const sz of [-1,1]){ const c=Math.cos(b[6]),n=Math.sin(b[6]),x=sx*b[3],z=sz*b[5]; if(b.kind!=='wreck') assert.ok(b[1]-b[4]<=X.ground(b[0]+x*c+z*n,b[2]-x*n+z*c)+.6,course+' '+b.kind+' floats'); }
    for(const b of S.marks) assert.ok(b.kind==='wreck'||X.ground(b[0],b[2])>0,course+' '+b.kind+' stands on land');
    if(X.BRIDGE){ const b=X.BRIDGE,ux=Math.cos(b[6]),uz=-Math.sin(b[6]); for(const q of [-1,1]) assert.ok(X.ground(b[0]+ux*b[3]*q,b[2]+uz*b[3]*q)>b[1],course+' bridge end in the rock'); assert.ok(X.ground(b[0],b[2])<b[1]-18,'with room under it'); }
    // a tunnel has air all along it, rock above, and nothing shuts its mouths
    for(const t of S.tubes) for(let i=0;i<t.p.length-1;i++) for(let k=0;k<=1;k+=.1){ const q=t.p[i].map((v,a)=>v+(t.p[i+1][a]-v)*k); assert.ok(X.clear(q[0],q[1],q[2],2),course+' '+t.kind+' blocked at '+q.map(Math.round)); assert.ok(!X.blocked(q[0],q[1],q[2],2),'nothing stands in it'); if(t.kind!=='arch'&&i>0&&i<t.p.length-2) assert.ok(X.ground(q[0],q[2])>q[1]+t.r+2&&!X.clear(q[0],q[1]+t.r+1.5,q[2],0),'rock over it'); }
    for(const t of S.tubes) for(const e of [0,1]){ const a=e?t.p[t.p.length-1]:t.p[0],b=e?t.p[t.p.length-2]:t.p[1],l=hyp(a[0]-b[0],a[2]-b[2]); for(let d=0;d<(t.kind==='arch'?8:16);d+=2) assert.ok(X.clear(a[0]+(a[0]-b[0])/l*d,a[1],a[2]+(a[2]-b[2])/l*d,1.5),course+' '+t.kind+' mouth is open'); }
    // and every lane can be flown, both ways
    const q=quiet(2,{course,quick:1}); let n=0,ok=0;
    for(const l of X.LANES) if(!l.open) for(const w of [laneWay(l),laneWay(l).reverse()]){ n++; if(along(q.g,'p0',w).done) ok++; q.g.missiles.clear(); }
    assert.ok(ok>=n-1,course+': '+ok+' of '+n+' lanes flown'); console.log('  '+course+':',n/2,'lanes,',kinds,'tunnels,',S.tubes.length-kinds,'arches');
  }
  X.course('mmbay');
  console.log('terrain: clear takeoff from all 24 pads');
}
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
  assert.ok(fast.d > slow.d * 1.05, fast.d + ' vs ' + slow.d);
  near(run(D('good'), D('good').burn - .05).m.v, D('good').top, 14, 'gets near its top speed');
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
  const pad = d => { const m = X.launch('a', 0, d); m.y = 80; const i = Object.assign(X.blankInput(), { steer: 1, thrust: 1, fy: m.yaw, fp: .3 }); let e = 0;
    for (let k = 0; k < 240; k++) { X.fly(m, i, X.DT); if (k > 60) { const n = X.forward(m.yaw, m.pitch), a = X.forward(i.fy, i.fp); e = Math.max(e, Math.acos(Math.min(1, n[0] * a[0] + n[1] * a[1] + n[2] * a[2]))); } } return e; };
  const padGood = pad(D('good')), padOff = pad(D('offMotor'));
  assert.ok(padGood < .3, 'symmetric launch settles: ' + padGood.toFixed(2)); assert.ok(padOff > .4 && padOff > padGood * 3, 'a motor off the centre line throws it about: ' + padOff.toFixed(2));
  // the main motor burns only while thrust is held: a second of fuel a second at full power, less at less
  const f = solo(DEF, [0, 0], 1).m; near(f.fuel, DEF.burn - 1, .02, 'fuel');
  const coast = solo(DEF, [0, 0], 2, { i: { thrust: 0 } }).m, half = solo(DEF, [0, 0], 2, { i: { pow: .5 } }).m, fullP = solo(DEF, [0, 0], 2).m;
  assert.equal(coast.fuel, DEF.burn, 'coasting burns nothing'); assert.ok(!coast.burning && fullP.burning); near(half.fuel, DEF.burn - 1, .04, 'half power, half the fuel');
  assert.ok(coast.v < 60 && half.v > coast.v + 5 && fullP.v > half.v + 5, 'power sets the push: ' + [coast, half, fullP].map(m => m.v.toFixed(0)));
  near(solo(DEF, [0, 0], 1, { i: { pow: 0 } }).m.fuel, DEF.burn - X.FLY.idle, .02, 'never below idle');
  // coasting, the air still carries the path round towards the nose, by the square of the speed
  const bend = v => { const m = solo(DEF, [-Math.PI / 2, 0], .8, { v, i: { thrust: 0 } }).m; return wrapA(Math.atan2(-m.vx, -m.vz)); };
  assert.ok(bend(90) > .35 && bend(90) > bend(30) * 2, 'coasting turns: ' + bend(30).toFixed(2) + ' rad at 30 m/s, ' + bend(90).toFixed(2) + ' at 90');
  // snapping back to the camera turns the nose faster
  const nose = snap => wrapA(solo(DEF, [-2.6, 0], .6, { i: { snap } }).m.yaw); assert.ok(nose(1) > nose(0) * 1.4, 'snap ' + nose(1).toFixed(2) + ' against ' + nose(0).toFixed(2));
  const out = solo(DEF, [0, 0], DEF.burn + 1).m; assert.equal(out.fuel, 0); assert.ok(out.dead > .9, 'burnt out');
  // air brakes slow you down, and do nothing on a build without them
  const br = D(LIST.good.concat([B('brake', 0, 1, 1, 2), B('brake', 0, -1, 1, 3)]));
  const open = solo(br, [0, 0], 1.5, { i: { brake: 1 }, v: 90 }).m, shut = solo(br, [0, 0], 1.5, { v: 90 }).m;
  assert.ok(open.v < shut.v - 15, 'brakes ' + open.v.toFixed(0) + ' vs ' + shut.v.toFixed(0));
  near(solo(DEF, [0, 0], 1.5, { i: { brake: 1 }, v: 90 }).m.v, solo(DEF, [0, 0], 1.5, { v: 90 }).m.v, 1e-9, 'no brakes, no braking');
  // the booster stage drops off when its fuel is gone and the main motor takes over
  // (a booster is solid: it burns with nobody on the thrust, the main motor doesn't)
  const sq = quiet(2), sm = place(sq.g, 'p0', [0, 120, 0], 0, .2, D('staged'), 40); sm.stage = 0; sm.fuel = sm.d.stages[0].burn;
  sq.step(60); assert.equal(sm.stage, 0); const v0 = sm.v;
  sq.step(70); assert.equal(sm.stage, 1, 'dropped'); assert.equal(sq.ev('stage').length, 1); assert.equal(sq.ev('stage')[0][3], 'p0'); assert.equal(sm.fuel, sm.d.stages[1].burn, 'it waits for thrust'); sq.inp.get('p0').thrust = 1; sq.step(20);
  assert.ok(sm.fuel > 5 && sm.fuel < sm.d.stages[1].burn, 'the main motor burns on'); assert.ok(v0 > 40);
  // the whole thing in a game: launching, out of fuel, the ground, the water and the edge of the range
  const q = quiet(2); q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0;
  assert.equal(q.g.pl.get('p0').state, 'fly'); assert.equal(q.ev('launch').length, 1);
  q.inp.get('p0').launch = 1; q.step(); assert.equal(q.ev('launch').length, 1, 'one at a time'); q.inp.get('p0').launch = 0;
  const how = (at, yaw, pitch, d) => { const t = quiet(2); place(t.g, 'p0', at, yaw, pitch, d); t.step(1500); return t.ev('boom')[0][7]; };
  assert.equal(how([0, 130, 0], 0, -1.2), 'ground');
  assert.equal(how([-212, 30, 50], 0, -1.45), 'water', 'the lake');
  assert.equal(how([0, 50, 240], Math.PI, -.8), 'water', 'the sea');
  assert.equal(how([0, 200, 200], Math.PI, .2), 'range');
  const t = quiet(2); t.step(); place(t.g, 'p0', [0, 120, 0], 0, 0); t.step(30); assert.equal(t.g.pl.get('p0').state, 'fly');
  t.g.missiles.get('p0').fuel = 0; t.g.missiles.get('p0').dead = X.W.burnout + 1; t.step(); assert.equal(t.g.pl.get('p0').state, 'cool'); assert.equal(t.ev('boom')[0][7], 'fuel', 'burnt out');
  // the flight clock: nothing flies for ever
  const ck = quiet(2); place(ck.g, 'p0', [0, 140, 0], 0, 0).run = .02; ck.step(3); assert.equal(ck.ev('boom')[0][7], 'clock');
  // detonate where you are
  const d = quiet(2); place(d.g, 'p0', [0, 120, 0], 0, 0); d.inp.get('p0').det = 1; d.step(); assert.equal(d.ev('boom')[0][7], 'det');
  // the bridge over the canyon is solid
  const BR = X.BRIDGE; assert.ok(X.blocked(BR[0], BR[1], BR[2], 0) && !X.blocked(BR[0], BR[1] + 6, BR[2], 0));
  console.log('  flight: five seconds flies', fast.d.toFixed(0), 'm against', slow.d.toFixed(0), 'm; lopsided fins roll at', two.spin.toFixed(1), 'rad/s; an offset motor strays', padOff.toFixed(2), 'rad');
}

if (want('abilities')) {
  const mask = X.upMask, AB = X.ABIL, on = (key, o) => solo(DEF, [0, 0], o.t, { ab: key ? mask(key) : 0, v: o.v, i: Object.assign({ thrust: 0 }, o.i) }).m;
  // super boost: short, hard, needs no fuel, barely turns, and there are only so many
  const b0 = on('', { t: .8, v: 60, i: { boost: 1 } }), b1 = on('burst', { t: .8, v: 60, i: { boost: 1 } });
  assert.ok(b1.v > b0.v + 35 && b1.fuel === DEF.burn && b1.bc === AB.burst.uses - 1 && b1.boosting, 'super boost ' + b1.v.toFixed(0) + ' against ' + b0.v.toFixed(0)); assert.ok(!b0.boosting, 'not without it on board');
  const turn = boost => solo(DEF, [-Math.PI / 2, 0], .7, { ab: mask('burst'), i: { boost } }).m; assert.ok(Math.abs(turn(1).yaw) < Math.abs(turn(0).yaw) * .6, 'and it commits you to your line');
  assert.equal(on('burst', { t: 5, v: 60, i: { boost: 1 } }).bc, 0, 'used up');
  // slow motion: the missile's own time runs slower, the flight clock faster, and it runs out
  const s0 = on('', { t: 1, v: 80, i: { slow: 1 } }), s1 = on('slow', { t: 1, v: 80, i: { slow: 1 } });
  near(s1.z / s0.z, AB.slow.rate, .05, 'ground covered'); near(X.WAVE.run - s1.run, AB.slow.run, .02, 'costs the flight clock'); near(X.WAVE.run - s0.run, 1, .02, 'the clock without');
  assert.equal(on('slow', { t: AB.slow.secs + 1, v: 80, i: { slow: 1 } }).slowing, 0, 'then it is spent');
  // the drag chute: dumps speed
  const c0 = on('', { t: 1, v: 110, i: { brake: 1 } }), c1 = on('chute', { t: 1, v: 110, i: { brake: 1 } }); assert.ok(c1.v < c0.v * .6 && c1.chuting && c1.ch < AB.chute.secs, 'chute ' + c1.v.toFixed(0) + ' against ' + c0.v.toFixed(0));
  // the grapple: bites the bridge or a rock, swings round it at no loss of speed, and lets go
  { const R0 = stack(), m = X.launch('a', 0, DEF, mask('hook')), i = Object.assign(X.blankInput(), { hook: 1 });
    const at = [R0[0] - 45, R0[1], R0[2] + 14]; Object.assign(m, { x: at[0], y: at[1], z: at[2], age: 9 }); X.setPose(m, -Math.PI / 2, 0, 0, 70);
    X.fly(m, i, X.DT); assert.ok(m.hk, 'it bites'); const L0 = m.hl, y0 = Math.atan2(-m.vx, -m.vz); let worst = 0, slow = 70;
    for (let k = 0; k < 90 && m.hk; k++) { X.fly(m, i, X.DT); worst = Math.max(worst, hyp(m.x - (m.hk || [m.x])[0], m.hk ? m.y - m.hk[1] : 0, m.hk ? m.z - m.hk[2] : 0) - m.hl); slow = Math.min(slow, m.v); }
    assert.ok(worst < 1.5, 'the rope holds: ' + worst.toFixed(2)); assert.ok(m.hl < L0, 'and reels in'); assert.ok(slow > 45, 'the swing keeps its speed: ' + slow.toFixed(0));
    const turned = Math.abs(X.wrap(Math.atan2(-m.vx, -m.vz) - y0)); assert.ok(turned > .5, 'it swung round: ' + turned.toFixed(2)); const v = m.v; i.hook = 0; X.fly(m, i, X.DT); assert.ok(!m.hk && m.v > v && m.slung > .5, 'let go: flung on');
    assert.equal(m.hn, AB.hook.uses - 1); const far = X.launch('a', 0, DEF, mask('hook')); Object.assign(far, { x: 0, y: 145, z: 0 }); X.setPose(far, 0, 1, 0, 60); X.fly(far, Object.assign(X.blankInput(), { hook: 1 }), X.DT); assert.ok(!far.hk && far.hn === AB.hook.uses, 'nothing in reach costs nothing'); }
  // two ride at once: buying puts them on while there is room; buying one you own takes it off or puts it back, in flight too
  { const q = quiet(2, { pre: 1 }), P = q.g.pl.get('p0'), I = X.ITEM; P.cr = 999;
    for (const k of ['burst', 'hook', 'slow']) assert.equal(q.g.buy('p0', I[k].i), '', k); assert.equal(P.eq, mask('burst', 'hook'), 'the first two ride'); assert.ok(X.has(P.up, 'slow'), 'the third is owned');
    const c = P.cr; q.g.start(); assert.equal(q.g.buy('p0', I.slow.i), 'slots'); assert.equal(q.g.buy('p0', I.hook.i), ''); assert.equal(q.g.buy('p0', I.slow.i), ''); assert.equal(P.eq, mask('burst', 'slow')); assert.equal(P.cr, c, 'swapping is free');
    assert.equal(q.g.buy('p0', I.chute.i), 'closed', 'a new one waits for the build phase');
    q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0; const m = q.g.missiles.get('p0'); assert.equal(m.ab, P.eq, 'what rides on the missile');
    // the snapshot carries it all, and a new host flies on with it
    Object.assign(q.inp.get('p0'), { thrust: 1, pow: .6, slow: 1 }); q.step(30); const S = JSON.parse(JSON.stringify(X.pack(q.g))), g2 = new X.Game([{ id: 'p0' }, { id: 'p1' }], { from: S, designs: X.designs(q.g) }), n = g2.missiles.get('p0');
    assert.ok(g2.pl.get('p0').eq === P.eq && n && n.ab === m.ab && n.bc === m.bc && g2.len === q.g.len, 'carried over'); near(n.run, m.run, .1, 'flight clock'); near(n.sl, m.sl, .1, 'slow motion left'); g2.free();
    assert.equal(X.equip(mask('flak'), mask('burst')), 0, 'nothing you do not own'); assert.equal(X.count(X.equip(X.ALL_UP)), X.SLOTS); }
  // style: a hard turn held, exhaust over the ground, a rock face skimmed, a swing on the grapple
  { const q = quiet(2), P = q.g.pl.get('p0'), E = X.EARN, sum = w => q.ev('cr').filter(e => e[3] === 'p0' && X.AWARDS[e[5]] === w).reduce((n, e) => n + e[4], 0), m = place(q.g, 'p0', [0, 120, 0], 0, 0); m.age = 9;
    for (let i = 0; i < 60; i++) { m.g = E.gturnAt + 3; q.g.style(m, X.DT); } assert.equal(sum('gturn'), E.gturn, 'a hard turn');
    for (let i = 0; i < 600; i++) { m.g = E.gturnAt + 3; q.g.style(m, X.DT); } assert.equal(sum('gturn'), E.gturn * E.gturnMost, 'up to ' + E.gturnMost); m.g = 0;
    m.slung = E.slingAt + .1; q.g.style(m, X.DT); q.g.style(m, X.DT); assert.equal(sum('sling'), E.sling);
    const at = [30, 0, 125], gy = X.ground(at[0], at[2]); void gy; const spot = clearGround(P); Object.assign(m, { x: spot[0], y: X.floor(spot[0], spot[1]) + 9, z: spot[1], burning: 1 }); X.setPose(m, 0, .9, 0, 60); m.burning = 0;
    for (let i = 0; i < 60; i++) q.g.style(m, X.DT); assert.equal(sum('scorch'), 0, 'coasting scorches nothing'); m.burning = 1; for (let i = 0; i < 60; i++) q.g.style(m, X.DT); assert.ok(sum('scorch') >= E.scorch, 'exhaust over the ground');
    const R0 = stack(); Object.assign(m, { x: R0[0] - R0[3] - 3, y: R0[1], z: R0[2] }); X.setPose(m, 0, 0, 0, 60); m.burning = 0; for (let i = 0; i < 60; i++) q.g.style(m, X.DT); assert.ok(sum('skim') >= E.skim, 'a rock face skimmed');
    Object.assign(m, { x: 0, y: 140, z: 0, sks: 0 }); const c = sum('skim'); for (let i = 0; i < 120; i++) q.g.style(m, X.DT); assert.equal(sum('skim'), c, 'nothing in the open'); }
  function clearGround(P) { for (let x = -120; x < 120; x += 10) for (let z = -120; z < 80; z += 10) if (X.ground(x, z) > 3 && hyp(x - P.x, z - P.z) > 40 && Math.abs(X.ground(x, z) - X.ground(x, z + 12)) < 1) return [x, z]; return [0, 0]; }
  console.log('  abilities: super boost', b1.v.toFixed(0), 'm/s against', b0.v.toFixed(0), '· chute', c1.v.toFixed(0), 'against', c0.v.toFixed(0), '· slow, grapple, two slots, style');
}

if (want('fort')) {
  // the layout: courses of wall that interlock at the corners, two firing slits, a roof of slabs and the turret mount
  const plan = X.plan.slice(0, X.NB), side = n => plan.filter(b => b[5] === n);
  assert.equal(plan.length, 49); assert.equal(side(4).length, 4, 'four roof slabs'); assert.equal(side(5).length, 1, 'one mount');
  for (const s of [0, 1, 2, 3]) assert.ok(side(s).length >= 10, 'side ' + s);
  assert.equal(plan.filter(b => b[0] === 2).length, 4, 'two firing slits, a block either side of each');
  // no two blocks overlap, and every block rests on the pad or on another block
  const box = b => { const e = X.BK[b[0]], hx = b[4] ? e[2] : e[0], hz = b[4] ? e[0] : e[2]; return [b[1] - hx, b[1] + hx, b[2] - e[1], b[2] + e[1], b[3] - hz, b[3] + hz]; };
  const over = (a, b, i) => Math.min(a[i + 1], b[i + 1]) - Math.max(a[i], b[i]);
  // (everything that can be built on is in it as well)
  X.plan.forEach((a, i) => { const A = box(a); X.plan.forEach((b, j) => { if (j <= i) return; const B = box(b); assert.ok(over(A, B, 0) < .01 || over(A, B, 2) < .01 || over(A, B, 4) < .01, 'blocks ' + i + ' and ' + j + ' overlap'); });
    assert.ok(A[2] < .01 || X.plan.some(b => { const B = box(b); return Math.abs(B[3] - A[2]) < .01 && over(A, B, 0) > .2 && over(A, B, 4) > .2; }), 'block ' + i + ' floats'); });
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
  const N = X.plan.length; assert.equal(base.length, N * 2); assert.deepEqual(base, X.baseBlocks(X.plans([[0, 2], [4, 0]]))); assert.deepEqual(plans, [[0, 2], [4, 0]]);
  assert.equal(X.bmat(base[0][1]), 2); assert.equal(X.bslot(base[0][1]), 0); assert.equal(X.bmat(base[N + 11][1]), 0); assert.equal(X.bslot(base[N + 11][1]), 4);
  assert.ok(X.bhp(base[0][1]) > X.bhp(base[N + 11][1]) * 2, 'steel-faced walls are tougher'); assert.equal(X.mountId(plans, 4), N + 48); assert.equal(X.bkind(base[N + 48][1]), X.MOUNT_KIND);
  // the wire: what goes in comes out, and still bunkers send only the mask
  const k = [120, X.bst(1, 1, 5) | 3, -12.34, 3.5, 7.21, .5, -.5, .5, -.5], [o] = X.unpackBlocks(X.packBlocks([k]));
  assert.deepEqual(o.slice(0, 2), k.slice(0, 2)); k.slice(2, 5).forEach((v, i) => near(o[i + 2], v, .0101, 'position'));
  const mb = X.packFort(base, base); assert.ok(mb.length < 50, 'still bunkers are ' + mb.length + ' characters'); assert.equal(X.unpackFort(base, mb).length, base.length);
  const moved = base.map(b => b.slice()); moved[3][3] += 1; moved.splice(10, 1); moved.push([base.length, X.bst(0, 0, 4) | 2, 0, 1, 0, 0, 0, 0, 1]);
  const back = X.unpackFort(base, X.packFort(base, moved)); assert.equal(back.length, base.length); near(back.find(b => b[0] === 3)[3], base[3][3] + 1, .01, 'moved');
  assert.ok(!back.some(b => b[0] === 10), 'gone'); assert.ok(back.some(b => b[0] === base.length), 'a new half');
  for (const bad of [null, 5, '!!', '|', '|AAAA']) assert.ok(Array.isArray(X.unpackFort(base, bad))); assert.equal(X.unpackFort(base, null).length, 98, 'with nothing heard yet, the bunkers as they start');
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
    const [y0, p0] = aimAt(from, at), m = place(s.g, 'p0', from, y0, p0, d, o.v || 70);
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
  const emp = strike(swap('emp'), { before: (s, P) => { s.g.give(P, 'flak'); } });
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
  // an upgrade on a block that falls stops working: only the radar needs the roof
  { const s = quiet(2), P = s.g.pl.get('p1'), F = s.g.fort; s.g.give(P, 'auto', 'radar');
    for (const b of [...F.blocks.values()]) if (b.slot === P.slot && X.sideOf(b.id) === 4) F.drop(b);
    F.wake(X.coreAt(P.slot).p, 9); s.step(120);
    assert.equal(P.mount, 0, 'the mount fell'); assert.ok(s.g.ok(P,'auto'),'autocannon stays online');
    assert.ok(!(P.dn & X.ITEM.auto.bit) && P.dn & X.ITEM.radar.bit, 'and the radar with it');
    const f = X.frame(P.slot), from = [30, 45, 60, 80].map(up => X.toWorld(f, 0, up, -120)).find(a => X.sight(...a, P.x, P.y + 5, P.z)), [y, pi] = aimAt(from, [P.x, P.y + 3, P.z]); place(s.g, 'p0', from, y, pi, DEF, 50).fuel = 30;
    s.step(120); assert.ok(s.ev('fire').length>0,'independent gun fires with no ceiling');
    const q = quiet(2), Q = q.g.pl.get('p1'); q.g.give(Q, 'auto', 'radar'); place(q.g, 'p0', from, y, pi, DEF, 50).fuel = 30; q.step(120); assert.ok(q.ev('fire').length > 0, 'one on its mount fires'); }
  // enough hits and the bunker is gone: out, the last one standing wins
  const kk = quiet(3), KB = kk.g.pl.get('p2');
  KB.hp = 5; kk.g.hurtBunker(KB, 10, 'p1');
  assert.ok(KB.out && kk.g.pl.get('p1').kills === 1 && kk.ev('down')[0][3] === 'p2' && kk.ev('down')[0][4] === 'p1');
  assert.ok(!kk.g.result, 'two left'); kk.step();
  kk.g.pl.get('p0').hp = 1; kk.g.hurtBunker(kk.g.pl.get('p0'), 50, 'p1'); kk.step();
  assert.deepEqual(kk.g.result, { winner: 'p1' }); assert.deepEqual(kk.g.standing(), ['p1', 'p0', 'p2']);
  // while the target flies its own missile its core takes a quarter more
  { const e = quiet(2), P = e.g.pl.get('p1'); place(e.g, 'p1', [0, 140, 0], 0, 0); e.g.hurtBunker(P, 20, 'p0'); near(e.g.hm - P.hp, 20 * X.W.exposed, 1e-9, 'exposed'); }
  // after the last wave: the most core left wins, then the most damage dealt
  const c = quiet(3, { waves: 1, len: 10 }), [c0, c1, c2] = [...c.g.pl.values()]; c0.hp = c1.hp = 60; c1.dealt = 30; c0.dealt = 10; c2.hp = 50; c2.dealt = 90;
  c.step(60 * 10 + 30); assert.deepEqual(c.g.result, { winner: 'p1' }); assert.deepEqual(c.g.standing(), ['p1', 'p0', 'p2']);
  // leaving destroys your bunker and your missile
  const l = quiet(3); place(l.g, 'p0', [0, 120, 0], 0, 0); l.g.leave('p0'); assert.ok(l.g.pl.get('p0').out && !l.g.missiles.size);
  console.log('  hits: HE', he.wall, 'blocks and', he.core.toFixed(0), 'core (', slit.core.toFixed(0), 'through the slit) · shaped', dr.gone.length, 'blocks and', dr.core.toFixed(0), 'core · cluster', hurt.length, 'spots over', spread.toFixed(0), 'm · EMP', emp.wall,
    'blocks · slow', slow.wall, 'fast', fast.wall, '· heavy hull', heavy.most.toFixed(1), 'm light', light.most.toFixed(1), 'm · beside the core', bare.core.toFixed(0));
}

if (want('defence')) {
  // An incoming missile flying straight at a bunker from 260 m away
  function raid(def, d, input, ups) {
    const q = quiet(2), Dk = q.g.pl.get('p1'); q.g.give(Dk, def, ...(ups || (def === 'flak' ? [] : ['radar'])));
    const T = [Dk.x, Dk.y + 3, Dk.z];
    // the first direction with a clear run in, inside the range
    let from = null;
    for (let k = 0; k < 72 && !from; k++) { const a = k * Math.PI / 36, f = [T[0] + Math.cos(a) * 260, T[1] + 30, T[2] + Math.sin(a) * 260]; if (Math.abs(f[0]) < 440 && Math.abs(f[2]) < 440 && X.sight(...f, ...T)) from = f; }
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
  const q = quiet(2), Dq = q.g.pl.get('p1'); place(q.g, 'p0', [-30, 60, -80], 0, 0).fuel = 99;
  assert.equal(q.g.spot(Dq, 400), null, 'the massif is in the way');
  // heat-seekers kill a fragile missile that has no flares...
  const s = raid('seeker', dart); assert.equal(s.how, 'shot'); assert.ok(s.q.ev('seeker').length >= 1);
  // ...and flares pull them off
  const fl = raid('seeker', D(LIST.light.concat([B('flare', 0, 1, 1, 2), B('flare', 0, -1, 1, 3)])), (q, Dk, m) => { const i = q.inp.get('p0'); i.flare = q.g.seekers.some(z => z.tgt === m.id && !z.flare && hyp(z.x - m.x, z.y - m.y, z.z - m.z) < 50) ? 1 : 0; });
  assert.equal(fl.how, 'bunker', 'flares save it'); assert.ok(fl.q.ev('flare').length >= 1 && fl.q.ev('pop').length >= 1);
  // lag compensation: a shell fired by someone who sees the world 0.2 s late is judged against where they saw the
  // missile, not where it is now; the same shot with no lag misses behind it
  const lagShot = lag => {
    const lc = quiet(2), L = lc.g.pl.get('p1'); lc.g.give(L, 'flak'); L.lag = lag;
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
  const hs = H.newState('missile'), ros = new Map(); Object.assign(hs.cfg.missile, { quick: 0, waves: X.WAVE.count, len: X.WAVE.fly }, cfg || {});   // the workshop style unless a test asks for quick play
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: M.pack(X.blankInput(), [0, 0, 0], 0), md: '' });
  H.tick(hs, ros, .05); for (let i = 0; i < bots; i++) H.addBot(hs); H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(g.hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; } };
  return g;
}
const input = (o, counts) => { const i = Object.assign(X.blankInput(), o); return [...M.pack(i, counts || [0, 0, 0], 0), o.seq || 1]; };
// A purchase from a page: the action the shop sends, ['buy', item, round]
function buy(g, id, key, round, kind) { const r = g.ros.get(id), a = r.a, n = a.n + 1; r.a = { s: a.s, n, l: a.l.concat([[n, kind || 'buy', typeof key === 'number' ? key : X.ITEM[key] ? X.ITEM[key].i : key, round === undefined ? g.hs.rd : round]]).slice(-8) }; }

// quick play: three ready-made missiles, the same kit for everyone, nothing to buy and a quick reload
if (want('quick')) {
  const Q = X.QUICK; assert.equal(H.newState('missile').cfg.missile.quick, 1, 'the default style');
  for (const p of Q.picks) { const d = X.design(p.code); assert.ok(d, p.name + ' is a design that can fly'); }
  const g = game(2, 1, { quick: 1, waves: 3 }), { hs, ros } = g, m = hs._.missile.m, P0 = m.pl.get('p0');
  assert.equal(hs.rem, Q.ready); for (const p of m.pl.values()) { assert.equal(p.up, Q.up, 'the same kit'); assert.equal(p.eq, X.upMask('burst', 'slow'), 'boost and slow motion on board'); }
  buy(g, 'p0', 'seeker'); g.step(); assert.equal(P0.up, Q.up, 'the shop is shut');
  for (const id of ['p0', 'p1']) ros.get(id).bi = input({ ready: 1 }); ros.get('p0').md = Q.picks[1].code; ros.get('p1').md = X.encode(LIST.heavy); g.step(); g.step(); assert.equal(hs.ph, 'play', 'everyone ready');
  for (const id of ['p0', 'p1']) ros.get(id).bi = input({}, [1, 0, 0]); g.step(); g.step();
  assert.equal(m.missiles.get('p0').d.code, Q.picks[1].code); assert.equal(m.missiles.get('p1').d.code, Q.picks[0].code, 'a home-made design flies as the first pick');
  const cr = P0.cr; m.award('p0', 50, 'kill'); assert.equal(P0.cr, cr, 'no credits');
  for (let i = 0; i < 160 && m.missiles.has('p0'); i++) { ros.get('p0').bi = input({ steer: 1, fy: 0, fp: .6, thrust: 1, seq: 9 + i }, [1, 0, 0]); g.step(); if (m.missiles.has('p0')) { const q = m.missiles.get('p0'); assert.equal(q.fuel, q.d.stages[q.stage].burn, 'endless fuel'); } }
  if (m.missiles.has('p0')) m.explode(m.missiles.get('p0'), 'det'); assert.ok(P0.cool <= Q.rearm); g.until(() => P0.state === 'ready', 3); assert.equal(P0.state, 'ready', 'reloaded');
  m.left = 0; for (const x of [...m.missiles.values()]) m.explode(x, 'det'); g.step(); assert.equal(m.phase, 'build'); const t = g.until(() => m.phase === 'fly', 20); assert.ok(t > 0 && t <= Q.build + .2, 'a short breather: ' + t);
  m.free();
  const r = game(0, 4, { quick: 1, waves: 3 }); const took = r.until(() => r.hs.ph === 'end' || r.hs.rd > 1, 400); assert.ok(took > 20, 'a bot round ends'); console.log('  quick: a bot round took', Math.round(took), 's');
}

if (want('yard')) {
  // between flights: pieces for points and one upgrade of three, asked for with actions the host checks
  const g = game(2, 2, { quick: 1, waves: 3 }), { hs } = g, m = hs._.missile.m, P = m.pl.get('p0'), Q = X.QUICK, site = k => X.SITES.findIndex(s => s.key === k);
  for (const p of m.pl.values()) if (p.bot) p.brain = { wait: 1e9, def: 2, way: [], k: 0 };
  const ask = (kind, i, rd) => { buy(g, 'p0', i, rd, kind); g.step(); };
  g.step(); assert.equal(P.pts, Q.points[0]); assert.equal(P.of.length, 3); assert.equal(new Set(P.of).size, 3); assert.ok(P.of.some(i => i === X.PK.split || i === X.PK.cloak), 'split or cloak is always on offer at first');
  const blocks = () => [...m.fort.blocks.keys()].filter(id => X.bslot(m.fort.blocks.get(id).st) === P.slot).length;
  assert.equal(blocks(), X.NB); ask('site', site('f0')); assert.equal(blocks(), X.NB + 6, 'a wall'); assert.equal(P.pts, Q.points[0] - 1); assert.equal(P.walls, 1);
  ask('site', site('f0')); assert.equal(P.pts, Q.points[0] - 1, 'nothing to do there'); ask('site', 99); ask('site', -1); ask('site', site('b0'), 9); ask('site', site('h0')); assert.equal(P.pts, Q.points[0] - 1, 'nonsense, another round and a whole wall cost nothing');
  for (const k of ['t11', 'p0', 'd0']) ask('site', site(k)); assert.ok(P.decoy && P.decoy.side === -1); ask('site', site('d1')); assert.equal(P.decoy.side, -1, 'one decoy'); assert.equal(P.pts, Q.points[0] - 4);
  // it stands, settles and sleeps exactly where it was put, so it costs nothing on the wire
  for (let i = 0; i < 90; i++) g.step(); assert.ok([...m.fort.blocks.values()].every(b => b.body.isSleeping()), 'everything asleep'); assert.equal(m.fort.missing(P.slot).length, 0); assert.equal(H.pub(hs).mm.r, hs.rd); assert.ok(H.pub(hs).mb.length < 220 && !H.pub(hs).mv, 'hardly anything to send: ' + H.pub(hs).mb.length);
  ask('site', site('b0')); ask('site', site('b1')); ask('site', site('l0')); assert.equal(P.pts, 0); assert.ok(!(P.sites >> site('l0') & 1), 'no points left');
  // upgrades
  const first = P.of[2]; ask('pick', 5); assert.equal(P.of.length, 3); ask('pick', 2); assert.equal(P.pk[first], 1); assert.equal(P.of.length, 0); ask('pick', 0); assert.equal(P.pk.reduce((a, b) => a + b), 1, 'one each time');
  // a flight: no building. Whoever did not choose gets one anyway
  hs.rem = 0; g.step(); g.step(); assert.equal(hs.ph, 'play'); P.pts = 3; ask('site', site('l0')); assert.equal(P.pts, 3, 'closed in a flight phase'); assert.equal(m.pl.get('p1').pk.reduce((a, b) => a + b), 1);
  // what is shot away can be put back for one point
  const F = m.fort, at = F.slots.indexOf(P.slot) * X.plan.length; for (const j of X.SITES[site('f0')].blocks.slice(0, 3).concat(X.SITES[site('h1')].blocks.slice(0, 5))) F.drop(F.blocks.get(at + j)); for (let i = 0; i < 40; i++) g.step();
  assert.ok(P.walls < 1); m.left = 0; g.until(() => m.phase === 'build', 20); assert.equal(P.pts, 3 + Q.points[1]); assert.equal(P.of.length, 3, 'another three');
  for (const k of ['f0', 'h1']) { ask('site', site(k)); assert.equal(F.gone(P.slot, site(k)).length, 0, k + ' put back'); } assert.equal(P.pts, 1 + Q.points[1]);
  // the perks do what they say
  const lv = (k, n) => { P.pk[X.PK[k]] = 0; for (let i = 0; i < n; i++) m.grant(P, X.PK[k]); };
  for (const k of X.PERKS) { for (let l = 1; l <= k.max; l++) assert.ok(k.info(l).length > 10); lv(k.key, 9); assert.equal(P.pk[k.i], k.max); }
  assert.ok(X.has(P.up, 'auto') && X.has(P.up, 'seeker') && X.has(P.up, 'repair') && X.has(P.up, 'jammer') && P.mat === 2); assert.ok(X.has(P.eq, 'split') && X.has(P.eq, 'cloak') && X.has(P.eq, 'hook') && X.has(P.eq, 'burst'), 'every ability on board'); assert.equal(X.offer(P.pk).length, 0, 'nothing more to offer');
  // a change of host keeps all of it
  const wire = JSON.parse(JSON.stringify(H.pub(hs))); g.hs = H.fix(wire); g.hs._.missile = null; g.step(); const P2 = g.hs._.missile.m.pl.get('p0'); assert.notEqual(P2, P); assert.deepEqual([P2.pk, P2.of, P2.pts, P2.sites, P2.mat, P2.eq], [P.pk, P.of, P.pts, P.sites, P.mat, P.eq]); assert.equal(g.hs._.missile.m.fort.missing(P.slot).length, m.fort.missing(P.slot).length, 'and the pieces');
  console.log('  yard: pieces, patching, points and upgrades;', X.SITES.length, 'places,', X.PERKS.length, 'upgrades');
}

if (want('split')) {
  const mk = () => { const q = quiet(3, { quick: 1, waves: 3 }), P = q.g.pl.get('p0'); for (const k of ['split', 'cloak']) q.g.grant(P, X.PK[k]); return Object.assign(q, { P, T: q.g.pl.get('p1') }); };
  const press = (q, k) => { const i = q.inp.get('p0'); i[k] = 1; q.step(); i[k] = 0; };
  // from high over the bay, at p1's bunker
  const fly = (q, d) => { const f = X.frame(q.T.slot), from = X.toWorld(f, 0, 70, -(d || 170)), [y, p] = aimAt(from, X.toWorld(f, 0, 3, 0)), m = place(q.g, 'p0', from, y, p, X.design(X.QUICK.picks[0].code), 70); m.ab = q.P.eq; m.age = 2; return m; };
  { // it becomes three, and they fly with it and then go for the bunker ahead
    const q = mk(), m = fly(q); press(q, 'split'); assert.equal(q.g.kids.length, X.ABIL.split.more); assert.equal(m.su, 0); assert.ok(m.half, 'a lighter warhead'); assert.equal(q.ev('split').length, 1); press(q, 'split'); assert.equal(q.g.kids.length, 2, 'once a flight');
    q.step(40); const spread = q.g.kids.map(k => hyp(k.x - m.x, k.y - m.y, k.z - m.z)); assert.ok(spread.every(d => d > 2 && d < 45), 'beside it: ' + spread.map(d => d.toFixed(0)));
    const gone = q.g.fort.missing(q.T.slot).length; q.g.explode(m, 'det'); assert.equal(q.g.kids.length, 2, 'the others fly on'); q.step(8 * 60); assert.equal(q.g.kids.length, 0);
    const hits = q.ev('pip').filter(e => e[7] === 'bunker'); assert.ok(hits.length >= 1 && hits.every(e => e[3] === 'p0'), 'they find the bunker by themselves: ' + q.ev('pip').map(e => e[7])); assert.ok(q.g.fort.missing(q.T.slot).length > gone || q.T.hp < q.g.hm, 'and hurt it'); assert.equal(q.P.state === 'fly', false); q.g.free(); }
  { // each level adds one; the guns have more to shoot at, and can bring each one down
    const q = mk(); q.g.grant(q.P, X.PK.split); q.g.grant(q.P, X.PK.split); const m = fly(q); press(q, 'split'); assert.equal(q.g.kids.length, 4); assert.equal(q.g.air().length, 5);
    const k = q.g.kids[0]; assert.equal(q.g.find(k.id), k); assert.equal(X.ownerOf(k), 'p0'); q.g.hurtMissile(k, 99, 'p2', 'flak'); assert.equal(q.g.kids.length, 3, 'shot down'); assert.equal(q.g.pl.get('p2').downs, 1); assert.equal(q.P.state, 'fly', 'its pilot flies on'); q.g.explode(m, 'det'); q.g.free(); }
  { // out of sight: radar, guns and interceptors lose it, a shell on its line still hits
    const q = mk(), T = q.T, m = fly(q, 90); m.y = T.y + 30; q.g.give(T, 'auto', 'seeker', 'radar'); const o = X.devAt(T.slot, 'radar'); assert.ok(X.radarSees(o, m), 'seen');
    q.g.seekers.push({ n: 900, own: 'p1', slot: T.slot, x: m.x, y: m.y - 30, z: m.z, yaw: 0, pitch: 1, v: 40, life: 4, tgt: 'p0' }); press(q, 'cloak'); assert.ok(m.cl > 2 && m.cu === 0); assert.ok(!X.radarSees(o, m), 'off the radar'); assert.equal(q.ev('veil').length, 1);
    q.g.events.length = 0; q.step(30); assert.equal(q.ev('fire').filter(e => e[4] === 'p1').length, 0, 'the autocannon holds its fire'); assert.equal(q.g.spot(T, 300, o, 300) || null, null);
    const s = JSON.parse(JSON.stringify(X.pack(q.g))), u = X.unpackMissile(s.m[0], m.d); near(u.cl, m.cl, .06, 'on the wire'); assert.equal(u.cu, 0); m.cl = .01; q.step(2); assert.equal(m.cl, 0); assert.ok(X.radarSees(o, m), 'and back'); q.g.free(); }
  { // what it split into comes along to a new host
    const q = mk(), m = fly(q); press(q, 'split'); q.step(10); const s = JSON.parse(JSON.stringify(X.pack(q.g))), g2 = new X.Game([{ id: 'p0' }, { id: 'p1' }, { id: 'p2' }], { quick: 1, from: s, designs: X.designs(q.g) });
    assert.equal(g2.kids.length, 2); for (const k of q.g.kids) { const o = g2.kids.find(b => b.n === k.n); assert.ok(o && o.own === 'p0' && hyp(o.x - k.x, o.y - k.y, o.z - k.z) < .2); } for (let i = 0; i < 300; i++) g2.step(() => X.blankInput()); assert.ok(g2.kids.every(k => [k.x, k.y, k.z, k.v].every(Number.isFinite))); void m; q.g.free(); g2.free(); }
  { // the flak cannon fires from one barrel, then the other
    const q = mk(), i = q.inp.get('p1'); Object.assign(i, { fire: 1, ay: 0, ap: .4 }); q.step(90); const f = q.ev('fire').filter(e => e[4] === 'p1'), side = f.map(e => e[5] >> 1 & 1); assert.ok(side.length >= 5 && side.every((b, k) => !k || b !== side[k - 1]), 'left, right, left: ' + side); assert.ok(hyp(f[0][6] - f[1][6], f[0][8] - f[1][8]) > .5, 'from different places'); q.g.free(); }
  console.log('  split: into three and up to five that find the bunker alone; cloak: nothing sees it; barrels take turns');
}

if (want('mode')) {
  { // build phase: the design comes from md and upgrades from the shop; everyone ready skips the clock
    const g = game(2, 1), { hs, ros } = g; assert.equal(hs.ph, 'pre'); assert.equal(hs.rem, X.BUILD[0]);
    const code = X.encode(LIST.heavy); ros.get('p0').bi = input({ ready: 1 }); ros.get('p0').md = code; g.step(); buy(g, 'p0', 'flak'); g.step();
    const P0 = hs._.missile.m.pl.get('p0'); assert.equal(P0.design.code, code); assert.equal(P0.up, X.upMask('flak'), 'bought in the build phase');
    assert.equal(hs.ph, 'pre', 'one of two is ready');
    ros.get('p1').bi = input({ ready: 1 }); g.step(); g.step(); assert.equal(hs.ph, 'play', 'all ready');
    assert.equal(P0.up, X.upMask('flak'), 'upgrades stay once the round starts');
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
    const fresh=M.blankFeed();
    M.feed(fresh,input({launch:1},[1,0,0,0]));
    assert(M.read(fresh).launch && !M.read(fresh).launch,'first packet launches once');
    const q = M.blankFeed(); M.feed(q, input({})); M.feed(q, input({}, [1, 0, 0])); M.feed(q, input({}, [1, 0, 0]));
    assert.deepEqual(q.pend, [1, 0, 0, 0, 0, 0]); assert.equal(M.read(q).launch, 1); assert.equal(M.read(q).launch, 0);
    const was = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0, 0], [0, 0, Infinity, 0, 0, 0, 0], {}]) M.feed(q, bad); assert.equal(JSON.stringify(q), was);
    M.feed(q, [0, 99999, -9999, 0, 99999, 99999, 999999]); const r = M.read(q);
    assert.ok(Math.abs(r.fy) <= Math.PI && r.fp === -1.57 && Math.abs(r.ay) <= Math.PI && r.ap <= 1.6);
    // held buttons, the engine's power, and steer with the aim; a tap of super boost counts like a launch
    M.feed(q, input({ thrust: 1, pow: .4, hook: 1, slow: 1, snap: 1, brake: 1, steer: 1, fy: -1.2, fp: .4 }, [1, 0, 0, 1])); const h = M.read(q);
    assert.ok(h.thrust && h.hook && h.slow && h.snap && h.brake && h.steer); near(h.pow, .4, .006, 'power'); assert.equal(h.boost, 1); assert.equal(M.read(q).boost, 0); near(h.fy, -1.2, 1e-3, 'aim yaw'); near(h.fp, .4, 1e-3, 'aim pitch');
  }
  { // a guest launches with a tap, steers, and their page going quiet lets go of the stick
    const g = game(2, 0, { rounds: 1 }), { hs, ros } = g; g.until(() => hs.ph === 'play', X.BUILD[0] + 1);
    ros.get('p1').bi = input({}, [1, 0, 0]); g.step();
    const m = hs._.missile.m.missiles.get('p1'); assert.ok(m, 'launched');
    const y = m.yaw; ros.get('p1').bi = input({ steer: 1, fy: y - 1, fp: .6 }, [1, 0, 0]); g.step(); g.step(); assert.ok(m.yaw < y, 'turns towards the aim');
    ros.get('p1').bi = null; g.step(); g.step(); const w = m.w.map(Math.abs); g.step(); g.step(); assert.ok(m.w[1] === 0 || Math.abs(m.w[1]) < w[1], 'quiet page: it stops turning');
    const out = H.pub(hs); assert.ok(out.mm.m.some(a => a[0] === 'p1')); assert.ok(out.mm.e.some(e => M.KINDS[e[1]] === 'launch')); assert.ok(!('_' in out));
    assert.ok(out.rem > X.WAVE.fly - 5 && out.rem <= X.WAVE.fly, 'the clock is the flight phase’s ' + out.rem);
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
  assert.notEqual(m, old); near(m.left, old.left, .2, 'clock'); assert.ok(m.wave === old.wave && m.phase === old.phase && m.waves === old.waves && m.lead === old.lead, 'the same wave and phase');
  for (const p of old.pl.values()) { const q = m.pl.get(p.id); assert.ok(q && q.hp === Math.ceil(p.hp) && q.out === p.out && q.slot === p.slot && q.up === p.up && q.cr === p.cr && !!q.decoy === !!p.decoy && q.state === p.state && q.ins === Math.round(p.ins), p.id); near(q.dealt, p.dealt, 1, 'dealt'); }
  for (const a of old.missiles.values()) { const b = m.missiles.get(a.id); if (!b) continue; assert.ok(hyp(a.x - b.x, a.y - b.y, a.z - b.z) < 6, 'missile ' + a.id); assert.equal(b.d.code, a.d.code); assert.equal(b.stage, a.stage); near(b.v, a.v, 3, 'speed'); }
  assert.ok([...old.missiles.keys()].some(id => m.missiles.has(id)), 'missiles keep flying');
  for (let i = 0; i < 200; i++) g.step();
  assert.ok(['play', 'end'].includes(g.hs.ph));
  console.log('  host: carried on with', m.missiles.size, 'missiles in the air');
}

if (want('shop')) {
  const I = X.ITEM, keys = X.SHOP.map(it => it.key), price = k => I[k].price;
  // the price list: every upgrade the plan named, a price, what it does and what it needs
  assert.deepEqual(keys.slice().sort(), ['auto', 'burst', 'chute', 'cloak', 'decoy', 'flak', 'hook', 'jammer', 'radar', 'reinforced', 'repair', 'seeker', 'slow', 'split', 'steel']);
  for (const it of X.SHOP) { assert.ok(it.price > 0 && it.price <= X.ECON.start && it.info.length > 20 && it.name, it.key); assert.ok(it.needs.every(k => keys.includes(k) && I[k].i !== it.i), it.key + ' needs'); }
  assert.deepEqual(I.seeker.needs, ['radar']); assert.deepEqual(I.steel.needs, ['reinforced']);
  const total = X.SHOP.reduce((n, it) => n + it.price, 0);
  assert.ok(total > X.ECON.start + X.EARN.most * 4, 'nobody can buy everything in the first few waves: ' + total);
  // why not: owned, a missing requirement, too few credits, nonsense
  assert.equal(X.canBuy(0, 999, I.seeker.i), 'needs'); assert.equal(X.canBuy(X.upMask('radar'), 999, I.seeker.i), '');
  assert.equal(X.canBuy(0, 999, I.steel.i), 'needs'); assert.equal(X.canBuy(X.upMask('flak'), 999, I.flak.i), 'owned');
  assert.equal(X.canBuy(0, price('flak') - 1, I.flak.i), 'credits'); assert.equal(X.canBuy(0, price('flak'), I.flak.i), '');
  for (const bad of [-1, 99, 1.5, '0', null, undefined, NaN]) assert.equal(X.canBuy(0, 1e9, bad), 'unknown', String(bad));
  assert.equal(X.canBuy(0, NaN, 0), 'credits');
  { // the host's own check: only the buyer's credits, only what it may have, only in a build phase
    const q = quiet(3, { pre: 1 }), P = q.g.pl.get('p0'); assert.ok(P.up === 0 && P.cr === X.ECON.start && P.mat === 0 && !P.decoy, 'a bare base and the starting credits');
    assert.equal(q.g.buy('p0', I.seeker.i), 'needs'); assert.equal(q.g.buy('p0', 1.5), 'unknown'); assert.equal(q.g.buy('nobody', 0), 'unknown');
    assert.equal(q.g.buy('p0', I.flak.i), ''); assert.equal(P.cr, X.ECON.start - price('flak')); assert.ok(X.has(P.up, 'flak') && q.ev('buy').length === 1);
    assert.equal(q.g.buy('p0', I.flak.i), 'owned'); assert.equal(q.g.buy('p0', I.radar.i), '');
    assert.equal(q.g.buy('p0', I.auto.i), 'credits', 'out of credits'); assert.equal(P.cr, X.ECON.start - price('flak') - price('radar'));
    q.g.start(); const F = q.g.pl.get('p1'); F.cr = 999; place(q.g, 'p1', [0, 140, 0], 0, 0); assert.equal(q.g.buy('p1', I.radar.i), 'closed', 'not in a flight phase'); assert.equal(F.up, 0);
    q.g.landed(); assert.equal(q.g.phase, 'build'); assert.equal(q.g.buy('p1', I.radar.i), '', 'open in the build phase');
    q.g.knock(q.g.pl.get('p2'), '', 'test'); q.g.pl.get('p2').cr = 999; assert.equal(q.g.buy('p2', I.radar.i), 'out');
  }
  { // through the network: the page's action, checked by the host and answered with an event; kept on the player
    const g = game(2, 0, { len: 60 }), { hs } = g, said = () => hs.ev.filter(e => e[1] === 'mbuy' && e[2] === 'p0').map(e => e[4]); g.step();
    for (const [k, r] of [['seeker'], [99], ['abc'], ['radar', 7], ['flak'], ['flak'], ['reinforced'], ['radar']]) { buy(g, 'p0', k, r); g.step(); }
    assert.deepEqual(said(), ['needs', 'unknown', 'unknown', 'late', '', 'owned', '', 'credits']);
    const W = hs._.missile.m, P = W.pl.get('p0');
    assert.equal(P.up, X.upMask('flak', 'reinforced')); assert.equal(P.cr, X.ECON.start - price('flak') - price('reinforced'));
    assert.deepEqual([hs.pl.p0.cr, hs.pl.p0.up, hs.pl.p0.bm], [P.cr, P.up, 1], 'mirrored on the player');
    const row = H.pub(hs).mm.p.find(a => a[0] === 'p0'); assert.ok(row[5] === P.up && row[17] === P.cr && row[15] === 1, 'and in the snapshot');
    // income: the next wave's build phase pays it, and the next round adds its bonus; upgrades stay for the match
    g.until(() => hs.ph === 'play', X.BUILD[0] + 1); const was = P.cr; buy(g, 'p0', 'radar'); g.step(); assert.equal(said().pop(), 'closed', 'shut in the flight phase');
    assert.ok(g.until(() => W.phase === 'build', 62) > 0, 'nobody launched: the flight phase ends');
    assert.equal(P.cr, was + X.EARN.wave); W.end('p0'); g.step();
    const left = hs.pl.p0.cr; g.until(() => hs.rd === 2, 12); const N = hs._.missile.m.pl.get('p0');
    assert.equal(N.cr, left + X.ECON.round, 'paid for the new round'); assert.equal(N.up, X.upMask('flak', 'reinforced'), 'upgrades carried over');
    assert.equal(N.mat, 1); assert.equal(X.bmat(hs._.missile.m.fort.blocks.get(X.seatId(hs._.missile.m.plans, N.slot, 0)).st), 1, 'built of reinforced concrete');
    // a new match starts everyone bare again
    hs._.missile.m.end(''); g.until(() => hs.ph === 'lobby', 30); H.start(hs, g.ros); g.step(); assert.ok(hs.pl.p0.up === 0 && hs.pl.p0.cr === X.ECON.start, 'a fresh match');
  }
  { // stronger walls: more hit points and weight; bought mid-round, a block keeps its share of damage, and the base
    // blocks every page builds take the new material, so the wire stays the same size
    const q = quiet(2), P = q.g.pl.get('p1'), F = q.g.fort, ids = [...F.blocks.values()].filter(k => k.slot === P.slot && X.bkind(k.st) === 0).map(k => k.id);
    const k = F.blocks.get(ids[0]), full = X.bhp(k.st), m0 = k.mass; F.hurt(k, full * .5); near(k.hp / full, .5, 1e-9, 'half');
    const gone = F.blocks.get(ids[1]); F.drop(gone); const before = F.missing(P.slot).length;
    q.g.landed(); P.cr = 999; assert.equal(q.g.buy('p1', I.reinforced.i), '', 'in the build phase between waves');
    assert.equal(X.bmat(k.st), 1); near(k.hp / X.bhp(k.st), .5, 1e-9, 'still half'); assert.ok(X.bhp(k.st) > full * 1.7 && k.mass > m0 * 1.1, 'tougher and heavier');
    assert.equal(F.missing(P.slot).length, before, 'what was gone stays gone'); assert.equal(X.bmat(F.base[ids[0]][1]), 1);
    assert.equal(q.g.buy('p1', I.steel.i), ''); assert.equal(X.bmat(k.st), 2); assert.equal(P.mat, 2); near(k.hp / X.bhp(k.st), .5, 1e-9, 'steel, still half');
    const mm = X.pack(q.g), wire = X.snapBlocks(mm, X.packFort(F.base, F.list()), ''); assert.ok(X.packFort(F.base, F.list()).split('|')[1].length <= 24, 'only the cracked block goes on the wire, not every block of new material');
    for (const b of F.list()) assert.equal(wire.find(o => o[0] === b[0])[1], b[1], 'block ' + b[0] + ' on the wire');
    // and they take more: the same high explosive breaks fewer steel-faced blocks than concrete ones
    const breaks = ups => { const s = quiet(2), Q = s.g.pl.get('p1'); s.g.give(Q, ...ups); const f = X.frame(Q.slot), m = place(s.g, 'p0', X.toWorld(f, -3, 2.1, -6.3), 0, 0, X.design(X.PRESETS.find(p => p.name === 'Starter').code), 70); s.g.explode(m, 'bunker'); s.step(30); return s.ev('wall').reduce((n, e) => n + e[4], 0); };
    const bare = breaks([]), steel = breaks(['reinforced', 'steel']); assert.ok(steel < bare, 'steel ' + steel + ' against concrete ' + bare);
    console.log('  shop: walls, the same HE breaks', bare, 'concrete blocks and', steel, 'steel-faced');
  }
  // a missile pinned where it is, for the defences to look at; then the defences of bunker p1 stepped alone
  const pin = (g, id, at) => { const m = place(g, id, at, 0, 0, DEF, 1); m.vx = m.vy = m.vz = 0; return m; };
  const clear = (o, dist, up) => { for (let k = 0; k < 72; k++) { const a = k * Math.PI / 36, p = [o[0] + Math.cos(a) * dist, o[1] + (up || 12), o[2] + Math.sin(a) * dist]; if (Math.abs(p[0]) < 440 && Math.abs(p[2]) < 440 && X.sight(o[0], o[1] + 1, o[2], ...p) && p[1] > X.floor(p[0], p[2]) + 5) return p; } return null; };
  const run = (q, P, n) => { for (let i = 0; i < n; i++) q.g.defend(P, null, X.DT); };
  { // radar: it sees what is in sight of its mast within range, and anything close; not behind the massif
    const q = quiet(2), P = q.g.pl.get('p1'), o = X.devAt(P.slot, 'radar');
    assert.ok(X.radarSees(o, { x: o[0] + 40, y: o[1] - 3, z: o[2] }), 'close by');
    const far = clear(o, 250), m = { x: far[0], y: far[1], z: far[2] }; assert.ok(X.radarSees(o, m), 'in sight at 250 m');
    assert.ok(!X.radarSees(o, { x: o[0] + 400, y: o[1], z: o[2] }), 'out of range');
    const Q = q.g.pl.get('p0'), r = X.devAt(Q.slot, 'radar'); assert.ok(!X.radarSees(r, { x: 60, y: 40, z: 30 }) && !q.g.radar(Q), 'the massif hides it, and p0 has none');
    q.g.give(P, 'radar'); assert.ok(q.g.radar(P)); P.emp = 3; assert.ok(!q.g.radar(P), 'an EMP blinds it');
  }
  // the autocannon: short range on its own sights, the radar's reach with radar
  const autoShots = (dist, radar) => { const q = quiet(2), P = q.g.pl.get('p1'); q.g.give(P, 'auto', ...(radar ? ['radar'] : [])); pin(q.g, 'p0', clear(X.devAt(P.slot, 'auto'), dist, 6)); run(q, P, 150); return q.ev('fire').length; };
  const a50 = autoShots(50, false), a120 = autoShots(120, false), r120 = autoShots(120, true), r190 = autoShots(190, true);
  assert.ok(a50 > 0, 'it shoots close in on its own'); assert.equal(a120, 0, 'not at 120 m without radar'); assert.ok(r120 > 0, 'with radar it does'); assert.equal(r190, 0, 'and not past its range');
  near(X.W.auto.near, 70, 1e-9, 'near'); near(X.W.auto.far, 165, 1e-9, 'far');
  { // heat-seekers need radar, to buy and to fire; and the shells and interceptors come from their own guns on the roof
    const q = quiet(2), P = q.g.pl.get('p1'); q.g.give(P, 'seeker'); pin(q.g, 'p0', clear(X.devAt(P.slot, 'seeker'), 100)); P.scd = 0;
    run(q, P, 120); assert.equal(q.ev('seeker').length, 0, 'no radar, no interceptor');
    q.g.give(P, 'radar'); run(q, P, 30); assert.equal(q.ev('seeker').length, 1, 'with radar it fires');
    const s = q.g.seekers[0], o = X.devAt(P.slot, 'seeker'); assert.ok(hyp(s.x - o[0], s.z - o[2]) < .1, 'from the rack');
  }
  { // shells burst on bunker walls, rocks and the bridge (not their own bunker's), interceptors too
    const q = quiet(2), A = q.g.pl.get('p0'), Bp = q.g.pl.get('p1'), f = X.frame(Bp.slot);
    const shell = (own, from, to) => { const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], L = hyp(...d), w = X.W.flak; q.g.shells.push({ n: ++q.g.sn, own: own.id, slot: own.slot, kind: 'flak', x: from[0], y: from[1], z: from[2], vx: d[0] / L * w.speed, vy: d[1] / L * w.speed, vz: d[2] / L * w.speed, life: w.life, lag: 0 }); q.g.events.length = 0; q.step(90); return q.ev('burst')[0]; };
    let b = shell(A, X.toWorld(f, .7, 3.2, -16), X.toWorld(f, .7, 3.2, 0)), l = X.toLocal(f, b[4], b[5], b[6]);
    assert.ok(b[7] & 2 && l[2] < -5.4 && l[2] > -6.2, 'a rival\u2019s shell bursts on the front wall: ' + l.map(v => v.toFixed(1)));
    b = shell(Bp, X.toWorld(f, .7, 3.2, -16), X.toWorld(f, .7, 3.2, 0)); l = X.toLocal(f, b[4], b[5], b[6]); assert.ok(!(b[7] & 2) && l[2] > 6, 'its own shell flies over: ' + l.map(v => v.toFixed(1)));
    const R0 = X.BOXES[1]; b = shell(A, [R0[0] - 40, R0[1], R0[2]], [R0[0], R0[1], R0[2]]); assert.ok(b[7] & 2 && hyp(b[4] - R0[0], b[6] - R0[2]) < R0[3] * 1.9 && hyp(b[4] - R0[0], b[6] - R0[2]) > R0[3] * .7, 'and on a lighthouse');
    const BR = X.BRIDGE; b = shell(A, [BR[0], BR[1] + 30, BR[2]], [BR[0], BR[1], BR[2]]); assert.ok(b[7] & 2 && Math.abs(b[5] - (BR[1] + BR[4])) < .5, 'and on the bridge deck');
    // an interceptor after a missile on the far side of a bunker hits the wall in between
    const tgt = pin(q.g, 'p0', X.toWorld(f, .7, 3.2, 16)), from = X.toWorld(f, .7, 3.2, -16), [yaw] = aimAt(from, [tgt.x, tgt.y, tgt.z]);
    q.g.seekers.push({ n: ++q.g.sn, own: 'p1', slot: A.slot, x: from[0], y: from[1], z: from[2], yaw, pitch: 0, v: 60, life: 4, tgt: 'p0', flare: 0 }); q.g.events.length = 0;
    for (let i = 0; i < 90 && !q.ev('pop').length; i++) q.g.stepSeekers(X.DT);
    const pop = q.ev('pop')[0]; assert.ok(pop, 'it went off'); l = X.toLocal(f, pop[4], pop[5], pop[6]); assert.ok(l[2] < -5.4 && l[2] > -6.4, 'on the wall: ' + l.map(v => v.toFixed(1)));
  }
  { // the repair crew: one block every few seconds, the lowest first, rubble cleared, never the core
    const q = quiet(2), P = q.g.pl.get('p1'), F = q.g.fort, low = id => F.base[id][3] - P.y;
    const walls = [...F.blocks.values()].filter(k => k.slot === P.slot && X.sideOf(k.id) === 0).sort((a, b) => a.pose[1] - b.pose[1]);
    const bottom = walls[0], top = walls[walls.length - 1], mount = F.blocks.get(X.seatId(q.g.plans, P.slot, X.SEATS.flak.j));
    F.hurt(bottom, X.bhp(bottom.st) + 1); F.drop(top); F.drop(mount); q.g.give(P, 'flak'); P.hp = 50;
    assert.ok(q.g.ok(P,'flak'), 'the independent flak support survives roof loss'); const missing = F.missing(P.slot).length; assert.ok(missing >= 3);
    q.step(60); assert.equal(q.ev('fix').length, 0, 'no crew, no repairs');
    q.g.give(P, 'repair'); const t0 = q.g.t; q.step(Math.ceil(X.W.repair.every * 60) + 2);
    const fx = q.ev('fix'); assert.equal(fx.length, 1, 'one block'); assert.equal(fx[0][4], bottom.id, 'the lowest first');
    q.step(60); const k = F.blocks.get(bottom.id); assert.ok(k && hyp(k.pose[0] - F.base[k.id][2], k.pose[1] - F.base[k.id][3], k.pose[2] - F.base[k.id][4]) < .02, 'back where it was built'); assert.ok(k.body.isSleeping(), 'and still');
    assert.ok(![...F.blocks.values()].some(b => b.id >= F.base.length && hyp(b.pose[0] - k.pose[0], b.pose[1] - k.pose[1], b.pose[2] - k.pose[2]) < 1), 'its broken halves cleared away');
    q.step(Math.ceil(X.W.repair.every * 60 * (missing + 1)));
    assert.equal(F.missing(P.slot).length, 0, 'all back'); assert.equal(P.walls, 1); assert.ok(!(P.dn & I.flak.bit), 'the flak cannon works again on its rebuilt mount');
    assert.equal(P.hp, 50, 'the core is not repaired'); assert.ok(low(fx[0][4]) < low(top.id)); void t0;
    console.log('  shop: the crew rebuilt', q.ev('fix').length, 'blocks');
  }
  { // the decoy: a fake bunker beside the real one; a missile into it is wasted and the core is untouched
    const q = quiet(2, { pre: 1 }), P = q.g.pl.get('p1'); P.cr = 999; assert.equal(q.g.buy('p1', I.decoy.i), ''); q.g.start();
    const D = q.g.decoyOf(P), f = X.frame(P.slot), l = X.toLocal(f, ...D.c), bottom = D.c[1] - D.half[1];
    assert.ok(Math.abs(Math.abs(l[0]) - X.W.decoy.off) < .01 && Math.abs(l[0]) - D.half[0] > X.BUNKER.half + 2, 'beside the bunker, clear of its walls');
    assert.ok(bottom < X.ground(D.c[0], D.c[2]) + .1 && bottom > X.ground(D.c[0], D.c[2]) - 2.5, 'standing on the ground'); assert.ok(!X.blocked(D.c[0], D.c[1], D.c[2], D.half[0]), 'clear of the rocks');
    const at = (from) => { const s = from, [y, pi] = aimAt(s, D.c); place(q.g, 'p0', s, y, pi, DEF, 60); q.g.events.length = 0; q.step(120); return q.ev('boom')[0]; };
    const b = at(X.toWorld(f, l[0], 6, l[2] - 35)); assert.equal(b[7], 'decoy'); assert.ok(P.decoy.hp < X.W.decoy.hp && P.hp === q.g.hm, 'the decoy took it, the core none: ' + P.decoy.hp.toFixed(0));
    for (let n = 0; n < 6 && P.decoy.hp > 0; n++) { q.g.pl.get('p0').state = 'ready'; at(X.toWorld(f, l[0], 6, l[2] - 35)); }
    assert.equal(P.decoy.hp, 0, 'destroyed'); assert.ok(q.g.events.some(e => e[1] === 'decoy' && e[3] === 'p1') || q.g.n > 0); assert.equal(q.g.decoyOf(P), null);
    const row = X.pack(q.g).p.find(a => a[0] === 'p1'); assert.equal(row[20], -1, 'gone in the snapshot');
    q.g.pl.get('p0').state = 'ready'; assert.notEqual(at(X.toWorld(f, l[0], 6, l[2] - 35))[7], 'decoy', 'and gone for good');
    // bots can't tell: some of their flights go for it
    const g = new X.Game([{ id: 'b0', bot: true }, { id: 'b1', bot: true, up: X.upMask('decoy') }], { time: 240 }); g.start(); let fooled = 0, flights = 0;
    for (const p of g.pl.values()) p.brain = { wait: 0, way: [], k: 0 };
    for (let i = 0; i < 60 * 90; i++) { g.step(() => null); for (const e of g.events) { if (e[1] === 'launch' && e[3] === 'b0') { flights++; if (g.pl.get('b0').brain.decoy === 'b1') fooled++; } } g.events.length = 0; if (g.result) break; }
    assert.ok(fooled > 0 && fooled < flights, 'bots go for the decoy sometimes: ' + fooled + ' of ' + flights); g.free();
  }
  { // the jammer: the nearest enemy missile within range gets a scrambled camera for a few seconds, then it recharges
    const q = quiet(3), P = q.g.pl.get('p1'); q.g.give(P, 'jammer'); const o = X.devAt(P.slot, 'jammer'), at = clear(o, 80, 4), at2 = clear(o, 100, 10);
    const m = pin(q.g, 'p0', at), m2 = pin(q.g, 'p2', at2); run(q, P, 2);
    assert.equal(q.ev('jam').length, 1); assert.equal(q.ev('jam')[0][4], 'p0', 'the nearest one'); near(m.jam, X.W.jam.time, 1e-9, 'jammed'); assert.ok(!m2.jam);
    near(P.jcd, X.W.jam.cool, .05, 'recharging'); assert.equal(X.pack(q.g).m.find(a => a[0] === 'p0')[23], X.W.jam.time * 10, 'pages see it');
    run(q, P, 120); assert.equal(q.ev('jam').length, 1, 'one at a time'); run(q, P, X.W.jam.cool * 60); assert.equal(q.ev('jam').length, 2, 'then the next'); assert.ok(m2.jam > 0);
    // it wears off as the missile flies
    const j = m.jam; q.g.stepMissile(m, null, .5); near(m.jam, Math.max(0, j - .5), 1e-9, 'wears off');
    const far = quiet(2), Q = far.g.pl.get('p1'); far.g.give(Q, 'jammer'); pin(far.g, 'p0', clear(X.devAt(Q.slot, 'jammer'), 160)); run(far, Q, 10); assert.equal(far.ev('jam').length, 0, 'out of range');
  }
  { // a new host carries the upgrades, credits, the decoy and the jam on
    const q = quiet(2), P = q.g.pl.get('p1'); q.g.give(P, 'radar', 'decoy', 'reinforced', 'jammer'); P.cr = 77; P.jcd = 5; P.decoy.hp = 20;
    const S = JSON.parse(JSON.stringify(X.pack(q.g))), g2 = new X.Game([...q.g.pl.values()].map(p => ({ id: p.id })), { from: S, designs: {} }), Q = g2.pl.get('p1');
    assert.ok(Q.up === P.up && Q.cr === 77 && Q.mat === 1 && Q.decoy.hp === 20 && Q.decoy.side === P.decoy.side, 'carried over'); near(Q.jcd, 5, .05, 'the jammer recharge');
    assert.equal(X.bmat(g2.fort.blocks.get(X.seatId(g2.plans, Q.slot, 0)).st), 1); g2.free();
  }
  console.log('  shop: prices, requirements, the host\u2019s checks, credits across rounds, walls, radar, autocannon', a50, a120, r120, r190, 'shots, seekers, shells on walls, repair, decoy, jammer');
}

if (want('waves')) {
  // a round is waves: in a flight phase everyone launches missile after missile, one in the air at a time, until its
  // clock runs out and the last are down; then a build phase with its payday; the last wave ends the round
  const LEN = 12, q = quiet(3, { len: LEN }), g = q.g, [A, Bp, C] = [...g.pl.values()];
  assert.equal(g.wave, 1); assert.equal(g.phase, 'fly'); assert.ok([A, Bp, C].every(p => p.state === 'ready'));
  q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0; assert.ok(g.missiles.has('p0'));
  g.explode(g.missiles.get('p0'), 'det'); assert.equal(A.state, 'cool');
  q.inp.get('p0').launch = 1; q.step(3); q.inp.get('p0').launch = 0; assert.ok(!g.missiles.has('p0'), 'the next one is not on the pad yet');
  q.step(Math.ceil(X.WAVE.rearm * 60)); assert.equal(A.state, 'ready'); q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0; assert.ok(g.missiles.has('p0'), 'and off again, in the same wave');
  g.explode(g.missiles.get('p0'), 'det');
  // nobody else launches: the clock runs out and, with nothing in the air, the flight phase is over
  q.step(Math.ceil((LEN - g.pt) * 60) - 10); assert.equal(g.phase, 'fly'); assert.equal(Bp.state, 'ready', 'still time to launch');
  q.g.events.length = 0; q.step(20); assert.equal(g.phase, 'build'); assert.equal(g.wave, 2); assert.ok([A, Bp, C].every(p => p.state === 'spent'));
  const pay = q.ev('pay'); assert.equal(pay.length, 3, 'payday for everyone'); assert.ok(pay.every(e => e[4] === X.EARN.wave));
  assert.ok(q.ev('wave').some(e => e[3] === 2 && e[4] === 0), 'pages hear of it');
  // no launching and no flying in a build phase; it lasts its time unless everyone is ready
  q.inp.get('p1').launch = 1; q.step(); q.inp.get('p1').launch = 0; assert.ok(!g.missiles.size);
  for (const id of ['p0', 'p1', 'p2']) q.inp.get(id).ready = 1;
  q.step(Math.floor((X.WAVE.least - g.pt) * 60) - 5); assert.equal(g.phase, 'build', 'the least it lasts'); q.step(10); assert.equal(g.phase, 'fly', 'everyone ready');
  assert.equal(g.wave, 2); assert.ok([A, Bp, C].every(p => p.state === 'ready'));
  for (const id of ['p0', 'p1', 'p2']) q.inp.get(id).ready = 0;
  const b2 = quiet(2); b2.g.landed(); b2.step(Math.ceil(X.WAVE.build * 60) - 5); assert.equal(b2.g.phase, 'build'); b2.step(10); assert.equal(b2.g.phase, 'fly', 'the build clock runs out');
  // time up with a missile in the air: nobody launches any more, it gets a while to land, then it is lost, harmlessly
  { const t = quiet(2, { len: LEN }), m = place(t.g, 'p0', [0, 140, 0], 0, .2); m.fuel = 1e9; let late = 0; for (let i = 0; i < (LEN + X.WAVE.late) * 60 + 2 && t.g.phase === 'fly'; i++) { Object.assign(m, { x: 0, y: 140, z: 0, vx: 0, vy: 0, vz: 0, dead: 0, run: 9 }); t.inp.get('p1').launch = t.g.pt > LEN + .1 ? 1 : 0; t.step(); if (t.g.left <= 0) late++; }
    assert.ok(late > (X.WAVE.late - 1) * 60, 'time to land'); assert.equal(t.ev('launch').length, 0, 'no launches after time'); assert.equal(t.g.phase, 'build'); const e = t.ev('boom').find(e => e[3] === 'p0'); assert.ok(e && ['time', 'range'].includes(e[7]), 'lost: ' + (e && e[7])); assert.equal(t.g.pl.get('p1').hp, t.g.hm); }
  // cores take more each wave
  { const r = quiet(2), P = r.g.pl.get('p1'); r.g.wave = 4; r.g.hurtBunker(P, 10, 'p0'); near(r.g.hm - P.hp, 10 * X.ramp(4), 1e-9, 'wave 4'); near(X.ramp(1), 1, 1e-9, 'wave 1'); near(X.ramp(8), 1 + 7 * X.WAVE.ramp, 1e-9, 'wave 8'); }
  // the last wave: the round ends there, the most core left winning
  { const r = quiet(2, { waves: 2, len: LEN }), [P0, P1] = [...r.g.pl.values()]; P0.hp = 40; r.step(LEN * 60 + 5); assert.equal(r.g.wave, 2); assert.ok(!r.g.result);
    r.step(Math.ceil(X.WAVE.build * 60) + LEN * 60 + 10); assert.deepEqual(r.g.result, { winner: P1.id }); }
  // the snapshot says where the round is, and a new host carries on from it
  { const S = JSON.parse(JSON.stringify(X.pack(g))); assert.ok(S.wv === 2 && S.wn === X.WAVE.count && S.ph === 1 && S.wf === LEN, 'wave ' + S.wv + ' phase ' + S.ph);
    Bp.ins = 33; g.lead = 'p2'; const S2 = JSON.parse(JSON.stringify(X.pack(g))), g2 = new X.Game([...g.pl.values()].map(p => ({ id: p.id })), { from: S2, designs: {} });
    assert.ok(g2.wave === 2 && g2.phase === 'fly' && g2.waves === X.WAVE.count && g2.lead === 'p2' && g2.pl.get('p1').ins === 33 && g2.len === LEN, 'carried on'); near(g2.left, g.left, .1, 'phase clock'); g2.free(); }
  // in the game mode: the lobby's Waves and Wave length settings, the clock is the phase's, and humans' Ready ends a build phase
  { const m = game(2, 0, { rounds: 1, waves: 3, len: 20 }), { hs, ros } = m; m.until(() => hs.ph === 'play', X.BUILD[0] + 1); const W = hs._.missile.m;
    assert.equal(W.waves, 3); assert.equal(W.len, 20); m.until(() => W.phase === 'build', 22); assert.equal(W.wave, 2); m.step();
    assert.ok(H.pub(hs).rem <= X.WAVE.build && H.pub(hs).rem > X.WAVE.build - 2, 'the build clock: ' + H.pub(hs).rem);
    ros.get('p0').bi = input({ ready: 1 }, [0, 0, 0]); ros.get('p1').bi = input({ ready: 1 }, [0, 0, 0]);
    assert.ok(m.until(() => W.phase === 'fly', X.WAVE.least + 1) > 0, 'both ready'); assert.ok(W.pt < 1);
    ros.get('p0').bi = input({}); ros.get('p1').bi = input({});
    assert.ok(m.until(() => hs.ph === 'end', 3 * (20 + X.WAVE.build) + 5) > 0, 'three waves and the round is over'); }
  console.log('  waves:', X.WAVE.fly, 's of launches, a new missile', X.WAVE.rearm, 's after the last, build phases of', X.WAVE.least, 'to', X.WAVE.build, 's,', X.WAVE.count, 'waves, cores ×' + X.ramp(X.WAVE.count).toFixed(1), 'by the last');
}

if (want('earn')) {
  const E = X.EARN, cr = (q, id, what) => q.ev('cr').filter(e => e[3] === id && (!what || X.AWARDS[e[5]] === what));
  const sum = (q, id, what) => cr(q, id, what).reduce((n, e) => n + e[4], 0);
  // blocks off a rival bunker, by material; damage to its core; finishing it off. Never for your own.
  { const q = quiet(3), [P0, P1, P2] = [...q.g.pl.values()], c0 = P0.cr;
    q.g.owe('p0', P1, 4, 0); q.g.owe('p0', P2, 4, 0); P2.mat = 2; q.g.owe('p0', P0, 9, 9); q.g.flush();
    assert.equal(sum(q, 'p0', 'blocks'), 4 * E.block[0] + 4 * E.block[2], 'concrete and steel'); assert.equal(P0.cr, c0 + 4 * E.block[0] + 4 * E.block[2], 'paid, and nothing for your own');
    assert.deepEqual(cr(q, 'p0', 'blocks')[0].slice(6), ['p1', 4], 'who and how many');
    q.g.events.length = 0; q.g.hurtBunker(P1, 20, 'p0'); q.g.flush(); assert.equal(sum(q, 'p0', 'core'), Math.round(20 * E.core));
    q.g.events.length = 0; q.g.hurtBunker(P0, 20, 'p0'); q.g.flush(); assert.equal(cr(q, 'p0').length, 0, 'self-hits pay nothing');
    q.g.events.length = 0; P1.hp = 3; q.g.hurtBunker(P1, 10, 'p0'); assert.equal(sum(q, 'p0', 'kill'), E.kill); assert.ok(sum(q, 'p0', 'core') > 0, 'the last of its core too'); }
  // a real hit: a Starter into a rival's wall pays for the blocks it breaks
  { const q = quiet(2), P1 = q.g.pl.get('p1'), f = X.frame(P1.slot), m = place(q.g, 'p0', X.toWorld(f, -3, 2.1, -6.3), 0, 0, X.design(X.PRESETS[0].code), 70); q.g.explode(m, 'bunker'); q.step(40);
    const n = q.ev('wall').filter(e => e[3] === 'p1').reduce((a, e) => a + e[4], 0); assert.ok(n > 0 && sum(q, 'p0', 'blocks') > 0 && sum(q, 'p0', 'blocks') <= n * E.block[0], n + ' blocks paid ' + sum(q, 'p0', 'blocks'));
    assert.ok(P1.ins > 0, 'and insures the bunker that lost them'); }
  // shooting missiles down: the flak cannon, the autocannon and an interceptor
  for (const [why, amt] of [['flak', E.flak], ['auto', E.auto], ['seeker', E.seeker]]) {
    const q = quiet(2), m = place(q.g, 'p0', [0, 120, 0], 0, 0); q.g.hurtMissile(m, 999, 'p1', why); assert.equal(sum(q, 'p1', why), amt, why); assert.equal(cr(q, 'p1', why)[0][6], 'p0'); }
  // style: low over the sea, the canyon end to end and under its bridge, a long shot, a near miss, a shaken
  // heat-seeker and a hit on a core through a hole
  { const q = quiet(2), m = place(q.g, 'p0', [-60, 6, 400], -Math.PI / 2, 0, DEF, 65); m.fuel = 50; Object.assign(q.inp.get('p0'), { steer: 1, fy: -Math.PI / 2, fp: .065 });
    const level = n => { for (let k = 0; k < n && !m.gone; k++) { q.inp.get('p0').fp = clampP((6 - m.y) * .06 - m.vy * .02 + .05); q.step(); } };
    level(Math.ceil(E.lowEvery * 60) + 30); assert.ok(m.y - X.floor(m.x, m.z) < E.lowH && !m.gone, 'low and flying: ' + (m.y - X.floor(m.x, m.z)).toFixed(1));
    assert.equal(sum(q, 'p0', 'low'), E.low, 'flying low'); level(Math.ceil(E.lowEvery * 60 * (E.lowMost + 1))); assert.ok(sum(q, 'p0', 'low') <= E.low * E.lowMost, 'at most ' + E.lowMost + ' times'); }
  { const q = quiet(2), run = name => along(q.g, 'p0', laneWay(X.LANES.find(l => l.name === name))), r = run('canyon'); assert.ok(r.done, 'flown through'); assert.equal(sum(q, 'p0', 'canyon'), E.canyon, 'through the canyon'); assert.equal(sum(q, 'p0', 'bridge'), E.bridge, 'under the bridge, or an arch: once a flight');
    q.g.missiles.clear(); const t = run('tunnel'); assert.ok(t.done); q.g.stepMissile(t.m, X.blankInput(), X.DT); assert.equal(sum(q, 'p0', 'tunnel'), E.tunnel, 'through a tunnel');
    const hi = quiet(2), w = laneWay(X.LANES.find(l => l.name === 'canyon')).map(a => [a[0], a[1], 125]), h = along(hi.g, 'p0', w); assert.ok(h.done); assert.equal(sum(hi, 'p0', 'canyon') + sum(hi, 'p0', 'bridge') + sum(hi, 'p0', 'tunnel'), 0, 'not over the top'); }
  { const q = quiet(2), m = place(q.g, 'p0', [0, 120, 0], 0, 0); m.dist = E.longAt + 50; q.g.explode(m, 'bunker', 'p1', '', null); assert.equal(sum(q, 'p0', 'long'), E.long, 'a long shot');
    const s2 = quiet(2), m2 = place(s2.g, 'p0', [0, 120, 0], 0, 0); m2.dist = 100; s2.g.explode(m2, 'bunker', 'p1', '', null); assert.equal(sum(s2, 'p0', 'long'), 0, 'a short one'); }
  { const q = quiet(2), m = place(q.g, 'p0', [0, 120, 0], 0, 0), w = X.W.flak, hp = m.hp; for (let k = 0; k < 5; k++) q.g.burst({ n: k, own: 'p1', kind: 'flak', lag: 0 }, m.x + w.blast * 1.5, m.y, m.z, 0);
    assert.equal(m.hp, hp, 'missed'); assert.equal(sum(q, 'p0', 'near'), E.near * E.nearMost, 'near misses, up to ' + E.nearMost); }
  { const q = quiet(2), m = place(q.g, 'p0', [0, 120, 0], 0, 0); m.flares = 1; q.g.seekers.push({ n: 1, own: 'p1', slot: q.g.pl.get('p1').slot, x: 0, y: 120, z: 40, yaw: 0, pitch: 0, v: 60, life: .05, tgt: 'p0', flare: 0 });
    q.g.dropFlare(m); assert.ok(q.g.seekers[0].flare); q.step(5); assert.equal(sum(q, 'p0', 'shook'), E.shook, 'shook off a heat-seeker'); }
  { const q = quiet(2), P1 = q.g.pl.get('p1'), F = q.g.fort, f = X.frame(P1.slot);
    for (const b of [...F.blocks.values()]) if (b.slot === P1.slot && X.sideOf(b.id) === 0) F.drop(b);
    const from = X.toWorld(f, 0, 1.6, -13), at = X.toWorld(f, 0, 1.2, 0), [yaw, pitch] = aimAt(from, at); place(q.g, 'p0', from, yaw, pitch, DEF, 70);
    q.step(40); const boom = q.ev('boom').find(e => e[3] === 'p0'); assert.equal(boom && boom[7], 'bunker'); assert.equal(sum(q, 'p0', 'slit'), E.slit, 'straight onto the core'); }
  // missiles come out of the wallet: the first points are free, a design you can't afford flies as the Starter
  { const q = quiet(2), P0 = q.g.pl.get('p0'), big = X.design(X.PRESETS.find(p => p.name === 'Bulldog').code), c0 = P0.cr;
    assert.equal(X.price(X.design(X.DEFAULT_CODE)), 0, 'the Starter is free'); assert.equal(X.price(big), Math.ceil((big.cost - X.PRICE.free) * X.PRICE.rate));
    P0.design = big; q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0;
    assert.equal(q.g.missiles.get('p0').d.code, big.code); assert.equal(P0.cr, c0 - X.price(big), 'paid at launch'); assert.equal(sum(q, 'p0', 'missile'), -X.price(big));
    const t = quiet(2), T0 = t.g.pl.get('p0'); T0.cr = 5; T0.design = big; t.inp.get('p0').launch = 1; t.step(); t.inp.get('p0').launch = 0;
    assert.equal(t.g.missiles.get('p0').d.code, X.DEFAULT_CODE, 'the free one flies instead'); assert.equal(T0.cr, 5); assert.equal(cr(t, 'p0', 'cheap').length, 1, 'and the pilot is told'); }
  // insurance: part of the damage taken since the last payday, capped
  { const q = quiet(3), [P0, P1, P2] = [...q.g.pl.values()]; q.g.hurtBunker(P1, 40, 'p0'); q.g.owe('p0', P1, 4, 0); P1.ins += 4 * E.insureBlock; q.g.hurtBunker(P2, 120, 'p0'); P2.ins += 20 * E.insureBlock; P0.hp = 140; q.g.hurtBunker(P0, 30, 'p0');
    q.g.landed(); const pay = id => q.ev('pay').find(e => e[3] === id);
    assert.equal(pay('p1')[5], Math.round(40 * E.insure + 4 * E.insureBlock), 'insured'); assert.equal(pay('p2')[5], E.insureMost, 'capped'); assert.equal(pay('p0')[5], 0, 'not for your own hits');
    assert.equal(P1.ins, 0, 'and paid out'); }
  // the bounty on the leader: whoever damages them is paid half again; nothing is taken from the leader
  { const q = quiet(3), [P0, P1, P2] = [...q.g.pl.values()]; P0.cr = 300 + E.bountyLead + 10; q.g.landed(); q.step(Math.ceil(X.WAVE.build * 60) + 2);
    assert.equal(q.g.phase, 'fly'); assert.equal(q.g.lead, 'p0'); assert.ok(q.ev('wave').some(e => e[4] === 1 && e[5] === 'p0'), 'pages are told');
    const c0 = P0.cr; q.g.events.length = 0; q.g.hurtBunker(P0, 20, 'p1'); q.g.owe('p1', P0, 2, 0); q.g.flush();
    const paid = sum(q, 'p1', 'core') + sum(q, 'p1', 'blocks'); assert.equal(sum(q, 'p1', 'bounty'), Math.round(paid * E.bounty)); assert.equal(P0.cr, c0, 'the leader loses nothing');
    q.g.hurtBunker(P2, 20, 'p1'); q.g.flush(); assert.equal(cr(q, 'p1', 'bounty').length, 1, 'only on the leader');
    const even = quiet(3); even.g.pl.get('p0').cr = 300 + E.bountyLead - 10; even.g.landed(); even.g.flight(); assert.equal(even.g.lead, '', 'no clear leader, no bounty'); }
  // the comeback bonus: only the bunker furthest behind, only when the gap is big, capped
  { const q = quiet(3), [P0, P1, P2] = [...q.g.pl.values()]; P0.cr = 1000; P1.cr = 100; P2.cr = 300; q.g.landed(); const pay = id => q.ev('pay').find(e => e[3] === id);
    assert.equal(pay('p1')[6], Math.min(E.comebackMost, Math.round(900 * E.comeback))); assert.equal(pay('p0')[6] + pay('p2')[6], 0, 'nobody else');
    const r = quiet(3), [R0, R1] = [...r.g.pl.values()]; R0.cr = 400; R1.cr = 300; r.g.landed(); assert.ok(r.ev('pay').every(e => !e[6]), 'a small gap: none'); }
  // the host awards every credit: a page that claims credits, or sends any other action, changes nothing
  { const g = game(2, 0), { hs, ros } = g; g.until(() => hs.ph === 'play', X.BUILD[0] + 1); g.step(); const W = hs._.missile.m, P = W.pl.get('p1'), c0 = P.cr, u0 = P.up;
    const r = ros.get('p1'); r.cr = 99999; r.up = X.ALL_UP; let n = r.a.n;
    for (const a of [['cr', 500], ['earn', 500, hs.rd], ['award', 'p1', 500], ['buy', -5, hs.rd], ['buy', 0, hs.rd, 500], ['give', 'flak'], ['pay', 1, 2]]) r.a = { s: r.a.s, n: ++n, l: r.a.l.concat([[n, ...a]]).slice(-8) };
    r.bi = [...input({}).slice(0, 7), 77, 99999999]; r.md = X.DEFAULT_CODE + 'cr=9999';
    for (let i = 0; i < 6; i++) g.step();
    assert.equal(P.cr, c0, 'no credits from a page'); assert.equal(P.up, u0, 'no upgrades either'); assert.equal(hs.pl.p1.cr, c0); }
  console.log('  earn: blocks', E.block.join('/'), '· core', E.core, '· kill', E.kill, '· shoot-downs', E.flak, E.auto, E.seeker, '· style low', E.low, 'canyon', E.canyon, 'bridge', E.bridge, 'long', E.long, 'near', E.near, 'shook', E.shook, 'slit', E.slit,
    '· insurance up to', E.insureMost, '· bounty +' + E.bounty * 100 + '% · comeback up to', E.comebackMost, '· missiles', X.PRICE.free, 'pt free then', X.PRICE.rate, 'cr a point');
}

if (want('bots')) {
  // bots play whole rounds of waves: they shop in the build phases, pay for their missiles, launch again and again,
  // pick routes, hit bunkers and shoot back, and the round ends with a winner in a sensible time
  const random = Math.random; Math.random = LM.rng(20261230);   // the same rounds every run
  let hits = 0, crashes = 0, close = 0, total = 0, shot = 0, outright = 0, small = 0, rounds = 0, secs = 0, most = 0, decoys = 0, jams = 0, fixes = 0, bare = 0, stalls = 0, launches = 0, slots = 0, waves = 0, kills = 0;
  const bought = {}, earned = {}, spread = [];
  const cap = X.WAVE.count * (X.WAVE.build + X.WAVE.fly + X.WAVE.late) + 5;
  for (const [n, many] of [[2, 4], [4, 3], [8, 2]]) for (let r = 0; r < many; r++) {
    const g = new X.Game(Array.from({ length: n }, (_, i) => ({ id: 'b' + i, bot: true, cr: X.ECON.start })), { hp: X.coreHp(n) });
    for (let i = 0; i < 60 * 8; i++) g.step(() => null);   // the round's own build clock: the first shopping
    for (const e of g.events) if (e[1] === 'buy') { const it = X.SHOP[e[4]]; bought[it.key] = (bought[it.key] || 0) + 1; }
    for(const p of g.pl.values())assert(!X.has(p.up,'flak'),'no opening flak for bots');
    g.events.length = 0; g.start();
    let s = 0, flew = new Set(), up = n;
    for (; !g.result && s < 60 * cap; s++) {
      g.step(() => null);
      for (const e of g.events) if (e[1] === 'boom') {
        total++; if (e[7] === 'bunker' || e[7] === 'det' && [...g.pl.values()].some(p => p.id !== e[3] && hyp(p.x - e[4], p.y + 2 - e[5], p.z - e[6]) < 11)) hits++;   // set off on top of one, or inside what is left of it if (e[7] === 'shot') shot++;
        // into the ground right in front of a bunker (or a decoy) still breaks its walls; anywhere else it is a crash
        if (e[7] === 'ground' || e[7] === 'water') { const at = [...g.pl.values()].filter(p => p.id !== e[3]).flatMap(p => { const D = g.decoyOf(p); return D ? [[p.x, p.z], [D.c[0], D.c[2]]] : [[p.x, p.z]]; }); if (Math.min(...at.map(([x, z]) => hyp(x - e[4], z - e[6]))) < 20) close++; else crashes++; }
        if (e[7] === 'decoy') decoys++;
      }
      for (const e of g.events) if (e[1] === 'buy') { const p = g.pl.get(e[3]), it = X.SHOP[e[4]]; bought[it.key] = (bought[it.key] || 0) + 1; assert.ok(it.needs.every(k => X.has(p.up, k)), 'what it needs first'); assert.ok(!g.on || g.phase === 'build' || it.abil, 'only in a build phase'); }
      for (const e of g.events) {
        if (e[1] === 'jam') jams++; if (e[1] === 'fix') fixes++; if (e[1] === 'launch') flew.add(e[3]);
        if (e[1] === 'cr') { const k = X.AWARDS[e[5]]; earned[k] = (earned[k] || 0) + e[4]; }
        if (e[1] === 'pay') for (const [k, v] of [['wave', e[4]], ['insurance', e[5]], ['comeback', e[6]]]) earned[k] = (earned[k] || 0) + v;
        // a flight phase over: did every bot standing at its start launch? (none may sit it out for good)
        if (e[1] === 'wave' && e[4] === 0) { waves++; launches += flew.size; slots += up; if (!flew.size) stalls++; flew = new Set(); }
        if (e[1] === 'wave' && e[4] === 1) up = g.alive().length;
      }
      g.events.length = 0;
    }
    assert.ok(g.result && g.result.winner, n + ' bots finish a round with a winner'); rounds++; secs += s / 60; most = Math.max(most, s / 60);
    for (const p of g.pl.values()) if (!p.up) bare++;
    const w = [...g.pl.values()].map(p => X.worth(p)); spread.push(Math.max(...w) - Math.min(...w));
    for (const k of g.fort.list()) assert.ok(k.every(Number.isFinite));
    g.free();
    if (n === 2) { small++; if (g.alive().length <= 1) outright++; }
    kills += g.outs.length;
  }
  // two bunkers usually fight it out to the end; with more, the last wave's tiebreak often decides, but bunkers fall
  assert.ok(outright >= small / 2, 'two-bunker rounds mostly end with one left: ' + outright + ' of ' + small); assert.ok(kills >= rounds, 'bunkers are destroyed: ' + kills + ' in ' + rounds + ' rounds');
  assert.ok(most < cap && secs / rounds < 360 && secs / rounds > 120, 'rounds end in a sensible time: ' + (secs / rounds).toFixed(0) + ' s on average, ' + most.toFixed(0) + ' at most');
  assert.equal(stalls, 0, 'no flight phase without a launch'); assert.ok(launches > slots * .9, 'bots launch every wave: ' + launches + ' of ' + slots);
  assert.ok(hits + close > total * .3, 'bots hit bunkers: ' + hits + ' and ' + close + ' just short, of ' + total);
  assert.ok(crashes < total * .15, 'bots rarely crash: ' + crashes + ' of ' + total);
  // quick play, as it is offered: the same on every course, with the guns everybody starts with
  for (const course of LM.MAP_MODES.missile) {
    const g = new X.Game(Array.from({ length: 4 }, (_, i) => ({ id: 'b' + i, bot: true })), { course, quick: 1, waves: 2, len: 60, hp: X.coreHp(4) }), how = {}; for (let i = 0; i < 600; i++) g.step(() => null); g.start();
    for (let s = 0; !g.result && s < 60 * 200; s++) { g.step(() => null); for (const e of g.events) if (e[1] === 'boom') how[e[7]] = (how[e[7]] || 0) + 1; g.events.length = 0; }
    shot += how.shot || 0; const all = Object.values(how).reduce((a, b) => a + b, 0), lost = (how.ground || 0) + (how.water || 0) + (how.range || 0) + (how.clock || 0); assert.ok(all > 20 && lost < all * .4, course + ': ' + JSON.stringify(how)); g.free(); console.log('  ' + course + ', quick play:', JSON.stringify(how));
  }
  X.course('mmbay');
  assert.ok(shot > 0, 'bots shoot missiles down');
  // they earn and spend like players: blocks, cores, kills and shoot-downs pay; missiles cost; the catch-up pays out
  for (const k of ['blocks', 'core', 'kill', 'wave', 'insurance']) assert.ok(earned[k] > 0, 'earned for ' + k);
  assert.ok(earned.flak > 0 || earned.auto > 0 || earned.seeker > 0, 'paid for shooting down'); assert.ok(earned.missile < 0, 'bots pay for bigger missiles');
  // they buy for their bunkers, a requirement before what needs it, and what they buy does its work
  assert.equal(bare, 0, 'every bot bought something'); assert.ok(bought.flak >= rounds && bought.radar > 0 && Object.keys(bought).length >= 5, 'a sensible spread: ' + JSON.stringify(bought));
  assert.ok(fixes > 0 || !bought.repair, 'repair crews at work');
  // routes: round or through the massif rather than over it, and down the canyon when it lies that way
  const route = (a, b) => X.routes(X.BUNKERS[a], X.BUNKERS[b]).sort((p, q) => p.score - q.score);
  const ew = route(3, 7); assert.ok(ew[0].way.length && ew[0].score < ew.find(o => !o.way.length).score - 100, 'east to west goes round the massif');
  assert.ok(['canyon', 'tunnel', 'south', 'river', 'slot'].some(k => route(0, 4)[0].names.includes(k)), 'north-west to south-east: ' + route(0, 4)[0].names);
  // the game mode with bots and a human who does nothing: a whole match of waves, each build phase waiting out its
  // clock for the human, finishes with every place given out
  const g = game(1, 3, { rounds: 1 }), took = g.until(() => g.hs.ph === 'lobby', X.BUILD[0] + cap + 20);
  assert.ok(took > 0, 'a whole match'); assert.equal(g.hs.results.rows.length, 4); assert.ok(g.hs.results.rows[0].sc >= 5, 'with a winner');
  Math.random = random;
  console.log('  bots:', hits, 'hits,', close, 'just short,', shot, 'shot down,', decoys, 'into decoys,', crashes, 'crashes of', total, 'missiles;', launches, 'launches of', slots, 'in', waves, 'waves; rounds last', (secs / rounds).toFixed(0), 's on average (at most', most.toFixed(0) + '),', outright, 'of', small, 'two-bunker ones to the last bunker,', kills, 'bunkers destroyed; a match with an idle human', took.toFixed(0), 's');
  console.log('  bots: earned', JSON.stringify(earned), '· worth spread at the end', spread.map(v => Math.round(v)).join(' '), '· bought', JSON.stringify(bought), '·', fixes, 'repairs,', jams, 'jams');
}

if (want('size')) {
  // eight players with everything flying and bunkers coming apart: the game snapshot still fits the presence budget
  // (4 KB), the whole state stays under what tests/hood.js allows, and what the relay sends each update (only the keys
  // that changed, see physics-rooms.js) stays small
  let big = 0, mm = 0, md = 0, mb = 0, mv = 0, sent = 0, n = 0, prev = null, broke = 0;
  // every bunker with every gun, mast and decoy (more on the wire), and concrete walls with no crew to fix them, so
  // the most blocks come apart
  const g = game(1, 7, { rounds: 1 }); g.step(); { const m = g.hs._.missile.m; for (const p of m.pl.values()) { m.give(p, 'flak', 'radar', 'auto', 'seeker', 'decoy', 'jammer'); if (p.brain) p.brain.wish = []; } }
  g.hs.pl.p0 && (g.ros.get('p0').bi = input({ ready: 1 }));
  for (let i = 0; i < 3600; i++) {
    g.step();
    const out = JSON.parse(JSON.stringify(H.pub(g.hs)));
    if (out.mm) {
      big = Math.max(big, JSON.stringify(out).length); mm = Math.max(mm, JSON.stringify(out.mm).length); md = Math.max(md, JSON.stringify(out.md || {}).length);
      mb = Math.max(mb, (out.mb || '').length); mv = Math.max(mv, (out.mv || '').length);
      if (prev) { for (const k in out) if (JSON.stringify(out[k]) !== JSON.stringify(prev[k])) sent += JSON.stringify(out[k]).length + k.length + 4; n++; }
      prev = out;
    }
    if (g.hs.ph !== 'play' && g.hs.ph !== 'pre') break;
    // with every defence on every bunker most missiles are shot down, so now and then each flight phase also gets a
    // salvo straight into the walls, for the wreckage on the wire
    const W = g.hs._.missile;
    if (W && W.m.on && W.m.phase === 'fly' && W.m.pt > 2 && W.m.pt < 2.06) for (const p of W.m.alive()) { if (W.m.missiles.has(p.id)) continue; const T = W.m.alive()[(W.m.alive().indexOf(p) + 1) % W.m.alive().length], f = X.frame(T.slot), from = X.toWorld(f, 0, 3.3, -15), at = X.toWorld(f, 0, 2.1, -6), [y, pi] = aimAt(from, at); if (T !== p) place(W.m, p.id, from, y, pi, X.design(X.PRESETS.find(r => r.name === 'Bulldog').code), 70); }
    if (W && !(i % 20)) broke = Math.max(broke, [...W.m.pl.values()].reduce((t, p) => t + W.m.fort.missing(p.slot).length, 0));
  }
  assert.ok(mm < 4000, 'snapshot ' + mm + ' bytes'); assert.ok(md < 1500, 'designs ' + md + ' bytes'); assert.ok(big < 14000, 'state ' + big + ' bytes');
  assert.ok(sent / n < 4000, 'each update sends ' + (sent / n).toFixed(0) + ' bytes'); assert.ok(broke > 40, 'the bunkers did come apart: ' + broke);
  // the blocks on the wire are the host's: rebuilt from the published state, every block is where the host has it
  { const out = JSON.parse(JSON.stringify(H.pub(g.hs))), W = g.hs._.missile, blocks = X.snapBlocks(out.mm, out.mb, out.mv), truth = W.m.fort.list();
    assert.equal(blocks.length, truth.length); for (const k of truth) { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && o[1] === k[1] && hyp(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .03, 'block ' + k[0] + ' on the wire'); } }
  console.log('  size: biggest snapshot', mm, 'bytes, designs', md, ', blocks', mb, 'baseline and', mv, 'moved; whole state', big, 'bytes, each update', (sent / n).toFixed(0), 'bytes on average;', broke, 'blocks gone or moved');
}

if (want('cost')) {
  // what eight bunkers with every upgrade cost the host a physics step: standing still, then all eight hit at once,
  // then a bot round (their guns, interceptors, jammers, repair crews and decoys all at work)
  const g = new X.Game(Array.from({ length: 8 }, (_, i) => ({ id: 'b' + i, bot: true, up: X.ALL_UP })), { time: 240, hp: X.coreHp(8) });
  const time = (k, f) => { let t = 0, most = 0; for (let i = 0; i < k; i++) { if (f) f(i); const a = performance.now(); g.step(() => null); const d = performance.now() - a; t += d; most = Math.max(most, d); } return [t / k, most]; };
  time(30); const [quiet] = time(240);
  g.start(); for (const p of g.pl.values()) p.brain = { wait: 1e9, def: 0, way: [], k: 0 };
  const salvo = () => { for (const p of g.pl.values()) { const q = [...g.pl.values()][(p.slot + 1) % 8] || p, T = g.pl.get(q.id), f = X.frame(T.slot), from = X.toWorld(f, 0, 3.3, -15), at = X.toWorld(f, 0, 2.1, -6), [y, pi] = aimAt(from, at); place(g, p.id, from, y, pi, X.design(X.PRESETS.find(r => r.name === 'Bulldog').code), 70); } };
  const [busy, peak] = time(240, i => { if (i === 0) salvo(); });
  const [busy2, peak2] = time(240, i => { if (i === 0) salvo(); });   // again, warmed up, into what is left
  for (const p of g.pl.values()) p.brain = null;
  const [play] = time(60 * 60), seen = new Set(g.events.map(e => e[1]));
  for (const k of ['seeker', 'jam', 'fix']) assert.ok(seen.has(k), 'the upgrades were at work: ' + k);
  console.log('  cost: 8 bunkers quiet', quiet.toFixed(3), 'ms a step; all eight hit at once', busy.toFixed(2), 'ms (worst step', peak.toFixed(1), 'ms), and again', busy2.toFixed(2), 'ms (worst', peak2.toFixed(1), 'ms); a minute of bots', play.toFixed(2), 'ms');
  assert.ok(quiet < .5, 'quiet ' + quiet.toFixed(2)); assert.ok(busy < 4 && busy2 < 4, 'busy ' + busy.toFixed(2)); assert.ok(play < 3, 'bots ' + play.toFixed(2));
  g.free();
}
console.log('missile: blocks, flight, hits, defences, rounds, input, host change, bots and snapshot size');
})().catch(e => { console.error(e); process.exit(1); });
