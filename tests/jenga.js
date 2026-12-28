'use strict';
// Chaos Jenga: tower physics, launching, survivor movement, rules, votes, snapshots, a change of host and bot matches.
// Needs the Rapier package, like tests/brawl.js. Add `physics`, `rules` or a map key (jclassic ...) to run one part.
const assert = require('assert').strict;
let R;
try { R = require('@dimforge/rapier3d-compat'); } catch (e) {
  console.log('jenga: skipped (install @dimforge/rapier3d-compat to run it)');
  process.exit(0);
}
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, RAPIER: R, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM;
let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['guesswho', 'modes', 'brawl/sim', 'jenga/sim', 'jenga/maps', 'jenga/mode']) require('../src/' + f + '.js');
const H = LM.H, J = LM.Jenga, S = J.S, X = LM.jenga;

const keys = (i, n) => X.packInput(Object.assign(J.blank(), i), n || [0, 0, 0]);
function game(people, bots, map, cfg) {
  const hs = H.newState('trash'), ros = new Map();
  H.setMap(hs, map); Object.assign(hs.cfg.trash, cfg);
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i % 10, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, ji: keys({}) });
  for (let i = 0; i < bots; i++) H.addBot(hs);
  H.tick(hs, ros, .05);
  H.setMap(hs, map); H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; },
    W: () => hs._.jenga, role: t => Object.keys(hs.pl).filter(id => hs.pl[id].t === t), go() { g.step(); hs.rem = 0; g.step(); assert.equal(hs.ph, 'play'); } };
  return g;
}
const run = (sim, sec, f) => { for (let i = 0; i < sec * 60; i++) { if (f) f(i); sim.step(); } };
const near = (a, b, e, why) => assert.ok(Math.abs(a - b) <= e, why + ': ' + a + ' is not ' + b);
const lift = sim => sim.men.values().next().value;

