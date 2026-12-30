'use strict';
// Missile Mania: parts and flight, hits, flak, the auto turret, heat-seekers and flares, rounds and scoring,
// input over the network, a change of host, bots finishing rounds, snapshot size and the cost of a step.
// node tests/missile.js [part]   parts: parts, flight, hits, defence, mode, host, bots, size
const assert = require('assert').strict;
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM; let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['missile/sim', 'missile/bots', 'guesswho', 'modes', 'missile/mode']) require('../src/' + f + '.js');
const H = LM.H, X = LM.Missile, M = LM.missile, only = process.argv[2], want = k => !only || only === k;
// Shell spread, bots and the rest use Math.random: seeded, so every run is the same (MISSILE_SEED picks another)
Math.random = LM.rng(+process.env.MISSILE_SEED || 7);
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not within ${e} of ${b}`);
const hyp = Math.hypot;
// A quiet game: humans that do nothing unless told to
function quiet(n, opts) {
  const g = new X.Game(Array.from({ length: n }, (_, i) => ({ id: 'p' + i })), opts); g.start();
  const inp = new Map(); for (const id of g.pl.keys()) inp.set(id, X.blankInput());
  return { g, inp, step(k = 1) { for (let i = 0; i < k; i++) g.step(id => inp.get(id)); }, ev(kind) { return g.events.filter(e => e[1] === kind); } };
}
// Put a missile somewhere, pointing somewhere
function place(g, id, at, yaw, pitch, parts, v) {
  const p = g.pl.get(id), m = X.launch(id, p.slot, parts || X.DEFAULT);
  Object.assign(m, { x: at[0], y: at[1], z: at[2], yaw, pitch: pitch || 0, v: v || 60 }); m.fuel = m.s.burn;
  const f = X.forward(m.yaw, m.pitch); m.vx = f[0] * m.v; m.vy = f[1] * m.v; m.vz = f[2] * m.v;
  g.missiles.set(id, m); p.state = 'fly'; return m;
}
const aimAt = (from, to) => [Math.atan2(-(to[0] - from[0]), -(to[2] - from[2])), Math.atan2(to[1] - from[1], hyp(to[0] - from[0], to[2] - from[2]))];

assert.equal(H.MODES.missile.name, 'Missile Mania');
assert.deepEqual(LM.MAP_MODES.missile, ['mmbay']);
{ const d = LM.MAPS.mmbay(); assert.ok(d.spawns.length === 8 && d.theme && d.bounds && LM.MAP_TITLES.mmbay === 'Gannet Bay'); }

if (want('parts')) {
  // every slot changes the missile, in the direction its description says
  const S = p => X.stats(p), base = [1, 1, 1, 1, 0];
  const w = (i, v) => { const p = base.slice(); p[i] = v; return S(p); };
  assert.ok(w(0, 0).top > S(base).top && w(0, 0).hp < S(base).hp && w(0, 2).hp > S(base).hp && w(0, 2).top < S(base).top, 'frames');
  assert.ok(w(1, 0).top > S(base).top && w(1, 0).burn < S(base).burn && w(1, 2).burn > S(base).burn && w(1, 2).top < S(base).top, 'motors');
  assert.ok(w(2, 2).turn > S(base).turn && w(2, 0).turn < S(base).turn && w(2, 2).top < S(base).top && w(2, 0).top > S(base).top, 'fins');
  assert.ok(w(3, 2).hp > w(3, 1).hp && w(3, 1).hp > w(3, 0).hp && w(3, 2).top < w(3, 0).top && w(3, 2).turn < w(3, 0).turn, 'plating is armour, and weight');
  assert.equal(w(4, 0).flares, 3); assert.ok(w(4, 1).boost > 0); assert.ok(w(4, 2).dmg > S(base).dmg * 1.5); assert.ok(w(4, 3).burn > S(base).burn * 1.4);
  for (let c = 0; c < 324; c++) assert.equal(X.code(X.parts(c)), c);
  assert.deepEqual(X.parts(-5), [0, 0, 0, 0, 0]); assert.deepEqual(X.parts('x'), [0, 0, 0, 0, 0]);
  console.log('  parts: dart top', S([0, 0, 2, 0, 1]).top.toFixed(0), 'm/s, bruiser', S([2, 1, 1, 2, 2]).top.toFixed(0), 'm/s');
}

if (want('flight')) {
  // straight and level: a light, fast missile goes further in five seconds than an armoured one
  const run = (parts, i, t = 5) => { const m = X.launch('a', 0, parts); Object.assign(m, { x: 0, y: 80, z: 0, yaw: 0, pitch: 0 }); const x0 = m.z; for (let k = 0; k < t * 60; k++) X.fly(m, i, X.DT); return { m, d: x0 - m.z }; };
  const fast = run([0, 0, 2, 0, 1]), slow = run([2, 1, 1, 2, 2]);
  assert.ok(fast.d > slow.d * 1.3, fast.d + ' vs ' + slow.d);
  near(fast.m.v, X.stats([0, 0, 2, 0, 1]).top, 4, 'reaches its top speed');
  // steering: right turns right, up climbs, and better fins turn more
  const right = run(X.DEFAULT, { turn: 1, pitch: 0 }, 1), up = run(X.DEFAULT, { turn: 0, pitch: 1 }, .5);
  assert.ok(right.m.yaw < -.8 && right.m.x > 5, 'facing north, a right turn heads east');
  assert.ok(up.m.pitch > .4 && up.m.y > 80, 'pitch up climbs');
  const turned = f => run([1, 1, f, 0, 0], { turn: 1, pitch: 0 }, 1).m.yaw;
  assert.ok(turned(2) < turned(1) && turned(1) < turned(0), 'spoilers turn tighter');
  // fuel burns one second a second, then the motor stops and the missile slows and drops
  const m = X.launch('a', 0, [1, 0, 1, 0, 0]); Object.assign(m, { x: 0, y: 120, z: 0, pitch: 0 });
  for (let k = 0; k < 60; k++) X.fly(m, null, X.DT); near(m.fuel, X.stats(m.parts).burn - 1, .02, 'fuel');
  for (let k = 0; k < 6 * 60; k++) X.fly(m, null, X.DT); assert.equal(m.fuel, 0);
  const v = m.v; for (let k = 0; k < 60; k++) X.fly(m, null, X.DT); assert.ok(m.v < v && m.pitch < 0 && m.dead > .9, 'no fuel, no thrust');
  // the booster doubles thrust while it lasts
  const b = X.launch('a', 0, [1, 1, 1, 0, 1]); Object.assign(b, { y: 80, pitch: 0, boostT: 2 }); const nb = X.launch('a', 0, [1, 1, 1, 0, 1]); Object.assign(nb, { y: 80, pitch: 0 });
  for (let k = 0; k < 60; k++) { X.fly(b, null, X.DT); X.fly(nb, null, X.DT); } assert.ok(b.v > nb.v + 8);
  // the whole thing in a game: launching, out of fuel, the ground, the water and the edge of the range
  const q = quiet(2); q.inp.get('p0').launch = 1; q.step(); q.inp.get('p0').launch = 0;
  assert.equal(q.g.pl.get('p0').state, 'fly'); assert.equal(q.ev('launch').length, 1);
  q.inp.get('p0').launch = 1; q.step(); assert.equal(q.ev('launch').length, 1, 'one at a time'); q.inp.get('p0').launch = 0;
  const how = (at, yaw, pitch, parts) => { const t = quiet(2); place(t.g, 'p0', at, yaw, pitch, parts); t.step(1200); return t.ev('boom')[0][7]; };
  assert.equal(how([0, 130, 0], 0, -1.2), 'ground');
  assert.equal(how([-85, 30, 25], 0, -1.2), 'water', 'the lake');
  assert.equal(how([0, 40, 160], Math.PI, -.6), 'water', 'the sea');
  assert.equal(how([0, 200, 200], Math.PI, .2), 'range');
  assert.equal(how([-40, 135, -60], 0, .9, [1, 0, 0, 0, 0]), 'fuel', 'burns out high up');
  const t = quiet(2); t.step(); place(t.g, 'p0', [0, 120, 0], 0, 0); t.step(30); assert.equal(t.g.pl.get('p0').state, 'fly');
  t.g.missiles.get('p0').fuel = 0; t.g.missiles.get('p0').dead = X.W.burnout + 1; t.step(); assert.equal(t.g.pl.get('p0').state, 'cool');
  t.step(X.W.cool * 60 + 2); assert.equal(t.g.pl.get('p0').state, 'ready', 'the next one is ready after the cooldown');
  // detonate where you are
  const d = quiet(2); place(d.g, 'p0', [0, 120, 0], 0, 0); d.inp.get('p0').det = 1; d.step(); assert.equal(d.ev('boom')[0][7], 'det');
  // the bridge over the canyon is solid
  const B = X.BRIDGE; assert.ok(X.blocked(B[0], B[1], B[2], 0) && !X.blocked(B[0], B[1] + 6, B[2], 0));
  console.log('  flight: five seconds flies', fast.d.toFixed(0), 'm against', slow.d.toFixed(0), 'm');
}

if (want('hits')) {
  // a direct hit does warhead × speed damage; while the target flies its own missile it takes a quarter more
  const q = quiet(2), A = q.g.pl.get('p0'), Bk = q.g.pl.get('p1'), T = [Bk.x, Bk.y + 3, Bk.z];
  const from = [T[0] - 25, T[1] + 2, T[2] + 25], [yaw, pitch] = aimAt(from, T);
  const m = place(q.g, 'p0', from, yaw, pitch, [1, 1, 1, 0, 2], 60); const want = m.s.dmg * (.65 + .35 * Math.min(1.4, 60 / 60));
  q.step(60);
  const boom = q.ev('boom')[0]; assert.equal(boom[7], 'bunker'); assert.equal(boom[8], 'p1');
  const v = q.ev('hit')[0]; assert.equal(v[3], 'p1'); near(v[4], want, 3, 'damage');
  near(Bk.hp, q.g.hm - want, 3, 'bunker health'); near(A.dealt, want, 3, 'credited');
  // shutters open: the same hit on a bunker whose missile is up
  const e = quiet(2), E1 = e.g.pl.get('p1'); place(e.g, 'p1', [0, 140, 0], 0, 0); const m2 = place(e.g, 'p0', from, yaw, pitch, [1, 1, 1, 0, 2], 60); void m2; e.step(60);
  near(e.ev('hit').find(h => h[3] === 'p1')[4], want * X.W.exposed, 3, 'exposed');
  void E1;
  // a near miss still hurts, less
  const n = quiet(2), N = n.g.pl.get('p1'), miss = [N.x + 12, X.floor(N.x + 12, N.z) + .2, N.z];
  place(n.g, 'p0', [miss[0], miss[1] + 20, miss[2]], 0, -1.35, [1, 1, 1, 0, 0], 40); n.step(120);
  const splash = n.ev('hit').find(h => h[3] === 'p1'); assert.ok(splash && splash[4] > 2 && splash[4] < want * .6, 'splash ' + (splash && splash[4]));
  // enough hits and the bunker is gone: out, the last one standing wins
  const k = quiet(3), K = k.g.pl.get('p2');
  K.hp = 5; const kf = [K.x - 20, K.y + 4, K.z], [ky, kp] = aimAt(kf, [K.x, K.y + 3, K.z]); place(k.g, 'p1', kf, ky, kp); k.step(60);
  assert.ok(K.out && k.g.pl.get('p1').kills === 1 && k.ev('down')[0][3] === 'p2' && k.ev('down')[0][4] === 'p1');
  assert.ok(!k.g.result, 'two left');
  k.g.pl.get('p0').hp = 1; k.g.hurtBunker(k.g.pl.get('p0'), 50, 'p1'); k.step();
  assert.deepEqual(k.g.result, { winner: 'p1' }); assert.deepEqual(k.g.standing(), ['p1', 'p0', 'p2']);
  // the clock runs out: most damage dealt wins
  const c = quiet(3, { time: 1 }); c.g.pl.get('p2').dealt = 40; c.g.pl.get('p0').dealt = 10; c.step(70);
  assert.deepEqual(c.g.result, { winner: 'p2' });
  // leaving destroys your bunker and your missile
  const l = quiet(3); place(l.g, 'p0', [0, 120, 0], 0, 0); l.g.leave('p0'); assert.ok(l.g.pl.get('p0').out && !l.g.missiles.size);
  console.log('  hits: direct', want.toFixed(0), 'near miss', splash[4], 'exposed', (want * X.W.exposed).toFixed(0));
}

if (want('defence')) {
  // An incoming missile flying straight at a bunker from 260 m away
  function raid(def, parts, input, opts) {
    const q = quiet(2), D = q.g.pl.get('p1'); D.def = X.DEFS.findIndex(d => d.key === def);
    const T = [D.x, D.y + 3, D.z];
    // the first direction with a clear run in, inside the range
    let from = null;
    for (let k = 0; k < 72 && !from; k++) { const a = k * Math.PI / 36, f = [T[0] + Math.cos(a) * 260, T[1] + 30, T[2] + Math.sin(a) * 260]; if (Math.abs(f[0]) < 210 && Math.abs(f[2]) < 210 && X.sight(...f, ...T)) from = f; }
    const [yaw, pitch] = aimAt(from, T);
    const m = place(q.g, 'p0', from, yaw, pitch, parts, 55); m.fuel = 30;
    for (let s = 0; s < 8 * 60 && q.g.missiles.has('p0'); s++) { if (input) input(q, D, m); q.step(); }
    return { q, D, m, how: (q.ev('boom').find(e => e[3] === 'p0') || [])[7] };
  }
  const aim = (q, D, m) => { const i = q.inp.get('p1'), [ay, ap] = X.lead(D, m, X.W.flak.speed); i.ay = ay; i.ap = ap; i.fire = 1; };
  // flak, aimed with the lead, shoots it down; held fire is five shots a second
  const f = raid('flak', [1, 1, 1, 1, 0], aim);
  assert.equal(f.how, 'shot'); assert.equal(f.D.downs, 1); assert.ok(f.q.ev('struck').length >= 2, 'several hits');
  const fires = f.q.ev('fire').map(e => e[2]); near((fires.length - 1) / (fires.at(-1) - fires[0]), 1 / X.W.flak.every, .3, 'rate');
  // nobody at the gun, nothing fires: flying your own missile leaves the flak gun idle unless you switch to it
  const idle = raid('flak', [1, 1, 1, 1, 0], (q, D, m) => { aim(q, D, m); q.inp.get('p1').turn = 1; if (D.state !== 'fly') { place(q.g, 'p1', [0, 140, -100], Math.PI / 2, 0).fuel = 99; } });
  assert.equal(idle.how, 'bunker', 'the gun is idle while you fly'); assert.equal(idle.q.ev('fire').length, 0);
  const manned = raid('flak', [1, 1, 1, 1, 0], (q, D, m) => { aim(q, D, m); q.inp.get('p1').man = 1; if (D.state !== 'fly') place(q.g, 'p1', [0, 140, -100], Math.PI / 2, 0).fuel = 99; });
  assert.equal(manned.how, 'shot', 'switched to the gun: it fires, and your missile holds its course');
  // the auto turret shoots it down on its own; a heavy one gets through
  const a = raid('auto', [0, 1, 1, 0, 0]); assert.equal(a.how, 'shot', 'auto turret vs a light missile');
  assert.ok(a.q.ev('fire').every(e => e[5] === 1)); assert.ok(a.q.ev('fire').length >= 3);
  const tank = raid('auto', [2, 1, 1, 2, 0]); assert.equal(tank.how, 'bunker', 'auto turret is weaker'); assert.ok(tank.m.hp < tank.m.s.hp, 'but it scratched it');
  // terrain hides you from the turret
  const q = quiet(2), D = q.g.pl.get('p1'); D.def = 1; const hid = place(q.g, 'p0', [-30, 60, -80], 0, 0); hid.fuel = 99; void hid;
  assert.equal(q.g.spot(D, 400), null, 'the massif is in the way');
  // heat-seekers kill a fragile dart that has no flares...
  const s = raid('seeker', [0, 1, 1, 0, 1]); assert.equal(s.how, 'shot'); assert.ok(s.q.ev('seeker').length >= 1);
  // ...and flares pull them off
  const fl = raid('seeker', [0, 1, 1, 0, 0], (q, D, m) => { const i = q.inp.get('p0'); i.flare = q.g.seekers.some(z => z.tgt === m.id && !z.flare && hyp(z.x - m.x, z.y - m.y, z.z - m.z) < 50) ? 1 : 0; });
  assert.equal(fl.how, 'bunker', 'flares save it'); assert.ok(fl.q.ev('flare').length >= 1 && fl.q.ev('pop').length >= 1);
  // lag compensation: a shell fired by someone who sees the world 0.2 s late is judged against where they saw the
  // missile, not where it is now; the same shot with no lag misses behind it
  const lagShot = lag => {
    const lc = quiet(2), L = lc.g.pl.get('p1'); L.def = 0; L.lag = lag;
    const lm = place(lc.g, 'p0', [L.x - 100, L.y + 30, L.z + 40], 0, 0, [1, 1, 1, 2, 0], 60); lm.fuel = 30;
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
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: M.pack(X.blankInput(), [0, 0, 0, 0], M.loadout(X.DEFAULT, 0)) });
  H.tick(hs, ros, .05); for (let i = 0; i < bots; i++) H.addBot(hs); H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(g.hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; } };
  return g;
}
const input = (o, counts, lo) => { const i = Object.assign(X.blankInput(), o); return [...M.pack(i, counts || [0, 0, 0, 0], lo === undefined ? M.loadout(X.DEFAULT, 0) : lo), o.seq || 1]; };

if (want('mode')) {
  { // build phase: parts and defence come from the input; everyone ready skips the clock
    const g = game(2, 1), { hs, ros } = g; assert.equal(hs.ph, 'pre'); assert.equal(hs.rem, 30);
    ros.get('p0').bi = input({ ready: 1 }, null, M.loadout([0, 0, 2, 0, 1], 2)); g.step();
    const P0 = hs._.missile.m.pl.get('p0'); assert.deepEqual(P0.parts, [0, 0, 2, 0, 1]); assert.equal(P0.def, 2);
    assert.equal(hs.ph, 'pre', 'one of two is ready');
    ros.get('p1').bi = input({ ready: 1 }); g.step(); g.step(); assert.equal(hs.ph, 'play', 'all ready');
    ros.get('p0').bi = input({}, null, M.loadout([1, 1, 1, 1, 0], 0)); g.step(); assert.equal(P0.def, 2, 'the defence is locked once the round starts');
    assert.equal(Object.values(hs.pl).filter(p => p.t === 'f').length, 3);
  }
  { // a quick tap between two updates still counts once, and nonsense is ignored
    const q = M.blankFeed(); M.feed(q, input({})); M.feed(q, input({}, [1, 0, 0, 0])); M.feed(q, input({}, [1, 0, 0, 0]));
    assert.deepEqual(q.pend, [1, 0, 0, 0]); assert.equal(M.read(q).launch, 1); assert.equal(M.read(q).launch, 0);
    const was = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0, 0], [0, 0, Infinity, 0, 0, 0, 0], {}]) M.feed(q, bad); assert.equal(JSON.stringify(q), was);
    M.feed(q, [0, 9999, -9999, 0, 99999, 99999, 999999]); const r = M.read(q);
    assert.ok(r.turn === 1 && r.pitch === -1 && Math.abs(r.ay) <= Math.PI && r.ap <= 1.6 && r.def < X.DEFS.length);
  }
  { // a guest launches with a tap, steers, and their page going quiet lets go of the stick
    const g = game(2, 0, { rounds: 1 }), { hs, ros } = g; g.until(() => hs.ph === 'play', 31);
    ros.get('p1').bi = input({}, [1, 0, 0, 0]); g.step();
    const m = hs._.missile.m.missiles.get('p1'); assert.ok(m, 'launched');
    ros.get('p1').bi = input({ turn: 1 }, [1, 0, 0, 0]); const y = m.yaw; g.step(); assert.ok(m.yaw < y, 'turns');
    ros.get('p1').bi = null; g.step(); g.step(); const y2 = m.yaw; g.step(); near(m.yaw, y2, 1e-9, 'quiet page, straight on');
    const out = H.pub(hs); assert.ok(out.mm.m.some(a => a[0] === 'p1')); assert.ok(out.mm.e.some(e => M.KINDS[e[1]] === 'launch')); assert.ok(!('_' in out));
    assert.ok(out.rem > 200 && out.rem <= 240, 'the clock is the round’s ' + out.rem);
  }
  { // lag: a page sends the match time it shows with each new input number
    const g = game(2, 0), { hs, ros } = g; g.until(() => hs.ph === 'play', 31); g.step();
    const m = hs._.missile.m, t = m.t;
    ros.get('p1').bi = [...input({}).slice(0, 7), 7, Math.round((t - .15) * 1000)]; g.step();
    near(m.pl.get('p1').lag, 9, 1, 'steps behind'); ros.get('p1').bi = [...input({}).slice(0, 7), 8, Math.round((m.t - 9) * 1000)]; g.step(); assert.equal(m.pl.get('p1').lag, 21, 'capped');
    ros.get('p1').bi = [...input({}).slice(0, 7), 9]; g.step(); assert.equal(m.pl.get('p1').lag, 0, 'no time sent, none');
  }
  { // the round ends, points are shared out and the match ends
    const g = game(2, 2, { rounds: 2 }), { hs } = g; g.until(() => hs.ph === 'play', 31);
    const m = hs._.missile.m, ids = [...m.pl.keys()], [w, a, b, c] = [ids[0], ids[1], ids[2], ids[3]];
    m.hurtBunker(m.pl.get(c), 999, w); m.hurtBunker(m.pl.get(b), 999, a); m.hurtBunker(m.pl.get(a), 999, w); g.step(); g.step();
    assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'm:' + w);
    assert.equal(hs.pl[w].sc, 5 + 2); assert.equal(hs.pl[a].sc, 3 + 1); assert.equal(hs.pl[b].sc, 2); assert.equal(hs.pl[c].sc, 1);
    assert.ok(hs.ev.some(e => e[1] === 'k' && e[2] === c && e[3] === w), 'kill feed');
    assert.ok(g.until(() => hs.rd === 2, 12) > 0); hs._.missile.m.end(''); g.until(() => hs.ph === 'lobby', 40);
    const rows = hs.results.rows; assert.equal(rows.length, 4); assert.ok(rows.every((r, i) => !i || rows[i - 1].sc >= r.sc), 'final scores in order'); assert.ok(rows.find(r => r.id === w).sc >= 7); assert.ok(!hs.mm);
  }
  { // someone leaves: their bunker is gone and the other one wins
    const g = game(2, 0), { hs, ros } = g; g.until(() => hs.ph === 'play', 31); ros.delete('p1'); g.step(); g.step();
    assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'm:p0');
  }
  { // nine people: eight bunkers, the ninth plays next round
    const g = game(9, 0), { hs } = g, playing = Object.keys(hs.pl).filter(id => hs.pl[id].t === 'f');
    assert.equal(playing.length, 8); assert.equal(new Set([...hs._.missile.m.pl.values()].map(p => p.slot)).size, 8);
    const sat = Object.keys(hs.pl).find(id => !hs.pl[id].t); g.until(() => hs.ph === 'play', 31); hs._.missile.m.end(''); g.step(); g.until(() => hs.rd === 2, 12); assert.equal(hs.pl[sat].t, 'f');
  }
  console.log('  mode: build phase, input, lag, scoring, leaving and the bench');
}

if (want('host')) {
  // a new host carries on from the published state
  const g = game(1, 3); g.until(() => g.hs.ph === 'play', 31);
  g.until(() => g.hs._.missile.m.missiles.size >= 2 && g.hs._.missile.m.seekers.length + g.hs._.missile.m.flares.length >= 0, 30);
  for (let i = 0; i < 40; i++) g.step();
  const old = g.hs._.missile.m, wire = JSON.parse(JSON.stringify(H.pub(g.hs)));
  g.hs = H.fix(wire); g.hs._.missile = null; g.step(); const m = g.hs._.missile.m;
  assert.notEqual(m, old); near(m.left, old.left, .2, 'clock');
  for (const p of old.pl.values()) { const q = m.pl.get(p.id); assert.ok(q && q.hp === Math.ceil(p.hp) && q.out === p.out && q.slot === p.slot && q.def === p.def, p.id); near(q.dealt, p.dealt, 1, 'dealt'); }
  for (const a of old.missiles.values()) { const b = m.missiles.get(a.id); if (!b) continue; assert.ok(hyp(a.x - b.x, a.y - b.y, a.z - b.z) < 6, 'missile ' + a.id); assert.deepEqual(b.parts, a.parts); }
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
  const g = game(1, 3, { rounds: 1 }); assert.ok(g.until(() => g.hs.ph === 'lobby', 330) > 0, 'a whole match'); assert.equal(g.hs.results.rows.length, 4);
  Math.random = random;
  console.log('  bots:', hits, 'hits,', shot, 'shot down,', crashes, 'crashes of', total, 'missiles');
}

if (want('size')) {
  // the biggest snapshot still fits the presence budget (4 KB), with eight players and everything flying
  let big = 0, mm = 0, cost = 0, steps = 0;
  const g = game(1, 7, { rounds: 1 });
  g.hs.pl.p0 && (g.ros.get('p0').bi = input({ ready: 1 }, null, M.loadout(X.DEFAULT, 1)));
  for (let i = 0; i < 2400; i++) {
    const W = g.hs._.missile, t0 = performance.now(); g.step(); if (W && g.hs.ph === 'play') { cost += performance.now() - t0; steps++; }
    if (i % 5 === 0 && g.hs.mm !== undefined || true) { const out = H.pub(g.hs); if (out.mm) { big = Math.max(big, JSON.stringify(out).length); mm = Math.max(mm, JSON.stringify(out.mm).length); } }
    if (g.hs.ph !== 'play' && g.hs.ph !== 'pre') break;
  }
  assert.ok(mm < 4000, 'snapshot ' + mm + ' bytes'); assert.ok(big < 9000, 'state ' + big + ' bytes');
  // a step at 60 Hz: the game loop runs three per 50 ms tick
  const per = cost / Math.max(1, steps) / 3;
  assert.ok(per < 1, per + ' ms a step');
  console.log('  size: biggest snapshot', mm, 'bytes, whole state', big, 'bytes, about', per.toFixed(3), 'ms a step with 8 players');
}
console.log('missile: parts, flight, hits, defences, rounds, input, host change, bots and snapshot size');