function physics() {
  { // 41 blocks, no middle block at the bottom, and the same seed builds the same tower
    const t = J.tower(5); assert.equal(t.length, S.layers * 3 - 1);
    assert.deepEqual(t, J.tower(5)); assert.notDeepEqual(t, J.tower(6));
    assert.ok(!t.some(k => k[1] < S.H && Math.abs(k[2]) < 1), 'the escape tunnel is open');
  }
  { // the wire: what goes in comes out
    const q = [.5, -.5, .5, -.5], k = [200, 3, -12.34, 27.5, 3.21, ...q], [o] = J.unpackBlocks(J.packBlocks([k]));
    assert.deepEqual(o.slice(0, 2), [200, 3]); k.slice(2, 5).forEach((v, i) => near(o[i + 2], v, .006, 'position'));
    near(Math.abs(q.reduce((n, v, i) => n + v * o[i + 5], 0)), 1, 1e-4, 'turn');
    const [s] = J.unpackShots(J.packShots([[7, 3, 1, 2, 3, 0, 0, 0, 1, -12.5, 4, 30]])); assert.deepEqual([s[0], s[1], ...s.slice(9)], [7, 3, -12.5, 4, 30]);
    const m = J.unpackMan(J.packMan([1.5, 29.4, -2, -1, 5, 7.2, -9])); near(m[0], 1.5, .006, 'man'); near(Math.cos(m[3]), Math.cos(-1), .02, 'yaw'); assert.equal(m[4], 5); near(m[6], -9, .2, 'fall speed');
    for (const bad of [null, 5, '!!', 'AAAA']) { assert.deepEqual(J.unpackBlocks(bad), []); assert.equal(J.unpackMan(bad), null); }
  }
  { // aiming: the ray meets the near face, and the shot lands where it pointed
    const sim = new J.Sim(R, 'jclassic', 5); sim.car = [3, 12];
    for (const [yaw, pitch] of [[.08, -.1], [.1, .2], [0, -.35]]) {
      const at = J.aim(sim.list(), sim.car, yaw, pitch); assert.ok(at.id >= 0 && at.p[2] > 4 && at.p[2] < 6, 'hits the near face');
    }
    assert.equal(J.aim(sim.list(), sim.car, 1, 0).id, -1, 'a miss is a miss');
    for (const world of J.MAPS) {
      const g = J.WORLDS[world].g, a = [0, 10, 26], p = [2, 4, 4.6], v = J.lob(a, p, 40, g), t = (p[2] - a[2]) / v[2];
      near(a[1] + v[1] * t - g * t * t / 2, p[1], .01, world + ' drop is allowed for'); near(a[0] + v[0] * t, p[0], .01, world + ' sideways');
    }
    sim.free();
  }
  { // feet: walking speed, sprinting, jump height, and nobody slides around on their own
    const jumps = {};
    for (const map of J.MAPS) {
      const sim = new J.Sim(R, map, 5), m = sim.addMan('a', [-3.4, S.top + .05, 0]); run(sim, .6); const y = sim.feet(m)[1]; near(y, S.top, .06, 'stands on top');
      m.in.mx = 1; run(sim, 1); near(m.spd, S.walk, .5, map + ' walks'); m.in.mx = 0; run(sim, 1.2); assert.ok(m.spd < .3, map + ' stops');
      const x = sim.feet(m)[0]; run(sim, 2); near(sim.feet(m)[0], x, .05, map + ' stays put');
      let top = 0; m.in.jump = 1; run(sim, 2.5, i => { top = Math.max(top, sim.feet(m)[1] - y); if (i) m.in.jump = 0; }); jumps[map] = top;
      near(sim.feet(m)[1], y, .06, map + ' lands again'); sim.free();
    }
    assert.ok(jumps.jclassic > 1.1 && jumps.jclassic < 1.7, 'jump ' + jumps.jclassic); assert.ok(jumps.jmoon > jumps.jclassic * 1.6, 'moon jumps float');
    const slide = map => { const sim = new J.Sim(R, map, 5), m = sim.addMan('a', [-4, S.top + .05, 0]); m.in.mx = 1; run(sim, 1); const x = sim.feet(m)[0]; m.in.mx = 0; run(sim, 1); const d = sim.feet(m)[0] - x; sim.free(); return d; };
    assert.ok(slide('jwinter') > slide('jclassic') * 2.5, 'ice slides');
  }
  { // people are solid: walking into somebody pushes them along, and off
    const sim = new J.Sim(R, 'jclassic', 5), a = sim.addMan('a', [2.6, S.top + .05, 0]), b = sim.addMan('b', [3.6, S.top + .05, 0]); run(sim, .4);
    a.in.mx = 1; a.in.run = 1; let fell = false; run(sim, 3, () => { fell = fell || sim.events.some(e => e.t === 'fall' && e.who === 'b'); }); assert.ok(fell, 'crowded off the edge'); assert.ok(sim.feet(b)[1] < 0); sim.free();
  }
  { // cracked blocks: one hard hit cracks, the next snaps, and standing on one breaks it
    const sim = new J.Sim(R, 'jclassic', 5), k = [...sim.blocks.values()].pop(); sim.harm(k); assert.equal(k.st, 1); sim.harm(k); assert.equal(k.st, 1, 'one hit counts once');
    const p = k.body.translation(), m = sim.addMan('a', [p.x, S.top + .05, p.z]); let t = 0; run(sim, 4, () => { if (sim.blocks.has(k.id)) t++; });
    assert.ok(!sim.blocks.has(k.id) && t > 90 && t < 200, 'gave way after ' + t / 60 + ' s'); assert.equal(sim.blocks.size, S.layers * 3, 'two halves instead of one'); assert.ok(sim.events.some(e => e.t === 'snap'));
    sim.free();
  }
  { // every prop flies, hits the tower, and is cleaned up
    for (const [i, d] of J.PROPS.entries()) {
      const sim = new J.Sim(R, 'jclassic', 5); sim.car = [0, 14];
      assert.ok(sim.launch(i, 0, -.15, 1)); assert.equal(sim.launch(i, 0, -.15, 1), null, 'reloading'); near(sim.cool, d.cool, .001, 'reload time');
      let hit = false; run(sim, 2, () => { hit = hit || [...sim.shots.values()].some(s => s.said !== undefined); }); assert.ok(hit, d.n + ' reaches the tower');
      for (let n = 0; n < 14; n++) { sim.cool = 0; sim.launch(i, .5, .3, 1); } assert.ok(sim.shots.size <= S.maxProps); run(sim, S.propLife + .1); assert.equal(sim.shots.size, 0); sim.free();
    }
    assert.ok(new Set(J.PROPS.map(d => d.m + ':' + d.size)).size === J.PROPS.length, 'all different');
  }
  console.log('jenga physics OK');
}

function idle() { // nothing moves by itself, with a full house on top
  for (const map of J.MAPS) {
    const sim = new J.Sim(R, map, 9); for (let i = 0; i < 23; i++) sim.addMan('p' + i, [(i % 5 - 2) * 1.7, S.top + .05, (Math.floor(i / 5) - 2) * 1.7]);
    const was = sim.list(); run(sim, 12); sim.list().forEach((k, i) => assert.ok(Math.hypot(k[2] - was[i][2], k[3] - was[i][3], k[4] - was[i][4]) < .08, map + ' tower drifts'));
    for (const m of sim.men.values()) near(sim.feet(m)[1], S.top, .1, map + ' everybody still on top'); sim.free();
  }
  for (const [map, id] of [['jclassic', 0], ['jmoon', 2], ['jvolcano', 3], ['jwinter', 0]]) { // hammer the base and the lot comes down
    const sim = new J.Sim(R, map, 9), men = Array.from({ length: 6 }, (_, i) => sim.addMan('p' + i, [(i % 3 - 1) * 2, S.top + .05, (i > 2) * 2 - 1]));
    sim.car = [0, 3]; let n = 0; for (; n < 14 && men.some(m => !m.out); n++) { sim.cool = 0; sim.launch(id, (n % 3 - 1) * .09, -.13, 1); run(sim, 2.2); }
    assert.ok(men.every(m => m.out), map + ' still standing'); assert.ok(n > 1, map + ' should take more than one hit'); sim.free();
  }
  console.log('jenga towers OK');
}

function rules() {
  { // roles, spawns, and shots only after Go
    const g = game(4, 0, 'jclassic'), { hs, ros } = g; g.step();
    const [boss] = g.role('boss'), vs = g.role('v'); assert.equal(vs.length, 3); assert.equal(H.MODES.trash.name, 'Chaos Jenga');
    const fire = () => { ros.get(boss).ji = keys({ fire: 1, pitch: -.1 }, [0, 1, 0]); for (let i = 0; i < 12; i++) g.step(); ros.get(boss).ji = keys({ pitch: -.1 }, [0, 1, 0]); g.step(); };
    fire(); assert.equal(g.W().sim.shots.size, 0, 'no shots in the countdown'); hs.rem = 0; g.step(); assert.equal(hs.ph, 'play');
    const v0 = ros.get(vs[0]); v0.ji = keys({ fire: 1 }, [0, 1, 0]); g.step(); v0.ji = keys({}, [0, 1, 0]); g.step(); assert.equal(g.W().sim.shots.size, 0, 'survivors cannot fire');
    ros.get(boss).ji = keys({}, [0, 1, 0]); g.step(); fire(); assert.equal(g.W().sim.shots.size, 1, 'one shot'); assert.equal(hs.pl[boss].shots, 1);
    g.W().sim.cool = 0; ros.get(boss).ji = keys({}, [0, 2, 0]); g.step(); g.step(); assert.equal(g.W().sim.shots.size, 2, 'a quick tap between updates still fires');
    const y = g.W().sim.car[1]; ros.get(boss).ji = keys({ mz: 1, mx: -1 }, [0, 2, 0]); for (let i = 0; i < 20; i++) g.step(); assert.ok(g.W().sim.car[1] > y + 3 && g.W().sim.car[0] < -3, 'the launcher climbs and slides');
    for (let i = 0; i < 100; i++) g.step(); near(Math.hypot(...[g.W().sim.car[0] + S.car.x]), 0, .01, 'stays on its rail'); assert.ok(g.W().sim.car[1] <= S.car.y1);
    // nonsense from the network is ignored, and a page that goes quiet lets go
    const q = g.W().feeds.get(vs[0]), before = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0, 0], {}]) X.feed(q, bad); assert.equal(JSON.stringify(q), before);
    X.feed(q, [0, 999, 999, 0, 0, 0, 99]); assert.ok(Math.hypot(q.cur.mx, q.cur.mz) < 1.001); assert.equal(q.cur.prop, 0); v0.ji = null; g.step(); assert.equal(q.cur.mx, 0);
  }
  { // falling puts you out on the island, pays the attacker, and the last one down ends the round
    const g = game(3, 0, 'jclassic'), { hs } = g; g.go(); const [boss] = g.role('boss'), [a, b] = g.role('v'), W = g.W();
    W.sim.place(W.sim.men.get(a), [12, 5, 0]); assert.ok(g.until(() => hs.pl[a].al === 0, 6) >= 0); assert.equal(hs.pl[boss].sc, 1); assert.equal(hs.ph, 'play');
    const e = hs.ev.find(e => e[1] === 'k'); assert.deepEqual([e[2], e[3], e[7]], [a, boss, 'fall']); assert.ok(W.sim.men.get(a).isle); g.until(() => 0, 1); near(W.sim.feet(W.sim.men.get(a))[1], S.island.y, .1, 'waits on the island');
    W.sim.place(W.sim.men.get(b), [12, 5, 0]); assert.ok(g.until(() => hs.ph === 'end', 6) >= 0); assert.equal(hs.win, 'boss'); assert.deepEqual(hs.jt, [0, 1]); assert.equal(hs.pl[boss].sc, 2);
  }
  { // before Go a fall costs nothing
    const g = game(2, 0, 'jvolcano'), { hs } = g; g.step(); const [v] = g.role('v'), W = g.W(); W.sim.place(W.sim.men.get(v), [9, 2, 0]); g.until(() => 0, 2); assert.equal(hs.pl[v].al, 1); near(W.sim.feet(W.sim.men.get(v))[1], S.top, .2, 'back on top');
  }
  { // the escape hole wins at once, for everybody still up
    const g = game(4, 0, 'jclassic'), { hs, ros } = g; g.go(); const [a, b, c] = g.role('v'), W = g.W();
    W.sim.place(W.sim.men.get(a), [4, .1, 0]); ros.get(a).ji = keys({ mx: -1 }); const t = g.until(() => hs.ph === 'end', 5); assert.ok(t > 0 && hs.rem > 1, 'walks the tunnel into the hole'); assert.equal(hs.win, 'v'); assert.equal(H.pub(hs).jo, 'hole');
    assert.deepEqual([a, b, c].map(id => hs.pl[id].sc), [5, 3, 3]); assert.ok(hs.ev.some(e => e[1] === 'je' && e[2] === a)); assert.equal(hs.pl[a].al, 1, 'escaping is not dying'); assert.deepEqual(hs.jt, [1, 0]);
  }
  { // time, a missing attacker, and somebody who joins late
    const g = game(3, 0, 'jclassic'), { hs, ros } = g; g.go(); ros.set('late', { pid: 'late', name: 'Late', cl: 7, p: null, a: null, ji: null }); g.step(); assert.equal(hs.pl.late.al, 0); assert.ok(g.W().sim.men.get('late').isle);
    hs.rem = .01; g.step(); assert.equal(hs.win, 'v'); assert.equal(H.pub(hs).jo, 'time');
    const k = game(3, 0, 'jclassic'); k.go(); k.ros.delete(k.role('boss')[0]); k.step(); assert.equal(k.hs.win, 'v'); assert.equal(k.hs.jo, 'left');
  }
  { // votes pick the next map: the most wins, a tie follows the rotation, no votes changes nothing. Everybody waits on the island.
    const g = game(4, 1, 'jclassic', { rounds: 4 }), { hs, ros } = g, [boss] = g.role('boss'); g.go(); const planned = hs.rotation[0]; hs.rem = .01; g.step(); assert.equal(hs.ph, 'end'); assert.ok(hs.rem > 11); assert.equal(hs.rotation[0], planned);
    ros.get('p0').jv = 'jwinter'; ros.get('p1').jv = 'jwinter'; ros.get('p2').jv = 'jmoon'; ros.get('p3').jv = 'nonsense'; g.step(); assert.deepEqual(hs.jv, { jwinter: 2, jmoon: 1 }); assert.equal(hs.rotation[0], 'jwinter');
    ros.get('p3').jv = 'jmoon'; g.step(); assert.ok(['jwinter', 'jmoon'].includes(hs.rotation[0])); ros.get('p0').jv = 'jclassic'; ros.get('p1').jv = 'jclassic'; ros.get('p2').jv = 'jclassic'; ros.get('p3').jv = null; g.step(); assert.equal(hs.rotation[0], 'jclassic', 'the same map again, if that is what they want');
    assert.ok(g.until(() => hs.rem < 7, 8) >= 0); assert.ok([...g.W().sim.men.values()].every(m => m.isle)); assert.equal(g.W().sim.men.size, 5, 'the attacker too');
    assert.ok(g.until(() => hs.rd === 2, 14) >= 0); assert.equal(hs.map, 'jclassic'); assert.notEqual(g.role('boss')[0], boss, 'a new attacker'); assert.deepEqual(hs.jv, {});
    // and in the lobby, before the first round
    H.toLobby(hs); for (const r of ros.values()) r.jv = 'jvolcano'; g.step(); assert.equal(hs.mp, 'jvolcano'); assert.ok(!('jb' in H.pub(hs))); assert.deepEqual(H.pub(hs).jt, [1, 0], 'win counts stay'); H.start(hs, ros); assert.equal(hs.map, 'jvolcano');
    H.setMode(hs, 'ph'); assert.ok(!Object.keys(H.pub(hs)).some(k => /^j[a-z]$/.test(k)), 'nothing leaks into other games');
  }
  { // everybody attacks once per lap
    const g = game(4, 0, 'jclassic', { rounds: 10 }), { hs } = g, seen = []; for (let r = 0; r < 4; r++) { g.step(); seen.push(g.role('boss')[0]); hs.rem = 0; hs.ph = 'end'; g.step(); } assert.equal(new Set(seen).size, 4);
  }
  { // 24 play and the rest watch, inside the relay's budget
    const g = game(26, 0, 'jclassic'), { hs } = g; g.go(); assert.equal(g.role('boss').length, 1); assert.equal(g.role('v').length, 23); assert.equal(g.role('').length, 2);
    const [boss] = g.role('boss'); for (let i = 0; i < 9; i++) { g.W().sim.cool = 0; g.W().sim.launch(i, 0, 0, 1); g.step(); } const n = JSON.stringify(H.pub(hs)).length; assert.ok(n < 12000, 'snapshot is ' + n + ' bytes');
    const still = H.pub(hs).jb; assert.equal(typeof still, 'string'); assert.ok(boss);
  }
  { // a new host carries on with the same tower, people, score and props in the air
    const g = game(4, 0, 'jmoon'), { hs, ros } = g; g.go(); const W = g.W(); for (let i = 0; i < 5; i++) { W.sim.cool = 0; W.sim.launch(0, 0, -.1, 1); g.until(() => 0, 1); } W.sim.car = [4, 20]; W.sim.cool = 0; W.sim.launch(3, 0, 0, 1); g.step();
    const sent = JSON.parse(JSON.stringify(H.pub(hs))), blocks = J.unpackBlocks(sent.jb), men = [...W.sim.men].map(([id, m]) => [id, W.sim.feet(m)]), n = W.sim.shots.size, hs2 = H.fix(sent); H.tick(hs2, ros, .001);
    const W2 = hs2._.jenga; assert.equal(W2.sim.blocks.size, blocks.length); W2.sim.list().forEach(k => { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && o[1] === k[1] && Math.hypot(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .05); });
    for (const [id, p] of men) { const q = W2.sim.feet(W2.sim.men.get(id)); near(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 0, .1, id); } assert.equal(W2.sim.shots.size, n); near(W2.sim.car[1], 20, .02, 'launcher'); assert.ok([...W2.sim.shots.values()].some(s => Math.abs(s.body.linvel().z) > 10), 'still flying');
    H.tick(hs2, ros, .05); assert.equal(hs2.ph, 'play'); assert.equal(hs2.rd, 1); assert.equal(hs2._.jenga.boss, g.role('boss')[0]);
  }
  console.log('jenga rules OK');
}

function match(map) { // bots play whole rounds on their own
  const g = game(0, 9, map, { rounds: 4, time: 60 }), { hs } = g, wins = [], how = []; let shots = 0, low = 99;
  for (let r = 1; r <= 3; r++) {
    assert.ok(g.until(() => { const W = g.W(); if (hs.ph === 'play' && W) for (const m of W.sim.men.values()) if (!m.isle && m.og) low = Math.min(low, W.sim.feet(m)[1]); return hs.ph === 'end' && hs.rd === r; }, 90) >= 0, 'round ' + r + ' ends');
    wins.push(hs.win); how.push(hs.jo + '@' + g.W().t.toFixed(0)); shots += hs.pl[g.role('boss')[0]].shots; for (const k of g.W().sim.list()) assert.ok(k.every(Number.isFinite));
    if (r < 3) assert.ok(g.until(() => hs.rd === r + 1, 14) >= 0);
  }
  assert.ok(shots > 12, 'the attacker bot fired ' + shots); assert.equal(hs.jt[0] + hs.jt[1], 3); assert.ok(low < S.top - 1.5, 'bots leave the top');
  console.log('jenga', map, 'bots OK:', wins.join(' '), how.join(' '), shots, 'shots, lowest', low.toFixed(1));
}

(async () => {
  X.prepare(); await new Promise(r => setTimeout(r, 250)); assert.equal(J.engine.state, 'ready');
  const only = process.argv[2], parts = { physics, towers: idle, rules }; for (const m of J.MAPS) parts[m] = () => match(m);
  for (const k in parts) if (!only || only === k) parts[k]();
})().catch(e => { console.error(e); process.exit(1); });
